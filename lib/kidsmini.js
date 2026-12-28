// Three small apps that live inside HaniaKids, on its own address (kids.hania360.com/<name>/):
//   /mesima/  – "משימת היום": five minutes a day: a riddle, a movement, a did-you-know and a good deed (same for the whole family)
//   /pitzi/   – "פינת הקטנטנים" (3–6): bubbles, who says moo, colors, how many, shapes, letters; big pictures and a voice
//   /moach/   – "מוח חד": memory cards, Simon, what disappeared, and spot the odd one
//   /yetzira/ – "יצירה": free drawing, coloring pages, a xylophone with songs to follow, and a gallery
// Stars go to the child's wallet through the home screen (postMessage), once a day for each activity.
// Everything stays on the phone (localStorage). No backquotes and no dollar-brace inside the client code below.

const BASE_CSS = String.raw`
:root{--bg:#FBF7FF;--card:#fff;--ink:#1E1B33;--muted:#6B6888;--line:rgba(30,27,51,.1);--c:#623EF9;--pink:#FF8FB1;--yel:#FFB020;--grn:#21B573;--blu:#3BA3FF;--org:#FF7A59;--font:"Rubik",system-ui,-apple-system,"Segoe UI",sans-serif;color-scheme:light}
*{box-sizing:border-box}[hidden]{display:none!important}
html,body{margin:0;background:var(--bg);color:var(--ink);font-family:var(--font)}
body{direction:rtl;padding:12px max(14px,env(safe-area-inset-right,0px)) calc(24px + env(safe-area-inset-bottom,0px));-webkit-tap-highlight-color:transparent}
main{max-width:720px;margin:0 auto;display:grid;gap:14px}
h1{font-size:clamp(26px,7vw,36px);font-weight:900;margin:0;line-height:1.15}h2{font-size:22px;margin:0}
p{margin:0}.fine{font-size:14px;color:var(--muted)}
.btn{appearance:none;border:0;border-radius:18px;padding:14px 20px;font:inherit;font-weight:800;font-size:18px;cursor:pointer;background:var(--c);color:#fff;display:inline-flex;gap:8px;align-items:center;justify-content:center}
.btn.ghost{background:transparent;color:var(--ink);box-shadow:inset 0 0 0 2px var(--line)}.btn.sm{padding:9px 14px;font-size:15px;border-radius:14px}
.btn:disabled{opacity:.4;cursor:default}
button:focus-visible{outline:3px solid var(--yel);outline-offset:2px}
.row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.c{justify-content:center}
.bar{display:flex;align-items:center;gap:10px}.bar .sp{margin-inline-start:auto}
.tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.tile{appearance:none;border:0;border-radius:24px;padding:16px 10px;font:inherit;color:#fff;cursor:pointer;display:grid;justify-items:center;gap:4px;min-height:132px;align-content:center;position:relative;background:linear-gradient(150deg,var(--t),color-mix(in srgb,var(--t) 70%,#000));box-shadow:0 10px 22px -14px var(--t)}
.tile .e{font-size:48px;line-height:1.1}.tile b{font-size:19px}.tile small{font-size:13.5px;opacity:.92}
.tile.done::after{content:"✓";position:absolute;top:10px;inset-inline-start:12px;width:28px;height:28px;border-radius:99px;background:#fff;color:var(--grn);display:grid;place-items:center;font-weight:900}
.card{background:var(--card);border-radius:24px;padding:16px;box-shadow:0 1px 0 var(--line),0 10px 24px -18px rgba(20,16,60,.3);display:grid;gap:12px}
.dots{display:flex;gap:6px;justify-content:center}.dots i{width:11px;height:11px;border-radius:99px;background:var(--line)}.dots i.on{background:var(--c)}
.shake{animation:shake .3s}@keyframes shake{25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}
.yay{position:fixed;inset:0;z-index:50;background:rgba(251,247,255,.96);display:grid;place-content:center;justify-items:center;gap:14px;text-align:center;padding:20px}
.yay .big{font-size:clamp(32px,9vw,48px);font-weight:900}
.burst{position:relative;width:1px;height:1px}.burst span{position:absolute;font-size:34px;animation:pop 1.4s ease-out both}
@keyframes pop{0%{transform:translate(-50%,-50%) scale(.3);opacity:0}30%{opacity:1}100%{transform:translate(calc(-50% + var(--x)),calc(-50% + var(--y))) scale(1);opacity:0}}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
`;

const BASE_JS = String.raw`
var Q=new URLSearchParams(location.search),KID=(Q.get("kid")||"").slice(0,20),AV=(Q.get("av")||"").slice(0,8),IN=Q.get("in")==="hub"&&window.parent!==window;
function $(i){return document.getElementById(i)}
function el(t,a,k){var e=document.createElement(t);if(typeof a==="string"){e.textContent=a;a=null}Object.keys(a||{}).forEach(function(n){if(n.slice(0,2)==="on")e.addEventListener(n.slice(2),a[n]);else if(n==="text")e.textContent=a[n];else if(a[n]!=null)e.setAttribute(n,a[n])});[].concat(k==null?[]:k).forEach(function(x){if(x!=null&&x!==false)e.append(typeof x==="string"||typeof x==="number"?String(x):x)});return e}
var KEY="kidsmini."+APP+"."+(KID||"_");
function load(){try{return JSON.parse(localStorage.getItem(KEY)||"{}")||{}}catch(e){return {}}}
function save(o){try{localStorage.setItem(KEY,JSON.stringify(o))}catch(e){}}
var S=load();
function today(){return new Date().toLocaleDateString("en-CA")}
function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=a[i];a[i]=a[j];a[j]=t}return a}
function pick(a,n){return shuffle(a).slice(0,n)}
// stars: once a day for each activity; inside HaniaKids they go to the child's wallet
function done(id){return S.sd===today()&&!!(S.sg||{})[id]}
function star(id,n,src){if(S.sd!==today()){S.sd=today();S.sg={}}if(S.sg[id])return false;S.sg[id]=1;save(S);if(IN)try{window.parent.postMessage({hania:"stars",n:n,src:src},"*")}catch(e){}return true}
// sound, made here (no recordings)
var AC=null;function ac(){try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();if(AC.state==="suspended")AC.resume()}catch(e){}return AC}
function tone(f,d,type,vol,at){var a=ac();if(!a)return;var t=a.currentTime+(at||0),o=a.createOscillator(),g=a.createGain();o.type=type||"sine";o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol||.25,t+.012);g.gain.exponentialRampToValueAtTime(.0008,t+(d||.4));o.connect(g);g.connect(a.destination);o.start(t);o.stop(t+(d||.4)+.05)}
function good(){tone(784,.2);tone(1046.5,.35,"sine",.25,.12)}function bad(){tone(240,.28,"triangle",.18)}
// a Hebrew voice, if the device has one
var HV=null;function hv(){try{var he=speechSynthesis.getVoices().filter(function(v){return /^(he|iw)/i.test(v.lang)});HV=he.filter(function(v){return /Carmit|Google/i.test(v.name)})[0]||he[0]||null}catch(e){HV=null}}
if("speechSynthesis" in window){hv();try{speechSynthesis.addEventListener("voiceschanged",hv)}catch(e){}}
var sg=0;function hush(){sg++;try{speechSynthesis.cancel()}catch(e){}}
function say(t,cb){if(!HV){if(cb)cb(false);return false}var g=++sg;try{speechSynthesis.cancel()}catch(e){}setTimeout(function(){if(g!==sg)return;try{var u=new SpeechSynthesisUtterance(t);u.lang="he-IL";u.voice=HV;u.rate=.9;u.pitch=1.08;u.onend=function(){if(g===sg&&cb)cb(true)};u.onerror=function(){if(g===sg&&cb)cb(false)};speechSynthesis.speak(u)}catch(e){if(cb)cb(false)}},70);return true}
function nameBit(){return KID?" "+KID:""}
function yay(text,first,n,again,back){hush();good();setTimeout(function(){tone(1318.5,.4)},260);say("כל הכבוד"+nameBit()+"!");
  var parts=["⭐","✨","🎉","⭐","💜","✨","⭐","🌈","✨","⭐"],box=el("div",{class:"yay",role:"dialog","aria-label":"כל הכבוד"},[el("div",{class:"burst","aria-hidden":"true"},parts.map(function(x,i){var a=i/parts.length*2*Math.PI;return el("span",{style:"--x:"+Math.round(Math.cos(a)*150)+"px;--y:"+Math.round(Math.sin(a)*110)+"px;animation-delay:"+i*40+"ms",text:x})})),
    el("div",{class:"big",text:"🎉 כל הכבוד"+(KID?", "+KID:"")+"!"}),el("p",{style:"font-size:19px;font-weight:700",text:text||""}),
    el("p",{style:"font-size:19px;font-weight:800;color:var(--c)",text:first?"⭐ +"+n+(n===1?" כוכב":" כוכבים"):"על זה כבר קיבלת כוכבים היום"}),
    el("div",{class:"row c"},[again?el("button",{class:"btn",type:"button",text:"🔄 עוד פעם",onclick:function(){box.remove();again()}}):null,el("button",{class:"btn ghost",type:"button",text:"לתפריט",onclick:function(){box.remove();(back||menu)()}})])]);
  document.body.append(box);var b=box.querySelector(".btn");if(b)b.focus()}
var M=$("app");
function screen(title,kids,onBack){hush();M.replaceChildren.apply(M,[el("div",{class:"bar"},[el("h2",{text:title}),el("span",{class:"sp"}),el("button",{class:"btn ghost sm",type:"button",text:"→ לתפריט",onclick:function(){if(onBack)onBack();menu()}})])].concat(kids));scrollTo(0,0)}
`;

