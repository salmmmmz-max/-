const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
// The page goes to the browser's back cache with a form open: pagehide first, then the hidden-page flush asks to write.
test('leaving the page ends the open write and starts none, coming back writes again',async()=>{
 const on={},made=[];
 const db={transaction:()=>{const tx={aborted:false,abort(){this.aborted=true;this.onabort?.()},objectStore:()=>({get:()=>({}),put:()=>({}),delete:()=>({}),count:()=>({})})};made.push(tx);return tx}};
 const c=vm.createContext({window:{addEventListener:(n,f)=>on[n]=f},structuredClone,console,setTimeout,clearTimeout,
  indexedDB:{open:()=>{const q={result:db};queueMicrotask(()=>q.onsuccess());return q}}});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../public/store.js'),'utf8')+';globalThis.D=DB',c);
 await c.D.open();
 const first=c.D.draft({title:'أ'});assert.equal(made.length,1);
 on.pagehide({persisted:true});await assert.rejects(first);assert.equal(made[0].aborted,true);
 await assert.rejects(c.D.draft({title:'ب'}));assert.equal(made.length,1);
 on.pageshow({persisted:true});
 const again=c.D.draft({title:'ج'});assert.equal(made.length,2);made[1].oncomplete();await again;
 on.pagehide({persisted:true});assert.equal(made[1].aborted,false);
});
test('pagehide fences simultaneous reads and writes even without the back cache',async()=>{
 const events={},transactions=[];
 const db={transaction(){
  const tx={objectStore:()=>({get:()=>({})}),abort(){this.ended=true;this.onabort()}};
  transactions.push(tx);return tx;
 }};
 const ctx=vm.createContext({window:{addEventListener:(name,handler)=>events[name]=handler},
  indexedDB:{open(){const req={result:db};queueMicrotask(()=>req.onsuccess());return req}}});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../public/store.js'),'utf8')+';globalThis.store=DB',ctx);
 const d=ctx.store;await d.open();
 const open=[d.load(),d.read('draft'),d.walk({rev:1,data:{}})];
 events.pagehide({persisted:false});
 await Promise.all(open.map(p=>assert.rejects(p)));
 assert.equal(transactions.length,3);
 assert.ok(transactions.every(t=>t.ended));
 await assert.rejects(d.read('round11'));await assert.rejects(d.walk({rev:1,data:{}}));
 assert.equal(transactions.length,3);
 events.pageshow({persisted:false});
 const read=d.load();transactions.at(-1).oncomplete();await read;
});
test('a second rapid exit keeps both conflict versions for independent export',()=>{
 const events={},data=new Map();
 const sessionStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 const ctx=vm.createContext({sessionStorage,window:{addEventListener:(k,f)=>events[k]=f}});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../public/store.js'),'utf8')+';globalThis.store=DB',ctx);
 for(const key of ['draft','round']){
  for(const [rev,title] of [[1,'قديم'],[2,'جديد'],[2,'جديد'],[2,'أحدث']]){
   events.pageshow({});
   ctx.store.stage(key,{title},rev);
   events.pagehide({});
  }
  assert.deepEqual([...data].filter(([k])=>k.startsWith('daftar-leave-1:'+key)).map(([,v])=>JSON.parse(v).value.title),['قديم','جديد','أحدث']);
 }
});
test('one shared reopen only before a transaction, respecting pagehide and abort',async()=>{
 const events={},txs=[];
 let opens=0,closed=false,attempts=0;
 const invalid=()=>Object.assign(Error('closed'),{name:'InvalidStateError'});
 const ctx=vm.createContext({window:{addEventListener:(n,f)=>events[n]=f},indexedDB:{open(){
  const id=++opens;
  const q={result:{transaction(){
   attempts++;
   if(id===1||closed)throw invalid();
   const tx={objectStore:()=>({get:()=>({})}),abort(){this.onabort()}};
   txs.push(tx);queueMicrotask(()=>id===2&&tx.oncomplete());return tx;
  }}};
  queueMicrotask(()=>q.onsuccess());return q;
 }}});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../public/store.js'),'utf8')+';globalThis.d=DB',ctx);
 const d=ctx.d;await d.open();
 await Promise.all([d.draft({title:'أ'}),d.load()]);
 assert.deepEqual([opens,txs.length],[2,2]);
 closed=true;attempts=0;
 await assert.rejects(d.load(),{name:'InvalidStateError'});
 assert.deepEqual([opens,attempts],[3,2]);
 const pending=d.draft({title:'ب'});events.pagehide();closed=false;
 await assert.rejects(pending,/مغادرة/);assert.equal(txs.length,2);
 events.pageshow();
 const read=d.load(),tx=txs.at(-1);tx.error=invalid();tx.abort();
 await assert.rejects(read,{name:'InvalidStateError'});
 assert.deepEqual([opens,txs.length],[4,3]);
});
test('a page that lost the storage process opens the database through a fresh frame, and again after a second loss',async()=>{
 const frames=[];let live=0;
 const source=(ok,id)=>({open(){const q={error:Object.assign(Error('Connection to Indexed Database server lost'),{name:'UnknownError'}),result:{transaction(){
  if(live!==id)throw Object.assign(Error('closing'),{name:'InvalidStateError'});
  const tx={objectStore:()=>({get:()=>({}),put:()=>({})}),abort(){}};queueMicrotask(()=>queueMicrotask(()=>tx.oncomplete()));return tx;
 }}};queueMicrotask(()=>ok()?(live=id,q.onsuccess()):q.onerror());return q}});
 let first=true;
 const document={createElement:()=>{const f={remove(){this.gone=true}};f.contentWindow={indexedDB:source(()=>true,frames.length+1)};frames.push(f);return f},body:{append(){}}};
 const ctx=vm.createContext({window:{addEventListener(){}},document,indexedDB:source(()=>first,0)});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../public/store.js'),'utf8')+';globalThis.store=DB',ctx);
 await ctx.store.open();first=false;
 for(const n of [1,2]){
  live=-1;await Promise.all([ctx.store.draft({title:'أ'}),ctx.store.load()]);
  assert.equal(frames.length,n);assert.equal(live,n);
 }
 assert.equal(frames[0].gone,true);
});

test('no blank-frame retry on permission, quota, or unknown disk errors; lost-server fallback is bounded',async()=>{
 let reason,frames=0,removed=0,opens=0;
 const source={open(){
  opens++;
  const q={result:{transaction(){throw Object.assign(Error(),{name:'InvalidStateError'})}}};
  queueMicrotask(()=>{if(reason){q.error=reason;q.onerror()}else q.onsuccess()});
  return q;
 }};
 const document={body:{append(){}},createElement(){frames++;return {contentWindow:{indexedDB:source},remove(){removed++}}}};
 const ctx=vm.createContext({document,indexedDB:source});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../public/store.js'),'utf8')+';globalThis.store=DB',ctx);
 await ctx.store.open();
 for(const name of ['SecurityError','QuotaExceededError','UnknownError']){
  reason=Object.assign(Error('disk'),{name});
  await assert.rejects(ctx.store.load(),{name});
  assert.equal(frames,0);
 }
 reason=Object.assign(Error('Connection to Indexed Database server lost'),{name:'UnknownError'});
 await assert.rejects(ctx.store.load(),{name:'UnknownError'});
 assert.deepEqual([opens,frames,removed],[6,1,1]);
});
