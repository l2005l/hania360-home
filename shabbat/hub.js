// HaniaShabbat reminders: one Durable Object keeps, per phone (its push subscription), the next
// candle-lighting times the page computed for its town, and wakes the phone with an empty Web Push
// the chosen minutes before each one. The service worker then asks /api/shabbat/msg what to show.

import { passUser } from "../lib/account.js";

const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const enc = new TextEncoder();
const HOSTS = [/(^|\.)fcm\.googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)notify\.windows\.com$/];
const okEndpoint = (u) => { try { const x = new URL(u); return x.protocol === "https:" && u.length <= 800 && HOSTS.some((h) => h.test(x.hostname)); } catch { return false; } };
const clean = (s, n) => String(s == null ? "" : s).replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, n);
const hm = (t) => new Date(t).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jerusalem" });
async function idOf(endpoint) { return b64u(await crypto.subtle.digest("SHA-256", enc.encode(endpoint))).slice(0, 32); }

export class ShabbatHub {
  constructor(ctx) { this.ctx = ctx; }

  async vapid() {
    let v = await this.ctx.storage.get("vapid");
    if (v) return v;
    const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    v = { pub: b64u(await crypto.subtle.exportKey("raw", kp.publicKey)), jwk: await crypto.subtle.exportKey("jwk", kp.privateKey) };
    await this.ctx.storage.put("vapid", v);
    return v;
  }
  async wake(endpoint) {
    const v = await this.vapid(), key = await crypto.subtle.importKey("jwk", v.jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
    const part = (o) => b64u(enc.encode(JSON.stringify(o)));
    const body = part({ typ: "JWT", alg: "ES256" }) + "." + part({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "https://shabbat.hania360.com" });
    const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(body));
    try {
      const r = await fetch(endpoint, { method: "POST", headers: { Authorization: "vapid t=" + body + "." + b64u(sig) + ", k=" + v.pub, TTL: "1800", Urgency: "high", "Content-Length": "0" } });
      return !(r.status === 404 || r.status === 410);
    } catch { return true; }
  }

  // The next reminder of a subscription: the first candle lighting whose reminder time has not passed.
  // Five lists per phone: candle lighting ("s:"), a daily zman ("z:"), holiday evenings ("h:": Chanukah, the Omer), car tests ("c:"), HaniaKasefet ("v:", only the times: every message says just "a reminder in the vault"),
  // and prayers ("t:": the chosen prayers, with what is said differently that day).
  async allSubs() {
    const all = new Map();
    for (const p of ["s:", "z:", "h:", "t:", "c:", "v:"]) for (const [k, v] of await this.ctx.storage.list({ prefix: p })) all.set(k, v);
    return all;
  }
  nextOf(r, now) {
    for (const it of r.items) { const at = it.t - r.before * 60000; if (at > (r.last || 0) && it.t > now) return { at, it }; }
    return null;
  }
  async schedule() {
    const now = Date.now(), all = await this.allSubs();
    let next = 0;
    for (const r of all.values()) { const n = this.nextOf(r, now); if (n && (!next || n.at < next)) next = n.at; }
    if (next) await this.ctx.storage.setAlarm(Math.max(now + 1000, next)); else await this.ctx.storage.deleteAlarm();
  }
  async alarm() {
    const now = Date.now(), all = await this.allSubs();
    for (const [k, r] of all) {
      const n = this.nextOf(r, now);
      if (!n) { if (r.items.every((it) => it.t < now - 864e5 * 14)) await this.ctx.storage.delete(k); continue; }
      if (n.at > now + 30000) continue;
      // paused from the reminders center: this one passes quietly
      if (r.pause && now < r.pause) { r.last = n.at; await this.ctx.storage.put(k, r); continue; }
      const mins = Math.max(1, Math.round((n.it.t - now) / 60000));
      const h = Math.round(mins / 60), when = mins < 55 ? "בעוד " + mins + " דקות" : h === 1 ? "בעוד שעה" : h === 2 ? "בעוד שעתיים" : "בעוד " + h + " שעות";
      r.msg = k.startsWith("c:") || k.startsWith("v:")
        ? { title: n.it.label, body: r.city, url: "/", at: now }
        : k.startsWith("t:")
        ? { title: n.it.label, body: r.city, url: k.split(":")[2] ? "/#" + k.split(":")[2] : "/#tefila", at: now }
        : k.startsWith("h:")
        ? { title: n.it.label + " · " + hm(n.it.t), body: when + " · " + r.city, url: "/", at: now }
        : k.startsWith("z:")
        ? { title: "⏰ " + n.it.label + " ב־" + hm(n.it.t), body: when + " · " + r.city, url: "/", at: now }
        : { title: "🕯️ הדלקת נרות ב־" + hm(n.it.t), body: when + " · " + r.city + " · " + n.it.label + ". שבת שלום!", url: "/", at: now };
      r.last = n.at;
      await this.ctx.storage.put(k, r);
      if (!(await this.wake(r.endpoint))) await this.ctx.storage.delete(k);
    }
    await this.schedule();
  }

