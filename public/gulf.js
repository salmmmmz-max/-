'use strict';
// D6. Claude's two-classifier reconcile rule with an extra guard for older hazard candidates.
// The control label is internal only. It must never be presented as a clearance.
(()=>{
 const names=['crack','stain','mold','peel','asphalt','brokenTile','ceiling','corrosion','efflorescence','honeycomb','pond','spall','control'];
 const risk=new Set(['burn','glass','ceiling','spall']);
 const defaults=Object.freeze({exitMin:.60,exitMinBy:{},margin:.15,switchMin:.75,switchMargin:.30,riskUpMin:.65, cautionMin:.35});
 function reconcile(base,p,q,valid,cfg={}){
   const c={...defaults,...cfg,exitMinBy:{...defaults.exitMinBy,...cfg?.exitMinBy}};
   if(!base||typeof base.tag!=='string')return {tag:'unsure',first:null,second:null,caution:null,rule:'bad-base'};
   const keep=(rule,caution=null)=>({...base,caution:base.caution??caution,rule});
   const ok=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1;
   if(![p,q].every(o=>o&&Object.keys(o).length===names.length&&names.every(k=>ok(o[k]))&&Math.abs(names.reduce((s,k)=>s+o[k],0)-1)<1e-5))return keep('bad-probs');
   if(['retake','burn','glass','socket','window'].includes(base.tag))return keep('keep-risk');
   const isDefect=t=>t!=='control'&&names.includes(t);
   const m=Object.fromEntries(names.map(k=>[k,(p[k]+q[k])/2]));
   const [top,sec]=names.slice().sort((a,b)=>m[b]-m[a]||a.localeCompare(b));
   const argmax=o=>names.reduce((a,k)=>o[k]>o[a]?k:a);
   const agree=argmax(p)===top&&argmax(q)===top;
   const held=['unsure','conflict'].includes(base.tag);
   if([base.tag,base.first,base.second].some(x=>['pump','hvac','panel','socket','burn'].includes(x)))return keep('keep-equipment');
   // Claude's safeRelabel. The safety route remains tied to the original alert.
   if(risk.has(base.tag)){
     const r=base.tag,free=base.caution==null||base.caution===r;
     if(valid===true&&free&&['peel','pond'].includes(top)&&agree&&p[top]>=.75&&q[top]>=.75&&
       p[top]-p[r]>=.30&&q[top]-q[r]>=.30&&
       ![base.first,base.second].some(t=>risk.has(t)&&t!==r))
       return {...base,tag:top,first:top,second:r,caution:r,rule:'relabel-keep-risk'};
     return keep('keep-risk');
   }
   // Keep both observations, with the structural alert taking priority in the work order.
   if(base.tag==='honeycomb'&&Math.min(p.spall,q.spall)>=.35&&(!base.caution||base.caution==='spall'))
     return {...base,second:'spall',caution:'spall',rule:'honeycomb-caution-spall'};
   const old=[base.caution,base.first,held?base.second:null].filter(v=>risk.has(v)&&v!==top);
   const newHint=[...risk].filter(r=>r!==top&&m[r]>=c.cautionMin).sort((a,b)=>m[b]-m[a])[0];
   function out(rule){
     const alerts=new Set([...old,newHint].filter(Boolean));
     if(alerts.size>1)return keep('keep-alerts');
     return {...base,tag:top,first:top,second:sec==='control'?null:sec,caution:base.caution??old[0]??newHint??null,rule};
   }
   if(!agree||!isDefect(top)||base.tag===top)return keep('hold');
   if(isDefect(base.tag)){
     if(risk.has(top)&&m[top]>=c.riskUpMin)return out('upgrade-risk');
     if(m[top]>=c.switchMin&&m[top]-m[base.tag]>=c.switchMargin)return out('switch-defect');
     return keep('keep-defect');
   }
   const need=c.exitMinBy[top]??c.exitMin;
   if(valid===true&&m[top]>=need&&m[top]-m[sec]>=c.margin)return out('exit-to-defect');
   return keep('hold');
 }
 function read(x,model){
   if(model?.version!=='D6'||model.labels?.join()!==names.join()||x?.length!==1536||!x.every(Number.isFinite))throw Error('D6 inputs');
   const dot=(w,b)=>{
     if(w?.length!==x.length||!Number.isFinite(b))throw Error('D6 shape');
     for(let i=0;i<w.length;i++)b+=x[i]*w[i];
     if(!Number.isFinite(b))throw Error('D6 value');
     return b;
   };
   const probabilities=h=>{
     if(h.coef.length!==names.length||!(h.t>0&&Number.isFinite(h.t)))throw Error('D6 head');
     const z=h.coef.map((w,i)=>dot(w,h.bias[i])/h.t),max=Math.max(...z);
     const e=z.map(v=>Math.exp(v-max)),sum=e.reduce((a,b)=>a+b,0);
     return Object.fromEntries(names.map((k,i)=>[k,e[i]/sum]));
   };
   if(!Number.isFinite(model.gate.cut))throw Error('D6 cut');
   const score=dot(model.gate.coef,model.gate.bias);
   return {p:probabilities(model.a),q:probabilities(model.b),valid:score>=model.gate.cut,cfg:model.cfg};
 }
 function apply(base,z){
   if(!z)return base;
   const r=reconcile(base,z.p,z.q,z.valid,z.cfg);
   return r.tag===base.tag&&r.caution=== (base.caution??null)?base:r;
 }
 globalThis.Gulf=Object.freeze({reconcile,read,apply,labels:Object.freeze(names)});
})();
