import { sportPost } from "./hub.js";
// HaniaSport: the data behind sport.hania360.com. Three public sources, cached at the edge for a couple of
// minutes and cut down to what the page shows:
//   - Ligat ha'Al (Israeli football): FotMob's league data (table and every fixture of the season);
//   - EuroLeague (Maccabi and Hapoel Tel Aviv): the EuroLeague feeds (games and standings);
//   - the world: FotMob's matches by day for a few big leagues, and the Portland Trail Blazers on ESPN (Deni Avdija's team).
// Nothing personal goes out; "my team" lives only on the phone.

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36"; // ESPN refuses non-browser agents
const FOTMOB = "https://www.fotmob.com/api/data";
const EURO = "https://feeds.incrowdsports.com/provider/euroleague-feeds";
const ESPN = "https://site.api.espn.com/apis/site/v2/sports";

// Hebrew names for the teams people here look for. Everything else keeps its own (English) name.
export const HE = {
  10181: "הפועל תל אביב", 7855: "מכבי תל אביב", 9754: "הפועל באר שבע", 8173: "בית״ר ירושלים", 10185: "מכבי חיפה",
  1832: "מכבי נתניה", 8718: "בני סכנין", 8301: "הפועל חיפה", 7929: "מכבי פתח תקווה", 459591: "הפועל ירושלים",
  2095: "עירוני קריית שמונה", 9755: "הפועל פתח תקווה", 89753: "הפועל רמת גן", 543580: "עירוני טבריה",
  8566: "מכבי בני ריינה", 9752: "מ.ס. אשדוד", 4467: "הפועל חדרה", 9758: "בני יהודה",
  // the Leumit League
  1177310: "הפועל כפר שלם", 6203: "מ.ס. אשדוד", 2215: "בני יהודה", 2096: "הפועל רעננה", 1121750: "מכבי בני ריינה", 426452: "הפועל עפולה",
  1691614: "מ.ס. קריית ים", 1831: "הפועל ראשון לציון", 2534: "מכבי אחי נצרת", 6280: "הפועל כפר סבא", 1830: "מכבי קריית גת", 752833: "מ.ס. כפר קאסם",
  2097: "מכבי הרצליה", 1691612: "עירוני מודיעין", 196257: "מכבי קביליו יפו", 2093: "הפועל עכו",
  8567: "נבחרת ישראל",
};
const EURO_HE = { TEL: "מכבי תל אביב", HTA: "הפועל תל אביב" };
const WORLD = { 47: "פרמייר ליג", 87: "לה ליגה", 42: "ליגת האלופות", 55: "סרייה A", 54: "בונדסליגה", 53: "ליג 1", 73: "הליגה האירופית", 127: "ליגת העל" };

