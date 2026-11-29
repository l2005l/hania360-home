// HaniaSport alerts and predictions, on the server.
//
// SportHub (one Durable Object): the phones that asked for alerts on their teams. While one of those teams plays,
// it looks at the day's games every minute and sends: an hour before, kickoff, every goal (football) and full time.
// It sends nothing while it is Shabbat or a holiday in the phone's town (HaniaDat's times, lib/homeme.js restNow);
// what happened then waits, and one summary goes out after it ends. The push itself goes through HaniaDat's
// reminder service (ShabbatHub /internal/send), whose key the phone's subscription was made with.
//
// SportGroup (one Durable Object per group): predictions for family and friends. It keeps only names, a hashed
// key per member and the guesses; the worker checks each guess against the fixture list (only before kickoff) and
// counts the points from the results. No money, no prizes.
import { restNow, townOf } from "../lib/homeme.js";

const FOTMOB = "https://www.fotmob.com/api/data";
const EURO = "https://feeds.incrowdsports.com/provider/euroleague-feeds";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36";
const enc = new TextEncoder();
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const idOf = async (s) => b64u(await crypto.subtle.digest("SHA-256", enc.encode(s))).slice(0, 32);
const clean = (s, n) => String(s == null ? "" : s).replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, n);
const HOSTS = [/(^|\.)fcm\.googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)notify\.windows\.com$/];
const okEndpoint = (u) => { try { const x = new URL(u); return x.protocol === "https:" && u.length <= 800 && HOSTS.some((h) => h.test(x.hostname)); } catch { return false; } };
const ilDay = (t) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date(t)).replace(/-/g, "");
const ilHour = (t) => +new Date(t).toLocaleString("en-GB", { hour: "2-digit", hour12: false, timeZone: "Asia/Jerusalem" }) % 24;
const hm = (t) => new Date(t).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jerusalem" });
async function getJson(url, ttl) {
  const r = await fetch(url, { headers: { "user-agent": UA, accept: "application/json" }, cf: { cacheTtl: ttl, cacheEverything: true } });
  if (!r.ok) throw new Error(url + " " + r.status);
  return r.json();
}
const scoreOf = (s) => { const m = /^(\d+)\s*-\s*(\d+)$/.exec(String(s || "")); return m ? [+m[1], +m[2]] : null; };
// a score inside a sentence: separate numbers with a spaced dash, so each one stays next to its team in RTL text
const line = (h, a, sh, sa) => h + " " + sh + " – " + sa + " " + a;

