'use strict';
const version='daftar-field-day-49',model='daftar-vision-1';
const shell=['field-capture.js','round11.js','quick11.js','drafts11.js','dispatch11.js','daylog11.js','materials.js','supply11.js','walk11.js','dispatch11.css','daylog11.css','supply11.css','walk11.css','quick11.css','anchor10.js','field10.js','scout10.js','detail91.js','pairs9.js','decision9.js','fusion8.js','parts8.js','field7.js','lessons.js','d7.css','gulf.js','local-vote.js','field-vote.js','regions.js','expert.js','changes.js','frames.js','video.js','revisit.js','notebook.html','style.css','app.png','logo.svg','Regular.ttf','Bold.ttf','villa.svg','manifest.webmanifest','calc.js','flow.js','store.js','camera.js','ui.js','book.js','takeoff.js','out.js','start.js','scan.js','guard.js','orders.js','field-guide.js','scan.css','visual-core.js','vision-client.js','recognise.js'];
const extended=["field10.json","detail91.json","decision9.json","fusion8.json", "clip8.q.0", "clip8.q.1", "clip8.q.2", "clip8.q.3", "clip8.q.4", "clip8.q.5", "clip8.q.6", "clip8.q.7", "clip8.q.8", "clip8.q.9", "clip8.q.10"].map(n=>'vision/'+n);
const assets=[...extended,...['field-v7.json','gulf-v6.json','field-v5.json','specialists-v4.json','field-v3.json','ort.wasm.min.js','ort-wasm-simd-threaded.mjs','ort-wasm-simd-threaded.wasm','dino.v1.0','dino.v1.1','dino.v1.2'].map(n=>'vision/'+n)];
const at=n=>new URL(n,self.registration.scope).href;
const inFlight=new Map();
let partialCleanup=null,stopCaching=false;
const secondary=extended.filter(n=>n.includes('clip8.q.'));
// A phone with no room must not download the big model again at every opening. Ask again after a day.
// The browser's own estimate is no help: it reports a share of the disk or a fixed allowance, not the room left.
const full='vision/no-room',DAY=864e5;
async function noRoom(){
 const cache=await caches.open(model),seen=await cache.match(at(full));
 if(!seen)return false;
 if(!(Date.now()-Number(await seen.text())<DAY)){await cache.delete(at(full));return false}
 return true;
}
async function dropIncompleteModel(){
 // A partial set is unusable offline. Never evict a complete model, the notebook, or user records.
 const cache=await caches.open(model);
 const names=new Set((await cache.keys()).map(r=>r.url));
 if(secondary.every(n=>names.has(at(n))))return false;
 const partial=secondary.filter(n=>names.has(at(n)));
 for(const n of partial)await cache.delete(at(n));
 try{await cache.put(at(full),new Response(String(Date.now())))}catch{}
 return !!partial.length;
}
// A download that brings nothing for this long is dropped, so the next try starts fresh instead of joining a stuck one.
const STUCK=20000;
async function pull(url,options){
 const stop=new AbortController();let t;
 const alive=()=>{clearTimeout(t);t=setTimeout(()=>stop.abort(),STUCK)};alive();
 try{
  const r=await fetch(url,{...options,signal:stop.signal}),reader=r.ok&&r.body?.getReader?.();
  if(!reader)return r;
  const parts=[],headers=new Headers(r.headers);
  for(;;){const {done,value}=await reader.read();if(done)break;alive();parts.push(value)}
  headers.delete('content-encoding');headers.delete('content-length');
  return new Response(new Blob(parts),{status:r.status,statusText:r.statusText,headers});
 }finally{clearTimeout(t)}
}
function prepare(group,name,force=false){
 const url=at(name);
 if(!inFlight.has(url))inFlight.set(url,(async()=>{
  const cache=await caches.open(group);
  if(!force&&await cache.match(url))return;
  const r=await pull(url,{cache:'reload',redirect:name==='notebook.html'?'follow':'error',mode:'same-origin'});
  const mime=r.headers.get('content-type')||'';
  if(!r.ok||(name==='notebook.html'?!(await r.clone().text()).includes('sheetTitle'):mime.includes('text/html')))throw Error('unavailable');
  try{await cache.put(url,r.redirected?new Response(r.body,{headers:r.headers,status:r.status}):r)}
  catch(err){
   if(err.name==='QuotaExceededError'||/quota/i.test(err.message)){
    if(secondary.includes(name))stopCaching=true;
    await (partialCleanup??=dropIncompleteModel().finally(()=>partialCleanup=null));
   }
   throw err;
  }
 })().finally(()=>inFlight.delete(url)));
 return inFlight.get(url);
}
// Mobile networks may reset dozens of parallel cold-cache requests. Keep the last
// working installation intact until every new asset has been checked and stored.
async function pool(files,group,force=false,parallel=3){
 let next=0;
 const failures=[];
 await Promise.all(Array.from({length:parallel},async()=>{
  while(next<files.length){
   const n=files[next++];
   for(let tries=0;tries<3;tries++){
    try{await prepare(group,n,force);break}
    catch(e){
     if(tries===2)failures.push(n);
     else await new Promise(resolve=>setTimeout(resolve,300*(1+tries)));
    }
   }
  }
 }));
 return failures;
}
// Never overwrite the cache serving a running worker. A fresh worker recovers the
// newest complete generation even if installation was interrupted by process death.
let selected;
async function generations(){
 return (await caches.keys()).filter(k=>k===version||k.startsWith(version+'-g'))
  .sort((a,b)=>generation(b)-generation(a));
}
const generation=k=>Number(k?.slice(version.length+2))||0;
async function complete(key){
 const files=new Set((await (await caches.open(key)).keys()).map(r=>r.url));
 return shell.every(n=>files.has(at(n)));
}
async function current(){
 for(const key of await generations())if(await complete(key))return key;
 throw Error('No complete offline shell');
}
const activeShell=()=>selected??=current().catch(e=>{selected=null;throw e});
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const keys=await generations();
 const target=keys.length?version+'-g'+(generation(keys[0])+1):version;
 try{
  // notebook.html is required by every old manifest. Keep it absent until
  // all new assets have landed, even if the old worker restarts mid-install.
  const missing=await pool(shell.filter(n=>n!=='notebook.html'),target,true);
  if(!missing.length)missing.push(...await pool(['notebook.html'],target,true));
  if(missing.length||!await complete(target))throw Error('Incomplete offline shell: '+missing.join(','));
  await self.skipWaiting();
  selected=Promise.resolve(target);
 }catch(err){await caches.delete(target);throw err}
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 const live=await activeShell();
 for(const key of await caches.keys())if(key.startsWith('daftar-')&&key!==live&&key!==model)await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener('message',e=>{
 if(e.data!=='prepare-vision')return;
 e.waitUntil((async()=>{
  const results=await pool(assets.filter(n=>!extended.includes(n)),model,false,2);
  stopCaching=await noRoom().catch(()=>false);
  for(const n of extended){
   if(stopCaching){results.push('capacity');break}
   let kept=false;
   for(let tries=0;tries<3&&!kept&&!stopCaching;tries++)try{await prepare(model,n);kept=true}catch{await new Promise(r=>setTimeout(r,1000*(1+tries)))}
   if(!kept){results.push('missing');break}
  }
  e.source?.postMessage({type:'vision-ready',ok:!results.length,space:stopCaching});
 })());
});
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url);
 if(e.request.method!=='GET'||url.origin!==self.location.origin)return;
 let name=url.pathname.slice(new URL(self.registration.scope).pathname.length);
 if((name===''||name==='index.html'||name==='notebook'||name==='notebook/')&&e.request.mode==='navigate')name='notebook.html';
 const group=shell.includes(name)?version:assets.includes(name)?model:null;
 if(!group)return;
 if(group===model&&secondary.includes(name)&&stopCaching)return;
 e.respondWith((async()=>{
  try{
   const cache=await caches.open(group===version?await activeShell():group);
   const r=await cache.match(at(name));if(r)return r;
   if(group===version)return fetch(e.request);
   await prepare(group,name);
   const loaded=await cache.match(at(name));if(loaded)return loaded;
  }catch{}
  return fetch(e.request);
 })());
});