function shell(app, title, css, js) {
  return `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${title} · HaniaKids</title><meta name="robots" content="noindex"><meta name="theme-color" content="#623EF9">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Rubik:wght@400;500;700;800;900&display=swap">
<style>${BASE_CSS}${css}</style></head><body><main id="app"></main>
<script>(function(){"use strict";var APP=${JSON.stringify(app)};${BASE_JS}${js}})();</script></body></html>`;
}

// ---------------------------------------------------------------------------------------------------------------
// משימת היום: the same four steps for everyone in the family today (so brothers and sisters can do it together)
const MESIMA_CSS = String.raw`
.hero{border-radius:28px;padding:20px;color:#fff;background:radial-gradient(120% 140% at 100% 0%,#FF8FB1 0%,transparent 55%),linear-gradient(150deg,#623EF9,#3B1FC2);display:grid;gap:8px}
.hero .streak{font-weight:800;font-size:17px;opacity:.95}
.steps{display:grid;gap:10px}
.st{display:flex;gap:12px;align-items:center;padding:14px;border-radius:20px;background:var(--card);box-shadow:0 1px 0 var(--line);font-weight:700;font-size:17px}
.st .e{font-size:30px}.st.ok{opacity:.6}.st.ok::after{content:"✓";margin-inline-start:auto;color:var(--grn);font-weight:900;font-size:22px}.st.now{outline:3px solid var(--c)}
.q{font-size:clamp(22px,5.8vw,30px);font-weight:800;line-height:1.35;text-align:center}
.opts{display:grid;gap:10px}.opts button{appearance:none;font:inherit;font-size:21px;font-weight:700;padding:16px;border-radius:18px;border:2px solid var(--line);background:var(--card);color:var(--ink);cursor:pointer}
.opts button.ok{border-color:var(--grn);background:#E7F8EF}.opts button.no{border-color:#FF6B6B;background:#FFECEC}
.why{font-size:18px;text-align:center;color:var(--muted)}
.big-e{font-size:96px;text-align:center;line-height:1.1}
.ring{--p:0;width:190px;height:190px;border-radius:50%;margin:0 auto;display:grid;place-items:center;background:conic-gradient(var(--c) calc(var(--p) * 1%),var(--line) 0);position:relative}
.ring::before{content:"";position:absolute;inset:14px;border-radius:50%;background:var(--bg)}
.ring b{position:relative;font-size:56px;font-weight:900;font-variant-numeric:tabular-nums}
`;
const MESIMA_JS = String.raw`
var RID=[["מה עולה ואף פעם לא יורד?",["הגיל","בלון","מעלית"],0,"בכל יום הולדת הגיל עולה, והוא אף פעם לא יורד."],
 ["מה נהיה רטוב יותר ככל שהוא מייבש?",["מגבת","שמש","מייבש שיער"],0,"המגבת מייבשת אותנו, והיא עצמה נרטבת."],
 ["יש לו שיניים, אבל הוא לא נושך. מה זה?",["מסרק","כריש","תפוח"],0,"למסרק יש שיניים, והוא רק מסדר את השיער."],
 ["למי יש צוואר, אבל אין לו ראש?",["לבקבוק","לג׳ירפה","לברווז"],0,"לבקבוק יש צוואר, ואין לו ראש."],
 ["מה נשבר ברגע שאומרים את השם שלו?",["השקט","כוס","ביצה"],0,"ברגע שאומרים \"שקט\", כבר לא שקט!"],
 ["באיזה חודש יש 28 ימים?",["בכל החודשים","רק בפברואר","באף חודש"],0,"בכל חודש יש לפחות 28 ימים!"],
 ["מה מלא חורים, ובכל זאת מחזיק מים?",["ספוג","דלי","סיר"],0,"הספוג מלא חורים קטנים, והם שומרים בתוכם את המים."],
 ["מה אפשר לתפוס, אבל אי אפשר לזרוק?",["צינון","כדור","פרפר"],0,"תופסים צינון, ואי אפשר לזרוק אותו."],
 ["ככל שלוקחים ממנו יותר, הוא נהיה גדול יותר. מה זה?",["בור","עוגה","ערימה"],0,"כשחופרים ולוקחים אדמה, הבור גדל."],
 ["מה עובר דרך החלון בלי לשבור אותו?",["האור","הכדור","החתול"],0,"האור עובר דרך הזכוכית."],
 ["מה שלך, אבל אחרים משתמשים בו יותר ממך?",["השם שלך","הכדור שלך","המיטה שלך"],0,"כולם קוראים לך בשם שלך!"],
 ["למי יש ארבע רגליים, אבל הוא לא הולך?",["לשולחן","לחתול","לכלב"],0,"לשולחן יש רגליים, והוא עומד במקום."],
 ["יש חמש ציפורים על עץ. שתיים עפו. כמה נשארו?",["3","5","2"],0,"חמש פחות שתיים: שלוש."],
 ["כמה רגליים יש לשלושה חתולים?",["12","9","6"],0,"לכל חתול ארבע רגליים: ארבע, שמונה, שתים עשרה."],
 ["מה נהיה קטן יותר ככל שמשתמשים בו?",["סבון","ספר","כדור"],0,"בכל רחיצה הסבון נהיה קצת יותר קטן."],
 ["מה רץ כל הזמן, אבל אין לו רגליים?",["הזמן","סוס","כלב"],0,"אומרים: הזמן רץ!"],
 ["למי יש כנפיים, אבל הוא לא ציפור?",["למטוס","לברווז","לתרנגולת"],0,"למטוס יש כנפיים, והוא לא ציפור."],
 ["מה יורד ואף פעם לא עולה?",["גשם","מעלית","כדור"],0,"הגשם יורד מהעננים, ולא עולה בחזרה."],
 ["איזו חיה היא הגבוהה ביותר?",["ג׳ירפה","פיל","סוס"],0,"הג׳ירפה, עם הצוואר הארוך."],
 ["מה בא אחרי יום שלישי?",["יום רביעי","יום שני","שבת"],0,"ראשון, שני, שלישי, רביעי!"]];
var MOV=[["🐸","10 קפיצות צפרדע",30],["🦩","לעמוד על רגל אחת, כמו פלמינגו",20],["🐻","ללכת על הידיים והרגליים, כמו דוב",20],["⭐","10 קפיצות כוכב",30],["🦀","ללכת הצידה, כמו סרטן",20],["🌳","להתמתח גבוה כמו עץ",15],["🐰","5 קפיצות ארנב קדימה, ו־5 אחורה",25],["🫁","3 נשימות עמוקות: שואפים באף, נושפים לאט",20],["🏃","לרוץ במקום",20],["🤸","לגעת באצבעות הרגליים 10 פעמים",25],["🦅","לנפנף בידיים כמו נשר",15],["💃","לרקוד בלי לזוז מהמקום",20],["🙌","10 מחיאות כפיים מעל הראש",15],["🐧","ללכת כמו פינגווין",15]];
var FACT=[["🐙","לתמנון יש שלושה לבבות."],["🦒","בצוואר של הג׳ירפה יש שבע חוליות, בדיוק כמו בצוואר שלך."],["🌍","כדור הארץ מסתובב סביב עצמו פעם ביום, ולכן יש יום ולילה."],["🌙","הירח לא מאיר בעצמו: הוא מחזיר את האור של השמש."],["🐋","הלווייתן הכחול הוא בעל החיים הגדול ביותר שחי אי פעם."],["🦷","לילדים יש 20 שיני חלב."],["🐧","פינגווינים לא עפים, אבל הם שוחים מצוין."],["🦉","ינשוף יכול לסובב את הראש עד שהוא כמעט מסתכל אחורה."],["🐪","בדבשת של הגמל יש שומן, לא מים."],["🌳","העצים עושים את החמצן שאנחנו נושמים."],["🐜","נמלה יכולה להרים משהו כבד הרבה יותר ממנה."],["☀️","השמש היא כוכב, הכוכב הכי קרוב אלינו."],["🦈","לכריש יש כמה שורות של שיניים. כשאחת נופלת, אחרת באה במקומה."],["🍯","דבש יכול להישמר הרבה מאוד שנים בלי להתקלקל."],["🐬","דולפינים קוראים זה לזה בשריקות מיוחדות, כמו בשמות."],["🐘","הפיל הוא בעל החיים הכבד ביותר ביבשה."],["❤️","הלב שלך פועם בערך מאה פעמים בכל דקה."],["🐝","דבורים מספרות זו לזו איפה יש פרחים, בריקוד."]];
var KIND=[["🙏","להגיד תודה למישהו בבית על משהו שעשה בשבילך"],["🍽️","לעזור לערוך את השולחן"],["👟","לסדר את הנעליים בכניסה"],["🤗","לחבק מישהו מהמשפחה"],["🖍️","להכין ציור קטן למישהו שאוהבים"],["🛏️","לסדר את המיטה"],["💬","לשאול את ההורים איך עבר עליהם היום"],["🧸","להחזיר חמישה צעצועים למקום"],["😊","להגיד מילה טובה לאח, לאחות או לחבר"],["☎️","להתקשר עם ההורים לסבא או לסבתא"],["💧","לשתות כוס מים, ולהביא כוס גם למישהו אחר"],["🌟","לתת למישהו מחמאה"]];
var DN=Math.floor(new Date(today()+"T12:00:00Z").getTime()/864e5);
var T={r:RID[DN%RID.length],m:MOV[(DN*7+3)%MOV.length],f:FACT[(DN*5+1)%FACT.length],k:KIND[(DN*3+2)%KIND.length]};
var STEPS=[["r","🧠","חידה"],["m","🏃","תנועה"],["f","💡","הידעת?"],["k","💛","מעשה טוב"]];
if(S.day!==today()){S.day=today();S.at=0}
function streak(){return S.last===today()||S.last===new Date(Date.now()-864e5).toLocaleDateString("en-CA")?S.streak||0:0}
function menu(){hush();var st=streak();
  M.replaceChildren(el("section",{class:"hero"},[el("h1",{text:"🎯 משימת היום"+(KID?" של "+KID:"")}),el("p",{style:"font-size:17px",text:"ארבעה צעדים קטנים, בערך חמש דקות. אותה משימה לכל המשפחה, אפשר לעשות יחד!"}),el("div",{class:"streak",text:st?"🔥 "+st+(st===1?" יום ברצף":" ימים ברצף"):"מתחילים רצף היום!"})]),
    el("div",{class:"steps"},STEPS.map(function(s,i){var x=T[s[0]];return el("div",{class:"st"+(i<S.at?" ok":i===S.at?" now":"")},[el("span",{class:"e",text:s[1]}),el("span",{text:s[2]+(i<S.at&&s[0]==="m"?": "+x[1]:"")})])})),
    S.at>=4?el("div",{class:"card",style:"text-align:center"},[el("h2",{text:"✓ המשימה של היום הושלמה!"}),el("p",{class:"fine",text:"מחר מחכה משימה חדשה."}),el("button",{class:"btn ghost",type:"button",text:"🔄 לעשות שוב בשביל הכיף",onclick:function(){go(0,true)}})])
      :el("button",{class:"btn",type:"button",style:"font-size:21px;padding:18px",text:S.at?"▶ ממשיכים":"▶ מתחילים",onclick:function(){go(S.at)}}));
}
var replay=false;
function go(i,again){if(again)replay=true;if(i>=4){finish();return}var s=STEPS[i];
  var next=function(){if(!replay){S.at=Math.max(S.at,i+1);save(S)}go(i+1)};
  var dots=el("div",{class:"dots"},STEPS.map(function(x,j){return el("i",{class:j<=i?"on":""})}));
  if(s[0]==="r"){var r=T.r,order=shuffle([0,1,2]),why=el("p",{class:"why"}),nx=el("button",{class:"btn",type:"button",hidden:"",text:"הבא ←",onclick:next}),answered=false;
    var bs=order.map(function(k){return el("button",{type:"button",text:r[1][k],onclick:function(){if(answered)return;if(k===r[2]){answered=true;this.classList.add("ok");good();why.textContent="✅ נכון! "+r[3];say("נכון! "+r[3]);nx.hidden=false;nx.focus()}else{this.classList.add("no","shake");bad();say("נסו שוב")}}})});
    screen("🧠 חידה",[dots,el("div",{class:"card"},[el("p",{class:"q",text:r[0]}),el("div",{class:"opts"},bs),why,nx])]);say(r[0]+" "+order.map(function(k){return r[1][k]}).join("? ")+"?");bs[0].focus();return}
  if(s[0]==="m"){var m=T.m,left=m[2],tm=0,ring=el("div",{class:"ring"},el("b",{text:String(left)})),okb=el("button",{class:"btn",type:"button",text:"✓ עשיתי!",onclick:function(){clearInterval(tm);good();next()}}),startb=el("button",{class:"btn",type:"button",style:"background:var(--grn)",text:"▶ מתחילים",onclick:function(){startb.hidden=true;tone(660,.15);tm=setInterval(function(){left--;ring.querySelector("b").textContent=String(Math.max(0,left));ring.style.setProperty("--p",String(Math.round((m[2]-left)/m[2]*100)));if(left<=3&&left>0)tone(880,.1);if(left<=0){clearInterval(tm);good();say("סיימתם! כל הכבוד!")}},1000)}});
    screen("🏃 תנועה",[dots,el("div",{class:"card",style:"text-align:center"},[el("div",{class:"big-e",text:m[0]}),el("p",{class:"q",text:m[1]}),ring,el("div",{class:"row c"},[startb,okb])])],function(){clearInterval(tm)});say(m[1]);return}
  if(s[0]==="f"){var f=T.f;screen("💡 הידעת?",[dots,el("div",{class:"card",style:"text-align:center"},[el("div",{class:"big-e",text:f[0]}),el("p",{class:"q",text:f[1]}),el("button",{class:"btn",type:"button",text:"😮 וואו! הבא ←",onclick:next})])]);say("הידעת? "+f[1]);return}
  var k=T.k;screen("💛 מעשה טוב",[dots,el("div",{class:"card",style:"text-align:center"},[el("div",{class:"big-e",text:k[0]}),el("p",{class:"q",text:k[1]}),el("p",{class:"fine",text:"עושים את זה עכשיו או במשך היום, ולוחצים כשסיימתם."}),el("button",{class:"btn",type:"button",text:"✓ עשיתי!",onclick:next})])]);say("מעשה טוב להיום: "+k[1])}
function finish(){var first=false;if(!replay&&S.last!==today()){S.streak=streak()+1;S.last=today();save(S)}replay=false;first=star("mesima",3,"משימת היום");
  yay("🔥 "+streak()+(streak()===1?" יום ברצף":" ימים ברצף"),first,3,null,menu)}
menu();
`;

