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
// D12. Do not name a sign that the whole-image reader itself ranks below "no sign".
// Plain concrete with air holes, tie holes or board joints was often named honeycomb or
// broken tile this way. The result is a question that keeps the sign first, never a clearance.
// Cracks and peeling keep their own readers, and any hazard candidate leaves this rule unused.
const doubtful=new Set(['honeycomb','brokenTile','mold','efflorescence','stain','corrosion']);
const equipment=['socket','panel','pump','hvac'];
const clean=b=>!!b&&!b.manual&&!b.danger&&!b.retake&&!b.answer&&!b.marks?.length&&!b.caution&&!b.review&&
 ![b.tag,b.first,b.second].some(k=>hazard(k)||equipment.includes(k))&&!(b.findings||[]).some(f=>f.risk);
function doubt(b,v,maps){
 if(!clean(b)||!finite(v))return b;
 // The local crack map uses its own calibrated "high" level. A visible line stays on the result
 // when a whole-image reader calls the wall plain or names another surface sign instead.
 const line=(maps||[]).find(m=>m.key==='crack'&&m.value>=m.high&&Field7.validBox(m.box));
 const mark=line&&{key:'crack',box:{...line.box},risk:false};
 if(b.tag==='unsure'&&b.first==='crack'&&line)
  return {...b,tag:'crack',duel:null,findings:[{...mark,status:'matches-tag',review:false}],rule:'d12-line'};
 if(!doubtful.has(b.tag))return b;
 if(v.control>v[b.tag]){
  const second=line?b.tag:b.second&&b.second!==b.tag?b.second:'other';
  return {...b,tag:'unsure',first:line?'crack':b.tag,second,duel:null,findings:line?[{...mark,status:'suspected',review:true}]:[],rule:'d12-doubt'};
 }
 const old=b.findings||[];
 if(!line||old.length>=3||old.some(f=>f.key==='crack'))return b;
 return {...b,findings:[...old,{...mark,status:'suspected',review:true}]};
}
globalThis.Field10=Object.freeze({read,needs,apply,doubt});
})();
