// Supplement Beitar's calendar with the club's published kickoff times.
// League entries retain the original TheSportsDB UID. The cup is not in that
// provider's Israeli leagues, so dated club cup fixtures get separate UIDs.
const CLUB = "https://www.beitarfc.co.il/" + encodeURIComponent("משחקים") + "/";
const CUP_NOTICE = "https://www.beitarfc.co.il/news/tickets201226/";
const normalize = (s) => String(s || "").replace(/&quot;|&#34;|&ldquo;|&rdquo;/g, '"')
  .replace(/&nbsp;/g, " ").replace(/["׳״'’.,\s-]/g, "").replace(/קריית/g, "קרית")
  .replace(/^מועדוןספורטאשדוד$/, "מסאשדוד")
  .replace(/^הפועלקריתשמונה$/, "עירוניקריתשמונה");
const localClock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Jerusalem", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23"
});
const parts = (ms) => Object.fromEntries(localClock.formatToParts(ms).map(p => [p.type, p.value]));
const localMs = (p) => Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
export function kickoff(text) {
  const m = /^(\d{2})\/(\d{2})\/(\d{2})\s*->\s*(\d{2}):(\d{2})$/.exec(text.trim());
  if (!m) return "";
  const [, day, month, yy, hour, minute] = m, year = "20" + yy;
  const wall = localMs({ year, month, day, hour, minute });
  const utc = wall - (localMs(parts(wall)) - wall), check = parts(utc);
  return [year, month, day, hour, minute].every((v, i) => v === check[["year", "month", "day", "hour", "minute"][i]])
    ? new Date(utc).toISOString() : "";
}

// The public schedule uses game_list_item, post ID, season, competition type
// and explicit home/away, round and date fields. Reject incomplete/unknown rows.
export function parseClubSchedule(html) {
  const items = html.split(/<div\s+class="game_list_item\b/).slice(1), out = [];
  const field = (s, name) => (s.match(new RegExp('<div class="[^"]*\\b' + name + '\\b[^"]*">\\s*([^<]*?)\\s*</div>')) || [])[1]?.trim() || "";
  for (const item of items) {
    const classes = item.split('"', 1)[0], post = /\bpost-(\d+)\b/.exec(classes);
    const season = /\bseason-(\d{2})-\d{2}\b/.exec(classes), type = /\btype-(37|34)\b/.exec(classes);
    if (!post || !season || !type) continue;
    const names = item.split(/<div class="teams_names\b[^"]*">/)[1];
    if (!names) continue;
    const home = field(names, "home"), away = field(names, "away"), date = field(names, "date");
    const round = field(names, "round"), utc = kickoff(date);
    if (!home || !away || ![home, away].some(n => normalize(n) === "ביתרירושלים") ||
        (!utc && date !== "מועד לא נקבע")) continue;
    out.push({ post: post[1], season: 2000 + +season[1], cup: type[1] === "34", home, away, round: +round, utc, pending: !utc });
  }
  return out;
}

const pair = (x, y) => normalize(x.home) === normalize(y.home) && normalize(x.away) === normalize(y.away);
const seasonFor = (utc) => {
  const p = parts(Date.parse(utc));
  return +p.year - (+p.month < 7 ? 1 : 0);
};

// The 26 Dec cup tie was announced by the club and the IFA but is absent
// from the club's fixture list itself. Keep this dated supplement bounded
// to the rolling calendar; a later dated club entry supersedes it.
const ASHDOD = {
  season: 2026, cup: true, home: 'בית״ר ירושלים', away: "מ.ס. אשדוד",
  utc: "2026-12-26T18:00:00.000Z"
};
const cupUid = (r) => pair(r, ASHDOD) && r.season === ASHDOD.season
  ? "fbeitar-cup-2026-8173-9752" : "fbeitar-cup-post-" + r.post;

// The regular-season rounds remaining in 2026/27. These identities were
// checked against TheSportsDB eventsround and the club posts on 27 Dec 2026.
// Do not infer the ID of an unknown fixture: retaining the previous UID
// is necessary so an existing Google Calendar subscription won't duplicate it.
const LEAGUE_2026 = {
  219093: [16, 2493654, 'בית״ר ירושלים', 'בני סכנין'],
  219094: [17, 2493664, 'מכבי פתח תקווה', 'בית״ר ירושלים'],
  219095: [18, 2493668, 'הפועל חיפה', 'בית״ר ירושלים'],
  219096: [19, 2493675, 'בית״ר ירושלים', 'הפועל רמת גן'],
  219097: [20, 2493681, 'מכבי תל אביב', 'בית״ר ירושלים'],
  219098: [21, 2493689, 'בית״ר ירושלים', 'הפועל פתח תקווה'],
  219099: [22, 2493700, 'עירוני קריית שמונה', 'בית״ר ירושלים'],
  219100: [23, 2493702, 'בית״ר ירושלים', 'עירוני טבריה'],
  219101: [24, 2493711, 'הפועל ירושלים', 'בית״ר ירושלים'],
  219102: [25, 2493717, 'בית״ר ירושלים', 'מכבי חיפה'],
  219103: [26, 2493723, 'הפועל באר שבע', 'בית״ר ירושלים'],
};
const leagueFallbackId = (r) => {
  const known = LEAGUE_2026[r.post];
  if (r.season !== 2026 || r.cup || !known || r.round !== known[0] ||
      !pair(r, { home: known[2], away: known[3] })) return "";
  return "f" + (1e11 + known[1]);
};

export function updateBeitarCalendar(matches, events, rows, now = Date.now()) {
  const output = [];
  for (const [i, g] of matches.entries()) {
    let e = events[i];
    if (g.comp === "ליגת העל" && !g.done && !g.live && g.utc && Number.isFinite(Date.parse(g.utc))) {
      const r = rows.find(r => !r.cup && r.season === seasonFor(g.utc) && r.round === g.round &&
        pair(r, { home: g.home.name, away: g.away.name }));
      if (r?.pending) continue; // do not put an unconfirmed kickoff in the calendar
      if (r?.utc && Date.parse(r.utc) !== Date.parse(g.utc))
        e = { ...e, utc: r.utc, desc: e.desc + " · מועד לפי לוח בית״ר הרשמי", url: CLUB };
      // Narrow fallback for the known stale fixture if the club is unavailable.
      // Don't overwrite another time already supplied by TheSportsDB.
      else if (!r?.utc && g.id === 100002493664 && Date.parse(g.utc) === Date.parse("2027-01-02T18:00:00Z"))
        e = { ...e, utc: "2027-01-02T17:30:00.000Z", desc: e.desc + " · מועד לפי לוח בית״ר הרשמי", url: CLUB };
    }
    output.push(e);
  }
  const cups = rows.filter(r => r.cup);
  if (!cups.some(r => r.season === ASHDOD.season && pair(r, ASHDOD))) cups.push(ASHDOD);
  const seen = new Set(output.map(e => e.id));
  // The league source can return an empty array while its table still works.
  // The official schedule alone is sufficient for a confirmed upcoming fixture
  // with a known identity; never fill unknown/pending/past fixtures with guesses.
  for (const r of rows) {
    const id = leagueFallbackId(r);
    if (!id || !r.utc || Date.parse(r.utc) < now - 3 * 3600e3 || seen.has(id)) continue;
    if (matches.some(g => g.comp === "ליגת העל" &&
        (id === "f" + g.id || (g.round === r.round && pair(r, { home: g.home.name, away: g.away.name }))))) continue;
    seen.add(id);
    output.push({ id, utc: r.utc, mins: 120, title: "⚽ " + r.home + " – " + r.away,
      desc: "ליגת העל · מועד לפי לוח בית״ר הרשמי", url: CLUB });
  }
  for (const r of cups) {
    if (!r.utc || Date.parse(r.utc) < now - 30 * 86400e3) continue;
    const id = cupUid(r);
    if (seen.has(id)) continue;
    seen.add(id);
    output.push({ id, utc: r.utc, mins: 120, title: "⚽ " + r.home + " – " + r.away,
      desc: "גביע המדינה", url: r === ASHDOD ? CUP_NOTICE : CLUB });
  }
  return output.sort((a, b) => Date.parse(a.utc) - Date.parse(b.utc));
}

export async function beitarCalendar(matches, events) {
  let rows = [];
  try {
    const res = await fetch(CLUB, { headers: { "user-agent": "Hania360/1.0 (https://hania360.com; sport calendar)" },
      cf: { cacheEverything: true, cacheTtl: 300 }, signal: AbortSignal.timeout(6000) });
    if (res.ok) rows = parseClubSchedule(await res.text());
  } catch {} // the existing provider remains available during a club-site outage
  return updateBeitarCalendar(matches, events, rows);
}

