// HaniaHome's page for grandparents and the babysitter (home.hania360.com/c/<id>#<key>).
// The parents choose what goes in it (the children's allergies and medicines, phones, the routine); the phone
// encrypts it (AES-GCM) with a key that lives only in the link, after the #, which browsers never send to a server.
// This server keeps the encrypted text only, and cannot read it. One Durable Object per page; the parents' phone
// holds a write token to update or delete it.

const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const ID = /^[A-Za-z0-9]{12}$/, TOK = /^[A-Za-z0-9]{24}$/, CT = /^[A-Za-z0-9_-]{20,90000}$/;
const rnd = (n) => { const a = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789", b = crypto.getRandomValues(new Uint8Array(n)); return Array.from(b, (x) => a[x % a.length]).join(""); };
const sha = async (s) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))), (x) => x.toString(16).padStart(2, "0")).join("");

export class HomeCard {
  constructor(ctx) { this.ctx = ctx; }
  async fetch(req) {
    const p = new URL(req.url).pathname, b = req.method === "POST" ? await req.json().catch(() => ({})) : {};
    const cur = await this.ctx.storage.get("c");
    if (p === "/get") return cur ? json({ ct: cur.ct, at: cur.at }) : json({ error: "gone" }, 404);
    if (p === "/new") { if (cur) return json({ error: "taken" }, 409); await this.ctx.storage.put("c", { ct: b.ct, wh: await sha(b.w), at: Date.now() }); return json({ ok: true }); }
    if (!cur) return json({ error: "gone" }, 404);
    if ((await sha(String(b.w || ""))) !== cur.wh) return json({ error: "auth" }, 403);
    if (p === "/put") { await this.ctx.storage.put("c", { ct: b.ct, wh: cur.wh, at: Date.now() }); return json({ ok: true, at: Date.now() }); }
    if (p === "/del") { await this.ctx.storage.deleteAll(); return json({ ok: true }); }
    return json({ error: "op" }, 400);
  }
}

/** /api/card/{new,put,del,get} on home.hania360.com */
export async function homeCardApi(request, env) {
  if (!env.HOMECARD) return json({ error: "off" }, 503);
  const url = new URL(request.url), op = url.pathname.split("/").pop();
  const stub = (id) => env.HOMECARD.get(env.HOMECARD.idFromName("card:" + id));
  if (op === "get" && request.method === "GET") { const id = url.searchParams.get("id") || ""; if (!ID.test(id)) return json({ error: "id" }, 400); return stub(id).fetch("https://c/get"); }
  if (request.method !== "POST") return json({ error: "method" }, 405);
  const b = await request.json().catch(() => null);
  if (!b) return json({ error: "body" }, 400);
  if (op === "new") {
    if (!CT.test(b.ct || "")) return json({ error: "ct" }, 400);
    const id = rnd(12), w = rnd(24);
    const r = await stub(id).fetch("https://c/new", { method: "POST", body: JSON.stringify({ ct: b.ct, w }) });
    return r.ok ? json({ id, w }) : r;
  }
  if (!ID.test(b.id || "") || !TOK.test(b.w || "")) return json({ error: "id" }, 400);
  if (op === "put") { if (!CT.test(b.ct || "")) return json({ error: "ct" }, 400); return stub(b.id).fetch("https://c/put", { method: "POST", body: JSON.stringify({ ct: b.ct, w: b.w }) }); }
  if (op === "del") return stub(b.id).fetch("https://c/del", { method: "POST", body: JSON.stringify({ w: b.w }) });
  return json({ error: "op" }, 404);
}