const json = (o, s = 200, maxAge = 120) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=" + maxAge, "access-control-allow-origin": "*" } });
async function get(url, ctx, ttl = 120) {
  const cache = typeof caches !== "undefined" ? caches.default : null, key = new Request(url);
  if (cache) { const hit = await cache.match(key); if (hit) return hit.json(); }
  const r = await fetch(url, { headers: { "user-agent": UA, accept: "application/json" }, cf: { cacheTtl: ttl, cacheEverything: true } });
  if (!r.ok) throw new Error(url + " " + r.status);
  const body = await r.text();
  if (cache) { const put = cache.put(key, new Response(body, { headers: { "content-type": "application/json", "cache-control": "public, max-age=" + ttl } })); if (ctx && ctx.waitUntil) ctx.waitUntil(put); }
  return JSON.parse(body);
}
// Hebrew for the competitions people here follow; anything else keeps FotMob's name
const COMP = [[/^Ligat ha'?Al/i, "ליגת העל"], [/^Leumit/i, "הליגה הלאומית"], [/^State Cup/i, "גביע המדינה"], [/^Toto Cup/i, "גביע הטוטו"], [/^Super Cup/i, "אלוף האלופים"],
  [/^Champions League Qual/i, "מוקדמות ליגת האלופות"], [/^Champions League/i, "ליגת האלופות"], [/^Europa League Qual/i, "מוקדמות הליגה האירופית"], [/^Europa League/i, "הליגה האירופית"],
  [/^Conference League Qual/i, "מוקדמות הקונפרנס ליג"], [/^Conference League/i, "הקונפרנס ליג"], [/Nations League/i, "ליגת האומות"], [/^World Cup Qual/i, "מוקדמות המונדיאל"], [/^World Cup/i, "המונדיאל"],
  [/^EURO Qual|^Euro Qual/i, "מוקדמות היורו"], [/^Friendl/i, "משחק ידידות"], [/^Premier League/i, "פרמייר ליג"], [/^LaLiga/i, "לה ליגה"], [/^Serie A/i, "סרייה A"], [/^Bundesliga/i, "בונדסליגה"], [/^Ligue 1/i, "ליג 1"], [/^Eredivisie/i, "ארדיביזי"], [/^MLS|^Major League Soccer/i, "MLS"], [/^Championship/i, "צ׳מפיונשיפ"]];
const compHe = (n) => { n = String(n || ""); const x = COMP.find(([r]) => r.test(n)); return x ? x[1] : n; };
const fm = (t) => ({ id: +t.id, name: HE[+t.id] || t.shortName || t.name });
const fmStatus = (s) => ({ utc: s.utcTime, done: !!s.finished, live: !!s.started && !s.finished && !s.cancelled, off: !!s.cancelled, score: s.scoreStr || "", min: s.liveTime && s.liveTime.short || "" });

// Hebrew for FotMob's cup stages
const STAGE = { "Final": "גמר", "Semi-final": "חצי גמר", "Semi-Final": "חצי גמר", "Quarter-final": "רבע גמר", "Quarter-Final": "רבע גמר", "Round of 16": "שמינית גמר", "Round of 32": "32 האחרונות", "Round of 64": "64 האחרונות", "1/8": "שמינית גמר", "1/4": "רבע גמר", "1/2": "חצי גמר", "1/16": "32 האחרונות", "1/32": "64 האחרונות", "1/64": "128 האחרונות" };
const LEAGUES = { 127: "ליגת העל", 128: "הליגה הלאומית", 9097: "גביע המדינה" };
// One league or cup: its table (when it has one), every fixture of the season and its top scorers.
async function league(ctx, id) {
  const d = await get(FOTMOB + "/leagues?id=" + id, ctx, 180);
  const t = d.table && d.table[0] && d.table[0].data, rows = t && t.table && t.table.all || [];
  const legend = (t && t.legend || []).map((l) => ({ title: l.title, color: l.color, idx: l.indices }));
  return {
    id, league: LEAGUES[id] || (d.details && d.details.name) || "", season: d.details && d.details.selectedSeason,
    legend: legend.map((l) => ({ he: /playoff|championship/i.test(l.title) ? "פלייאוף עליון" : /relegation/i.test(l.title) ? "פלייאוף תחתון" : /promotion/i.test(l.title) ? "עלייה" : l.title, color: l.color, idx: l.idx })),
    table: rows.map((r) => ({ pos: r.idx, id: r.id, name: HE[r.id] || r.shortName, p: r.played, w: r.wins, d: r.draws, l: r.losses, gf: r.scoresStr, pts: r.pts, color: r.qualColor || "" })),
    matches: (d.fixtures && d.fixtures.allMatches || []).map((m) => { const rn = /^\d+$/.test(String(m.round)) ? +m.round : String(m.round || ""); return { id: +m.id, round: rn, stage: typeof rn === "string" ? STAGE[m.roundName] || STAGE[rn] || String(m.roundName || rn) : "", home: fm(m.home), away: fm(m.away), ...fmStatus(m.status) }; }),
    // The league's top scorers and assisters (player names stay as FotMob writes them, in English).
    leaders: Object.fromEntries((d.stats && d.stats.players || []).filter((p) => p.name === "goals" || p.name === "goal_assist").map((p) => [p.name === "goals" ? "goals" : "assists", (p.topThree || []).map((x) => ({ id: x.id, name: x.name, team: HE[x.teamId] || x.teamName, teamId: x.teamId, value: x.value }))])),
  };
}
const israel = (ctx) => league(ctx, 127);
// Every Israeli club: the two leagues' tables (to find Israeli teams in Europe and Israelis abroad)
async function israeliIds(ctx) {
  const ids = new Set(Object.keys(HE).map(Number));
  for (const l of [127, 128]) { try { (await league(ctx, l)).table.forEach((r) => ids.add(+r.id)); } catch {} }
  return ids;
}

// One team: colours, coach and stadium, its stars, the squad by lines, and its games in every competition.
const LINE = { keepers: "שוערים", defenders: "הגנה", midfielders: "קישור", attackers: "התקפה" };
const fixRow = (f, id) => ({ id: +f.id, comp: compHe(f.tournament && f.tournament.name), leagueId: f.tournament && f.tournament.leagueId, home: fm(f.home), away: fm(f.away), ...fmStatus(f.status) });
async function team(ctx, id) {
  const d = await get(FOTMOB + "/teams?id=" + id + "&ccode3=ISR", ctx, 600), ov = d.overview || {}, tp = ov.topPlayers || {};
  const top = (k) => ((tp[k] && tp[k].players) || []).slice(0, 3).map((p) => ({ id: p.id, name: p.name, value: p.value, rank: p.rank }));
  const sq = (d.squad && d.squad.squad) || [], coach = (sq.find((g) => g.title === "coach") || { members: [] }).members[0];
  const all = ((d.fixtures && d.fixtures.allFixtures && d.fixtures.allFixtures.fixtures) || []).map((f) => fixRow(f, id));
  const now = Date.now(), past = all.filter((m) => m.done).slice(-10), next = all.filter((m) => !m.done && !m.off && Date.parse(m.utc) > now - 3 * 3600e3).slice(0, 10);
  const tc = ov.teamColors || {}, row = (ov.table && ov.table[0] && ov.table[0].data && ov.table[0].data.table && ov.table[0].data.table.all || []).find((r) => +r.id === id);
  return {
    id, name: HE[id] || (d.details && d.details.name) || "", en: d.details && d.details.name || "", country: d.details && d.details.country || "",
    color: tc.darkMode || "", coach: coach ? coach.name : (ov.lastLineupStats && ov.lastLineupStats.coach && ov.lastLineupStats.coach.name) || "",
    venue: ov.venue && ov.venue.widget ? ov.venue.widget.name : "", city: ov.venue && ov.venue.widget ? ov.venue.widget.city || "" : "",
    pos: row ? { pos: row.idx, pts: row.pts, p: row.played, league: compHe(ov.table[0].data.leagueName) } : null,
    form: (ov.teamForm || []).map((f) => { const t = f.tooltipText || {}, home = t.homeTeamId === id, opp = home ? t.awayTeamId : t.homeTeamId; return { r: f.resultString, score: f.score, home, opp: HE[opp] || (home ? t.awayTeam : t.homeTeam), utc: t.utcTime, comp: compHe(f.tournamentName) }; }),
    goals: top("byGoals"), assists: top("byAssists"), rating: top("byRating"),
    squad: sq.filter((g) => LINE[g.title]).map((g) => ({ line: LINE[g.title], players: g.members.map((m) => ({ id: m.id, name: m.name, num: m.shirtNumber || "", age: m.age || "", c: m.cname || "", g: m.goals || 0, a: m.assists || 0, r: m.rating || null, hurt: !!m.injury })) })),
    past, next,
  };
}

// One player: club, position, the season in his main league, his last games and the next one, and his career.
async function player(ctx, id) {
  const d = await get(FOTMOB + "/playerData?id=" + id, ctx, 900), pt = d.primaryTeam || {}, info = {};
  (d.playerInformation || []).forEach((x) => { info[x.title] = x.value && (x.value.fallback != null ? x.value.fallback : x.value.numberValue); });
  const pos = ((d.positionDescription && d.positionDescription.positions) || []).find((x) => x.isMainPosition) || ((d.positionDescription && d.positionDescription.positions) || [])[0];
  const ml = d.mainLeague || {}, st = {}; (ml.stats || []).forEach((x) => { st[x.localizedTitleId || x.title] = x.value; });
  const nm = d.nextMatch;
  return {
    id, name: d.name || "", team: { id: pt.teamId || null, name: HE[pt.teamId] || pt.teamName || "", color: pt.teamColors && pt.teamColors.color || "", loan: !!pt.onLoan },
    pos: pos ? pos.strPos && pos.strPos.label || "" : "", age: info.Age || "", height: info.Height || "", shirt: info.Shirt || "", foot: info["Preferred foot"] || "", country: info.Country || "",
    hurt: d.injuryInformation ? (d.injuryInformation.name || "פציעה") : "",
    season: ml.leagueName ? { league: compHe(ml.leagueName), season: ml.season || "", apps: st.matches_uppercase || 0, start: st.player_started_matches || 0, mins: st.minutes_played || 0, goals: st.goals || 0, assists: st.assists || 0, rating: st.rating || null, yc: st.yellow_cards || 0, rc: st.red_cards || 0 } : null,
    recent: (d.recentMatches || []).slice(0, 8).map((m) => ({ id: m.id, utc: m.matchDate && m.matchDate.utcTime, comp: compHe(m.leagueName), home: m.isHomeTeam, opp: HE[m.opponentTeamId] || m.opponentTeamName, team: HE[m.teamId] || m.teamName, score: m.homeScore + " - " + m.awayScore, mins: m.minutesPlayed || 0, goals: m.goals || 0, assists: m.assists || 0, yc: m.yellowCards || 0, rc: m.redCards || 0, rating: m.ratingProps && m.ratingProps.rating || null, bench: !!m.onBench && !m.playedInMatch })),
    next: nm ? { id: nm.matchId, utc: nm.status && nm.status.utcTime || nm.matchDate, comp: compHe(nm.leagueName), home: { id: nm.homeId, name: HE[nm.homeId] || nm.homeName }, away: { id: nm.awayId, name: HE[nm.awayId] || nm.awayName } } : null,
    career: ((d.careerHistory && d.careerHistory.careerItems && d.careerHistory.careerItems.senior && d.careerHistory.careerItems.senior.teamEntries) || []).slice(0, 10).map((c) => ({ team: HE[c.teamId] || c.team, teamId: c.teamId, from: (c.startDate || "").slice(0, 4), to: c.endDate ? c.endDate.slice(0, 4) : "", apps: c.appearances || "", goals: c.goals || "" })),
  };
}

// One match: the score, what happened minute by minute, the line-ups and the numbers.
const STATS_HE = [["BallPossesion", "החזקת כדור", "%"], ["expected_goals", "שערים צפויים (xG)"], ["total_shots", "בעיטות"], ["ShotsOnTarget", "בעיטות למסגרת"], ["big_chance", "מצבים גדולים"], ["corners", "קרנות"], ["accurate_passes", "מסירות מדויקות"], ["fouls", "עבירות"], ["Offsides", "נבדלים"], ["keeper_saves", "הצלות"], ["yellow_cards", "כרטיסים צהובים"], ["red_cards", "כרטיסים אדומים"]];
async function match(ctx, id) {
  const head = await get(FOTMOB + "/matchDetails?matchId=" + id, ctx, 20).catch(() => null);
  if (!head || !head.header) throw new Error("match");
  const d = head, g = d.general || {}, h = d.header, st = h.status || {}, c = d.content || {}, tc = g.teamColors && g.teamColors.darkMode || {};
  const side = (i) => { const t = h.teams[i] || {}; return { id: +t.id, name: HE[+t.id] || t.name, score: t.score, color: (i ? tc.away : tc.home) || "" }; };
  const evs = ((c.matchFacts && c.matchFacts.events && c.matchFacts.events.events) || []).map((e) => {
    const base = { min: e.time, plus: e.overloadTime || 0, home: !!e.isHome };
    if (e.type === "Goal") return { ...base, t: "goal", who: e.nameStr || (e.player && e.player.name) || "", pid: e.playerId || null, assist: e.assistInput || "", own: !!e.ownGoal, pen: /penalty/i.test(e.goalDescription || ""), score: e.newScore || null };
    if (e.type === "Card") return { ...base, t: "card", who: e.nameStr || (e.player && e.player.name) || "", pid: e.playerId || null, card: /red/i.test(e.card || "") ? (/yellow/i.test(e.card || "") ? "yr" : "r") : "y" };
    if (e.type === "Substitution") { const sw = e.swap || []; return { ...base, t: "sub", inn: sw[0] && sw[0].name || "", out: sw[1] && sw[1].name || "" }; }
    if (e.type === "Half") return { ...base, t: "half", label: e.halfStrShort === "HT" ? "מחצית" : e.halfStrShort === "FT" ? "סיום" : e.halfStrShort || "" };
    if (e.type === "MissedPenalty") return { ...base, t: "miss", who: e.nameStr || "" };
    if (e.type === "VAR") return { ...base, t: "var", label: e.VAR && e.VAR.decision && e.VAR.decision.value || "" };
    return null;
  }).filter(Boolean);
  const lu = c.lineup || {}, team = (t) => !t ? null : {
    formation: t.formation || "", coach: t.coach && t.coach.name || "", rating: t.rating || null,
    starters: (t.starters || []).map((p) => ({ id: p.id, name: p.name, last: p.lastName || p.name, num: p.shirtNumber || "", x: p.verticalLayout ? p.verticalLayout.x : null, y: p.verticalLayout ? p.verticalLayout.y : null, r: p.performance && p.performance.rating || null, sub: !!(p.performance && p.performance.substitutionEvents && p.performance.substitutionEvents.length) })),
    subs: (t.subs || []).map((p) => ({ id: p.id, name: p.name, num: p.shirtNumber || "", r: p.performance && p.performance.rating || null, on: !!(p.performance && p.performance.substitutionEvents && p.performance.substitutionEvents.length) })),
  };
  const groups = (c.stats && c.stats.Periods && c.stats.Periods.All && c.stats.Periods.All.stats) || [], byKey = {};
  groups.forEach((gr) => (gr.stats || []).forEach((x) => { if (!byKey[x.key]) byKey[x.key] = x; }));
  const stats = STATS_HE.map(([k, he, u]) => byKey[k] && byKey[k].stats && byKey[k].stats.length === 2 && byKey[k].stats[0] != null ? { t: he, h: byKey[k].stats[0], a: byKey[k].stats[1], u: u || "" } : null).filter(Boolean);
  const info = (c.matchFacts && c.matchFacts.infoBox) || {};
  return {
    id: +id, league: compHe(g.leagueName), leagueId: g.parentLeagueId || g.leagueId || null, round: g.matchRound || "",
    utc: st.utcTime || (g.matchTimeUTCDate || ""), done: !!st.finished, live: !!st.started && !st.finished && !st.cancelled, off: !!st.cancelled,
    min: st.liveTime && st.liveTime.short || "", reason: st.reason && st.reason.short || "",
    home: side(0), away: side(1), events: evs,
    lineup: lu.homeTeam ? { home: team(lu.homeTeam), away: team(lu.awayTeam) } : null, stats,
    venue: info.Stadium && info.Stadium.name || "", ref: info.Referee && info.Referee.text || "", crowd: info.Attendance || null,
  };
}

// Israeli clubs in the three European competitions: their games and their place in the league phase.
const EURO_FB = { 42: "ליגת האלופות", 73: "הליגה האירופית", 10216: "הקונפרנס ליג" };
async function europe(ctx) {
  const isr = await israeliIds(ctx), out = [];
  for (const id of Object.keys(EURO_FB).map(Number)) {
    let d; try { d = await get(FOTMOB + "/leagues?id=" + id, ctx, 300); } catch { continue; }
    const ms = ((d.fixtures && d.fixtures.allMatches) || []).filter((m) => isr.has(+m.home.id) || isr.has(+m.away.id));
    if (!ms.length) continue;
    const t = d.table && d.table[0] && d.table[0].data, rows = t && t.table && t.table.all || [];
    out.push({ id, league: EURO_FB[id], matches: ms.map((m) => ({ id: +m.id, round: m.round, stage: STAGE[m.roundName] || "", home: fm(m.home), away: fm(m.away), ...fmStatus(m.status) })),
      rows: rows.filter((r) => isr.has(+r.id)).map((r) => ({ pos: r.idx, id: r.id, name: HE[r.id] || r.shortName, p: r.played, pts: r.pts, of: rows.length })) });
  }
  return { comps: out };
}

// The national team: its games and its squad.
async function nt(ctx) {
  const d = await get(FOTMOB + "/teams?id=8567&ccode3=ISR", ctx, 900), sq = (d.squad && d.squad.squad) || [];
  const all = ((d.fixtures && d.fixtures.allFixtures && d.fixtures.allFixtures.fixtures) || []).map((f) => fixRow(f, 8567)), now = Date.now();
  const coach = (sq.find((g) => g.title === "coach") || { members: [] }).members[0];
  return { coach: coach ? coach.name : "", past: all.filter((m) => m.done).slice(-6), next: all.filter((m) => !m.done && !m.off && Date.parse(m.utc) > now - 3 * 3600e3).slice(0, 4),
    squad: sq.filter((g) => LINE[g.title]).map((g) => ({ line: LINE[g.title], players: g.members.map((m) => ({ id: m.id, name: m.name, club: +m.ccode || null })) })) };
}

// Israelis abroad: the national squad's players whose club is not Israeli, and a few more who play abroad.
const ABROAD_MORE = [939140, 917284, 731955, 529869, 1135808, 933534, 1408459, 686786];
async function abroad(ctx) {
  const key = new Request("https://cache.invalid/sport-abroad-v1"), cache = typeof caches !== "undefined" ? caches.default : null;
  if (cache) { const hit = await cache.match(key); if (hit) return hit.json(); }
  const isr = await israeliIds(ctx), n = await nt(ctx).catch(() => ({ squad: [] }));
  const ids = [...new Set([...n.squad.flatMap((g) => g.players.filter((p) => p.club && !isr.has(p.club)).map((p) => p.id)), ...ABROAD_MORE])];
  const players = (await Promise.all(ids.map((id) => player(ctx, id).catch(() => null)))).filter((p) => p && p.team && p.team.id && !isr.has(+p.team.id));
  const t = (p) => Math.max(p.recent[0] ? Date.parse(p.recent[0].utc) : 0, 0);
  const out = { players: players.sort((a, b) => t(b) - t(a)).map((p) => ({ id: p.id, name: p.name, team: p.team, pos: p.pos, season: p.season, last: p.recent[0] || null, next: p.next })) };
  if (cache) { const put = cache.put(key, new Response(JSON.stringify(out), { headers: { "content-type": "application/json", "cache-control": "public, max-age=1800" } })); if (ctx && ctx.waitUntil) ctx.waitUntil(put); }
  return out;
}

// Team and player search (FotMob's own search, in English; Israeli teams also by their Hebrew name).
async function search(ctx, q) {
  q = String(q || "").trim().slice(0, 40);
  const he = Object.entries(HE).filter(([, n]) => q.length > 1 && n.includes(q)).slice(0, 8).map(([id, n]) => ({ type: "team", id: +id, name: n }));
  if (!/^[\x20-\x7e]{2,}$/.test(q)) return { results: he };
  const d = await get(FOTMOB + "/search/suggest?term=" + encodeURIComponent(q) + "&lang=en", ctx, 3600).catch(() => []);
  const seen = new Set(he.map((x) => "team" + x.id)), out = [...he];
  for (const g of d || []) for (const x of g.suggestions || []) {
    if (x.type !== "team" && x.type !== "player") continue;
    const k = x.type + x.id; if (seen.has(k)) continue; seen.add(k);
    out.push({ type: x.type, id: +x.id, name: x.type === "team" ? HE[+x.id] || x.name : x.name, team: x.teamName ? HE[x.teamId] || x.teamName : "" });
    if (out.length >= 12) break;
  }
  return { results: out };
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

async function world(ctx, day) {
  const d = await get(FOTMOB + "/matches?date=" + day + "&timezone=Asia/Jerusalem&ccode3=ISR", ctx, 120);
  const out = [];
  for (const l of d.leagues || []) {
    const id = l.primaryId || l.id; if (!WORLD[id]) continue;
    out.push({ id, league: WORLD[id], matches: l.matches.slice(0, 12).map((m) => ({ id: m.id, home: fm(m.home), away: fm(m.away), ...fmStatus(m.status) })) });
  }
  const order = [127, 42, 47, 87, 73, 55, 54, 53];
  return { day, leagues: out.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)) };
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
  const url = new URL(request.url), p = url.pathname.replace(/^\/api\/sport\/?/, ""), q = url.searchParams, num = (k) => { const v = q.get(k) || ""; return /^\d{1,10}$/.test(v) ? +v : 0; };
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
    if (p === "search") return json(await search(ctx, q.get("q")), 200, 3600);
    if (p === "world") {
      const day = /^\d{8}$/.test(q.get("d") || "") ? q.get("d") : new Date(Date.now() + 2 * 3600e3).toISOString().slice(0, 10).replace(/-/g, "");
      return json(await world(ctx, day), 200, 120);
    }
  } catch (e) { return json({ error: "source", detail: String(e && e.message || e).slice(0, 120) }, 502, 30); }
  return json({ error: "not found" }, 404, 60);
}

// /cal/<team>.ics: a team's games as a calendar the phone subscribes to (it asks again every few hours).
// Football: any FotMob team id, every competition. Basketball: b-TEL, b-HTA (EuroLeague) and b-JER (EuroCup).
const icsEsc = (t) => String(t).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const icsTime = (d) => new Date(d).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
function icsFold(line) { const b = new TextEncoder().encode(line); if (b.length <= 74) return line; const out = []; let cur = "", n = 0; for (const ch of line) { const l = new TextEncoder().encode(ch).length; if (n + l > (out.length ? 73 : 74)) { out.push(cur); cur = ""; n = 0; } cur += ch; n += l; } out.push(cur); return out.join("\r\n "); }
export async function sportCal(request, ctx) {
  const m = /^\/cal\/(b-(TEL|HTA|JER)|(\d{1,10}))\.ics$/.exec(new URL(request.url).pathname);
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
      events = [...t.past, ...t.next].map((g) => ({ id: "f" + g.id, utc: g.utc, mins: 120, title: "⚽ " + g.home.name + " – " + g.away.name + (g.done && g.score ? " (" + g.score.replace(/\s/g, "").replace("-", "–") + ")" : ""), desc: g.comp, url: "https://sport.hania360.com/#m/" + g.id }));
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