export class SportHub {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; }

  async subs() { return [...(await this.ctx.storage.list({ prefix: "s:" })).entries()]; }

  // one message to one phone, unless it is Shabbat or a holiday there: then it waits for the summary
  async send(key, s, title, body, url, sumLine) {
    const c = townOf(s.town), rest = restNow(Date.now(), c);
    if (rest) {
      if (s.al.sum && sumLine) { const k = "q:" + key.slice(2), q = (await this.ctx.storage.get(k)) || { until: rest.until, lines: [] }; q.until = rest.until; if (!q.lines.includes(sumLine)) q.lines.push(sumLine); q.lines = q.lines.slice(-12); await this.ctx.storage.put(k, q); }
      return;
    }
    if (!title || !this.env || !this.env.SHABBAT) return;
    try {
      const r = await this.env.SHABBAT.get(this.env.SHABBAT.idFromName("hub")).fetch("https://internal/internal/send", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: s.endpoint, title, body, url }) });
      if (r.status === 400) await this.ctx.storage.delete(key);
    } catch {}
  }

  // the summaries whose Shabbat or holiday has ended
  async summaries(now) {
    let wake = 0;
    for (const [k, q] of await this.ctx.storage.list({ prefix: "q:" })) {
      const s = await this.ctx.storage.get("s:" + k.slice(2));
      if (!s) { await this.ctx.storage.delete(k); continue; }
      const rest = restNow(now, townOf(s.town));
      if (rest) { if (!wake || rest.until < wake) wake = rest.until; continue; }
      await this.ctx.storage.delete(k);
      if (q.lines.length) await this.send("s:" + k.slice(2), s, "🌙 שבוע טוב! מה היה בזמן שלא היו התראות", q.lines.join(" · ").slice(0, 170), "/", null);
    }
    return wake;
  }

  async alarm() {
    const now = Date.now(), all = await this.subs();
    if (!all.length) { await this.ctx.storage.deleteAlarm(); return; }
    const teams = new Set(), hoops = new Set();
    for (const [, s] of all) { (s.teams || []).forEach((t) => teams.add(+t)); (s.hoops || []).forEach((h) => hoops.add(h)); }
    const fol = (ids, kind) => all.filter(([, s]) => s.al[kind] && ids.some((id) => typeof id === "number" ? (s.teams || []).includes(id) : (s.hoops || []).includes(id)));
    let soon = Infinity, busy = false;

    // football: the day's games in every league (yesterday's too after midnight, tomorrow's late in the evening)
    const days = [ilDay(now)]; if (ilHour(now) < 4) days.push(ilDay(now - 864e5)); if (ilHour(now) >= 22) days.push(ilDay(now + 864e5));
    const games = [];
    if (teams.size) for (const d of days) {
      try {
        const j = await getJson(FOTMOB + "/matches?date=" + d + "&timezone=Asia/Jerusalem&ccode3=ISR", 30);
        for (const l of j.leagues || []) for (const m of l.matches || []) if (teams.has(+m.home.id) || teams.has(+m.away.id)) games.push({ ...m, league: l.name });
      } catch {}
    }
    for (const m of games) {
      const id = +m.id, st = m.status || {}, k = "m:" + id, was = (await this.ctx.storage.get(k)) || {}, ko = Date.parse(st.utcTime);
      const H = m.home.name, A = m.away.name, ids = [+m.home.id, +m.away.id], url = "/#m/" + id, sc = scoreOf(st.scoreStr), live = st.started && !st.finished && !st.cancelled;
      const names = (s) => [(s.names && s.names[m.home.id]) || H, (s.names && s.names[m.away.id]) || A];
      if (st.cancelled) { await this.ctx.storage.put(k, { ...was, done: 1, at: now }); continue; }
      if (!was.pre && !st.started && now >= ko - 62 * 6e4 && now < ko) {
        for (const [key, s] of fol(ids, "pre")) { const [h, a] = names(s); await this.send(key, s, "⏰ בעוד שעה: " + h + " – " + a, m.league + " · " + hm(ko), url, null); }
        was.pre = 1;
      }
      if (st.started && !was.ko && now - ko < 40 * 6e4) {
        for (const [key, s] of fol(ids, "ko")) { const [h, a] = names(s); await this.send(key, s, "⚽ התחיל: " + h + " – " + a, m.league, url, null); }
      }
      if (st.started) was.ko = 1;
      if (sc && was.sc && (sc[0] > was.sc[0] || sc[1] > was.sc[1]) && !st.finished) {
        let who = "";
        try { const d = await getJson(FOTMOB + "/matchDetails?matchId=" + id, 10); const g = ((d.content && d.content.matchFacts && d.content.matchFacts.events && d.content.matchFacts.events.events) || []).filter((e) => e.type === "Goal").pop(); if (g) who = (g.nameStr || "") + " " + g.time + (g.overloadTime ? "+" + g.overloadTime : "") + "'"; } catch {}
        for (const [key, s] of fol(ids, "goal")) { const [h, a] = names(s); await this.send(key, s, "⚽ גול! " + line(h, a, sc[0], sc[1]), who || m.league, url, null); }
      }
      if (sc) was.sc = sc;
      if (st.finished && !was.ft) {
        const fin = sc || was.sc || [0, 0];
        for (const [key, s] of all.filter(([, s]) => ids.some((x) => (s.teams || []).includes(x)) && (s.al.ft || s.al.sum))) {
          const [h, a] = names(s), txt = line(h, a, fin[0], fin[1]);
          if (s.al.ft) await this.send(key, s, "🏁 סיום: " + txt, m.league, url, txt);
          else await this.send(key, s, "", "", url, txt); // summary only
        }
        was.ft = 1;
      }
      was.at = now; await this.ctx.storage.put(k, was);
      if (live || (!st.finished && ko - now < 70 * 6e4)) busy = true;
      else if (!st.finished && ko > now) soon = Math.min(soon, ko - 62 * 6e4);
    }

    // basketball: EuroLeague (TEL, HTA) and EuroCup (JER): an hour before, tip-off and the final score
    for (const [comp, season, codes] of [["E", "E2026", ["TEL", "HTA"]], ["U", "U2026", ["JER"]]]) {
      for (const code of codes.filter((c) => hoops.has(c))) {
        let gs = [];
        try { gs = (await getJson(EURO + "/v2/competitions/" + comp + "/seasons/" + season + "/games?teamCode=" + code, 30)).data || []; } catch { continue; }
        for (const g of gs) {
          const ko = Date.parse(g.date); if (!(ko > now - 6 * 3600e3 && ko < now + 3 * 3600e3)) { if (ko > now && g.status !== "result") soon = Math.min(soon, ko - 62 * 6e4); continue; }
          const k = "b:" + g.identifier, was = (await this.ctx.storage.get(k)) || {}, ids = [g.home.code, g.away.code];
          const H = { TEL: "מכבי תל אביב", HTA: "הפועל תל אביב", JER: "הפועל ירושלים" }[g.home.code] || g.home.editorialName || g.home.name, A = { TEL: "מכבי תל אביב", HTA: "הפועל תל אביב", JER: "הפועל ירושלים" }[g.away.code] || g.away.editorialName || g.away.name;
          if (!was.pre && g.status !== "live" && g.status !== "result" && now >= ko - 62 * 6e4 && now < ko) { for (const [key, s] of fol(ids, "pre")) await this.send(key, s, "⏰ בעוד שעה: " + H + " – " + A, "🏀 " + (comp === "E" ? "יורוליג" : "יורוקאפ") + " · " + hm(ko), "/#hoops", null); was.pre = 1; }
          if (g.status === "live" && !was.ko) { for (const [key, s] of fol(ids, "ko")) await this.send(key, s, "🏀 התחיל: " + H + " – " + A, comp === "E" ? "יורוליג" : "יורוקאפ", "/#hoops", null); was.ko = 1; }
          if (g.status === "result" && !was.ft) {
            const txt = line(H, A, g.home.score, g.away.score);
            for (const [key, s] of all.filter(([, s]) => ids.some((x) => (s.hoops || []).includes(x)) && (s.al.ft || s.al.sum))) { if (s.al.ft) await this.send(key, s, "🏁 סיום: " + txt, "🏀", "/#hoops", txt); else await this.send(key, s, "", "", "/#hoops", txt); }
            was.ft = 1;
          }
          await this.ctx.storage.put(k, { ...was, at: now });
          if (g.status === "live" || (g.status !== "result" && ko - now < 70 * 6e4)) busy = true;
        }
      }
    }

    const wake = await this.summaries(now);
    // forget games older than three days
    for (const p of ["m:", "b:"]) for (const [k, v] of await this.ctx.storage.list({ prefix: p })) if (now - (v.at || 0) > 3 * 864e5) await this.ctx.storage.delete(k);
    let next = busy ? now + 60e3 : Math.min(now + 30 * 6e4, soon);
    if (wake) next = Math.min(next, wake + 90e3);
    await this.ctx.storage.setAlarm(Math.max(now + 30e3, next));
  }

  async fetch(req) {
    const url = new URL(req.url), b = await req.json().catch(() => null), json = (o, s = 200) => Response.json(o, { status: s });
    if (!b || !okEndpoint(b.endpoint)) return json({ error: "endpoint" }, 400);
    const key = "s:" + (await idOf(b.endpoint));
    if (url.pathname === "/unsub") { await this.ctx.storage.delete(key); await this.ctx.storage.delete("q:" + key.slice(2)); return json({ ok: true }); }
    const teams = (Array.isArray(b.teams) ? b.teams : []).map(Number).filter((x) => x > 0 && x < 1e10).slice(0, 12);
    const hoops = (Array.isArray(b.hoops) ? b.hoops : []).filter((x) => ["TEL", "HTA", "JER"].includes(x));
    const al = {}; for (const k of ["pre", "ko", "goal", "ft", "sum"]) al[k] = b.al && b.al[k] ? 1 : 0;
    const names = {}; for (const t of teams) if (b.names && b.names[t]) names[t] = clean(b.names[t], 30);
    await this.ctx.storage.put(key, { endpoint: b.endpoint, teams, hoops, al, names, town: clean(b.town, 80), at: Date.now() });
    if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now() + 5000);
    return json({ ok: true });
  }
}

