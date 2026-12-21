'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
require('../public/visual-core.js');
require('../public/field-guide.js');
require('../public/flow.js');require('../public/guard.js');
const {Guide,VisualCore,Flow}=globalThis;
const pathTo=name=>path.join(__dirname,'../public',name);
const file=name=>fs.readFileSync(pathTo(name),'utf8');
const ctx={Guard:globalThis.Guard,VisualCore,Flow,Guide,E:x=>x};
const S=vm.runInNewContext(file('scan.js')+'\nScan;',ctx);
const DB=vm.runInNewContext(file('store.js')+'\nDB;',ctx);
const {profiles:P}=Guide;
test('each supported work item and sign has field guidance, scope and two observations',()=>{
 assert.deepEqual(Object.keys(P).sort(),[...VisualCore.LABELS].sort());
 for(const [kind,n] of Object.entries({element:22,sign:14,control:2}))assert.equal(Object.values(P).filter(p=>p.kind===kind).length,n);
 for(const [tag,p] of Object.entries(P)){
  assert.ok(Guide.sources[p.src]?.url.startsWith('https://'));
  assert.equal(S.explain(tag),p.name);
  assert.ok(p.action&&p.limit&&p.group);
  assert.ok(S.advice({tag}));
  if(p.kind==='control')continue;
  assert.ok(p.question&&S.catalog().includes(p.name));
  for(const a of ['a','b']){
   const s={tag,answer:a};assert.equal(S.advice(s),p.options[a][1]);
   assert.ok(S.summary(s).includes(p.options[a][0]));
  }
 }
 assert.equal(S.refs().match(/<a /g).length,12);
});
test('direct hazard and electrical/water warnings persist across changes',()=>{
 for(const tag of VisualCore.LABELS)assert.match(S.advice({tag,danger:true,activeWater:true}),/999/);
 assert.match(S.advice({tag:'socket',manual:'burn',answer:'a',activeWater:true}),/999/);
 assert.match(S.advice({tag:'stain',whole:{tag:'panel'},activeWater:true}),/كهربائي/);
 assert.match(S.advice({tag:'conflict',first:'window',second:'glass'}),/ابتعد/);
 assert.match(S.summary({tag:'window',second:'glass'}),/كسر الزجاج/);
 assert.match(S.summary({tag:'socket',checked:true}),/الاحتراق/);
 assert.match(S.summary({tag:'crack',answer:'growing',version:'D1'}),/إنشائيًا عاجلًا/);
 assert.match(S.summary({tag:'stain',answer:'rain',version:'D1'}),/عقب المطر/);
});
test('records keep full image, crop, machine output and user labels distinct',()=>{
 const t=S.summary({tag:'glass',first:'glass',whole:{tag:'window'},focus:{x:0,y:0,w:.5,h:.5},manual:'door',answer:'b',confirmed:'اختبار'});
 for(const term of ['الصورة العامة','فحص الجزء المحدد',P.window.name,P.glass.name,P.door.name,'اختبار'])assert.ok(t.includes(term));
});
test('backups allow older records and validate new labels, flags and geometry',()=>{
 const valid=scan=>DB.validate({format:'daftar-field-1',book:{sites:['تجربة'],entries:[Flow.fresh({id:'a',site:'تجربة',place:'',title:'test',kind:'site',before:'data:image/jpeg;base64,AA==',scan})]}});
 for(const tag of VisualCore.LABELS)assert.equal(valid({tag}),true);
 assert.ok(valid({version:'D1',tag:'unsure',first:'crack',second:'peel'}));
 const record={tag:'rebar',manual:'spall',whole:{tag:'formwork'},focus:{x:.4,y:0,w:.6,h:.8},danger:false};
 assert.ok(valid(record));
 for(const bad of [{tag:'junk'},{danger:1},{manual:'✗'},{whole:null},{whole:{tag:'bad'}},{focus:{x:1,y:0,w:.5,h:.8}},{focus:{x:0,y:0,w:0,h:.2}}])assert.equal(valid({...record,...bad}),false);
});
test('published tree excludes benchmark files and old model weights',()=>{
 assert.ok(!fs.existsSync(pathTo('field-audit')));
 assert.ok(!fs.existsSync(pathTo('vision/local.json')));
 assert.ok(file('sw.js').includes('field-guide.js'));
});
