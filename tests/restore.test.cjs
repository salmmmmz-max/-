'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
require('../public/flow.js');require('../public/visual-core.js');require('../public/calc.js');
const {Flow,VisualCore,Q}=globalThis;
const src=f=>fs.readFileSync(path.join(__dirname,'../public',f+'.js'),'utf8');
const db=ctx=>vm.runInNewContext(src('store')+'\nDB;',{Flow,VisualCore,Q,...ctx});
const DB=db();
const item=Flow.fresh({id:'row-1',title:'أصل',site:'أ',place:'غرفة',kind:'tool'},12);
const before='data:image/jpeg;base64,AA==';
const draft={site:'',kind:'power',title:'مسوّدة',before,scan:{tag:'socket',manual:'burn',answer:'a'}};
const local={sites:['أ'],entries:[item],rev:2};
const backup=(book=local,d)=>({format:'daftar-field-1',book,draft:d});
const other={...item,updated:13,title:'نسخة',before,scan:draft.scan};
const input=backup({sites:['أ','ب'],entries:[other,{...item,id:'row-2',site:'ب'}]},draft);
let seq=0;
const id=()=> 'saved-'+(++seq);
test('old backups and equivalent, reordered records are kept without duplicate writes',()=>{
 const {draft:unused,...old}=backup({sites:['أ'],entries:[{kind:'tool',...item}]});
 assert.ok(DB.validate(old));
 const p=DB.plan(old,local,draft);
 assert.equal(p.same,1);assert.equal(p.draftMode,'none');
 assert.equal(DB.merge(local,p,true,true,id).changed,false);
});
test('draft safety, privacy and shape checks run before preview',()=>{
 for(const invalid of [{},'bad',{...draft,before:'file'},{...draft,scan:{tag:'bad'}},{...draft,site:8},{...draft,extra:'unexpected'},{...draft,coverageUnknown:1},{...draft,scan:{tag:'socket',danger:'yes'}},{...draft,scan:{tag:'socket',focus:{x:.8,y:.8,w:.5,h:.5},whole:{tag:'masonry'}}}]){
  assert.throws(()=>DB.plan(backup(local,invalid),local,null));
 }
 assert.equal(db({Guard:{valid:()=>false}}).validate(backup(local,draft)),false);
 assert.equal(DB.validate(backup(local,draft)),true);
 assert.equal(DB.validate(backup({...local,entries:[null]})),false);
});
test('recovered draft includes its image, manual correction and reimport is idempotent',()=>{
 const p=DB.plan(input,local,null);
 assert.equal(p.additions.length,1);assert.equal(p.conflicts.length,1);assert.equal(p.draftMode,'restore');
 const r=DB.merge(local,p,false,false,id);
 assert.equal(r.recover,draft);assert.equal(r.count,1);assert.ok(r.next.entries.includes(item));
 const second=DB.plan(input,r.next,r.recover);
 assert.equal(second.draftMode,'same');assert.equal(second.conflicts.length,1);
 assert.equal(DB.merge(r.next,second,false,false,id).changed,false);
});
test('conflicting copies are opt-in and do not duplicate when restored repeatedly',()=>{
 const prior={title:'قبل'},p=DB.plan(input,local,prior);
 assert.equal(p.draftMode,'conflict');
 const keep=DB.merge(local,p,false,false,id);
 assert.equal(keep.count,1);assert.equal(keep.recover,null);
 const both=DB.merge(local,p,true,true,id,123);
 assert.equal(both.count,3);assert.equal(both.recover,null);
 assert.ok(both.next.entries.includes(item));
 const c=both.next.entries.find(b=>b.importedFrom===item.id);
 assert.ok(c&&c.id!==item.id&&c.before===before&&c.scan.manual==='burn');
 assert.ok(both.next.entries.some(b=>b.recoveredDraft&&b.site==='مسودات مسترجعة'&&b.before===before));
 const repeat=DB.plan(input,both.next,prior);
 assert.equal(repeat.same,2);assert.equal(repeat.conflicts.length,0);assert.equal(repeat.draftMode,'same');
 assert.equal(DB.merge(both.next,repeat,true,true,id).changed,false);
 assert.equal(local.entries.length,1);
 assert.throws(()=>DB.merge(local,p,true,true,()=>item.id));
});
test('backup includes the active photo draft and excludes the demo',async()=>{
 let out,file='',blocked=false;
 const ctx={real:local,draft,DB,activeDemo:false,storageOK:true,Blob,today:()=> '2026-12-20',toast:()=>{},warn:()=>blocked=true};
 const photo='data:image/jpeg;base64,AA==';
 const round={site:'أ',shared:'',memo:'رطوبة المجلس',due:'',rows:[{title:'رطوبة',raw:'رطوبة',kind:'tool',place:'المجلس',flags:[],take:true,before:photo,photos:[photo]}]};
 assert.ok(DB.validate({...backup(local,draft),round}));
 assert.equal(DB.validate({...backup(local,draft),round:{...round,rows:[{...round.rows[0],photos:['https://example.org/private.jpg']}]}}),false);
 vm.runInNewContext(src('out')+'\nfileLink=save;backup();',{...ctx,Quick11:{snapshot:()=>({rev:1,data:round})},save:(b,n)=>{out=b;file=n}});
 const raw=JSON.parse(await out.text());assert.ok(DB.validate(raw));
 assert.deepEqual(raw.draft,draft);assert.equal(file,'Daftar-2026-12-20.json');
 vm.runInNewContext(src('out')+'\nbackup();',{...ctx,activeDemo:true});
 assert.ok(blocked);
});
// Minimal transaction double for the two data keys and their revisions.
// Each run works on a private copy and commits only after every request succeeds.
function memory(){
 let rows=new Map(),failKey;
 const instance={transaction(){
  const working=new Map(rows),queue=[];let stopped=false;
  const tx={abort(){stopped=true},objectStore(){return {
   get(key){const req={};queue.push(()=>{req.result=working.get(key);req.onsuccess?.()});return req},
   put(v,k){queue.push(()=>{if(k===failKey){tx.error=Error('quota');tx.abort()}else working.set(k,v)})},
   delete(k){queue.push(()=>working.delete(k))}
  }}};
  queueMicrotask(()=>{while(!stopped&&queue.length)queue.shift()();if(stopped)tx.onabort();else{rows=working;tx.oncomplete()}});return tx;
 }};
 return {open(){const q={result:instance};queueMicrotask(()=>q.onsuccess());return q},fail:k=>failKey=k};
}
test('two tabs cannot clear one another’s draft or partially restore on quota failure',async()=>{
 const indexedDB=memory(),a=db({indexedDB}),b=db({indexedDB});
 const empty={sites:[],entries:[],rev:0};
 await a.open();await b.open();await a.read('draft');await b.read('draft');await a.draft(draft);
 await assert.rejects(()=>b.draft({title:'متزامن'}),/المسوّدة/);
 await assert.rejects(()=>b.put(local,empty,true),/المسوّدة/);
 assert.equal(await b.load(),undefined);assert.equal(await b.read('draft'),draft);
 await a.draft(null);indexedDB.fail('entry:'+item.id);
 await assert.rejects(()=>a.put(local,empty,false,draft),/quota/);
 assert.equal(await a.load(),undefined);assert.equal(await a.read('draft'),undefined);
 indexedDB.fail(undefined);
 await a.put(local,empty,false,draft);
 assert.equal((await a.load()).entries[0].title,item.title);assert.equal(await a.read('draft'),draft);
});
test('A round draft and a note draft coexist. Stale saves and failed batch writes clear neither draft nor part of the batch',async()=>{
 const indexedDB=memory(),a=db({indexedDB}),b=db({indexedDB}),empty={sites:[],entries:[],rev:0};
 await a.open();await b.open();await a.read('draft');await a.draft(draft);
 const d={site:'A',rows:[item,other]};await a.walk({rev:0,data:d});
 const batch={...local,entries:[item,{...other,id:'row-2'}]};
 await assert.rejects(()=>b.put(batch,empty,false,null,{rev:0,data:null}),/الجولة/);
 assert.equal(await a.load(),undefined);
 indexedDB.fail('entry:row-2');
 await assert.rejects(()=>a.put(batch,empty,false,null,{rev:1,data:null}),/quota/);
 assert.equal(await a.load(),undefined);assert.equal((await a.read('round11')).data,d);
 indexedDB.fail(undefined);await a.put(batch,empty,false,null,{rev:1,data:null});
 assert.equal((await a.load()).entries.length,2);assert.equal((await a.read('round11')).data,null);
 assert.equal(await a.read('draft'),draft);await assert.rejects(()=>b.walk({rev:1,data:d}),/الجولة/);
});
test('D7 review historical alternative signoffs without losing evidence or duplicating on replay',()=>{
 const submitted=new Date(2026,11,22,11,2).getTime(),closed=submitted+60000;
 const ok={...item,id:'ok',hidden:true,covered:submitted,submitted,closed,updated:closed,state:'accepted',
  alt:Flow.methods[0],reference:'TEST-1',retestDate:'2026-12-22',retestResult:'سليم',before,after:before,
  history:[...item.history,{at:closed,text:'استلام',photo:before}]};
 const legacy={...ok,id:'legacy'};
 delete legacy.retestDate;delete legacy.retestResult;
 const entries=[ok,item,legacy,{...ok,id:'blank',retestResult:' '},...['2026-12-21','2026-12-23','2026-02-30'].map((retestDate,i)=>({...ok,id:'bad'+i,retestDate}))];
 const raw=JSON.parse(JSON.stringify(backup({sites:['أ'],entries})));
 const empty={sites:[],entries:[],rev:0};
 const result=DB.merge(empty,DB.plan(raw,empty),false,false,()=>assert.fail()).next;
 assert.equal(result.entries[0].state,'accepted');
 assert.equal(result.entries[1].state,'open');
 for(const b of result.entries.slice(2)){
  assert.equal(b.state,'submitted');
  assert.equal(b.history[1].photo,before);
  assert.equal(b.reference,'TEST-1');
  assert.equal(b.after,before);
  assert.equal(Flow.move(b,{type:'accept',confirm:true},closed+1).ok,false);
 }
 assert.ok(DB.validate(backup(result)));
 assert.equal(DB.plan(raw,result).same,entries.length);
 assert.equal(raw.book.entries[2].state,'accepted');
});
test('clock rollback preserves the real event time and exportable measurements including old saves',()=>{
 const log=vm.runInNewContext(src('ui')+'\nlog',{document:{querySelector:()=>({})},Date:{now:()=>5}});
 const b=log(item,{items:[{kind:'paint',rows:[{l:50,w:1}]}]},'حصر');
 assert.equal(b.history.at(-1).at,5);
 assert.ok(DB.validate(backup({...local,entries:[b]})));
 const broken={...b,updated:5};
 const raw=backup({...local,entries:[broken]});
 const repaired=DB.prepare(raw.book);
 assert.ok(DB.validate(backup(repaired)));
 assert.equal(repaired.entries[0].updated,12);
 assert.equal(repaired.entries[0].history.at(-1).at,5);
 assert.equal(DB.plan(raw,repaired).same,1);
});
