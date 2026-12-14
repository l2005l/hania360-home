// HaniaHazmana: one Durable Object per event. The hosts keep the invitation, the guest list and the
// seating; every guest has a private link where they answer, and the event also has an open link
// where anyone can answer by name. The hosts' phones are woken (payload-less push) when answers come in.
import { okEndpoint, subId, vapidKeys, wake } from "../lib/webpush.js";

const clean = (s, n) => String(s == null ? "" : s).replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const text = (s, n) => String(s == null ? "" : s).replace(/[\u0000-\u0009\u000b-\u001f<>]/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, n);
const token = (n) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return Array.from(a, (x) => "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"[x % 57]).join(""); };
const okId = (s) => typeof s === "string" && /^[A-Za-z0-9]{6,24}$/.test(s);
const int = (v, lo, hi, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const phone = (s) => { let d = String(s || "").replace(/\D/g, ""); if (d.startsWith("972")) d = "0" + d.slice(3); return /^0\d{8,9}$/.test(d) ? d : ""; };
const KINDS = ["wedding", "bar", "bat", "brit", "birthday", "henna", "other"];
const THEMES = ["gold", "bloom", "night", "kids", "sea", "stars", "emerald", "stone", "marble", "olive", "terra", "water", "minimal", "tallit", "wine", "royal", "garden", "blush", "sand", "pomegranate", "confetti", "balloons", "baby", "lavender", "deco", "sunset", "kraft", "mosaic", "lemons", "wild", "rosegold", "skyline", "peony", "celebrate", "rainbow", "moon", "kites", "lantern", "hennaart", "mandala", "archgold", "foil", "aurora", "champagne", "velvet", "sakura", "pearl", "sunrise", "indigo", "copper", "eucalyptus", "clouds", "footprints", "geo", "bunting", "image"];
const STATUS = ["", "yes", "no", "maybe"];
const MAX_GUESTS = 1500, MAX_TABLES = 200;
// Premium is opened per event with a one-time activation code. Until the owner sets HZ_CODE_SECRET everything stays free.
const FREE_THEMES = THEMES.slice(0, 15).concat("image"), FREE_GUESTS = 50;
const B32 = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
async function macOf(secret, serial) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const d = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode("hz1:" + serial)));
  let o = ""; for (let i = 0; i < 8; i++) o += B32[d[i] % 32]; return o;
}
const normCode = (c) => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
async function checkCode(secret, code) { const c = normCode(code); if (!secret || !/^[A-Z2-9]{12}$/.test(c)) return null; const serial = c.slice(0, 4); return (await macOf(secret, serial)) === c.slice(4) ? serial : null; }
function safeEq(a, b) { a = String(a || ""); b = String(b || ""); let r = a.length ^ b.length; for (let i = 0; i < Math.max(a.length, b.length); i++) r |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0); return r === 0; }
const json = (o, s = 200) => Response.json(o, { status: s, headers: { "cache-control": "no-store" } });

