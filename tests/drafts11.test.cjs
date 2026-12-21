'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
for(const file of ['visual-core','field-guide','orders','guard','flow','calc'])require('../public/'+file+'.js');
const {VisualCore,Guard,Flow,Q}=globalThis;
const source=name=>fs.readFileSync(path.join(__dirname,'../public',name+'.js'),'utf8');
const code=new vm.Script(['store','ui','drafts11'].map(source).join('\n')+`
 real=initial;site=selected;draft=existing;storageOK=true;activeDemo=demo;
 DB.put=write;
 modal=(title,html,save,submit,handle)=>{events.dialog={title,html,save,submit,handle}};
 closeSheet=()=>{events.closed++};
 render=()=>{events.redraws++};
 warn=message=>{events.warning=message};
 function newEntry(old,visual){events.opened.push({old,visual,site,draft})}
 ({start:startEntry11,resume:resumeEntry11,book:()=>real,draft:()=>draft,
   changeDraft:d=>draft=d,changeSite:s=>site=s,db:DB});
`);
const selected='فيلا الوكرة',origin='مشروع الدوحة';
const sample={site:origin,place:'المجلس',kind:'power',title:'أثر قرب المقبس',note:'معاينة خاصة',
 before:'data:image/jpeg;base64,AA==',scan:{version:'D10',tag:'socket',manual:'burn',marks:['socket.x2']},
 due:'2026-12-25',next:'معاينة المختص',fieldWarning:'خطر مباشر محتمل'};
function setup(existing,{demo=false,write=async()=>{},sites=[selected,origin]}={}){
 const initial={sites,entries:[Flow.fresh({id:'prior',site:selected,place:'باب',title:'قديم',kind:'tool'},1)],rev:2};
 const events={opened:[],closed:0,redraws:0,writes:[]};
 const app=code.runInNewContext({VisualCore,Guard,Flow,Q,document:{querySelector:()=>({})},
  crypto:{randomUUID:()=>'fresh-1'},initial,existing,events,selected,demo,
  write:async(...args)=>{events.writes.push(args);return write(...args)}});
 return {app,events,initial};
}
test('a blank book or demonstration goes straight to the requested editor',()=>{
 for(const visual of [true,false])for(const demo of [true,false]){
  const d=demo?sample:null;
  const {app,events}=setup(d,{demo});
  app.start(visual);
  assert.equal(events.dialog,undefined);assert.equal(events.writes.length,0);
  assert.deepEqual(structuredClone(events.opened),[{old:null,visual,site:selected,draft:d}]);
  assert.equal(app.draft(),d);
 }
});
test('starting another camera inspection never silently loads the first photo',()=>{
 const {app,events}=setup({...sample,title:'صورة <أولى>'});
 app.start(true);
 assert.equal(events.opened.length,0);assert.equal(events.writes.length,0);
 const {html,handle}=events.dialog;
 assert.ok(html.includes(origin)&&html.includes(selected)&&html.includes(sample.place));
 assert.ok(html.includes('&lt;أولى&gt;')&&!html.includes('<أولى>'));
 assert.ok(html.includes(sample.before));
 handle('resumeSaved11');
 assert.equal(events.writes.length,0);
 assert.deepEqual(structuredClone(events.opened),[{old:null,visual:false,site:selected,draft:app.draft()}]);
 assert.equal(app.draft().site,origin);
});
test('saving the old draft and clearing it is one atomic write, awaited before either editor opens',async()=>{
 for(const visual of [true,false]){
  const gate=Promise.withResolvers();
  const {app,events,initial}=setup(sample,{write:()=>gate.promise,sites:[selected]});
  app.start(visual);
  const pending=events.dialog.submit({draftSite:selected});
  assert.equal(events.writes.length,1);
  const [stored,previous,clear]=events.writes[0];
  assert.equal(clear,true);assert.equal(previous,initial);
  assert.equal(stored.rev,initial.rev+1);assert.equal(stored.entries.length,2);
  assert.equal(stored.entries[1],initial.entries[0]);
  const item=stored.entries[0];
  for(const key of Object.keys(sample))assert.equal(item[key],sample[key],key);
  assert.equal(item.state,'open');assert.equal(item.cycle,1);
  assert.ok(Guard.assessment(item).level>=2);
  assert.equal(app.draft(),sample);assert.equal(app.book(),initial);
  assert.equal(events.opened.length,0);assert.equal(events.closed,0);
  gate.resolve();await pending;
  assert.equal(app.draft(),null);assert.equal(app.book(),stored);
  assert.equal(events.closed,1);assert.equal(events.redraws,1);
  assert.deepEqual(structuredClone(events.opened),[{old:null,visual,site:selected,draft:null}]);
  const backup={format:'daftar-field-1',book:stored};
  assert.equal(app.db.validate(backup),true);
  assert.equal(app.db.plan(backup,stored,null).same,2);
  assert.equal(item.roundReview,true);assert.equal(item.recoveredDraft,undefined);
  const assign={type:'assign',who:'المسؤول',criterion:'تقرير الفحص'};
  assert.equal(Flow.move(item,assign).ok,false);
  assert.equal(Flow.move({...item,roundReview:false},assign).ok,true);
 }
});
test('missing source site must be supplied without silently choosing the current project',async()=>{
 const d={before:sample.before,scan:sample.scan};
 const {app,events}=setup(d);
 app.start();
 assert.match(events.dialog.html,/name="draftSite"/);
 await events.dialog.submit({draftSite:'  '});
 assert.match(events.warning,/موقع/);assert.equal(events.writes.length,0);
 assert.equal(app.draft(),d);
 await events.dialog.submit({draftSite:'  مشروع الدوحة  '});
 const item=app.book().entries[0];
 assert.equal(item.site,origin);assert.equal(item.title,'معاينة بالصور');
 assert.equal(item.place,'');assert.equal(item.kind,'tool');
 assert.equal(item.before,d.before);assert.equal(item.scan,d.scan);
 assert.equal(app.book().sites.length,2);
 const other=setup(d);other.app.resume();
 assert.equal(other.events.opened[0].draft.site,'');
 assert.equal(other.events.opened[0].draft.before,d.before);
 assert.equal(d.site,undefined);
});
test('a rejected write cannot remove the draft or open another observation',async()=>{
 const {app,events,initial}=setup(sample,{write:async()=>{throw Error('quota')}});
 app.start(true);
 await assert.rejects(events.dialog.submit({}),/quota/);
 assert.equal(app.draft(),sample);assert.equal(app.book(),initial);
 assert.equal(events.opened.length,0);assert.equal(events.closed,0);
});
test('a changed site, stale draft or damaged scan must stop before writing',async()=>{
 for(const action of ['site','draft','invalid']){
  const d=action==='invalid'?{...sample,before:''}:sample;
  const {app,events}=setup(d);
  app.start();
  if(action==='site')app.changeSite('موقع ثالث');
  if(action==='draft')app.changeDraft({...sample,title:'تحديث'});
  await events.dialog.submit({});
  assert.ok(events.warning,action);
  assert.equal(events.writes.length,0);assert.equal(events.opened.length,0);
  assert.equal(events.closed,0);
 }
});
