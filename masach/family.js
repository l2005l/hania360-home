// HaniaMasach (מסך): screen time a child can see. One Durable Object per family keeps each child's
// daily minutes, what was used today, whether the clock is running, and minutes earned by doing an
// activity away from the screen. The parent's link carries a secret key; each child has a link of their
// own that can only start, pause and report an activity. Nothing here blocks other apps: the timer is
// shown on the child's screen (or the TV), and the parents get a push when time is up.
// One more object ("pair") holds short TV codes: the TV shows 4 digits, the parent types them, the TV
// opens that child's screen.

import { okEndpoint, subId, vapidKeys, wake } from "../lib/webpush.js";
import { AV_ITEMS } from "../lib/kidsday.js";
import { restNow } from "../lib/homeme.js";
import { evening, addDay } from "../now/widget.js";
import { CITIES } from "../lib/cities.js";

const clean = (s, n) => String(s == null ? "" : s).replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const token = (n) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return Array.from(a, (x) => "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"[x % 57]).join(""); };
const IL = (t = Date.now()) => { const f = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(t)); const o = {}; for (const p of f) o[p.type] = p.value; return o.year + "-" + o.month + "-" + o.day; };
// Milliseconds since midnight in Israel (for a clock that was running across midnight).
const sinceMidnight = () => { const f = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jerusalem", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(new Date()); const o = {}; for (const p of f) o[p.type] = +p.value; return ((o.hour * 60 + o.minute) * 60 + o.second) * 1000; };
// Bedtime: from the chosen hour until five in the morning the screen stays closed, whatever minutes are left.
const bedMin = (k) => { const m = /^(\d{2}):(\d{2})$/.exec(k.bed || ""); return m ? +m[1] * 60 + +m[2] : null; };
const asleep = (k) => { const b = bedMin(k); if (b == null) return false; const m = Math.floor(sinceMidnight() / 60000); return m >= b || m < 300; };
const EMOJI = ["🦊", "🐼", "🦁", "🐸", "🦄", "🐙", "🐯", "🐨", "🐵", "🐬"];
const COLORS = ["#FF7A59", "#3BA3FF", "#21B573", "#B66DFF", "#FFB020", "#FF5D8F"];
const MAX_KIDS = 6, WARN = 5 * 60000, KEEP_DAYS = 14, STAR_DAY = 60;
// The Sunday that starts this week in Israel (YYYY-MM-DD).
const weekOf = (t = Date.now()) => { const d = IL(t), dow = new Date(d + "T12:00:00Z").getUTCDay(); return IL(t - dow * 864e5); };
// Shabbat or a holiday now (Jerusalem's times): the parents' pushes about rewards wait until it ends.
const resting = (t = Date.now()) => !!restNow(t, CITIES[0]);
// Safe mode: the screens rest on Shabbat and holidays (from candle lighting until it ends, in the family's town),
// and outside the hours the parents allowed. Returns null, or why and until when.
const hm2m = (s) => { const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(s || ""); return m ? +m[1] * 60 + +m[2] : null; };
function lockOf(f, now = Date.now()) {
  const sf = f.safe || {};
  if (sf.shabbat) { const r = restNow(now, CITIES[sf.town] || CITIES[0]); if (r) return { why: "shabbat", name: r.name, until: r.until }; }
  const a = hm2m(sf.from), z = hm2m(sf.to);
  if (a != null && z != null && a !== z) {
    const m = Math.floor(sinceMidnight() / 60000), open = a < z ? m >= a && m < z : m >= a || m < z;
    if (!open) { const mid = now - sinceMidnight(); return { why: "hours", from: sf.from, until: mid + a * 60000 + (m >= a ? 864e5 : 0) }; }
  }
  return null;
}
const pinHash = async (fid, pin) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("masach-pin:" + fid + ":" + pin))), (x) => x.toString(16).padStart(2, "0")).join("");
const mins = (n, lo, hi, d) => { n = Math.round(+n); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };

