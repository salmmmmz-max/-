'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
for(const file of ['visual-core','field-guide','orders','guard','flow'])require('../public/'+file+'.js');
const {Guard:G,Guide,Orders,VisualCore,Flow}=globalThis;
const src=n=>fs.readFileSync(path.join(__dirname,'../public',n+'.js'),'utf8');
const ctx={Guard:G,Guide,Orders,VisualCore,Flow,E:s=>s,when:()=>'',day:()=>''};
const scan=vm.runInNewContext(src('scan')+'\nScan;',ctx);
const card=vm.runInNewContext(src('out')+'\ncardText;',ctx);
const DB=vm.runInNewContext(src('store')+'\nDB;',ctx);
const sample=s=>Flow.fresh({site:'test',id:'field-test',title:'Test',place:'4',kind:'power',before:'data:image/jpeg;base64,AA==',scan:s},1);
const valid=b=>DB.validate({format:'daftar-field-1',book:{entries:[b],sites:['test']}});
test('all new selections route to a field observation and an editable inspection',()=>{
 for(const k of VisualCore.LABELS){
  if(Guide.profiles[k].kind==='control')continue;
  const choices=G.visible(k);
  assert.ok(choices.length>=2,k);
  for(const code of choices){
   const s={tag:k};G.toggle(s,code);
   assert.equal(G.items(s).length,1,code);
   assert.ok(scan.summary(s).includes(G.choiceLabel(code)),code);
   assert.ok(valid(sample(s)),code);
   const order=G.order({scan:s});
   assert.ok(order.task&&order.criterion,code);
   G.toggle(s,code);assert.equal(G.items(s).length,0);
   assert.match(G.status(s),/بانتظار/);
  }
 }
});
test('withholding or guessing an object never certifies a sound condition',()=>{
 for(const [tag,first,second,cue] of [['unsure','corrosion','burn','socket'],['conflict','glass','window','window']]){
  const s={tag,first,second};
  assert.equal(G.cue(s),cue);assert.equal(G.assessment({scan:s}).level,1);
  assert.match(G.status(s),/بانتظار/);
  G.toggle(s,G.visible(cue)[0]);assert.equal(G.assessment({scan:s}).level,2);assert.equal(s.tag,tag);
 }
 const s={tag:'window'};G.clearView(s);assert.match(G.status(s),/ما يثبت السلامة/);
 G.toggle(s,'window.x2');assert.equal(s.clearKey,'');assert.match(G.order({scan:s}).task,/زجاج/);
 assert.equal(valid(sample({tag:'door',marks:['invalid']})),false);
});
test('explicit observations survive contradictory secondary labels and cropped reanalysis',()=>{
 const full={tag:'socket',manual:'burn',answer:'a'};
 const cropped={tag:'tile',whole:full,focus:{x:.2,y:.2,w:.5,h:.5}};
 assert.match(scan.summary(cropped),/999/);
 const s={tag:'socket',marks:['socket.x2','socket.x4']};
 const conflict={...s,tag:'conflict',first:'tile',second:'pipe'};
 assert.equal(G.assessment({scan:conflict}).level,2);
 assert.ok(G.sentence(conflict).includes('الغطاء مكسور'));
 assert.ok(G.order({scan:conflict}).criterion.includes('كهربائ'));
 assert.match(G.order({scan:{tag:'tile',whole:{tag:'panel'},activeWater:true}}).task,/كهربائ/);
});
test('critical observation sorts ahead of hidden work and overdue items, private notes do not leak to the technician',()=>{
 const critical={...sample({tag:'socket',confirmed:'تفصيل خاص'}),note:'فيه ريحة احتراق قرب رمز سري',who:'الفني',task:'فحص معتمد',criterion:'تقرير'};
 const today='2026-12-20';
 const rank=b=>G.priority(b,today);
 assert.ok(rank(critical)<rank({state:'assigned',hidden:true}));
 assert.ok(rank({state:'assigned',hidden:true})<rank({state:'open',due:'2026-12-18'}));
 assert.equal(G.flaggedText('ما فيه ريحة احتراق'),false);
 const text=card(critical);assert.doesNotMatch(text,/رمز سري|تفصيل خاص/);
 for(const r of [/تنبيه/,/تقرير/,/فحص معتمد/,/الفني/])assert.match(text,r);
});
test('critical item needs documented specialist clearance and actual inspection, grade is optional',()=>{
 const b=sample({tag:'socket',marks:['socket.x2']});
 const a=Flow.move(b,{type:'assign',who:'power',task:'address',criterion:'test'},2).item;
 const submitted=Flow.move(a,{type:'submit'},3).item;
 const accept={type:'accept',confirm:true};
 assert.equal(Flow.move(submitted,accept,4).ok,false);
 accept.note='تم الفحص';assert.equal(Flow.move(submitted,accept,4).ok,false);
 accept.resolved=true;accept.inspectionResult='محضر الاختبار';accept.verdict='partial';
 const closed=Flow.move(submitted,accept,4).item;
 assert.ok(valid(closed));assert.equal(closed.verdict,'partial');
 const later=Flow.move(closed,{type:'reopen',reason:'مراجعة'},5).item;
 assert.equal(later.verdict,'');assert.ok(later.history.some(e=>e.text.includes('وفاته العيب')));
 const stats=G.recordStats([closed,later,{...closed,importedFrom:'old'},{...closed,trashed:true}, {...closed,scan:{tag:'unsure'}},{...closed,verdict:''}]);
 assert.equal(stats.total,3);assert.equal(stats.partial,1);assert.equal(stats.held,1);assert.equal(stats.unrated,1);
});
test('a statement of completion is never evidence that concealed works were covered',()=>{
 const b=sample({tag:'pipe'});
 const a=Flow.move(b,{type:'assign',who:'plumber',criterion:'check',hidden:true,point:'inspect'},2).item;
 const u=Flow.move(a,{type:'submit',coverState:'unknown'},3).item;
 const accept={type:'accept',confirm:true,note:'ok'};
 assert.equal(u.covered,0);assert.equal(Flow.move(u,accept,4).ok,false);
 const v=Flow.move(u,{type:'proof',outcome:'pass',seen:true,result:'tested'},5).item;
 const finish=Flow.move(v,accept,6).item;assert.ok(valid(finish));
 const covered=Flow.move(u,{type:'cover'},5).item;
 assert.equal(Flow.move(covered,{type:'proof',outcome:'pass',seen:true,result:'late'},6).ok,false);
 assert.equal(Flow.move(covered,accept,7).ok,false);
});
