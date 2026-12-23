#!/usr/bin/env node
'use strict';
// Drives the app's own files in Chromium, with no network except a local server.
//   PHOTOS=<folder> node app.cjs features <public> <views.json> <out.f32>            2048 float32 per view, as Field10.read gets them
//   PHOTOS=<folder> node app.cjs answers  <public> <regions.json> <out.jsonl> [weights.json]   the app's final answer per region
// views.json: [{key,file,box:[x,y,w,h],flip,gain,contrast}]   regions.json: [{rid,file,box}]
// weights.json: {"field10.json":"/abs/file"} replaces that file for this run only.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const MIME={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.wasm':'application/wasm','.jpg':'image/jpeg','.png':'image/png'};
const inside=(dir,f)=>f.startsWith(dir+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile();
function serve(root,extra,photos){
 const s=http.createServer((q,r)=>{
  const u=decodeURIComponent(new URL(q.url,'http://x').pathname);
  if(extra[u]!==undefined){r.writeHead(200,{'content-type':MIME[path.extname(u)]||'text/plain'});return r.end(extra[u])}
  const f=u.startsWith('/__photo/')?path.join(photos,u.slice(9)):path.join(root,u);
  if(!inside(u.startsWith('/__photo/')?photos:root,f)){r.writeHead(404);return r.end()}
  r.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);
 });
 return new Promise(k=>s.listen(0,'127.0.0.1',()=>k({url:'http://127.0.0.1:'+s.address().port,stop:()=>{s.close();s.closeAllConnections()}})));
}
// The real worker, with the head input copied out beside the normal message.
const WORKER=`importScripts('/recognise.js');let got=null;const F0=self.Field10;
self.Field10={...F0,read(x,c,m){const d=Math.hypot(...c);got=Array.from(x).concat(Array.from(c,t=>t/d));return F0.read(x,c,m)}};
const post=self.postMessage.bind(self);self.postMessage=m=>{post({...m,head_input:got});got=null};`;
const FEATURES=`<!doctype html><meta charset=utf-8><script>
const w=new Worker('/__worker.js'),wait={};let n=0,last={};w.onmessage=e=>{wait[e.data.id](e.data);delete wait[e.data.id]};
async function photo(u){if(last.u===u)return last.im;const im=new Image();im.src=u;await im.decode();last={u,im};return im}
async function features(o){const im=await photo('/__photo/'+o.file),W=im.naturalWidth,H=im.naturalHeight,b=o.box,c=document.createElement('canvas');c.width=c.height=224;
 const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';if(o.flip){x.translate(224,0);x.scale(-1,1)}
 if(o.gain||o.contrast)x.filter='brightness('+(o.gain||1)+') contrast('+(o.contrast||1)+')';x.drawImage(im,b[0]*W,b[1]*H,b[2]*W,b[3]*H,0,0,224,224);
 const id=++n,r=await new Promise(k=>{wait[id]=k;w.postMessage({id,rgba:x.getImageData(0,0,224,224).data,slot:0,pair:-1})});return r.error||r.reduced?null:r.head_input}
</script>`;
const need='visual-core.js expert.js lessons.js fusion8.js pairs9.js decision9.js detail91.js anchor10.js scout10.js field7.js field10.js gulf.js field-vote.js vision-client.js'.split(' ');
const ANSWERS=root=>{
 const html=fs.readFileSync(path.join(root,'notebook.html'),'utf8'),order=[...html.matchAll(/src="\.\/([^"]*\.js)"/g)].map(m=>m[1]).filter(n=>need.includes(n));
 return `<!doctype html><meta charset=utf-8>${need.filter(n=>!order.includes(n)).concat(order).map(n=>`<script src="/${n}"></script>`).join('')}<script>
let kept=null;{const W0=Worker;window.Worker=function(){return new W0('/__worker.js')};const F0=Field10;globalThis.Field10={...F0,apply(b,v){kept={d91:structuredClone(b),scene:{...v}};return F0.apply(b,v)},doubt(b,v,m){if(kept)kept.maps=structuredClone(m||null);return F0.doubt(b,v,m)}}}
async function answer(o){const im=new Image();im.src='/__photo/'+o.file;await im.decode();const W=im.naturalWidth,H=im.naturalHeight,b=o.box,c=document.createElement('canvas');
 c.width=Math.round(b[2]*W);c.height=Math.round(b[3]*H);c.getContext('2d').drawImage(im,b[0]*W,b[1]*H,b[2]*W,b[3]*H,0,0,c.width,c.height);
 kept=null;const u=c.toDataURL('image/jpeg',.92),t=performance.now(),r=await Vision.inspect(u),ms=performance.now()-t,v=r.scores?Expert.verdict(r.scores,r.detail||null,null):{tag:'retake'};
 return {tag:v.tag,first:v.first||null,second:v.second||null,caution:v.caution||null,rule:v.rule||null,findings:(v.findings||[]).map(f=>[f.key,f.status,!!f.review]),ms:Math.round(ms),w:c.width,h:c.height,version:r.version||null,reduced:!!r.reduced,incomplete:!!r.incomplete,reason:r.reason||null,
  replay:kept&&{...kept,scores:r.scores,whole10:r.whole10,result:r.result},head_input:r.head_input||null}}
</script>`};
async function main([mode,root,list,out,weights]){
 root=path.resolve(root);const L=JSON.parse(fs.readFileSync(list)),photos=path.resolve(process.env.PHOTOS||'.'),extra={'/__worker.js':WORKER,'/__features.html':FEATURES};
 if(mode==='answers')extra['/__answers.html']=ANSWERS(root);
 for(const [k,f] of Object.entries(weights?JSON.parse(fs.readFileSync(weights)):{}))extra['/vision/'+k]=fs.readFileSync(f);
 const s=await serve(root,extra,photos),b=await chromium.launch(),t=Date.now(),R=new Array(L.length);let next=0,bad=0;
 await Promise.all(Array.from({length:+process.env.PAGES||4},async()=>{
  const p=await(await b.newContext()).newPage();p.on('pageerror',e=>console.error('page',String(e).slice(0,200)));await p.goto(s.url+(mode==='answers'?'/__answers.html':'/__features.html'));
  while(next<L.length){const i=next++;try{R[i]=await p.evaluate(o=>window[o.fn](o.v),{fn:mode==='answers'?'answer':'features',v:L[i]})}catch(e){console.error(L[i].file,String(e).slice(0,160))}
   if(!R[i])bad++;if(i%250===0)console.error(i,'of',L.length,((Date.now()-t)/1000|0)+'s')}
 }));
 if(mode==='answers')fs.writeFileSync(out,R.map((r,i)=>JSON.stringify({rid:L[i].rid,...r})).join('\n')+'\n');
 else{const fd=fs.openSync(out,'w');for(const r of R)fs.writeSync(fd,Buffer.from(Float32Array.from(r||new Array(2048).fill(NaN)).buffer));fs.closeSync(fd)}
 console.log(mode,L.length,'done',bad,'failed',((Date.now()-t)/1000).toFixed(1)+' s');await b.close();s.stop();if(bad)process.exitCode=1;
}
if(require.main===module)main(process.argv.slice(2));
module.exports={serve,inside};