function eventOf(b, old) {
  const e = Object.assign({}, old || {});
  if (b.kind !== undefined) e.kind = KINDS.includes(b.kind) ? b.kind : "other";
  if (b.theme !== undefined) e.theme = THEMES.includes(b.theme) ? b.theme : "gold";
  for (const [k, n] of [["title", 60], ["hosts", 120], ["venue", 80], ["address", 120], ["time", 5], ["chuppah", 5], ["gift", 200], ["dress", 60], ["foot", 60], ["fams", 120]]) if (b[k] !== undefined) e[k] = clean(b[k], n);
  if (b.date !== undefined) e.date = /^\d{4}-\d{2}-\d{2}$/.test(b.date) ? b.date : "";
  if (b.deadline !== undefined) e.deadline = /^\d{4}-\d{2}-\d{2}$/.test(b.deadline) ? b.deadline : "";
  if (b.message !== undefined) e.message = text(b.message, 900);
  if (b.askKids !== undefined) e.askKids = !!b.askKids;
  if (b.nokind !== undefined) e.nokind = !!b.nokind;
  if (b.askDiet !== undefined) e.askDiet = !!b.askDiet;
  if (b.showTable !== undefined) e.showTable = !!b.showTable;
  // Days before the event on which the hosts get a nudge to remind guests who have not answered.
  if (b.remind !== undefined) e.remind = (Array.isArray(b.remind) ? b.remind : []).map(Number).filter((n, i, a) => Number.isInteger(n) && n >= 1 && n <= 60 && a.indexOf(n) === i).sort((x, y) => y - x).slice(0, 5);
  return e;
}
const pub = (e, hasPhoto) => ({ kind: e.kind, theme: e.theme, title: e.title, hosts: e.hosts, venue: e.venue, address: e.address, date: e.date, time: e.time, chuppah: e.chuppah, message: e.message, gift: e.gift, dress: e.dress, foot: e.foot, fams: e.fams, nokind: e.nokind, pro: false, deadline: e.deadline, askKids: e.askKids !== false, askDiet: e.askDiet !== false, photo: !!hasPhoto });

export class EventRoom {
  constructor(ctx, env) {
    this.ctx = ctx; this.env = env || {};
    const sql = ctx.storage.sql;
    sql.exec("CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)");
    sql.exec("CREATE TABLE IF NOT EXISTS guests (id TEXT PRIMARY KEY, t TEXT UNIQUE, name TEXT, phone TEXT, side TEXT, grp TEXT, invited INTEGER, status TEXT, adults INTEGER, kids INTEGER, diet TEXT, note TEXT, tbl TEXT, sent INTEGER, upd INTEGER, src TEXT)");
    try { sql.exec("ALTER TABLE guests ADD COLUMN arr INTEGER DEFAULT 0"); } catch (e) { /* column already there */ }
    sql.exec("CREATE TABLE IF NOT EXISTS tables (id TEXT PRIMARY KEY, name TEXT, seats INTEGER, ord INTEGER)");
    sql.exec("CREATE TABLE IF NOT EXISTS subs (id TEXT PRIMARY KEY, endpoint TEXT)");
  }
  rows(q, ...b) { return [...this.ctx.storage.sql.exec(q, ...b)]; }
  get(k) { const r = this.rows("SELECT v FROM meta WHERE k = ?", k)[0]; return r ? JSON.parse(r.v) : null; }
  put(k, v) { this.ctx.storage.sql.exec("INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v", k, JSON.stringify(v)); }
  guest(r) { return { id: r.id, t: r.t, name: r.name, phone: r.phone, side: r.side, grp: r.grp, invited: r.invited, status: r.status, adults: r.adults, kids: r.kids, diet: r.diet, note: r.note, tbl: r.tbl, sent: r.sent, upd: r.upd, src: r.src, arr: r.arr ? 1 : 0 }; }
  gate() { return !!this.env.HZ_CODE_SECRET; }
  prem() { return !this.gate() || !!this.get("premium"); }
  all() { return { og: !!this.get("ogv"), premium: this.prem(), gate: this.gate(), freeThemes: FREE_THEMES, freeGuests: FREE_GUESTS, contact: String(this.env.HZ_CONTACT || "").replace(/\D/g, "").slice(0, 15), event: this.get("event"), guests: this.rows("SELECT * FROM guests ORDER BY rowid").map((r) => this.guest(r)), tables: this.rows("SELECT * FROM tables ORDER BY ord, rowid"), photo: !!this.get("photo"), seat: this.get("seat") || {} }; }
  count() { return this.rows("SELECT COUNT(*) AS n FROM guests")[0].n; }