// The page the grandparents open. Plain, big, works offline after the first visit (HaniaHome's service worker keeps it).
export function homeCardPage() {
  return new Response(PAGE, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer", "x-robots-tag": "noindex" } });
}
const PAGE = String.raw`<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>המידע של המשפחה</title><meta name="robots" content="noindex"><meta name="theme-color" content="#4F36D6"><link rel="icon" href="/icons/icon-192.png">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Secular+One&family=Rubik:wght@400;500;600;700&display=swap">
<style>
:root{--bg:#F4F2FA;--card:#fff;--ink:#1E1A33;--muted:#5E5878;--line:#E1DCEE;--brand:#4F36D6;--late:#C2311F;--late-soft:#FCE6E2;--ok:#0E8A69;color-scheme:light}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:18px/1.5 "Rubik",system-ui,sans-serif;padding:16px max(14px,env(safe-area-inset-right,0px)) 40px}
main{max-width:640px;margin:0 auto;display:grid;gap:14px}h1{font:32px/1.15 "Secular One","Rubik",sans-serif;margin:4px 0 0}h2{font-size:21px;margin:0}
.card{background:var(--card);border-radius:20px;padding:16px;box-shadow:0 1px 0 var(--line),0 8px 22px -16px rgba(30,26,51,.35);display:grid;gap:10px}
.kid h2{font-size:24px}.alert{background:var(--late-soft);color:var(--late);border-radius:14px;padding:10px 12px;font-weight:700}
.row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.lbl{color:var(--muted);font-size:15px;font-weight:600}
.call{display:flex;gap:10px;align-items:center;justify-content:space-between;padding:10px 12px;border-radius:14px;background:var(--bg)}
.call a{text-decoration:none;font-weight:700;border-radius:12px;padding:9px 14px;background:var(--brand);color:#fff;white-space:nowrap}.call a.wa{background:#1E8E4F}
.num{direction:ltr;unicode-bidi:isolate;white-space:nowrap}.call{flex-wrap:wrap}.fine{font-size:14px;color:var(--muted)}pre{white-space:pre-wrap;font:inherit;margin:0}
.big{font-size:20px;font-weight:700}.sos{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.sos a{display:grid;justify-items:center;padding:10px;border-radius:14px;background:var(--bg);text-decoration:none;color:var(--ink);font-weight:700}.sos a b{font-size:24px;color:var(--late)}
</style></head><body><main id="m"><p class="fine">טוענים...</p></main>
<script>(function(){"use strict";
var m=document.getElementById("m");
function el(t,a,k){var e=document.createElement(t);Object.keys(a||{}).forEach(function(n){if(n==="text")e.textContent=a[n];else if(a[n]!=null)e.setAttribute(n,a[n])});[].concat(k==null?[]:k).forEach(function(x){if(x!=null&&x!==false)e.append(typeof x==="string"?x:x)});return e}
function b64(s){s=s.replace(/-/g,"+").replace(/_/g,"/");while(s.length%4)s+="=";return Uint8Array.from(atob(s),function(c){return c.charCodeAt(0)})}
function fail(t){m.replaceChildren(el("div",{class:"card"},[el("h2",{text:"😕 "+t}),el("p",{class:"fine",text:"מבקשים מההורים קישור חדש."})]))}
var id=(location.pathname.match(/^\/c\/([A-Za-z0-9]{12})\/?$/)||[])[1],key=location.hash.slice(1);
if(!id||!/^[A-Za-z0-9_-]{43}$/.test(key)){fail("הקישור לא שלם");return}
var tel=function(p){return String(p||"").replace(/[^\d+]/g,"")};
var waNum=function(p){var d=tel(p);return d.charAt(0)==="0"?"972"+d.slice(1):d.replace(/^\+/,"")};
function call(name,phone,who){return el("div",{class:"call"},[el("span",null,[el("b",{text:name}),who?el("span",{class:"fine",text:" · "+who}):null,el("br"),el("span",{class:"num",text:phone})]),el("span",{class:"row"},[el("a",{href:"tel:"+tel(phone),text:"📞 להתקשר"}),el("a",{class:"wa",href:"https://wa.me/"+waNum(phone),target:"_blank",rel:"noopener",text:"וואטסאפ"})])])}
fetch("/api/card/get?id="+id,{cache:"no-store"}).then(function(r){if(r.status===404)throw new Error("gone");if(!r.ok)throw new Error("net");return r.json()}).then(function(j){
  var raw=b64(j.ct),iv=raw.slice(0,12),ct=raw.slice(12);
  return crypto.subtle.importKey("raw",b64(key),"AES-GCM",false,["decrypt"]).then(function(k){return crypto.subtle.decrypt({name:"AES-GCM",iv:iv},k,ct)}).then(function(buf){return {d:JSON.parse(new TextDecoder().decode(buf)),at:j.at}})
}).then(function(x){var d=x.d,out=[];
  document.title="המידע של "+(d.family||"המשפחה");
  out.push(el("div",null,[el("h1",{text:"👵 "+(d.family||"המידע של המשפחה")}),el("p",{class:"fine",text:"עודכן ב־"+new Date(x.at).toLocaleDateString("he-IL")+" · נשמר בטלפון ונפתח גם בלי אינטרנט"})]));
  (d.kids||[]).forEach(function(k){out.push(el("section",{class:"card kid"},[el("h2",{text:(k.ic||"🧒")+" "+k.name+(k.age?" · "+k.age:"")}),
    k.allergy?el("div",{class:"alert",text:"⚠️ אלרגיה: "+k.allergy}):null,k.meds?el("div",null,[el("div",{class:"lbl",text:"💊 תרופות"}),el("pre",{class:"big",text:k.meds})]):null,
    k.cond?el("div",null,[el("div",{class:"lbl",text:"🩺 רפואי"}),el("pre",{text:k.cond})]):null,k.notes?el("div",null,[el("div",{class:"lbl",text:"📝 חשוב לדעת"}),el("pre",{text:k.notes})]):null,
    k.blood?el("div",{class:"fine"},["סוג דם: ",el("bdi",{dir:"ltr",text:k.blood})]):null]))});
  if(d.routine)out.push(el("section",{class:"card"},[el("h2",{text:"🕰️ סדר היום"}),el("pre",{text:d.routine})]));
  if((d.phones||[]).length)out.push(el("section",{class:"card"},[el("h2",{text:"📞 ההורים"})].concat(d.phones.map(function(p){return call(p.name,p.phone)}))));
  if((d.contacts||[]).length)out.push(el("section",{class:"card"},[el("h2",{text:"☎️ עוד טלפונים"})].concat(d.contacts.map(function(p){return call(p.name,p.phone)}))));
  if(d.address||d.house)out.push(el("section",{class:"card"},[el("h2",{text:"🏠 הבית"}),d.address?el("p",{class:"big",style:"margin:0",text:d.address}):null,d.house?el("pre",{text:d.house}):null]));
  if(d.meet||d.shelter)out.push(el("section",{class:"card"},[el("h2",{text:"🆘 בחירום"}),d.shelter?el("p",{style:"margin:0",text:"🛡️ "+d.shelter}):null,d.meet?el("p",{style:"margin:0",text:"📍 נקודת מפגש: "+d.meet}):null]));
  out.push(el("section",{class:"card"},[el("h2",{text:"🚨 מספרי חירום"}),el("div",{class:"sos"},[["101","מד״א"],["100","משטרה"],["102","כבאות"],["104","פיקוד העורף"]].map(function(n){return el("a",{href:"tel:"+n[0]},[el("b",{text:n[0]}),el("span",{text:n[1]})])}))]));
  out.push(el("p",{class:"fine",style:"text-align:center",text:"נוצר ב־HaniaHome. המידע מוצפן, ורק מי שיש לו את הקישור יכול לקרוא אותו."}));
  m.replaceChildren.apply(m,out);
}).catch(function(e){fail(e&&e.message==="gone"?"הקישור בוטל":e&&e.message==="net"?"אין חיבור כרגע":"לא הצלחנו לפתוח את המידע")});
})();</script></body></html>`;
