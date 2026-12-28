// HaniaKids, the child's own corner on the home screen (kids.hania360.com):
//  - "הדמות שלי": the child's animal grows with every star ever earned (levels), and wears what it bought with stars;
//  - "היום שלי": today in a few lines (time left, stars, the routine, the holiday), read aloud;
//  - "הפרסים": the parents' list of rewards; a child asks for one, the stars are held until a parent says yes (or no);
//  - for the parents: the week at a glance, the requests to answer, the list of rewards and the weekly summary.
// The data lives in HaniaMasach (masach/family.js); this file is the shared catalog and the code of the home screen.

// [id, emoji, name, slot, price in stars]. hat: on the head, acc: beside, bg: behind.
export const AV_ITEMS = [
  ["cap", "🧢", "כובע מצחייה", "hat", 10], ["tophat", "🎩", "כובע קוסם", "hat", 18], ["grad", "🎓", "כובע סיום", "hat", 25], ["crown", "👑", "כתר", "hat", 45],
  ["balloon", "🎈", "בלון", "acc", 8], ["ball", "⚽", "כדור", "acc", 10], ["shades", "🕶️", "משקפי שמש", "acc", 12], ["guitar", "🎸", "גיטרה", "acc", 18], ["medal", "🏅", "מדליה", "acc", 22], ["scope", "🔭", "טלסקופ", "acc", 28],
  ["forest", "🌳", "יער", "bg", 12], ["sea", "🌊", "ים", "bg", 15], ["rainbow", "🌈", "קשת", "bg", 15], ["hills", "⛰️", "הרים", "bg", 20], ["castle", "🏰", "טירה", "bg", 30], ["space", "🚀", "חלל", "bg", 40]
];
// Lifetime stars that open each level (level 1 at 0).
export const AV_LEVELS = [0, 10, 30, 60, 100, 160, 240, 350, 500, 700, 1000];

