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
test('D3 identify compact and unpunctuated sites, deduplicate by type and digits',()=>{
 assert.equal(FieldCapture.parse('فيلا١٢، المجلس فيه رطوبة، وفيلا١٣ السطح فيه تسريب').mixed,true);
 assert.equal(FieldCapture.parse('فيلا ١٣ المطبخ فيه تسريب').site,'فيلا ١٣');
 const same=FieldCapture.parse('فيلا 12، المجلس فيه رطوبة، وفيلا ١٢ السطح فيه تسريب');
 assert.equal(same.site,'فيلا 12');
 assert.equal(same.items.length,2);
 assert.ok(FieldCapture.sameSite('فيلا 12','فيلا۱۲'));
 assert.ok(!FieldCapture.sameSite('فيلا 12','برج 12'));
 assert.ok(!FieldCapture.sameSite('فيلا 12','فيلا ١٣'));
});
require('../public/calc.js');
for(const [size,packs,expected] of [[1,4,'4 عبوة × 1 لتر'],[20,1,'1 عبوة × 20 لتر'],[1,0,'المتوفر يكفي'],[undefined,1,'1 عبوة × 20 لتر']]){
 test('D5 summary, report and card share thinner purchase '+size+' / '+packs,()=>{
  const q={kind:'paint',rows:[{l:50,w:1}],coats:2,coverage:5,pack:16,thinner:3};
  const calc=()=>({...Q.calc(q),thinnerPack:size,thinnerPacks:packs});
  const b={...job,items:[q]},app={},empty=()=>'';
  const src=['takeoff','out'].map(name=>fs.readFileSync('public/'+name+'.js','utf8')).join('\n');
  const [summary,share]=vm.runInNewContext(src+'\nreports();[summaryQty(q),cardText(b)]',{
   Q:{calc,fmt:Q.fmt},Flow,Guard,app,b,q,inSite:()=>[b],site:'',siteSelect:empty,btn:empty,E:String,
   countState:()=>0,awaitingCover:()=>false,I:empty,entryRow:empty,Quick11:{panel:empty}
  });
  for(const text of [app.innerHTML,summary,share]){
   assert.ok(text.includes(expected),text);
   assert.ok(text.includes('3.75'),text);
   if(size===1)assert.ok(!text.includes('20 لتر'),text);
  }
 });
}
test('D3 Arabic articles and attached conjunctions cannot hide a different villa',()=>{
 for(const word of ['الفيلا','والفيلا','بالفيلا','وبالفيلا']){
  assert.equal(FieldCapture.parse('فيلا ١٢، المجلس فيه رطوبة، '+word+' ١٣ السطح فيه تسريب').mixed,true);
  const single=FieldCapture.parse(word+' ١٣ المطبخ فيه تسريب');
  assert.ok(FieldCapture.sameSite(single.site,'فيلا13'));
  assert.ok(!FieldCapture.sameSite(single.site,'فيلا12'));
  assert.ok(!FieldCapture.sameSite(single.site,'برج13'));
 }
});
test('D6 home, report and detail preserve the chosen site after moving a round entry',async()=>{
 const entries=['A','B'].map((id,index)=>({...job,id,roundId:'round',site:'فيلا '+(13-index),title:id,
  before:id+'Primary',history:[{text:'صورة إضافية من الجولة',photo:id+'Extra'}]}));
 for(const list of [entries,[...entries].reverse()]){
  let route,handle,markup,packet;
  const paper={},empty=()=>'';
  const ctx={activeDemo:false,all:()=>list,focusId:'',Flow,Guard,E:String,I:empty,when:empty,day:empty,norm:String,
   toast:empty,closeSheet:empty,entryRow:b=>b.id,btn:(a,t,i,c,v,extra)=>{if(a==='round11')route={v,extra};return ''},
   modal:(title,html,x,y,callback)=>{markup=html;handle=callback},
   Dispatch11:{open:(group,site,ids)=>{packet={group,site,ids}}},
   $:()=>paper,$$:()=>[],window:{print:empty},countState:()=>0};
  const quick=vm.runInNewContext(['quick11','out'].map(f=>fs.readFileSync('public/'+f+'.js','utf8')).join('\n')+'\nQuick11',ctx);
  for(const target of entries)for(const from of ['home','report','detail']){
   route=undefined;
   if(from==='detail')quick.context(target);else quick.panel([target],from==='report');
   const chosen=/data-site="([^"]+)"/.exec(route.extra)?.[1];
   quick.summary(route.v,chosen);
   assert.ok(markup.includes(target.site));
   assert.equal(chosen,target.site);
   handle('send');
   assert.equal(packet.site,target.site);
   assert.deepEqual(Array.from(packet.ids),[target.id]);
   await handle('print');
   for(const b of entries)for(const image of [b.before,b.history[0].photo])
    assert.equal(paper.innerHTML.includes(image),b===target);
  }
  markup=null;
  quick.summary('round','missing');
  quick.summary('round');
  assert.equal(markup,null);
 }
});
test('D3 lam plus definite article and complete alphanumeric site codes',()=>{
 for(const name of ['للفيلا','وللفيلا','وللشقة']){
  assert.ok(FieldCapture.parse(name+' ١٣ المطبخ فيه تسريب').site);
  assert.ok(FieldCapture.parse('فيلا ١٢، المجلس رطب، '+name+' ١٣ السطح فيه تسريب').mixed);
 }
 for(const suffix of ['B','','-B','/B','ب']){
  assert.ok(FieldCapture.parse('فيلا 12A، المجلس رطب، وفيلا 12'+suffix+' السطح فيه تسريب').mixed);
 }
 const same=FieldCapture.parse('فيلا 12A، المجلس فيه رطوبة، وفيلا١٢A السطح فيه تسريب');
 assert.equal(same.site,'فيلا 12A');
 assert.ok(FieldCapture.sameSite('فيلا١٢A',same.site));
 assert.ok(!FieldCapture.sameSite('فيلا 12',same.site));
});
test('burial and pouring tomorrow need review before coverage, with no inferred deadline',()=>{
 for(const text of ['الحوش: باجر الصبح بيدفنون مواسير الحوش','بكرا بيصبون السقف']){
  const r=FieldCapture.parse(text).items[0];
  assert.equal(r.dateHint,'tomorrow');
  assert.ok(r.flags.some(x=>x.startsWith('شغل بينغطى')));
  assert.ok(!r.flags.some(x=>x.startsWith('سطر مكان')));
  assert.equal(r.due,undefined);
 }
});
test('actual re-exposure after a return preserves the refusal and demands fresh evidence',()=>{
 const failed=step(job,{type:'proof',outcome:'fail',seen:true,result:'مرفوض'},t-1);
 const returned=step(report(failed),{type:'return',reason:'إعادة كشف'},t+1);
 const expose={type:'expose',seen:true,result:'كشف كامل للوصول للفحص'};
 assert.ok(!Flow.move(returned,{...expose,seen:false},t+2).ok);
 assert.ok(!Flow.move(returned,{...expose,result:''},t+2).ok);
 assert.ok(!Flow.move(report(failed),expose,t+2).ok);
 const open=step(returned,expose,t+2);
 assert.ok(!open.covered&&!Flow.proofValid(open));
 assert.ok(open.history.some(x=>x.text.includes('مرفوض')));
 const again=step(open,{type:'submit',coverState:'visible'},t+3);
 assert.ok(!Flow.move(again,{type:'accept',confirm:true},t+4).ok);
 const passed=step(again,{type:'proof',seen:true,outcome:'pass',result:'تم الاختبار'},t+5);
 assert.ok(Flow.proofValid(passed));
});
test('D8 room separators are not site suffixes, distinct building codes stay intact',()=>{
 for(const separator of ['-','/','.','_','–','']){
  const x=FieldCapture.parse('فيلا ١٢'+separator+'المجلس صبغه يتقشّر');
  assert.equal(x.site,'فيلا ١٢');
  assert.equal(x.items[0].place,'المجلس');
 }
 for(const code of ['12A','12-A','12A-2','١٢ب','3/B']){
  const x=FieldCapture.parse('فيلا '+code+'، المجلس صبغه يتقشر');
  assert.equal(x.site,'فيلا '+code);
 }
});
test('D3 isolated code letters differ from bare numbers but are not room names',()=>{
 for(const [a,b] of [['أ','ب'],['A','B']])for(const space of ['',' ','–','—']){
  const prefix='فيلا ١٢'+space+a;
  assert.ok(FieldCapture.parse(prefix+'، المجلس رطب، وفيلا ١٢'+space+b+' السطح تسريب').mixed);
  assert.ok(FieldCapture.parse(prefix+'، المجلس فيه رطوبة، وفيلا 12 ' +b+' السطح فيه تسريب').mixed);
  const x=FieldCapture.parse(prefix+'، المجلس فيه رطوبة، وفيلا 12'+space.trim()+a+' السطح فيه تسريب');
  assert.equal(x.site,prefix);
  assert.ok(FieldCapture.sameSite(x.site,'فيلا12'+space.trim()+a));
  assert.ok(!FieldCapture.sameSite(x.site,'فيلا 12'));
 }
 for(const room of ['المجلس فيه رطوبة','WC فيه تسريب','AC ما يبرد','و المجلس فيه رطوبة'])
  assert.equal(FieldCapture.parse('فيلا 12 '+room).site,'فيلا 12');
});
test('D3 horizontal spaces around code delimiters do not collapse separate sites',()=>{
 for(const gap of [' ','\u00a0','\u202f','\t'])for(const mark of ['-','–','/','']){
  const sep=mark?gap+mark+gap:gap;
  for(const [a,b] of [['أ','ب'],['A','B']]){
   const site='فيلا ١٢'+sep+a;
   assert.equal(FieldCapture.parse(site+'، المجلس فيه رطوبة، وفيلا ١٢'+sep+b+' السطح فيه تسريب').mixed,true);
   const x=FieldCapture.parse(site+'، المجلس فيه رطوبة');
   assert.ok(!FieldCapture.sameSite(x.site,'فيلا ١٢'));
   assert.ok(FieldCapture.sameSite(x.site,'فيلا 12'+mark+a));
  }
  const room=FieldCapture.parse('فيلا ١٢'+sep+'المجلس فيه رطوبة');
  assert.equal(room.site,'فيلا ١٢');
  assert.equal(room.items[0].place,'المجلس');
 }
});
test('D7 travel cannot invalidate a Qatar approval or admit a later day',()=>{
 const db=vm.runInNewContext(fs.readFileSync('public/store.js','utf8')+'\nDB',{Flow});
 const accepted=step(report(job),{type:'accept',confirm:true,reference:'تقرير',method:Flow.methods[0],retestResult:'ثابت',retestDate:'2026-12-21',pass:true},t+1);
 try{
  process.env.TZ='Asia/Dubai';
  const restore=b=>db.prepare({entries:[JSON.parse(JSON.stringify(b))]}).entries[0].state;
  assert.equal(restore(accepted),'accepted');
  const legacy=JSON.parse(JSON.stringify(accepted));
  delete legacy.retestZone;
  for(const retestDate of ['2026-12-21','2026-12-22']){
   const [old]=db.prepare({entries:[{...legacy,retestDate}]}).entries;
   assert.equal(old.state,'submitted');
   assert.equal(old.history.at(-1).retestDate,retestDate);
   assert.match(old.history.at(-1).text,/الأصلي/);
  }
  assert.equal(restore({...accepted,retestDate:'2026-12-22'}),'submitted');
  assert.equal(restore({...accepted,retestZone:'bad/zone'}),'submitted');
 }finally{process.env.TZ='Asia/Qatar'}
});
test('paint price is clearly identified before the separate thinner order',()=>{
 const src=fs.readFileSync('public/takeoff.js','utf8');
 const q={kind:'paint',rows:[{l:10,w:5}],coats:2,coverage:5,pack:16,stock:4,price:175,thinner:3,thinnerPer:16,thinnerPack:20,thinnerPrice:50};
 const summary=vm.runInNewContext(src+'\nsummaryQty(q)',{Q,q});
 assert.match(summary,/قيمة الصبغ فقط · 175 ر.ق — خلط الثينر 3.75/);
});
