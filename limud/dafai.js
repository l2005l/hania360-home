// HaniaLimud: the daf yomi explained in other ways, written once by Workers AI and kept for everyone.
//   brief – what the daf is about: the background, the main points, one idea to take
//   chat  – each amud as a conversation: who says what (the Mishnah, the Gemara, Rav, Shmuel...), question, answer, proof
//   pod   – a two-voice "podcast" script: Yoav explains, Noam asks (read aloud on the phone)
//   quiz  – five multiple-choice questions, with why the answer is right
// The AI reads only the Steinsaltz Hebrew explanation of the daf (from Sefaria). Everything is labelled on the page as
// AI help that may have mistakes. One Durable Object keeps what was written (a daf is learned again only in 7.5 years,
// so it is kept), writes each part once even when many ask at the same moment, and every night prepares tomorrow's daf.
// POST /api/limud/daf {ref: "Bekhorot.55", part: "brief"|"chat"|"pod"|"quiz", amud: "a"|"b" (chat only)}

const AI_MODEL = "@cf/google/gemma-4-26b-a4b-it";
const AI_FALLBACK = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const VER = "1";
const TRACTATES = ["Berakhot", "Shabbat", "Eruvin", "Pesachim", "Shekalim", "Yoma", "Sukkah", "Beitzah", "Rosh_Hashanah", "Taanit", "Megillah", "Moed_Katan", "Chagigah", "Yevamot", "Ketubot", "Nedarim", "Nazir", "Sotah", "Gittin", "Kiddushin", "Bava_Kamma", "Bava_Metzia", "Bava_Batra", "Sanhedrin", "Makkot", "Shevuot", "Avodah_Zarah", "Horayot", "Zevachim", "Menachot", "Chullin", "Bekhorot", "Arakhin", "Temurah", "Keritot", "Meilah", "Kinnim", "Tamid", "Middot", "Niddah"];
const json = (o, s = 200, cache) => Response.json(o, { status: s, headers: { "cache-control": cache || "no-store" } });
const out = (o) => o && (o.response ?? (o.choices && o.choices[0] && o.choices[0].message && o.choices[0].message.content));
const strip = (s) => String(s || "").replace(/<[^>]+>/g, "").replace(/&[a-z]+;/g, " ").replace(/\s+/g, " ").trim();
const flat = (t) => (Array.isArray(t) ? t.map(flat).join("\n") : strip(t));
// the Name as in printed material for the home
const holy = (t) => String(t).replace(/יהוה|יקוק|ה'(?=[\s,.:;!?]|$)/g, "ה׳").replace(/(^|[^א-ת])([והלבמשכ]{0,3})אלו?הי/g, "$1$2אלוקי");
const cut = (t, len) => { t = holy(strip(t)).replace(/\*\*/g, ""); if (t.length <= len) return t; const a = t.slice(0, len), p = Math.max(a.lastIndexOf(". "), a.lastIndexOf("? "), a.lastIndexOf("! ")); return p > len * 0.5 ? a.slice(0, p + 1) : a.slice(0, a.lastIndexOf(" ")) + "..."; };
function loose(t) { if (t && typeof t === "object") return t; const s = String(t || ""), a = s.search(/[[{]/), b = Math.max(s.lastIndexOf("}"), s.lastIndexOf("]")); if (a < 0 || b < a) return null; try { return JSON.parse(s.slice(a, b + 1)); } catch { return null; } }

async function sefaria(ref, version) {
  const r = await fetch("https://www.sefaria.org/api/v3/texts/" + encodeURIComponent(ref) + "?version=" + encodeURIComponent(version) + "&return_format=text_only", { cf: { cacheTtl: 86400, cacheEverything: true } });
  if (!r.ok) return "";
  const j = await r.json().catch(() => null);
  return j && j.versions && j.versions[0] ? flat(j.versions[0].text) : "";
}
const steinsaltz = async (amud) => (await sefaria("Steinsaltz on " + amud, "hebrew")).replace(/\s+/g, " ");

const SYS = "אתה מלמד גמרא מנוסה וחם, שמסביר את הדף היומי לאנשים עסוקים בעברית ישראלית פשוטה ומדויקת. " +
  "נשענים רק על הטקסט שניתן: ביאור הרב שטיינזלץ על הדף, שבו התרגום של הארמית בסוגריים מרובעים. " +
  "לא ממציאים מקורות, אמוראים, מעשים או מסקנות שלא כתובים בטקסט. את שמות החכמים כותבים בדיוק כמו בטקסט. " +
  "בלי ארמית לא מתורגמת, בלי מונחים בלי הסבר, בלי סימני Markdown. את השם כותבים ה׳. מחזירים JSON תקין בלבד, בלי שום טקסט לפניו או אחריו.";
const ASK = {
  brief: "החזר JSON במבנה הזה בדיוק:\n" +
    '{"topic":"על מה הדף, במשפט אחד קצר","intro":"2 עד 3 משפטים: מה צריך לדעת לפני שמתחילים (הרקע, המושגים)","points":["3 עד 5 נקודות: הדברים המרכזיים בדף, לפי הסדר, כל אחת משפט אחד"],"takeaway":"רעיון אחד שאפשר לקחת מהדף, משפט אחד","level":"קל או בינוני או קשה"}',
  chat: "כתוב את העמוד הזה כשיחה בין הדוברים, כדי שיהיה קל לעקוב מי אומר מה ולמה. החזר JSON במבנה הזה בדיוק:\n" +
    '{"sugyot":[{"title":"כותרת קצרה לנושא","lines":[{"who":"מי אומר: המשנה / הברייתא / הגמרא / שם החכם כמו בטקסט","kind":"אחד מאלה: מקור, שאלה, קושיה, תירוץ, ראיה, דעה, הסבר, מסקנה","text":"מה הוא אומר, במשפט אחד או שניים פשוטים, עד 35 מילים"}],"end":"שורה תחתונה: מה יצא מהנושא הזה"}]}\n' +
    "עד 3 נושאים, ובכל נושא 4 עד 12 שורות לפי סדר הגמרא. כשהגמרא שואלת או מקשה, הדובר הוא \"הגמרא\". כשמובאת משנה או ברייתא, הדובר הוא \"המשנה\" או \"הברייתא\".",
  pod: "כתוב פרק של פודקאסט קצר (6 עד 8 דקות האזנה) על הדף הזה, כשיחה בין שני מגישים: יואב, שמסביר את הדף, ונועם, שלא מכיר את הדף ושואל שאלות טובות של אדם סקרן. " +
    "מתחילים בברכת שלום קצרה ובמה שילמדו היום, עוברים על הדף לפי הסדר עם דוגמאות מהחיים כשמתאים, ומסיימים בסיכום של שלוש נקודות ובפרידה קצרה. " +
    "משפטים קצרים שנוח לשמוע, בלי רשימות ובלי סוגריים. החזר JSON במבנה הזה בדיוק:\n" +
    '{"title":"שם קצר לפרק","lines":[{"s":"יואב או נועם","t":"מה הוא אומר, עד 45 מילים"}]}\n24 עד 40 שורות.',
  quiz: "כתוב 5 שאלות אמריקאיות לחזרה על הדף, על הדברים החשובים בו ולפי הסדר. לכל שאלה 3 תשובות, רק אחת נכונה לפי הטקסט, והאחרות סבירות אבל לא נכונות. החזר JSON במבנה הזה בדיוק:\n" +
    '{"q":[{"q":"השאלה","o":["תשובה","תשובה","תשובה"],"a":0,"why":"משפט אחד: למה זאת התשובה, לפי הדף"}]}\n' +
    "המספר a הוא מקום התשובה הנכונה ברשימה (0, 1 או 2). לא תמיד 0.",
};
const LIMIT = { brief: [16000, 800], chat: [13000, 2600], pod: [16000, 3400], quiz: [16000, 1400] };
const KINDS = ["מקור", "שאלה", "קושיה", "תירוץ", "ראיה", "דעה", "הסבר", "מסקנה"];

// keep only what the page can show, in the lengths it expects; null if the answer is not usable
function shape(part, o) {
  if (!o || typeof o !== "object") return null;
  if (part === "brief") {
    const r = { topic: cut(o.topic, 140), intro: cut(o.intro, 420), points: (Array.isArray(o.points) ? o.points : []).map((x) => cut(x, 220)).filter(Boolean).slice(0, 5), takeaway: cut(o.takeaway, 220), level: /קל|בינוני|קשה/.test(o.level) ? String(o.level).match(/קל|בינוני|קשה/)[0] : "" };
    return r.topic && r.points.length >= 2 ? r : null;
  }
  if (part === "chat") {
    const sug = (Array.isArray(o.sugyot) ? o.sugyot : []).slice(0, 4).map((s) => ({ title: cut(s && s.title, 80),
      lines: (Array.isArray(s && s.lines) ? s.lines : []).map((l) => ({ who: cut(l && l.who, 30) || "הגמרא", kind: KINDS.find((k) => String(l && l.kind || "").includes(k)) || "הסבר", text: cut(l && l.text, 320) })).filter((l) => l.text).slice(0, 14),
      end: cut(s && s.end, 240) })).filter((s) => s.lines.length >= 2);
    return sug.length ? { sugyot: sug } : null;
  }
  if (part === "pod") {
    const lines = (Array.isArray(o.lines) ? o.lines : []).map((l) => ({ s: /נועם/.test(l && l.s) ? "נועם" : "יואב", t: cut(l && l.t, 400) })).filter((l) => l.t).slice(0, 48);
    return lines.length >= 10 ? { title: cut(o.title, 80), lines } : null;
  }
  if (part === "quiz") {
    const q = (Array.isArray(o.q) ? o.q : []).map((x) => ({ q: cut(x && x.q, 220), o: (Array.isArray(x && x.o) ? x.o : []).map((y) => cut(y, 140)).slice(0, 3), a: Number(x && x.a), why: cut(x && x.why, 260) }))
      .filter((x) => x.q && x.o.length === 3 && x.o.every(Boolean) && x.a >= 0 && x.a <= 2).slice(0, 6);
    return q.length >= 3 ? { q } : null;
  }
  return null;
}

async function write(env, ref, part, amud) {
  const amudim = part === "chat" ? [ref + amud] : [ref + "a", ref + "b"];
  const text = (await Promise.all(amudim.map(steinsaltz))).map((t, i) => (amudim.length > 1 ? (i ? "עמוד ב:\n" : "עמוד א:\n") : "") + t).join("\n\n");
  if (text.replace(/\s/g, "").length < 200) return { error: "no text" };
  const [max, tokens] = LIMIT[part], why = [];
  for (const [m, n] of [[AI_MODEL, max], [AI_MODEL, Math.round(max * 0.65)], [AI_FALLBACK, Math.round(max * 0.65)]]) {
    const messages = [{ role: "system", content: SYS }, { role: "user", content: "הטקסט (" + amudim.join(", ") + "):\n" + text.slice(0, n) + "\n\n" + ASK[part] }];
    let raw = "";
    try { raw = out(await env.AI.run(m, { messages, max_tokens: tokens, temperature: part === "pod" ? 0.6 : 0.3 })); } catch (e) { why.push(String(e && e.message || e).slice(0, 100)); continue; }
    const r = shape(part, loose(raw));
    if (r) return { data: r };
    why.push("shape: " + String(raw || "").slice(0, 80));
  }
  return { error: "busy", why };
}

export class LimudAI {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; this.busy = new Map(); }
  async get(ref, part, amud) {
    const k = VER + ":" + part + ":" + ref + (part === "chat" ? amud : "");
    const have = await this.ctx.storage.get(k); if (have) return { data: have };
    if (!this.busy.has(k)) this.busy.set(k, (async () => { try { const r = await write(this.env, ref, part, amud); if (r.data) await this.ctx.storage.put(k, r.data); return r; } finally { this.busy.delete(k); } })());
    return this.busy.get(k);
  }
  async fetch(req) {
    const b = await req.json().catch(() => ({}));
    if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(nextNight());
    const r = await this.get(b.ref, b.part, b.amud);
    return r.data ? json(r.data, 200, "public, max-age=86400") : json({ error: r.error || "busy" }, r.error === "no text" ? 404 : 503);
  }
  // every night: tomorrow's daf, all its parts, so the first one who opens it does not wait
  async alarm() {
    try {
      const d = new Date(Date.now() + 864e5), il = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(d).split("-");
      const r = await fetch("https://www.sefaria.org/api/calendars?timezone=Asia/Jerusalem&diaspora=0&year=" + il[0] + "&month=" + +il[1] + "&day=" + +il[2]);
      const j = r.ok ? await r.json() : null, it = j && (j.calendar_items || []).find((x) => x.title && x.title.en === "Daf Yomi");
      const ref = it && dafRef(it.url || it.ref);
      if (ref) for (const [part, amud] of [["brief"], ["chat", "a"], ["chat", "b"], ["quiz"], ["pod"]]) await this.get(ref, part, amud);
    } catch {}
    await this.ctx.storage.setAlarm(nextNight());
  }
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
  if (!ref || !part) return json({ error: "bad" }, 400);
  return env.LIMUDAI.get(env.LIMUDAI.idFromName("daf")).fetch("https://l/", { method: "POST", body: JSON.stringify({ ref, part, amud }) });
}
