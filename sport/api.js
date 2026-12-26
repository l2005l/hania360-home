import { sportPost } from "./hub.js";
import { beitarCalendar } from "./beitar-calendar.js";
// HaniaSport: the data behind sport.hania360.com. Public sources, cached at the edge for a few minutes and cut down to what the page shows:
//   - Israeli football (Ligat ha'Al, the Leumit League, the State Cup): the tables and top scorers from the English Wikipedia
//     season articles (written by its editors, credited on the page), the fixtures and results round by round from TheSportsDB;
//   - world football (the big five leagues, the three European cups, the national team, Israelis abroad): ESPN's public feeds;
//   - EuroLeague (Maccabi and Hapoel Tel Aviv): the EuroLeague feeds; the Portland Trail Blazers on ESPN (Deni Avdija's team).
// Nothing personal goes out; "my team" lives only on the phone.

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36"; // ESPN refuses non-browser agents
const BOT = "Hania360/1.0 (https://hania360.com; sport pages)"; // Wikipedia and TheSportsDB ask for an honest agent
const EURO = "https://feeds.incrowdsports.com/provider/euroleague-feeds";
const ESPN = "https://site.api.espn.com/apis/site/v2/sports";
const SOC = ESPN + "/soccer";
const SOC2 = "https://site.api.espn.com/apis/v2/sports/soccer";
// ESPN's athlete and search pages: the site.api host first (it answers servers), the site.web host as a second try
const WEBS = ["https://site.api.espn.com/apis/common/v3", "https://site.web.api.espn.com/apis/common/v3"];
const TSDB = "https://www.thesportsdb.com/api/v1/json/123";
const WIKI = "https://en.wikipedia.org/w/api.php";

// Ids the page sees. Israeli clubs keep the numbers the page has always used (so "my team" survives);
// everything else lives in its own range: ESPN matches, teams and players, and TheSportsDB's Israeli matches.
const IM = 1e11, XM = 2e11, XT = 3e11, XP = 4e11;
export const kindOf = (id) => id >= XP && id < XP + 1e10 ? "ep" : id >= XT && id < XT + 1e10 ? "et" : id >= XM && id < XM + 1e10 ? "em" : id >= IM && id < IM + 1e10 ? "im" : "il";

// Hebrew names for the teams people here look for. Everything else keeps its own (English) name.
export const HE = {
  10181: "הפועל תל אביב", 7855: "מכבי תל אביב", 9754: "הפועל באר שבע", 8173: "בית״ר ירושלים", 10185: "מכבי חיפה",
  1832: "מכבי נתניה", 8718: "בני סכנין", 8301: "הפועל חיפה", 7929: "מכבי פתח תקווה", 459591: "הפועל ירושלים",
  2095: "עירוני קריית שמונה", 9755: "הפועל פתח תקווה", 89753: "הפועל רמת גן", 543580: "עירוני טבריה",
  8566: "מכבי בני ריינה", 9752: "מ.ס. אשדוד", 4467: "הפועל חדרה", 9758: "בני יהודה",
  // the Leumit League
  1177310: "הפועל כפר שלם", 2096: "הפועל רעננה", 426452: "הפועל עפולה", 1691614: "מ.ס. קריית ים", 1831: "הפועל ראשון לציון",
  2534: "מכבי אחי נצרת", 6280: "הפועל כפר סבא", 1830: "מכבי קריית גת", 752833: "מ.ס. כפר קאסם", 2097: "מכבי הרצליה",
  1691612: "עירוני מודיעין", 196257: "מכבי יפו", 2093: "הפועל עכו",
  8567: "נבחרת ישראל",
};
// English names (Wikipedia, TheSportsDB, ESPN) to those ids
const ISR = [[/maccabi\W*tel/, 7855], [/hapoel\W*tel/, 10181], [/be.?er\W*sheva|beersheba/, 9754], [/beitar/, 8173], [/maccabi\W*haifa/, 10185], [/netanya/, 1832],
  [/sakhnin/, 8718], [/hapoel\W*haifa/, 8301], [/maccabi\W*peta/, 7929], [/hapoel\W*jerusalem/, 459591], [/ramat\W*gan/, 89753], [/kiryat\W*shmona/, 2095],
  [/hapoel\W*peta/, 9755], [/tiberias/, 543580], [/kfar\W*shalem/, 1177310], [/ashdod/, 9752], [/bnei\W*yehuda/, 9758], [/ra.?anana/, 2096], [/reineh|raina/, 8566],
  [/afula/, 426452], [/kiryat\W*yam/, 1691614], [/rishon/, 1831], [/nazareth/, 2534], [/kfar\W*saba/, 6280], [/kiryat\W*gat/, 1830], [/qasim|qasem|kassem/, 752833],
  [/herzliya/, 2097], [/modi.?in/, 1691612], [/jaffa|yafo/, 196257], [/hapoel\W*(acre|akko)/, 2093], [/hadera/, 4467]];
const isrId = (name) => { const n = String(name || "").toLowerCase(); const x = ISR.find(([r]) => r.test(n)); return x ? x[1] : 0; };
const ilTeam = (name) => { const id = isrId(name); return { id, name: HE[id] || String(name || "").trim() }; };
// ESPN's ids for Israeli clubs (and the national team), so their European games land on the same team page
const ESPN_IL = { 524: 7855, 611: 10185, 13083: 9754, 5218: 8173, 5945: 1832, 9577: 8301, 2983: 7929, 8329: 8718, 8327: 2095, 20970: 459591, 21517: 8566, 22311: 543580, 5269: 9752, 19255: 4467, 461: 8567 };
const IL_ESPN = Object.fromEntries(Object.entries(ESPN_IL).map(([e, f]) => [f, +e]));
const looksIsraeli = (n) => /^(maccabi|hapoel|beitar|bnei|ironi|m\.?s\.? ashdod|f\.?c\.? ashdod)\b/i.test(String(n || "").trim());
const esTeam = (t) => { t = t || {}; const n = t.shortDisplayName || t.displayName || t.name || "", il = ESPN_IL[t.id] || (looksIsraeli(t.displayName || n) ? isrId(t.displayName || n) : 0); return { id: il || XT + +t.id, name: HE[il] || n, color: t.color ? "#" + t.color : "" }; };

const EURO_HE = { TEL: "מכבי תל אביב", HTA: "הפועל תל אביב" };
// Hebrew for ESPN's competitions (by their slug), and for competition names in English
const SLUG = { "eng.1": "פרמייר ליג", "esp.1": "לה ליגה", "ita.1": "סרייה A", "ger.1": "בונדסליגה", "fra.1": "ליג 1", "uefa.champions": "ליגת האלופות", "uefa.europa": "הליגה האירופית",
  "uefa.europa.conf": "הקונפרנס ליג", "uefa.champions_qual": "מוקדמות ליגת האלופות", "uefa.europa_qual": "מוקדמות הליגה האירופית", "uefa.europa.conf_qual": "מוקדמות הקונפרנס ליג",
  "uefa.nations": "ליגת האומות", "fifa.friendly": "משחק ידידות", "club.friendly": "משחק ידידות", "fifa.worldq.uefa": "מוקדמות המונדיאל", "uefa.euroq": "מוקדמות היורו", "fifa.world": "המונדיאל",
  "uefa.euro": "היורו", "eng.2": "צ׳מפיונשיפ", "eng.fa": "הגביע האנגלי", "eng.league_cup": "גביע הליגה האנגלי", "esp.copa_del_rey": "גביע המלך", "ita.coppa_italia": "גביע איטליה",
  "ger.dfb_pokal": "גביע גרמניה", "fra.coupe_de_france": "גביע צרפת", "por.1": "הליגה הפורטוגלית", "ned.1": "ארדיביזי", "bel.1": "הליגה הבלגית", "tur.1": "הליגה הטורקית", "sco.1": "הליגה הסקוטית",
  "gre.1": "הליגה היוונית", "usa.1": "MLS", "uefa.super_cup": "הסופר קאפ האירופי", "eng.charity": "מגן הקהילה", "ger.2": "בונדסליגה 2", "esp.2": "לה ליגה 2", "ita.2": "סרייה B", "fra.2": "ליג 2" };