  addGuest(g, src) {
    if (this.count() >= (this.prem() ? MAX_GUESTS : FREE_GUESTS)) return null;
    const id = "g" + token(8), t = token(10);
    this.ctx.storage.sql.exec("INSERT INTO guests (id, t, name, phone, side, grp, invited, status, adults, kids, diet, note, tbl, sent, upd, src) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', 0, ?, ?)",
      id, t, clean(g.name, 40), phone(g.phone), clean(g.side, 20), clean(g.grp, 30), int(g.invited, 1, 30, 2), STATUS.includes(g.status) ? g.status : "", int(g.adults, 0, 30, 0), int(g.kids, 0, 30, 0), clean(g.diet, 40), text(g.note, 300), Date.now(), src || "list");
    return id;
  }

  /** Next reminder day: the alarm wakes the hosts' phones once the day arrives (about 09:00 in Israel). */
  schedule() {
    const e = this.get("event") || {}, st = this.ctx.storage;
    if (!e.date || !(e.remind || []).length) { st.deleteAlarm(); return; }
    const fired = this.get("fired") || [], base = Date.parse(e.date + "T07:00:00Z"), now = Date.now();
    const times = e.remind.filter((d) => !fired.includes(e.date + ":" + d)).map((d) => base - d * 864e5).filter((t) => t > now - 864e5);
    if (!times.length) { st.deleteAlarm(); return; }
    st.setAlarm(Math.max(Math.min(...times), now + 5000));
  }

  async alarm() {
    const e = this.get("event") || {}; if (!e.date) return;
    const fired = this.get("fired") || [], base = Date.parse(e.date + "T07:00:00Z"), now = Date.now(); let due = false;
    for (const d of e.remind || []) { const key = e.date + ":" + d, t = base - d * 864e5; if (fired.includes(key) || t > now) continue; fired.push(key); if (now - t < 864e5) due = true; }
    this.put("fired", fired.slice(-40));
    if (due && Date.parse(e.date + "T23:59:00Z") > now) {
      const n = this.rows("SELECT COUNT(*) AS n FROM guests WHERE status IS NULL OR status = '' OR status = 'maybe'")[0].n;
      if (n > 0) await this.notifyHosts("🔔 " + n + " אורחים עוד לא ענו. הגיע הזמן לשלוח תזכורת");
    }
    this.schedule();
  }

  async notifyHosts(line) {
    const subs = this.rows("SELECT id, endpoint FROM subs"); if (!subs.length) return;
    const recent = (this.get("recent") || []).slice(-9); recent.push({ line, at: Date.now() }); this.put("recent", recent);
    // At most one wake every two minutes; the message lists everything since.
    const last = this.get("woke") || 0; if (Date.now() - last < 120000) return; this.put("woke", Date.now());
    const v = await vapidKeys(this.ctx.storage);
    for (const s of subs) if (!(await wake(v, s.endpoint, "https://hazmana.hania360.com"))) this.ctx.storage.sql.exec("DELETE FROM subs WHERE id = ?", s.id);
  }