export class MasachFamily {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; }
  async load() { return (this.f = this.f || (await this.ctx.storage.get("f")) || null); }
  async save() { await this.ctx.storage.put("f", this.f); }

  // A new day: yesterday goes to the history, today starts from zero (a running clock keeps running from midnight).
  roll(k) {
    const today = IL();
    if (k.day === today) return;
    if (k.day) { k.hist[k.day] = Math.round((k.used + (k.run ? Date.now() - k.run : 0)) / 60000); k.sHist = k.sHist || {}; if (k.sEarn) k.sHist[k.day] = k.sEarn; }
    const cut = IL(Date.now() - KEEP_DAYS * 864e5);
    for (const d in k.hist) if (d < cut) delete k.hist[d];
    for (const d in k.sHist || {}) if (d < cut) delete k.sHist[d];
    k.day = today; k.used = 0; k.bonus = 0; k.tasks = 0; k.warned = false; k.warned1 = false; k.ended = false; k.sEarn = 0; k.sRedeem = 0;
    if (k.run) k.run = Math.max(k.run, Date.now() - sinceMidnight());
  }
  used(k) { return k.used + (k.run ? Date.now() - k.run : 0); }
  left(k) { return (k.daily + k.bonus) * 60000 - this.used(k); }
  kidView(id, k, withToken) {
    this.roll(k);
    const o = { id, name: k.name, emoji: k.emoji, color: k.color, daily: k.daily, bonus: k.bonus, bonusOn: k.bonusOn, bonusMin: k.bonusMin, maxTasks: k.maxTasks, tasks: k.tasks, running: !!k.run, left: Math.round(this.left(k) / 1000), used: Math.round(this.used(k) / 1000), hist: k.hist, bed: k.bed || "", asleep: asleep(k), read: k.read || 0,
      stars: k.stars || 0, life: k.life != null ? k.life : k.stars || 0, items: k.items || [], wear: k.wear || {}, grade: k.grade || "", starOn: k.starOn !== false, starRate: k.starRate || 10, starCap: k.starCap || 30, sRedeem: k.sRedeem || 0, sEarn: k.sEarn || 0, sHist: k.sHist || {} };
    if (withToken) o.t = k.t;
    return o;
  }
  // The family's weekly challenge: all the children's stars from learning add up to one shared goal
  // (a trip, a pizza night). A new week (from Sunday) starts again from zero with the same goal.
  goalView() {
    const g = this.f.goal; if (!g) return null;
    const wk = weekOf();
    if (g.week !== wk) { g.last = g.week ? { got: g.got || 0, done: !!g.done } : null; g.week = wk; g.got = 0; g.done = false; }
    return { title: g.title, target: g.target, got: g.got || 0, done: !!g.done, last: g.last || null };
  }
  safeView() { const sf = this.f.safe || {}; return { shabbat: !!sf.shabbat, town: sf.town || 0, from: sf.from || "", to: sf.to || "", pin: !!sf.pin }; }
  lockStop(lock) {
    if (!lock) return;
    for (const [id, k] of Object.entries(this.f.kids)) if (k.run) { k.used += Date.now() - k.run; k.run = 0; this.f.feed.push({ at: Date.now(), k: id, text: lock.why === "shabbat" ? "🕯️ " + lock.name + ": המסך נח" : "⏰ מחוץ לשעות המותרות: המסך נעצר" }); }
  }
  view(kid) {
    const f = this.f, watch = f.watch || [], hasKey = !!(this.env && this.env.YT_KEY), search = hasKey && !!f.search;
    const goal = this.goalView();
    const rewards = f.rewards || [], reqs = (f.reqs || []).filter((x) => !kid || x.k === kid).slice(-30), lock = lockOf(f), safe = this.safeView();
    this.lockStop(lock);
    if (kid) return { family: f.name, kids: [this.kidView(kid, f.kids[kid], false)], watch, search, hasKey, cc: f.cc !== false, goal, rewards, reqs, lock, safe, now: Date.now() };
    const screens = Object.entries(f.scr || {}).filter(([, s]) => s.at > Date.now() - 45000 && f.kids[s.k]).map(([scr, s]) => ({ scr, k: s.k, title: s.title || "" }));
    return { family: f.name, kids: Object.entries(f.kids).map(([id, k]) => this.kidView(id, k, true)), watch, search, hasKey, searchOn: !!f.search, cc: f.cc !== false, goal, feed: f.feed.slice(-100), screens, famTv: !!f.tvT, rewards, reqs, wkOn: f.wkOn !== false, lock, safe, now: Date.now() };
  }

  async notify(to, msg) {
    const f = this.f, v = await vapidKeys(this.ctx.storage);
    for (const [id, s] of Object.entries(f.subs)) {
      if (!to.includes(s.r)) continue;
      s.msg = { title: msg.title, body: msg.body, url: msg.url || (s.r === "p" ? "/#p-" + f.id + "-" + f.key : "/#k-" + f.id + "-" + (f.kids[s.r] && f.kids[s.r].t)) };
      if (!(await wake(v, s.endpoint, "https://masach.hania360.com"))) delete f.subs[id];
    }
  }
  // The weekly summary for the parents: an hour after Shabbat ends (Jerusalem), or after a holiday that follows it.
  weekDue(wk) {
    let at = evening(addDay(wk, 6), CITIES[0][1], CITIES[0][2], 8.5) + 3600000;
    for (let i = 0; i < 3; i++) { const r = restNow(at, CITIES[0]); if (!r) break; at = r.until + 3600000; }
    return at;
  }
  weekPending() {
    const f = this.f, now = Date.now();
    if (f.wkOn === false || !Object.values(f.subs).some((s) => s.r === "p")) return [];
    return [...new Set([weekOf(now - 3 * 864e5), weekOf(now)])].filter((wk) => f.wkSent !== wk && (!f.wkSent || wk > f.wkSent)).map((wk) => ({ wk, at: this.weekDue(wk) })).filter((x) => x.at > now - 2 * 864e5);
  }
  weekText(wk) {
    const days = Array.from({ length: 7 }, (_, i) => addDay(wk, i)), today = IL();
    return Object.values(this.f.kids).map((k) => {
      this.roll(k);
      let m = 0, st = 0, n = 0;
      for (const d of days) { if (d > today) continue; n++; m += d === today ? Math.round(this.used(k) / 60000) : (k.hist[d] || 0); st += d === today ? k.sEarn || 0 : (k.sHist || {})[d] || 0; }
      return k.emoji + " " + k.name + ": " + Math.round(m / Math.max(1, n)) + " דק׳ מסך ביום · ⭐ " + st;
    }).join(" | ");
  }
  // The next moment something happens: five minutes left, or time is up, for any running clock.
  async schedule() {
    let next = 0;
    // a family that has not had a summary yet starts with the coming Saturday night (not one about a week already over)
    if (this.f.wkSent === undefined) { const wk = weekOf(); this.f.wkSent = Date.now() < this.weekDue(wk) ? weekOf(Date.now() - 7 * 864e5) : wk; await this.save(); }
    for (const w of this.weekPending()) if (w.at > Date.now() && (!next || w.at < next)) next = w.at;
    for (const k of Object.values(this.f.kids)) {
      if (!k.run) continue;
      const left = this.left(k), at = Date.now() + (left > WARN && !k.warned ? left - WARN : left > 60000 && !k.warned1 ? left - 60000 : Math.max(0, left));
      if (!next || at < next) next = at;
      const b = bedMin(k); if (b != null) { const bt = Date.now() + (b * 60000 - sinceMidnight()); if (bt > Date.now() && bt < next) next = bt; }
    }
    if (next) await this.ctx.storage.setAlarm(Math.max(Date.now() + 1000, next)); else await this.ctx.storage.deleteAlarm();
  }
  async alarm() {
    if (!(await this.load())) return;
    for (const [id, k] of Object.entries(this.f.kids)) {
      this.roll(k);
      if (!k.run) continue;
      const left = this.left(k);
      if (asleep(k)) {
        k.used += Date.now() - k.run; k.run = 0;
        this.f.feed.push({ at: Date.now(), k: id, text: "🌙 שעת שינה, המסך נסגר" });
        await this.notify(["p", id], { title: "🌙 שעת שינה של " + k.name, body: "המסך נסגר. לילה טוב!" });
      } else if (left <= 1500) {
        k.used = (k.daily + k.bonus) * 60000; k.run = 0; k.ended = true;
        this.f.feed.push({ at: Date.now(), k: id, text: "הזמן נגמר" });
        await this.notify(["p", id], { title: "⏰ הזמן של " + k.name + " נגמר", body: k.bonusOn && k.tasks < k.maxTasks ? "אפשר להרוויח עוד " + k.bonusMin + " דקות בפעילות בלי מסך." : "זהו להיום. כל הכבוד!" });
      } else if (left <= 61500 && !k.warned1) {
        k.warned1 = true; k.warned = true;
        await this.notify([id], { title: "⏳ עוד דקה אחת", body: k.name + ", הזמן כמעט נגמר." });
      } else if (left <= WARN + 1500 && !k.warned) {
        k.warned = true;
        await this.notify([id], { title: "⏳ עוד 5 דקות מסך", body: k.name + ", כדאי לסיים את מה שמתחילים." });
      }
    }
    for (const w of this.weekPending()) {
      if (w.at > Date.now() + 1000) continue;
      this.f.wkSent = w.wk;
      await this.notify(["p"], { title: "📊 השבוע של הילדים", body: this.weekText(w.wk), url: "https://kids.hania360.com/#week" });
    }
    this.tidy(); await this.save(); await this.schedule();
  }
  tidy() { this.f.feed = this.f.feed.filter((x) => x.at > Date.now() - 7 * 864e5).slice(-100); }

  async fetch(req) {
    const url = new URL(req.url), p = url.pathname;
    const json = (o, s = 200) => Response.json(o, { status: s, headers: { "cache-control": "no-store" } });
    const b = await req.json().catch(() => ({}));
    if (p === "/pair") return this.pair(b, json);
    if (p === "/init") {
      if (await this.load()) return json({ error: "exists" }, 409);
      const names = (Array.isArray(b.kids) ? b.kids : []).map((x) => clean(x, 20)).filter(Boolean).slice(0, MAX_KIDS);
      if (!names.length) return json({ error: "kids" }, 400);
      const daily = mins(b.daily, 5, 600, 60);
      this.f = { id: b.id, key: b.key, name: clean(b.name, 30), kids: {}, next: 0, subs: {}, feed: [], created: Date.now() };
      names.forEach((n) => this.addKid(n, daily));
      await this.save();
      return json({ ok: true });
    }
    if (!(await this.load())) return json({ error: "no family" }, 404);
    const f = this.f;
    // The service worker asks what to show for its own endpoint; the key for pushes is public.
    if (p === "/msg") { const s = b.endpoint ? f.subs[await subId(b.endpoint)] : null; return json(s && s.msg ? s.msg : {}); }
    if (p === "/key") return json({ key: (await vapidKeys(this.ctx.storage)).pub });
    const parent = b.key && b.key === f.key;
    const kid = !parent && b.t ? Object.keys(f.kids).find((id) => f.kids[id].t === b.t) : null;
    // A family TV (paired once by a parent): it lists the children, and the chosen child's screen opens with that child's link.
    if (!parent && !kid && b.tv && f.tvT && b.tv === f.tvT && p === "/state") return json({ family: f.name, tv: true, kids: Object.entries(f.kids).map(([id, k]) => { const v = this.kidView(id, k, true); return { id, name: v.name, emoji: v.emoji, color: v.color, left: v.left, running: v.running, asleep: v.asleep, daily: v.daily, bonus: v.bonus, t: v.t }; }), lock: lockOf(f), now: Date.now() });
    if (!parent && !kid) return json({ error: "auth" }, 403);
    if (p === "/search") return json(await this.search(b, kid, parent));
    if (p === "/list") return json(await this.episodes(b));
    if (p === "/state") {
      const v = this.view(kid);
      const scr = kid && /^[A-Za-z0-9]{6,20}$/.test(String(b.scr || "")) ? String(b.scr) : "";
      if (scr) {
        f.scr = f.scr || {};
        const s = f.scr[scr] || {};
        if (s.cmd && b.ack && b.ack === s.cmd.id) delete s.cmd;
        f.scr[scr] = { k: kid, at: Date.now(), title: clean(b.now, 80), cmd: s.k === kid ? s.cmd : undefined };
        for (const [x, y] of Object.entries(f.scr)) if (y.at < Date.now() - 864e5) delete f.scr[x];
        v.cmd = f.scr[scr].cmd || null;
      }
      if (parent && !(await this.ctx.storage.getAlarm())) await this.schedule();
      await this.save(); return json(v);
    }
    if (p !== "/op") return json({ error: "not found" }, 404);

    const id = kid || (f.kids[b.k] ? b.k : ""), k = id ? f.kids[id] : null;
    if (k) this.roll(k);
    switch (b.op) {
      case "start": if (!k) return json({ error: "kid" }, 400); if (asleep(k) && kid) return json({ error: "bed" }, 400); if (kid && lockOf(f)) return json({ error: "lock" }, 400); if (!k.run && this.left(k) > 0) { k.run = Date.now(); k.ended = false; } break;
      case "pause": if (!k) return json({ error: "kid" }, 400); if (k.run) { k.used += Date.now() - k.run; k.run = 0; } break;
      case "sub": { // pushes: the parents hear when time is up and when minutes were earned; a child hears "5 minutes left"
        const ep = b.sub && b.sub.endpoint; if (!okEndpoint(ep)) return json({ error: "endpoint" }, 400);
        f.subs[await subId(ep)] = { endpoint: ep, r: parent ? "p" : kid, msg: null };
        await this.save(); await this.schedule(); return json({ ok: true });
      }
      case "unsub": if (b.endpoint) delete f.subs[await subId(b.endpoint)]; await this.save(); return json({ ok: true });
      case "star": { // stars from learning and routines in HaniaKids (English, math, homework, the evening routine)
        if (!k) return json({ error: "kid" }, 400);
        const n = mins(b.n, 1, 10, 1), src = clean(b.src, 24) || "לימוד";
        if ((k.sEarn || 0) >= STAR_DAY) return json(Object.assign(this.view(kid), { capped: true }));
        const add = Math.min(n, STAR_DAY - (k.sEarn || 0));
        k.life = (k.life != null ? k.life : k.stars || 0) + add;
        k.stars = (k.stars || 0) + add; k.sEarn = (k.sEarn || 0) + add;
        if (f.goal && this.goalView() && !f.goal.done) {
          f.goal.got = (f.goal.got || 0) + add;
          if (f.goal.got >= f.goal.target) {
            f.goal.done = true;
            f.feed.push({ at: Date.now(), k: id, text: "🏆 המטרה המשותפת הושגה: " + f.goal.title });
            await this.save();
            await this.notify(["p", ...Object.keys(f.kids)], { title: "🏆 כל הכבוד! הגעתם ל־" + f.goal.target + " כוכבים", body: "המטרה המשותפת של השבוע: " + f.goal.title });
          }
        }
        const last = f.feed[f.feed.length - 1];
        if (last && last.k === id && last.src === src && Date.now() - last.at < 3 * 3600000) { last.n = (last.n || 0) + add; last.text = "⭐ +" + last.n + " · " + src; last.at = Date.now(); }
        else f.feed.push({ at: Date.now(), k: id, src, n: add, text: "⭐ +" + add + " · " + src });
        break;
      }
      case "redeem": { // 10 stars become screen minutes, as the parents set (and up to their daily limit)
        if (!k) return json({ error: "kid" }, 400);
        const rate = k.starRate || 10, cap = k.starCap || 30;
        if (k.starOn === false) return json({ error: "stars off" }, 400);
        if ((k.stars || 0) < 10) return json({ error: "few stars" }, 400);
        if ((k.sRedeem || 0) + rate > cap) return json({ error: "cap" }, 400);
        if (asleep(k)) return json({ error: "bed" }, 400);
        k.stars -= 10; k.bonus += rate; k.sRedeem = (k.sRedeem || 0) + rate; k.warned = false; k.warned1 = false; k.ended = false;
        f.feed.push({ at: Date.now(), k: id, text: "⭐ 10 כוכבים → +" + rate + " דק׳" });
        await this.save();
        await this.notify(["p"], { title: "⭐ " + k.name + " המיר/ה כוכבים", body: "10 כוכבים מלמידה → " + rate + " דקות מסך" });
        break;
      }
      case "buy": { // something for the character, once, with stars
        if (!k) return json({ error: "kid" }, 400);
        const it = AV_ITEMS.find((x) => x[0] === b.item); if (!it) return json({ error: "item" }, 400);
        k.items = k.items || []; k.wear = k.wear || {};
        if (!k.items.includes(it[0])) {
          if ((k.stars || 0) < it[4]) return json({ error: "few stars" }, 400);
          if (k.life == null) k.life = k.stars || 0;
          k.stars -= it[4]; k.items.push(it[0]);
          f.feed.push({ at: Date.now(), k: id, text: "🛍️ " + it[1] + " " + it[2] + " לדמות · ⭐ " + it[4] });
        }
        k.wear[it[3]] = it[0];
        break;
      }
      case "wear": { // put on (or take off) something already bought
        if (!k) return json({ error: "kid" }, 400);
        const slot = ["hat", "acc", "bg"].includes(b.slot) ? b.slot : ""; if (!slot) return json({ error: "slot" }, 400);
        k.wear = k.wear || {};
        const it = AV_ITEMS.find((x) => x[0] === b.item && x[3] === slot);
        if (it && (k.items || []).includes(it[0])) k.wear[slot] = it[0]; else delete k.wear[slot];
        break;
      }
      case "ask": { // a reward from the parents' list: the stars are held until a parent answers
        if (!k) return json({ error: "kid" }, 400);
        const r = (f.rewards || []).find((x) => x.id === b.r); if (!r) return json({ error: "reward" }, 404);
        f.reqs = f.reqs || [];
        if (f.reqs.some((x) => x.k === id && x.r === r.id && x.st === "wait")) return json({ error: "waiting" }, 400);
        if ((k.stars || 0) < r.p) return json({ error: "few stars" }, 400);
        if (k.life == null) k.life = k.stars || 0;
        k.stars -= r.p;
        f.reqs.push({ id: token(8), k: id, r: r.id, e: r.e, t: r.t, p: r.p, at: Date.now(), st: "wait" });
        f.reqs = f.reqs.filter((x) => x.st === "wait" || x.at > Date.now() - 30 * 864e5).slice(-40);
        f.feed.push({ at: Date.now(), k: id, text: "🎁 ביקש/ה: " + r.e + " " + r.t + " (⭐ " + r.p + ")" });
        await this.save();
        if (!resting()) await this.notify(["p"], { title: "🎁 " + k.name + " מבקש/ת פרס", body: r.e + " " + r.t + " · ⭐ " + r.p + ". מאשרים בבית של הילדים.", url: "https://kids.hania360.com/#rewards" });
        break;
      }
      case "pinOk": {
        if (!parent) return json({ error: "parent" }, 403);
        const sf = f.safe || {}; if (!sf.pin) return json({ ok: true });
        if ((f.pinWait || 0) > Date.now()) return json({ ok: false, wait: Math.ceil((f.pinWait - Date.now()) / 1000) });
        const ok = (await pinHash(f.id, String(b.pin || "").slice(0, 8))) === sf.pin;
        f.pinBad = ok ? 0 : (f.pinBad || 0) + 1; if (f.pinBad >= 5) { f.pinBad = 0; f.pinWait = Date.now() + 5 * 60000; }
        await this.save(); return json({ ok });
      }
      case "task": { // the child did something away from the screen and earns minutes
        if (!kid) return json({ error: "kid" }, 400);
        if (!k.bonusOn || k.tasks >= k.maxTasks || asleep(k)) return json({ error: "no bonus" }, 400);
        k.tasks++; k.bonus += k.bonusMin; k.warned = false; k.warned1 = false; k.ended = false;
        const t = clean(b.text, 60) || "פעילות בלי מסך";
        f.feed.push({ at: Date.now(), k: id, text: t + " · +" + k.bonusMin + " דק׳" });
        await this.save();
        await this.notify(["p"], { title: "⭐ " + k.name + " הרוויח/ה " + k.bonusMin + " דקות", body: t });
        break;
      }
      default: {
        if (!parent) return json({ error: "parent" }, 403);
        switch (b.op) {
          case "add": if (!k) return json({ error: "kid" }, 400); { const m = mins(b.min, -600, 600, 0); k.bonus += m; if (m > 0) { k.warned = false; k.warned1 = false; k.ended = false; } f.feed.push({ at: Date.now(), k: id, text: (m > 0 ? "+" : "") + m + " דק׳ מההורים" }); } break;
          case "reset": if (!k) return json({ error: "kid" }, 400); k.used = 0; k.bonus = 0; k.tasks = 0; k.warned = false; k.warned1 = false; k.ended = false; if (k.run) k.run = Date.now(); break;
          case "kid": {
            if (b.remove) { if (!k) return json({ error: "kid" }, 400); delete f.kids[id]; for (const [sid, s] of Object.entries(f.subs)) if (s.r === id) delete f.subs[sid]; break; }
            if (k) {
              if (b.name !== undefined) k.name = clean(b.name, 20) || k.name;
              if (b.daily !== undefined) k.daily = mins(b.daily, 5, 600, k.daily);
              if (b.bonusOn !== undefined) k.bonusOn = !!b.bonusOn;
              if (b.bonusMin !== undefined) k.bonusMin = mins(b.bonusMin, 5, 60, k.bonusMin);
              if (b.bed !== undefined) k.bed = /^([01]\d|2[0-3]):[0-5]\d$/.test(String(b.bed)) ? String(b.bed) : "";
              if (b.maxTasks !== undefined) k.maxTasks = mins(b.maxTasks, 1, 6, k.maxTasks);
              if (b.read !== undefined) k.read = mins(b.read, 0, 3, 0);
              if (b.grade !== undefined) k.grade = ["א", "ב", "ג", "ד", "ה", "ו", "ז", "ח", "ט"].includes(b.grade) ? b.grade : "";
              if (b.starOn !== undefined) k.starOn = !!b.starOn;
              if (b.starRate !== undefined) k.starRate = mins(b.starRate, 5, 30, 10);
              if (b.starCap !== undefined) k.starCap = mins(b.starCap, 5, 120, 30);
              if (b.emoji !== undefined && EMOJI.includes(b.emoji)) k.emoji = b.emoji;
            } else {
              if (Object.keys(f.kids).length >= MAX_KIDS) return json({ error: "full" }, 400);
              const n = clean(b.name, 20); if (!n) return json({ error: "name" }, 400);
              this.addKid(n, mins(b.daily, 5, 600, 60));
            }
            break;
          }
          case "family": f.name = clean(b.name, 30); break;
          case "rewardAdd": { // the parents' list of rewards a child can ask for with stars
            f.rewards = f.rewards || [];
            if (f.rewards.length >= 20) return json({ error: "full" }, 400);
            const t = clean(b.t, 30); if (!t) return json({ error: "title" }, 400);
            const e = /^\p{Extended_Pictographic}[\u{FE0F}\u{200D}\p{Extended_Pictographic}]*$/u.test(String(b.e || "")) && String(b.e).length <= 8 ? String(b.e) : "🎁";
            f.rewards.push({ id: token(6), e, t, p: mins(b.p, 5, 2000, 30) });
            break;
          }
          case "rewardDel": f.rewards = (f.rewards || []).filter((x) => x.id !== b.id); break;
          case "answer": { // yes: the reward is theirs (the stars are spent); no: the stars go back
            const q = (f.reqs || []).find((x) => x.id === b.id && x.st === "wait"); if (!q) return json({ error: "request" }, 404);
            const kk = f.kids[q.k];
            q.st = b.ok ? "ok" : "no"; q.done = Date.now();
            if (!b.ok && kk) kk.stars = (kk.stars || 0) + q.p;
            if (kk) f.feed.push({ at: Date.now(), k: q.k, text: b.ok ? "🎁 קיבל/ה: " + q.e + " " + q.t : "↩️ " + q.t + ": לא עכשיו, ⭐ " + q.p + " חזרו" });
            await this.save();
            if (kk && !resting()) await this.notify([q.k], { title: b.ok ? "🎉 אישרו לך: " + q.e + " " + q.t : "↩️ " + q.t + ": לא עכשיו", body: b.ok ? "כל הכבוד על הכוכבים!" : "הכוכבים חזרו לארנק שלך." });
            break;
          }
          case "wkOn": f.wkOn = !!b.on; break;
          case "safe": { // safe mode: Shabbat and holidays (in which town), the allowed hours, the parents' PIN
            const sf = f.safe = f.safe || {};
            if (b.shabbat !== undefined) sf.shabbat = !!b.shabbat;
            if (b.town !== undefined) sf.town = CITIES[+b.town] ? +b.town : 0;
            if (b.from !== undefined) sf.from = hm2m(b.from) != null ? String(b.from) : "";
            if (b.to !== undefined) sf.to = hm2m(b.to) != null ? String(b.to) : "";
            if (b.pin !== undefined) { const pin = String(b.pin || ""); if (pin && !/^\d{4,8}$/.test(pin)) return json({ error: "pin" }, 400); sf.pin = pin ? await pinHash(f.id, pin) : ""; }
            break;
          }
          case "goal": { // the parents set (or clear) the weekly family challenge
            const title = clean(b.title, 40);
            if (!title) { delete f.goal; break; }
            const target = mins(b.target, 10, 1000, 100), had = f.goal && f.goal.week === weekOf();
            f.goal = { title, target, week: weekOf(), got: had ? f.goal.got || 0 : 0, done: had ? (f.goal.got || 0) >= target : false, last: f.goal ? f.goal.last || null : null };
            break;
          }
          case "watchAdd": { // a YouTube video, playlist or channel the parents chose; the children watch only these
            f.watch = f.watch || [];
            if (f.watch.length >= 60) return json({ error: "full" }, 400);
            const w = await ytItem(String(b.url || ""));
            if (!w) return json({ error: "link" }, 400);
            if (!f.watch.some((x) => x.type === w.type && x.id === w.id)) f.watch.unshift(w);
            break;
          }
          case "searchOn": f.search = !!b.on; break;
          case "cc": f.cc = !!b.on; break;
          case "watchDel": f.watch = (f.watch || []).filter((x) => !(x.type === b.type && x.id === b.id)); break;
          case "pairTv": { // sends one child's screen (or, with k "*", the whole family's "who's watching?") to a TV that shows a 4-digit code
            if (!(k || b.k === "*") || !/^\d{4}$/.test(String(b.code || ""))) return json({ error: "code" }, 400);
            if (b.k === "*" && !f.tvT) f.tvT = token(16);
            const link = b.k === "*" ? "/#tvf-" + f.id + "-" + f.tvT : "/#k-" + f.id + "-" + k.t;
            const r = await this.env.MASACH.get(this.env.MASACH.idFromName("pair")).fetch("https://m/pair", { method: "POST", body: JSON.stringify({ op: "give", code: b.code, link }) }).then((x) => x.json());
            if (!r.ok) return json({ error: "code" }, 404);
            break;
          }
          case "tvReset": f.tvT = token(16); f.scr = {}; break; // every family TV must be paired again
          case "tvCmd": { // the phone as a remote: play one of the family's videos on that TV, or stop
            const s = f.scr && f.scr[String(b.scr || "")];
            if (!s || s.at < Date.now() - 90000) return json({ error: "screen" }, 404);
            if (b.cmd === "stop") s.cmd = { id: token(6), c: "stop" };
            else if (b.cmd === "play") {
              const w = (f.watch || []).find((x) => x.type === (b.w && b.w.type) && x.id === (b.w && b.w.id));
              if (!w) return json({ error: "video" }, 400);
              s.cmd = { id: token(6), c: "play", w: { type: w.type, id: w.id, title: w.title, thumb: w.thumb || "" } };
            } else return json({ error: "cmd" }, 400);
            break;
          }
          default: return json({ error: "op" }, 400);
        }
      }
    }
    this.tidy(); await this.save(); await this.schedule();
    return json(this.view(kid));
  }
  // YouTube search for the children, when the parents allowed it: strict SafeSearch, only videos that can be
  // embedded, Hebrew first. Each search costs the shared daily quota, so results are cached for a day and
  // each family has a daily limit.
  async search(b, kid, parent) {
    const f = this.f, key = this.env && this.env.YT_KEY;
    if (!key) return { error: "nokey" };
    if (!f.search && !parent) return { error: "off" };
    const q = clean(b.q, 60).toLowerCase(); if (q.length < 2) return { items: [] };
    const today = IL(); if (f.sDay !== today) { f.sDay = today; f.sCount = 0; }
    // The parents search channels, playlists and videos to add to the list; the children search videos only.
    const all = !!(b.all && parent);
    const url = "https://www.googleapis.com/youtube/v3/search?part=snippet" + (all ? "&type=channel,playlist,video" : "&type=video&videoEmbeddable=true") + "&safeSearch=strict&maxResults=" + (all ? 20 : 24) + "&regionCode=IL&relevanceLanguage=he&q=" + encodeURIComponent(q);
    const ck = new Request("https://masach.hania360.com/yt-search?" + (all ? "all=2&" : "") + "q=" + encodeURIComponent(q)), cache = caches.default;
    let hit = await cache.match(ck).catch(() => null), j = hit ? await hit.json().catch(() => null) : null;
    if (!j) {
      if (f.sCount >= 60) return { error: "limit" };
      f.sCount++; await this.save();
      const r = await fetch(url + "&key=" + encodeURIComponent(key)).catch(() => null);
      if (!r || !r.ok) return { error: "yt" };
      const raw = await r.json().catch(() => null);
      const t = (x) => clean(String(x || "").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&"), 80);
      const th = (x) => { const u = x.snippet.thumbnails && (x.snippet.thumbnails.medium || x.snippet.thumbnails.default); return u && /^https:\/\/(i\.ytimg\.com|yt\d\.ggpht\.com|yt\d\.googleusercontent\.com)\//.test(u.url) ? u.url : ""; };
      j = { items: ((raw && raw.items) || []).filter((x) => x.id && x.snippet && x.snippet.liveBroadcastContent !== "live").map((x) =>
        x.id.videoId ? { type: "v", id: x.id.videoId, title: t(x.snippet.title), ch: t(x.snippet.channelTitle), chId: /^UC[A-Za-z0-9_-]{22}$/.test(x.snippet.channelId || "") ? x.snippet.channelId : "", thumb: "https://i.ytimg.com/vi/" + x.id.videoId + "/mqdefault.jpg" }
        : x.id.channelId ? { type: "c", id: x.id.channelId, title: t(x.snippet.title), ch: "ערוץ", thumb: th(x) }
        : x.id.playlistId ? { type: "p", id: x.id.playlistId, title: t(x.snippet.title), ch: "רשימת השמעה · " + t(x.snippet.channelTitle), thumb: th(x) } : null).filter(Boolean) };
      await cache.put(ck, new Response(JSON.stringify(j), { headers: { "content-type": "application/json", "cache-control": "public, max-age=86400" } })).catch(() => {});
    }
    if (kid) { f.feed.push({ at: Date.now(), k: kid, text: "חיפש/ה ביוטיוב: " + q }); this.tidy(); await this.save(); }
    return j;
  }
  // The episodes of a series or channel on the family's list (so a child picks a chapter, not only "play all").
  async episodes(b) {
    const key = this.env && this.env.YT_KEY, id = String(b.id || "");
    if (!key) return { error: "nokey" };
    if (!(this.f.watch || []).some((w) => w.type === "p" && w.id === id)) return { error: "list" };
    const ck = new Request("https://masach.hania360.com/yt-list?id=" + encodeURIComponent(id)), cache = caches.default;
    const hit = await cache.match(ck).catch(() => null), j0 = hit ? await hit.json().catch(() => null) : null;
    if (j0) return j0;
    const r = await fetch("https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,status&maxResults=50&playlistId=" + encodeURIComponent(id) + "&key=" + encodeURIComponent(key)).catch(() => null);
    if (!r || !r.ok) return { error: "yt" };
    const raw = await r.json().catch(() => null);
    const t = (x) => clean(String(x || "").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&"), 80);
    const j = { items: ((raw && raw.items) || []).filter((x) => x.snippet && x.snippet.resourceId && YT_ID.test(x.snippet.resourceId.videoId || "") && !/^(Private|Deleted) video$/.test(x.snippet.title || "") && !(x.status && x.status.privacyStatus === "private"))
      .map((x) => ({ type: "v", id: x.snippet.resourceId.videoId, title: t(x.snippet.title), thumb: "https://i.ytimg.com/vi/" + x.snippet.resourceId.videoId + "/mqdefault.jpg" })) };
    await cache.put(ck, new Response(JSON.stringify(j), { headers: { "content-type": "application/json", "cache-control": "public, max-age=21600" } })).catch(() => {});
    return j;
  }
  addKid(name, daily) {
    const i = this.f.next++;
    this.f.kids["k" + i] = { name, emoji: EMOJI[i % EMOJI.length], color: COLORS[i % COLORS.length], daily, t: token(8), day: IL(), used: 0, bonus: 0, tasks: 0, run: 0, warned: false, ended: false, bonusOn: true, bonusMin: 10, maxTasks: 3, hist: {} };
  }

  // ---- TV codes (only in the "pair" object) ----
  async pair(b, json) {
    const now = Date.now(), all = (await this.ctx.storage.get("codes")) || {};
    for (const c in all) if (all[c].exp < now) delete all[c];
    if (b.op === "new") {
      let code; do { code = String(1000 + Math.floor(Math.random() * 9000)); } while (all[code]);
      const secret = token(12); all[code] = { secret, exp: now + 15 * 60000, link: "" };
      await this.ctx.storage.put("codes", all);
      return json({ code, secret });
    }
    if (b.op === "give") { const c = all[b.code]; if (!c || c.link) return json({ ok: false }); c.link = String(b.link).slice(0, 80); await this.ctx.storage.put("codes", all); return json({ ok: true }); }
    if (b.op === "wait") { const c = all[b.code]; if (!c || c.secret !== b.secret) return json({ gone: true }); if (c.link) { delete all[b.code]; await this.ctx.storage.put("codes", all); return json({ link: c.link }); } return json({}); }
    return json({ error: "op" }, 400);
  }
}

// ---- YouTube links the parents add: a video, a playlist, or a channel (its uploads playlist) ----
const YT_ID = /^[A-Za-z0-9_-]{11}$/, LIST_ID = /^[A-Za-z0-9_-]{12,64}$/;
async function oembed(u) {
  const r = await fetch("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent(u), { headers: { "user-agent": "Mozilla/5.0 (HaniaMasach)" } }).catch(() => null);
  return r && r.ok ? r.json().catch(() => null) : null;
}
export async function ytItem(raw) {
  let u; try { u = new URL(/^https?:\/\//.test(raw.trim()) ? raw.trim() : "https://" + raw.trim()); } catch { return null; }
  const host = u.hostname.replace(/^(www|m|music)\./, "");
  if (!["youtube.com", "youtu.be", "youtube-nocookie.com"].includes(host)) return null;
  const path = u.pathname.split("/").filter(Boolean);
  let v = host === "youtu.be" ? path[0] : u.searchParams.get("v") || (["shorts", "live", "embed"].includes(path[0]) ? path[1] : "");
  const list = u.searchParams.get("list");
  if (list && LIST_ID.test(list) && !/^(RD|WL|LL)/.test(list)) { // a playlist (also when the link is a video inside one)
    const o = await oembed("https://www.youtube.com/playlist?list=" + list);
    return { type: "p", id: list, title: clean(o && o.title, 80) || "רשימת השמעה", thumb: o && /^https:\/\/i\.ytimg\.com\//.test(o.thumbnail_url || "") ? o.thumbnail_url : (v && YT_ID.test(v) ? "https://i.ytimg.com/vi/" + v + "/hqdefault.jpg" : "") };
  }
  if (v && YT_ID.test(v)) {
    const o = await oembed("https://www.youtube.com/watch?v=" + v);
    if (!o) return null;
    return { type: "v", id: v, title: clean(o.title, 80), thumb: "https://i.ytimg.com/vi/" + v + "/hqdefault.jpg" };
  }
  // A channel: /channel/UC..., /@name, /c/name or /user/name. Its uploads are the playlist "UU" + the rest of the id.
  let uc = path[0] === "channel" && /^UC[A-Za-z0-9_-]{22}$/.test(path[1] || "") ? path[1] : "";
  let title = "";
  if (!uc && path[0] && (path[0].startsWith("@") || ["c", "user"].includes(path[0]))) {
    const r = await fetch("https://www.youtube.com/" + path.slice(0, path[0].startsWith("@") ? 1 : 2).map(encodeURIComponent).join("/").replace("%40", "@"), { headers: { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0 Safari/537.36", "accept-language": "he,en;q=0.8", cookie: "CONSENT=YES+1" } }).catch(() => null);
    const html = r && r.ok ? await r.text().catch(() => "") : "";
    const m = html.match(/"(?:channelId|externalId)":"(UC[A-Za-z0-9_-]{22})"/) || html.match(/channel\/(UC[A-Za-z0-9_-]{22})/);
    uc = m ? m[1] : "";
    const t = html.match(/<meta property="og:title" content="([^"]{1,120})"/); title = t ? t[1].replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"') : "";
  }
  if (!uc) return null;
  const up = "UU" + uc.slice(2), o = await oembed("https://www.youtube.com/playlist?list=" + up);
  return { type: "p", id: up, title: clean(title || (o && String(o.title || "").replace(/^Uploads from /i, "")), 80) || "ערוץ ביוטיוב", thumb: o && /^https:\/\/i\.ytimg\.com\//.test(o.thumbnail_url || "") ? o.thumbnail_url : "" };
}

// A child says what to look for: a few seconds of audio become Hebrew text (Whisper on Workers AI),
// only for a child's link of a real family, counted in the shared limits like HaniaSefer's recordings.
async function hear(b, env, stub) {
  const json = (o, s = 200) => Response.json(o, { status: s, headers: { "cache-control": "no-store" } });
  if (!env.AI) return json({ error: "unavailable" }, 503);
  if (!/^[A-Za-z0-9]{6,20}$/.test(b.f || "") || !(b.t || b.key)) return json({ error: "auth" }, 403);
  const audio = typeof b.audio === "string" && b.audio.length <= 700000 && /^[A-Za-z0-9+/=]+$/.test(b.audio) ? b.audio : "";
  if (!audio) return json({ error: "input" }, 400);
  const ok = await stub(b.f).fetch("https://m/state", { method: "POST", body: JSON.stringify(b.key ? { f: b.f, key: String(b.key) } : { f: b.f, t: String(b.t) }) });
  if (!ok.ok) return json({ error: "auth" }, 403);
  if (env.SIPUR) {
    const lim = await env.SIPUR.get(env.SIPUR.idFromName("limits")).fetch("https://l/", { method: "POST", body: JSON.stringify({ device: "f" + b.f + "xxxxxxxx", ns: "masachh:", perDevice: 80, perDay: 1500 }) }).then((r) => r.json()).catch(() => ({ ok: true }));
    if (!lim.ok) return json({ error: "limit" }, 429);
  }
  try {
    const out = await env.AI.run("@cf/openai/whisper-large-v3-turbo", { audio, language: "he", vad_filter: true });
    const text = clean(out && out.text, 60).replace(/[.!?,]+$/, "");
    return json({ text });
  } catch { return json({ error: "hear" }, 502); }
}

/** masach.hania360.com/api/masach/*: create a family, read it, change it, pair a TV. */
export async function masachApi(req, env, url) {
  if (!env.MASACH) return Response.json({ error: "not configured" }, { status: 503 });
  const stub = (id) => env.MASACH.get(env.MASACH.idFromName("f:" + id));
  const mm = url.pathname.match(/^\/api\/masach\/(new|state|op|key|msg|tv|search|hear|list)$/);
  if (!mm) return Response.json({ error: "not found" }, { status: 404 });
  if (req.method !== "POST") return Response.json({ error: "method" }, { status: 405 });
  const body = await req.text();
  if (body.length > 4000) return Response.json({ error: "size" }, { status: 413 });
  let b = {}; try { b = JSON.parse(body || "{}"); } catch { return Response.json({ error: "json" }, { status: 400 }); }
  if (mm[1] === "hear") return hear(b, env, stub);
  if (mm[1] === "tv") return env.MASACH.get(env.MASACH.idFromName("pair")).fetch("https://m/pair", { method: "POST", body: JSON.stringify({ op: b.op === "wait" ? "wait" : "new", code: String(b.code || ""), secret: String(b.secret || "") }) });
  if (mm[1] === "new") {
    const id = token(10), key = token(14);
    const r = await stub(id).fetch("https://m/init", { method: "POST", body: JSON.stringify(Object.assign({}, b, { id, key })) });
    const j = await r.json();
    return Response.json(j.ok ? { id, key } : j, { status: r.status });
  }
  if (!/^[A-Za-z0-9]{6,20}$/.test(b.f || "")) return Response.json({ error: "family" }, { status: 400 });
  return stub(b.f).fetch("https://m/" + mm[1], { method: "POST", body });
}