// ---------------------------------------------------------------------------------------------------------------
// פינת הקטנטנים (3–6): no reading needed; the voice asks, big pictures answer
const PITZI_CSS = String.raw`
.ask{font-size:clamp(24px,6.6vw,34px);font-weight:900;text-align:center;line-height:1.3}
.say{appearance:none;border:0;background:var(--c);color:#fff;border-radius:99px;width:56px;height:56px;font-size:26px;cursor:pointer;justify-self:center}
.ch{display:grid;grid-template-columns:repeat(var(--n,3),minmax(0,1fr));gap:12px}
.ch button{appearance:none;border:0;border-radius:24px;background:var(--card);box-shadow:0 1px 0 var(--line),0 10px 22px -16px rgba(20,16,60,.35);font:inherit;cursor:pointer;aspect-ratio:1;display:grid;place-items:center;font-size:clamp(54px,17vw,84px);padding:6px;color:var(--ink);font-weight:900}
.ch button.ok{box-shadow:0 0 0 5px var(--grn)}.ch button svg{width:72%;height:72%}
.ch button .dot{width:68%;height:68%;border-radius:50%;background:var(--k);box-shadow:inset 0 -8px 0 rgba(0,0,0,.12)}
.objs{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;font-size:clamp(40px,11vw,60px);min-height:80px}
.num b{font-size:clamp(46px,13vw,64px)}.num{display:grid!important;align-content:center;gap:0}.num small{font-size:14px;color:var(--yel);letter-spacing:1px}
.pond{position:relative;height:min(70vh,560px);border-radius:28px;overflow:hidden;background:linear-gradient(180deg,#BEE7FF,#E9F6FF);touch-action:manipulation}
.bub{position:absolute;bottom:-90px;width:var(--s);height:var(--s);border-radius:50%;border:0;padding:0;cursor:pointer;background:radial-gradient(circle at 30% 30%,#fff 0 12%,color-mix(in srgb,var(--k) 55%,#fff) 25%,color-mix(in srgb,var(--k) 75%,transparent) 70%);box-shadow:inset 0 0 0 2px rgba(255,255,255,.7);animation:rise var(--d) linear forwards}
@keyframes rise{to{transform:translate(var(--w),calc(-1 * min(70vh,560px) - 120px))}}
.boom{position:absolute;font-size:30px;pointer-events:none;animation:boom .5s ease-out forwards}@keyframes boom{to{transform:scale(1.8);opacity:0}}
.cnt{font-size:22px;font-weight:900;text-align:center}
`;
const PITZI_JS = String.raw`
var GAMES=[["bub","🫧","בועות","מפוצצים!","#3BA3FF"],["ani","🐮","מי אומר?","קולות של חיות","#21B573"],["col","🎨","צבעים","איפה האדום?","#FF7A59"],["num","🔢","כמה?","סופרים יחד","#FFB020"],["sha","🔺","צורות","עיגול, ריבוע, משולש","#623EF9"],["let","🔤","אותיות","לגדולים, 5–6","#FF5D8F"]];
function menu(){hush();M.replaceChildren(el("h1",{text:"🧸 פינת הקטנטנים"}),el("p",{class:"fine",text:HV?"הטלפון שואל בקול, והילד לוחץ על התמונה.":"מקריאים לילד את השאלה, והוא לוחץ על התמונה."}),
  el("div",{class:"tiles"},GAMES.map(function(g){return el("button",{type:"button",class:"tile"+(done(g[0])?" done":""),style:"--t:"+g[4],onclick:function(){START[g[0]]()}},[el("span",{class:"e",text:g[1]}),el("b",{text:g[2]}),el("small",{text:g[3]})])})))}
// one question game: 6 rounds, a wrong answer says "try again"
function quiz(id,title,rounds,draw){var i=0;var nx=function(){if(i>=rounds.length){var f=star(id,1,"קטנטנים");yay("",f,1,function(){quiz(id,title,rounds.map?shuffle(rounds):rounds,draw)},menu);return}
  var r=rounds[i],dots=el("div",{class:"dots"},rounds.map(function(x,j){return el("i",{class:j<=i?"on":""})})),fin=false;
  var q=draw(r,function(ok,b){if(fin)return;if(ok){fin=true;b.classList.add("ok");good();say("כל הכבוד!");i++;setTimeout(nx,1100)}else{bad();b.classList.remove("shake");void b.offsetWidth;b.classList.add("shake");say("נסו שוב")}});
  screen(title,[dots,el("p",{class:"ask",text:q.text}),HV?el("button",{class:"say",type:"button","aria-label":"לשמוע שוב",text:"🔊",onclick:function(){say(q.speak||q.text)}}):null,q.body]);say(q.speak||q.text)};nx()}
function choices(items,isRight,face,n){return el("div",{class:"ch",style:"--n:"+(n||items.length)},items.map(function(it){var b=el("button",{type:"button","aria-label":it.name||""},face(it));b.addEventListener("click",function(){b._cb(isRight(it),b)});return b}))}
function wire(body,cb){[].forEach.call(body.querySelectorAll("button"),function(b){b._cb=cb});return body}
var ANI=[["🐄","פרה","מוּוּוּ","מו"],["🐶","כלב","הַב הַב","הב הב"],["🐱","חתול","מִיאַאוּ","מיאו"],["🐓","תרנגול","קוּקוּרִיקוּ","קוקוריקו"],["🦆","ברווז","גַע גַע","גע גע"],["🐑","כבשה","מֶההה","מה"],["🐝","דבורה","זזזזז","זזזזז"],["🐍","נחש","ססססס","ססססס"],["🫏","חמור","אִי־אָה","אי אה"],["🦉","ינשוף","הוּ הוּ","הו הו"]];
var COL=[["אדום","#E53935"],["כחול","#1E63E9"],["צהוב","#FDD835"],["ירוק","#2EAE4E"],["כתום","#FB8C00"],["סגול","#8E44D9"],["ורוד","#F06292"],["חום","#8D5A3B"]];
var SHA=[["עיגול","<circle cx='50' cy='50' r='42' fill='#3BA3FF'/>"],["ריבוע","<rect x='10' y='10' width='80' height='80' rx='6' fill='#FF7A59'/>"],["משולש","<polygon points='50,8 94,90 6,90' fill='#21B573'/>"],["כוכב","<polygon points='50,5 61,38 96,38 68,58 79,92 50,72 21,92 32,58 4,38 39,38' fill='#FFB020'/>"],["לב","<path d='M50 88 C20 66 6 48 6 32 C6 18 17 8 30 8 C40 8 47 14 50 22 C53 14 60 8 70 8 C83 8 94 18 94 32 C94 48 80 66 50 88Z' fill='#FF5D8F'/>"]];
var LET=[["א","אָלֶף"],["ב","בֵּית"],["ג","גִּימֶל"],["ד","דָּלֶת"],["ה","הֵא"],["ו","וָו"],["ז","זַיִן"],["ח","חֵית"],["ט","טֵית"],["י","יוּד"],["כ","כַּף"],["ל","לָמֶד"],["מ","מֵם"],["נ","נוּן"],["ס","סָמֶך"],["ע","עַיִן"],["פ","פֵּא"],["צ","צָדִי"],["ק","קוּף"],["ר","רֵישׁ"],["ש","שִׁין"],["ת","תָּו"]];
var OBJ=["🍎","⭐","🐟","🎈","🌸","🚗","🍌","🐞"],ONAME={"🍎":"תפוחים","⭐":"כוכבים","🐟":"דגים","🎈":"בלונים","🌸":"פרחים","🚗":"מכוניות","🍌":"בננות","🐞":"פרות משה רבנו"};
function svg(s){var d=document.createElementNS("http://www.w3.org/2000/svg","svg");d.setAttribute("viewBox","0 0 100 100");d.setAttribute("aria-hidden","true");d.innerHTML=s;return d}
var START={
  ani:function(){quiz("ani","🐮 מי אומר?",pick(ANI,6),function(r,cb){var opts=shuffle([r].concat(pick(ANI.filter(function(x){return x!==r}),2)));return{text:"מי אומר: "+r[2]+"?",speak:"מי אומר "+r[3]+"?",body:wire(choices(opts,function(x){return x===r},function(x){return x[0]}),cb)}})},
  col:function(){quiz("col","🎨 צבעים",pick(COL,6),function(r,cb){var opts=shuffle([r].concat(pick(COL.filter(function(x){return x!==r}),2)));return{text:"איפה הצבע ה"+r[0]+"?",body:wire(choices(opts,function(x){return x===r},function(x){var d=el("span",{class:"dot",style:"--k:"+x[1]});return d}),cb)}})},
  sha:function(){quiz("sha","🔺 צורות",pick(SHA,5),function(r,cb){var opts=shuffle([r].concat(pick(SHA.filter(function(x){return x!==r}),2)));return{text:"איפה ה"+r[0]+"?",body:wire(choices(opts,function(x){return x===r},function(x){return svg(x[1])}),cb)}})},
  num:function(){var max=S.big?10:5,ns=pick([1,2,3,4,5,6,7,8,9,10].filter(function(x){return x<=max}),5);quiz("num","🔢 כמה?",ns,function(n,cb){var o=OBJ[Math.floor(Math.random()*OBJ.length)],others=pick([1,2,3,4,5,6,7,8,9,10].filter(function(x){return x!==n&&x<=max&&Math.abs(x-n)<=3}),2),opts=shuffle([n].concat(others));
    var body=el("div",{style:"display:grid;gap:14px"},[el("div",{class:"objs","aria-label":n+" "+ONAME[o]},Array.apply(null,{length:n}).map(function(){return el("span",{text:o})})),wire(choices(opts,function(x){return x===n},function(x){return [el("b",{text:String(x)}),el("small",{text:new Array(x+1).join("●")})]}),cb)]);
    [].forEach.call(body.querySelectorAll(".ch button"),function(b){b.classList.add("num")});
    return{text:"כמה "+ONAME[o]+" יש?",body:body}})},
  let:function(){quiz("let","🔤 אותיות",pick(LET,6),function(r,cb){var opts=shuffle([r].concat(pick(LET.filter(function(x){return x!==r}),2)));return{text:"איפה האות "+r[1]+"?",body:wire(choices(opts,function(x){return x===r},function(x){return x[0]}),cb)}})},
  bub:function(){var pond=el("div",{class:"pond"}),n=0,cnt=el("p",{class:"cnt",text:"לוחצים על הבועות! 🫧"}),alive=true,T=0;
    var add=function(){if(!alive||!pond.isConnected)return;var s=60+Math.round(Math.random()*50),k=["#3BA3FF","#FF8FB1","#FFB020","#21B573","#B66DFF","#FF7A59"][Math.floor(Math.random()*6)];
      var b=el("button",{type:"button",class:"bub","aria-label":"בועה",style:"--s:"+s+"px;--k:"+k+";left:"+Math.round(Math.random()*80)+"%;--d:"+(5+Math.random()*4).toFixed(1)+"s;--w:"+Math.round(Math.random()*80-40)+"px"});
      b.addEventListener("animationend",function(){b.remove()});
      b.addEventListener("pointerdown",function(e){e.preventDefault();var r=b.getBoundingClientRect(),pr=pond.getBoundingClientRect();b.remove();n++;tone(500+Math.random()*700,.18,"sine",.3);var x=el("span",{class:"boom",text:"✨",style:"left:"+(r.left-pr.left+r.width/2-15)+"px;top:"+(r.top-pr.top+r.height/2-15)+"px"});pond.append(x);setTimeout(function(){x.remove()},500);
        cnt.textContent="🫧 "+n;if(n===20){var f=star("bub",1,"קטנטנים");cnt.textContent="🎉 20 בועות! "+(f?"⭐ +1":"");good();say("עשרים בועות! כל הכבוד!")}});
      pond.append(b)};
    screen("🫧 בועות",[cnt,pond],function(){alive=false;clearInterval(T)});T=setInterval(add,650);add();say("מפוצצים בועות!")}
};
menu();
`;

