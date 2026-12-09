// /start: one clear offer for people who arrive from a Facebook or WhatsApp group. One screen, one button.
// ?for=parents|shabbat|savings picks the offer; ?from=<tag> is passed on to the app so each group can be told apart.
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export const OFFERS = {
  parents: { e: "🌙", h: "הילדים מתארגנים לבד, בלי צעקות", p: "שגרת בוקר וערב שלב אחרי שלב: תמונה גדולה, טיימר וכוכבים. הילד נוסע במסע והתחנות הן המשימות.", cta: "לפתוח את שגרה", href: "https://kids.hania360.com/#shigra", pts: ["חינם, בלי הרשמה", "נפתח ישר בטלפון", "לכל ילד הכוכבים שלו"] },
  shabbat: { e: "🕯️", h: "ערב שבת בלי לרוץ", p: "זמני הדלקת נרות לעיר שלכם, רשימת הכנות שמתאפסת כל שבוע, והלימוד היומי במקום אחד.", cta: "לפתוח את השבת", href: "https://yahadut.hania360.com/#dat", pts: ["חינם, בלי הרשמה", "שקט בשבת ובחג", "זמנים לפי העיר שלכם"] },
  trip: { e: "✈️", h: "מ״בא לנו חופשה״ ועד ״היה מושלם״", p: "מתכננים חופשה יום אחרי יום: טיסות, מלון, מסלול ורשימת אריזה, והכול במקום אחד. ממלאים יעד ורואים תוכנית מוכנה.", cta: "לתכנן חופשה", href: "https://go.hania360.com/", pts: ["חינם, בלי הרשמה", "דוגמה מוכנה לרומא, אתונה ואילת", "קישורי הזמנה מסומנים"] },
  savings: { e: "💳", h: "איזו הטבה הכי משתלמת בחנות?", p: "בוחרים חנות ורואים איזה כרטיס, שובר או מועדון חוסכים הכי הרבה. בלי לחפש בעשרה אתרים.", cta: "לפתוח את החיסכון", href: "https://save.hania360.com/", pts: ["חינם, בלי הרשמה", "ללא מסירת פרטי כרטיס", "קישורי שותפים מסומנים"] }
};
export function groupsPage(url) {
  const k = url.searchParams.get("for") || "parents", o = OFFERS[k] || OFFERS.parents;
  const from = (url.searchParams.get("from") || "").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 24);
  const go = new URL(o.href); if (from) go.searchParams.set("from", "grp-" + from);
  const more = Object.keys(OFFERS).filter((x) => x !== (OFFERS[k] ? k : "parents")).map((x) => `<a href="/start?for=${x}${from ? "&amp;from=" + esc(from) : ""}">${OFFERS[x].e} ${esc(OFFERS[x].h)}</a>`).join("");
  return `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#FFFBF4"><meta name="robots" content="noindex, follow">
<title>${esc(o.h)} · Hania360</title><meta name="description" content="${esc(o.p)}"><link rel="canonical" href="https://hania360.com/start">
<meta property="og:title" content="${esc(o.h)}"><meta property="og:description" content="${esc(o.p)}"><meta property="og:image" content="https://hania360.com/og/home.jpg"><meta property="og:locale" content="he_IL">
<link rel="icon" href="/icons/favicon-48.png"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Secular+One&family=Rubik:wght@400;600;800&display=swap">
<style>*{box-sizing:border-box}body{margin:0;background:#FFFBF4;color:#17133A;font:400 18px/1.6 Rubik,system-ui,sans-serif}
main{min-height:100svh;max-width:560px;margin:auto;padding:28px 20px 36px;display:grid;align-content:center;gap:18px}
.b{font:400 20px "Secular One",Rubik;color:#7B3FE4;text-decoration:none}
.e{font-size:72px;line-height:1}h1{font:400 clamp(36px,9vw,52px)/1.1 "Secular One",Rubik,sans-serif;margin:0}
p{margin:0;color:#3D3866}.go{display:block;text-align:center;text-decoration:none;color:#fff;background:linear-gradient(90deg,#FF7A59,#FF9F3B);border-radius:20px;padding:18px;font-weight:800;font-size:22px;box-shadow:0 8px 0 #D9622F}
.go:active{transform:translateY(4px);box-shadow:0 4px 0 #D9622F}.go:focus-visible{outline:3px solid #7B3FE4;outline-offset:3px}
ul{list-style:none;margin:0;padding:0;display:grid;gap:6px}li::before{content:"✓";color:#16A34A;font-weight:900;margin-inline-end:8px}
nav{display:grid;gap:8px;border-top:1px solid rgba(23,19,58,.1);padding-top:14px;font-size:16px}nav a{color:#3D3866}small{color:#6B6690;font-size:14px}</style></head>
<body><main><a class="b" href="/">Hania360</a><div class="e" aria-hidden="true">${o.e}</div><h1>${esc(o.h)}</h1><p>${esc(o.p)}</p>
<a class="go" href="${esc(go.toString())}">${esc(o.cta)} ←</a><ul>${o.pts.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
<nav aria-label="עוד הצעות">${more}</nav><small>Hania360: אפליקציות חינם בעברית למשפחה. <a href="/">לכל האפליקציות</a></small></main></body></html>`;
}
