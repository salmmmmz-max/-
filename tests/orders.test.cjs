'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../public/field-guide.js');
require('../public/orders.js');
const {Guide,Orders}=globalThis;
test('36 domain suggestions with short editable task, evidence and optional hold point',()=>{
 const fallback=Orders.get();
 assert.ok(Object.isFrozen(Orders));
 const entries=Object.entries(Guide.profiles).filter(([,p])=>p.kind!=='control');
 assert.equal(entries.length,36);
 for(const [tag] of entries){
  const base=Orders.get({tag});
  assert.notDeepEqual(base,fallback,tag);
  for(const answer of ['','a','b']){
   const r=Orders.get({tag,answer});
   assert.deepEqual(Object.keys(r).sort(),['criterion','point','task']);
   for(const t of Object.values(r)){
    assert.equal(typeof t,'string');
    assert.ok(t.length<145,tag);
    assert.doesNotMatch(t,/[:;؛]/u);
   }
   assert.ok(r.task&&r.criterion);
   if(answer)assert.notEqual(r.task,base.task,tag);
   assert.deepEqual(Orders.get({tag:'conflict',manual:tag,answer}),r);
  }
  assert.notEqual(Orders.get({tag,answer:'a'}).task,Orders.get({tag,answer:'b'}).task);
  base.task='تحرير';
  assert.notEqual(Orders.get({tag}).task,base.task);
 }
});
test('unsure and out of scope requests stay generic unless user selects a subject',()=>{
 for(const tag of ['other','unrelated','retake','conflict','unsure','unknown','constructor','__proto__']){
  assert.deepEqual(Orders.get({tag,first:'pipe',second:'drain'}),Orders.get(null));
  assert.deepEqual(Orders.get({tag,manual:'pipe'}),Orders.get({tag:'pipe'}));
 }
});
test('explicit danger overrides all recommendations and disallows hidden works suggestions',()=>{
 for(const tag of Object.keys(Guide.profiles)){
  const r=Orders.get({tag,answer:'b',danger:true,activeWater:true,first:'panel'});
  assert.match(r.task,/999/);assert.equal(r.point,'');
 }
 assert.match(Orders.get({tag:'burn',answer:'a'}).task,/999/);
 for(const k of ['socket','panel','pump','burn','hvac']){
  assert.match(Orders.get({tag:'stain',activeWater:true,whole:{tag:k}}).task,/كهربائي/);
 }
});
test('stage changes and old field observations direct different inspections',()=>{
 assert.match(Orders.get({tag:'spall',answer:'b'}).point,/الصب/);
 assert.match(Orders.get({tag:'rebar',answer:'b'}).point,/ترميم/);
 assert.match(Orders.get({tag:'crack',answer:'growing'}).task,/عاجل/);
 assert.match(Orders.get({tag:'stain',answer:'ac'}).task,/التكييف/);
 assert.match(Orders.get({tag:'formwork',answer:'b'}).criterion,/المقاومة/);
});
