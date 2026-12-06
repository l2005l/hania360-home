// HaniaHome's shared home: both parents (and a tablet on the fridge) see and change the same home.
// Every phone keeps the whole home and sends it encrypted (AES-GCM; the key lives only in the joining link, after the #).
// This Durable Object keeps the encrypted text and a version number: a phone sends its copy only on top of the version
// it last saw (otherwise it first takes the newer one and merges, record by record, the later change winning).
// Reminders: the phones send a short list of what to remind on which day (this part is readable by the server, and
// only this), and every morning at 08:30 the phones that asked are woken up. Never on Shabbat or a holiday: then the
// reminder waits until it ends.

import { okEndpoint, subId, vapidKeys, wake } from "./webpush.js";
import { restNow } from "./homeme.js";
import { CITIES } from "./cities.js";

const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const ID = /^[A-Za-z0-9]{12}$/, TOK = /^[A-Za-z0-9]{24}$/, CT = /^[A-Za-z0-9_-]{20,6000000}$/, PART = 120000;
const rnd = (n) => { const a = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789", b = crypto.getRandomValues(new Uint8Array(n)); return Array.from(b, (x) => a[x % a.length]).join(""); };
const sha = async (s) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))), (x) => x.toString(16).padStart(2, "0")).join("");
const ilYmd = (t) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date(t));
// 08:30 in Israel on a given day, as a timestamp
function at830(day) {
  let t = Date.parse(day + "T06:30:00Z");
  for (let i = 0; i < 3; i++) { const hm = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jerusalem", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(t)).split(":"); t += ((8 - +hm[0]) * 60 + (30 - +hm[1])) * 60000; }
  return t;
}

export class HomeShare {
  constructor(ctx) { this.ctx = ctx; }
  async meta() { return (await this.ctx.storage.get("m")) || null; }
  async readCt(m) { const keys = Array.from({ length: m.parts }, (_, i) => "c" + i), got = await this.ctx.storage.get(keys); return keys.map((k) => got.get(k) || "").join(""); }
  async writeCt(m, ct) {
    const parts = Math.max(1, Math.ceil(ct.length / PART)), put = {};
    for (let i = 0; i < parts; i++) put["c" + i] = ct.slice(i * PART, (i + 1) * PART);
    await this.ctx.storage.put(put);
    for (let i = parts; i < (m.parts || 0); i++) await this.ctx.storage.delete("c" + i);
    m.parts = parts;
  }
  async fetch(req) {
    const p = new URL(req.url).pathname, b = await req.json().catch(() => ({}));
    let m = await this.meta();
    if (p === "/new") {
      if (m) return json({ error: "taken" }, 409);
      m = { wh: await sha(b.w), v: 1, at: Date.now(), subs: {}, plan: [], town: 0, sent: {} };
      await this.writeCt(m, b.ct); await this.ctx.storage.put("m", m); return json({ v: 1 });
    }
    if (!m) return json({ error: "gone" }, 404);
    if ((await sha(String(b.w || ""))) !== m.wh) return json({ error: "auth" }, 403);
    if (p === "/get") return +b.v === m.v ? json({ v: m.v, same: true, at: m.at }) : json({ v: m.v, at: m.at, ct: await this.readCt(m) });
    if (p === "/put") {
      if (+b.base !== m.v) return json({ error: "stale", v: m.v }, 409);
      await this.writeCt(m, b.ct); m.v++; m.at = Date.now(); await this.ctx.storage.put("m", m); return json({ v: m.v, at: m.at });
    }
    if (p === "/key") return json({ key: (await vapidKeys(this.ctx.storage)).pub });
    if (p === "/sub") {
      if (!okEndpoint(b.endpoint)) return json({ error: "endpoint" }, 400);
      m.subs[await subId(b.endpoint)] = { endpoint: b.endpoint, dev: String(b.dev || "").slice(0, 30), msg: null, at: Date.now() };
      if (Object.keys(m.subs).length > 12) { const old = Object.entries(m.subs).sort((x, y) => x[1].at - y[1].at)[0]; delete m.subs[old[0]]; }
      await this.ctx.storage.put("m", m); await this.schedule(m); return json({ ok: true, n: Object.keys(m.subs).length });
    }
    if (p === "/unsub") { if (b.endpoint) delete m.subs[await subId(b.endpoint)]; await this.ctx.storage.put("m", m); return json({ ok: true }); }
    if (p === "/msg") { const s = b.endpoint ? m.subs[await subId(b.endpoint)] : null; return json(s && s.msg ? s.msg : {}); }
    if (p === "/plan") {
      // [{d: "2026-12-03", t: "🛂 הדרכון של נועה: בעוד 7 ימים"}, ...]: what to remind, by day (the next weeks only)
      const today = ilYmd(Date.now());
      m.plan = (Array.isArray(b.plan) ? b.plan : []).filter((x) => x && /^\d{4}-\d{2}-\d{2}$/.test(x.d) && x.d >= today && typeof x.t === "string").slice(0, 80).map((x) => ({ d: x.d, t: x.t.slice(0, 120) }));
      m.town = CITIES[+b.town] ? +b.town : 0;
      await this.ctx.storage.put("m", m); await this.schedule(m); return json({ ok: true, n: m.plan.length });
    }
    if (p === "/del") { await this.ctx.storage.deleteAll(); await this.ctx.storage.deleteAlarm(); return json({ ok: true }); }
    return json({ error: "op" }, 404);
  }
  async schedule(m) {
    const now = Date.now(), today = ilYmd(now);
    if (!Object.keys(m.subs).length) { await this.ctx.storage.deleteAlarm(); return; }
    const days = [...new Set(m.plan.map((x) => x.d))].filter((d) => d >= today && !m.sent[d]).sort();
    let next = 0;
    for (const d of days) { let t = at830(d); if (t < now) t = now + 60000; next = t; break; }
    if (m.wait && m.wait > now && (!next || m.wait < next)) next = m.wait;
    if (next) await this.ctx.storage.setAlarm(next); else await this.ctx.storage.deleteAlarm();
  }
  async alarm() {
    const m = await this.meta(); if (!m) return;
    const now = Date.now(), today = ilYmd(now), town = CITIES[m.town] || CITIES[0];
    // Shabbat or a holiday: the reminder waits until half an hour after it ends
    const rest = restNow(now, town);
    if (rest) { m.wait = rest.until + 30 * 60000; await this.ctx.storage.put("m", m); await this.ctx.storage.setAlarm(m.wait); return; }
    m.wait = 0;
    const due = m.plan.filter((x) => x.d <= today && !m.sent[x.d]);
    if (due.length) {
      const lines = [...new Set(due.map((x) => x.t))], v = await vapidKeys(this.ctx.storage);
      const msg = { title: "🏠 HaniaHome · " + (lines.length === 1 ? "תזכורת" : lines.length + " תזכורות"), body: lines.slice(0, 4).join(" · ").slice(0, 230), url: "/#now" };
      for (const [id, s] of Object.entries(m.subs)) { s.msg = msg; if (!(await wake(v, s.endpoint, "https://home.hania360.com"))) delete m.subs[id]; }
      for (const x of due) m.sent[x.d] = 1;
      for (const d of Object.keys(m.sent)) if (d < ilYmd(now - 60 * 864e5)) delete m.sent[d];
      m.plan = m.plan.filter((x) => x.d > today);
    }
    await this.ctx.storage.put("m", m); await this.schedule(m);
  }
}

/** /api/share/{new,get,put,key,sub,unsub,msg,plan,del} on home.hania360.com */
export async function homeShareApi(request, env) {
  if (!env.HOMESHARE) return json({ error: "off" }, 503);
  if (request.method !== "POST") return json({ error: "method" }, 405);
  const op = new URL(request.url).pathname.split("/").pop(), b = await request.json().catch(() => null);
  if (!b) return json({ error: "body" }, 400);
  if (op === "new") {
    if (!CT.test(b.ct || "")) return json({ error: "ct" }, 400);
    const id = rnd(12), w = rnd(24), stub = env.HOMESHARE.get(env.HOMESHARE.idFromName("share:" + id));
    const r = await stub.fetch("https://s/new", { method: "POST", body: JSON.stringify({ ct: b.ct, w }) });
    return r.ok ? json({ id, w, v: 1 }) : r;
  }
  if (!ID.test(b.id || "") || !TOK.test(b.w || "")) return json({ error: "id" }, 400);
  if (op === "put" && !CT.test(b.ct || "")) return json({ error: "ct" }, 400);
  if (!["get", "put", "key", "sub", "unsub", "msg", "plan", "del"].includes(op)) return json({ error: "op" }, 404);
  return env.HOMESHARE.get(env.HOMESHARE.idFromName("share:" + b.id)).fetch("https://s/" + op, { method: "POST", body: JSON.stringify(b) });
}

/** The family tree's shared copy (bayit.hania360.com/api/etzshare/{new,get,put,del}): the same box as HaniaHome's,
 *  under its own names. The tree is encrypted in the phone; the key is only in the family's link, after the #. */
export async function etzShareApi(request, env) {
  if (!env.HOMESHARE) return json({ error: "off" }, 503);
  if (request.method !== "POST") return json({ error: "method" }, 405);
  const op = new URL(request.url).pathname.split("/").pop(), b = await request.json().catch(() => null);
  if (!b) return json({ error: "body" }, 400);
  if (op === "new") {
    if (!CT.test(b.ct || "")) return json({ error: "ct" }, 400);
    const id = rnd(12), w = rnd(24), stub = env.HOMESHARE.get(env.HOMESHARE.idFromName("etz:" + id));
    const r = await stub.fetch("https://s/new", { method: "POST", body: JSON.stringify({ ct: b.ct, w }) });
    return r.ok ? json({ id, w, v: 1 }) : r;
  }
  if (!ID.test(b.id || "") || !TOK.test(b.w || "")) return json({ error: "id" }, 400);
  if (op === "put" && !CT.test(b.ct || "")) return json({ error: "ct" }, 400);
  if (!["get", "put", "del"].includes(op)) return json({ error: "op" }, 404);
  return env.HOMESHARE.get(env.HOMESHARE.idFromName("etz:" + b.id)).fetch("https://s/" + op, { method: "POST", body: JSON.stringify(b) });
}

/** bayit.hania360.com/api/etzgeo?q=: a birthplace from the family tree to a point on the map (OpenStreetMap's
 *  Nominatim), asked once for everyone and kept for a month. Only the place's name is sent, never who was born there. */
export async function etzGeo(url, ctx) {
  const q = String(url.searchParams.get("q") || "").trim().slice(0, 80);
  if (q.length < 2) return json({ error: "q" }, 400);
  const key = new Request("https://bayit.hania360.com/_geo/" + encodeURIComponent(q.toLowerCase())), cache = caches.default, hit = await cache.match(key);
  if (hit) return new Response(hit.body, { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=86400" } });
  const r = await fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=he&q=" + encodeURIComponent(q), { headers: { "user-agent": "Hania360/1.0 (https://hania360.com; family tree birthplaces)", accept: "application/json" }, signal: AbortSignal.timeout(8000) }).catch(() => null);
  if (!r || !r.ok) return json({ error: "source" }, 502);
  const a = (await r.json())[0], out = a ? { lat: +a.lat, lon: +a.lon, name: String(a.name || a.display_name || "").slice(0, 60), full: String(a.display_name || "").slice(0, 140) } : { none: true };
  const res = new Response(JSON.stringify(out), { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=" + 30 * 86400 } });
  ctx && ctx.waitUntil && ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}
