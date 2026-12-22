"use strict";
// Run from the package root with node --test tests/flow.test.cjs
const test = require("node:test");
const assert = require("node:assert/strict");
require("../public/flow.js");
const { fresh, move, missed, methods } = globalThis.Flow;
const start = 1797753600000;
const make = () => fresh({place:"مبنى ب، فصل ٣",before:"original-photo"}, start);
const assignment = {type:"assign",who:"فني ١",criterion:"اجتياز فحص الموقع",due:"2026-12-24"};
const hidden = {...assignment,hidden:true,point:"فحص الوصلات وهي مكشوفة"};
const proof = {type:"proof",outcome:"pass",seen:true,result:"تم الفحص بالموقع"};
const cover = {type:"cover"}, submit = {type:"submit",coverState:"covered"}, accept = {type:"accept",confirm:true};
const alternative = {...accept,method:methods[0],pass:true,retestDate:"2026-12-20",retestResult:"الضغط ثابت",reference:"تقرير ١٢، النتيجة مطابقة"};
const sendBack = {type:"return",reason:"إعادة تنفيذ الجزء غير المطابق",due:"2026-12-27"};
const reopen = {type:"reopen",reason:"تكررت الملاحظة بعد الاستلام"};
function step(previous,action,at=previous.updated+1000){
  const saved = JSON.stringify(previous);
  const r = move(previous,action,at);
  assert.equal(r.ok,true,action.type+" "+(r.error||""));
  assert.equal(JSON.stringify(previous),saved,"successful move changed its input");
  assert.notEqual(r.item,previous);
  assert.equal(r.item.updated,at);
  assert.equal(r.item.history.length,previous.history.length+1);
  assert.deepEqual(r.item.history.slice(0,-1),previous.history);
  assert.equal(r.item.history.at(-1).at,at);
  assert.ok(r.item.history.at(-1).text.trim());
  return r.item;
}
function refuse(previous,action,at=previous.updated+1000){
  const saved = JSON.stringify(previous);
  const r = move(previous,action,at);
  assert.equal(r.ok,false,previous.state+" should reject "+action.type);
  assert.match(r.error,/[\u0621-\u064a]/);
  assert.equal(r.item,undefined);
  assert.equal(JSON.stringify(previous),saved,"refused move changed its input");
}
const path = (...actions) => actions.reduce((b,a)=>step(b,a),make());

test("open capture needs a location, assignee, criterion and, if hidden, an inspection point before assignment",()=>{
  const item = make();
  assert.equal(item.state,"open");
  assert.equal(item.created,start);
  assert.equal(item.cycle,1);
  assert.deepEqual(item.items,[]);
  assert.equal(item.history.length,1);
  refuse(fresh({place:"  "},start),assignment);
  for(const a of [{...assignment,who:" "},{...assignment,criterion:"\n "},{...hidden,point:""}]) refuse(item,a);
  const b = step(item,hidden);
  assert.equal(b.state,"assigned");
  assert.equal(b.who,hidden.who);
  assert.equal(b.criterion,hidden.criterion);
  assert.equal(b.point,hidden.point);
  assert.equal(b.due,hidden.due);
});

test("ordinary completion awaits inspection and cannot silently close the job",()=>{
  const a = path(assignment);
  refuse(a,proof);
  refuse(a,cover);
  const s = step(a,submit);
  assert.equal(s.state,"submitted");
  assert.equal(missed(s),false);
  refuse(s,{type:"accept"});
  const c = step({...s,after:"after-photo"},{...accept,note:"مطابق"});
  assert.equal(c.state,"accepted");
  assert.equal(c.closed,c.updated);
  assert.equal(c.alt,"");
  assert.equal(c.review,"مطابق");
  assert.equal(c.history.at(-1).photo,"after-photo");
});

test("a passing hidden inspection requires a recorded result, before cover only",()=>{
  const a = path(hidden);
  for(const bad of [{...proof,seen:false},{...proof,result:"   "},{type:"proof",seen:true,live:" "},
    {type:"proof",live:"late-photo",seen:false}]) refuse(a,bad);
  for(const inspection of [proof,{...proof,live:"live-photo"}]){
    const inspected = step(a,inspection);
    assert.equal(inspected.proof.at,inspected.updated);
    assert.equal(inspected.proof.photo,inspection.live||"");
    assert.equal(inspected.proof.result,inspection.result||"");
    const sealed = step(inspected,cover);
    assert.equal(missed(sealed),false);
    refuse(sealed,proof);
    refuse(sealed,cover);
    const done = step(sealed,submit);
    assert.equal(done.covered,sealed.covered);
    assert.equal(missed(done),false);
    assert.equal(step(done,accept).state,"accepted");
  }
  const implicit = path(hidden,proof,{...submit,coverState:"visible"});
  assert.equal(implicit.covered,0);
  assert.equal(missed(implicit),false);
  assert.equal(step(implicit,accept).state,"accepted");
});

test("missing evidence stays missing after confirmed cover, regardless of an after photo",()=>{
  const sealed = path(hidden,cover);
  assert.equal(missed(sealed),true);
  refuse(sealed,proof);
  refuse(sealed,{type:"proof",seen:true,live:"post-cover-photo"});
  for(const done of [step(sealed,submit),path(hidden,submit)]){
    assert.equal(done.state,"submitted");
    assert.equal(missed(done),true);
    assert.equal(missed({...done,proof:{at:done.covered+1,photo:"late"}}),true);
    assert.equal(missed({...done,proof:{at:done.covered-1,result:"  "}}),true);
    refuse(done,proof);
    refuse(done,cover);
    refuse({...done,after:"photo taken later"},accept);
    refuse(done,{...accept,note:"تم"});
  }
});