// ---------------------------------------------------------------------------------------------------------------
// יצירה: drawing, coloring pages, a xylophone, and the gallery of what was made
const YETZIRA_CSS = String.raw`
.pal{display:flex;gap:6px;flex-wrap:wrap;justify-content:center}
.pal button{appearance:none;width:38px;height:38px;border-radius:50%;border:3px solid #fff;box-shadow:0 0 0 1px var(--line);cursor:pointer;background:var(--k)}
.pal button.on{box-shadow:0 0 0 3px var(--ink);transform:scale(1.12)}
.tools{display:flex;gap:6px;flex-wrap:wrap;justify-content:center}
.tools button{appearance:none;border:0;border-radius:14px;padding:8px 12px;font:inherit;font-weight:800;font-size:15px;background:var(--card);box-shadow:0 1px 0 var(--line);cursor:pointer;color:var(--ink)}
.tools button.on{background:var(--c);color:#fff}
canvas.pad{width:100%;height:min(62vh,560px);background:#fff;border-radius:22px;box-shadow:0 0 0 1px var(--line);touch-action:none;display:block}
.cp{background:#fff;border-radius:22px;box-shadow:0 0 0 1px var(--line);padding:8px}.cp svg{width:100%;height:auto;max-height:58vh;display:block}
.cp svg .r{cursor:pointer;stroke:#1E1B33;stroke-width:2.4;stroke-linejoin:round}
.pages{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.pages button{appearance:none;border:0;border-radius:20px;background:#fff;box-shadow:0 1px 0 var(--line);padding:8px;cursor:pointer;display:grid;gap:4px;font:inherit;font-weight:800;color:var(--ink)}.pages svg{width:100%;height:120px}
.xylo{display:grid;gap:7px;padding:12px;border-radius:24px;background:linear-gradient(#8B5E3C,#6D452A)}
.xylo button{appearance:none;border:0;border-radius:12px;height:46px;cursor:pointer;background:var(--k);box-shadow:inset 0 -6px 0 rgba(0,0,0,.18),0 2px 0 rgba(0,0,0,.25);justify-self:center;color:#fff;font:inherit;font-weight:900;font-size:16px;transition:transform .08s}
.xylo button:active,.xylo button.hit{transform:scale(.96);filter:brightness(1.2)}
.xylo button.next{animation:glow .8s ease-in-out infinite;outline:4px solid #fff}
@keyframes glow{50%{filter:brightness(1.35);transform:scale(1.03)}}
.gal{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.gal button{appearance:none;border:0;padding:0;border-radius:14px;overflow:hidden;cursor:pointer;aspect-ratio:3/4;background:#fff;box-shadow:0 1px 0 var(--line)}.gal img{width:100%;height:100%;object-fit:cover;display:block}
.view img{width:100%;border-radius:20px;background:#fff;box-shadow:0 0 0 1px var(--line)}
`;
const YETZIRA_JS = String.raw`
var COLORS=["#1E1B33","#E53935","#FB8C00","#FDD835","#2EAE4E","#1E63E9","#8E44D9","#F06292","#8D5A3B","#FFFFFF"];
var ACTS=[["draw","✏️","ציור חופשי","מציירים מה שרוצים","#FF7A59"],["color","🖍️","דפי צביעה","לוחצים וצובעים","#21B573"],["xylo","🎹","קסילופון","מנגנים ושירים","#3BA3FF"],["gal","🖼️","הגלריה שלי","כל מה שיצרתי","#623EF9"]];
function menu(){hush();M.replaceChildren(el("h1",{text:"🎨 יצירה"}),el("div",{class:"tiles"},ACTS.map(function(a){return el("button",{type:"button",class:"tile"+(done(a[0])?" done":""),style:"--t:"+a[4],onclick:function(){GO[a[0]]()}},[el("span",{class:"e",text:a[1]}),el("b",{text:a[2]}),el("small",{text:a[3]})])})),
  el("p",{class:"fine",style:"text-align:center",text:"הציורים נשמרים רק בטלפון הזה."}))}
// the gallery: the last 12 pictures, small JPEGs in this phone's storage
function gal(){return Array.isArray(S.gal)?S.gal:[]}
function keep(url){var g=gal();g.unshift({u:url,at:Date.now()});S.gal=g.slice(0,12);save(S)}
function saved(id,what){var f=star(id,1,"יצירה");yay(what,f,1,null,menu)}
function palette(cur,on){var row=el("div",{class:"pal"});COLORS.forEach(function(k){var b=el("button",{type:"button","aria-label":"צבע",style:"--k:"+k,class:k===cur?"on":""});b.onclick=function(){[].forEach.call(row.children,function(x){x.classList.remove("on")});b.classList.add("on");on(k);tone(660,.06,"sine",.12)};row.append(b)});return row}
var GO={
  draw:function(){var cv=el("canvas",{class:"pad"}),ctx=cv.getContext("2d"),col="#1E1B33",size=8,erase=false,undo=[],down=false,last=null,dirty=false;
    var fit=function(){var r=cv.getBoundingClientRect(),d=Math.min(2,window.devicePixelRatio||1),img=cv.width?ctx.getImageData(0,0,cv.width,cv.height):null;cv.width=Math.round(r.width*d);cv.height=Math.round(r.height*d);ctx.scale(d,d);ctx.fillStyle="#fff";ctx.fillRect(0,0,r.width,r.height);if(img)ctx.putImageData(img,0,0);ctx.lineCap="round";ctx.lineJoin="round"};
    var pt=function(e){var r=cv.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}};
    cv.addEventListener("pointerdown",function(e){e.preventDefault();cv.setPointerCapture(e.pointerId);down=true;dirty=true;undo.push(ctx.getImageData(0,0,cv.width,cv.height));if(undo.length>6)undo.shift();last=pt(e);ctx.beginPath();ctx.fillStyle=erase?"#fff":col;ctx.arc(last.x,last.y,size/2,0,7);ctx.fill()});
    cv.addEventListener("pointermove",function(e){if(!down)return;var p=pt(e);ctx.strokeStyle=erase?"#fff":col;ctx.lineWidth=erase?size*3:size;ctx.beginPath();ctx.moveTo(last.x,last.y);ctx.lineTo(p.x,p.y);ctx.stroke();last=p});
    ["pointerup","pointercancel","pointerleave"].forEach(function(t){cv.addEventListener(t,function(){down=false})});
    var sizes=el("div",{class:"tools"},[["•",4],["●",8],["⬤",18]].map(function(s){var b=el("button",{type:"button",text:s[0],"aria-label":"עובי "+s[1],class:s[1]===size?"on":""});b.onclick=function(){size=s[1];[].forEach.call(sizes.querySelectorAll("button"),function(x){x.classList.toggle("on",x===b)})};return b}));
    var er=el("button",{type:"button",text:"🧽 מחק"});er.onclick=function(){erase=!erase;er.classList.toggle("on",erase)};
    var tools=el("div",{class:"tools"},[er,el("button",{type:"button",text:"↩️ ביטול",onclick:function(){var u=undo.pop();if(u)ctx.putImageData(u,0,0)}}),el("button",{type:"button",text:"🗑️ דף חדש",onclick:function(){if(!dirty||confirm("למחוק את הציור?")){undo=[];var r=cv.getBoundingClientRect();ctx.fillStyle="#fff";ctx.fillRect(0,0,r.width,r.height);dirty=false}}}),
      el("button",{type:"button",style:"background:var(--grn);color:#fff",text:"💾 לשמור",onclick:function(){if(!dirty){say("מציירים קודם משהו");return}keep(shrink(cv));saved("draw","הציור נשמר בגלריה")}})]);
    screen("✏️ ציור חופשי",[palette(col,function(k){col=k;erase=false;er.classList.remove("on")}),sizes,cv,tools]);fit()},
  color:function(){screen("🖍️ דפי צביעה",[el("p",{class:"fine",text:"בוחרים דף, בוחרים צבע, ולוחצים על החלקים."}),el("div",{class:"pages"},PAGES.map(function(p,i){var s=svgOf(p[1]);return el("button",{type:"button",onclick:function(){colorPage(i)}},[s,el("span",{text:p[0]})])}))])},
  xylo:function(){xylo(null)},
  gal:function(){var g=gal();screen("🖼️ הגלריה שלי",[g.length?el("div",{class:"gal"},g.map(function(x,i){return el("button",{type:"button","aria-label":"ציור "+(i+1),onclick:function(){view(i)}},el("img",{src:x.u,alt:""}))})):el("p",{class:"fine",style:"text-align:center;font-size:17px",text:"עוד אין כאן כלום. מציירים או צובעים, ולוחצים \"לשמור\"."})])}
};
function shrink(cv){var w=cv.width,h=cv.height,k=Math.min(1,640/Math.max(w,h)),c=document.createElement("canvas");c.width=Math.round(w*k);c.height=Math.round(h*k);var x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);x.drawImage(cv,0,0,c.width,c.height);return c.toDataURL("image/jpeg",.72)}
function view(i){var g=gal(),x=g[i];if(!x)return;screen("🖼️ ציור",[el("div",{class:"view"},el("img",{src:x.u,alt:"ציור"})),el("div",{class:"row c"},[
  el("button",{class:"btn",type:"button",text:"📤 לשלוח",onclick:function(){fetch(x.u).then(function(r){return r.blob()}).then(function(b){var f=new File([b],"ציור.jpg",{type:"image/jpeg"});if(navigator.canShare&&navigator.canShare({files:[f]}))return navigator.share({files:[f],title:"ציור"+(KID?" של "+KID:"")});var a=el("a",{href:x.u,download:"ציור.jpg"});document.body.append(a);a.click();a.remove()}).catch(function(){})}}),
  el("button",{class:"btn ghost",type:"button",text:"🗑️ למחוק",onclick:function(){if(!confirm("למחוק את הציור?"))return;var g2=gal();g2.splice(i,1);S.gal=g2;save(S);GO.gal()}}),
  el("button",{class:"btn ghost",type:"button",text:"→ לגלריה",onclick:function(){GO.gal()}})])])}
// coloring pages: simple shapes drawn here, each part can be filled
var PAGES=[["בית","<rect class='r' x='40' y='110' width='170' height='120'/><polygon class='r' points='30,112 125,40 220,112'/><rect class='r' x='105' y='160' width='40' height='70'/><rect class='r' x='58' y='135' width='34' height='30'/><rect class='r' x='158' y='135' width='34' height='30'/><circle class='r' cx='215' cy='38' r='20'/><rect class='r' x='0' y='230' width='250' height='30'/><rect class='r' x='165' y='55' width='20' height='35'/>"],
 ["דג","<ellipse class='r' cx='115' cy='130' rx='80' ry='50'/><polygon class='r' points='190,130 240,90 240,170'/><path class='r' d='M95 82 Q115 50 140 84Z'/><path class='r' d='M100 176 Q118 205 138 176Z'/><circle class='r' cx='70' cy='118' r='12'/><circle class='r' cx='30' cy='60' r='9'/><circle class='r' cx='48' cy='35' r='6'/><path class='r' d='M120 95 Q140 130 120 165 Q150 130 120 95Z'/>"],
 ["פרח","<rect class='r' x='118' y='130' width='14' height='100'/><path class='r' d='M125 190 Q90 170 80 190 Q100 210 125 200Z'/><path class='r' d='M125 170 Q160 150 170 170 Q150 190 125 180Z'/><circle class='r' cx='125' cy='55' r='26'/><circle class='r' cx='88' cy='82' r='26'/><circle class='r' cx='162' cy='82' r='26'/><circle class='r' cx='100' cy='120' r='26'/><circle class='r' cx='150' cy='120' r='26'/><circle class='r' cx='125' cy='92' r='22'/><polygon class='r' points='85,228 165,228 155,258 95,258'/>"],
 ["חללית","<path class='r' d='M125 20 Q170 70 165 170 L85 170 Q80 70 125 20Z'/><circle class='r' cx='125' cy='90' r='22'/><polygon class='r' points='85,130 50,190 85,175'/><polygon class='r' points='165,130 200,190 165,175'/><rect class='r' x='95' y='170' width='60' height='18'/><path class='r' d='M100 188 Q125 250 150 188Z'/><circle class='r' cx='40' cy='50' r='8'/><circle class='r' cx='210' cy='40' r='10'/><polygon class='r' points='205,110 210,122 222,122 212,130 216,142 205,134 194,142 198,130 188,122 200,122'/>"]];
function svgOf(inner){var d=document.createElementNS("http://www.w3.org/2000/svg","svg");d.setAttribute("viewBox","0 0 250 260");d.innerHTML=inner;[].forEach.call(d.querySelectorAll(".r"),function(r){r.setAttribute("fill","#fff")});return d}
function colorPage(i){var p=PAGES[i],s=svgOf(p[1]),col="#E53935",n=s.querySelectorAll(".r").length,filled={};
  [].forEach.call(s.querySelectorAll(".r"),function(r,j){r.addEventListener("click",function(){r.setAttribute("fill",col);filled[j]=1;tone(520+j*40,.12,"triangle",.15);if(Object.keys(filled).length===n&&!s._said){s._said=1;say("איזה יופי!")}})});
  var ok=el("button",{class:"btn",type:"button",style:"background:var(--grn)",text:"💾 לשמור",onclick:function(){var c2=s.cloneNode(true);c2.setAttribute("width","500");c2.setAttribute("height","520");[].forEach.call(c2.querySelectorAll(".r"),function(r){r.setAttribute("stroke","#1E1B33");r.setAttribute("stroke-width","2.4");r.setAttribute("stroke-linejoin","round")});var xml=new XMLSerializer().serializeToString(c2),img=new Image();img.onload=function(){var c=document.createElement("canvas");c.width=500;c.height=520;var x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,500,520);x.drawImage(img,0,0,500,520);keep(c.toDataURL("image/jpeg",.8));saved("color","דף הצביעה נשמר בגלריה")};img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(xml)}});
  screen("🖍️ "+p[0],[palette(col,function(k){col=k}),el("div",{class:"cp"},s),el("div",{class:"row c"},[ok,el("button",{class:"btn ghost",type:"button",text:"→ דפים",onclick:GO.color})])])}
// the xylophone: eight bars, C major; a song lights the next bar to tap
var NOTE=[523.25,587.33,659.25,698.46,783.99,880,987.77,1046.5],BARS=["#E53935","#FB8C00","#FDD835","#2EAE4E","#1EA6C9","#1E63E9","#8E44D9","#F06292"],NN=["דו","רה","מי","פה","סול","לה","סי","דו"];
var SONGS=[["⭐ נצנץ כוכב קטן",[0,0,4,4,5,5,4,3,3,2,2,1,1,0]],["👦 יונתן הקטן",[4,2,2,3,1,1,0,1,2,3,4,4,4,4,2,2,3,1,1,0,2,4,4,0]],["🎵 סולם",[0,1,2,3,4,5,6,7,7,6,5,4,3,2,1,0]]];
function bell(i){var a=ac();if(!a)return;tone(NOTE[i],1.1,"sine",.32);tone(NOTE[i]*4,.25,"sine",.05);tone(NOTE[i]*2.76,.18,"triangle",.04)}
function xylo(song){var pos=0,bars=NOTE.map(function(f,i){return el("button",{type:"button","aria-label":NN[i],style:"--k:"+BARS[i]+";width:"+(96-i*5)+"%",text:NN[i]})});
  var info=el("p",{class:"fine",style:"text-align:center;font-size:16px",text:song?"לוחצים על המקל שמהבהב 💡":"מנגנים חופשי, או בוחרים שיר:"});
  var mark=function(){bars.forEach(function(b,i){b.classList.toggle("next",!!song&&song[1][pos]===i)})};
  bars.forEach(function(b,i){b.addEventListener("pointerdown",function(e){e.preventDefault();bell(i);b.classList.add("hit");setTimeout(function(){b.classList.remove("hit")},120);
    if(song){if(song[1][pos]===i){pos++;if(pos>=song[1].length){bars.forEach(function(x){x.classList.remove("next")});setTimeout(function(){var f=star("xylo",1,"יצירה");yay("ניגנת את "+song[0].replace(/^\S+ /,"")+"!",f,1,function(){xylo(song)},menu)},700)}else mark()}}})});
  var demo=function(){var s=song[1],t=0;s.forEach(function(n,k){setTimeout(function(){bell(n);bars[n].classList.add("hit");setTimeout(function(){bars[n].classList.remove("hit")},200)},t);t+=(k%7===6?620:420)})};
  screen("🎹 קסילופון",[info,el("div",{class:"xylo"},bars),song?el("div",{class:"row c"},[el("button",{class:"btn",type:"button",text:"👂 לשמוע קודם",onclick:demo}),el("button",{class:"btn ghost",type:"button",text:"🎹 נגינה חופשית",onclick:function(){xylo(null)}})])
    :el("div",{class:"row c"},SONGS.map(function(s){return el("button",{class:"btn sm",type:"button",text:s[0],onclick:function(){xylo(s)}})}))]);mark()}
menu();
`;

