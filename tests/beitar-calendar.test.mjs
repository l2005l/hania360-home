import test from "node:test";
import assert from "node:assert/strict";
import { kickoff, parseClubSchedule, updateBeitarCalendar } from "../sport/beitar-calendar.js";

const beitar = 'בית״ר ירושלים', petah = "מכבי פתח תקווה";
const now = Date.parse("2026-12-26T16:00:00Z");
const row = (post, type, home, away, round, date) =>
  `<div class="game_list_item w-100 post-${post} game type-game status-publish hentry season-26-27 type-${type}">
    <div class="teams_names d-flex"><div class="home">${home}</div><div class="away">${away}</div></div>
    <div class="game_info"><div class="abs bottom-100 round">${round}</div><div class="stadium">טדי</div><div class="date">${date}</div></div></div>`;
const html = row(219094, 37, petah, 'בית"ר ירושלים', 17, "02/01/27 -> 19:30") +
  row(219095, 37, "הפועל חיפה", beitar, 18, "מועד לא נקבע");
const game = (id, round, home, away, utc, opts = {}) => ({
  id, round, home: { name: home }, away: { name: away }, utc, comp: "ליגת העל", ...opts
});
const jan2 = game(100002493664, 17, petah, beitar, "2027-01-02T18:00:00Z");
const jan9 = game(100002493668, 18, "הפועל חיפה", beitar, "2027-01-09T18:00:00Z");
const events = (...games) => games.map(g => ({ id: "f" + g.id, utc: g.utc, title: g.home.name + " – " + g.away.name, desc: g.comp }));
const fixed = (matches, rows, t = now) => updateBeitarCalendar(matches, events(...matches), rows, t);

test("local kickoff converts winter and summer dates, rejects invalid dates", () => {
  assert.equal(kickoff("02/01/27 -> 19:30"), "2027-01-02T17:30:00.000Z");
  assert.equal(kickoff("01/08/27 -> 20:00"), "2027-08-01T17:00:00.000Z");
  assert.equal(kickoff("31/02/27 -> 20:00"), "");
  assert.equal(kickoff("מועד לא נקבע"), "");
});
test("club fixture corrects a stale kickoff without replacing its UID; pending omitted", () => {
  const rows = parseClubSchedule(html);
  assert.equal(rows.length, 2);
  const out = fixed([jan2, jan9], rows);
  assert.equal(out.find(e => e.id === "f100002493664").utc, "2027-01-02T17:30:00.000Z");
  assert.equal(out.some(e => e.id === "f100002493668"), false);
  assert.equal(out.find(e => e.desc === "גביע המדינה").utc, "2026-12-26T18:00:00.000Z");
});
test("official reschedule supersedes the dated fallback; unrelated games unchanged", () => {
  const rescheduled = parseClubSchedule(row(219094, 37, petah, beitar, 17, "03/01/27 -> 20:15"));
  const other = game(9, 17, "הפועל חיפה", beitar, "2027-01-04T16:00:00Z");
  const out = fixed([jan2, other], rescheduled);
  assert.equal(out.find(e => e.id === "f100002493664").utc, "2027-01-03T18:15:00.000Z");
  assert.equal(out.find(e => e.id === "f9").utc, other.utc);
});
test("source unavailable: retain existing calendar, bounded known-time correction", () => {
  const out = fixed([jan2, jan9], parseClubSchedule("<html>blocked</html>"));
  assert.equal(out.find(e => e.id === "f100002493664").utc, "2027-01-02T17:30:00.000Z");
  assert.equal(out.find(e => e.id === "f100002493668").utc, jan9.utc);
  const changed = { ...jan2, utc: "2027-01-03T18:00:00Z" };
  assert.equal(fixed([changed], [])[1].utc, changed.utc);
});
test("cup fixture is not duplicated when it appears on the club schedule; future cup IDs stable", () => {
  const rows = parseClubSchedule(row(123, 34, beitar, "מועדון ספורט אשדוד", 8, "26/12/26 -> 20:30") +
    row(456, 34, beitar, "מכבי חיפה", 9, "13/01/27 -> 20:00"));
  const out = fixed([], rows);
  assert.equal(out.length, 2);
  assert.equal(out[0].id, "fbeitar-cup-2026-8173-9752");
  assert.equal(out[0].utc, "2026-12-26T18:30:00.000Z");
  assert.equal(out[1].id, "fbeitar-cup-post-456");
  assert.equal(fixed([], [], Date.parse("2027-02-01T00:00:00Z")).length, 0);
});
test("past result untouched and incomplete markup rejected", () => {
  const done = { ...jan2, done: true };
  const out = fixed([done], parseClubSchedule(html));
  assert.equal(out.find(e => e.id === "f100002493664").utc, done.utc);
  assert.equal(parseClubSchedule(row(1, 37, "", beitar, 3, "02/01/27 -> 19:30")).length, 0);
});


test("empty league provider preserves independently confirmed club fixtures and their original UIDs", () => {
  const rows = parseClubSchedule(row(219093, 37, beitar, "בני סכנין", 16, "29/12/26 -> 20:00") + html);
  const out = fixed([], rows);
  assert.equal(out.find(e => e.id === "f100002493654").utc, "2026-12-29T18:00:00.000Z");
  assert.equal(out.find(e => e.id === "f100002493664").utc, "2027-01-02T17:30:00.000Z");
  assert.equal(out.some(e => e.id === "f100002493668"), false);
  assert.equal(out.length, 3); // includes the cup
  const restored = fixed([jan2], rows);
  assert.equal(restored.filter(e => e.id === "f100002493664").length, 1);
  assert.equal(restored.length, 3);
});
test("fallback requires a confirmed date and matching source identity", () => {
  const mismatched = row(219094, 37, "מכבי חיפה", beitar, 17, "02/01/27 -> 19:30");
  const unknown = row(999999, 37, beitar, "הפועל חיפה", 17, "02/01/27 -> 19:30");
  const wrongSeason = html.replaceAll("season-26-27", "season-27-28");
  for (const source of [mismatched, unknown, wrongSeason]) assert.equal(fixed([], parseClubSchedule(source)).length, 1);
  assert.equal(fixed([], parseClubSchedule(html), Date.parse("2027-01-05T00:00:00Z")).length, 1);
});