test("a missed inspection requires a recognized method, reference and confirmed pass after submission",()=>{
  const s = path(hidden,submit);
  refuse(s,alternative,s.submitted);
  for(const absent of [{method:"طريقة غير معتمدة"},{method:null},{reference:"\t"},{pass:false},{confirm:false}])
    refuse(s,{...alternative,...absent});
  assert.ok(methods.length>0);
  for(const method of methods){
    const c = step(s,{...alternative,method});
    assert.equal(c.state,"accepted");
    assert.equal(c.alt,method);
    assert.equal(c.reference,alternative.reference);
    assert.equal(c.history.at(-1).text.includes(method),true);
    assert.equal(c.proof,null,"alternative must not fabricate original evidence");
  }
});

test("return keeps assignee and condition, requires a fresh inspection and preserves earlier evidence in history",()=>{
  const s = {...path(hidden,{...proof,live:"first-inspection"},cover,submit),after:"first-finish"};
  refuse(s,{type:"return",reason:" "});
  const b = step(s,sendBack);
  assert.equal(b.state,"assigned");
  assert.equal(b.cycle,2);
  assert.equal(b.who,s.who);
  assert.equal(b.criterion,s.criterion);
  assert.equal(b.hidden,true);
  assert.equal(b.point,s.point);
  assert.equal(b.reason,sendBack.reason);
  assert.equal(b.due,sendBack.due);
  assert.equal(b.proof,null);
  assert.equal(b.covered,s.covered);assert.ok(!b.submitted&&!b.after);
  assert.equal(b.history.at(-1).photo,"first-finish");
  assert.ok(b.history.some(e=>e.photo==="first-inspection"));
  refuse(step(b,submit),accept);
  refuse(b,proof);assert.equal(step(step(b,submit),alternative).state,"accepted");
});

test("reopening resets sign-off, carries over the latest image, and allows a different next scope",()=>{
  const done = {...path(hidden,submit),after:"latest-photo"};
  const c = step(done,{...alternative,note:"تم الاستلام"});
  refuse(c,{type:"reopen",reason:" "});
  const b = step(c,reopen);
  assert.equal(b.state,"open");
  assert.equal(b.cycle,2);
  assert.equal(b.before,"latest-photo");
  assert.equal(b.reason,reopen.reason);
  assert.equal(b.created,start);
  for(const key of ["after","who","criterion","point","hidden","proof","covered","closed","submitted","alt","reference","review"])
    assert.ok(!b[key],key+" from previous cycle must be cleared");
  assert.equal(step(step(step(b,assignment),submit),accept).state,"accepted");
  assert.equal(step(path(assignment,submit,accept),reopen).before,"original-photo");
});

test("skip, duplicate, out-of-order, unknown and clock-regression actions do not write history",()=>{
  const items = [make(),path(hidden),path(hidden,proof,cover,submit),path(hidden,proof,cover,submit,accept)];
  const allowed = {open:["assign"],assigned:["proof","cover","submit"],submitted:["accept","return"],accepted:["reopen"]};
  for(const item of items){
    for(const action of [hidden,proof,cover,submit,accept,sendBack,reopen,{type:"bogus"}]){
      if(!allowed[item.state].includes(action.type)) refuse(item,action);
      refuse(item,action,item.updated-1);
    }
  }
});

test("completion is independent of concealment, including late clarification",()=>{
 const a=path(hidden);
 refuse(a,{type:"submit"});
 const waiting=step(a,{type:"submit",coverState:"unknown"});
 assert.equal(waiting.covered,0);
 assert.equal(missed(waiting),false);
 refuse(waiting,alternative);
 const shown=step(waiting,{type:"visible"});
 refuse(shown,accept);
 const documented=step(shown,proof);
 assert.equal(documented.state,"submitted");
 assert.equal(step(documented,accept).covered,0);
 const late=step(waiting,cover);
 refuse(late,proof);
 refuse(late,accept);
 assert.ok(step(late,alternative).alt);
});
test("original image stays in history on recurrence",()=>{
 const b=step({...path(assignment,submit),after:"later"},accept);
 const n=step(b,reopen);
 assert.equal(n.before,"later");
 assert.ok(n.history.some(e=>e.photo==="original-photo"));
});

test("failed, pending and legacy before-cover evidence never authorize acceptance",()=>{
 for(const outcome of ['fail','pending']){
  const failed=path(hidden,{...proof,outcome,result:'فشل اختبار الضغط'});
  assert.ok(Flow.proofPresent(failed));assert.equal(Flow.proofValid(failed),false);
  const submitted=step(step(failed,cover),submit);
  assert.ok(missed(submitted));refuse(submitted,{...accept,note:'خلص'});
  const retry=step(submitted,sendBack);assert.equal(retry.covered,submitted.covered);
  assert.ok(retry.history.some(x=>x.text.includes('فشل اختبار الضغط')));
  const reported=step(retry,submit);
  refuse(reported,{...alternative,retestDate:''});
  assert.equal(step(reported,alternative).state,'accepted');
 }
 const acceptedInOldCode=path(hidden,proof,cover,submit);
 delete acceptedInOldCode.proof.outcome;
 assert.ok(Flow.proofPresent(acceptedInOldCode));refuse(acceptedInOldCode,accept);
});
