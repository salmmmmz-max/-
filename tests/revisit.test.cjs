'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs');
for(const file of ['field-guide','orders','guard','calc','flow','revisit'])require('../public/'+file+'.js');
const norm=s=>String(s||'').trim().toLowerCase().replace(/[أإآ]/g,'ا').replace(/[٠-٩۰-۹]/g,c=>c.charCodeAt(0)%16).replace(/\s+/g,' ');
const entry=(id,tag='stain',time=10)=>Flow.fresh({id,scan:{tag},site:'أبراج',place:'قاعة ٢',kind:Guide.profiles[tag]?.work},time);
const now=entry('now','stain',100);
const old={...entry('a'),state:'accepted',closed:60,inspectionResult:'<old>'};
test('only same normalized site and place, preceding local records, excluding trash and self',()=>{
 const a={...old,site:'ابراج',place:'قاعة   2'};
 const excluded=[{site:'غير'},{place:'قاعة ٣'},{id:'now'},{trashed:100},{importedFrom:'x'},{created:110}].map(x=>({...old,...x}));
 assert.deepEqual(Revisit.history(now,[a,...excluded],norm),[a]);
 assert.deepEqual(Revisit.history({...now,place:''},[a],norm),[]);
 assert.deepEqual(Revisit.history({...now,importedFrom:'x'},[a],norm),[]);
});
test('latest prior acceptance takes precedence, never infers a return before acceptance',()=>{
 const newer={...old,id:'b',closed:80},open=entry('other','stain',90);
 assert.equal(Revisit.match(now,[open,newer,old,{...old,closed:111}]).entry,newer);
 assert.equal(Revisit.match(now,[open,{...old,closed:111}]).entry,open);
 assert.equal(Revisit.match(now,[entry('no','mold')]),null);
});
test('suppress elements, rejected recognition, clearance and unresolved labels, honor corrections and observations',()=>{
 for(const tag of ['tile','socket','unsure','conflict','unrelated'])assert.deepEqual(Revisit.signals(entry('z',tag)),[]);
 for(const verdict of ['partial','wrong','unclear'])assert.equal(Revisit.match(now,[{...old,verdict}]),null);
 assert.equal(Revisit.match(now,[{...old,scan:{tag:'stain',clearKey:'stain'}}]),null);
 assert.ok(Revisit.match(now,[{...old,scan:{tag:'mold',manual:'stain'},verdict:'wrong'}]));
 const b=entry('z','socket');Guard.toggle(b.scan,'socket.x2');
 assert.equal(Revisit.signals(b)[0][0],'burn');
 assert.equal(Revisit.plan(b),'');
});
test('routes to supported calculators only when appropriate, including manual overrides',()=>{
 for(const [tag,kind] of [['peel','paint'],['pipe','length'],['crack','length'],['stain','area'],['tile','tile'],['brokenTile','tile']]){
  const m=Revisit.measure(entry('z',tag));assert.equal(m.kind,kind);assert.ok(m.suggested&&Flow.types[kind]);
 }
 assert.equal(Revisit.measure({...now,scan:{tag:'stain',manual:'peel'}}).kind,'paint');
 for(const b of [entry('x','glass'),{...now,scan:{tag:'peel',activeWater:true}},{...now,scan:{tag:'peel',danger:true}},{...now,kind:'tile'}])assert.ok(!Revisit.measure(b).suggested);
});
const paint={kind:'paint',rows:[{l:'٥',w:'٣',n:2,subtract:2}],coats:2,waste:15,stock:7};
test('net work only, rates in Arabic digits, guarded errors, production hours and fixed time',()=>{
 const hours=Revisit.hours(paint,'٧');assert.equal(hours,4);
 assert.equal(Q.crew({hours,workers:2,fixed:1,day:8}).total,3);
 assert.equal(Revisit.hours({kind:'length',rows:[{l:1}]},3),.34);
 for(const speed of [0,'','-٢','?',Infinity])assert.equal(Revisit.hours(paint,speed),null);
 assert.equal(Revisit.hours({},3),null);
});
test('safe rendering, accepted evidence and previous photo comparison, guarded task proposal',()=>{
 const a={...old,after:'then',before:'earlier'},b={...now,before:'current'};
 const ctx={Guide,Guard,Q,Flow,norm,day:String,all:()=>[a],E:v=>String(v).replaceAll('<','&lt;'),btn:x=>x,Lens:{compare:(x,y)=>x+' '+y}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../public/revisit.js'),'utf8'),ctx);
 const r=ctx.Revisit,html=r.notice(b,[a]);
 assert.ok(html.includes('&lt;old>')&&!html.includes('<old>'));
 assert.equal(r.compareVisit(b,'a'),'then current');
 assert.equal(r.compareVisit(b,'b'),undefined);
 assert.equal(r.compareVisit({...b,alertText:'risk'},'a'),undefined);
 assert.ok(r.plan(b).includes(Guard.order(b).criterion));
 assert.equal(r.plan(a),'');
 assert.equal(r.rateForm({items:[{}]}),'');
});
test('ambiguous takeoff and productivity cannot produce hours in the shared engine',()=>{
 if(!Q.ambiguous)return;
 const pipe=l=>({kind:'length',rows:[{l}]});
 for(const raw of ['1,250','١،٢٥٠','۱,۲۵۰']){
  const q=pipe(raw);
  assert.equal(Revisit.hours(q,1),null);
  assert.equal(q.rows[0].l,raw);
  assert.equal(Revisit.hours(pipe('1250'),raw),null);
 }
 for(const [l,rate,h] of [['1250','1',1250],['١٢٥٠','١٢٥٠',1],['١٫٢٥','1',1.25],['1250','1.25',1000]])
  assert.equal(Revisit.hours(pipe(l),rate),h);
});