export const KIDS_CSS = String.raw`
.myday{display:grid;gap:12px}
.myday .top{display:grid;grid-template-columns:auto minmax(0,1fr);gap:14px;align-items:center}
.ava{--sz:64px;position:relative;width:132px;height:132px;border-radius:50%;display:grid;place-items:center;overflow:hidden;flex:0 0 auto;
  background:radial-gradient(circle at 50% 40%,color-mix(in srgb,var(--k,#7C5CFF) 30%,#fff) 0%,color-mix(in srgb,var(--k,#7C5CFF) 55%,transparent) 70%);box-shadow:inset 0 0 0 4px color-mix(in srgb,var(--k,#7C5CFF) 60%,transparent)}
.ava .bg{position:absolute;inset:0;display:grid;place-items:center;font-size:118px;opacity:.38;line-height:1}
.ava .me{position:relative;font-size:var(--sz);line-height:1;margin-top:18px;animation:breathe 3.4s ease-in-out infinite}
.ava .hat{position:absolute;left:50%;top:calc(50% + 18px - var(--sz) * .5 - var(--sz) * .42);transform:translateX(-50%) rotate(-8deg);font-size:calc(var(--sz) * .52);line-height:1}
.ava .acc{position:absolute;bottom:12px;inset-inline-start:12px;font-size:calc(var(--sz) * .42);line-height:1}
.ava.glow{box-shadow:inset 0 0 0 4px #FFD34D,0 0 24px 2px rgba(255,200,60,.55)}
.ava .sp{position:absolute;font-size:16px;animation:twinkle 2.2s ease-in-out infinite}
@keyframes breathe{50%{transform:translateY(-3px) scale(1.03)}}@keyframes twinkle{0%,100%{opacity:.2;transform:scale(.7)}50%{opacity:1;transform:scale(1.1)}}
.lvl{font-weight:800;font-size:14px;color:var(--muted)}.lvbar{height:10px;border-radius:99px;background:var(--line);overflow:hidden;margin-top:4px}.lvbar i{display:block;height:100%;background:linear-gradient(90deg,#FFB020,#FF7A59);border-radius:99px}
.dl{display:grid;gap:6px;margin:0;padding:0;list-style:none}.dl li{display:flex;gap:10px;align-items:center;font-weight:600;font-size:15.5px;padding:8px 10px;border-radius:14px;background:color-mix(in srgb,var(--c) 7%,transparent)}.dl li .e{font-size:22px;flex:0 0 auto}
.dl li.on{outline:2px solid var(--c2)}
.brow{display:flex;gap:8px;flex-wrap:wrap}
.sheet{position:fixed;inset:0;z-index:50;background:rgba(10,8,30,.55);display:grid;align-items:end;justify-items:center}
.sheet>div{background:var(--bg);color:var(--ink);width:100%;max-width:640px;max-height:88vh;overflow:auto;border-radius:24px 24px 0 0;padding:16px 16px calc(18px + env(safe-area-inset-bottom,0px));display:grid;gap:12px}
.sheet h2{margin:0}
.shop{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px}
.shop button{appearance:none;font:inherit;color:var(--ink);border:1.5px solid var(--line);background:var(--surface);border-radius:16px;padding:10px 6px;display:grid;gap:2px;justify-items:center;cursor:pointer}
.shop button .e{font-size:34px;line-height:1.1}.shop button b{font-size:13.5px}.shop button small{font-size:12.5px;color:var(--muted);font-weight:700}
.shop button.own small{color:#16A34A}.shop button.on{outline:3px solid var(--c);background:color-mix(in srgb,var(--c) 12%,var(--surface))}.shop button.no{opacity:.5}
.shop h3{grid-column:1/-1;margin:6px 0 0;font-size:15px}
.rw{display:grid;gap:8px}.rw .r{display:flex;gap:10px;align-items:center;padding:10px 12px;border-radius:16px;background:var(--surface);border:1px solid var(--line)}
.rw .r .e{font-size:28px}.rw .r b{font-size:16px}.rw .r small{display:block;color:var(--muted);font-weight:600}.rw .r .pill{margin-inline-start:auto;white-space:nowrap}
.rw .r .x{appearance:none;border:0;background:none;color:var(--muted);font-size:18px;cursor:pointer;margin-inline-start:auto}
.rf{display:grid;grid-template-columns:64px minmax(0,1fr) 80px;gap:6px}.rf input,.rf select{font:inherit;padding:9px 8px;border:1px solid var(--line);border-radius:12px;min-width:0;background:var(--surface);color:var(--ink)}
.req{display:flex;gap:8px;align-items:center;padding:10px 12px;border-radius:16px;background:color-mix(in srgb,#FFB020 14%,var(--surface));font-weight:700}.req .sp2{margin-inline-start:auto}
.pill.ghost{background:transparent;color:var(--ink);box-shadow:inset 0 0 0 1.5px var(--line)}
.sw{display:flex;gap:10px;align-items:center;font-weight:700;font-size:14.5px}.sw input{width:22px;height:22px;accent-color:var(--c)}
.safe{display:grid;gap:10px}.safe .rowx{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.safe select,.safe input[type=time],.safe input[type=password]{font:inherit;padding:8px 10px;border:1px solid var(--line);border-radius:12px;background:var(--surface);color:var(--ink);min-width:0}
.safe input[type=password]{width:120px;letter-spacing:.3em;text-align:center}
.lockv{position:fixed;inset:0;z-index:60;display:grid;place-content:center;justify-items:center;gap:14px;text-align:center;padding:24px;color:#fff;background:radial-gradient(60% 50% at 50% 30%,rgba(255,190,80,.25),transparent 70%),linear-gradient(160deg,#2A1E6B,#120D33)}
.lockv .em{font-size:96px;line-height:1}.lockv h1{font-size:clamp(30px,8vw,44px);margin:0;font-weight:900}.lockv p{margin:0;font-size:19px;opacity:.92;max-width:30ch}
.lockv .pill{background:rgba(255,255,255,.14);margin-top:18px}
html.kidlock #ext{display:none!important}

.pbar{height:7px;border-radius:99px;background:var(--line);overflow:hidden;margin-top:5px}.pbar i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#FFB020,#FF7A59);transition:width .6s}
.cf{position:fixed;inset:0;z-index:80;pointer-events:none;overflow:hidden}.cf span{position:absolute;top:-40px;animation:cfall 2.2s ease-in both}
@keyframes cfall{to{transform:translate(var(--dx),110vh) rotate(var(--r));opacity:.9}}
.grid .app{animation:tin .45s cubic-bezier(.2,.8,.3,1) both}
@keyframes tin{from{opacity:0;transform:translateY(14px) scale(.96)}}
.app .ic{background:linear-gradient(145deg,color-mix(in srgb,var(--a) 30%,transparent),color-mix(in srgb,var(--a) 9%,transparent));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--a) 22%,transparent)}
.app{position:relative;overflow:hidden}.app::after{content:"";position:absolute;inset-inline-end:-18px;top:-18px;width:64px;height:64px;border-radius:50%;background:color-mix(in srgb,var(--a) 12%,transparent)}
.hero::before{content:"⭐   ✨   🌈   ⭐";position:absolute;inset-inline-start:14px;top:10px;font-size:15px;letter-spacing:2px;opacity:.55;animation:twk 4s ease-in-out infinite alternate}
@keyframes twk{from{opacity:.25}to{opacity:.7}}
@media (prefers-reduced-motion:reduce){.grid .app,.hero::before{animation:none}}
.grid .app:nth-child(1){animation-delay:0ms}.grid .app:nth-child(2){animation-delay:35ms}.grid .app:nth-child(3){animation-delay:70ms}.grid .app:nth-child(4){animation-delay:105ms}.grid .app:nth-child(5){animation-delay:140ms}.grid .app:nth-child(6){animation-delay:175ms}.grid .app:nth-child(7){animation-delay:210ms}.grid .app:nth-child(8){animation-delay:245ms}.grid .app:nth-child(9){animation-delay:280ms}.grid .app:nth-child(10){animation-delay:315ms}.grid .app:nth-child(11){animation-delay:350ms}.grid .app:nth-child(12){animation-delay:385ms}.grid .app:nth-child(13){animation-delay:420ms}.grid .app:nth-child(14){animation-delay:455ms}.grid .app:nth-child(15){animation-delay:490ms}.grid .app:nth-child(16){animation-delay:525ms}.grid .app:nth-child(17){animation-delay:560ms}.grid .app:nth-child(18){animation-delay:595ms}.grid .app:nth-child(19){animation-delay:630ms}.grid .app:nth-child(20){animation-delay:665ms}.grid .app:nth-child(21){animation-delay:700ms}.grid .app:nth-child(22){animation-delay:735ms}.grid .app:nth-child(23){animation-delay:770ms}.grid .app:nth-child(24){animation-delay:805ms}
`;

