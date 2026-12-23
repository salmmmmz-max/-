'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const base=path.join(__dirname,'../public');
const files='visual-core.js expert.js lessons.js fusion8.js pairs9.js decision9.js detail91.js anchor10.js scout10.js field7.js field10.js gulf.js field-vote.js vision-client.js'.split(' ');
const ctx=vm.createContext({console,setTimeout,clearTimeout,Intl,atob,btoa});
for(const f of files)vm.runInContext(fs.readFileSync(path.join(base,f),'utf8'),ctx,{filename:f});
vm.runInContext('globalThis.Client=Vision',ctx);
const {Client,Field10,Lessons}=ctx;
const plain=x=>JSON.parse(JSON.stringify(x));
const {cases}=require('./fixtures/vision-d12.json');
const run=id=>plain(Client.assess(structuredClone(cases.find(c=>c.id===id).worker)).whole10);

test('sound concrete the whole-image reader calls plain is a question, not honeycomb',()=>{
 for(const id of ['sound_7073_0','sound_7119_0']){
  assert.equal(cases.find(c=>c.id===id).d11,'honeycomb');
  const r=run(id);
  assert.deepEqual([r.tag,r.first,r.rule],['unsure','honeycomb','d12-doubt']);
 }
});
test('honeycomb with support from the whole-image reader keeps its name',()=>{
 assert.equal(run('sound_7095_1').tag,'honeycomb');
});
test('a crack line on the local map survives a plain verdict or another surface name',()=>{
 const held=run('crack_7084_0');
 assert.equal(cases.find(c=>c.id==='crack_7084_0').d11,'unsure');
 assert.deepEqual([held.tag,held.findings[0].key],['crack','crack']);
 const other=run('crack_7102_0');
 assert.equal(other.tag,'honeycomb');
 assert.ok(other.findings.some(f=>f.key==='crack'&&f.review));
 const both=run('crack_7124_0');
 assert.deepEqual([both.tag,both.first,both.second],['unsure','crack','brokenTile']);
 assert.equal(run('crack_7082_0').tag,'crack');
});
test('clear peeling, stain, mould and spalling are not weakened',()=>{
 for(const [id,tag] of [['cls03_020','peel'],['cls06_082','stain'],['cls00_547','mold'],['cls05_013','spall']])assert.equal(run(id).tag,tag);
 for(const c of cases)assert.ok(Lessons.valid(run(c.id)),c.id);
});

const labels=[...ctx.Fusion8.labels],score=(o)=>Object.fromEntries(labels.map(k=>[k,o[k]??-2]));
const box={x:.1,y:.1,w:.3,h:.3},line=[{key:'crack',value:1.2,low:.5,high:1,box}];
test('hazards, equipment, manual choices and missing scores are never touched',()=>{
 const v=score({control:2,honeycomb:0});
 for(const b of [{tag:'spall',first:'spall'},{tag:'burn',first:'burn'},{tag:'peel',first:'peel'},{tag:'honeycomb',first:'honeycomb',caution:'spall'},
  {tag:'honeycomb',first:'honeycomb',second:'spall'},{tag:'mold',first:'mold',second:'socket'},{tag:'honeycomb',first:'honeycomb',manual:'peel'},
  {tag:'honeycomb',first:'honeycomb',findings:[{key:'spall',risk:true,box}]},{tag:'unsure',first:'crack',second:'spall'}])
  assert.equal(Field10.doubt(b,v,line),b,JSON.stringify(b));
 const b={tag:'honeycomb',first:'honeycomb'};
 assert.equal(Field10.doubt(b,{control:2},line),b);
 assert.equal(Field10.doubt(b,score({control:0,honeycomb:0}),[]),b);
 assert.equal(Field10.doubt(b,v,[{...line[0],value:.99}]).first,'honeycomb');
 assert.equal(Object.keys(b).length,2);
});
test('a crop may add a box to the whole-image result, never rename it',()=>{
 const r={result:null,whole10:{tag:'honeycomb',first:'honeycomb',second:'mold',caution:null,findings:[]}};
 Client.anchor(r,[{scores:score({crack:3}),box}]);
 assert.equal(r.result.tag,'honeycomb');
 assert.deepEqual(plain(r.result.findings),[]);
 Client.anchor(r,[{scores:score({honeycomb:3}),box}]);
 assert.equal(r.result.tag,'honeycomb');
 assert.equal(r.result.findings[0].fromCrop,true);
});