  async fetch(req) {
    const url = new URL(req.url), p = url.pathname.slice(1);
    const b = req.method === "POST" ? await req.json().catch(() => ({})) : Object.fromEntries(url.searchParams);
    const sql = this.ctx.storage.sql;
    if (p === "init") {
      if (this.get("event")) return json({ error: "exists" }, 409);
      const ev0 = eventOf(Object.assign({ theme: "gold", kind: "other", askKids: true, askDiet: true, showTable: false }, b), {});
      if (this.gate() && !FREE_THEMES.includes(ev0.theme) && !b.pre) ev0.theme = "gold";
      if (this.gate() && !b.pre) delete ev0.remind;
      this.put("event", ev0); if (b.pre) this.put("premium", true); this.put("admin", b.admin); this.put("id", b.id); this.put("created", Date.now());
      return json({ ok: true });
    }
    if (p === "claim") { // the registry instance: a code works for one event only
      const k = "code:" + String(b.serial || ""), u = this.get(k);
      if (u && u !== b.e) return json({ error: "used" }, 409);
      if (b.peek) return json({ ok: true });
      this.put(k, b.e); return json({ ok: true });
    }
    const e = this.get("event"); if (!e) return json({ error: "event" }, 404);
    if (p === "grant") { this.put("premium", true); return json({ ok: true }); }
    const admin = b.k && b.k === this.get("admin");
    // Read-only link for family: a second key that shows who is coming and where they sit, never phones or edits.
    if (p === "viewkey" && req.method === "POST") {
      if (!admin) return json({ error: "key" }, 403);
      if (!this.prem()) return json({ error: "premium", what: "view" }, 402);
      let v = this.get("vk"); if (!v || b.reset) { v = token(16); this.put("vk", v); }
      return json({ vk: v });
    }
    if (p === "view") {
      const vk = this.get("vk"); if (!vk || !b.v || b.v !== vk) return json({ error: "key" }, 403);
      return json({ event: { title: e.title, date: e.date, time: e.time, venue: e.venue }, guests: this.rows("SELECT * FROM guests ORDER BY rowid").map((r) => ({ name: r.name, grp: r.grp, status: r.status, adults: r.adults, kids: r.kids, invited: r.invited, tbl: r.tbl, arr: r.arr ? 1 : 0 })), tables: this.rows("SELECT * FROM tables ORDER BY ord, rowid") });
    }

    // ---- guests ----
    if (p === "photo" && req.method === "GET") { const ph = this.get(b.og ? "og" : "photo"); if (!ph) return new Response("", { status: 404 }); return new Response(Uint8Array.from(atob(ph), (c) => c.charCodeAt(0)), { headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=300" } }); }
    if (p === "open") return json({ event: Object.assign(pub(e, this.get("photo")), { og: this.get("ogv") || 0, pro: this.gate() && this.prem() }) });
    if (p === "me") {
      const r = this.rows("SELECT * FROM guests WHERE t = ?", String(b.t || ""))[0]; if (!r) return json({ error: "guest" }, 404);
      const tb = e.showTable && r.tbl ? this.rows("SELECT name FROM tables WHERE id = ?", r.tbl)[0] : null;
      return json({ event: Object.assign(pub(e, this.get("photo")), { pro: this.gate() && this.prem() }), guest: { name: r.name, invited: r.invited, status: r.status, adults: r.adults, kids: r.kids, diet: r.diet, note: r.note, table: tb ? tb.name : "" } });
    }
    if (p === "rsvp" && req.method === "POST") {
      const st = STATUS.includes(b.status) && b.status ? b.status : null; if (!st) return json({ error: "status" }, 400);
      const adults = st === "no" ? 0 : int(b.adults, 1, 30, 1), kids = st === "no" ? 0 : int(b.kids, 0, 30, 0), diet = clean(b.diet, 40), note = text(b.note, 300);
      let r = b.t ? this.rows("SELECT * FROM guests WHERE t = ?", String(b.t))[0] : null, name;
      if (r) { sql.exec("UPDATE guests SET status = ?, adults = ?, kids = ?, diet = ?, note = ?, upd = ? WHERE id = ?", st, adults, kids, diet, note, Date.now(), r.id); name = r.name; }
      else {
        // The open link: a name (and a phone, so a second answer updates the first).
        name = clean(b.name, 40); if (!name) return json({ error: "name" }, 400);
        const ph = phone(b.phone), same = ph ? this.rows("SELECT * FROM guests WHERE phone = ?", ph)[0] : this.rows("SELECT * FROM guests WHERE name = ? AND src = 'open'", name)[0];
        if (same) { sql.exec("UPDATE guests SET status = ?, adults = ?, kids = ?, diet = ?, note = ?, upd = ? WHERE id = ?", st, adults, kids, diet, note, Date.now(), same.id); r = same; }
        else { const id = this.addGuest({ name, phone: ph, invited: adults + kids, status: st, adults, kids, diet, note, grp: "קישור כללי" }, "open"); if (!id) return json({ error: "full" }, 507); r = this.rows("SELECT * FROM guests WHERE id = ?", id)[0]; }
      }
      await this.notifyHosts(st === "yes" ? "✅ " + name + " מגיע/ה" + (adults + kids > 1 ? " (" + (adults + kids) + ")" : "") : st === "no" ? "❌ " + name + " לא מגיע/ה" : "🤔 " + name + " אולי");
      return json({ ok: true, t: r.t });
    }

    if (p === "msg" && req.method === "POST") return json(await this.msgFor(b.endpoint));

    // ---- hosts ----
    if (!admin) return json({ error: "key" }, 403);
    if (p === "admin") return json(this.all());
    if (p === "event" && req.method === "POST") {
      const nx = eventOf(b.event || {}, e);
      if (!this.prem() && nx.theme !== e.theme && !FREE_THEMES.includes(nx.theme)) return json({ error: "premium", what: "theme" }, 402);
      if (!this.prem() && nx.remind && nx.remind.length && JSON.stringify(nx.remind) !== JSON.stringify(e.remind || [])) return json({ error: "premium", what: "remind" }, 402);
      this.put("event", nx); this.schedule(); return json({ ok: true, event: this.get("event") }); }
    if (p === "upload" && req.method === "POST") {
      if (b.og) { // the link preview picture (made in the browser from the invitation itself)
        if (!b.jpeg) { sql.exec("DELETE FROM meta WHERE k IN ('og', 'ogv')"); return json({ ok: true }); }
        if (typeof b.jpeg !== "string" || b.jpeg.length > 900000 || !/^[A-Za-z0-9+/=]+$/.test(b.jpeg)) return json({ error: "photo" }, 400);
        this.put("og", b.jpeg); this.put("ogv", Date.now() % 1e9); return json({ ok: true });
      }
      if (!b.jpeg) { sql.exec("DELETE FROM meta WHERE k = 'photo'"); return json({ ok: true }); }
      if (typeof b.jpeg !== "string" || b.jpeg.length > 1500000 || !/^[A-Za-z0-9+/=]+$/.test(b.jpeg)) return json({ error: "photo" }, 400);
      this.put("photo", b.jpeg); return json({ ok: true });
    }
    if (p === "guests" && req.method === "POST") {
      const added = [];
      for (const g of (Array.isArray(b.add) ? b.add : []).slice(0, 500)) { if (!clean(g.name, 40)) continue; const id = this.addGuest(g, "list"); if (!id) break; added.push(id); }
      for (const g of (Array.isArray(b.update) ? b.update : []).slice(0, 500)) {
        if (!g || !/^g[A-Za-z0-9]{8}$/.test(g.id)) continue;
        const r = this.rows("SELECT * FROM guests WHERE id = ?", g.id)[0]; if (!r) continue;
        const v = (k, f) => (g[k] === undefined ? r[k] : f(g[k]));
        sql.exec("UPDATE guests SET name = ?, phone = ?, side = ?, grp = ?, invited = ?, status = ?, adults = ?, kids = ?, diet = ?, note = ?, tbl = ?, sent = ?, upd = ?, arr = ? WHERE id = ?",
          v("name", (x) => clean(x, 40) || r.name), v("phone", phone), v("side", (x) => clean(x, 20)), v("grp", (x) => clean(x, 30)), v("invited", (x) => int(x, 1, 30, 2)), v("status", (x) => (STATUS.includes(x) ? x : "")),
          v("adults", (x) => int(x, 0, 30, 0)), v("kids", (x) => int(x, 0, 30, 0)), v("diet", (x) => clean(x, 40)), v("note", (x) => text(x, 300)), v("tbl", (x) => clean(x, 12)), v("sent", (x) => int(x, 0, 1e13, 0)), g.status !== undefined && g.status !== r.status ? Date.now() : r.upd, v("arr", (x) => (x ? 1 : 0)), g.id);
      }
      for (const id of (Array.isArray(b.remove) ? b.remove : []).slice(0, 500)) sql.exec("DELETE FROM guests WHERE id = ?", String(id));
      return json(Object.assign({ ok: true, added }, this.all()));
    }
    if (p === "tables" && req.method === "POST") {
      const list = (Array.isArray(b.tables) ? b.tables : []).slice(0, MAX_TABLES);
      sql.exec("DELETE FROM tables");
      list.forEach((t, i) => { const id = /^t[A-Za-z0-9]{4,10}$/.test(t.id) ? t.id : "t" + token(6); sql.exec("INSERT INTO tables (id, name, seats, ord) VALUES (?, ?, ?, ?)", id, clean(t.name, 24) || String(i + 1), int(t.seats, 1, 60, 10), i); });
      const ids = new Set(this.rows("SELECT id FROM tables").map((r) => r.id));
      for (const r of this.rows("SELECT id, tbl FROM guests WHERE tbl <> ''")) if (!ids.has(r.tbl)) sql.exec("UPDATE guests SET tbl = '' WHERE id = ?", r.id);
      return json(Object.assign({ ok: true }, this.all()));
    }
    // Seating preferences: per group its side and closeness, guests who sit together or apart, locked and honor tables.
    if (p === "seat" && req.method === "POST") {
      const x = b.seat || {}, groups = {}, gid = (v) => /^g[A-Za-z0-9]{8}$/.test(v), tid = (v) => /^t[A-Za-z0-9]{4,10}$/.test(v);
      for (const [k, v] of Object.entries(x.groups || {}).slice(0, 200)) { const n = clean(k, 30); if (n && v) groups[n] = { side: ["a", "b", ""].includes(v.side) ? v.side : "", close: int(v.close, 1, 5, 3) }; }
      const rules = (Array.isArray(x.rules) ? x.rules : []).filter((r) => Array.isArray(r) && gid(r[0]) && gid(r[1]) && r[0] !== r[1] && (r[2] === "near" || r[2] === "apart")).slice(0, 300).map((r) => [r[0], r[1], r[2]]);
      const lock = (Array.isArray(x.lock) ? x.lock : []).filter(tid).slice(0, MAX_TABLES), vip = (Array.isArray(x.vip) ? x.vip : []).filter(tid).slice(0, MAX_TABLES);
      this.put("seat", { groups, rules, lock, vip, mix: !!x.mix });
      return json(Object.assign({ ok: true }, this.all()));
    }
    if (p === "key") return json({ key: (await vapidKeys(this.ctx.storage)).pub });
    if (p === "sub" && req.method === "POST") { if (!okEndpoint(b.endpoint)) return json({ error: "endpoint" }, 400); sql.exec("INSERT OR REPLACE INTO subs (id, endpoint) VALUES (?, ?)", await subId(b.endpoint), b.endpoint); return json({ ok: true }); }
    return json({ error: "not found" }, 404);
  }

  /** What the service worker shows when a host's phone is woken. */
  async msgFor(endpoint) {
    if (!okEndpoint(endpoint)) return {};
    const id = await subId(endpoint); if (!this.rows("SELECT id FROM subs WHERE id = ?", id).length) return {};
    const r = (this.get("recent") || []).filter((x) => Date.now() - x.at < 3600e3); this.put("recent", []);
    const e = this.get("event") || {};
    return r.length ? { title: r.length === 1 ? r[0].line : r.length + " תשובות חדשות ל" + (e.title || "אירוע"), body: r.length === 1 ? "לחיצה פותחת את רשימת האורחים" : r.map((x) => x.line).join("\n"), url: "/#a-" + this.get("id") + "-" + this.get("admin") } : {};
  }
}

async function redeemCode(env, code, eventId) {
  const serial = await checkCode(env.HZ_CODE_SECRET, code);
  if (!serial) return { error: "code", status: 400 };
  const r = await env.HAZMANA.get(env.HAZMANA.idFromName("c:registry")).fetch("https://e/claim", { method: "POST", body: JSON.stringify({ serial, e: eventId }) });
  return r.ok ? { ok: true } : { error: "used", status: 409 };
}
// ---- PayPal (optional): the whole thing is off until PAYPAL_CLIENT_ID, PAYPAL_SECRET and HZ_PRICE are set ----
const ppOn = (env) => !!(env.PAYPAL_CLIENT_ID && env.PAYPAL_SECRET && Number(env.HZ_PRICE) > 0);
const ppBase = (env) => env.PAYPAL_API || (env.PAYPAL_ENV === "sandbox" ? "https://api-m.sandbox.paypal.com" : "https://api-m.paypal.com");
const ppCur = (env) => String(env.HZ_CURRENCY || "ILS").toUpperCase().slice(0, 3);
const ppPrice = (env) => Number(env.HZ_PRICE).toFixed(2);
async function ppToken(env) {
  const r = await fetch(ppBase(env) + "/v1/oauth2/token", { method: "POST", headers: { authorization: "Basic " + btoa(env.PAYPAL_CLIENT_ID + ":" + env.PAYPAL_SECRET), "content-type": "application/x-www-form-urlencoded" }, body: "grant_type=client_credentials" });
  const j = await r.json().catch(() => ({})); return r.ok ? j.access_token : null;
}
export async function hazmanaApi(req, env, url) {
  if (!env.HAZMANA) return json({ error: "not configured" }, 503);
  const stub = (id) => env.HAZMANA.get(env.HAZMANA.idFromName("e:" + id));
  // Owner only: make activation codes. The owner key is HZ_CODE_SECRET itself; it is typed into the owner page, never stored.
  if (url.pathname === "/api/hz/mint" && req.method === "POST") {
    const b = await req.json().catch(() => ({}));
    if (!env.HZ_CODE_SECRET || !safeEq(b.key, env.HZ_CODE_SECRET)) return json({ error: "key" }, 403);
    const out = [];
    for (let i = 0; i < int(b.n, 1, 50, 1); i++) { let serial = ""; const rnd = crypto.getRandomValues(new Uint8Array(4)); for (const x of rnd) serial += B32[x % 32]; const c = serial + (await macOf(env.HZ_CODE_SECRET, serial)); out.push(c.replace(/(.{4})(?=.)/g, "$1-")); }
    return json({ codes: out });
  }
  // Is this code real? (the create form, before an event exists)
  if (url.pathname === "/api/hz/check" && req.method === "POST") {
    const b = await req.json().catch(() => ({})); const serial = await checkCode(env.HZ_CODE_SECRET, b.code);
    if (!serial) return json({ error: "code" }, 400);
    const used = await env.HAZMANA.get(env.HAZMANA.idFromName("c:registry")).fetch("https://e/claim?peek=1", { method: "POST", body: JSON.stringify({ serial, e: "peek", peek: true }) });
    return json({ ok: used.ok }, used.ok ? 200 : 409);
  }
  if (url.pathname === "/api/hz/cfg") return json({ pp: ppOn(env) ? { id: env.PAYPAL_CLIENT_ID, cur: ppCur(env), price: ppPrice(env) } : null, gate: !!env.HZ_CODE_SECRET, free: FREE_THEMES, freeGuests: FREE_GUESTS, contact: String(env.HZ_CONTACT || "").replace(/\D/g, "").slice(0, 15) });
  if ((url.pathname === "/api/hz/pp/create" || url.pathname === "/api/hz/pp/capture") && req.method === "POST") {
    const b = await req.json().catch(() => ({})); if (!ppOn(env) || !okId(b.e)) return json({ error: "off" }, 503);
    const chk = await stub(b.e).fetch("https://e/admin?e=" + b.e + "&k=" + encodeURIComponent(b.k || "")); if (!chk.ok) return json({ error: "key" }, 403);
    const tok = await ppToken(env); if (!tok) return json({ error: "paypal" }, 502);
    const H = { authorization: "Bearer " + tok, "content-type": "application/json" };
    if (url.pathname.endsWith("/create")) {
      const r = await fetch(ppBase(env) + "/v2/checkout/orders", { method: "POST", headers: H, body: JSON.stringify({ intent: "CAPTURE", purchase_units: [{ custom_id: b.e, description: "HaniaHazmana Premium", amount: { currency_code: ppCur(env), value: ppPrice(env) } }] }) });
      const j = await r.json().catch(() => ({})); return r.ok && j.id ? json({ id: j.id }) : json({ error: "paypal" }, 502);
    }
    const oid = String(b.order || ""); if (!/^[A-Za-z0-9]{8,40}$/.test(oid)) return json({ error: "order" }, 400);
    let r = await fetch(ppBase(env) + "/v2/checkout/orders/" + oid + "/capture", { method: "POST", headers: H, body: "{}" });
    if (r.status === 422) r = await fetch(ppBase(env) + "/v2/checkout/orders/" + oid, { headers: H }); // already captured (double tap): read it back
    const j = await r.json().catch(() => ({})), pu = (j.purchase_units || [])[0] || {}, cap = ((pu.payments || {}).captures || [])[0] || {};
    const paid = j.status === "COMPLETED" && cap.status === "COMPLETED" && cap.custom_id === b.e && cap.amount && cap.amount.currency_code === ppCur(env) && Number(cap.amount.value) >= Number(ppPrice(env));
    if (!paid) return json({ error: "unpaid" }, 402);
    const claim = await env.HAZMANA.get(env.HAZMANA.idFromName("c:registry")).fetch("https://e/claim", { method: "POST", body: JSON.stringify({ serial: "pp" + oid, e: b.e }) });
    if (!claim.ok) return json({ error: "used" }, 409);
    await stub(b.e).fetch("https://e/grant", { method: "POST", body: "{}" });
    return json({ ok: true });
  }
  if (url.pathname === "/api/hz/redeem" && req.method === "POST") {
    const b = await req.json().catch(() => ({})); if (!okId(b.e)) return json({ error: "event" }, 400);
    const chk = await stub(b.e).fetch("https://e/admin?e=" + b.e + "&k=" + encodeURIComponent(b.k || ""));
    if (!chk.ok) return json({ error: "key" }, 403);
    const r = await redeemCode(env, b.code, b.e); if (r.error) return json({ error: r.error }, r.status);
    await stub(b.e).fetch("https://e/grant", { method: "POST", body: "{}" });
    return json({ ok: true });
  }
  if (url.pathname === "/api/hz/new" && req.method === "POST") {
    const b = await req.json().catch(() => null); if (!b) return json({ error: "json" }, 400);
    const id = token(8), admin = token(16);
    const code = b.code; delete b.code; delete b.pre;
    if (code) { const pre = await redeemCode(env, code, id); if (pre.error) return json(pre, pre.status); b.pre = true; }
    const r = await stub(id).fetch("https://e/init", { method: "POST", body: JSON.stringify(Object.assign({}, b, { id, admin })) });
    const j = await r.json();
    return json(j.ok ? { id, admin } : j, r.status);
  }
  // The service worker asks every event this phone follows; it sends the event id.
  if (url.pathname === "/api/hz/msg" && req.method === "POST") {
    const b = await req.json().catch(() => ({}));
    const ids = (Array.isArray(b.ids) ? b.ids : []).filter(okId).slice(0, 10);
    if (!okEndpoint(b.endpoint)) return json({});
    for (const id of ids) { const m = await stub(id).fetch("https://e/msg", { method: "POST", body: JSON.stringify({ endpoint: b.endpoint }) }).then((r) => r.json()).catch(() => ({})); if (m && m.title) return json(m); }
    return json({});
  }
  const m = url.pathname.match(/^\/api\/hz\/(open|me|rsvp|photo|admin|event|upload|guests|tables|seat|key|sub|viewkey|view)$/);
  let body = null, eid = url.searchParams.get("e");
  if (req.method === "POST") { body = await req.text(); if (body.length > 1600000) return json({ error: "size" }, 413); try { eid = JSON.parse(body).e; } catch { eid = null; } }
  if (!m || !okId(eid)) return json({ error: "event" }, 400);
  return stub(eid).fetch("https://e/" + m[1] + url.search, { method: req.method, body });
}