  async fetch(req) {
    const url = new URL(req.url), p = url.pathname;
    const json = (o, s = 200) => Response.json(o, { status: s, headers: { "cache-control": "no-store" } });
    if (p === "/api/shabbat/key") return json({ key: (await this.vapid()).pub });
    if (req.method !== "POST") return json({ error: "method" }, 405);
    const b = await req.json().catch(() => null);
    // From another Durable Object only (HaniaShigra's family: "a child finished the routine"): one message now.
    // The public routes pass on the request as it came, so its host is never "internal".
    if (url.hostname === "internal" && p === "/internal/send") {
      if (!b || !okEndpoint(b.endpoint)) return json({ error: "endpoint" }, 400);
      const k = "f:" + (await idOf(b.endpoint));
      await this.ctx.storage.put(k, { endpoint: b.endpoint, msg: { title: clean(b.title, 70), body: clean(b.body, 180), url: /^\/(#[a-z]+(\/\d{1,12})?)?$/.test(b.url || "") ? b.url : "/", at: Date.now() } });
      if (!(await this.wake(b.endpoint))) await this.ctx.storage.delete(k);
      return json({ ok: true });
    }
    if (p === "/api/shabbat/msg") {
      if (!b || typeof b.endpoint !== "string") return json({});
      // Candle lighting and the daily zman reminders share a phone; the most recent message wins.
      const id = await idOf(b.endpoint), a = await this.ctx.storage.get("s:" + id), z = await this.ctx.storage.get("z:" + id), h = await this.ctx.storage.get("h:" + id), t = await this.ctx.storage.get("t:" + id), c = await this.ctx.storage.get("c:" + id), v = await this.ctx.storage.get("v:" + id), f = await this.ctx.storage.get("f:" + id);
      const more = [...(await this.ctx.storage.list({ prefix: "t:" + id + ":" })).values(), ...(await this.ctx.storage.list({ prefix: "h:" + id + ":" })).values()].map((x) => x && x.msg);
      const m = [a && a.msg, z && z.msg, h && h.msg, t && t.msg, c && c.msg, v && v.msg, f && f.msg, ...more].filter(Boolean).sort((x, y) => (y.at || 0) - (x.at || 0))[0];
      return json(m || {});
    }
    if (p === "/api/shabbat/unsub") {
      if (b && typeof b.endpoint === "string") await this.ctx.storage.delete(await slotOf(b, b.endpoint));
      await this.schedule();
      return json({ ok: true });
    }
    // The reminders center (hania360.com/reminders): every list a signed-in person set, from every app and phone.
    // Only the worker sets x-hania-uid (from Hania Pass); a request without it sees nothing.
    if (p === "/api/shabbat/mine" || p === "/api/shabbat/mine-op") {
      const uid = req.headers.get("x-hania-uid");
      if (!uid) return json({ error: "signin" }, 401);
      const now = Date.now(), all = await this.allSubs(), mine = [...all].filter(([, r]) => r.uid === uid);
      if (p === "/api/shabbat/mine-op") {
        const op = b && b.op, pick = op === "pauseAll" || op === "resumeAll" ? mine : mine.filter(([k]) => k === (b && b.key));
        for (const [k, r] of pick) {
          if (op === "del") { await this.ctx.storage.delete(k); continue; }
          if (op === "pause" || op === "pauseAll") r.pause = Math.min(now + 8 * 864e5, Math.max(now, +b.until || 0));
          if (op === "resume" || op === "resumeAll") r.pause = 0;
          if (op === "before" && ["s", "z", "h"].includes(k[0])) { r.before = Math.min(240, Math.max(10, +b.before || 60)); r.last = 0; }
          await this.ctx.storage.put(k, r);
        }
        await this.schedule();
      }
      const list = [...(await this.allSubs())].filter(([, r]) => r.uid === uid).map(([k, r]) => ({ key: k, kind: k[0], app: r.app || (k.split(":")[2] || ""), host: r.host || "", city: r.city, before: r.before, pause: r.pause && r.pause > now ? r.pause : 0,
        next: r.items.filter((it) => it.t > now).slice(0, 3).map((it) => ({ t: it.t, label: it.label })), count: r.items.filter((it) => it.t > now).length }));
      return json({ list });
    }
    if (p === "/api/shabbat/sub") {
      const endpoint = b && b.sub && b.sub.endpoint;
      if (!okEndpoint(endpoint)) return json({ error: "endpoint" }, 400);
      const now = Date.now();
      const items = (Array.isArray(b.items) ? b.items : []).map((x) => ({ t: +x.t, label: clean(x.label, b.kind === "t" || b.kind === "c" || b.kind === "v" ? 70 : 40) })).filter((x) => x.t > now - 864e5 && x.t < now + (b.kind === "c" || b.kind === "v" ? 400 : 120) * 864e5).sort((a, c) => a.t - c.t).slice(0, b.kind === "t" ? 100 : 40);
      // HaniaCheck ("c:") reminds about car tests months ahead, so its items may reach further.
      if (!items.length) return json({ error: "items" }, 400);
      const k = await slotOf(b, endpoint), old = (await this.ctx.storage.get(k)) || {};
      // the same app's list from before it had its own slot: drop it, so nothing comes twice
      if (appOf(b)) { const lk = b.kind + ":" + (await idOf(endpoint)), legacy = await this.ctx.storage.get(lk); if (legacy && (b.kind === "h" ? (legacy.items || []).length && legacy.items.every((x) => /^🕎/.test(x.label || "")) : legacy.city === (clean(b.city, 30) || "העיר שלך"))) await this.ctx.storage.delete(lk); }
      const before = Math.min(240, Math.max(10, +b.before || 60));
      const uid = req.headers.get("x-hania-uid") || old.uid || "", host = clean(req.headers.get("x-hania-host") || old.host || "", 40);
      await this.ctx.storage.put(k, { endpoint, before, city: clean(b.city, 30) || "העיר שלך", items, last: old.before === before ? old.last || 0 : 0, msg: old.msg || null, uid, host, app: appOf(b) || old.app || "", pause: old.pause || 0 });
      await this.schedule();
      return json({ ok: true });
    }
    return json({ error: "not found" }, 404);
  }
}

// Several apps keep daily reminders of kind "t" (HaniaDat's prayers, HaniaLimud, HaniaFit, HaniaShigra, HaniaMatalot).
// Inside a hub page they share one phone address, so each app gets its own slot ("t:<id>:<app>"); before, the last app to
// save its list replaced the others' (a missed Daf Yomi reminder). HaniaDat's prayers keep the plain "t:<id>".
function appOf(b) { return b && (b.kind === "t" || b.kind === "h") && typeof b.app === "string" && /^[a-z]{2,12}$/.test(b.app) ? b.app : ""; }
async function slotOf(b, endpoint) { const a = appOf(b); return (["z", "h", "t", "c", "v"].includes(b.kind) ? b.kind + ":" : "s:") + (await idOf(endpoint)) + (a ? ":" + a : ""); }

export async function shabbatApi(req, env) {
  if (!env.SHABBAT) return Response.json({ error: "not configured" }, { status: 503 });
  const u = new URL(req.url), p = u.pathname;
  if (p === "/api/shabbat/sub" || p === "/api/shabbat/mine" || p === "/api/shabbat/mine-op") {
    // a copy of the request with who is signed in (from Hania Pass) and which site sent it; never taken from outside
    const h = new Headers(req.headers); h.delete("x-hania-uid"); h.delete("x-hania-host");
    const who = await passUser(req, env).catch(() => null);
    if (who) h.set("x-hania-uid", who.id);
    h.set("x-hania-host", u.hostname);
    req = new Request(req.url, { method: req.method, headers: h, body: req.method === "POST" ? await req.arrayBuffer() : undefined });
  }
  return env.SHABBAT.get(env.SHABBAT.idFromName("hub")).fetch(req);
}
