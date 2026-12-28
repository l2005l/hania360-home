import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const src = fs.readFileSync(new URL("../check/check.html", import.meta.url), "utf8");
const page = fs.readFileSync(new URL("../check/page.js", import.meta.url), "utf8");
const embedded = JSON.parse(page.slice(page.indexOf("export default ") + 15, page.indexOf(";\nexport const FILES =")));
assert.ok(embedded.includes(src.slice(src.indexOf("<style>"))), "generated app must include the exact changed source");
const start = src.indexOf("  var INSP =");
const end = src.indexOf("  function openInspect", start);
const shareStart = src.indexOf("  function inspText", end);
const shareEnd = src.indexOf("  function printReport", shareStart);
const context = vm.createContext({fmtPlate: () => "TEST", num: String});
vm.runInContext(src.slice(start,end) + src.slice(shareStart,shareEnd), context);
const {INSP,INSP_LABELS,INSP_CRITICAL,inspScore,inspVerdict,inspCriticalDetails,inspText} = context;
const all = Object.fromEntries(INSP.flatMap(c=>c.i.map((_, k)=>[c.id+k,1])));
const inspect = (overrides) => ({s:{...all,...overrides}, c:{}, n:{}});
test("all passes remains 100/100 and green", () => {
  const sc=inspScore(inspect({}));
  assert.equal(sc.score,100); assert.equal(sc.cert,100); assert.equal(inspVerdict(sc)[0],"ok");
  assert.equal(inspCriticalDetails(sc).length,0);
});
test("critical failure prevents green despite the unchanged high score", () => {
  for (const [key,score,label] of [["brk0",95,"דוושת בלם"],["doc2",97,"שעבוד/עיקול"],["eng3",95,"נורות אזהרה בלוח"]]) {
    const o=inspect({[key]:3});const sc=inspScore(o);
    assert.equal(sc.score,score);assert.equal(sc.cert,100);assert.equal(inspVerdict(sc)[0],"bad");
    assert.ok(inspCriticalDetails(sc).includes("לא תקין: "+label));
    const share=inspText("TEST","בדיקה",o); assert.ok(share.includes("לא תקין: "+label)); assert.ok(!share.includes("נראה טוב"));
    assert.ok(share.indexOf("נמצא ליקוי קריטי")<share.indexOf("ציון:"));
  }
});
test("every critical suspect and missing check remains distinct and prevents green", () => {
  for (const key of INSP_CRITICAL) {
    const suspect=inspScore(inspect({[key]:2}));assert.equal(inspVerdict(suspect)[0],"warn");assert.equal(suspect.criticalWarn.length,1);
    const unknown=inspScore(inspect({[key]:0}));assert.equal(inspVerdict(unknown)[0],"warn");assert.equal(unknown.criticalUnknown.length,1);
    assert.equal(unknown.criticalBad.length,0);assert.equal(unknown.criticalWarn.length,0);
  }
});
test("failure has precedence over suspect and unknown, with all statuses shown", () => {
  const sc=inspScore(inspect({brk0:3,doc2:2,eng3:0}));
  assert.equal(inspVerdict(sc)[0],"bad");const d=inspCriticalDetails(sc).join("\n");
  assert.match(d,/לא תקין: דוושת בלם/);assert.match(d,/חשד: שעבוד\/עיקול/);assert.match(d,/לא נבדק: נורות אזהרה בלוח/);
});
test("neutral labels cover every item; score still uses original weights", () => {
  for (const c of INSP) assert.equal(INSP_LABELS[c.id].length,c.i.length);
  const sc=inspScore(inspect({bod0:3}));assert.equal(sc.score,97);
  assert.equal(inspVerdict(sc)[0],"ok"); assert.ok(sc.bad.includes("מרווחים בין פאנלים"));
  const blank=inspScore({s:{}});assert.equal(blank.score,null);assert.equal(blank.cert,0);assert.equal(inspVerdict(blank)[0],"warn");
});

test("inspection screen, print report and share button render the same priority ahead of score", () => {
  function el(tag, attrs = {}, children = []) {
    return {tag, attrs:{...attrs}, children:[...children.filter(x=>x!=null)], style:{},
      append(...items){this.children.push(...items.filter(x=>x!=null));},
      replaceChildren(...items){this.children=items;},
      setAttribute(k,v){this.attrs[k]=v;}, addEventListener(){}, remove(){},
    };
  }
  function flatten(e) { return typeof e==="string" ? e : e==null ? "" : [e.attrs?.text,...(e.children||[]).map(flatten)].filter(Boolean).join(" "); }
  function find(e,p) { if(!e || typeof e!=="object")return null; if(p(e))return e; for(const child of e.children||[]){const hit=find(child,p);if(hit)return hit;}return null; }
  const body=el("body"), fakeStorage={};
  const c=vm.createContext({
    el, document:{body,getElementById:()=>null}, window:{print:()=>{}}, setTimeout:()=>{},
    fmtPlate:()=> "TEST", fmtDay:()=> "28.12.2026", num:String,
    ls:(k,v)=>v===undefined?fakeStorage[k]:fakeStorage[k]=v,
  });
  vm.runInContext(src.slice(start,src.indexOf("  // ---- my cars",start)),c);
  fakeStorage["hc.insp.TEST"]=JSON.stringify(inspect({}));
  c.openInspect("TEST","רכב בדיקה",[],[],"");
  const sc=find(body,e=>e.attrs?.class==="sc");
  assert.match(flatten(sc),/נראה טוב.*100/);
  const brake=find(body,e=>e.attrs?.class==="it" && flatten(e).includes("דוושת הבלם"));
  find(brake,e=>e.attrs?.class==="r").attrs.onclick();
  const heading=find(sc,e=>e.attrs?.class==="priority bad");
  assert.match(flatten(heading),/נמצא ליקוי קריטי/);
  assert.ok(flatten(sc).indexOf("נמצא ליקוי קריטי")<flatten(sc).indexOf("95"));
  const share=find(body,e=>e.attrs?.id==="inspWa");share.attrs.onclick.call(share);
  const text=new URL(share.href).searchParams.get("text");
  assert.match(text,/לא תקין: דוושת בלם/);
  assert.ok(text.indexOf("נמצא ליקוי קריטי")<text.indexOf("ציון:"));
  find(body,e=>e.attrs?.text?.includes("דוח להדפסה או PDF")).attrs.onclick();
  const report=find(body,e=>e.attrs?.id==="rep"), pdf=flatten(report);
  assert.match(pdf,/לא תקין: דוושת בלם/);
  assert.ok(pdf.indexOf("נמצא ליקוי קריטי")<pdf.indexOf("95 / 100"));
  assert.doesNotMatch(pdf,/נראה טוב/);
});