const COMP = [[/^Ligat ha'?Al|Israeli Premier/i, "ליגת העל"], [/Leumit/i, "הליגה הלאומית"], [/State Cup/i, "גביע המדינה"], [/Champions League Qual/i, "מוקדמות ליגת האלופות"], [/Champions League/i, "ליגת האלופות"],
  [/Europa League Qual/i, "מוקדמות הליגה האירופית"], [/Europa League/i, "הליגה האירופית"], [/Conference League Qual/i, "מוקדמות הקונפרנס ליג"], [/Conference League/i, "הקונפרנס ליג"], [/Nations League/i, "ליגת האומות"],
  [/World Cup Qual/i, "מוקדמות המונדיאל"], [/World Cup/i, "המונדיאל"], [/Euro.* Qual/i, "מוקדמות היורו"], [/Friendl/i, "משחק ידידות"], [/Premier League/i, "פרמייר ליג"], [/LaLiga|La Liga|Spanish/i, "לה ליגה"],
  [/Serie A|Italian/i, "סרייה A"], [/Bundesliga|German/i, "בונדסליגה"], [/Ligue 1|French/i, "ליג 1"], [/Eredivisie|Dutch/i, "ארדיביזי"], [/Portug/i, "הליגה הפורטוגלית"], [/Turkish/i, "הליגה הטורקית"],
  [/Belgian/i, "הליגה הבלגית"], [/Scottish/i, "הליגה הסקוטית"], [/Greek/i, "הליגה היוונית"], [/Championship/i, "צ׳מפיונשיפ"]];
const compHe = (n) => { n = String(n || ""); const x = COMP.find(([r]) => r.test(n)); return x ? x[1] : n; };
const slugHe = (slug, name) => SLUG[slug] || compHe(name);

const json = (o, s = 200, maxAge = 120) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=" + maxAge, "access-control-allow-origin": "*" } });
async function get(url, ctx, ttl = 120, agent = UA) {
  const cache = typeof caches !== "undefined" ? caches.default : null, key = new Request(url);
  if (cache) { const hit = await cache.match(key); if (hit) return hit.json(); }
  const r = await fetch(url, { headers: { "user-agent": agent, "api-user-agent": agent, accept: "application/json" }, cf: { cacheTtl: ttl, cacheEverything: true } });
  if (!r.ok) throw new Error(url.replace(/^https:\/\/([^/]+).*$/, "$1") + " " + r.status);
  const body = await r.text();
  if (cache) { const put = cache.put(key, new Response(body, { headers: { "content-type": "application/json", "cache-control": "public, max-age=" + ttl } })); if (ctx && ctx.waitUntil) ctx.waitUntil(put); }
  return JSON.parse(body);
}
// A whole answer kept for a while, so a page view costs one cache read
async function memo(name, ttl, ctx, fn) {
  const cache = typeof caches !== "undefined" ? caches.default : null, key = new Request("https://cache.invalid/sport-" + name);
  if (cache) { const hit = await cache.match(key); if (hit) return hit.json(); }
  const out = await fn();
  if (cache) { const put = cache.put(key, new Response(JSON.stringify(out), { headers: { "content-type": "application/json", "cache-control": "public, max-age=" + ttl } })); if (ctx && ctx.waitUntil) ctx.waitUntil(put); }
  return out;
}
let webAt = 0;
async function web(path, ctx, ttl) {
  let err;
  for (let k = 0; k < WEBS.length; k++) { const i = (webAt + k) % WEBS.length; try { const d = await get(WEBS[i] + path, ctx, ttl); webAt = i; return d; } catch (e) { err = e; } }
  throw err;
}
// a few at a time, so a cold start doesn't flood a free source
async function pool(items, n, fn) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]).catch(() => null); } }));
  return out;
}
const byUtc = (a, b) => (a.utc || "9") < (b.utc || "9") ? -1 : 1;
const seasonStart = () => { const d = new Date(Date.now() + 2 * 3600e3); return d.getUTCMonth() >= 6 ? d.getUTCFullYear() : d.getUTCFullYear() - 1; };

/* ---------------- ESPN: status, a game row, a schedule ---------------- */
function esStatus(date, comp) {
  const s = (comp && comp.status) || {}, ty = s.type || {}, name = ty.name || "", cs = (comp && comp.competitors) || [];
  const H = cs.find((c) => c.homeAway === "home") || cs[0] || {}, A = cs.find((c) => c.homeAway === "away") || cs[1] || {};
  const sc = (c) => c.score == null ? "" : typeof c.score === "object" ? String(c.score.displayValue != null ? c.score.displayValue : c.score.value) : String(c.score);
  const live = ty.state === "in", off = !live && /POSTPONED|CANCEL|ABANDON|SUSPENDED|FORFEIT/.test(name), done = ty.state === "post" && !off;
  return { utc: date || (comp && comp.date) || "", done, live, off, score: live || done ? sc(H) + " - " + sc(A) : "", min: live ? (/HALFTIME/.test(name) ? "מחצית" : s.displayClock || "") : "", reason: /PEN|SHOOTOUT/.test(name) ? "Pen" : /AET|EXTRA/.test(name) ? "AET" : "" };
}
function esRow(e, comp) {
  const c = (e.competitions || [])[0] || {}, cs = c.competitors || [], H = cs.find((x) => x.homeAway === "home") || cs[0] || {}, A = cs.find((x) => x.homeAway === "away") || cs[1] || {};
  const lg = e.league || {};
  return { id: XM + +e.id, comp: comp || slugHe(lg.slug, lg.name), slug: lg.slug || "", home: esTeam(H.team), away: esTeam(A.team), ...esStatus(e.date, c) };
}
// one team's games this season in every competition (results and fixtures)
async function esSchedule(ctx, tid) {
  const [a, b] = await Promise.all([get(SOC + "/all/teams/" + tid + "/schedule", ctx, 600).catch(() => null), get(SOC + "/all/teams/" + tid + "/schedule?fixture=true", ctx, 900).catch(() => null)]);
  if (!a && !b) throw new Error("espn schedule");
  const seen = new Set(), rows = [];
  for (const e of [...((a && a.events) || []), ...((b && b.events) || [])]) { if (seen.has(e.id)) continue; seen.add(e.id); rows.push(esRow(e)); }
  return { team: (a && a.team) || (b && b.team) || {}, rows: rows.sort(byUtc) };
}

