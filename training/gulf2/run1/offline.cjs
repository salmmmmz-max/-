#!/usr/bin/env node
'use strict';
// The real notebook page with its service worker: open once, store the reader, stop the server, open again and read photos.
//   PHOTOS=<folder> node offline.cjs <public> <regions.json> <answers.jsonl> [how many] [weights.json]
// The answers must equal those app.cjs saved online. Any request that leaves the page's own origin fails the test.
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright'),{serve}=require('./app.cjs');
(async()=>{
 const [root,list,answers,n='12',weights]=process.argv.slice(2),photos=path.resolve(process.env.PHOTOS||'.'),extra={};
 for(const [k,f] of Object.entries(weights?JSON.parse(fs.readFileSync(weights)):{}))extra['/vision/'+k]=fs.readFileSync(f);
 const want=new Map(fs.readFileSync(answers,'utf8').trim().split('\n').map(l=>JSON.parse(l)).map(a=>[a.rid,a])),all=JSON.parse(fs.readFileSync(list)),step=Math.max(1,Math.floor(all.length/+n)),L=all.filter((_,i)=>i%step===0).slice(0,+n);
 const s=await serve(path.resolve(root),extra,photos),b=await chromium.launch(),c=await b.newContext({viewport:{width:393,height:852},locale:'ar-QA',timezoneId:'Asia/Qatar'}),outside=[];
 c.on('request',r=>{const u=r.url();if(!u.startsWith(s.url)&&!/^(data|blob):/.test(u))outside.push(u)});
 let p=await c.newPage();const errors=[];await p.goto(s.url+'/notebook.html');await p.waitForFunction('!!navigator.serviceWorker.controller',null,{timeout:60000});
 const t=Date.now(),ready=await p.evaluate(()=>new Promise(k=>{navigator.serviceWorker.addEventListener('message',e=>e.data?.type==='vision-ready'&&k(e.data));navigator.serviceWorker.controller.postMessage('prepare-vision')}));
 const kept=await p.evaluate(async()=>{let n=0,size=0;for(const k of await caches.keys())for(const r of await(await caches.open(k)).keys()){n++;size+=(await(await(await caches.open(k)).match(r)).blob()).size}return{n,size}});
 console.log('stored for offline',JSON.stringify(ready),kept.n,'files',(kept.size/1048576).toFixed(1)+' MB in',Date.now()-t,'ms');
 await p.close();s.stop();
 p=await c.newPage();p.on('pageerror',e=>errors.push(String(e)));await p.goto(s.url+'/notebook.html');await p.waitForSelector('[data-a=quick11]');
 let same=0;const down=await p.evaluate(()=>fetch('/__photo/x',{cache:'no-store'}).then(()=>false,()=>true));
 for(const o of L){
  const src='data:image/jpeg;base64,'+fs.readFileSync(path.join(photos,o.file)).toString('base64');
  const r=await p.evaluate(async({src,b})=>{const im=new Image();im.src=src;await im.decode();const W=im.naturalWidth,H=im.naturalHeight,c=document.createElement('canvas');c.width=Math.round(b[2]*W);c.height=Math.round(b[3]*H);
   c.getContext('2d').drawImage(im,b[0]*W,b[1]*H,b[2]*W,b[3]*H,0,0,c.width,c.height);const r=await Vision.inspect(c.toDataURL('image/jpeg',.92));return{tag:r.scores?Expert.verdict(r.scores,r.detail||null,null).tag:'retake',version:r.version||null,reduced:!!r.reduced}},{src,b:o.box});
  const ok=r.tag===want.get(o.rid).tag;same+=ok;console.log(o.rid,'offline',r.tag,r.version,r.reduced?'reduced':'','online',want.get(o.rid).tag,ok?'same':'DIFFERENT');
 }
 console.log('server down',down,'same answers',same,'of',L.length,'requests outside the page origin',outside.length,'page errors',errors.length,...errors.slice(0,3));
 await b.close();process.exit(same===L.length&&down&&ready.ok&&!outside.length&&!errors.length?0:1);
})().catch(e=>{console.error(e);process.exit(1)});
