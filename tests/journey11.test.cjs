'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
process.env.TZ='Asia/Qatar';
const src=n=>fs.readFileSync(path.join(__dirname,'..','public',n+'.js'),'utf8');
function make(){
 const c=vm.createContext({document:{querySelector:()=>({})},window:{},console});
 for(const f of ['flow','calc','ui','visual-core','field-guide','orders','guard','lessons','scan','store','round11','quick11','dispatch11','daylog11','materials','supply11','walk11','takeoff'])vm.runInContext(src(f),c,{filename:f+'.js'});
 return vm.runInContext('({Quick11,Round11,Guard,DB,Walk11,Flow,Daylog11,Dispatch11,dimension11,Q,roundFilters})',c);
}
const {Quick11:D,Round11:P,Guard:G,DB,Walk11:W,Flow:F,Daylog11:J,Dispatch11:T,dimension11,Q,roundFilters}=make();
const site='الوكرة',at=Date.parse('2026-12-21T06:00:00Z');
const d={site,due:'',shared:'',rows:[]};
const memo=['المجلس: تقشر صبغ الجدار','حمام الضيوف: تسريب تحت المغسلة','الصالة: بلاطة مكسورة','المطبخ: ريحة احتراق عند المقبس'];
const entries=text=>Array.from(P.parse(text),(x,i)=>D.makeEntry(d,D.makeRow(x),'note-'+i,'walk',at));
function valid(rows){return DB.validate({format:'daftar-field-1',book:{sites:[site],entries:rows}})}
test('Demo from memo to technician cards and daily report without auto acceptance',()=>{
 const rows=entries(memo.join('\n'));
 assert.equal(rows.length,4);assert.ok(valid(rows));
 assert.deepEqual(rows.map(b=>b.place),['المجلس','حمام الضيوف','الصالة','المطبخ']);
 assert.deepEqual(rows.map(b=>b.kind),['paint','water','tile','power']);
 assert.deepEqual(rows.map(b=>b.roundRaw),memo);
 assert.equal(rows.filter(b=>b.state==='open').length,4);
 assert.equal(W.plan(rows,site).alerts.length,1);
 assert.equal(W.plan(rows,site).visits.length,3);
 assert.ok(G.assessment(rows[3]).level>=2);
 const chosen=rows.slice(0,3).map((b,i)=>({...T.draftRow(b),who:i===1?'سباك':'فني تشطيبات',criterion:'تسجيل الفحص '+i}));
 const assignment=T.prepare(rows,site,chosen,at+100);assert.ok(assignment.ok,assignment.error);assert.ok(valid(assignment.entries));
 assert.equal(T.packets(assignment.entries,site).length,2);
 assert.deepEqual(Array.from(assignment.entries,b=>b.state),['assigned','assigned','assigned','open']);
 const log=J.build(assignment.entries,'2026-12-21',site,at+200);
 assert.equal(log.entries,4);assert.equal(log.events,7);assert.equal(log.watch.length,1);
});
test('Same-room hazard in another walk protects ordinary items, including exact duplicate work',()=>{
 const [x,y]=entries('المطبخ: تقشر صبغ الجدار\nالمطبخ: ريحة احتراق عند المقبس');
 y.roundId='earlier';const rows=[x,y];assert.equal(W.plan(rows,site).visits.length,0);
 assert.equal(T.prepare(rows,site,[{...T.draftRow(x),who:'دهان',criterion:'معاينة'}],at+50).ok,false);
 assert.ok(D.duplicate(d,D.makeRow(P.parse('المطبخ: تقشر صبغ الجدار')[0]),0,rows));
});
test('Metric notes can be copied into an editable quantity. No guessed measurements.',()=>{
 const [b]=entries('المخزن: صبغ الجدار ٣٫٥ × ٤ م');
 assert.equal(b.items.length,0);const measure=dimension11(b,'paint');assert.ok(measure);
 const q={kind:'paint',coats:'2',pack:'16',coverage:'5',rows:[{...measure,n:'1'}]};
 const r=Q.calc(q);assert.equal(r.net,14);assert.equal(r.need,5.6);assert.equal(r.packs,1);
});
test('An unfinished or missing inspection cannot become accepted from a memo alone',()=>{
 const [r]=entries('الحوش: ما فيه تسريب');
 assert.ok(r.roundReview);assert.equal(T.draftRow(r),null);assert.equal(r.state,'open');assert.ok(roundFilters.check[1](r));
 const x=entries('حمام الضيوف: تسريب تحت المغسلة')[0];
 const a=F.move(x,{type:'assign',who:'فني',criterion:'تم الفحص',hidden:true,point:'قبل الإغلاق'},at+10).item;
 const b=F.move(a,{type:'cover'},at+20).item;assert.ok(roundFilters.check[1](b));
 const c=F.move(b,{type:'submit'},at+30).item;assert.equal(F.move(c,{type:'accept',confirm:true},at+40).ok,false);
 const verified=F.move(c,{type:'accept',confirm:true,method:F.methods[0],reference:'نتيجة اختبار تجريبي',pass:true,retestDate:"2026-12-21",retestResult:"الضغط ثابت"},at+40);
 assert.ok(verified.ok);assert.equal(verified.item.state,'accepted');assert.ok(valid([verified.item]));
});
test('Arabic bullets keep room numbers, decimal quantities and otherwise unknown text',()=>{
 const result=P.parse('١) شقة ١٢ - صالة: شرخ بالجدار\n٢) المخزن: صبغ ٣.٥ × ٤ م؛ راجع دفتر المقاول | تسريب تحت المغسلة في حمام الضيوف');
 assert.equal(result.length,4);assert.match(result[0].place,/١٢/);assert.match(result[1].raw,/٣\.٥/);
 assert.match(result[2].raw,/راجع دفتر المقاول/);assert.equal(result[3].place,'حمام الضيوف');
});
test('A small multi-trade memo should not silently drop an ambiguous line',()=>{
 const result=P.parse('المجلس: تقشر صبغ، المدخل: بلاط مكسور\nالمطبخ: تسريب واحتراق في المقبس\nهذا نص للمراجعة');
 assert.equal(result.length,4);assert.equal(result[1].place,'المدخل');assert.ok(result[2].flags.length>0);
 const b=D.makeEntry(d,D.makeRow(result[2]),'u','r',at);assert.ok(G.assessment(b).level>=2);
 assert.match(result[3].raw,/نص للمراجعة/);
});
test('Arabic project vocabulary regression fixtures, kept separate from image classification metrics',()=>{
 const samples=require('./field-memos11.cjs');
 for(const [raw,k,p] of samples){
  const [item,...extra]=P.parse(raw);
  assert.equal(extra.length,0,raw);assert.equal(item.place,p,raw);
  assert.equal(item.kind,k,raw);assert.equal(item.raw,raw);
 }
});
test('Negation before fillers does not hang, hide another hazard or overrule a photo cue',()=>{
 const ctx=vm.createContext({});
 vm.runInContext(src('round11'),ctx);
 for(const raw of ['ما فيه أي تسريب','ما فيه ريحة احتراق','ما فيه أي دخان لكن فيه سلك مكشوف']){
  ctx.sample=raw;
  const [item]=vm.runInContext('Round11.parse(sample)',ctx,{timeout:1000});
  assert.equal(item.raw,raw);assert.ok(item.flags.some(f=>f.startsWith('نفي')));
  const row=D.makeRow(item);assert.equal(row.take,raw.includes("لكن"));
  const e=D.makeEntry(d,row,'t1','w',at);assert.ok(e.roundReview);assert.equal(T.draftRow(e),null);
  if(raw.includes('لكن'))assert.ok(G.assessment(e).level>=2);
  else assert.equal(G.assessment(e).level,0);
  assert.ok(G.assessment({...e,scan:{tag:'burn'}}).level>=1);
 }
});
test('Room numbers and inline numbered observations after room names are distinct',()=>{
 const result=P.parse('١- تقشر صبغ المجلس ٢- تسريب تحت المغسلة');
 assert.equal(result.length,2);
 assert.equal(result[0].place,'المجلس');assert.equal(result[1].kind,'water');
 const apartment=P.parse('١- شقة ٢ - صالة: تسريب ٢- الصالة: بلاط مكسور');
 assert.equal(apartment.length,2);assert.equal(apartment[0].place,'شقة ٢ - صالة');
 assert.equal(P.parse('١- تقشر صبغ في غرفة ٢ - دور ثاني').length,1);
});
