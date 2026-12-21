'use strict';
// Two specialized readers. Never refute a thermal or glass warning with a crop.
(()=>{
 const pairs=[['burn','socket'],['glass','window']];
 function family(scores){
  const labels=VisualCore.LABELS,top=VisualCore.rank(scores).key;
  return pairs.findIndex(([a,b])=>(top===a||top===b)&&scores[labels.indexOf(a)]+scores[labels.indexOf(b)]>=.34);
 }
 function part(h,slot,feat,cues,scores){
  const [defect,object]=h.keys.map(k=>VisualCore.LABELS.indexOf(k));
  const [short,long,full,zoom]=h.combine;
  const ratio=Math.max(-5,Math.min(5,Math.log((scores[defect]+.0001)/(scores[object]+.0001))));
  let a=slot===0?h.bias[0]:0,b=slot===0?h.bias[1]:0;
  for(let i=0;i<768;i++){
   if(!slot)a+=feat[i]*h.short[i];
   b+=feat[i]*h.long[slot*1536+i]+cues[i]*h.long[slot*1536+768+i];
  }
  return short*a+long*b+(slot?zoom/2:full)*ratio;
 }
 function decide(scores,parts=[]){
  const base=VisualCore.combine(scores),id=family(scores);
  if(id<0||!Array.isArray(parts)||parts.length!==3||![...parts].every(Number.isFinite))return base;
  const [defect,object]=pairs[id],q=1/(1+Math.exp(-parts.reduce((a,b)=>a+b,0)));
  if(base.tag===defect)return base;
  if(q>=.78)return {tag:defect,first:defect,second:object};
  // Weak evidence cannot certify an object is intact. Preserve critical alternatives.
  if(q<=.22 && base.tag==='unsure' && !['burn','glass','ceiling','spall'].includes(base.second)
    && !['burn','glass'].includes(base.first) && scores[VisualCore.LABELS.indexOf(defect)]<.25)
   return {tag:object,first:object,second:base.second};
  return base;
 }
 function verdict(scores,detail,remote){
  const local=detail?.result||VisualCore.combine(scores);
  if(!remote)return {...local};
  const second=VisualCore.rank(remote);
  if([local.tag,local.caution,local.first,local.tag==='unsure'?local.second:null].some(k=>['burn','glass','ceiling','spall'].includes(k)))
   return {...local,review:second.decided?second.key:'unsure'};
  if(!detail?.result)return VisualCore.combine(scores,remote);
  if(second.key!==local.first)return {tag:'conflict',first:local.first,second:second.key};
  return second.decided?{...local}:{...local,tag:'unsure'};
 }
 // Wilson 95% limits for a single test proportion. Used for the evaluation display only.
 function interval(hits, total) {
  if (!Number.isInteger(hits) || !Number.isInteger(total) || total <= 0 || hits < 0 || hits > total) return [NaN, NaN];
  const z = 1.96, n = total, p = hits / n, z2 = z * z;
  const d = 1 + z2 / n, c = (p + z2 / (2 * n)) / d;
  const h = (z * Math.sqrt(p * (1 - p) / n + z2 / (4 * n * n))) / d;
  const r = v => Math.round(Math.min(1, Math.max(0, v)) * 1000) / 10;
  return [r(c - h), r(c + h)];
 }
 globalThis.Expert=Object.freeze({family,part,decide,verdict,interval});
})();