export class SportGroup {
  constructor(ctx) { this.ctx = ctx; }
  async fetch(req) {
    const p = new URL(req.url).pathname, b = await req.json().catch(() => ({})), json = (o, s = 200) => Response.json(o, { status: s }), st = this.ctx.storage;
    const meta = await st.get("meta");
    if (p === "/new") {
      if (meta) return json({ error: "exists" }, 409);
      await st.put("meta", { name: clean(b.name, 40), created: Date.now() });
      return this.join(b);
    }
    if (!meta) return json({ error: "gone" }, 404);
    if (p === "/join") { const n = (await st.list({ prefix: "u:" })).size; if (n >= 60) return json({ error: "full" }, 409); return this.join(b); }
    const u = await st.get("u:" + clean(b.mid, 16));
    if (!u || u.key !== (await idOf(String(b.key || "")))) return json({ error: "member" }, 403);
    if (p === "/pick") {
      const mine = (await st.get("p:" + b.mid)) || {};
      for (const x of (Array.isArray(b.picks) ? b.picks : []).slice(0, 40)) mine[x.m] = [x.h, x.a, Date.now()];
      // keep the last two seasons at most
      const ids = Object.keys(mine); if (ids.length > 900) ids.sort((a, c) => mine[a][2] - mine[c][2]).slice(0, ids.length - 900).forEach((k) => delete mine[k]);
      await st.put("p:" + b.mid, mine);
      return json({ ok: true });
    }
    if (p === "/leave") { await st.delete("u:" + b.mid); await st.delete("p:" + b.mid); return json({ ok: true }); }
    if (p === "/view") {
      const members = [];
      for (const [k, v] of await st.list({ prefix: "u:" })) members.push({ mid: k.slice(2), name: v.name, joined: v.joined, picks: (await st.get("p:" + k.slice(2))) || {} });
      return json({ name: meta.name, created: meta.created, me: b.mid, members });
    }
    return json({ error: "not found" }, 404);
  }
  async join(b) {
    const mid = Array.from(crypto.getRandomValues(new Uint8Array(6)), (x) => (x % 36).toString(36)).join(""), key = b64u(crypto.getRandomValues(new Uint8Array(18)));
    await this.ctx.storage.put("u:" + mid, { name: clean(b.me, 24) || "אורח", key: await idOf(key), joined: Date.now() });
    return Response.json({ mid, key, name: (await this.ctx.storage.get("meta")).name });
  }
}