/* ---------------- Wikipedia: the season article's table and top scorers ---------------- */
async function wikitext(ctx, title, ttl) {
  const d = await get(WIKI + "?action=parse&format=json&prop=wikitext&redirects=1&origin=*&page=" + encodeURIComponent(title), ctx, ttl, BOT);
  if (!d.parse) throw new Error("wiki " + title);
  return d.parse.wikitext["*"] || "";
}
const noComments = (s) => String(s || "").replace(/<!--[\s\S]*?-->/g, "");
const wclean = (s) => { s = noComments(s).replace(/<ref[^>]*\/>/g, "").replace(/<ref[\s\S]*?<\/ref>/g, ""); let prev; do { prev = s; s = s.replace(/\{\{[^{}]*\}\}/g, ""); } while (s !== prev);
  return s.replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, "$1").replace(/\[https?:\S+\s([^\]]*)\]/g, "$1").replace(/<[^>]+>/g, "").replace(/'''?/g, "").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim(); };
// the parameters of each {{#invoke:Sports table|...}} block
function tableBlocks(wt) {
  wt = noComments(wt); const out = []; let at = 0;
  for (;;) {
    const i = wt.indexOf("{{#invoke:Sports table", at); if (i < 0) break;
    let d = 0, j = i, sq = 0; const parts = []; let cur = "";
    for (; j < wt.length; j++) {
      const two = wt.substr(j, 2);
      if (two === "{{") { d++; cur += two; j++; continue; }
      if (two === "}}") { d--; if (d === 0) break; cur += two; j++; continue; }
      if (two === "[[") { sq++; cur += two; j++; continue; }
      if (two === "]]") { sq--; cur += two; j++; continue; }
      if (wt[j] === "|" && d === 1 && sq === 0) { parts.push(cur); cur = ""; continue; }
      cur += wt[j];
    }
    parts.push(cur); at = j + 2;
    const p = {}; parts.slice(1).forEach((x) => { const k = x.indexOf("="); if (k > 0) p[x.slice(0, k).trim()] = x.slice(k + 1).trim(); });
    out.push(p);
  }
  return out;
}
const LEG_COL = (c) => /green/.test(c) ? "#2AD572" : /blue/.test(c) ? "#5AA2FF" : /red/.test(c) ? "#FF5C5C" : /yellow/.test(c) ? "#FFC94D" : /orange/.test(c) ? "#FF9F43" : "#9DB1CC";
const LEG_HE = (t) => /championship round|title play/i.test(t) ? "פלייאוף עליון" : /relegation round|relegation play/i.test(t) ? "פלייאוף תחתון" : /promotion play/i.test(t) ? "פלייאוף העלייה" : /promot/i.test(t) ? "עלייה"
  : /relegat/i.test(t) ? "ירידה" : /champions league/i.test(t) ? "ליגת האלופות" : /europa league/i.test(t) ? "הליגה האירופית" : /conference league/i.test(t) ? "הקונפרנס ליג" : /champion/i.test(t) ? "אליפות" : wclean(t);
function sportsTable(wt) {
  const blocks = tableBlocks(wt).filter((p) => p.team_order), names = {};
  blocks.forEach((p) => Object.keys(p).forEach((k) => { if (k.startsWith("name_")) names[k.slice(5)] = wclean(p[k]); }));
  const rowsOf = (p, start) => p.team_order.split(",").map((c) => c.trim()).filter(Boolean).map((c, i) => {
    const n = (k) => parseInt(p[k + "_" + c], 10) || 0, w = n("win"), d = n("draw"), l = n("loss"), res = (p["result" + (i + 1)] || "").trim();
    const t = ilTeam(names[c] || c);
    return { pos: start + i, id: t.id, name: t.name, p: w + d + l, w, d, l, gf: n("gf") + ":" + n("ga"), gd: n("gf") - n("ga"), pts: 3 * w + d + n("adjust_points") + n("startpoints") + n("startpts"), color: res && p["col_" + res] ? LEG_COL(p["col_" + res]) : "", res, src: p };
  });
  // once the season splits, the top and bottom rounds replace the regular season table
  const split = blocks.filter((p) => /champion|relegation|top|bottom|play.?off|promotion/i.test(p.section || "") && !/regular/i.test(p.section || ""));
  const use = split.length && split.some((p) => rowsOf(p, 1).some((r) => r.p > 0)) ? split : blocks.slice(0, 1);
  let pos = 1, rows = [];
  for (const p of use) { const r = rowsOf(p, pos); rows = rows.concat(r); pos += r.length; }
  const legend = [], seen = {};
  rows.forEach((r) => { if (!r.res || seen[r.res]) return; seen[r.res] = 1; const t = r.src["text_" + r.res] || ""; legend.push({ he: LEG_HE(t), color: r.color }); });
  const upd = use[0] && wclean(use[0].update || "");
  return { rows: rows.map(({ src, res, gd, ...r }) => r), legend, updated: upd || "" };
}
// "Top scorers": rank, player (with a flag), club, goals; ties share a rank and a goals cell
function scorers(wt) {
  const m = /\n=+\s*Top (?:goal)?scorers\s*=+([\s\S]*?)(?=\n==[^=]|\n==$|$)/i.exec(noComments(wt)); if (!m) return [];
  const out = []; let goals = 0;
  for (const row of m[1].split(/\n\|-/).slice(1)) {
    const cells = row.split("\n").filter((l) => /^[|!]/.test(l) && !/^\|\}/.test(l)).flatMap((l) => l.slice(1).split(/\|\||!!/))
      .map((c) => { const a = /^\s*[a-z-]+\s*=[^|[{]*\|(?!\|)([\s\S]*)$/i.exec(c); return a ? a[1] : c; });
    const pi = cells.findIndex((c) => /\{\{\s*(#invoke:flag|flag|fb)/i.test(c)); if (pi < 0) continue;
    const name = wclean(cells[pi]), club = wclean(cells[pi + 1] || ""), g = cells.slice(pi + 2).map(wclean).find((x) => /^\d+$/.test(x));
    if (g) goals = +g;
    if (name && goals) { const t = ilTeam(club); out.push({ id: null, name, team: t.name, teamId: t.id || null, value: goals }); }
  }
  return out.slice(0, 10);
}

/* ---------------- TheSportsDB: the Israeli fixtures, round by round ---------------- */
const IL_LG = { 127: { tsdb: 4644, wiki: "Israeli Premier League", name: "ליגת העל", rounds: 36 }, 128: { tsdb: 4966, wiki: "Liga Leumit", name: "הליגה הלאומית", rounds: 37 } };
function tsRow(e) {
  const st = String(e.strStatus || "").trim(), hs = e.intHomeScore, as = e.intAwayScore, has = hs != null && hs !== "" && as != null && as !== "";
  let utc = e.strTimestamp || (e.dateEvent ? e.dateEvent + "T" + (e.strTime || "00:00:00") : "");
  if (utc && !/Z$|[+-]\d\d:?\d\d$/.test(utc)) utc += "Z";
  const live = /^(1H|2H|HT|ET|BT|P|LIVE|INT)$/i.test(st), off = !live && (/post|canc|aband|PST|CANC|ABD|SUSP|AWD|WO/i.test(st) || e.strPostponed === "yes");
  const done = !live && !off && (/^(FT|AET|PEN|AP|Match Finished)$/i.test(st) || (has && Date.parse(utc) < Date.now() - 2.5 * 3600e3));
  return { id: IM + +e.idEvent, round: +e.intRound || 0, stage: "", utc, done, live, off, score: has && (done || live) ? hs + " - " + as : "", min: live ? (st === "HT" ? "מחצית" : st) : "",
    reason: /AET/i.test(st) ? "AET" : /PEN/i.test(st) ? "Pen" : "", home: ilTeam(e.strHomeTeam), away: ilTeam(e.strAwayTeam), venue: e.strVenue || "" };
}
async function tsMatches(ctx, lg, played) {
  const s = seasonStart(), season = s + "-" + (s + 1);
  let next = 0;
  try { const n = await get(TSDB + "/eventsnextleague.php?id=" + lg.tsdb, ctx, 900, BOT); next = Math.max(0, ...((n && n.events) || []).filter((e) => e.strSeason === season).map((e) => +e.intRound || 0)); } catch {}
  if (!next) next = played + 1;
  // the rounds around now first, then back to the start; finished rounds stay cached for a week, so a cold start fills in over a few visits
  const last = Math.max(1, Math.min(lg.rounds, next + 2)), rs = [];
  for (const r of [next, next + 1, next - 1, next + 2]) if (r >= 1 && r <= last && !rs.includes(r)) rs.push(r);
  for (let r = next - 2; r >= 1; r--) rs.push(r);
  let busy = false;
  const got = await pool(rs, 2, async (r) => {
    if (busy) return null;
    try { return await get(TSDB + "/eventsround.php?id=" + lg.tsdb + "&r=" + r + "&s=" + season, ctx, r < next - 1 ? 604800 : 600, BOT); }
    catch (e) { if (/ 429$/.test(e.message)) busy = true; return null; }
  });
  const seen = new Set(), out = [];
  for (const d of got) for (const e of (d && d.events) || []) { if (seen.has(e.idEvent) || e.strSeason !== season) continue; seen.add(e.idEvent); out.push(tsRow(e)); }
  return out.sort(byUtc);
}
// a table from results, when the article can't be read
function tableFrom(ms) {
  const T = {};
  const row = (t) => T[t.name] || (T[t.name] = { id: t.id, name: t.name, p: 0, w: 0, d: 0, l: 0, f: 0, a: 0, pts: 0 });
  for (const m of ms) { if (!m.done) continue; const [h, a] = m.score.split("-").map((x) => +x), H = row(m.home), A = row(m.away);
    H.p++; A.p++; H.f += h; H.a += a; A.f += a; A.a += h; if (h > a) { H.w++; A.l++; H.pts += 3; } else if (h < a) { A.w++; H.l++; A.pts += 3; } else { H.d++; A.d++; H.pts++; A.pts++; } }
  return Object.values(T).sort((x, y) => y.pts - x.pts || (y.f - y.a) - (x.f - x.a) || y.f - x.f).map((r, i) => ({ pos: i + 1, id: r.id, name: r.name, p: r.p, w: r.w, d: r.d, l: r.l, gf: r.f + ":" + r.a, pts: r.pts, color: "" }));
}

/* ---------------- Israel: a league, the cup ---------------- */
const MON = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const heDate = (t) => { const m = /(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/.exec(t || ""), mo = m ? MON.indexOf(m[2].toLowerCase()) : -1; return mo >= 0 ? m[1] + "." + (mo + 1) + "." + m[3] : t; };
const LEAGUES = { 127: "ליגת העל", 128: "הליגה הלאומית", 9097: "גביע המדינה" };
const league = (ctx, id) => memo("lg3-" + id, 150, ctx, () => id === 9097 ? cup(ctx) : ilLeague(ctx, id));
async function ilLeague(ctx, id) {
  const lg = IL_LG[id], s = seasonStart(), title = s + "–" + String(s + 1).slice(2) + " " + lg.wiki;
  let wt = ""; try { wt = await wikitext(ctx, title, 900); } catch {}
  const tb = wt ? sportsTable(wt) : { rows: [], legend: [], updated: "" };
  const played = Math.max(0, ...tb.rows.map((r) => r.p));
  let matches = []; try { matches = await tsMatches(ctx, lg, played); } catch {}
  if (!tb.rows.length && !matches.length) throw new Error("israel sources");
  return { id, league: lg.name, season: s + "/" + (s + 1), legend: tb.legend, table: tb.rows.length ? tb.rows : tableFrom(matches), matches, leaders: { goals: wt ? scorers(wt) : [], assists: [] },
    source: "הטבלה ומלכי השערים: ויקיפדיה (האנגלית)" + (tb.updated ? ", עודכן " + heDate(tb.updated) : "") + " · המשחקים: TheSportsDB", wiki: "https://en.wikipedia.org/wiki/" + encodeURIComponent(title.replace(/ /g, "_")) };
}
const ORD = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10 };
const stageHe = (h) => { const t = h.toLowerCase(); if (/semi/.test(t)) return "חצי הגמר"; if (/quarter/.test(t)) return "רבע הגמר"; if (/round of 16|last 16/.test(t)) return "שמינית הגמר"; if (/^final/.test(t)) return "הגמר";
  const o = /^(\w+) round/.exec(t); return o && ORD[o[1]] ? "סיבוב " + ORD[o[1]] : h; };
async function cup(ctx) {
  const s = seasonStart(), title = s + "–" + String(s + 1).slice(2) + " Israel State Cup", wt = noComments(await wikitext(ctx, title, 900));
  const secs = [...wt.matchAll(/\n==\s*([^=\n]+?)\s*==\s*\n([\s\S]*?)(?=\n==[^=]|$)/g)].filter((m) => /round|final|16/i.test(m[1]));
  const out = [];
  secs.forEach((m, si) => {
    const stage = stageHe(m[1]);
    for (const l of m[2].split("\n")) {
      if (!/^\|[^-}]/.test(l) || !/\|\|/.test(l)) continue;
      const c = l.slice(1).split("||").map((x) => x.trim()); if (c.length < 3) continue;
      const name = (x) => wclean(x).replace(/\s*\(\d\)\s*$/, "").trim(), h = name(c[0]), a = name(c[c.length - 1]), sc = /(\d+)\s*[–-]\s*(\d+)/.exec(wclean(c[1]));
      if (!h || !a) continue;
      const H = ilTeam(h), A = ilTeam(a), note = /p\)|pen/i.test(c[1]) ? "Pen" : /a\.?e\.?t/i.test(c[1]) ? "AET" : "";
      out.push({ id: 0, round: si + 1, stage, utc: "", done: !!sc, live: false, off: false, score: sc ? sc[1] + " - " + sc[2] : "", min: "", reason: note, home: H, away: A });
    }
  });
  const rounds = [...new Set(out.map((m) => m.round))].slice(-3);
  return { id: 9097, league: "גביע המדינה", season: s + "/" + (s + 1), matches: out.filter((m) => rounds.includes(m.round)), table: [], legend: [], leaders: { goals: [], assists: [] },
    source: "ויקיפדיה (האנגלית)", wiki: "https://en.wikipedia.org/wiki/" + encodeURIComponent(title.replace(/ /g, "_")) };
}
const israel = (ctx) => league(ctx, 127);

/* ---------------- one team ---------------- */
const LINE = { G: "שוערים", D: "הגנה", M: "קישור", F: "התקפה" };
const stat = (a, name) => { for (const c of (a && a.statistics && a.statistics.splits && a.statistics.splits.categories) || []) for (const s of c.stats || []) if (s.name === name) return +s.value || 0; return 0; };
async function team(ctx, id) {
  if (kindOf(id) === "et") return esTeamPage(ctx, id - XT);
  if (id === 8567) return ntTeam(ctx);
  const ls = (await Promise.all([127, 128].map((l) => league(ctx, l).catch(() => null)))).filter(Boolean);
  const L = ls.find((l) => l.table.some((r) => r.id === id)) || ls.find((l) => l.matches.some((m) => m.home.id === id || m.away.id === id));
  if (!L) throw new Error("team");
  const mine = L.matches.filter((m) => m.home.id === id || m.away.id === id).map((m) => ({ ...m, comp: L.league }));
  let eu = []; if (IL_ESPN[id]) { try { eu = (await esSchedule(ctx, IL_ESPN[id])).rows.filter((m) => /^uefa\./.test(m.slug)); } catch {} }
  const all = [...mine, ...eu].sort(byUtc), now = Date.now(), row = L.table.find((r) => r.id === id), home = mine.find((m) => m.home.id === id && m.venue);
  return {
    id, name: HE[id] || (row && row.name) || "", en: "", country: "Israel", color: "", coach: "", venue: home ? home.venue : "", city: "",
    pos: row ? { pos: row.pos, pts: row.pts, p: row.p, league: L.league } : null, form: [],
    goals: L.leaders.goals.filter((g) => g.teamId === id).slice(0, 3).map((g) => ({ id: null, name: g.name, value: g.value })), assists: [], rating: [], squad: [],
    past: all.filter((m) => m.done).slice(-10), next: all.filter((m) => !m.done && !m.off && Date.parse(m.utc) > now - 3 * 3600e3).slice(0, 10), source: L.source,
  };
}
async function esTeamPage(ctx, tid) {
  const [info, sch, ros] = await Promise.all([get(SOC + "/all/teams/" + tid, ctx, 3600).catch(() => null), esSchedule(ctx, tid), get(SOC + "/all/teams/" + tid + "/roster", ctx, 3600).catch(() => null)]);
  const t = (info && info.team) || sch.team || {}, now = Date.now(), rec = {}; ((t.record && t.record.items && t.record.items[0] && t.record.items[0].stats) || []).forEach((s) => { rec[s.name] = s.value; });
  const rank = /^(\d+)/.exec(t.standingSummary || ""), lgName = (t.standingSummary || "").replace(/^\S+\s+in\s+/, "");
  const ath = (ros && ros.athletes) || [], top = (k) => ath.map((a) => ({ id: XP + +a.id, name: a.displayName, value: stat(a, k) })).filter((x) => x.value > 0).sort((a, b) => b.value - a.value).slice(0, 3);
  const coach = ros && ros.coach && ros.coach[0];
  return {
    id: XT + tid, name: t.displayName || t.name || "", en: t.displayName || "", country: "", color: t.color ? "#" + t.color : "",
    coach: coach ? [coach.firstName, coach.lastName].filter(Boolean).join(" ") : "", venue: (t.venue && t.venue.fullName) || "", city: "",
    pos: rank ? { pos: +rank[1], pts: rec.points != null ? rec.points : "", p: rec.gamesPlayed != null ? rec.gamesPlayed : "", league: compHe(lgName) } : null, form: [],
    goals: top("totalGoals"), assists: top("goalAssists"), rating: [],
    squad: ["G", "D", "M", "F"].map((k) => ({ line: LINE[k], players: ath.filter((a) => ((a.position && a.position.abbreviation) || "")[0] === k).map((a) => ({ id: XP + +a.id, name: a.displayName, num: a.jersey || "", age: a.age || "", c: a.citizenship || "", g: stat(a, "totalGoals"), a: stat(a, "goalAssists"), r: null, hurt: !!(a.injuries && a.injuries.length) })) })).filter((g) => g.players.length),
    past: sch.rows.filter((m) => m.done).slice(-10), next: sch.rows.filter((m) => !m.done && !m.off && Date.parse(m.utc) > now - 3 * 3600e3).slice(0, 10),
  };
}

/* ---------------- one player (ESPN) ---------------- */
async function player(ctx, id) {
  if (kindOf(id) !== "ep") throw new Error("player");
  const pid = id - XP, [a, ov] = await Promise.all([web("/sports/soccer/athletes/" + pid, ctx, 3600), web("/sports/soccer/athletes/" + pid + "/overview", ctx, 1800).catch(() => null)]);
  const p = a.athlete || {}, t = p.team || {}, ss = {}; ((p.statsSummary && p.statsSummary.statistics) || []).forEach((x) => { ss[x.name] = x; });
  const apps = ((ss["starts-subIns"] && ss["starts-subIns"].displayValue) || "").match(/\d+/g) || [], tm = esTeam(t);
  const log = ov && ov.gameLog, stIdx = (n) => ((log && log.statistics && log.statistics[0] && log.statistics[0].names) || []).indexOf(n);
  const recent = ((log && log.statistics && log.statistics[0] && log.statistics[0].events) || []).map((x) => {
    const e = (log.events || {})[x.eventId]; if (!e) return null;
    const v = (n) => { const i = stIdx(n); return i >= 0 ? +x.stats[i] || 0 : 0; }, home = String(e.homeTeamId) === String(e.team && e.team.id);
    return { id: XM + +e.id, utc: e.gameDate, comp: compHe(e.leagueName), home, opp: (e.opponent && e.opponent.displayName) || "", team: tm.name, score: e.homeTeamScore + " - " + e.awayTeamScore,
      mins: "", start: /start/i.test(x.stats[0] || ""), goals: v("totalGoals"), assists: v("goalAssists"), yc: v("yellowCards"), rc: v("redCards"), rating: null, bench: false };
  }).filter(Boolean).sort((x, y) => (x.utc < y.utc ? 1 : -1));
  const ng = ov && ov.nextGame && ov.nextGame.league && ov.nextGame.league.events && ov.nextGame.league.events[0];
  const side = (ha) => { const c = ((ng && ng.competitors) || []).find((x) => x.homeAway === ha); return c ? esTeam(c) : { id: 0, name: "" }; };
  const sumName = ((p.statsSummary && p.statsSummary.displayName) || "").replace(/\s*Stats$/, ""), sy = /^(\d{4}-\d{2})\s*/.exec(sumName);
  return {
    id, name: p.displayName || "", team: { id: t.id ? tm.id : null, name: tm.name, color: tm.color, loan: false },
    pos: (p.position && p.position.displayName) || "", age: p.age || "", height: p.displayHeight || "", shirt: p.jersey || "", foot: "", country: p.citizenship || "", hurt: "",
    season: sumName ? { league: compHe(sumName.replace(/^\d{4}-\d{2}\s*/, "")), season: sy ? sy[1].replace("-", "/") : "", apps: apps.reduce((s, x) => s + +x, 0), start: +(apps[0] || 0), mins: 0,
      goals: (ss.totalGoals && ss.totalGoals.value) || 0, assists: (ss.goalAssists && ss.goalAssists.value) || 0, rating: null, yc: 0, rc: 0 } : null,
    recent, next: ng ? { id: XM + +ng.id, utc: ng.date, comp: compHe(ov.nextGame.league.name), home: side("home"), away: side("away") } : null, career: [],
  };
}

/* ---------------- one match ---------------- */
const clock = (s) => { const m = /(\d+)'?\s*(?:\+\s*(\d+))?/.exec(String(s || "")); return m ? [+m[1], +(m[2] || 0)] : [0, 0]; };
// where each starter stands, from the formation and the position ESPN gives (keeper at the back, strikers up front, left to right)
const depthOf = (a) => { a = String(a || "").toUpperCase(); if (/^G/.test(a)) return 0; if (/^(CD|CB|D|SW|LB|RB)/.test(a)) return 1; if (/WB/.test(a)) return 1.5; if (/^DM/.test(a)) return 2; if (/^(CM|LM|RM|M)/.test(a)) return 3; if (/^AM/.test(a)) return 4; if (/^(LW|RW)/.test(a)) return 4.5; return 5; };
const sideOf = (a) => { a = String(a || "").toUpperCase(); return /^L/.test(a) ? -1 : /^R/.test(a) ? 1 : /-L$/.test(a) ? -0.5 : /-R$/.test(a) ? 0.5 : 0; };
function layout(st, formation) {
  const pos = (p) => (p.position && p.position.abbreviation) || "", fp = (p) => +p.formationPlace || 0;
  const xs = st.slice().sort((a, b) => depthOf(pos(a)) - depthOf(pos(b)) || fp(a) - fp(b));
  let sizes = [1, ...String(formation || "").split("-").map(Number).filter((n) => n > 0)];
  if (sizes.reduce((s, n) => s + n, 0) !== xs.length) { sizes = []; let last = null; xs.forEach((p) => { const d = depthOf(pos(p)); if (d !== last) { sizes.push(0); last = d; } sizes[sizes.length - 1]++; }); }
  const lines = []; let k = 0; for (const n of sizes) { lines.push(xs.slice(k, k + n)); k += n; }
  const at = new Map();
  lines.forEach((ln, li) => { ln.sort((a, b) => sideOf(pos(a)) - sideOf(pos(b)) || fp(a) - fp(b)); ln.forEach((p, i) => at.set(p, { x: (i + 1) / (ln.length + 1), y: lines.length > 1 ? 0.06 + li * 0.8 / (lines.length - 1) : 0.5 })); });
  return at;
}
const STATS_ES = [["possessionPct", "החזקת כדור", "%"], ["totalShots", "בעיטות"], ["shotsOnTarget", "בעיטות למסגרת"], ["wonCorners", "קרנות"], ["accuratePasses", "מסירות מדויקות"],
  ["foulsCommitted", "עבירות"], ["offsides", "נבדלים"], ["yellowCards", "כרטיסים צהובים"], ["redCards", "כרטיסים אדומים"], ["saves", "הצלות"]];
async function match(ctx, id) {
  const k = kindOf(id);
  if (k === "em") return esMatch(ctx, id - XM);
  if (k === "im") return tsMatch(ctx, id - IM);
  throw new Error("match");
}
async function esMatch(ctx, eid) {
  const d = await get(SOC + "/all/summary?event=" + eid, ctx, 20), h = d.header || {}, c = (h.competitions || [])[0] || {}, cs = c.competitors || [];
  const H = cs.find((x) => x.homeAway === "home") || cs[0] || {}, A = cs.find((x) => x.homeAway === "away") || cs[1] || {}, hid = String((H.team || {}).id);
  const box = (d.boxscore && d.boxscore.teams) || [], col = (x) => { const b = box.find((y) => String(y.team && y.team.id) === String((x.team || {}).id)); const c2 = (x.team && x.team.color) || (b && b.team && b.team.color); return c2 ? "#" + c2 : ""; };
  const side = (x) => ({ ...esTeam(x.team), score: x.score != null ? String(x.score) : "", color: col(x) });
  const st = esStatus(c.date, c), lg = h.league || {};
  let hs = 0, as = 0;
  const evs = (d.keyEvents || []).map((e) => {
    const ty = (e.type && e.type.type) || "", [min, plus] = clock(e.clock && e.clock.displayValue), home = !!e.team && String(e.team.id) === hid, ps = (e.participants || []).map((p) => (p.athlete && p.athlete.displayName) || ""), base = { min, plus, home };
    if (e.shootout) return null;
    if (e.scoringPlay) { const own = !!e.ownGoal || /own/.test(ty); if (home) hs++; else as++; return { ...base, home: own ? !home : home, t: "goal", who: ps[0] || "", pid: null, assist: own ? "" : ps[1] || "", own, pen: !!e.penaltyKick || /penalty/.test(ty), score: [hs, as] }; }
    if (/yellow.*red|second.?yellow/.test(ty)) return { ...base, t: "card", who: ps[0] || "", card: "yr" };
    if (/red-card/.test(ty)) return { ...base, t: "card", who: ps[0] || "", card: "r" };
    if (/yellow-card/.test(ty)) return { ...base, t: "card", who: ps[0] || "", card: "y" };
    if (ty === "substitution") return { ...base, t: "sub", inn: ps[0] || "", out: ps[1] || "" };
    if (ty === "halftime") return { min: 45, plus: 0, home: false, t: "half", label: "מחצית" };
    if (/penalty.*(miss|saved)/.test(ty)) return { ...base, t: "miss", who: ps[0] || "" };
    return null;
  }).filter(Boolean);
  const ros = d.rosters || [], lu = (ha) => {
    const r = ros.find((x) => x.homeAway === ha); if (!r || !(r.roster || []).length) return null;
    const st2 = r.roster.filter((p) => p.starter), at = layout(st2, r.formation);
    return { formation: r.formation || "", coach: "", rating: null,
      starters: st2.map((p) => { const a = p.athlete || {}, xy = at.get(p) || {}; return { id: XP + +a.id, name: a.displayName || "", last: a.lastName || a.shortName || a.displayName || "", num: p.jersey || "", x: xy.x, y: xy.y, r: null, sub: !!p.subbedOut }; }),
      subs: r.roster.filter((p) => !p.starter).map((p) => { const a = p.athlete || {}; return { id: XP + +a.id, name: a.displayName || "", num: p.jersey || "", r: null, on: !!p.subbedIn }; }) };
  };
  const bt = (x) => { const b = box.find((y) => String(y.team && y.team.id) === String((x.team || {}).id)), o = {}; ((b && b.statistics) || []).forEach((s) => { o[s.name] = s.displayValue; }); return o; };
  const bh = bt(H), ba = bt(A), stats = STATS_ES.map(([key, t, u]) => bh[key] != null && ba[key] != null && bh[key] !== "" ? { t, h: bh[key], a: ba[key], u: u || "" } : null).filter(Boolean);
  const gi = d.gameInfo || {}, home = lu("home"), away = lu("away");
  // each side's last five games: W/D/L from its own side
  const five = (x) => { const f = (d.lastFiveGames || []).find((y) => String(y.team && y.team.id) === String((x.team || {}).id)); return ((f && f.events) || []).slice(0, 5).map((e) => ({ r: e.gameResult || "", opp: (e.opponent && (e.opponent.displayName || e.opponent.abbreviation)) || "", sc: e.score || "", at: e.atVs || "" })); };
  const form = { home: five(H), away: five(A) };
  return {
    id: XM + eid, league: slugHe(lg.slug, lg.name), leagueId: lg.slug || null, round: "", ...st,
    home: side(H), away: side(A), events: evs, lineup: home && away ? { home, away } : null, stats: st.done || st.live ? stats : [],
    venue: (gi.venue && gi.venue.fullName) || "", ref: ((gi.officials || [])[0] || {}).displayName || "", crowd: gi.attendance || null, source: "ESPN", form,
  };
}
async function tsMatch(ctx, tid) {
  const d = await get(TSDB + "/lookupevent.php?id=" + tid, ctx, 120, BOT), e = d && d.events && d.events[0];
  if (!e) throw new Error("match");
  const m = tsRow(e), [hs, as] = m.score ? m.score.split(" - ") : ["", ""];
  return { id: IM + tid, league: e.idLeague === "4966" ? "הליגה הלאומית" : "ליגת העל", leagueId: e.idLeague === "4966" ? 128 : 127, round: String(e.intRound || ""),
    utc: m.utc, done: m.done, live: m.live, off: m.off, min: m.min, reason: m.reason, home: { ...m.home, score: hs, color: "" }, away: { ...m.away, score: as, color: "" },
    events: [], lineup: null, stats: [], venue: e.strVenue || "", ref: e.strOfficial || "", crowd: +e.intSpectators || null, source: "TheSportsDB" };
}

/* ---------------- Israeli clubs in Europe ---------------- */
const EURO_FB = { "uefa.champions": "ליגת האלופות", "uefa.europa": "הליגה האירופית", "uefa.europa.conf": "הקונפרנס ליג" };
async function europe(ctx) {
  return memo("eu2", 300, ctx, async () => {
    const out = [];
    for (const slug of Object.keys(EURO_FB)) {
      let s; try { s = await get(SOC2 + "/" + slug + "/standings", ctx, 900); } catch { continue; }
      const ents = ((s.children || [])[0] || {}).standings ? s.children.flatMap((ch) => (ch.standings && ch.standings.entries) || []) : [];
      const isr = ents.filter((e) => ESPN_IL[e.team.id] || (looksIsraeli(e.team.displayName) && isrId(e.team.displayName)));
      if (!isr.length) continue;
      const rows = isr.map((e) => { const v = {}; (e.stats || []).forEach((x) => { v[x.name] = x.value; }); const t = esTeam(e.team); return { pos: v.rank || 0, id: t.id, name: t.name, p: v.gamesPlayed || 0, pts: v.points || 0, of: ents.length }; });
      const ms = [];
      for (const e of isr) { try { (await esSchedule(ctx, e.team.id)).rows.filter((m) => m.slug === slug || m.slug === slug + "_qual").forEach((m) => { if (!ms.some((x) => x.id === m.id)) ms.push(m); }); } catch {} }
      out.push({ id: slug, league: EURO_FB[slug], matches: ms.sort(byUtc), rows });
    }
    return { comps: out };
  });
}

/* ---------------- the national team ---------------- */
async function nt(ctx) {
  const [sch, ros] = await Promise.all([esSchedule(ctx, 461), get(SOC + "/fifa.worldq.uefa/teams/461/roster", ctx, 21600).catch(() => null)]), now = Date.now();
  const coach = ros && ros.coach && ros.coach[0], ath = (ros && ros.athletes) || [];
  return { coach: coach ? [coach.firstName, coach.lastName].filter(Boolean).join(" ") : "", past: sch.rows.filter((m) => m.done).slice(-6), next: sch.rows.filter((m) => !m.done && !m.off && Date.parse(m.utc) > now - 3 * 3600e3).slice(0, 4),
    squad: ["G", "D", "M", "F"].map((k) => ({ line: LINE[k], players: ath.filter((a) => ((a.position && a.position.abbreviation) || "")[0] === k).map((a) => ({ id: XP + +a.id, name: a.displayName, club: null })) })).filter((g) => g.players.length), source: "ESPN" };
}
async function ntTeam(ctx) {
  const n = await nt(ctx);
  return { id: 8567, name: "נבחרת ישראל", en: "Israel", country: "Israel", color: "#5AA2FF", coach: n.coach, venue: "", city: "", pos: null, form: [], goals: [], assists: [], rating: [],
    squad: n.squad.map((g) => ({ line: g.line, players: g.players.map((p) => ({ id: p.id, name: p.name, num: "", age: "", c: "", g: 0, a: 0, r: null, hurt: false })) })), past: n.past, next: n.next };
}

/* ---------------- Israelis abroad: the national squad's players whose club is not Israeli ---------------- */
const ABROAD_MORE = [257256]; // Manor Solomon
async function abroad(ctx) {
  const out = await memo("abroad3", 10800, ctx, () => abroadNow(ctx));
  return out;
}
async function abroadNow(ctx) {
  {
    const ros = await get(SOC + "/fifa.worldq.uefa/teams/461/roster", ctx, 21600).catch(() => null);
    const ids = [...new Set([...((ros && ros.athletes) || []).map((a) => +a.id), ...ABROAD_MORE])].slice(0, 40);
    const names = {}; ((ros && ros.athletes) || []).forEach((a) => { names[a.id] = a.displayName; });
    const got = await pool(ids, 6, async (pid) => {
      const ov = await web("/sports/soccer/athletes/" + pid + "/overview", ctx, 10800), log = ov.gameLog || {}, st = (log.statistics || [])[0] || {}, idx = (n) => (st.names || []).indexOf(n);
      const evs = (st.events || []).map((x) => ({ x, e: (log.events || {})[x.eventId] })).filter((y) => y.e && y.e.team && String(y.e.team.id) !== "461").sort((a, b) => (a.e.gameDate < b.e.gameDate ? 1 : -1));
      const teams = ((ov.statistics && ov.statistics.filters) || []).flatMap((f) => f.name === "team" ? f.options || [] : []);
      const last = evs[0]; if (!last) return null;
      const tid = String(last.e.team.id), tname = (teams.find((o) => String(o.value) === tid) || {}).displayValue || last.e.team.abbreviation || "";
      if (ESPN_IL[tid] || (looksIsraeli(tname) && isrId(tname))) return null;
      const v = (n) => { const i = idx(n); return i >= 0 ? +last.x.stats[i] || 0 : 0; }, e = last.e, home = String(e.homeTeamId) === tid;
      const ng = ov.nextGame && ov.nextGame.league && ov.nextGame.league.events && ov.nextGame.league.events[0];
      return { id: XP + pid, name: names[pid] || "", team: { id: XT + +tid, name: tname, color: "" }, pos: "", season: null,
        last: { id: XM + +e.id, utc: e.gameDate, comp: compHe(e.leagueName), home, opp: (e.opponent && e.opponent.displayName) || "", score: e.homeTeamScore + " - " + e.awayTeamScore, mins: "", bench: false, goals: v("totalGoals"), assists: v("goalAssists"), rating: null },
        next: ng ? { id: XM + +ng.id, utc: ng.date, comp: compHe(ov.nextGame.league.name) } : null };
    });
    const players = got.filter(Boolean);
    // names of players we added by hand come from their own page
    await pool(players.filter((p) => !p.name), 3, async (p) => { const a = await web("/sports/soccer/athletes/" + (p.id - XP), ctx, 86400); p.name = (a.athlete && a.athlete.displayName) || ""; });
    const list = players.filter((p) => p.name).sort((a, b) => (a.last.utc < b.last.utc ? 1 : -1));
    if (!list.length) throw new Error("abroad empty"); // not cached: try again next time
    return { players: list, source: "ESPN" };
  }
}

// every club of the leagues we follow (and a few more), for searching when ESPN's search can't be reached
const CLUB_SLUGS = ["eng.1", "esp.1", "ita.1", "ger.1", "fra.1", "por.1", "ned.1", "tur.1", "bel.1", "sco.1", "gre.1", "eng.2", "usa.1"];
const clubs = (ctx) => memo("clubs1", 86400, ctx, async () => {
  const got = await pool(CLUB_SLUGS, 4, (slug) => get(SOC + "/" + slug + "/teams", ctx, 86400));
  const out = [];
  got.forEach((d) => { for (const x of (((((d || {}).sports || [])[0] || {}).leagues || [])[0] || {}).teams || []) { const tm = x.team || {}; out.push({ id: XT + +tm.id, n: tm.displayName || tm.name || "" }); } });
  return out;
});
/* ---------------- search: Israeli clubs by their Hebrew name, everything else on ESPN ---------------- */
async function search(ctx, q) {
  q = String(q || "").trim().slice(0, 40);
  const he = [...new Map(Object.entries(HE).filter(([, n]) => q.length > 1 && n.includes(q)).map(([id, n]) => [n, { type: "team", id: +id, name: n }])).values()].slice(0, 8);
  if (!/^[\x20-\x7e]{2,}$/.test(q)) return { results: he };
  const [t, p] = await Promise.all(["team", "player"].map((ty) => web("/search?query=" + encodeURIComponent(q) + "&limit=8&type=" + ty + "&sport=soccer", ctx, 3600).catch(() => null)));
  const out = [...he], seen = new Set(he.map((x) => "team" + x.id));
  if (!t) { const all = await clubs(ctx), ql = q.toLowerCase(); for (const c of all) if (c.n.toLowerCase().includes(ql) && !seen.has("team" + c.id)) { seen.add("team" + c.id); out.push({ type: "team", id: c.id, name: c.n }); if (out.length >= 14) break; } return { results: out }; }
  for (const x of ((t && t.items) || [])) { if (x.sport && x.sport !== "soccer") continue; const tm = esTeam({ id: x.id, displayName: x.displayName }); if (seen.has("team" + tm.id)) continue; seen.add("team" + tm.id); out.push({ type: "team", id: tm.id, name: tm.name }); }
  for (const x of ((p && p.items) || [])) { if (x.sport && x.sport !== "soccer") continue; const tr = (x.teamRelationships || [])[0], tn = tr && tr.core && tr.core.displayName; out.push({ type: "player", id: XP + +x.id, name: x.displayName, team: tn || "" }); if (out.length >= 14) break; }
  return { results: out.slice(0, 14) };
}

/* ---------------- the world, day by day ---------------- */
const WORLD = [["uefa.champions", "ליגת האלופות"], ["eng.1", "פרמייר ליג"], ["esp.1", "לה ליגה"], ["uefa.europa", "הליגה האירופית"], ["ita.1", "סרייה A"], ["ger.1", "בונדסליגה"], ["fra.1", "ליג 1"], ["uefa.europa.conf", "הקונפרנס ליג"]];
const ilDayOf = (t) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date(t)).replace(/-/g, "");
async function world(ctx, day) {
  const live = day >= ilDayOf(Date.now() - 864e5);
  const got = await Promise.all(WORLD.map(([slug]) => get(SOC + "/" + slug + "/scoreboard?dates=" + day, ctx, live ? 60 : 3600).catch(() => null)));
  const out = [];
  // Israel first: the day's games in both leagues
  for (const id of [127, 128]) { try { const L = await league(ctx, id); const ms = L.matches.filter((m) => m.utc && ilDayOf(m.utc) === day); if (ms.length) out.push({ id, league: L.league, matches: ms }); } catch {} }
  got.forEach((d, i) => { const ms = ((d && d.events) || []).filter((e) => ilDayOf(e.date) === day).map((e) => esRow(e, WORLD[i][1])); if (ms.length) out.push({ id: WORLD[i][0], league: WORLD[i][1], matches: ms.slice(0, 14) }); });
  return { day, leagues: out };
}
// the big leagues' tables (ESPN), with the places that go up, down or to Europe coloured as ESPN marks them
const TABLES = { "eng.1": "פרמייר ליג", "esp.1": "לה ליגה", "ita.1": "סרייה A", "ger.1": "בונדסליגה", "fra.1": "ליג 1", "uefa.champions": "ליגת האלופות" };
const NOTE_HE = (t) => /champions league/i.test(t) ? (/qual|play/i.test(t) ? "פלייאוף ליגת האלופות" : "ליגת האלופות") : /europa league/i.test(t) ? "הליגה האירופית" : /conference/i.test(t) ? "הקונפרנס ליג" : /relegation play/i.test(t) ? "פלייאוף ירידה" : /relegat/i.test(t) ? "ירידה" : /round of 16|last 16|knockout/i.test(t) ? "לשמינית הגמר" : /play.?off/i.test(t) ? "פלייאוף" : /champion/i.test(t) ? "אליפות" : t;
async function wtable(ctx, slug) {
  if (!TABLES[slug]) throw new Error("league");
  return memo("wt1-" + slug, 900, ctx, async () => {
    const s = await get(SOC2 + "/" + slug + "/standings", ctx, 900), ents = (s.children || []).flatMap((ch) => (ch.standings && ch.standings.entries) || []), legend = [], seen = {};
    const rows = ents.map((e) => { const v = {}; (e.stats || []).forEach((x) => { v[x.name] = x.value; }); const t = esTeam(e.team), n = e.note || null, col = n && n.color ? (/^#/.test(n.color) ? n.color : "#" + n.color) : "";
      if (n && n.description && !seen[n.description]) { seen[n.description] = 1; legend.push({ he: NOTE_HE(n.description), color: col }); }
      return { pos: v.rank || 0, id: t.id, name: t.name, p: v.gamesPlayed || 0, w: v.wins || 0, d: v.ties || 0, l: v.losses || 0, gf: (v.pointsFor || 0) + ":" + (v.pointsAgainst || 0), pts: v.points || 0, color: col }; }).sort((a, b) => a.pos - b.pos);
    const uniq = []; legend.forEach((l) => { if (!uniq.some((u) => u.he === l.he)) uniq.push(l); });
    return { id: slug, league: TABLES[slug], season: (s.children && s.children[0] && s.children[0].standings && s.children[0].standings.seasonDisplayName) || "", table: rows, legend: uniq, source: "ESPN" };
  });
}
// for the alerts: today's games of the teams people follow, in the shape the alarm reads
export async function dayGames(day, ctx) {
  const w = await world(ctx, day);
  return w.leagues.flatMap((l) => l.matches.map((m) => ({ id: m.id, league: l.league, home: m.home, away: m.away, status: { utcTime: m.utc, started: m.live || m.done, finished: m.done, cancelled: m.off, scoreStr: m.score } })));
}
export async function lastGoal(id, ctx) {
  const m = await match(ctx, id), g = m.events.filter((e) => e.t === "goal").pop();
  return g ? g.who + " " + g.min + (g.plus ? "+" + g.plus : "") + "'" : "";
}

// Sport headlines from ynet's public RSS feed: title, link and time only, each linking to the article on ynet.
async function news(ctx) {
  const cache = typeof caches !== "undefined" ? caches.default : null, key = new Request("https://cache.invalid/sport-news-v2");
  if (cache) { const hit = await cache.match(key); if (hit) return hit.json(); }
  const r = await fetch("https://www.ynet.co.il/Integration/StoryRss3.xml", { headers: { "user-agent": UA }, cf: { cacheTtl: 600, cacheEverything: true } });
  if (!r.ok) throw new Error("ynet " + r.status);
  const x = await r.text(), un = (v) => (v || "").replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&").replace(/<[^>]+>/g, "").trim();
  const items = [...x.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => {
    const g = (t) => { const z = new RegExp("<" + t + ">([\\s\\S]*?)</" + t + ">").exec(m[1]); return z ? un(z[1]) : ""; };
    return { t: g("title"), u: g("link"), d: Date.parse(g("pubDate")) || 0 };
  }).filter((i) => i.t && !/תוכן גולשים|פרסומי/.test(i.t) && /^https:\/\/www\.ynet\.co\.il\//.test(i.u)).slice(0, 30);
  const out = { source: "ynet ספורט", items };
  if (cache) { const put = cache.put(key, new Response(JSON.stringify(out), { headers: { "content-type": "application/json", "cache-control": "public, max-age=600" } })); if (ctx && ctx.waitUntil) ctx.waitUntil(put); }
  return out;
}

async function euro(ctx) {
  const season = "E2026";
  const [mta, hta] = await Promise.all(["TEL", "HTA"].map((c) => get(EURO + "/v2/competitions/E/seasons/" + season + "/games?teamCode=" + c, ctx, 300)));
  const games = [...mta.data, ...hta.data].filter((g, i, a) => a.findIndex((x) => x.identifier === g.identifier) === i).sort((a, b) => a.date < b.date ? -1 : 1);
  const club = (x) => ({ code: x.code, name: EURO_HE[x.code] || x.editorialName || x.abbreviatedName || x.name, crest: x.imageUrls && x.imageUrls.crest || "" });
  const list = games.map((g) => ({ id: g.identifier, round: g.round && g.round.round, utc: g.date, done: g.status === "result", live: g.status === "live", home: club(g.home), away: club(g.away), hs: g.home.score, as: g.away.score }));
  const lastRound = Math.max(1, ...list.filter((g) => g.done).map((g) => g.round || 1));
  let table = [];
  try {
    const s = await get(EURO + "/v3/competitions/E/seasons/" + season + "/rounds/" + lastRound + "/basicstandings", ctx, 600);
    table = s.teams.map((t) => ({ pos: t.position, code: t.club.code, name: EURO_HE[t.club.code] || t.club.editorialName || t.club.name, w: t.gamesWon, l: t.gamesLost }));
  } catch {}
  return { league: "יורוליג", round: lastRound, games: list, table };
}

// EuroCup: Hapoel Jerusalem (the Israeli club there this season)
async function eurocup(ctx) {
  const d = await get(EURO + "/v2/competitions/U/seasons/U2026/games?teamCode=JER", ctx, 300);
  const club = (x) => ({ code: x.code, name: x.code === "JER" ? "הפועל ירושלים" : x.editorialName || x.abbreviatedName || x.name });
  const list = (d.data || []).map((g) => ({ id: g.identifier, round: g.round && g.round.round, utc: g.date, done: g.status === "result", live: g.status === "live", home: club(g.home), away: club(g.away), hs: g.home.score, as: g.away.score })).sort((a, b) => a.utc < b.utc ? -1 : 1);
  return { league: "יורוקאפ", team: "הפועל ירושלים", games: list };
}


async function nba(ctx) {
  const d = await get(ESPN + "/basketball/nba/teams/por/schedule", ctx, 600);
  const games = (d.events || []).map((e) => {
    const c = e.competitions[0], side = (x) => ({ abbr: x.team.abbreviation, name: x.team.shortDisplayName || x.team.displayName, home: x.homeAway === "home", score: x.score && (x.score.displayValue || x.score), win: x.winner });
    return { utc: e.date, done: c.status.type.completed, live: c.status.type.state === "in", teams: c.competitors.map(side) };
  });
  const now = Date.now(), past = games.filter((g) => g.done), next = games.filter((g) => !g.done && Date.parse(g.utc) > now - 4 * 3600e3);
  return { team: "פורטלנד", player: "דני אבדיה", last: past.slice(-3), next: next.slice(0, 3) };
}

export async function sportApi(request, ctx, env) {
  const url = new URL(request.url), p = url.pathname.replace(/^\/api\/sport\/?/, ""), q = url.searchParams, num = (k) => { const v = q.get(k) || ""; return /^\d{1,12}$/.test(v) ? +v : 0; };
  if (request.method === "POST") return sportPost(request, env || {}, p, () => israel(ctx)).catch(() => json({ error: "server" }, 500, 0));
  try {
    // what the API-Football key allows: the plan, today's use, and whether this season of the Israeli leagues is open (the key never leaves the server)
    if (p === "afstatus") {
      const key = env && env.APISPORTS_KEY; if (!key) return json({ key: false }, 200, 0);
      const af = (path) => fetch("https://v3.football.api-sports.io/" + path, { headers: { "x-apisports-key": key } }).then((r) => r.json()).catch((e) => ({ errors: String(e) }));
      const st = await af("status"), r = st.response || {};
      const lg = await af("leagues?country=Israel"), list = (lg.response || []).map((x) => ({ id: x.league.id, name: x.league.name, type: x.league.type, seasons: (x.seasons || []).filter((s2) => s2.year >= 2024).map((s2) => ({ y: s2.year, cur: s2.current, cov: s2.coverage && { fx: s2.coverage.fixtures && s2.coverage.fixtures.events, st: s2.coverage.standings, pl: s2.coverage.players } })) }));
      const t26 = await af("standings?league=383&season=2026"), t25 = await af("standings?league=383&season=2025");
      const rows = (d) => ({ err: d.errors, n: (((d.response || [])[0] || {}).league || {}).standings ? d.response[0].league.standings[0].length : 0, top: ((((d.response || [])[0] || {}).league || {}).standings || [[]])[0].slice(0, 2).map((x) => x.team.name + " " + x.all.played + "/" + x.points) });
      return json({ key: true, plan: r.subscription && r.subscription.plan, active: r.subscription && r.subscription.active, req: r.requests, errors: st.errors, leagues: list, s2026: rows(t26), s2025: rows(t25) }, 200, 0);
    }
    if (p === "il") return json(await israel(ctx), 200, 120);
    if (p === "league") { const id = num("id"); if (![127, 128, 9097].includes(id)) return json({ error: "league" }, 400, 60); return json(await league(ctx, id), 200, 180); }
    if (p === "euro") return json(await euro(ctx), 200, 300);
    if (p === "eurocup") return json(await eurocup(ctx), 200, 300);
    if (p === "nba") return json(await nba(ctx), 200, 600);
    if (p === "news") return json(await news(ctx), 200, 600);
    if (p === "team") { const id = num("id"); if (!id) return json({ error: "team" }, 400, 60); return json(await team(ctx, id), 200, 600); }
    if (p === "player") { const id = num("id"); if (!id) return json({ error: "player" }, 400, 60); return json(await player(ctx, id), 200, 900); }
    if (p === "match") { const id = num("id"); if (!id) return json({ error: "match" }, 400, 60); const m = await match(ctx, id); return json(m, 200, m.live ? 20 : m.done ? 3600 : 120); }
    if (p === "europe") return json(await europe(ctx), 200, 300);
    if (p === "nt") return json(await nt(ctx), 200, 900);
    if (p === "abroad") return json(await abroad(ctx), 200, 1800);
    if (p === "wtable") return json(await wtable(ctx, url.searchParams.get("l") || "eng.1"), 200, 900);
    if (p === "search") return json(await search(ctx, q.get("q")), 200, 3600);
    if (p === "world") {
      const day = /^\d{8}$/.test(q.get("d") || "") ? q.get("d") : new Date(Date.now() + 2 * 3600e3).toISOString().slice(0, 10).replace(/-/g, "");
      return json(await world(ctx, day), 200, 120);
    }
  } catch (e) { return json({ error: "source", detail: String(e && e.message || e).slice(0, 120) }, 502, 30); }
  return json({ error: "not found" }, 404, 60);
}

// /cal/<team>.ics: a team's games as a calendar the phone subscribes to (it asks again every few hours).
// Football: an Israeli club, the national team or any ESPN team, every competition. Basketball: b-TEL, b-HTA (EuroLeague) and b-JER (EuroCup).
const icsEsc = (t) => String(t).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const icsTime = (d) => new Date(d).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
function icsFold(line) { const b = new TextEncoder().encode(line); if (b.length <= 74) return line; const out = []; let cur = "", n = 0; for (const ch of line) { const l = new TextEncoder().encode(ch).length; if (n + l > (out.length ? 73 : 74)) { out.push(cur); cur = ""; n = 0; } cur += ch; n += l; } out.push(cur); return out.join("\r\n "); }
export async function sportCal(request, ctx) {
  const m = /^\/cal\/(b-(TEL|HTA|JER)|(\d{1,12}))\.ics$/.exec(new URL(request.url).pathname);
  if (!m) return new Response("not found", { status: 404 });
  let name = "", events = [];
  try {
    if (m[2]) {
      const code = m[2], src = code === "JER" ? await eurocup(ctx) : await euro(ctx), he = { TEL: "מכבי תל אביב", HTA: "הפועל תל אביב", JER: "הפועל ירושלים" }[code];
      name = he + " (כדורסל)";
      events = src.games.filter((g) => g.home.code === code || g.away.code === code).map((g) => ({ id: "b" + g.id, utc: g.utc, mins: 135, title: "🏀 " + g.home.name + " – " + g.away.name + (g.done ? " (" + g.hs + "–" + g.as + ")" : ""), desc: (code === "JER" ? "יורוקאפ" : "יורוליג") + (g.round ? ", מחזור " + g.round : ""), url: "https://sport.hania360.com/#hoops" }));
    } else {
      const t = await team(ctx, +m[3]);
      name = t.name;
      const matches = [...t.past, ...t.next];
      events = matches.map((g) => ({ id: "f" + g.id, utc: g.utc, mins: 120, title: "⚽ " + g.home.name + " – " + g.away.name + (g.done && g.score ? " (" + g.score.replace(/\s/g, "").replace("-", "–") + ")" : ""), desc: g.comp, url: "https://sport.hania360.com/#m/" + g.id }));
      if (+m[3] === 8173) events = await beitarCalendar(matches, events);
    }
  } catch { return new Response("source", { status: 502 }); }
  const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Hania360//HaniaSport//HE", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:" + icsEsc((m[2] ? "🏀 " : "⚽ ") + name + " · HaniaSport"), "X-WR-TIMEZONE:Asia/Jerusalem", "REFRESH-INTERVAL;VALUE=DURATION:PT6H", "X-PUBLISHED-TTL:PT6H"];
  const stamp = icsTime(Date.now());
  for (const e of events) {
    if (!e.utc || isNaN(Date.parse(e.utc))) continue;
    L.push("BEGIN:VEVENT", "UID:" + e.id + "@sport.hania360.com", "DTSTAMP:" + stamp, "DTSTART:" + icsTime(e.utc), "DTEND:" + icsTime(Date.parse(e.utc) + e.mins * 6e4), "SUMMARY:" + icsEsc(e.title), "DESCRIPTION:" + icsEsc(e.desc + "\n" + e.url), "URL:" + e.url, "END:VEVENT");
  }
  L.push("END:VCALENDAR");
  return new Response(L.map(icsFold).join("\r\n") + "\r\n", { headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": "inline; filename=\"haniasport.ics\"", "cache-control": "public, max-age=3600" } });
}

