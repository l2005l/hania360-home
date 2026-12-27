// "More tools that go with this one": a small strip at the very end of a few apps' pages, linking to the apps
// people tend to use next. Only the apps listed in RELATED get it; every other page is returned untouched.
const APPS = {
  check: ["🚗", "HaniaCheck", "לבדוק רכב, חברה או קבלן", "https://check.hania360.com/"],
  park: ["🅿️", "HaniaPark", "איפה החניתי", "https://park.hania360.com/"],
  tisa: ["🛫", "HaniaTisa", "מעקב חי אחרי טיסות", "https://tisa.hania360.com/"],
  go: ["🧳", "HaniaGo", "טיול משפחתי", "https://go.hania360.com/"],
  bills: ["💡", "HaniaBills", "כל החשבונות והמנויים", "https://bills.hania360.com/"],
  save: ["🏷️", "HaniaSave", "איזו הטבה משתלמת", "https://save.hania360.com/"],
  cart: ["🛒", "HaniaCart", "רשימת קניות משותפת", "https://cart.hania360.com/"],
  kufsa: ["🥪", "קופסת אוכל", "מה בקופסה לבית הספר", "https://kufsa.hania360.com/"],
  dat: ["🕯️", "HaniaDat", "שבת, תפילה וסידור", "https://dat.hania360.com/"],
  limud: ["📖", "HaniaLimud", "דף יומי והלכה יומית", "https://limud.hania360.com/"],
  fit: ["🏋️", "HaniaFit", "אימון ותזונה", "https://fit.hania360.com/"],
  hazmana: ["💌", "HaniaHazmana", "הזמנה לאירוע ואישורי הגעה", "https://hazmana.hania360.com/"],
};
export const RELATED = {
  check: ["bills", "save", "park"],
  park: ["check", "tisa", "go"],
  tisa: ["park", "go"],
  bills: ["save", "check", "cart"],
  cart: ["bills", "save", "kufsa"],
  fit: ["cart", "kufsa"],
  dat: ["limud"],
  limud: ["dat"],
};
const CSS = ".h360rel{max-width:640px;margin:28px auto calc(96px + env(safe-area-inset-bottom,0px));padding:0 16px;direction:rtl;font-family:system-ui,-apple-system,'Segoe UI','Heebo','Arial Hebrew',sans-serif;color:inherit;box-sizing:border-box}.h360rel b{display:block;font-size:14px;font-weight:700;opacity:.7;margin:0 2px 8px}.h360rel div{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}.h360rel a{display:grid;grid-template-columns:auto 1fr;gap:1px 10px;align-items:center;padding:10px 12px;border-radius:14px;border:1px solid rgba(127,127,127,.28);background:rgba(127,127,127,.08);color:inherit;text-decoration:none}.h360rel a:focus-visible{outline:3px solid currentColor;outline-offset:2px}.h360rel i{font-style:normal;font-size:24px;grid-row:span 2}.h360rel a span{font-weight:800;font-size:15px}.h360rel a small{opacity:.72;font-size:12.5px;line-height:1.3}@media print{.h360rel{display:none}}";
export function withRelated(page, home) {
  const app = (/^https:\/\/([a-z]+)\.hania360\.com\//.exec(home || "") || [])[1], list = RELATED[app];
  if (!list || typeof page !== "string" || page.indexOf("h360rel") >= 0) return page;
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const links = list.map((k) => APPS[k]).filter(Boolean).map((a) => '<a href="' + a[3] + '?ref=rel"><i aria-hidden="true">' + a[0] + "</i><span>" + esc(a[1]) + "</span><small>" + esc(a[2]) + "</small></a>").join("");
  const html = "<style>" + CSS + '</style><nav class="h360rel" aria-label="כלים נוספים"><b>עוד כלים שהולכים עם זה</b><div>' + links + "</div></nav>";
  const i = page.lastIndexOf("</body>");
  return i < 0 ? page + html : page.slice(0, i) + html + page.slice(i);
}