require('../public/visual-core.js');require('../public/field-vote.js');
test('two unresolved hazards are never reduced to one caution',()=>{
 const base={tag:'unsure',first:'spall',second:'glass'};
 assert.deepEqual(globalThis.FieldVote.retainRisk(base,{tag:'ceiling',first:'ceiling',second:'crack'}),{tag:'unsure',first:'spall',second:'glass',caution:null,kept:'base'});
 assert.equal(globalThis.FieldVote.retainRisk({...base,second:'crack'},{tag:'ceiling',first:'ceiling'}).caution,'spall');
});
// The real worker with a hand-driven clock and network. Reader maths is replaced: these tests are about waiting only.
const settle=async()=>{for(let i=0;i<30;i++)await new Promise(r=>setImmediate(r))};
function bench(){
 const src=fs.readFileSync(path.join(base,'recognise.js'),'utf8'),b={now:0,timers:[],asked:{},out:[],hold:new Set(),bytes:0,sessions:0};
 let release=[];
 b.free=async()=>{b.hold.clear();const go=release;release=[];go.forEach(f=>f[1]());await settle()};
 b.only=async n=>{b.hold.delete(n);release.filter(f=>f[0]===n).forEach(f=>f[1]());await settle()};
 b.stuck=()=>{release=[];b.hold.clear()};      // the old requests never answer, new ones work
 b.pass=async ms=>{const to=b.now+ms;for(;;){const t=b.timers.filter(x=>x.on&&x.at<=to).sort((x,y)=>x.at-y.at)[0];if(!t)break;b.now=t.at;t.on=false;t.f();await settle()}b.now=to;await settle()};
 const self={location:{href:'http://x/recognise.js'},postMessage:m=>b.out.push(m)};
 const part=n=>new Uint8Array(n==='dino.v1.2'?7951943:8250000);
 const session=id=>({outputNames:['o'],run:async()=>({o:{data:id,dispose(){}}})});
 const c=vm.createContext({importScripts(){},console:{warn(){}},URL,Float32Array,Uint8Array,Array,Error,AbortController,self,
  setTimeout:(f,ms)=>b.timers.push({f,at:b.now+ms,on:true}),clearTimeout:n=>{if(n)b.timers[n-1].on=false},
  ort:{env:{wasm:{}},Tensor:class{constructor(t,d){this.photo=d[0]}dispose(){}},InferenceSession:{create:async()=>{b.sessions++;return session('s')}}},
  fetch:async(url,o={})=>{
   const n=url.split('/').pop();b.asked[n]=(b.asked[n]||0)+1;
   if(b.hold.has(n))await new Promise((yes,no)=>{release.push([n,yes]);o.signal?.addEventListener('abort',()=>no(Error('aborted')))});
   return {ok:true,json:async()=>n==='field-v5.json'?{confirmation:{}}:{n},arrayBuffer:async()=>part(n).buffer};
  },
  loadParts:async(urls,x,y,{signal,step})=>{await c.fetch(urls[0],{signal});step();return 'bytes'},
  VisualCore:{unpack:()=>[],details:()=>[],local:()=>'base',combine:()=>null},Expert:{family:()=>-1},Regions:{},
  FieldVote:{evaluate:()=>null},Gulf:{read:()=>'gulf'},Field7:{read:()=>({maps:'maps'})},
  Fusion8:{read:()=>'fusion'},Decision9:{read:()=>'paired'},Detail91:{read:()=>'fine'},Field10:{read:()=>'scene'}});
 vm.runInContext(src,c);
 b.photo=async id=>{self.onmessage({data:{id,rgba:new Uint8Array(224*224*4),slot:0,pair:-1}});await settle()};
 return b;
}
const addons=['specialists-v4.json','field-v5.json','gulf-v6.json','field-v7.json','decision9.json','detail91.json','field10.json','fusion8.json','clip8.q.0'];
const whole=m=>m.scores==='base'&&!m.error&&!m.reduced&&!!m.scene&&!!m.fine;
for(const set of [...addons.map(n=>[n]),addons,['field-v5.json','decision9.json'],['decision9.json','clip8.q.0']])test('a stuck '+(set.length>3?'set of all add-on files':set.join(' + '))+' never costs the first reading, and the next photo recovers',async()=>{
 const b=bench();set.forEach(n=>b.hold.add(n));
 await b.photo(1);assert.equal(b.out.length,0);
 await b.pass(30000);
 assert.equal(b.out.length,1);const [m]=b.out;
 assert.deepEqual([m.id,m.scores,m.error],[1,'base',undefined]);
 // Either marked as reduced, or a later reader is missing, which the client shows as an older version.
 if(set[0]!=='specialists-v4.json'||set.length>1)assert.equal(whole(m),false);
 b.stuck();await b.photo(2);await b.pass(100);
 assert.equal(b.out.length,2);assert.equal(b.out[1].id,2);assert.equal(whole(b.out[1]),true);
 await b.pass(200000);assert.equal(b.out.length,2);
});
test('a download that is only slow is kept, not started again, and serves the next photo',async()=>{
 const b=bench();['clip8.q.0','field10.json'].forEach(n=>b.hold.add(n));
 await b.photo(1);await b.pass(30000);assert.equal(b.out[0].reduced,true);
 await b.free();await b.photo(2);await b.pass(10);
 assert.equal(whole(b.out[1]),true);assert.deepEqual([b.asked['clip8.q.0'],b.sessions],[1,2]);
 await b.photo(3);await b.pass(10);assert.equal(whole(b.out[2]),true);assert.equal(b.sessions,2);
});
test('on a link that stays weak the second photo waits less, and the wait ends before the client gives up',async()=>{
 const b=bench();b.hold.add('field-v5.json');
 await b.photo(1);await b.pass(30000);assert.equal(b.out.length,1);
 await b.photo(2);await b.pass(8000);assert.equal(b.out.length,2);assert.equal(b.out[1].reduced,true);
 // The first model itself took 50 s: what is left of the wait is shorter, and the reading still arrives before 85 s.
 const late=bench();late.hold.add('dino.v1.0');
 await late.photo(1);await late.pass(50000);assert.equal(late.out.length,0);
 await late.free();
 assert.equal(late.out.length,1);
 const both=bench();['dino.v1.0','decision9.json'].forEach(n=>both.hold.add(n));
 await both.photo(1);await both.pass(50000);
 await both.only('dino.v1.0');await both.pass(10000);
 assert.equal(both.out.length,1);assert.equal(both.now,60000);assert.equal(both.out[0].scores,'base');assert.equal(both.out[0].error,undefined);
});
test('a stuck or cancelled part ends the big download and a slow one reports each piece',async t=>{
 require('../public/parts8.js');
 let n=0;const stop=new AbortController();
 t.mock.method(globalThis,'fetch',async(u,o)=>new Response(new ReadableStream({start(c){
  c.enqueue(Uint8Array.of(1));c.enqueue(Uint8Array.of(2,3));
  if(u==='b')o.signal.addEventListener('abort',()=>c.error(Error('aborted')));else c.close();
 }})));
 assert.deepEqual([...await loadParts(['a','a'],[3,3],null,{signal:stop.signal,step:()=>n++})],[1,2,3,1,2,3]);
 assert.equal(n,4);
 const held=loadParts(['b'],[3],null,{signal:stop.signal,step(){}});stop.abort();await assert.rejects(held,/aborted/);
});
// The offline worker with a hand-driven clock.
function offline({room=0,quota=false}={}){
 const code=fs.readFileSync(path.join(base,'sw.js'),'utf8'),stores=new Map(),on={},b={asked:{},timers:[],stuck:new Set(),full:quota,said:[]};
 const open=async n=>{if(b.fail){b.fail=0;throw Error('storage')}if(!stores.has(n))stores.set(n,new Map());const m=stores.get(n);return {match:async u=>m.get(u)?.clone(),delete:async u=>m.delete(u),keys:async()=>[...m.keys()].map(url=>({url})),
  put:async(u,v)=>{await b.beforePut?.(n,u);if(b.full&&/clip8\.q\.[3-9]/.test(u))throw Object.assign(Error('quota'),{name:'QuotaExceededError'});m.set(u,v)}}};
 b.clock=1e12;b.stores=stores;b.room=room;
 b.boot=(script=code)=>{
  const self={registration:{scope:'https://x/'},location:{origin:'https://x'},navigator:{storage:{estimate:async()=>({quota:b.room,usage:0})}},addEventListener:(n,f)=>on[n]=f,skipWaiting:async()=>{},clients:{claim:async()=>{}}};
  vm.runInContext(script,vm.createContext({self,caches:{open,keys:async()=>{if(b.keysFail){b.keysFail=false;throw Error('storage')}return [...stores.keys()]},delete:async n=>stores.delete(n)},URL,Response,Headers,Blob,AbortController,Date:{now:()=>b.clock},Number,
   setTimeout:(f,ms)=>ms<20000?setTimeout(f,0):b.timers.push({f,on:true}),clearTimeout:n=>{if(typeof n==='number'&&b.timers[n-1])b.timers[n-1].on=false},
   fetch:async(u,o={})=>{const url=u.url||u,n=url.split('/').pop();b.asked[n]=(b.asked[n]||0)+1;
    if(b.offline||n===b.down)throw Error('offline');
    if(b.stuck.has(n))await new Promise((_,no)=>o.signal?.addEventListener('abort',()=>no(Error('aborted'))));
    return new Response('sheetTitle '+n+(b.text||''),{headers:{'content-type':'text/plain','content-encoding':'gzip'}})}}));
 };
 b.boot();
 b.activate=()=>{let p;on.activate({waitUntil:x=>p=x});return p};
 b.fetcher=()=>{const f=on.fetch;return n=>{let p;f({request:{url:n,method:"GET"},respondWith:x=>p=x});return p}};
 b.install=()=>{let p;on.install({waitUntil:x=>p=x});return p};
 b.prepare=()=>new Promise(done=>on.message({data:'prepare-vision',waitUntil(){},source:{postMessage:m=>{b.said.push(m);done(m)}}}));
 b.get=n=>{let p;on.fetch({request:{url:'https://x/vision/'+n,method:'GET',mode:'cors'},respondWith:x=>p=x});return p};
 b.expire=async()=>{for(const t of b.timers)if(t.on){t.on=false;t.f()}await settle()};
 return b;
}
test('a file stuck in the offline worker is dropped after 20 s without a byte, and the next request gets it',async()=>{
 const b=offline();b.stuck.add('decision9.json');
 let answered=false;const first=b.get('decision9.json').then(()=>{answered=true},()=>{answered=true});await settle();
 assert.equal(answered,false);
 b.stuck.clear();await b.expire();await first;assert.equal(answered,true);
 const res=await b.get('decision9.json');assert.equal(await res.text(),'sheetTitle decision9.json');
 assert.ok(b.stores.get('daftar-vision-1').has('https://x/vision/decision9.json'));
});
test('a phone without room does not download the big model again at every opening',async()=>{
 const b=offline({quota:true});
 assert.equal((await b.prepare()).space,true);
 const big=()=>Object.entries(b.asked).filter(([n])=>n.startsWith('clip8')).reduce((s,[,n])=>s+n,0),spent=big();
 assert.equal([...b.stores.get('daftar-vision-1').keys()].some(u=>u.includes('clip8')),false);
 for(let i=0;i<3;i++){b.boot();assert.equal((await b.prepare()).space,true)}
 assert.equal(big(),spent);
 // The browser's estimate is a fixed allowance, so a large figure there must not start the download again.
 b.room=1e10;b.boot();assert.equal((await b.prepare()).space,true);assert.equal(big(),spent);
 b.full=false;b.clock+=864e5+1;b.boot();assert.deepEqual({...await b.prepare()},{type:'vision-ready',ok:true,space:false});
});
test('an update under the same version name changes every file together or none',async()=>{
 const b=offline();b.text='A';await b.install();await b.activate();
 const name=[...b.stores.keys()][0],files=[...b.stores.get(name).keys()],old=b.fetcher();
 const verify=async(fetcher,label)=>{
  assert.ok(files.length>50);
  for(const url of files)assert.equal(await (await fetcher(url)).text(),'sheetTitle '+url.split('/').pop()+label,url);
 };
 await verify(old,'A');
 b.text='B';b.down='materials.js';b.boot();await assert.rejects(b.install());
 await verify(old,'A');
 b.down='';let observed=0;
 b.beforePut=async(key,url)=>{
  assert.notEqual(key,name);
  if(url.endsWith('/recognise.js')){
   await verify(old,'A');observed++;
   throw Object.assign(Error('quota'),{name:'QuotaExceededError'});
  }
 };
 b.boot();await assert.rejects(b.install());assert.equal(observed,3);
 assert.deepEqual([...b.stores.keys()].filter(n=>n!=='daftar-vision-1'),[name]);
 b.boot();await verify(b.fetcher(),'A');
 b.beforePut=null;b.boot();await b.install();await verify(old,'A');
 b.boot();await b.activate();await verify(b.fetcher(),'B');
 assert.equal(b.stores.has(name),false);
 b.boot();await verify(b.fetcher(),'B');
 // The phone fails to read its storage once: the same worker opens the notebook on the next request.
 assert.ok(files.includes('https://x/field-capture.js'));
 b.offline=true;
 for(const fault of ['fail','keysFail']){
  b.boot();const get=b.fetcher();b[fault]=true;
  await assert.rejects(get('https://x/notebook.html'));
  assert.equal(await (await get('https://x/notebook.html')).text(),'sheetTitle notebook.htmlB');
  await verify(get,'B');
 }
});
test('a restarted old worker cannot select a same-version build while its added asset is missing',async()=>{
 const b=offline();b.text='A';await b.install();await b.activate();
 const code=fs.readFileSync(path.join(base,'sw.js'),'utf8');
 const extra=code.replace("'recognise.js'];","'recognise.js','extra.js'];");
 assert.notEqual(extra,code);
 b.text='B';b.boot(extra);
 let seen=0;
 b.beforePut=async(key,url)=>{
  if(!url.endsWith('/extra.js'))return;
  // By now the old manifest may already be complete in the new generation.
  await new Promise(resolve=>setTimeout(resolve,20));
  b.boot();
  const served=await b.fetcher()('https://x/notebook.html');
  if((await served.text()).endsWith('A'))seen++;
  throw Error('interrupted');
 };
 await assert.rejects(b.install());
 assert.equal(seen,3);
});
