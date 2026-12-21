'use strict';
process.env.TZ='Asia/Qatar';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
for(const name of ['flow','field-guide','guard','round11','field-capture'])require(process.cwd()+'/public/'+name+'.js');
const card=vm.runInNewContext(fs.readFileSync('public/out.js','utf8')+'\ncardText',{Flow,Guard});
const t=Date.parse('2026-12-21T20:59:59Z');
function step(b,a,at){
 const r=Flow.move(b,a,at);
 assert.ok(r.ok,r.error);
 return r.item;
}
const job=step(Flow.fresh({place:'حمام',site:'فيلا',title:'تمديدات'},t-3),
 {type:'assign',hidden:true,point:'الوصلات',criterion:'ثبات الضغط',who:'فني'},t-2);
const report=b=>step(b,{type:'submit',coverState:'covered'},t);
test('D1 Qatar midnight, true calendar and explicit post-report pass',()=>{
 const b=report(job);
 function accept(retestDate,at=t+2000,pass=true){
  return Flow.move(b,{type:'accept',confirm:true,reference:'تقرير',method:Flow.methods[0],retestResult:'ثابت',retestDate,pass},at).ok;
 }
 for(const d of ['2026-12-20','2026-12-23','2026-02-30'])assert.equal(accept(d),false,d);
 assert.equal(accept('2027-02-29',Date.parse('2027-03-01')),false);
 assert.equal(accept('2026-12-21',t+1,false),false);
 assert.equal(accept('2026-12-21',t+1),true);
 assert.equal(accept('2026-12-22',t+1),false);
 assert.equal(accept('2026-12-22'),true);
});
for(const [kind,word] of [['fail','مرفوض'],['pending','معلّق'],['pass','ناجح'],['legacy','قديم'],['absent','دون توثيق']]){
 test('D2 priority and card '+kind,()=>{
  let b=kind==='absent'?job:step(job,{type:'proof',outcome:kind==='legacy'?'pass':kind,seen:true,result:'اختبار'},t-1);
  if(kind==='legacy')delete b.proof.outcome;
  assert.equal(Guard.priority(b,'2026-12-22'),kind==='pass'?7:2);
  const c=report(b);
  assert.equal(Guard.priority(c,'2026-12-22'),kind==='pass'?5:3);
  assert.ok(card(c).includes(word),card(c));
  if(kind!=='absent')assert.ok(!card(c).includes('دون توثيق'));
 });
}
test('D3 mixed sites without separators',()=>{
 for(const text of ['فيلا ١٢، المجلس فيه رطوبة، وفيلا ١٣ السطح فيه تسريب','فيلا 12 المجلس رطوبة وفيلا ۱۳ السطح تسريب','فيلا 12، المجلس رطوبة في فيلا 14']){
  assert.deepEqual(FieldCapture.parse(text),{site:'',items:[],mixed:true});
 }
});
test('D4 tomorrow belongs only to the cover row',()=>{
 for(const day of ['باكر','باجر']){
  const {items}=FieldCapture.parse('فيلا ١٢، المجلس صبغه يتقشر، غرفة ٣ فيها رطوبة، و'+day+' بيغطون تمديدات حمام الدور الأول');
  assert.deepEqual(items.map(i=>i.dateHint),[undefined,undefined,'tomorrow']);
  assert.equal(items[2].place,'حمام الدور الأول');
  assert.ok(items.every(i=>!i.due));
 }
});
test('Print only extra photos attached to this round entry, not historical evidence',()=>{
 const photos=vm.runInNewContext(fs.readFileSync('public/out.js','utf8')+'\nroundPhotos');
 const b={history:[{text:'صورة إضافية من الجولة',photo:'a'},{text:'إرجاع',photo:'private'},{text:'صورة إضافية من الجولة',photo:'b'}]};
 assert.deepEqual(Array.from(photos(b)),['a','b']);
});
