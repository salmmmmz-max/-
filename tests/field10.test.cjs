'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
for(const f of ['visual-core','field7','fusion8','field-guide','guard','orders','field10','anchor10','lessons','flow','calc'])require('../public/'+f+'.js');
const box=Object.freeze({x:0,y:.25,w:.45,h:.5});
const score=(k,z=1.6)=>Object.fromEntries(Fusion8.labels.map(x=>[x,x===k?z:-2]));
const crop=k=>({scores:score(k),box});
const s=Object.freeze({tag:'unsure',first:'crack',second:'masonry',version:'D10'});
test('New surface matrix rejects malformed rows and channels',()=>{
 const m=require('../public/vision/field10.json'),x=Array(1536).fill(.1),c=Array(512).fill(.1);
 assert.deepEqual(Field10.read(x,c,m),Field10.read(x,c.map(y=>2*y),m));
 assert.throws(()=>Field10.read(x,c,{...m,version:'D9'}));
 assert.throws(()=>Field10.read(x,c,{...m,W:Array(m.labels.length).fill([])}));
 assert.throws(()=>Field10.read(x,c.map(()=>0),m));
 assert.throws(()=>Field10.read(x.map(()=>Infinity),c,m));
});
test('Reject damaged crop evidence or manual, hazard and retake overrides',()=>{
 for(const r of [[{}],[{scores:score('crack'),box:{...box,w:1.2}}],[crop('peel'),crop('peel'),crop('peel')],[{scores:{},box}]]){
  assert.equal(Anchor10.attach(s,r),s);
 }
 for(const o of [{manual:'door'},{answer:'a'},{danger:true},{retake:true},{marks:['crack.a']},{first:'pump'},{tag:'glass'},{second:'panel'},{first:'ceiling'},{tag:'conflict'},{tag:'spall'}]){
  const b={...s,...o};
  assert.equal(Anchor10.attach(Field10.apply(b,score('peel')),[crop('peel')]),b);
  assert.equal(Field10.needs(b,score('peel')),false);
 }
});
test('Full frame and detail agreement yields a reviewable region',()=>{
 const b=Anchor10.attach(Field10.apply(s,score('crack')),[crop('crack')]);
 assert.equal(b.tag,'crack');assert.equal(b.rule,'d10-field');assert.deepEqual(b.findings[0].box,box);assert.equal(b.findings[0].fromCrop,true);assert.equal(Lessons.valid(b),true);
 assert.equal(Field10.apply(s,{...score('control',.45),crack:.1},[]).tag,'unsure');
 assert.equal(Anchor10.attach(Field10.apply(s,{...score('control',.45),crack:.1}),[crop('crack')]).tag,'unsure');
});
test('A control vote cannot dismiss active hazards',()=>{
 const b={...s,tag:'peel',caution:'spall'};
 assert.equal(Field10.apply(b,score('control')),b);
 assert.equal(Field10.apply({...s,tag:'peel'},score('control')).tag,'unsure');
});
test('Automatic detail finding never drops a prior warning or changes its trade',()=>{
 for(const first of VisualCore.LABELS)for(const second of VisualCore.LABELS)for(const tag of [first,'unsure']){
  const b={tag,first,second,version:'D10'};
  for(const key of ['peel','crack','control','spall','ceiling']){
   const decision=Field10.apply(b,score(key));
   const next=Anchor10.attach(decision,[crop(key)]);
   assert.equal(next.tag,decision.tag);
   for(const activeWater of [false,true]){
    const f=s=>Guard.assessment({scan:{...s,activeWater}}).level;
    assert.ok(f(next)>=f(b),JSON.stringify({b,next}));
    if(f(b)===1)assert.equal(Guard.order({scan:next}).task,Guard.order({scan:b}).task);
   }
  }
 }
});
test('Saved D10 reports validate one or two distinct source crops',()=>{
 const {Flow,VisualCore,Q,Guard,Lessons}=globalThis;
 const db=vm.runInNewContext(fs.readFileSync(__dirname+'/../public/store.js','utf8')+'\nDB;',{Flow,VisualCore,Q,Guard,Lessons});
 const valid=(zoom,version='D10')=>db.validate({format:'daftar-field-1',book:{entries:[],sites:[]},draft:{site:'',kind:'tool',title:'فحص',before:'data:image/jpeg;base64,AA==',scan:{tag:'crack',zoom,version}}});
 assert.equal(valid([box]),true);assert.equal(valid([box,{...box,x:.5}]),true);
 assert.equal(valid([box],'D9.1'),false);assert.equal(valid([{...box,x:.7}]),false);assert.equal(valid([]),false);
});

test('Malformed parts cannot be used to frame a real diagnosis',()=>{
 const b={tag:'peel',first:'peel'};
 for(const parts of [[{}],[{scores:score('peel'),box:{...box,w:1.2}}],[crop('peel'),crop('peel'),crop('peel')],[{scores:{},box}]]){
  assert.equal(Anchor10.attach(b,parts),b);
 }
});
test('A crop never replaces a diagnosis or displaces a warning',()=>{
 const b={tag:'peel',first:'peel',version:'D10',caution:'spall',findings:[{key:'spall',risk:true,box}]};
 const next=Anchor10.attach(b,[crop('crack')]);assert.equal(next,b);
 const hit=Anchor10.attach(b,[crop('peel')]);assert.deepEqual(hit.findings[0],b.findings[0]);
 assert.equal(hit.findings.length,2);assert.equal(hit.tag,'peel');
 assert.equal(Guard.order({scan:hit}).task,Guard.order({scan:b}).task);
});
