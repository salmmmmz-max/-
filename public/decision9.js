'use strict';
(()=>{
const labels=Fusion8.labels;
const keys=['corrosion','peel','stain','mold','crack','efflorescence'];
const limits=[.5,.54,.5,.61,.25,.58];
const protectedKey=k=>['burn','glass','ceiling','spall'].includes(k);
const issue=k=>labels.includes(k)&&k!=='control';
const locked=k=>['socket','panel','pump','burn','hvac','glass'].includes(k);
const rank=x=>labels.slice().sort((a,b)=>x[b]-x[a]);
function read(x,clip,m){
 if(m?.version!=='D9'||m.labels?.join()!==labels.join()||m.keys?.join()!==keys.join()||x?.length!==1536||clip?.length!==512)throw Error('D9 input');
 const norm=Math.hypot(...clip);
 if(!Number.isFinite(norm)||norm<1e-8||!x.every(Number.isFinite))throw Error('D9 vector');
 const f=Array.from(x).concat(Array.from(clip,t=>t/norm));
 function head(h,classes){
  if(h.W?.length!==classes.length||h.b?.length!==classes.length)throw Error('D9 head');
  return Object.fromEntries(classes.map((k,i)=>{
   if(h.W[i]?.length!==2048)throw Error('D9 row');
   const z=h.W[i].reduce((r,w,j)=>r+w*f[j],h.b[i]);
   if(!Number.isFinite(z))throw Error('D9 score');
   return [k,z];
  }));
 }
 return {v:head(m.vote,labels),a:head(m.context,labels),p:head(m.paired,keys)};
}
function main(b,z,maps){
 const {v,a}=z,old=b.tag;
 const blend=Object.fromEntries(labels.map(k=>[k,v[k]+.1*a[k]]));
 const [top,next]=rank(blend),gap=blend[top]-blend[next],support=blend[top]-blend.control;
 const primary=rank(v)[0],context=rank(a)[0];
 const prev=issue(old),unsure=old==='unsure';
 const agree=primary===top&&context===top;
 const prior=[b.tag,b.first,b.caution,unsure?b.second:null].filter(protectedKey);
 if(top==='control'){
  if(!agree||prior.length||gap<.65||v.control<-.16||old==='crack'&&gap<1.15)return b;
  if(!prev)return {...b,findings:(b.findings||[]).filter(f=>protectedKey(f.key)),duel:null};
  return {...b,tag:'unsure',first:old,second:b.second||'other',duel:null,findings:(b.findings||[]).filter(f=>protectedKey(f.key)),rule:'d9-hold'};
 }
 if(top===old||!agree||support<.68||['burn','glass','ceiling'].includes(top))return b;
 const known=[b.first,b.second].includes(top)||(b.findings||[]).some(f=>f.key===top);
 if(!prev&&!unsure&&!['window','tile','other','masonry','rebar','gypsum','paver','roof','door','formwork','pipe','tank','drain'].includes(old))return b;
 if(old==='spall'&&(top!=='honeycomb'||gap<.42))return b;
 if(top==='spall'&&!['honeycomb','corrosion','crack','unsure','rebar','masonry'].includes(old)&&!known)return b;
 if(old==='stain'&&['peel','mold','efflorescence'].includes(top)&&gap<1.6)return b;
 if(gap<(unsure ? .095 : prev && known ? .18 : .22))return b;
 if(!known&&v[top]<-.53)return b;
 if(prior.some(k=>k!==top&&k!==b.caution&&b.caution))return b;
 const caution=b.caution||prior.find(k=>k!==top)||null;
 const findings=(b.findings||[]).filter(f=>f.key!==top).map(f=>({...f,status:'suspected'}));
 const basis=maps.find(m=>m.key===top);
 const primaryBox=b.findings?.find(f=>f.key===top)?.box||(basis&&basis.value>=basis.low&&basis.box);
 if(primaryBox&&Field7.validBox(primaryBox))findings.unshift({key:top,box:primaryBox,status:'matches-tag',risk:protectedKey(top),review:false});
 return {...b,tag:top,first:top,second:prev?old:b.first===top?b.second:b.first,caution,findings:findings.slice(0,3),rule:'d9-vote',duel:null};
}
function apply(b,z,spatial){
 if(!b||b.danger||b.manual||b.retake||!z||!Array.isArray(spatial?.maps)||
    ['retake','conflict','unrelated','plan','fire','scaffold','excavation','burn','glass','ceiling'].includes(b.tag)||
    [b.first,b.second,b.caution,b.tag].some(locked))return b;
 if(!labels.every(k=>Number.isFinite(z.v?.[k])&&Number.isFinite(z.a?.[k]))||!keys.every(k=>Number.isFinite(z.p?.[k])))return b;
 const maps=spatial.maps;
 const next=Fusion8.protect(b,main(b,z,maps));
 const votes=keys.map((key,i)=>({key,p:1/(1+Math.exp(-z.p[key])),threshold:limits[i]}));
 // An extra sign needs its own support. Never suppress a caution or a critical marker.
 if(!issue(next.tag))return next;
 const kept=(next.findings||[]).filter(f=>f.key===next.tag||protectedKey(f.key)||f.key===next.caution||f.risk);
 const clear=kept.length===(next.findings||[]).length?next:{...next,findings:kept};
 return Pairs9.addSecond(clear,votes,maps);
}
globalThis.Decision9=Object.freeze({read,apply,keys:Object.freeze(keys)});
})();
