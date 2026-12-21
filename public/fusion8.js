'use strict';
(()=>{
const labels='asphalt brokenTile burn ceiling control corrosion crack efflorescence glass honeycomb mold peel pond spall stain'.split(' ');
const sign=k=>labels.includes(k)&&k!=='control';
const critical=k=>['burn','glass','spall','ceiling'].includes(k);
const hold=k=>['unsure','conflict'].includes(k);
const rank=d=>labels.slice().sort((a,b)=>d[b]-d[a]);
function read(x,u,model){
 if(model?.version!=='D8'||model.encoder!=='c'||model.labels?.join()!==labels.join()||x.length!==1536||u.length!==512)throw Error('D8 inputs');
 const den=Math.hypot(...u);
 if(!Number.isFinite(den)||den<1e-8||!x.every(Number.isFinite))throw Error('D8 vector');
 const z=Array.from(u,a=>1.65*a/den);
 const calc=(h,f)=>{
  if(h?.W?.length!==labels.length||h.b?.length!==labels.length)throw Error('D8 size');
  return Object.fromEntries(labels.map((k,i)=>{
   if(h.W[i]?.length!==f.length)throw Error('D8 shape');
   const v=h.W[i].reduce((p,w,j)=>p+w*f[j],h.b[i]);
   if(!Number.isFinite(v))throw Error('D8 scores');
   return [k,v];
  }));
 };
 return {main:calc(model.head,Array.from(x,a=>a*.5).concat(z)),aux:calc(model.aux,z)};
}
// Last safety check by Claude, strengthened for manual reports and retakes.
function protect(old,proposed){
 const ok=x=>x!=null&&typeof x.tag==='string';
 if(!ok(old)||!ok(proposed)||old.manual||old.retake||old.danger||old.tag==='retake')return old;
 const E=['socket','panel','pump','hvac','burn'];
 const risks=x=>new Set([x.tag,x.first,x.caution,x.review,hold(x.tag)?x.second:null].filter(critical));
 const elec=x=>[x.tag,x.first,x.second,x.caution,x.review].some(v=>E.includes(v));
 const pr=risks(proposed);
 if([...risks(old)].some(k=>!pr.has(k))||elec(old)&&!elec(proposed))return old;
 if(['burn','glass','ceiling'].includes(old.tag)&&proposed.tag!==old.tag)return old;
 if(old.tag==='spall'&&proposed.tag!=='spall'&&!(proposed.tag==='honeycomb'&&proposed.caution==='spall'))return old;
 return proposed;
}
function apply(b,v,spatial){return protect(b,decide(b,v,spatial))}
function decide(b,v,spatial){
 if(!v||!b||b.manual||b.danger||['retake','conflict','unrelated','plan','fire','scaffold','excavation'].includes(b.tag))return b;
 const {main:m,aux:a}=v;
 if(!labels.every(k=>Number.isFinite(m?.[k])&&Number.isFinite(a?.[k])))return b;
 const [top,next]=rank(m),[check]=rank(a),gap=m[top]-m[next],old=b.tag;
 const locked=[b.tag,b.first,b.second,b.caution].some(k=>['socket','panel','burn','window','glass','pump','hvac'].includes(k));
 const prior=[old,b.first,b.caution,hold(old)?b.second:null].filter(critical);
 const same=top===check,prev=sign(old),known=[b.first,b.second].includes(top);
 const basis=spatial?.maps?.find(x=>x.key===top);
 const seen=(b.findings||[]).some(x=>x.key===top);
 if(old===top||['burn','glass','ceiling'].includes(old))return b;
 if(top==='control'){
   // No declaration of safety. A strong non-defect result can only reopen a question.
   if(!prev||prior.length||locked||!same||m.control<.05||gap<.45||a.control-a[old]<.24)return b;
   return {...b,tag:'unsure',first:old,second:b.second||'other',findings:[],duel:null,rule:'d8-hold'};
 }
 if(locked&&!['burn','glass'].includes(top))return b;
 if(locked&&prior.some(k=>k!==top))return b;
 if(top==='burn'&&![b.first,b.second].some(k=>['burn','socket','panel'].includes(k)))return b;
 if(top==='glass'&&![b.first,b.second].some(k=>['glass','window','door'].includes(k)))return b;
 if(top==='ceiling'&&![b.first,b.second].some(k=>['ceiling','gypsum','stain','roof','crack'].includes(k)))return b;
 if(!prev&&!hold(old)&&['door','tank','pipe','masonry','roof','window','other','rebar','formwork','tile','gypsum','paver','drain','socket'].indexOf(old)===-1)return b;
 // Keep a primary surface stain/salt finding when competing paint damage could coexist.
 if(['stain','efflorescence'].includes(old)&&!seen&&gap<.5)return b;
 if(old==='spall'&&!(top==='honeycomb'&&same&&gap>.24))return b;
 if(prior.some(k=>k!==top&&k!==b.caution&&!(k==='spall'&&top==='honeycomb'&&!b.caution)))return b;
 if(!prev&&(!same&&!seen||gap<((seen||known) ? .055 : .19)||m[top]-m.control<.25))return b;
 if(prev&&(!same&&!seen||gap<((known||seen) ? .075 : .29)||m[top]-m.control<.25))return b;
 if(['burn','glass','ceiling'].includes(top)&&(!same||gap<.28))return b;
 if(['efflorescence','crack','honeycomb','spall'].includes(old)&&!known&&!seen&&gap<.55)return b;
 const caution=b.caution||prior.find(k=>k!==top)||null;
 const z={...b,tag:top,first:top,second:prev?old:b.first===top?b.second:b.first,caution,duel:null,rule:'d8-fusion'};
 const rest=(b.findings||[]).filter(r=>r.key!==top).map(r=>({...r,status:'suspected'}));
 const primary=b.findings?.find(r=>r.key===top);
 if(primary||basis&&basis.value>=basis.low&&Field7.validBox(basis.box)){
  rest.unshift({key:top,box:(primary||basis).box,risk:critical(top),status:'matches-tag',review:false});
 }
 z.findings=rest.slice(0,3);
 return z;
}
globalThis.Fusion8=Object.freeze({read,apply,protect,labels:Object.freeze(labels)});
})();
