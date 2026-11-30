// HaniaLimud: the daf yomi explained in other ways, written once by Workers AI and kept for everyone.
// To stay close to the text, the AI only does a small job: it rewrites the Steinsaltz explanation passage by passage
// (who speaks, what kind of move, what is said, in simple words) and groups the passages into topics. Everything else
// is built from those lines:
//   chat  – each amud as a conversation (the Mishnah, the Gemara, Rav, Shmuel...): question, objection, answer, proof
//   brief – what the daf is about, what to know first, the main points, one idea to take (AI, from the lines)
//   quiz  – five multiple-choice questions with why the answer is right (AI, from the lines)
//   pod   – a two-voice episode built from the lines themselves (Yoav tells, Noam asks), read aloud on the phone
// A speaker the AI names must appear in that passage, or it becomes "the Gemara". Everything is labelled on the page
// as AI help. One Durable Object keeps what was written (a daf comes again only in 7.5 years), writes each part once
// even when many ask together, and every night at 01:30 prepares tomorrow's daf.
// POST /api/limud/daf {ref: "Bekhorot.55", part: "brief"|"chat"|"pod"|"quiz", amud: "a"|"b" (chat only)}

const AI_MODEL = "@cf/google/gemma-4-26b-a4b-it";
const AI_FALLBACK = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const VER = "6";
const TRACTATES = ["Berakhot", "Shabbat", "Eruvin", "Pesachim", "Shekalim", "Yoma", "Sukkah", "Beitzah", "Rosh_Hashanah", "Taanit", "Megillah", "Moed_Katan", "Chagigah", "Yevamot", "Ketubot", "Nedarim", "Nazir", "Sotah", "Gittin", "Kiddushin", "Bava_Kamma", "Bava_Metzia", "Bava_Batra", "Sanhedrin", "Makkot", "Shevuot", "Avodah_Zarah", "Horayot", "Zevachim", "Menachot", "Chullin", "Bekhorot", "Arakhin", "Temurah", "Keritot", "Meilah", "Kinnim", "Tamid", "Middot", "Niddah"];
const json = (o, s = 200, cache) => Response.json(o, { status: s, headers: { "cache-control": cache || "no-store" } });
const out = (o) => o && (o.response ?? (o.choices && o.choices[0] && o.choices[0].message && o.choices[0].message.content));
const strip = (s) => String(s || "").replace(/<[^>]+>/g, "").replace(/&[a-z]+;/g, " ").replace(/\s+/g, " ").trim();
const flat = (t) => (Array.isArray(t) ? t.map(flat).join("\n") : strip(t));
// the Name as in printed material for the home
const holy = (t) => String(t).replace(/יהוה|יקוק|ה'(?=[\s,.:;!?]|$)/g, "ה׳").replace(/(^|[^א-ת])([והלבמשכ]{0,3})אלו?הי/g, "$1$2אלוקי");
const cut = (t, len) => { t = holy(strip(t)).replace(/\*\*/g, ""); if (t.length <= len) return t; const a = t.slice(0, len), p = Math.max(a.lastIndexOf(". "), a.lastIndexOf("? "), a.lastIndexOf("! ")); return p > len * 0.5 ? a.slice(0, p + 1) : a.slice(0, a.lastIndexOf(" ")) + "..."; };
// Hebrew text often carries " inside words (ר"י, חז"ל) or around a quote, which breaks the JSON: a " that is not
// next to a JSON brace, bracket, comma or colon is taken as part of the text.
const fixQuotes = (j) => j.replace(/"/g, (q, i) => { const before = j.slice(0, i).replace(/\s+$/, "").slice(-1), after = j.slice(i + 1).replace(/^\s+/, "").charAt(0); return "{[,:".includes(before) || ":,}]".includes(after) ? q : "״"; });
function loose(t) {
  if (t && typeof t === "object") return t;
  const s = String(t || ""), a = s.search(/[[{]/), b = Math.max(s.lastIndexOf("}"), s.lastIndexOf("]")); if (a < 0 || b < a) return null;
  const j = s.slice(a, b + 1);
  try { return JSON.parse(j); } catch {}
  try { return JSON.parse(fixQuotes(j)); } catch { return null; }
}


const SYS = "אתה מלמד גמרא מנוסה, שמסביר את הדף היומי בעברית ישראלית פשוטה ומדויקת. " +
  "נשענים רק על הטקסט שניתן: ביאור הרב שטיינזלץ, שבו התרגום של הארמית בסוגריים מרובעים. " +
  "לא ממציאים מקורות, חכמים, מעשים או מסקנות. את שמות החכמים כותבים בדיוק כמו בטקסט. " +
  "בלי ארמית לא מתורגמת, בלי סימני Markdown. את השם כותבים ה׳. בתוך הטקסט לא משתמשים במירכאות \" אלא ב־״ (למשל ר״י). מחזירים JSON תקין בלבד.";
// 1. each amud, passage by passage: who speaks, what kind of move, what he says in simple words (one line a passage)
const ASK_LINES = "לפניך קטעים ממוספרים מהביאור לעמוד. לכל קטע כתוב שורה אחת (ולקטע ארוך שיש בו גם שאלה וגם תשובה, שתי שורות עם אותו מספר): מי מדבר, איזה מהלך זה, ומה נאמר בעברית פשוטה, במשפט או שניים מלאים, עד 45 מילים. " +
  "השורה צריכה להגיד את התוכן עצמו: מה שואלים ועל מה, מה הקושיה בדיוק, מה התשובה. לא רק \"הגמרא שואלת שאלה\". " +
  "מי מדבר: \"המשנה\" אם זו משנה, \"הברייתא\" אם זו ברייתא (תנו רבנן, תניא), \"הגמרא\" אם הגמרא שואלת או מקשה או מסיקה, או שם החכם כפי שהוא כתוב בקטע (למשל רב יוסף, אביי, רבא). " +
  "סוג המהלך, אחד מאלה: מקור, שאלה, קושיה, תירוץ, ראיה, דעה, הסבר, מסקנה. " +
  "בנוסף: חלק את הקטעים לנושאים (1 או 2 נושאים בלבד; נושא חדש רק כשהעניין באמת מתחלף), ולכל נושא תן כותרת קצרה ו״שורה תחתונה״: משפט שלם שאומר מה יצא ממנו (לא מספר). " +
  'החזר JSON במבנה הזה בדיוק: {"lines":[{"n":1,"who":"...","kind":"...","text":"..."}],"topics":[{"from":1,"title":"...","bottom":"..."}]}';
// 2. from those lines: the daf in brief, and a quiz
const ASK = {
  brief: 'לפניך הדף כולו בשורות קצרות. כתוב דברים מדויקים מתוך הדף, לא הכללות (לא "הדף עוסק בנושאים שונים", לא "חשיבות הלימוד"). הנקודות הן מה שנאמר בדף ומה הוכרע. הרעיון לקחת הוא משהו שעולה מהדף עצמו. החזר JSON במבנה הזה בדיוק: {"topic":"על מה הדף, במשפט אחד","intro":"2 משפטים: מה צריך לדעת לפני שמתחילים","points":["3 עד 5 נקודות מרכזיות לפי הסדר, משפט אחד כל אחת"],"takeaway":"רעיון אחד לקחת מהדף, משפט אחד","level":"קל או בינוני או קשה"}',
  quiz: 'לפניך הדף כולו בשורות קצרות. כתוב 5 שאלות אמריקאיות לחזרה על הדברים החשובים, לפי הסדר. לכל שאלה 3 תשובות; רק אחת נכונה לפי השורות, והאחרות סבירות אבל לא נכונות. ' +
    'החזר JSON במבנה הזה בדיוק: {"q":[{"q":"השאלה","o":["תשובה","תשובה","תשובה"],"a":0,"why":"משפט אחד: למה זאת התשובה"}]}. המספר a הוא מקום התשובה הנכונה (0, 1 או 2), לא תמיד 0.',
};
const KINDS = ["מקור", "שאלה", "קושיה", "תירוץ", "ראיה", "דעה", "הסבר", "מסקנה"];

async function segments(amud) {
  const r = await fetch("https://www.sefaria.org/api/v3/texts/" + encodeURIComponent("Steinsaltz on " + amud) + "?version=hebrew&return_format=text_only", { cf: { cacheTtl: 86400, cacheEverything: true } });
  if (!r.ok) return [];
  const j = await r.json().catch(() => null), t = j && j.versions && j.versions[0] ? j.versions[0].text : [];
  return (Array.isArray(t) ? t : [t]).map(flat).map((x) => x.replace(/^[א-ת]\s+/, "").replace(/\s+/g, " ").trim());
}
// at most a few AI calls at once: more and Workers AI starts refusing, and a whole page fails
let SLOTS = 3; const QUEUE = [];
async function slot(fn) {
  if (SLOTS > 0) SLOTS--; else await new Promise((r) => QUEUE.push(r));
  try { return await fn(); } finally { const next = QUEUE.shift(); if (next) next(); else SLOTS++; }
}
// Gemma 4 "thinks" before answering unless told not to: minutes of hidden reasoning, and an answer cut off by
// max_tokens. Off, and no call may hang the page: after 90 seconds the next model is tried.
const noThink = (m, o) => (/gemma-4|qwen3/.test(m) ? { ...o, chat_template_kwargs: { enable_thinking: false } } : o);
const inTime = (p, ms) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error("timeout " + ms / 1000 + "s")), ms); })]).finally(() => clearTimeout(t)); };
const CALLS = []; // the last AI calls: model, seconds, ok (for the diag view)
async function ask(env, user, tokens, temp, check) {
  const why = [];
  for (const m of [AI_MODEL, AI_FALLBACK, AI_MODEL]) {
    let raw = "", t = 0;
    try { raw = out(await slot(() => { t = Date.now(); return inTime(env.AI.run(m, noThink(m, { messages: [{ role: "system", content: SYS }, { role: "user", content: user }], max_tokens: tokens, temperature: temp })), 90000); })); }
    catch (e) { why.push(String(e && e.message || e).slice(0, 100)); CALLS.push({ m: m.split("/").pop(), s: Math.round((Date.now() - t) / 1000), ok: false }); if (CALLS.length > 30) CALLS.shift(); continue; }
    CALLS.push({ m: m.split("/").pop(), s: Math.round((Date.now() - t) / 1000), ok: true, len: String(raw || "").length }); if (CALLS.length > 30) CALLS.shift();
    const r = check(loose(raw)); if (r) return { data: r };
    why.push("shape: " + String(raw || "").slice(0, 60) + " … " + String(raw || "").slice(-200) + " len " + String(raw || "").length);
  }
  DIAG.push({ at: new Date().toISOString(), why }); if (DIAG.length > 12) DIAG.shift();
  return { error: "busy", why };
}
const DIAG = [];
// one amud as a conversation, in parts of a few passages each (written at the same time: shorter and better);
// a speaker the AI names must appear in that passage, otherwise it is the Gemara speaking
// passages whose part the AI could not write: the explanation itself, shortened (correct, only not simplified)
const plainLines = (S, idx) => idx.map((i) => ({ n: i + 1, who: "הביאור", kind: "הסבר", text: cut(S[i], 360) }));
async function writeChat(env, amud, store, tick) {
  const seg = await segments(amud);
  if (seg.join("").replace(/\s/g, "").length < 150) return { error: seg.length ? "no text" : "busy" };
  const S = seg.map((x) => x.slice(0, 1600)), parts = [];
  let cur = [];
  S.forEach((x, i) => { if (!x) return; const len = cur.reduce((a, k) => a + S[k].length, 0); if (cur.length && (cur.length >= 6 || len + x.length > 5500)) { parts.push(cur); cur = []; } cur.push(i); });
  if (cur.length) parts.push(cur);
  tick(parts.length, 0);
  const writePart = (idx) => ask(env, "העמוד: " + amud + "\n" + idx.map((i) => "[" + (i + 1) + "] " + S[i]).join("\n") + "\n\n" + ASK_LINES, 3200, 0.2, (o) => {
    if (!o || !Array.isArray(o.lines)) return null;
    const lines = o.lines.map((l, k) => {
      const n = Math.max(idx[0] + 1, Math.min(idx[idx.length - 1] + 1, Number(l && l.n) || idx[0] + 1 + k)), src = S[n - 1] || "";
      let who = cut(l && l.who, 30) || "הגמרא";
      if (/^(מר|אמר מר|הגמרא שואלת|הגמרא מקשה|גמרא)$/.test(who)) who = "הגמרא";
      if (!/^(המשנה|הברייתא|הגמרא|הפסוק|משנה|ברייתא)$/.test(who)) { const bare = who.replace(/^(רב|רבי|רבן|מר)\s+/, "").replace(/^ר'\s*/, ""); if (!src.includes(bare)) who = "הגמרא"; }
      return { n, who, kind: KINDS.find((x) => String(l && l.kind || "").includes(x)) || "הסבר", text: cut(l && l.text, 360) };
    }).filter((l) => l.text && l.text.split(/\s+/).length >= 4);
    if (lines.length < Math.min(2, idx.length)) return null;
    const tops = (Array.isArray(o.topics) ? o.topics : []).map((t) => ({ from: Math.max(idx[0] + 1, Number(t && t.from) || idx[0] + 1), title: cut(t && t.title, 80), end: cut(t && (t.bottom || t.end), 260) })).filter((t) => t.title && !/^\d+$/.test(t.title)).map((t) => (t.end.split(/\s+/).length < 3 || /^[\d\s.,-]+$/.test(t.end) ? { ...t, end: "" } : t));
    return { lines, tops };
  });
  let plain = false;
  const got = await Promise.all(parts.map(async (idx) => {
    const k = "pp:" + amud + ":" + idx[0], have = await store.get(k);
    if (have) { tick(0, 1); return have; }
    let r = await writePart(idx); if (r.error) r = await writePart(idx);
    tick(0, 1);
    if (r.error) { plain = true; return { lines: plainLines(S, idx), tops: [] }; }
    await store.put(k, r.data); return r.data;
  }));
  if (got.every((g) => g.lines.every((l) => l.who === "הביאור"))) return { error: "busy" };
  const lines = got.flatMap((g) => g.lines).sort((a, b) => a.n - b.n);
  // topics: the AI's, merged across the parts (a topic that only continues the one before is folded into it)
  const tops = got.flatMap((g) => g.tops).sort((a, b) => a.from - b.from).filter((t, k, a) => !k || t.title !== a[k - 1].title);
  if (!tops.length || tops[0].from > lines[0].n) tops.unshift({ from: lines[0].n, title: tops.length ? "פתיחה" : "הדף", end: "" });
  const sugyot = tops.map((t, k) => ({ title: t.title, end: t.end, lines: lines.filter((l) => l.n >= t.from && (k + 1 >= tops.length || l.n < tops[k + 1].from)) })).filter((x) => x.lines.length);
  return sugyot.length ? { data: plain ? { sugyot, partial: Date.now() } : { sugyot } } : { error: "busy" };
}
const linesText = (chats) => chats.map((c, i) => (chats.length > 1 ? (i ? "עמוד ב:\n" : "עמוד א:\n") : "") + c.sugyot.map((s) => "# " + s.title + "\n" + s.lines.map((l) => l.who + " (" + l.kind + "): " + l.text).join("\n") + (s.end ? "\nבשורה התחתונה: " + s.end : "")).join("\n")).join("\n\n");
function shapeBrief(o) {
  if (!o || typeof o !== "object") return null;
  const r = { topic: cut(o.topic, 140), intro: cut(o.intro, 420), points: (Array.isArray(o.points) ? o.points : typeof o.points === "string" ? o.points.split(/\n+/) : []).map((x) => cut(x, 220)).filter(Boolean).slice(0, 5), takeaway: /חשיבות|הדף מלמד על|ללמוד ולהבין|בצורה (מעמיקה|ביקורתית)/.test(String(o.takeaway || "")) ? "" : cut(o.takeaway, 220), level: (String(o.level || "").match(/קל|בינוני|קשה/) || [""])[0] };
  return r.topic && r.points.length >= 2 ? r : null;
}
// without the AI: the topics' titles and bottom lines
const plainBrief = (chats) => { const ss = chats.flatMap((c) => c.sugyot); return { topic: ss.map((s) => s.title).slice(0, 2).join(" · "), intro: "", points: ss.map((s) => s.end || s.title).slice(0, 5), takeaway: "", level: "" }; };
function shapeQuiz(o) {
  const list = Array.isArray(o) ? o : Array.isArray(o && o.q) ? o.q : Array.isArray(o && o.questions) ? o.questions : [];
  const q = list.map((x) => {
    const opts = (Array.isArray(x && (x.o || x.options)) ? x.o || x.options : []).map((y) => cut(y, 140));
    let a = x && (x.a != null ? x.a : x.answer);
    if (typeof a === "string" && !/^\d+$/.test(a.trim())) a = opts.findIndex((y) => y === cut(a, 140));
    a = Number(a); if (a === opts.length && opts.length) a -= 1; // counted from 1
    if (opts.length > 3 && a >= 0 && a < opts.length) { const right = opts[a], rest = opts.filter((_, k) => k !== a).slice(0, 2); rest.splice(a % 3, 0, right); return { q: cut(x.q || x.question, 220), o: rest, a: a % 3, why: cut(x.why, 260) }; }
    return { q: cut(x && (x.q || x.question), 220), o: opts, a, why: cut(x && x.why, 260) };
  }).filter((x) => x.q && x.o.length === 3 && x.o.every(Boolean) && new Set(x.o).size === 3 && x.a >= 0 && x.a <= 2).slice(0, 6);
  return q.length >= 3 ? { q } : null;
}
// without the AI: who said it, and the bottom line of each topic (correct by construction)
function plainQuiz(chats) {
  const ss = chats.flatMap((c) => c.sugyot), lines = ss.flatMap((s) => s.lines), q = [];
  const POOL = ["רבי יוחנן", "ריש לקיש", "רב", "שמואל", "אביי", "רבא", "רב פפא", "רב אשי", "רבינא"];
  const named = lines.filter((l) => !/^(המשנה|הברייתא|הגמרא|הפסוק)$/.test(l.who)), names = [...new Set(named.map((l) => l.who))];
  const shuffle = (a, seed) => { const r = a.slice(1); r.splice(seed % 3, 0, a[0]); return r; }; // the right answer first in a, moved to place seed % 3
  named.filter((l, k, a) => a.findIndex((x) => x.who === l.who) === k).concat(named).filter((l, k, a) => a.indexOf(l) === k).slice(0, 3).forEach((l, k) => {
    const others = [...names, ...POOL].filter((x, i, a) => x !== l.who && a.indexOf(x) === i).slice(0, 2);
    const o = shuffle([l.who, ...others], k + 1); q.push({ q: "מי אמר: " + cut(l.text.replace(new RegExp("^" + l.who + "\\s+(אומר|מסביר|מתרץ|עונה|מביא)\\s*"), ""), 160) + "?", o, a: o.indexOf(l.who), why: "כך אמר " + l.who + " בדף." });
  });
  const ends = ss.filter((s) => s.end);
  if (ends.length >= 3) ends.slice(0, 2).forEach((s, k) => { const o = shuffle([s.end, ...ends.filter((x) => x !== s).slice(0, 2).map((x) => x.end)], k * 2).map((x) => cut(x, 140)); q.push({ q: "מה השורה התחתונה של \"" + s.title + "\"?", o, a: o.indexOf(cut(s.end, 140)), why: cut(s.end, 260) }); });
  const ok = q.filter((x) => new Set(x.o).size === 3 && x.a >= 0);
  return ok.length >= 2 ? { q: ok } : null;
}
// The episode is built from the daf's own lines (nothing is added that is not in them): Yoav tells, Noam asks
// what a listener would ask at each move. A short opening and closing come from the brief.
const NOAM = { "מקור": (w) => "מה כתוב " + (/ברייתא/.test(w) ? "בברייתא" : /משנה/.test(w) ? "במשנה" : "במקור") + "?", "שאלה": () => "ומה הגמרא שואלת?", "קושיה": () => "רגע, אז מה הקושיה?", "תירוץ": () => "ואיך עונים על זה?", "ראיה": () => "יש לזה ראיה?", "דעה": (w) => (/^הגמרא/.test(w) ? "ומה הגמרא אומרת?" : "ומה אומר " + w + "?"), "מסקנה": () => "אז מה יוצא בסוף?" };
function buildPod(he, brief, chats) {
  const L = [], y = (t) => L.push({ s: "יואב", t }), n = (t) => L.push({ s: "נועם", t });
  y("שלום, ברוכים הבאים לדף היומי. איתי נועם, והיום אנחנו ב" + he + ".");
  n("שלום יואב. על מה הדף של היום?");
  y(brief.topic.replace(/[.!?]?$/, ".") + (brief.intro ? " " + brief.intro : ""));
  chats.forEach((c, ci) => {
    if (chats.length > 1) y(ci ? "עוברים לעמוד ב׳." : "נתחיל בעמוד א׳.");
    c.sugyot.forEach((s) => {
      n("מה הנושא עכשיו?"); y(s.title + ".");
      let last = "";
      s.lines.forEach((l) => { const q = NOAM[l.kind]; if (q && l.kind !== last) n(q(l.who)); last = l.kind; y((l.who === "הגמרא" || /^(המשנה|הברייתא)$/.test(l.who) || l.kind === "דעה" ? "" : l.who + " אומר: ") + l.text); });
      if (s.end) { n("אז בשורה התחתונה?"); y(s.end); }
    });
  });
  n("לפני שנסיים, תסכם לי?");
  y("שלוש נקודות: " + brief.points.slice(0, 3).map((p, i) => ["ראשית", "שנית", "ושלישית"][i] + ", " + p.replace(/\.$/, "")).join(". ") + ".");
  if (brief.takeaway) { n("ומה לוקחים מזה הביתה?"); y(brief.takeaway); }
  n("תודה יואב. נתראה מחר בדף הבא!"); y("להתראות, ולימוד מהנה.");
  return { title: he, lines: L.map((x) => ({ s: x.s, t: holy(x.t) })) };
}
const HE_TR = { Berakhot: "ברכות", Shabbat: "שבת", Eruvin: "עירובין", Pesachim: "פסחים", Shekalim: "שקלים", Yoma: "יומא", Sukkah: "סוכה", Beitzah: "ביצה", Rosh_Hashanah: "ראש השנה", Taanit: "תענית", Megillah: "מגילה", Moed_Katan: "מועד קטן", Chagigah: "חגיגה", Yevamot: "יבמות", Ketubot: "כתובות", Nedarim: "נדרים", Nazir: "נזיר", Sotah: "סוטה", Gittin: "גיטין", Kiddushin: "קידושין", Bava_Kamma: "בבא קמא", Bava_Metzia: "בבא מציעא", Bava_Batra: "בבא בתרא", Sanhedrin: "סנהדרין", Makkot: "מכות", Shevuot: "שבועות", Avodah_Zarah: "עבודה זרה", Horayot: "הוריות", Zevachim: "זבחים", Menachot: "מנחות", Chullin: "חולין", Bekhorot: "בכורות", Arakhin: "ערכין", Temurah: "תמורה", Keritot: "כריתות", Meilah: "מעילה", Kinnim: "קינים", Tamid: "תמיד", Middot: "מידות", Niddah: "נדה" };
const G1 = ["", "א", "ב", "ג", "ד", "ה", "ו", "ז", "ח", "ט"], G10 = ["", "י", "כ", "ל", "מ", "נ", "ס", "ע", "פ", "צ"], G100 = ["", "ק", "ר"];
const gem = (n) => { const r = n % 100, s = G100[Math.floor(n / 100)] + (r === 15 ? "טו" : r === 16 ? "טז" : G10[Math.floor(r / 10)] + G1[r % 10]); return s.length > 1 ? s.slice(0, -1) + "״" + s.slice(-1) : s + "׳"; };
const heName = (ref) => { const [t, d] = ref.split("."); return "מסכת " + (HE_TR[t] || t) + " דף " + gem(+d); };

export class LimudAI {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; this.busy = new Map(); this.prog = new Map(); }
  key(ref, part, amud) { return VER + ":" + part + ":" + ref + (part === "chat" ? amud : ""); }
  // a part already written comes from storage; one written with stand-ins (the AI failed on some passages)
  // is served as is and written again in the background after a while
  async get(ref, part, amud) {
    const k = this.key(ref, part, amud), have = await this.ctx.storage.get(k);
    if (have && !(have.partial && Date.now() - have.partial > 10 * 6e4)) return { data: have };
    if (!this.busy.has(k)) this.busy.set(k, (async () => { try { const r = await this.write(ref, part, amud, k); if (r.data && !(have && r.data.partial && !have.partial)) await this.ctx.storage.put(k, r.data); return r; } finally { this.busy.delete(k); this.prog.delete(k); } })());
    return have ? { data: have } : this.busy.get(k);
  }
  // the two amudim as conversations (an amud without text, like the last daf's second side, is left out)
  async chats(ref) {
    const [a, b] = await Promise.all([this.get(ref, "chat", "a"), this.get(ref, "chat", "b")]);
    if (a.error && a.error !== "no text") return { error: a.error }; if (b.error && b.error !== "no text") return { error: b.error };
    const c = [a.data, b.data].filter(Boolean); return c.length ? { data: c } : { error: "no text" };
  }
  async write(ref, part, amud, k) {
    if (part === "chat") {
      const pr = { done: 0, total: 0 }; this.prog.set(k, pr);
      const store = { get: (x) => this.ctx.storage.get(VER + ":" + x), put: (x, v) => this.ctx.storage.put(VER + ":" + x, v) };
      return writeChat(this.env, ref + amud, store, (t, d) => { pr.total += t; pr.done += d; });
    }
    const ch = await this.chats(ref); if (ch.error) return ch;
    const txt = linesText(ch.data).slice(0, 12000), mark = (d) => (ch.data.some((c) => c.partial) ? { ...d, partial: Date.now() } : d);
    if (part === "brief") { const r = await ask(this.env, txt + "\n\n" + ASK.brief, 1800, 0.3, shapeBrief); return { data: mark(r.data || plainBrief(ch.data)) }; }
    if (part === "quiz") { const r = await ask(this.env, txt + "\n\n" + ASK.quiz, 2800, 0.3, shapeQuiz); const d = r.data || plainQuiz(ch.data); return d ? { data: mark(d) } : r; }
    if (part === "pod") { const br = await this.get(ref, "brief"); return { data: mark(buildPod(heName(ref), br.data || plainBrief(ch.data), ch.data)) }; }
    return { error: "bad" };
  }
  // how far along: the parts of each amud written so far, and one more step for the summary or the questions
  async progress(ref, part, amud) {
    const one = async (am) => { const k = this.key(ref, "chat", am); if (await this.ctx.storage.get(k)) return [3, 3]; const p = this.prog.get(k); return p && p.total ? [p.done, p.total] : [0, 3]; };
    if (part === "chat") return one(amud);
    const [a, b] = await Promise.all([one("a"), one("b")]);
    return [a[0] + b[0], a[1] + b[1] + 1];
  }
  async fetch(req) {
    const b = await req.json().catch(() => ({}));
    if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(nextNight());
    // only what is ready (yesterday's question): never starts the AI
    if (b.diag) return json({ calls: CALLS, diag: DIAG, busy: [...this.busy.keys()], prog: Object.fromEntries(this.prog), alarm: await this.ctx.storage.getAlarm(), tries: await this.ctx.storage.get("tries") }, 200);
    if (b.cached) { const have = await this.ctx.storage.get(this.key(b.ref, b.part, b.amud)); return have ? json(have, 200) : json({ error: "not yet" }, 404); }
    const job = this.get(b.ref, b.part, b.amud);
    // the page asks again every few seconds and shows how far along it is (a long wait on a phone often breaks off)
    const r = b.poll ? await Promise.race([job, new Promise((ok) => setTimeout(() => ok(null), 10000))]) : await job;
    if (!r) { const [done, total] = await this.progress(b.ref, b.part, b.amud); return json({ pending: true, done, total }, 202); }
    return r.data ? json(r.data, 200) : json({ error: r.error || "busy" }, r.error === "no text" ? 404 : 503);
  }
  // every night at 01:30: today's daf and tomorrow's, all their parts, so the first one who opens it does not wait.
  // If the AI failed on something, again in a quarter of an hour (up to 4 times).
  async alarm() {
    let ok = true; const keep = [];
    try {
      for (const days of [0, 1]) {
        const ref = await dafOn(days); if (!ref) { ok = false; continue; }
        keep.push(ref + "a", ref + "b");
        for (const [part, amud] of [["chat", "a"], ["chat", "b"], ["brief"], ["quiz"], ["pod"]]) {
          const r = await this.get(ref, part, amud);
          if ((r.error && r.error !== "no text") || (r.data && r.data.partial)) ok = false;
        }
      }
      // the parts kept while writing, and anything from an older version of the writing, are no longer needed
      const old = [...(await this.ctx.storage.list({ limit: 2000 })).keys()].filter((x) => x !== "tries" && (!x.startsWith(VER + ":") || (x.startsWith(VER + ":pp:") && !keep.some((r) => x.startsWith(VER + ":pp:" + r + ":")))));
      for (let i = 0; i < old.length; i += 128) await this.ctx.storage.delete(old.slice(i, i + 128));
    } catch { ok = false; }
    const tries = ok ? 0 : ((await this.ctx.storage.get("tries")) || 0) + 1;
    await this.ctx.storage.put("tries", tries);
    await this.ctx.storage.setAlarm(!ok && tries <= 4 ? Date.now() + 15 * 6e4 : nextNight());
  }
}
// the daf of a day in Israel (0 today, 1 tomorrow)
async function dafOn(days) {
  const il = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date(Date.now() + days * 864e5)).split("-");
  const r = await fetch("https://www.sefaria.org/api/calendars?timezone=Asia/Jerusalem&diaspora=0&year=" + il[0] + "&month=" + +il[1] + "&day=" + +il[2]);
  const j = r.ok ? await r.json().catch(() => null) : null, it = j && (j.calendar_items || []).find((x) => x.title && x.title.en === "Daf Yomi");
  return it ? dafRef(it.url || it.ref) : null;
}
// 01:30 in Israel, the coming night
function nextNight() {
  const now = Date.now(); let t = Date.parse(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date(now)) + "T23:30:00Z");
  while (t < now + 60000) t += 864e5;
  return t;
}
// "Bekhorot.55", "Bekhorot 55", "Bava_Kamma.12" → "Bava_Kamma.12" (a tractate and a daf only)
export function dafRef(s) {
  const m = String(s || "").trim().replace(/ (\d+)$/, ".$1").replace(/ /g, "_").match(/^([A-Za-z_]+)\.(\d{1,3})$/);
  return m && TRACTATES.includes(m[1]) && +m[2] >= 2 && +m[2] <= 180 ? m[1] + "." + +m[2] : null;
}
export async function dafApi(request, env) {
  if (!env.LIMUDAI || !env.AI) return json({ error: "unavailable" }, 503);
  const b = await request.json().catch(() => ({})), ref = dafRef(b.ref), part = ["brief", "chat", "pod", "quiz"].includes(b.part) ? b.part : "", amud = b.amud === "b" ? "b" : "a";
  if (b.diag) return env.LIMUDAI.get(env.LIMUDAI.idFromName("daf")).fetch("https://l/", { method: "POST", body: '{"diag":true}' });
  if (!ref || !part) return json({ error: "bad" }, 400);
  return env.LIMUDAI.get(env.LIMUDAI.idFromName("daf")).fetch("https://l/", { method: "POST", body: JSON.stringify({ ref, part, amud, poll: !!b.poll, cached: !!b.cached }) });
}