// ---------- the worker's side: /api/sport/alerts/* and /api/sport/g/* (POST) ----------
const pts = (g, r) => { if (!g || !r) return null; if (g[0] === r[0] && g[1] === r[1]) return 3; return Math.sign(g[0] - g[1]) === Math.sign(r[0] - r[1]) ? 1 : 0; };
export async function sportPost(request, env, p, league) {
  const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
  if (request.method !== "POST") return json({ error: "method" }, 405);
  const origin = request.headers.get("origin");
  if (origin && !/^https:\/\/(sport\.hania360\.com|[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev)$/.test(origin) && !/^http:\/\/localhost(:\d+)?$/.test(origin)) return json({ error: "origin" }, 403);
  const b = await request.json().catch(() => null);
  if (!b || typeof b !== "object") return json({ error: "body" }, 400);

  if (p === "alerts/sub" || p === "alerts/unsub") {
    if (!env.SPORTHUB) return json({ error: "off" }, 503);
    const endpoint = p === "alerts/sub" ? b.sub && b.sub.endpoint : b.endpoint;
    const r = await env.SPORTHUB.get(env.SPORTHUB.idFromName("hub")).fetch("https://hub/" + (p === "alerts/sub" ? "sub" : "unsub"), { method: "POST", body: JSON.stringify({ ...b, endpoint }) });
    return json(await r.json(), r.status);
  }

  if (!p.startsWith("g/") || !env.SPORTG) return json({ error: "not found" }, 404);
  const op = p.slice(2), stub = (gid) => env.SPORTG.get(env.SPORTG.idFromName("g:" + gid)), call = (gid, path, body) => stub(gid).fetch("https://g/" + path, { method: "POST", body: JSON.stringify(body) }).then(async (r) => [r.status, await r.json()]);
  if (op === "new") {
    const name = clean(b.name, 40), me = clean(b.me, 24);
    if (!name || !me) return json({ error: "name" }, 400);
    const gid = Array.from(crypto.getRandomValues(new Uint8Array(10)), (x) => "abcdefghijkmnpqrstuvwxyz23456789"[x % 32]).join("");
    const [s, j] = await call(gid, "new", { name, me });
    return json(s === 200 ? { gid, ...j } : j, s);
  }
  const gid = String(b.gid || "");
  if (!/^[a-z0-9]{10}$/.test(gid)) return json({ error: "gid" }, 400);
  if (op === "join") { const me = clean(b.me, 24); if (!me) return json({ error: "name" }, 400); const [s, j] = await call(gid, "join", { me }); return json(j, s); }
  if (op === "leave") { const [s, j] = await call(gid, "leave", { mid: b.mid, key: b.key }); return json(j, s); }

  // guesses and the view need the fixture list (Ligat ha'Al)
  const L = await league().catch(() => null);
  if (!L) return json({ error: "source" }, 502);
  const now = Date.now(), byId = new Map(L.matches.map((m) => [m.id, m])), locked = (m) => m.done || m.live || m.off || Date.parse(m.utc) <= now;
  if (op === "pick") {
    const ok = [], late = [];
    for (const x of (Array.isArray(b.picks) ? b.picks : []).slice(0, 40)) {
      const m = byId.get(+x.m), h = Math.round(+x.h), a = Math.round(+x.a);
      if (!m || !(h >= 0 && h <= 20) || !(a >= 0 && a <= 20)) continue;
      if (locked(m)) late.push(m.id); else ok.push({ m: m.id, h, a });
    }
    const [s, j] = await call(gid, "pick", { mid: b.mid, key: b.key, picks: ok });
    return json(s === 200 ? { ok: true, saved: ok.length, late } : j, s);
  }
  if (op === "view") {
    const [s, v] = await call(gid, "view", { mid: b.mid, key: b.key });
    if (s !== 200) return json(v, s);
    const res = (m) => (m.done || m.live) && scoreOf(m.score);
    const table = v.members.map((u) => { let pt = 0, exact = 0, hits = 0; for (const [mid, g] of Object.entries(u.picks)) { const m = byId.get(+mid), r = m && m.done && scoreOf(m.score), x = pts(g, r); if (x == null) continue; pt += x; if (x === 3) exact++; if (x >= 1) hits++; } return { mid: u.mid, name: u.name, pts: pt, exact, hits }; })
      .sort((a, c) => c.pts - a.pts || c.exact - a.exact || a.name.localeCompare(c.name, "he"));
    // the rounds still open for guessing (the next two), and the last round with results
    const openR = [...new Set(L.matches.filter((m) => !locked(m)).sort((a, c) => (a.utc < c.utc ? -1 : 1)).map((m) => m.round))].slice(0, 2);
    const lastR = Math.max(0, ...L.matches.filter((m) => m.done).map((m) => +m.round || 0));
    const me = v.members.find((u) => u.mid === b.mid) || { picks: {} };
    const round = (r) => { const ms = L.matches.filter((m) => m.round === r).sort((a, c) => (a.utc < c.utc ? -1 : 1)); if (!ms.length) return null;
      return { round: r, matches: ms.map((m) => { const lk = locked(m), g = me.picks[m.id], rr = res(m);
        return { id: m.id, utc: m.utc, home: m.home, away: m.away, done: m.done, live: m.live, score: m.score, min: m.min, locked: lk, mine: g ? { h: g[0], a: g[1] } : null,
          n: lk ? 0 : v.members.filter((u) => u.picks[m.id]).length,
          picks: lk ? v.members.filter((u) => u.picks[m.id]).map((u) => ({ mid: u.mid, name: u.name, h: u.picks[m.id][0], a: u.picks[m.id][1], pts: rr ? pts(u.picks[m.id], rr) : null })) : [] }; }) }; };
    return json({ name: v.name, members: table, open: openR.map(round).filter(Boolean), last: lastR ? round(lastR) : null });
  }
  return json({ error: "not found" }, 404);
}
