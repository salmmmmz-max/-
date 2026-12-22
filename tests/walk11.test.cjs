'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
function setup(list=[]){
 let html='',action,position='',error='';
 const nodes={};
 const node=s=>nodes[s]??={scrollIntoView(){position=s}};
 const ctx=vm.createContext({document:{querySelector:node},window:{scrollTo(){},scrollY:0},entries:list});
 const run=s=>vm.runInContext(s,ctx);
 for(const f of ['ui','flow','field-guide','guard','walk11']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../public',f+'.js'),'utf8'),ctx,{filename:f+'.js'});
 }
 ctx.modal=(title,content,save,submit,handler)=>{html=content;action=handler};
 ctx.closeSheet=()=>{};
 ctx.warn=msg=>{error=msg};
 ctx.render=()=>{};
 run('real.entries=entries');
 return {walk:ctx.Walk11,flow:ctx.Flow,run,html:()=>html,click:(a,v)=>action(a,v),position:()=>position,error:()=>error};
}
const {walk:W,flow:F}=setup();
const date='2026-12-18',site='الوكرة';
const b=(id,place,props={})=>F.fresh({id,place,title:'بند '+id,site,...props},1234);
const assign=(obj,attrs={})=>F.move(obj,{type:'assign',hidden:true,who:'فني أ',point:'الوصلة',criterion:'شرط موثق',...attrs},1456).item;
test('One stop per normalized room, distinct sites and correct priority across rooms and entries',()=>{
 const entries=[b('late','المدخل',{due:'2026-12-01'}),b('x','  غرفة   ١ '),b('o','غرفة 1',{site:'الريان'}),
  assign(b('test','غرفة 1')),b('missing',' '),{...b('ok','المدخل'),state:'accepted'},b('trash','المدخل',{trashed:true})];
 const frozen=JSON.stringify(entries);
 const p=W.plan(entries,'',date);
 assert.deepEqual([p.count,p.visits.length,p.unknown.length],[5,3,1]);
 assert.equal(p.visits[0].items[0].id,'test');
 assert.equal(p.visits[0].items.length,2);
 assert.ok(p.visits[1].items[0].late);
 assert.equal(p.visits[2].site,'الريان');
 assert.equal(W.plan(entries,site,date).count,4);
 assert.equal(JSON.stringify(entries),frozen);
});
test('A danger isolates the entire room, including ordinary jobs. Weak indicators are never directions to visit',()=>{
 const entries=[b('hot','المطبخ',{scan:{danger:true}}),b('paint','المطبخ',{next:'تعليمات لا تعرض'}),
  b('cue','المجلس',{scan:{tag:'glass'}}),b('ok','الممر'),b('note','',{next:'دخان'})];
 const p=W.plan(entries,'',date);
 assert.deepEqual([p.alerts.length,p.visits.length,p.unknown.length],[3,1,0]);
 assert.equal(p.alerts[0].items[0].risk.level,3);
 assert.equal(p.alerts[0].items.length,2);
 assert.equal(p.visits[0].place,'الممر');
 const app=setup(entries);
 app.walk.open(entries);
 assert.match(app.html(),/إحالة من مكان آمن/);
 assert.match(app.html(),/معلّق مع تنبيه المكان/);
 assert.doesNotMatch(app.html(),/تعليمات لا تعرض/);
});
test('Proof state, missed cover and acceptance checks use the workflow, without automatic transitions',()=>{
 const assigned=assign(b('qa','غرفة 2'));
 const step=(item,action)=>F.move(item,action,item.updated+20).item;
 const evidence=step(assigned,{type:'proof',outcome:'pass',seen:true,result:'تم اختبار الوصلة'});
 const missed=step(assigned,{type:'cover'});
 const unknown=step(evidence,{type:'submit',coverState:'unknown'});
 const visible=step(evidence,{type:'submit',coverState:'visible'});
 const next=x=>W.plan([x],site,date).visits[0].items[0];
 assert.equal(next(assigned).label,'فحص قبل التغطية');
 assert.equal(next(missed).label,'تحقّق بديل');
 assert.equal(next(unknown).label,'حالة التغطية غير مؤكدة');
 assert.equal(next(visible).label,'معاينة الاستلام');
 assert.match(next(visible).notes.join(' '),/تم اختبار الوصلة.*شرط موثق/);
 assert.equal(visible.state,'submitted');
});
test('A detail returns to its room, refreshes the live notebook and maintains session-only viewed labels',()=>{
 const entries=[b('first','غرفة 1'),b('other','غرفة 2'),b('third','غرفة 2')];
 const app=setup(entries);
 assert.equal(app.walk.resume(),false);
 app.walk.open(entries);
 app.click('wk11View','other');
 assert.equal(app.run('focusId'),'other');
 assert.equal(app.walk.returning('other'),true);
 app.run("focusId='';real={...real,rev:1,entries:entries.map(x=>x.id==='other'?{...x,title:'تغيّر الاسم'}:x)}");
 assert.equal(app.walk.resume(),true);
 assert.equal(app.position(),'#wk11-v1');
 assert.match(app.html(),/تغيّر الاسم/);
 assert.match(app.html(),/فتحت البند/);
 assert.equal(app.walk.resume(),false);
 app.click('wk11View','third');
 app.walk.reset();
 assert.equal(app.walk.resume(),false);
});
test('A closed item cannot remain on the walk. The next station takes its place',()=>{
 const list=[b('first','المدخل'),b('last','الغرفة')];
 const app=setup(list);
 app.walk.open(list);
 app.click('wk11View','first');
 app.run("focusId='';real.entries[0].state='accepted';real.rev++");
 assert.equal(app.walk.resume(),true);
 assert.doesNotMatch(app.html(),/بند first/);
 assert.match(app.html(),/بند last/);
});
test('Stale data, demo switches and HTML injection cannot hijack a stop or navigate to an unrelated record',()=>{
 const list=[b('a','<script>',{title:'<svg onload=true>'})];
 const app=setup(list);
 app.walk.open(list);
 assert.doesNotMatch(app.html(),/<script>|<svg onload/);
 app.click('wk11View','absent');
 assert.equal(app.run('focusId'),'');
 app.run('real.rev++');
 app.click('wk11View','a');
 assert.match(app.error(),/تغيّرت/);
 app.walk.open(list);
 app.click('wk11View','a');
 app.run('activeDemo=true');
 assert.equal(app.walk.resume(),false);
});
