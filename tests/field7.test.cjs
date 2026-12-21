'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
for(const f of ['field7','lessons','field-guide','orders','guard'])require('../public/'+f+'.js');
const {adjudicate,classes,splitVisible}=Field7;
const model=require('../public/vision/field-v7.json');
const dict=set=>Object.fromEntries(classes.map(k=>[k,set[k]??(1-Object.values(set).reduce((a,b)=>a+b,0))/(classes.length-Object.keys(set).length)]));
const R=(p,q=p)=>({p:dict(p),q:dict(q)});
const U=(first,second,caution=null)=>Object.freeze({tag:'unsure',first,second,caution});
const box={x:.1,y:.1,w:.3,h:.3};
test('Claude | both regional heads need the same winner',()=>{
 const r=adjudicate(U('peel','stain'),R({peel:.6},{peel:.55}),[],[]);
 assert.deepEqual([r.tag,r.second,r.rule,r.duel],['peel','stain','resolved',null]);
 assert.equal(adjudicate(U('peel','stain'),R({peel:.6},{peel:.4}),[],[]).duel.reason,'weak');
 assert.equal(adjudicate(U('control','peel'),R({control:.7}),[],[]).tag,'unsure');
 assert.equal(adjudicate(U('peel','stain'),null,[],[]).tag,'unsure');
 assert.equal(adjudicate(U('peel','stain'),R({peel:.5,stain:.5}),[],[]).tag,'unsure');
 assert.equal(adjudicate(null).rule,'bad-base');
});
test('Claude | reversed specialist pair can veto',()=>{
 const r=adjudicate(U('peel','stain'),R({peel:.6}),[{a:'stain',b:'peel',probA:.9}],[]);
 assert.deepEqual([r.tag,r.duel.reason],['unsure','veto']);assert.ok(Math.abs(r.duel.probA-.1)<1e-10);
});
test('Claude | retain losing caution and freeze if it would erase another one',()=>{
 const r=adjudicate(U('peel','spall'),R({peel:.6}),[],[]);
 assert.deepEqual([r.tag,r.caution],['peel','spall']);
 const v=adjudicate(U('peel','spall','ceiling'),R({peel:.6}),[],[]);
 assert.deepEqual([v.tag,v.caution,v.duel.reason],['unsure','ceiling','risk-slot']);
});
test('Claude | only three distinct valid boxes, secondary risk explicitly reviewed',()=>{
 const regs=[{key:'peel',box,score:.9},{key:'peel',box,score:.8},{key:'control',box,score:.95},{key:'spall',box,score:.7},{key:'stain',box:{...box,x:.9},score:.6},{key:'mold',box,score:.5},{key:'crack',box,score:.4}];
 const r=adjudicate(U('peel','stain'),R({peel:.6}),[],regs);
 assert.deepEqual(r.findings.map(f=>[f.key,f.status,f.review]),[['peel','matches-tag',false],['spall','suspected',true],['mold','suspected',false]]);
 assert.equal(r.caution,null);
});
test('Claude | conflict between global label and stronger localized evidence',()=>{
 const m=value=>({value,low:.3,high:.6,call:.65});
 const b={tag:'crack',first:'crack',second:'stain'},h={stain:.8};
 const run=(a,y)=>splitVisible(b,{crack:m(a),stain:m(y)},h,[]);
 assert.equal(run(.2,.8).tag,'stain');assert.deepEqual(run(.7,.8).also,['stain']);
 assert.equal(run(.45,.8).split,'ambiguous');assert.equal(run(NaN,.8).split,'skip');
 assert.equal(splitVisible({...b,caution:'spall'},{crack:m(.2),stain:m(.8)},h,[]).tag,'crack');
 assert.equal(splitVisible(b,{crack:m(.1),spall:m(.9)},h,[]).split,'keep');
});
test('D7 weights and heatmaps reject invalid inputs',()=>{
 const x=new Float32Array(1536),t=new Float32Array(257*384);
 const z=Field7.read(x,t,model);
 assert.equal(z.maps.length,12);assert.equal(z.pairs.length,16);
 assert.ok(z.maps.every(r=>Field7.validBox(r.box)));
 assert.throws(()=>Field7.read(x,t.slice(3),model));t[1]=NaN;assert.throws(()=>Field7.read(x,t,model));
});
test('Every electrical, glass and immediate hazard stays on its initial route',()=>{
 for(const tag of ['burn','glass','socket','window','panel','pump','hvac','retake','fire']){
  const b=Object.freeze({tag,first:tag});
  assert.equal(Field7.apply(b,R({peel:.9}),{}),b);
 }
});
test('Any prior visual warning survives the full arbitration layer',()=>{
 const z=Field7.read(new Float32Array(1536),new Float32Array(257*384),model);
 for(const tag of ['ceiling','spall','glass','burn'])for(const b of [{tag,first:tag},U('peel',tag),U(tag,'peel'),U('peel','stain',tag)]){
  const a=Field7.apply(b,R({peel:.95}),z);
  assert.ok(Guard.assessment({scan:a}).level>=Guard.assessment({scan:b}).level);
  if(b.caution)assert.equal(a.caution,b.caution);
 }
});
const vec=t=>Lessons.encode(Float32Array.from({length:768},(_,i)=>Math.sin(i+t)));
const example={id:'a',scan:{vec:vec(0),lesson:{tags:['peel','stain'],at:10,note:'فحص فعلي'}}};
test('Local examples need field confirmation, exclude self, deleted and identical photos',()=>{
 assert.equal(Lessons.predict(vec(0),[example]),null);
 assert.equal(Lessons.predict(vec(.4),[example],'a'),null);
 assert.equal(Lessons.predict(vec(.4),[{...example,trashed:true}]),null);
 assert.equal(Lessons.predict(vec(.4),[{scan:{vec:vec(0),confirmed:'فقط'}}]),null);
 assert.equal(Lessons.predict(vec(2),[example]),null);
 assert.deepEqual(Lessons.predict(vec(.4),[example]).tags,['peel','stain']);
});
test('Nearby reference image can suppress a superficial match across the same material',()=>{
 const x=structuredClone(example);x.scan.lesson.comparison=vec(.43);
 assert.equal(Lessons.predict(vec(.4),[x]),null);
 assert.equal(Lessons.valid({...x.scan,vec:'invalid'}),false);
 assert.equal(Lessons.valid({...x.scan,findings:[{key:'peel',box:{...box,w:1}}]}),false);
 x.scan.lesson.tags=['spall'];assert.ok(Guard.assessment(x).level>=2);
});

// Acceptance cases from Claude, wired to the actual worker output contract.
test('Release | out-of-domain runner up cannot become a definitive diagnosis',()=>{
 const strong={...R({honeycomb:.9}),valid:true};
 const raw=Field7.read(new Float32Array(1536),new Float32Array(257*384),model);
 raw.whole.honeycomb=.99;raw.maps.find(x=>x.key==='honeycomb').value=.95;
 for(const b of [U('rebar','honeycomb'),{tag:'conflict',first:'honeycomb',second:'formwork',caution:null},U('formwork','honeycomb','spall'),
  {tag:'ceiling',first:'ceiling',second:'peel',caution:null},{tag:'glass',first:'glass',second:null,caution:'spall'},{tag:'burn',first:'burn',second:null,caution:null}]){
   const r=Field7.apply(Object.freeze(b),strong,raw);
   assert.equal(r.tag,b.tag);assert.equal(r.caution,b.caution);
   assert.ok(!r.findings||r.findings.every(f=>f.status!=='confirmed'));
 }
});