const MOACH_CSS = String.raw`
.mem{display:grid;grid-template-columns:repeat(var(--n,4),minmax(0,1fr));gap:10px}
.mc{appearance:none;border:0;padding:0;aspect-ratio:1;border-radius:20px;cursor:pointer;font:inherit;perspective:600px;background:none;position:relative}
.mc i{position:absolute;inset:0;border-radius:20px;display:grid;place-items:center;backface-visibility:hidden;transition:transform .35s;font-style:normal}
.mc .bk{background:linear-gradient(150deg,var(--c),#9B7BFF);color:#fff;font-size:clamp(24px,8vw,36px);box-shadow:0 8px 16px -10px var(--c)}
.mc .ft{background:var(--card);font-size:clamp(34px,11vw,56px);transform:rotateY(180deg);box-shadow:inset 0 0 0 2px var(--line)}
.mc.up .bk{transform:rotateY(180deg)}.mc.up .ft{transform:rotateY(0)}.mc.hit .ft{box-shadow:inset 0 0 0 4px var(--grn);background:#EAFBF2}
.stat{display:flex;justify-content:center;gap:18px;font-weight:800;font-size:18px}
.sim{display:grid;grid-template-columns:1fr 1fr;gap:12px;max-width:380px;margin:0 auto;width:100%}
.pad{appearance:none;border:0;aspect-ratio:1;border-radius:28px;cursor:pointer;background:var(--k);opacity:.55;transition:opacity .1s,transform .1s;box-shadow:inset 0 -10px 0 rgba(0,0,0,.14)}
.pad.lit{opacity:1;transform:scale(1.05);box-shadow:0 0 0 6px color-mix(in srgb,var(--k) 40%,transparent),inset 0 -10px 0 rgba(0,0,0,.14)}
.show{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;font-size:clamp(46px,14vw,70px);min-height:92px}
.show span{background:var(--card);border-radius:20px;padding:6px 10px;box-shadow:inset 0 0 0 2px var(--line)}
.odd{display:grid;grid-template-columns:repeat(var(--n,3),minmax(0,1fr));gap:8px}
.odd button{appearance:none;border:0;background:var(--card);border-radius:18px;aspect-ratio:1;font-size:clamp(32px,10vw,54px);cursor:pointer;box-shadow:inset 0 0 0 2px var(--line);padding:0}
.odd button.ok{box-shadow:inset 0 0 0 4px var(--grn)}
.ask{font-size:clamp(22px,6vw,30px);font-weight:900;text-align:center}
.lv{display:flex;gap:8px;justify-content:center}.lv .btn{flex:1}
`;
const MOACH_JS = String.raw`
var GAMES=[["mem","🃏","זיכרון","זוגות של תמונות","#7A5CFA"],["sim","🎹","סיימון","חוזרים על הצלילים","#FF5D8F"],["mis","🕵️","מה נעלם?","זוכרים ומגלים","#2E7CF6"],["odd","🔍","מי שונה?","מוצאים את המיוחד","#21B573"]];
var EM=["🐶","🐱","🐸","🦁","🐼","🦊","🐙","🦄","🍎","🍌","🚗","🚀","⚽","🎈","🌈","🍕","🐢","🦋","🌻","🎸"];
function best(k){return (S.best||{})[k]||0}
function setBest(k,v,low){var b=S.best=S.best||{},o=b[k];if(!o||(low?v<o:v>o)){b[k]=v;save(S);return true}return false}
function menu(){hush();M.replaceChildren(el("h1",{text:"🧠 מוח חד"}),el("p",{class:"fine",text:"ארבעה משחקים שמחדדים זיכרון וריכוז. כוכב על כל משחק, פעם ביום."}),
  el("div",{class:"tiles"},GAMES.map(function(g){return el("button",{type:"button",class:"tile"+(done(g[0])?" done":""),style:"--t:"+g[4],onclick:function(){START[g[0]]()}},[el("span",{class:"e",text:g[1]}),el("b",{text:g[2]}),el("small",{text:g[3]})])})))}
function levels(title,opts,go){screen(title,[el("p",{class:"ask",text:"איזו רמה?"}),el("div",{class:"lv"},opts.map(function(o){return el("button",{type:"button",class:"btn",text:o[0],onclick:function(){go(o[1])}})}))])}
var START={
 mem:function(){levels("🃏 זיכרון",[["קל",3],["בינוני",6],["קשה",8]],function(n){
  var cards=shuffle(pick(EM,n).concat([])).concat([]);var pairs=cards.concat(cards);pairs=shuffle(pairs);
  var open=[],lock=false,moves=0,found=0,mv=el("span",{text:"מהלכים: 0"}),bs=el("span",{text:best("mem"+n)?"שיא: "+best("mem"+n):""});
  var grid=el("div",{class:"mem",style:"--n:"+(n===3?3:4)},pairs.map(function(x){var b=el("button",{type:"button",class:"mc","aria-label":"קלף"},[el("i",{class:"bk",text:"❓"}),el("i",{class:"ft",text:x})]);b._v=x;
   b.addEventListener("click",function(){if(lock||b.classList.contains("up"))return;b.classList.add("up");tone(520,.12,"sine",.2);open.push(b);
    if(open.length===2){moves++;mv.textContent="מהלכים: "+moves;var a=open[0],c=open[1];open=[];
     if(a._v===c._v){a.classList.add("hit");c.classList.add("hit");found++;setTimeout(good,150);
      if(found===n){setBest("mem"+n,moves,true);var f=star("mem",1,"מוח חד");setTimeout(function(){yay("מצאת את כל הזוגות ב־"+moves+" מהלכים",f,1,function(){START.mem()},menu)},700)}}
     else{lock=true;setTimeout(function(){a.classList.remove("up");c.classList.remove("up");lock=false;bad()},800)}}});return b}));
  screen("🃏 זיכרון",[el("div",{class:"stat"},[mv,bs]),grid]);say("מוצאים זוגות")})},
 sim:function(){var seq=[],at=0,lock=true,T=[],COLS=["#E53935","#1E63E9","#FDD835","#2EAE4E"],FR=[330,392,494,587],pads=[];
  var cnt=el("p",{class:"ask",text:"מסתכלים ומקשיבים…"}),bs=el("p",{class:"fine",style:"text-align:center",text:best("sim")?"שיא: "+best("sim"):""});
  var light=function(i,ms){pads[i].classList.add("lit");tone(FR[i],(ms||380)/1000,"triangle",.3);setTimeout(function(){pads[i].classList.remove("lit")},ms||380)};
  var grid=el("div",{class:"sim"},COLS.map(function(c,i){var b=el("button",{type:"button",class:"pad","aria-label":"לחצן "+(i+1),style:"--k:"+c});pads.push(b);
   b.addEventListener("click",function(){if(lock)return;light(i,220);if(i!==seq[at]){lock=true;bad();var L=seq.length-1;setBest("sim",L);bs.textContent=L?"הגעת ל־"+L+" · שיא: "+best("sim"):"";cnt.textContent="אוי, טעות. נסו שוב";say("נסו שוב");
     if(L>=5){var f=star("sim",1,"מוח חד");setTimeout(function(){yay("זכרת רצף של "+L,f,1,function(){START.sim()},menu)},900)}else setTimeout(function(){seq=[];next()},1400);return}
    at++;if(at===seq.length){lock=true;cnt.textContent="יפה! ✓";good();if(seq.length>=6){setBest("sim",seq.length);var f2=star("sim",1,"מוח חד");setTimeout(function(){yay("רצף של "+seq.length+" צלילים",f2,1,function(){START.sim()},menu)},900)}else setTimeout(next,900)}});return b}));
  var next=function(){seq.push(Math.floor(Math.random()*4));at=0;lock=true;cnt.textContent="מסתכלים ומקשיבים…";seq.forEach(function(v,k){T.push(setTimeout(function(){if(grid.isConnected)light(v)},600+k*620))});T.push(setTimeout(function(){lock=false;if(grid.isConnected)cnt.textContent="עכשיו אתם! "+seq.length},600+seq.length*620))};
  screen("🎹 סיימון",[cnt,grid,bs,el("p",{class:"fine",style:"text-align:center",text:"חמישה צלילים ברצף נותנים כוכב"})],function(){T.forEach(clearTimeout)});setTimeout(next,500)},
 mis:function(){levels("🕵️ מה נעלם?",[["קל",4],["קשה",6]],function(k){var r=0,R=5;var go=function(){if(r>=R){var f=star("mis",1,"מוח חד");yay("",f,1,function(){START.mis()},menu);return}
   var set=pick(EM,k),gone=set[Math.floor(Math.random()*k)],rest=set.filter(function(x){return x!==gone}),sh=el("div",{class:"show"},set.map(function(x){return el("span",{text:x})})),dots=el("div",{class:"dots"},Array.apply(null,{length:R}).map(function(z,j){return el("i",{class:j<=r?"on":""})})),ask=el("p",{class:"ask",text:"זוכרים את התמונות…"}),opts=el("div",{class:"odd",style:"--n:3"});
   screen("🕵️ מה נעלם?",[dots,ask,sh,opts]);var ms=1500+k*900;
   setTimeout(function(){if(!sh.isConnected)return;sh.replaceChildren.apply(sh,rest.map(function(x){return el("span",{text:x})}));ask.textContent="מה נעלם?";
    var o=shuffle([gone].concat(pick(EM.filter(function(x){return set.indexOf(x)<0}),2)));
    o.forEach(function(x){var b=el("button",{type:"button","aria-label":"אפשרות",text:x});b.addEventListener("click",function(){if(x===gone){b.classList.add("ok");good();say("נכון!");r++;opts.querySelectorAll("button").forEach(function(y){y.disabled=true});setTimeout(go,1000)}else{bad();b.classList.add("shake");b.disabled=true}});opts.append(b)})},ms)};go()})},
 odd:function(){var PR=[["🐶","🐱"],["😀","😃"],["🍎","🍅"],["🌕","🌝"],["🐻","🐨"],["🍊","🍑"],["🚗","🚙"],["🔴","🟠"],["😠","😡"],["🐭","🐹"]],i=0,R=6,order=shuffle(PR);
  var go=function(){if(i>=R){var f=star("odd",1,"מוח חד");yay("",f,1,function(){START.odd()},menu);return}
   var side=i<2?3:i<4?4:5,pr=order[i],flip=Math.random()<.5,a=flip?pr[1]:pr[0],b=flip?pr[0]:pr[1],t=Math.floor(Math.random()*side*side),dots=el("div",{class:"dots"},Array.apply(null,{length:R}).map(function(z,j){return el("i",{class:j<=i?"on":""})}));
   var g=el("div",{class:"odd",style:"--n:"+side},Array.apply(null,{length:side*side}).map(function(z,j){var bt=el("button",{type:"button","aria-label":"תמונה",text:j===t?b:a});bt.addEventListener("click",function(){if(j===t){bt.classList.add("ok");good();say("מצאת!");i++;[].forEach.call(g.children,function(x){x.disabled=true});setTimeout(go,900)}else{bad();bt.classList.remove("shake");void bt.offsetWidth;bt.classList.add("shake")}});return bt}));
   screen("🔍 מי שונה?",[dots,el("p",{class:"ask",text:"איזו תמונה שונה מכולן?"}),g])};go()}
};
menu();
`;
const HAYADA_CSS = String.raw`
.qc{display:grid;gap:12px}.qa{font-size:clamp(22px,6vw,30px);font-weight:900;text-align:center;line-height:1.3}
.op{appearance:none;border:0;border-radius:20px;padding:16px;font:inherit;font-weight:800;font-size:20px;cursor:pointer;background:var(--card);color:var(--ink);box-shadow:inset 0 0 0 2px var(--line),0 8px 18px -14px rgba(20,16,60,.3);transition:transform .12s}
.op:active{transform:scale(.98)}.op.ok{background:#EAFBF2;box-shadow:inset 0 0 0 3px var(--grn)}.op.no{background:#FFF0EE;box-shadow:inset 0 0 0 3px var(--org)}
.why{border-radius:18px;padding:12px 14px;background:color-mix(in srgb,var(--yel) 22%,#fff);font-weight:700;line-height:1.45}
.hero2{border-radius:28px;padding:22px 18px;color:#fff;text-align:center;display:grid;gap:8px;background:linear-gradient(150deg,#FFB020,#FF7A59);box-shadow:0 14px 30px -18px #FF7A59}
.hero2 .e{font-size:64px;line-height:1}.hero2 b{font-size:22px}
`;
const HAYADA_JS = String.raw`
var Q=[["כמה רגליים יש לעכביש?", "8", "6", "10", "לעכביש שמונה רגליים. חרקים, לעומתו, יש להם שש."], ["מהי החיה הגבוהה ביותר ביבשה?", "ג׳ירפה", "פיל", "סוס", "הג׳ירפה יכולה להגיע לגובה של כמעט שישה מטרים."], ["כמה צבעים יש בקשת?", "7", "5", "9", "אדום, כתום, צהוב, ירוק, כחול, כחול כהה וסגול."], ["איזה כוכב הכי קרוב אלינו?", "השמש", "סיריוס", "כוכב הצפון", "השמש היא כוכב, והיא קרובה אלינו יותר מכל כוכב אחר."], ["איזו חיה יכולה לישון בעמידה?", "סוס", "דולפין", "ארנב", "סוסים יכולים לנמנם בעמידה, כי הרגליים שלהם ננעלות במקום."], ["מהו הנהר הארוך בישראל?", "הירדן", "הקישון", "הירקון", "הירדן זורם מצפון ועד ים המלח."], ["איפה הנקודה הנמוכה ביותר ביבשה בעולם?", "ים המלח", "הכנרת", "ים סוף", "ים המלח נמצא בערך 430 מטר מתחת לפני הים."], ["כמה לבבות יש לתמנון?", "3", "1", "8", "לתמנון שלושה לבבות, ודמו כחול."], ["מהי החיה המהירה ביותר ביבשה?", "ברדלס", "אריה", "סוס", "הברדלס יכול לרוץ מהר יותר ממכונית בעיר."], ["איזה כוכב לכת נקרא הכוכב האדום?", "מאדים", "נוגה", "צדק", "מאדים נראה אדום בגלל אבק עם ברזל על פני השטח."], ["מי מכינה דבש?", "דבורים", "צרעות", "נמלים", "הדבורים אוספות צוף מפרחים והופכות אותו לדבש."], ["כמה שיניים יש לאדם בוגר?", "עד 32", "עד 20", "עד 44", "לילדים יש 20 שיניים של חלב, ולמבוגרים עד 32."], ["איזה כוכב לכת הוא הגדול ביותר?", "צדק", "שבתאי", "אורנוס", "צדק כל כך גדול שאפשר להכניס לתוכו יותר מאלף כדורי ארץ."], ["מהו היונק הגדול בעולם?", "לוויתן כחול", "פיל", "דוב קוטב", "הלוויתן הכחול גדול יותר מכל דינוזאור שהכרנו."], ["איזה גז אנחנו צריכים כדי לנשום?", "חמצן", "חנקן", "פחמן דו־חמצני", "הצמחים מייצרים חמצן, ולכן עצים טובים לנו."], ["איזו חיה משנה צבעים כדי להסתתר?", "זיקית", "גמל", "צב", "הזיקית משנה צבע גם לפי מצב הרוח שלה."], ["כמה אותיות יש באלף־בית העברי?", "22", "24", "26", "בעברית 22 אותיות, ואם סופרים גם אותיות סופיות מגיעים ל־27."], ["מהי בירת ישראל?", "ירושלים", "תל אביב", "חיפה", "ירושלים היא הבירה של ישראל."], ["כמה כוכבי לכת יש במערכת השמש?", "8", "9", "7", "שמונה, מ־מרקורי ועד נפטון."], ["איזו מדינה היא הגדולה בעולם?", "רוסיה", "סין", "קנדה", "רוסיה נמצאת בשתי יבשות, אירופה ואסיה."], ["איזו ציפור לא עפה אבל רצה מהר?", "יען", "נשר", "יונה", "היען הוא העוף הגדול בעולם, והוא רץ מהר מאוד."], ["איך קוראים לחיה שאוכלת רק צמחים?", "אוכלת עשב", "טורפת", "אוכלת הכול", "פרות, ג׳ירפות וארנבות הן אוכלות עשב."], ["כמה מהגוף שלנו הוא מים?", "יותר ממחצית", "פחות מרבע", "כמעט כלום", "בערך שישים אחוז מהגוף של מבוגר הם מים."], ["באיזה חג אוכלים סופגניות?", "חנוכה", "סוכות", "שבועות", "סופגניות מטוגנות בשמן, בזכר לנס פך השמן."], ["כמה ימים נמשכת חנוכה?", "8", "7", "10", "שמונה ימים, ומדליקים נר נוסף בכל לילה."], ["מה מקבלים מפרות?", "חלב", "ביצים", "צמר", "מחלב עושים גבינה, יוגורט וחמאה."], ["איזה איבר שואב דם בגוף?", "הלב", "הכליה", "הריאה", "הלב פועם בערך 100 אלף פעמים ביום."], ["איפה חיים פינגווינים בטבע?", "בעיקר בחצי הכדור הדרומי", "בקוטב הצפוני", "במדבר סהרה", "דובים לבנים חיים בצפון, ופינגווינים בדרום."], ["מה עושים עלי העץ בעזרת השמש?", "מייצרים אוכל לעץ", "שומעים שירים", "אוכלים חרקים", "התהליך נקרא פוטוסינתזה."], ["מי חשב על כוח הכבידה, לפי הסיפור, כשתפוח נפל?", "ניוטון", "אדיסון", "איינשטיין", "לפי הסיפור המפורסם, ניוטון ראה תפוח נופל מהעץ."], ["איזו חיה בונה סכר בנהר?", "בונה", "ארנב", "שועל", "הבונה בונה סכר מענפים כדי ליצור לעצמו בריכה."], ["מהו המדבר הגדול בישראל?", "הנגב", "מדבר יהודה", "הערבה", "הנגב תופס יותר ממחצית משטחה של ישראל."], ["מה גדל על עץ תמר?", "תמרים", "זיתים", "רימונים", "התמרים מתוקים, ואפשר לייבש אותם."], ["כמה צלעות יש למשושה?", "6", "5", "8", "משושה הוא צורה עם שש צלעות, כמו חלות הדבש."], ["איזה צבע מקבלים מערבוב כחול וצהוב?", "ירוק", "כתום", "סגול", "כחול וצהוב נותנים ירוק."]];
function dayNo(){var d=new Date();return Math.floor((d.getTime()-d.getTimezoneOffset()*6e4)/864e5)}
function streak(){return S.last===today()||S.last===new Date(Date.now()-864e5).toLocaleDateString("en-CA")?S.streak||0:0}
function menu(){hush();var d=done("hay"),st=streak();
  M.replaceChildren(el("h1",{text:"💡 הידעת?"}),
   el("div",{class:"hero2"},[el("div",{class:"e",text:d?"✅":"💡"}),el("b",{text:d?"סיימת את שלוש השאלות של היום!":"שלוש שאלות להיום"}),el("span",{text:st?"🔥 "+st+(st===1?" יום":" ימים")+" ברצף":"אותן שאלות לכל המשפחה, אפשר להתחרות"})]),
   el("button",{class:"btn",type:"button",text:d?"🎲 עוד שלוש לתרגול":"▶ מתחילים",onclick:function(){run(d?pick(Q,3):daily(),!d)}}),
   el("p",{class:"fine",text:"אחרי כל תשובה מגלים עובדה. כוכב על כל יום, ועוד כוכב אם ענית נכון על כולן."}))}
function daily(){var o=(dayNo()*3)%Q.length;return[Q[o],Q[(o+1)%Q.length],Q[(o+2)%Q.length]]}
function run(list,real){var i=0,right=0;var nx=function(){if(i>=list.length){fin();return}
  var q=list[i],ops=shuffle([q[1],q[2],q[3]]),dots=el("div",{class:"dots"},list.map(function(x,j){return el("i",{class:j<=i?"on":""})})),why=el("div",{class:"why",hidden:true}),go=el("button",{class:"btn",type:"button",hidden:true,text:i===list.length-1?"לסיום 🎉":"הלאה ←",onclick:function(){i++;nx()}}),fixed=false;
  var btns=ops.map(function(o){var b=el("button",{class:"op",type:"button",text:o});b.addEventListener("click",function(){if(fixed)return;fixed=true;
    var ok=o===q[1];if(ok){right++;good();b.classList.add("ok")}else{bad();b.classList.add("no");btns.forEach(function(x){if(x.textContent===q[1])x.classList.add("ok")})}
    why.hidden=false;why.textContent=(ok?"✅ נכון! ":"הנכון: "+q[1]+". ")+q[4];go.hidden=false;go.focus();say((ok?"נכון! ":"")+q[4])});return b});
  screen("💡 הידעת?",[dots,el("div",{class:"qc"},[el("p",{class:"qa",text:q[0]})].concat(btns,[why,go]))]);say(q[0])};
  var fin=function(){var f=false,n=1;if(real){if(!S.last||S.last!==today()){S.streak=streak()+1;S.last=today();save(S)}n=right===list.length?2:1;f=star("hay",n,"הידעת")}
   yay("ענית נכון על "+right+" מתוך "+list.length,real&&f,n,function(){run(pick(Q,3),false)},menu)};nx()}
menu();
`;
const PAGES = {
  mesima: () => shell("mesima", "משימת היום", MESIMA_CSS, MESIMA_JS),
  pitzi: () => shell("pitzi", "פינת הקטנטנים", PITZI_CSS, PITZI_JS),
  yetzira: () => shell("yetzira", "יצירה", YETZIRA_CSS, YETZIRA_JS),
  hayada: () => shell("hayada", "הידעת?", HAYADA_CSS, HAYADA_JS),
  moach: () => shell("moach", "מוח חד", MOACH_CSS, MOACH_JS)
};
const cache = {};
export const KIDS_MINI = Object.keys(PAGES);
/** kids.hania360.com/<app>/ → the page (or null). */
export function kidsMini(p) {
  const m = /^\/(mesima|pitzi|yetzira|moach|hayada)\/?$/.exec(p);
  if (!m) return null;
  const html = cache[m[1]] || (cache[m[1]] = PAGES[m[1]]());
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache", "x-content-type-options": "nosniff", "content-security-policy": "frame-ancestors https://kids.hania360.com" } });
}