// Runs inside the home screen's script (it uses el, $, FS, FAM, KID, fam, toast, widgets, open, D, day).
// No backquotes and no dollar-brace in this code: it is pasted into a template.
export const KIDS_JS = String.raw`
var AVI=__AVI__,AVL=__AVL__,ITEM={};AVI.forEach(function(x){ITEM[x[0]]=x});
function lvOf(life){var l=0;for(var i=0;i<AVL.length;i++)if(life>=AVL[i])l=i+1;return l}
function ava(k,big){var life=k.life||0,l=lvOf(life),w=k.wear||{},sz=Math.min(big?86:60,(big?44:34)+l*(big?4:3));
  var box=el("div",{class:"ava"+(l>=5?" glow":""),style:"--k:"+(k.color||"#7C5CFF")+";--sz:"+sz+"px"+(big?"":";width:96px;height:96px"),role:"img","aria-label":"הדמות של "+k.name+", שלב "+l},[
    w.bg&&ITEM[w.bg]?el("span",{class:"bg",text:ITEM[w.bg][1],style:big?"":"font-size:86px"}):null,el("span",{class:"me",text:k.emoji||"🙂"}),
    w.hat&&ITEM[w.hat]?el("span",{class:"hat",text:ITEM[w.hat][1]}):null,w.acc&&ITEM[w.acc]?el("span",{class:"acc",text:ITEM[w.acc][1]}):null]);
  if(l>=8)[[12,18],[78,14],[20,74],[84,70]].forEach(function(p,i){box.append(el("span",{class:"sp",style:"left:"+p[0]+"%;top:"+p[1]+"%;animation-delay:"+(i*.5)+"s",text:"✨"}))});
  return box}
// Reading aloud, with a Hebrew voice only
var HV=null;function hv(){try{var he=speechSynthesis.getVoices().filter(function(v){return /^(he|iw)/i.test(v.lang)});HV=he.filter(function(v){return /Carmit|Google/i.test(v.name)})[0]||he[0]||null}catch(e){HV=null}return HV}
if("speechSynthesis" in window){hv();try{speechSynthesis.addEventListener("voiceschanged",function(){hv();if(KID)widgets()})}catch(e){}}
var readGen=0;function readAll(lines,mark){var g=++readGen;try{speechSynthesis.cancel()}catch(e){}(function nx(i){if(g!==readGen)return;mark(i);if(i>=lines.length)return;setTimeout(function(){if(g!==readGen)return;var u=new SpeechSynthesisUtterance(lines[i]);u.lang="he-IL";u.voice=HV;u.rate=.92;u.pitch=1.05;u.onend=function(){setTimeout(function(){nx(i+1)},250)};u.onerror=function(){if(g===readGen)mark(-1)};speechSynthesis.speak(u)},i?0:80)})(0)}
function stopRead(){readGen++;try{speechSynthesis.cancel()}catch(e){}}
// a sheet from the bottom
function sheet(title,body){var host=el("div",{class:"sheet",onclick:function(e){if(e.target===host)close()}}),box=el("div",null,[el("h2",{text:title})].concat(body,[el("button",{class:"pill ghost",type:"button",text:"סגירה",onclick:function(){close()}})]));
  var close=function(){host.remove();stopRead()};host.append(box);document.body.append(host);return close}
// today in a few lines
var HD=["ראשון","שני","שלישי","רביעי","חמישי","שישי","שבת"];
function kmin(sec){var m=Math.max(0,Math.round(sec/60)),h=Math.floor(m/60),r=m%60,hs=h===1?"שעה":h===2?"שעתיים":h+" שעות",rs=r===1?"דקה אחת":r+" דקות";return h?(r?hs+" ו־"+rs:hs):rs}
function todayLines(k){var out=[],now=new Date(),hr=now.getHours();
  var hello=(hr<5?"לילה טוב":hr<12?"בוקר טוב":hr<17?"צהריים טובים":hr<21?"ערב טוב":"לילה טוב")+", "+k.name+"!";
  var hd="";try{hd=now.toLocaleDateString("he-IL-u-ca-hebrew",{day:"numeric",month:"long"})}catch(e){}
  out.push(["👋",hello+" היום יום "+HD[now.getDay()]+(hd?", "+hd:"")+"."]);
  if(k.asleep)out.push(["🌙","עכשיו שעת שינה. לילה טוב!"]);else out.push(["⏱️",k.left>0?"נשארו לך היום "+kmin(k.left)+" של מסך.":"זמן המסך של היום נגמר. אפשר לשחק בחוץ, לקרוא או לצייר!"]);
  out.push(["⭐","יש לך "+(k.stars||0)+" כוכבים בארנק."+(k.sEarn?" היום הרווחת "+k.sEarn+"!":"")]);
  var sh=D.shigra&&D.shigra["haniashigra-v1"];if(sh&&sh.r){var m=hr>=4&&hr<12?"morning":"evening",r=sh.r[m];if(r&&r.at)out.push([m==="morning"?"☀️":"🌙",(m==="morning"?"שגרת הבוקר":"שגרת הערב")+" עד "+r.at+": "+r.steps.slice(0,4).map(function(s){return s[1]}).join(", ")+(r.steps.length>4?" ועוד":"")+"."])}
  var g=FS&&FS.goal;if(g)out.push(["🎯",g.done?"המשפחה הגיעה לאתגר השבוע: "+g.title+"!":"האתגר המשפחתי: "+g.title+". עוד "+(g.target-g.got)+" כוכבים."]);
  var mine=(FS.reqs||[]).filter(function(x){return x.k===k.id&&x.st==="wait"});if(mine.length)out.push(["🎁","מחכה לאישור של ההורים: "+mine.map(function(x){return x.t}).join(", ")+"."]);
  var ld=lvOf(k.life||0);if(ld<AVL.length)out.push(["🌱","עוד "+(AVL[ld]-(k.life||0))+" כוכבים, והדמות שלך עולה לשלב "+(ld+1)+"."]);
  return out}
function myDay(k){var lines=todayLines(k),lis=lines.map(function(x){return el("li",null,[el("span",{class:"e",text:x[0]}),el("span",{text:x[1]})])}),l=lvOf(k.life||0),lo=AVL[l-1]||0,hi=AVL[l],pct=hi?Math.round(((k.life||0)-lo)/(hi-lo)*100):100;
  var rd=HV?el("button",{class:"pill",type:"button",text:"🔊 הקריאו לי",onclick:function(){if(rd.textContent.indexOf("⏸")===0){stopRead();rd.textContent="🔊 הקריאו לי";lis.forEach(function(x){x.classList.remove("on")});return}rd.textContent="⏸ עצירה";readAll(lines.map(function(x){return x[1]}),function(i){lis.forEach(function(x,j){x.classList.toggle("on",j===i)});if(i<0||i>=lines.length)rd.textContent="🔊 הקריאו לי"})}}):null;
  return el("div",{class:"w myday",id:"myday"},[el("div",{class:"top"},[ava(k,true),el("div",null,[el("h2",{style:"margin:0",text:"היום של "+k.name}),el("div",{class:"lvl",text:"🌟 שלב "+l+(hi?" · עוד "+(hi-(k.life||0))+" כוכבים לשלב הבא":" · השלב הכי גבוה!")}),el("div",{class:"lvbar"},el("i",{style:"width:"+pct+"%"}))])]),
    el("ul",{class:"dl"},lis),el("div",{class:"brow"},[rd,el("button",{class:"pill",type:"button",text:"🛍️ חנות לדמות",onclick:function(){shop(k)}}),el("button",{class:"pill",type:"button",text:"🎁 הפרסים",onclick:function(){prizes(k)}})])])}
// the shop: things for the character, bought with stars
function shop(k){var grid=el("div",{class:"shop"}),close;
  var draw=function(){var me=(FS.kids||[]).filter(function(x){return x.id===k.id})[0]||k,own=me.items||[],w=me.wear||{};grid.replaceChildren(el("div",{style:"grid-column:1/-1;display:flex;justify-content:center"},ava(me,true)),el("p",{class:"fine",style:"grid-column:1/-1;margin:0",text:"⭐ "+(me.stars||0)+" כוכבים בארנק. קונים פעם אחת, ואחר כך מחליפים מתי שרוצים."}));
    [["hat","🎩 על הראש"],["acc","🎈 ליד"],["bg","🏞️ ברקע"]].forEach(function(s){grid.append(el("h3",{text:s[1]}));AVI.filter(function(x){return x[3]===s[0]}).forEach(function(x){var has=own.indexOf(x[0])>=0,on=w[s[0]]===x[0],can=has||(me.stars||0)>=x[4];
      grid.append(el("button",{type:"button",class:(has?"own":"")+(on?" on":"")+(can?"":" no"),onclick:function(){
        if(has)fam("op",{op:"wear",k:k.id,item:on?"":x[0],slot:s[0]}).then(function(j){FS=j;draw();widgets()}).catch(function(){toast("לא הצלחנו")});
        else if(!can)toast("צריך עוד "+(x[4]-(me.stars||0))+" כוכבים");
        else fam("op",{op:"buy",k:k.id,item:x[0]}).then(function(j){FS=j;toast("🎉 "+x[2]+" שלך!");draw();widgets()}).catch(function(e){toast(e.code==="few stars"?"אין מספיק כוכבים":"לא הצלחנו")})}},
        [el("span",{class:"e",text:x[1]}),el("b",{text:x[2]}),el("small",{text:on?"✓ עליי עכשיו":has?"שלי · ללבוש":"⭐ "+x[4]})]))})})};
  draw();close=sheet("🛍️ החנות של "+k.name,[grid])}
// a short rain of emoji over the screen (a reply to a tap, so it is allowed to move)
function confetti(em){if(window.matchMedia&&matchMedia("(prefers-reduced-motion:reduce)").matches)return;var b=el("div",{class:"cf","aria-hidden":"true"},Array.apply(null,{length:22}).map(function(x,i){return el("span",{text:em[i%em.length],style:"left:"+Math.round(Math.random()*100)+"%;--dx:"+Math.round(Math.random()*120-60)+"px;--r:"+Math.round(Math.random()*360)+"deg;animation-delay:"+Math.round(Math.random()*300)+"ms;font-size:"+(22+Math.round(Math.random()*18))+"px"})}));document.body.append(b);setTimeout(function(){b.remove()},2600)}
// rewards: the parents' list; a child asks, the parents answer
function prizes(k){var box=el("div",{class:"rw"});
  var draw=function(){var me=(FS.kids||[]).filter(function(x){return x.id===k.id})[0]||k,list=FS.rewards||[],mine=(FS.reqs||[]).filter(function(x){return x.k===k.id});
    box.replaceChildren(el("p",{class:"fine",style:"margin:0",text:"⭐ "+(me.stars||0)+" כוכבים בארנק. מבקשים פרס, הכוכבים נשמרים בצד, וההורים מאשרים."}));
    if(!list.length)box.append(el("p",{style:"margin:0;font-weight:700",text:FAM.key?"עוד אין פרסים. מוסיפים אותם למטה, ב״השבוע של הילדים (להורים)״.":"עוד אין פרסים. אפשר לבקש מההורים להוסיף."}));
    list.forEach(function(r){var w=mine.filter(function(x){return x.r===r.id&&x.st==="wait"})[0],can=(me.stars||0)>=r.p;
      box.append(el("div",{class:"r"},[el("span",{class:"e",text:r.e}),el("div",{style:"flex:1;min-width:0"},[el("b",{text:r.t}),el("small",{text:"⭐ "+Math.min(me.stars||0,r.p)+" מתוך "+r.p}),el("div",{class:"pbar","aria-hidden":"true"},el("i",{style:"width:"+Math.min(100,Math.round((me.stars||0)/r.p*100))+"%"}))]),
        w?el("span",{class:"pill ghost",text:"⏳ מחכה לאישור"}):el("button",{class:"pill",type:"button",style:can?"":"opacity:.45",text:can?"אני רוצה!":"עוד "+(r.p-(me.stars||0))+" ⭐",onclick:function(){if(!can){toast("צריך עוד "+(r.p-(me.stars||0))+" כוכבים");return}
          fam("op",{op:"ask",k:k.id,r:r.id}).then(function(j){FS=j;confetti([r.e,"🎁","⭐","✨","🎉"]);toast("🎁 הבקשה נשלחה להורים");draw();widgets()}).catch(function(e){toast(e.code==="few stars"?"אין מספיק כוכבים":e.code==="waiting"?"כבר מחכה לאישור":"לא הצלחנו")})}})]))});
    var done=mine.filter(function(x){return x.st!=="wait"}).slice(-5).reverse();if(done.length)box.append(el("p",{class:"fine",style:"margin:0;text-align:start",text:done.map(function(x){return (x.st==="ok"?"✅ ":"↩️ ")+x.t}).join(" · ")}))};
  draw();sheet("🎁 הפרסים של "+k.name,[box])}
// Safe mode: Shabbat and holidays, the allowed hours, the parents' PIN, and "child mode" for a parent's phone
var TOWNS=__CITIES__;
function hhmm(t){return new Date(t).toLocaleTimeString("he-IL",{timeZone:"Asia/Jerusalem",hour:"2-digit",minute:"2-digit"})}
function lockText(L){var sh=L.why==="shabbat",chag=sh&&L.name!=="שבת";return sh?[chag?"✨":"🕯️",(chag?"חג שמח":"שבת שלום")+(KID?", "+KID.name:"")+"!",(chag?"בחג":"בשבת")+" המסכים נחים, וגם אנחנו. נפגשים "+(chag?"במוצאי החג":"במוצאי שבת")+", אחרי "+hhmm(L.until)+"."]:["🌙","עכשיו זמן מנוחה","ההורים בחרו שעות למסך. חוזרים ב־"+hhmm(L.until)+"."]}
function lockBanner(){var t=lockText(FS.lock);return el("div",{class:"w next"},[el("span",{class:"e",text:t[0]}),el("span",{text:(FS.lock.why==="shabbat"?FS.lock.name+": ":"מחוץ לשעות: ")+"אצל הילדים המסכים נעולים עד "+hhmm(FS.lock.until)+"."})])}
var lockT=0;
function lockScreen(){var L=FS&&FS.lock,on=KT()&&L&&Date.now()<L.until,v=$("lockv");
  if(!on){if(v)v.remove();return}
  if(cur)home();if(!v){var t=lockText(L);v=el("div",{class:"lockv",id:"lockv",role:"dialog","aria-label":t[1]},[el("div",{class:"em",text:t[0]}),el("h1",{text:t[1]}),el("p",{text:t[2]}),LOCKED?el("button",{class:"pill",type:"button",text:"🔓 הורים",onclick:function(){unlock()}}):null]);document.body.append(v)}
  clearTimeout(lockT);lockT=setTimeout(function(){famLoad()},Math.min(Math.max(L.until-Date.now()+5000,30000),15*60000))}
function pinAsk(title,done){var inp=el("input",{type:"password",inputmode:"numeric",maxlength:"8",autocomplete:"off","aria-label":"קוד הורים",style:"font:inherit;font-size:28px;text-align:center;letter-spacing:.3em;padding:10px;border:1px solid var(--line);border-radius:14px;background:var(--surface);color:var(--ink)"}),close;
  var go=function(){var v=inp.value.replace(/\D/g,"");if(v.length<4){toast("לפחות 4 ספרות");return}fam("op",{op:"pinOk",pin:v}).then(function(j){if(j.ok){close();done()}else{inp.value="";toast(j.wait?"יותר מדי ניסיונות. מנסים שוב בעוד "+Math.ceil(j.wait/60)+" דקות":"הקוד לא נכון")}}).catch(function(){toast("אין חיבור. מנסים שוב")})};
  inp.addEventListener("keydown",function(e){if(e.key==="Enter")go()});close=sheet(title,[inp,el("button",{class:"pill",type:"button",text:"אישור",onclick:go})]);setTimeout(function(){inp.focus()},50)}
// look again every few minutes (Shabbat may begin while the app is open), and when the app comes back
setInterval(function(){if(document.visibilityState==="visible"&&FAM)famLoad()},5*60000);document.addEventListener("visibilitychange",function(){if(document.visibilityState==="visible"&&FAM)famLoad()});
function unlock(){pinAsk("🔓 קוד הורים",function(){ls("hub.lock",null);location.reload()})}
function safeCard(){var sf=FS.safe||{},save=function(b,msg){return fam("op",Object.assign({op:"safe"},b)).then(function(j){FS=j;toast(msg||"נשמר");widgets()}).catch(function(e){toast(e.code==="pin"?"קוד של 4 עד 8 ספרות":"לא הצלחנו לשמור")})};
  var town=el("select",{"aria-label":"עיר לזמני השבת",onchange:function(){save({town:+this.value})}},TOWNS.map(function(n,i){return el("option",{value:String(i),text:n,selected:i===(sf.town||0)?"":null})}));
  var a=el("input",{type:"time",value:sf.from||"07:00","aria-label":"מ־"}),z=el("input",{type:"time",value:sf.to||"20:00","aria-label":"עד"}),pin=el("input",{type:"password",inputmode:"numeric",maxlength:"8",autocomplete:"new-password",placeholder:"••••","aria-label":"קוד הורים חדש"});
  return el("div",{class:"w safe",id:"safe"},[el("h2",{style:"margin:0",text:"🛡️ מצב בטוח"}),
    el("label",{class:"sw"},[el("input",{type:"checkbox",checked:sf.shabbat?"":null,onchange:function(){save({shabbat:this.checked},this.checked?"🕯️ בשבת ובחג המסכים של הילדים נחים":"הנעילה בשבת כבויה")}}),el("span",{text:"🕯️ לנעול בשבת ובחג, מהדלקת נרות ועד צאת השבת או החג"})]),
    sf.shabbat?el("div",{class:"rowx"},[el("span",{class:"fine",style:"text-align:start",text:"הזמנים לפי:"}),town]):null,
    el("div",{class:"rowx"},[el("span",{style:"font-weight:700",text:"⏰ שעות מסך:"}),a,el("span","עד"),z,el("button",{class:"pill",type:"button",text:"שמירה",onclick:function(){save({from:a.value,to:z.value},"⏰ השעות נשמרו")}}),sf.from?el("button",{class:"pill ghost",type:"button",text:"בלי הגבלה",onclick:function(){save({from:"",to:""},"בלי הגבלת שעות")}}):null]),
    sf.from?el("p",{class:"fine",style:"margin:0;text-align:start",text:"הילדים משתמשים באפליקציות ובזמן מסך רק בין "+sf.from+" ל־"+sf.to+"."}):null,
    el("div",{class:"rowx"},[el("span",{style:"font-weight:700",text:"🔑 קוד הורים:"}),pin,el("button",{class:"pill",type:"button",text:sf.pin?"להחליף":"לקבוע",onclick:function(){var v=pin.value.replace(/\D/g,"");if(v.length<4){toast("קוד של 4 עד 8 ספרות");return}save({pin:v},"🔑 הקוד נשמר")}}),el("span",{class:"fine",text:sf.pin?"✓ יש קוד":"אין עדיין"})]),
    el("p",{class:"fine",style:"margin:0;text-align:start",text:"מצב ילד: הטלפון הזה נשאר אצל ילד אחד, בלי ההגדרות של ההורים, בלי \"זמן מסך\" ובלי מעבר לילד אחר. יוצאים עם קוד ההורים."}),
    el("div",{class:"rowx"},FS.kids.map(function(k){return el("button",{class:"pill",type:"button",text:"🔒 מצב ילד: "+k.emoji+" "+k.name,onclick:function(){if(!sf.pin){toast("קודם קובעים קוד הורים");pin.focus();return}ls("hub.lock",k.id);ls("hub.kid",k.id);location.reload()}})}))])}
// the parents: requests to answer, the rewards list, the weekly summary
function parentsCard(){if(!FAM||!FAM.key||!FS)return null;var wait=(FS.reqs||[]).filter(function(x){return x.st==="wait"}),list=FS.rewards||[];
  var kidOf=function(id){return (FS.kids||[]).filter(function(x){return x.id===id})[0]||{name:"",emoji:""}};
  var ans=function(q,ok){fam("op",{op:"answer",id:q.id,ok:ok}).then(function(j){FS=j;toast(ok?"✅ אושר":"↩️ הכוכבים חזרו לארנק");widgets()}).catch(function(){toast("לא הצלחנו")})};
  var e=el("select",{"aria-label":"סמל"},["🍦","🍕","🎢","🎬","🧸","📚","🎮","🚲","🏊","🎨","🍫","⚽","🎁","🌙"].map(function(x){return el("option",{value:x,text:x})})),t=el("input",{type:"text",maxlength:"30",placeholder:"למשל: גלידה"}),p=el("input",{type:"number",min:"5",max:"2000",inputmode:"numeric",value:"30","aria-label":"כמה כוכבים"});
  return el("div",{class:"w",id:"rewards"},[el("h2",{style:"margin:0",text:"🎁 פרסים (להורים)"}),
    wait.length?el("div",{class:"rw"},wait.map(function(q){var kd=kidOf(q.k);return el("div",{class:"req"},[el("span",{text:kd.emoji+" "+kd.name+" מבקש/ת: "+q.e+" "+q.t+" (⭐ "+q.p+")"}),el("span",{class:"sp2"}),el("button",{class:"pill",type:"button",text:"✓ מאשרים",onclick:function(){ans(q,true)}}),el("button",{class:"pill ghost",type:"button",text:"לא עכשיו",onclick:function(){ans(q,false)}})])})):el("p",{class:"fine",style:"margin:0;text-align:start",text:"כשילד מבקש פרס, הבקשה מופיעה כאן (ובהתראה, למי שהפעיל התראות בזמן מסך). הכוכבים נשמרים בצד עד התשובה."}),
    el("div",{class:"rw"},list.map(function(r){return el("div",{class:"r"},[el("span",{class:"e",text:r.e}),el("div",null,[el("b",{text:r.t}),el("small",{text:"⭐ "+r.p})]),el("button",{class:"x",type:"button","aria-label":"להסיר",text:"✕",onclick:function(){fam("op",{op:"rewardDel",id:r.id}).then(function(j){FS=j;widgets()})}})])})),
    list.length<20?el("div",{class:"rf"},[e,t,p]):null,list.length<20?el("button",{class:"pill",type:"button",style:"justify-self:start",text:"➕ להוסיף פרס",onclick:function(){if(!t.value.trim()){toast("כותבים מה הפרס");return}fam("op",{op:"rewardAdd",e:e.value,t:t.value,p:+p.value||30}).then(function(j){FS=j;toast("🎁 נוסף");widgets()}).catch(function(){toast("לא הצלחנו")})}}):null,
    el("label",{class:"sw"},[el("input",{type:"checkbox",checked:FS.wkOn!==false?"":null,onchange:function(){fam("op",{op:"wkOn",on:this.checked}).then(function(j){FS=j;toast(j.wkOn?"🔔 הסיכום יגיע במוצאי שבת":"הסיכום השבועי כבוי")})}}),el("span",{text:"📊 סיכום שבועי לטלפון במוצאי שבת (למי שהפעיל התראות בזמן מסך)"})])])}
`;
