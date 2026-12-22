'use strict';
(()=>{
 const RISK=new Set(['burn','glass','ceiling','spall']);
 const STOP=new Set(['unsure','conflict']);
 // Claude's risk gate. Only alternatives shown to the user count as retained evidence.
 function retainRisk(base,next){
  const ok=x=>x!=null&&typeof x.tag==='string';
  const pack=(x,kept,caution=null)=>({tag:x.tag,first:x.first??null,second:x.second??null,caution,kept});
  if(!ok(next))return ok(base)?pack(base,'base'):{tag:'unsure',first:null,second:null,caution:null,kept:'none'};
  if(!ok(base))return pack(next,'next');
  const risks=x=>[x.tag,x.first,STOP.has(x.tag)?x.second:null].filter(v=>RISK.has(v));
  if(RISK.has(base.tag)&&!RISK.has(next.tag))return pack(base,'base');
  const nR=risks(next),lost=risks(base).filter(r=>!nR.includes(r));
  // One caution slot: when two hazards would be lost, keep the reading that names both.
  if(new Set(lost).size>1)return pack(base,'base');
  return pack(next,'next',lost.length?lost[0]:null);
 }
 const dot=(w,x)=>{let y=0;for(let i=0;i<w.length;i++)y+=w[i]*x[i];return y};
 const prob=z=>{
  const max=Math.max(...z),ex=z.map(v=>Math.exp(v-max)),den=ex.reduce((a,b)=>a+b,0);
  if(!Number.isFinite(den))throw Error('weights');
  return ex.map(v=>v/den);
 };
 function evaluate(scores,feat,cues,tokens,model){
  if(!model||model.version!=='D5')throw Error('model');
  const {wide,bias,details,offset,targets,mix,mean,centers}=model;
  const logits=wide.map((w,i)=>dot(w,feat)+bias[i]),p=prob(logits);
  const mass=v=>targets.reduce((a,k)=>a+v[k],0);
  const a=mass(scores),b=mass(p),strength=.4*a+.6*b;
  if(strength<.50||(a<.24&&b<=.83))return null;
  const votes=Neighborhood.centered(tokens,mean,centers),x=feat.concat(Array.from(cues));
  const q=prob(targets.map((k,i)=>mix[0]*Math.log(Math.max(scores[k],1e-10))+mix[1]*logits[k]+
   mix[2]*(dot(details[i],x)+offset[i])+mix[3]*30*votes[i]));
  const [first,second]=q.map((v,i)=>({v,key:VisualCore.LABELS[targets[i]]})).sort((a,b)=>b.v-a.v);
  return {tag:first.key,first:first.key,second:second.key,value:first.v,strength};
 }
 function select(base,evidence){
  if(!base||!evidence||!Number.isFinite(evidence.value)||!Number.isFinite(evidence.strength)||
    base.tag==='retake'||['burn','glass','socket','window'].includes(base.first)||base.tag===evidence.tag)return base;
  const held=STOP.has(base.tag),oldSign=['crack','stain','mold','peel','asphalt','brokenTile','ceiling','corrosion','efflorescence','honeycomb','pond','spall'].includes(base.first);
  if(evidence.strength<(oldSign ? .50 : .68)||evidence.value<(held&&oldSign ? .68 : .90))return base;
  const {kept,...out}=retainRisk(base,evidence);
  return kept==='base'?base:out;
 }
 // Claude's numeric confirmation with all visible defect calls included.
 const SIGNS=new Set(['crack','stain','mold','peel','asphalt','brokenTile','burn','ceiling','corrosion','efflorescence','glass','honeycomb','pond','spall']);
 function confirmation(base,proposed,x,cues,cal){
  const ok=o=>o!=null&&typeof o.tag==='string';
  if(!ok(proposed))return ok(base)?{...base,gate:'invalid'}:
   {tag:'unsure',first:null,second:null,caution:null,kept:'none',gate:'invalid'};
  if(!ok(base))return {...proposed,gate:'skipped'};
  if(!(SIGNS.has(proposed.tag)&&!SIGNS.has(base.tag)))return {...proposed,gate:'skipped'};
  const back=g=>({...base,caution:proposed.caution??base.caution??null,
   suppressed:g==='rejected'?proposed.tag:null,gate:g});
  const fin=v=>typeof v==='number'&&Number.isFinite(v);
  const vec=(v,n)=>v!=null&&v.length===n&&Array.prototype.every.call(v,fin);
  if(!cal||!vec(x,768)||!vec(cues,768)||!vec(cal.coef,1536)||!fin(cal.bias)||!fin(cal.cut))return back('invalid');
  let z=cal.bias;
  for(let i=0;i<768;i++)z+=cal.coef[i]*x[i]+cal.coef[768+i]*cues[i];
  if(!Number.isFinite(z))return back('invalid');
  return z>=cal.cut?{...proposed,gate:'accepted'}:back('rejected');
 }
 globalThis.FieldVote=Object.freeze({retainRisk,evaluate,select,confirmation});
})();
