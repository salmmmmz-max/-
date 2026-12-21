'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
for(const f of ['field-guide','orders','guard','flow','dispatch11'])require('../public/'+f+'.js');
const {Dispatch11:D,Flow}=globalThis;
const site='الوكرة',fresh=(id,props={})=>Flow.fresh({id,site,title:'تقشّر الصبغ',place:'صالة '+id,kind:'paint',...props},100);
const draft=(b,patch={})=>({...D.draftRow(b),who:'سالم',criterion:'تقرير فحص الجفاف',...patch});
const assigned=(id,patch={})=>({...Flow.move(fresh(id),{type:'assign',who:'سالم',task:'تحقق',criterion:'تقرير'} ,200).item,...patch});
test('atomic assignment uses the workflow, keeps other rows and captures one timestamp',()=>{
 const a=fresh('a'),b=fresh('b',{due:'2026-12-20'}),c=fresh('c',{site:'الدوحة'});
 const plan=D.prepare([a,c,b],site,[draft(b,{who:'سعد',hidden:true,point:'قبل البطانة'}),draft(a)],300);
 assert.equal(plan.ok,true);
 assert.equal(plan.entries[1],c);assert.equal(plan.entries[0].who,'سالم');
 assert.equal(plan.entries[2].point,'قبل البطانة');assert.equal(plan.entries[2].due,b.due);
 assert.equal(plan.entries[2].history.length,2);assert.equal(plan.entries[2].state,'assigned');
 assert.equal(plan.entries[2].start,300);assert.equal(plan.entries[0].start,300);
 assert.equal(a.state,'open');assert.equal(b.history.length,1);
});
test('reject missing, stale, duplicate, cross-site, edited, invalid and trashed rows without partial saves',()=>{
 const a=fresh('a'),b=fresh('b'),both=[a,b];
 const x=draft(a),y=draft(b);
 for(const entries of [[a], [a,b,b], ...[{updated:105},{site:'الدوحة'},{state:'assigned'},{trashed:1},{fieldWarning:'تنبيه'},{roundReview:true},{place:' '},{scan:{tag:'conflict'}}].map(o=>[a,{...b,...o}])]){
  assert.equal(D.prepare(entries,site,[x,y],300).ok,false);
 }
 for(const patch of [{who:'  '},{criterion:''},{task:''},{hidden:true,point:''},{task:'ريحة احتراق'},{due:'2026-02-30'},{id:'a'}]){
  const plan=D.prepare(both,site,[x,{...y,...patch}],300);
  assert.equal(plan.ok,false);assert.equal(plan.entries,undefined);
 }
 assert.equal(D.prepare(both,'',[x],300).ok,false);assert.equal(D.prepare(both,site,[],300).ok,false);
 assert.equal(D.prepare(both,site,[x,y],90).ok,false);
 assert.equal(a.history.length,1);
});
test('review cues never receive a generic assignment draft, even on a manual override',()=>{
 for(const props of [{site:''},{place:' '},{fieldWarning:'تحقق'},{alertText:'قديم'},{kind:'power'},{note:'ريحة احتراق'},{before:'photo'},{roundReview:true},
 ...['other','unrelated','conflict','retake','unsure','burn','glass','ceiling','spall','unknown'].map(tag=>({scan:{tag}})),
 ...[{manual:'stain'},{whole:{tag:'conflict'}},{caution:'burn'},{marks:['socket.a']},{review:'stain'},{danger:true},{incomplete:true}].map(p=>({scan:{tag:'peel',...p}}))]){
  const b=fresh('a',props);assert.ok(D.blocked(b),JSON.stringify(props));assert.equal(D.draftRow(b),null);
 }
});
test('hold point cannot be dropped during preview or commit',()=>{
 const b=fresh('a',{scan:{tag:'peel'},before:'photo'}),r={...D.draftRow(b),who:'سالم'};
 assert.ok(r.criterion);assert.ok(r.task);assert.ok(r.point);assert.ok(r.hidden);
 assert.equal(D.prepare([b],site,[{...r,hidden:false}],300).ok,false);
 assert.equal(D.prepare([b],site,[r],300).ok,true);
 assert.equal(D.draftRow(fresh('blank')).criterion,'');
});
test('separate private packets by exact person and site, preserve warning and hold, omit notes, prices and closed rows',()=>{
 const rows=[assigned('a',{hidden:true,point:'الوصلة',due:'2026-02-01',note:'سري',items:[{price:'5000'}]}),
  assigned('b',{state:'submitted',hidden:true,point:'التصريف',covered:210,submitted:230}),
  assigned('c',{who:'محمد',scan:{danger:true},title:'تنبيه خاص',task:'كمل الشغل'}),
  assigned('d',{site:'الدوحة',title:'موقع آخر'}),assigned('e',{trashed:1,title:'محذوف'}),
  assigned('f',{state:'accepted',title:'منتهي'}),fresh('g')];
 const [first,second,...rest]=D.packets(rows,site,'2026-12-01',true);
 assert.equal(rest.length,0);assert.equal(first.count,2);assert.equal(second.count,1);
 for(const x of ['تجربة','الوصلة','متأخر','لا تغطّي','تحقّق بديل','شرط الاستلام','صالة b','بانتظار معاينة','إذن تنفيذ'])assert.ok(first.text.includes(x),x);
 for(const x of ['سري','5000','موقع آخر','تنبيه خاص','محذوف','منتهي','محمد'])assert.ok(!first.text.includes(x));
 assert.match(second.text,/خطر مباشر/);assert.doesNotMatch(second.text,/كمل الشغل|الوصلة|سالم/);
 assert.deepEqual(D.packets(rows,''),[]);
});
function harness(extra=[],only){
 const vm=require('node:vm'),fs=require('node:fs');
 let view,warning,commits=0,copies=[];
 let data={sites:[site,'الدوحة'],rev:3,entries:[fresh('a'),fresh('b'),fresh('c',{roundReview:true}),fresh('d',{site:'الدوحة',title:'من موقع آخر'}),...extra]};
 const echo=(...args)=>args.join(' ');
 const ui={activeDemo:true,Guide,Guard,Flow,known:{},E:String,I:echo,btn:echo,input:echo,area:echo,check:echo,option:echo,$:()=>({}),
  modal:(title,html,save,submit,handle)=>{view={title,html,save,submit,handle}},book:()=>data,all:()=>data.entries,
  commit:async patch=>{commits++;data={...data,...patch,rev:data.rev+1}},today:()=>'2026-12-01',
  warn:msg=>{warning=msg},render:()=>{},navigator:{clipboard:{writeText:async t=>copies.push(t)}}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../public/dispatch11.js'),'utf8'),ui);
 ui.Dispatch11.open(only?data.entries.filter(b=>only.includes(b.id)):data.entries,site,['a','b','c','d']);
 return {get view(){return view},get warning(){return warning},get commits(){return commits},get copies(){return copies},get data(){return data}};
}
const entered={task0:'تقرير',task1:'فحص',who:'سالم',who1:'محمد',criterion:'تقرير مصوّر',criterion1:'تحديد السبب',hidden1:'on',point1:'قبل الصبغ'};
test('demo journey includes review, one save, no auto sharing and isolated copy',async()=>{
 const h=harness();
 assert.doesNotMatch(h.view.html,/من موقع آخر|d11item2/);
 assert.match(h.view.html,/مراجعة فردية/);
 h.view.submit({d11item0:'on',d11item1:'on'});
 h.view.submit(entered);
 assert.match(h.view.html,/تقرير مصوّر/);
 assert.match(h.view.html,/تحديد السبب/);
 assert.match(h.view.html,/قبل الصبغ/);
 assert.equal(h.commits,0);
 await h.view.submit({});
 assert.match(h.warning,/مراجعة/);
 assert.equal(h.commits,0);
 await h.view.submit({reviewed:'on'});
 assert.equal(h.commits,1);
 assert.equal(h.data.entries[2].state,'open');
 assert.equal(h.data.entries[3].state,'open');
 assert.equal(h.copies.length,0);
 await h.view.handle('d11copy','1');
 assert.equal(h.copies.length,1);
 assert.match(h.copies[0],/محمد/);
 assert.doesNotMatch(h.copies[0],/سالم/);
});
test('revision change during review rejects the save',async()=>{
 const h=harness();
 h.view.submit({d11item0:'on',d11item1:'on'});
 h.view.submit(entered);
 h.data.rev++;
 await h.view.submit({reviewed:'on'});
 assert.equal(h.commits,0);assert.match(h.warning,/تغيّر/);
});
test('whole-site alert protects the normalized room across rounds without mixing sites or closed items',()=>{
 const a=fresh('a',{place:'الغرفة الأولى ٢',roundId:'round-A'}),b=fresh('b');
 const risk=fresh('r',{place:'  الغرفة   الاولى 2 ',scan:{tag:'glass'},roundId:'round-B'});
 assert.equal(Guard.assessment(risk).level,1);
 const rows=[draft(b),draft(a)];
 for(const state of ['open','assigned','submitted']){
  const result=D.prepare([a,b,{...risk,state}],site,rows,300);
  assert.equal(result.ok,false);assert.match(result.error,/نفس المكان/);assert.equal(b.state,'open');
 }
 for(const mod of [{site:'الدوحة'},{state:'accepted'},{trashed:200},{place:'الغرفة الأولى ٣'}]){
  const result=D.prepare([a,b,{...risk,...mod}],site,rows,300);
  assert.equal(result.ok,true);assert.equal(result.entries.length,3);
 }
});
test('round-only picker, confirmation and card copy check the whole notebook for new room alerts',async()=>{
 const risk=fresh('r',{place:'صالة a',scan:{danger:true},title:'عنوان بند آخر',roundId:'old'});
 const picker=harness([risk],['a','b']);
 assert.match(picker.view.html,/نفس المكان/);
 assert.match(picker.view.html,/صالة a/);
 assert.match(picker.view.html,/صالة b/);
 assert.doesNotMatch(picker.view.html,/عنوان بند آخر|d11item1/);
 const h=harness([],['a','b']);
 h.view.submit({d11item0:'on',d11item1:'on'});h.view.submit(entered);
 h.data.entries.push(risk);
 await h.view.submit({reviewed:'on'});
 assert.equal(h.commits,0);assert.match(h.warning,/نفس المكان/);
 const job=assigned('job',{place:'صالة a',task:'توجه للموقع'});
 const cards=harness([risk,job],['job']);
 cards.view.handle('d11cards');
 assert.match(cards.view.html,/نفس المكان/);
 await cards.view.handle('d11copy','0');
 assert.equal(cards.copies.length,1);
 assert.match(cards.copies[0],/لا تتوجه له/);assert.match(cards.copies[0],/شرط الاستلام/);
 assert.doesNotMatch(cards.copies[0],/عنوان بند آخر|توجه للموقع/);
 const later=harness([job],['job']);later.view.handle('d11cards');
 later.data.entries.push(risk);
 await later.view.handle('d11copy','0');
 assert.equal(later.copies.length,0);assert.match(later.warning,/تغيّر/);
});
test('rapid round hold cannot be removed',()=>{
 const b=fresh('h',{roundHold:true});
 assert.equal(D.draftRow(b).hidden,true);
 assert.equal(D.prepare([b],site,[draft(b,{hidden:false})],300).ok,false);
 assert.equal(D.prepare([b],site,[draft(b,{point:'فحص قبل التغطية'})],300).ok,true);
});
