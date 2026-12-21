'use strict';
// D10. Classify the whole image. Separate crops may locate this result, never rename it.
// The selection score identifies visual texture, never a defect or its severity.
(()=>{
const labels=Fusion8.labels;
const surfaces=new Set(['peel','crack','stain','efflorescence','mold','corrosion','honeycomb']);
const fixtures=new Set(['masonry','door','window','gypsum','other','rebar','roof','tile','unsure']);
const hazard=k=>['burn','glass','ceiling','spall'].includes(k);
const rank=v=>labels.slice().sort((a,b)=>v[b]-v[a]);
const finite=v=>labels.every(k=>Number.isFinite(v?.[k]));
function read(x,clip,m){
 if(m?.version!=='D10'||m.labels?.join()!==labels.join()||m.W?.length!==labels.length||
    m.b?.length!==labels.length||x?.length!==1536||clip?.length!==512)throw Error('D10 inputs');
 const den=Math.hypot(...clip);
 if(!Number.isFinite(den)||den<1e-8)throw Error('D10 clip');
 const f=Array.from(x).concat(Array.from(clip,t=>t/den));
 return Object.fromEntries(labels.map((key,i)=>{
  const w=m.W[i];if(w?.length!==2048)throw Error('D10 row');
  const z=w.reduce((acc,y,j)=>acc+y*f[j],m.b[i]);
  if(!Number.isFinite(z))throw Error('D10 score');
  return [key,z];
 }));
}
function allowed(b){
 return !!b&&!b.manual&&!b.danger&&!b.retake&&!b.answer&&!b.marks?.length&&
  (surfaces.has(b.tag)||fixtures.has(b.tag))&&
  ![b.tag,b.first,b.second,b.review,b.caution].some(k=>['socket','panel','pump','burn','hvac','glass','ceiling'].includes(k));
}
function needs(b,v){
 if(!allowed(b)||!finite(v))return false;
 const [k,j]=rank(v),gap=v[k]-v[j];
 if(k==='control'&&gap>1.55)return false;
 return k!==b.tag||gap<1.6||b.tag==='unsure'||b.tag==='peel'||b.tag==='crack';
}
function apply(b,v){
 if(!allowed(b)||!finite(v))return b;
 const [key,next]=rank(v),prev=b.tag;
 if(key===prev)return b;
 const risk=[b.caution,b.review,b.first,prev==='unsure'?b.second:null].filter(hazard);
 if(new Set(risk).size>1)return b;
 const caution=risk[0]||b.caution||null;
 if(key==='control'){
  if(!surfaces.has(prev)||caution||v.control<.75||v.control-v[prev]<.9)return b;
  return Fusion8.protect(b,{...b,tag:'unsure',first:prev,second:b.second||'other',duel:null,
    findings:(b.findings||[]).filter(f=>f.risk),rule:'d10-hold'});
 }
 if(!surfaces.has(key)&&!['ceiling','spall'].includes(key))return b;
 const gap=v[key]-v[next],known=[b.first,b.second].includes(key);
 if(hazard(key)){
  if(caution&&caution!==key)return b;
  if(v[key]<.32||gap<.44||(!known&&v[key]<.85))return b;
 }
 if(gap<(known ? .24 : .4)||v[key]<(known ? -.08 : .18))return b;
 if(surfaces.has(prev)&&(gap<.65||v[key]<.38))return b;
 if((key==='honeycomb'&&!known)||prev==='honeycomb')return b;
 const findings=(b.findings||[]).filter(f=>f.key===key||f.risk||f.review||f.key===caution)
  .map(f=>f.key===key?{...f,status:'matches-tag',review:false}:{...f,status:'suspected'});
 const second=prev==='unsure'?(b.first===key?b.second:b.first):prev;
 return Fusion8.protect(b,{...b,tag:key,first:key,second:second||null,caution:caution===key?null:caution,
  findings,duel:null,rule:'d10-field'});
}
globalThis.Field10=Object.freeze({read,needs,apply});
})();
