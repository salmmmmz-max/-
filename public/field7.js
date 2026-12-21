'use strict';
// D7. Claude's adjudicator and specialist veto, with additional device guards.
// The visual result, possible accompanying signs and safety action remain separate.
(()=>{
const classes='crack stain mold peel asphalt brokenTile ceiling corrosion efflorescence honeycomb pond spall control'.split(' ');
const risks=['spall','ceiling','burn','glass'];
const blocked=['burn','glass','pump','panel','window','socket','hvac','retake','fire'];
const fin01=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1;
const isClass=k=>classes.includes(k),risk=k=>risks.includes(k);
const validBox=b=>b&&['x','y','w','h'].every(k=>fin01(b[k]))&&b.w>0&&b.h>0&&b.x+b.w<=1&&b.y+b.h<=1;
const okDict=o=>o&&classes.every(k=>fin01(o[k]))&&Math.abs(classes.reduce((s,k)=>s+o[k],0)-1)<1e-5;
const held=t=>t==='unsure'||t==='conflict';
function adjudicate(base,regional,pair,regions){
 if(!base||typeof base.tag!=='string')return {tag:'unsure',first:null,second:null,caution:null,findings:[],duel:null,rule:'bad-base'};
 const regs=(Array.isArray(regions)?regions:[]).filter(r=>r&&isClass(r.key)&&r.key!=='control'&&Number.isFinite(r.score)&&validBox(r.box)).sort((a,b)=>b.score-a.score);
 const makeFindings=(tag,cau)=>{
  const out=[],seen=new Set();
  for(const r of regs){
   if(out.length>=3)break;
   if(seen.has(r.key))continue;
   seen.add(r.key);
   out.push({key:r.key,box:{...r.box},status:r.key===tag?'matches-tag':'suspected',risk:risk(r.key),review:risk(r.key)&&r.key!==tag&&r.key!==cau});
  }
  return out;
 };
 const caution=base.caution??null;
 const keep=(rule,duel=null)=>({...base,caution,findings:makeFindings(base.tag,caution),duel,rule});
 if(!held(base.tag))return keep('decided');
 const A=base.first,B=base.second;
 if(!isClass(A)||!isClass(B)||A===B)return keep('no-pair');
 const duel={a:A,b:B,probA:null,reason:''};
 const sp=Array.isArray(pair)?pair.find(e=>e&&fin01(e.probA)&&((e.a===A&&e.b===B)||(e.a===B&&e.b===A))):undefined;
 if(sp)duel.probA=sp.a===A?sp.probA:1-sp.probA;
 if(!regional||!okDict(regional.p)||!okDict(regional.q))return keep('hold',{...duel,reason:'no-regional'});
 const {p,q}=regional;
 const win=[A,B].filter(k=>k!=='control'&&p[k]>=.5&&q[k]>=.5&&classes.every(t=>t===k||p[k]>p[t]&&q[k]>q[t]));
 if(win.length!==1)return keep('hold',{...duel,reason:'weak'});
 const w=win[0],o=w===A?B:A;
 const pW=duel.probA==null?null:(w===A?duel.probA:1-duel.probA);
 if(pW!=null&&pW<=.2)return keep('hold',{...duel,reason:'veto'});
 let cau=caution;
 if(risk(o)&&cau!==o){
  if(cau==null)cau=o;
  else return keep('hold',{...duel,reason:'risk-slot'});
 }
 return {...base,tag:w,first:w,second:o,caution:cau,findings:makeFindings(w,cau),duel:null,rule:'resolved'};
}
// The 16x16 grid is measured in normalized image coordinates. Reuse the worker's DINO features.
function read(x,tokens,model){
 if(model?.version!=='D7'||x?.length!==1536||tokens?.length!==257*384||!x.every(Number.isFinite)||!tokens.every(Number.isFinite)||model.labels?.join()!==classes.slice(0,-1).join()||model.spatial?.length!==12||model.pair?.length!==16||model.whole?.length!==12)throw Error('D7 inputs');
 const pairs=model.pair.map(({a,b,bias,weight})=>{
  if(weight.length!==1536||!isClass(a)||!isClass(b))throw Error('D7 pair');
  const z=weight.reduce((s,v,i)=>s+v*x[i],bias);
  if(!Number.isFinite(z))throw Error('D7 pair');
  return {a,b,probA:1/(1+Math.exp(-z))};
 });
 const norms=new Float64Array(256);
 for(let i=0;i<256;i++){
  let n=0;
  for(let j=0;j<384;j++)n+=tokens[(i+1)*384+j]**2;
  norms[i]=1/Math.max(1e-7,Math.sqrt(n));
 }
 const maps=model.spatial.map(({key,weight,bias,low,high,call},idx)=>{
  if(key!==classes[idx]||weight?.length!==384||![low,high,call,bias,...weight].every(Number.isFinite)||low<=0||high<=low||call<high)throw Error('D7 weights');
  const raw=new Float64Array(256),sm=new Float64Array(256);
  for(let i=0;i<256;i++){
   let n=0;for(let j=0;j<384;j++)n+=tokens[(i+1)*384+j]*weight[j];
   raw[i]=n*norms[i]+bias;
  }
  const pin=a=>Math.max(0,Math.min(a,15));
  let best=0;
  for(let i=0;i<256;i++){
   let z=0;
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)z+=raw[16*pin((i>>4)+dy)+pin(i%16+dx)];
   sm[i]=.35*raw[i]+.65*z/9;
   if(sm[i]>sm[best])best=i;
  }
  const value=sm[best],cx=best%16,cy=best>>4;
  // One approximate area per sign. Centre a small frame on contiguous elevated cells.
  let l=cx,r=cx,u=cy,d=cy;
  for(let yy=pin(cy-3);yy<=pin(cy+3);yy++)for(let xx=pin(cx-3);xx<=pin(cx+3);xx++){
   if(sm[yy*16+xx]>=value*.73){l=Math.min(l,xx);r=Math.max(r,xx);u=Math.min(u,yy);d=Math.max(d,yy)}
  }
  const w=Math.min(8,Math.max(4,r-l+3)),h=Math.min(8,Math.max(4,d-u+3));
  const x0=Math.min(16-w,Math.max(0,Math.round((l+r+1-w)/2))),y0=Math.min(16-h,Math.max(0,Math.round((u+d+1-h)/2)));
  return {key,value,low,high,call,box:{x:x0/16,y:y0/16,w:w/16,h:h/16}};
 });
 const whole={};
 for(const [i,h]of model.whole.entries()){
   if(h.key!==classes[i]||h.weight?.length!==1536)throw Error('D7 sign');
   const z=h.weight.reduce((s,v,i)=>s+v*x[i],h.bias);
   if(!Number.isFinite(z))throw Error('D7 sign');
   whole[h.key]=1/(1+Math.exp(-z));
 }
 return {pairs,maps,whole};
}
// Claude's splitVisible, with independent support from the whole-image reader and pair specialist.
function splitVisible(res,maps,whole,pairs){
 const A=res?.tag,ma=maps?.[A];
 const valid=m=>m&&[m.value,m.low,m.high,m.call].every(Number.isFinite)&&m.low<=m.high;
 if(!res||risk(A)||['control','corrosion','honeycomb'].includes(A)||res.caution||!valid(ma))return {...res,split:'skip'};
 let B=null,best=-Infinity;
 for(const [k,m]of Object.entries(maps)){
  if(k===A||risk(k)||k==='control'||!valid(m))continue;
  const cut=Math.max(m.high,m.call);
  if(m.value>=cut&&m.value-cut>best){best=m.value-cut;B=k}
 }
 if(!B)return {...res,split:'keep'};
 const v=pairs.find(e=>(e.a===A&&e.b===B)||(e.a===B&&e.b===A));
 const win=v?(v.a===B?v.probA:1-v.probA):null;
 const verified=whole[B]>=.56&&(win===null||win>.55);
 if(verified&&(ma.value<=ma.low||win>=.72&&whole[B]>whole[A]+.25&&maps[B].value/maps[B].high>ma.value/ma.high))
  return {...res,tag:B,first:B,second:A,split:'swap'};
 return ma.value>=ma.high?{...res,also:[B],split:'both'}:{...res,contender:B,split:'ambiguous'};
}
function apply(base,regional,raw){
 if(!regional||!raw||!okDict(regional.p)||!okDict(regional.q)||[base.tag,base.first,base.second,base.caution].some(k=>blocked.includes(k)))return base;
 // No automatic promotion if one candidate lies outside the trained classes.
 if(held(base.tag)&&[base.first,base.second].some(k=>!isClass(k)||k==='control'))return base;
 const {pairs,maps,whole}=raw,{p,q}=regional;
 const avg=k=>(p[k]+q[k])/2;
 const peak=k=>maps.find(r=>r.key===k);
 const ok=(k,b)=>pairs.every(v=>v.a===k&&v.b===b?v.probA>.2:v.b===k&&v.a===b?v.probA<.8:true);
 const label=adjudicate(base,regional,pairs,[]);
 if(label.rule==='resolved'&&!regional.valid&&(whole[label.tag]<.65||peak(label.tag).value<peak(label.tag).high))return base;
 const top=classes.reduce((a,b)=>avg(a)>avg(b)?a:b);
 const safe=![base.tag,base.first,base.second,base.caution].some(risk);
 // Require a separate local maximum before selecting a different non-urgent sign.
 const m0=peak(top),old=peak(base.tag),strength=m=>m?m.value/m.high:0;
 const both=Math.min(p[top],q[top]);
 const headroom=strength(m0)>=1.2*strength(old);
 const duel=pairs.find(v=>[v.a,v.b].includes(top)&&[v.a,v.b].includes(base.tag));
 const win=duel&&(duel.a===top?duel.probA:1-duel.probA)>.64;
 if(label.tag===base.tag&&!held(base.tag)&&safe&&regional.valid&&m0&&m0.value>=m0.low&&headroom&&
   (held(base.tag)||isClass(base.tag)||['paver','tile','gypsum','masonry','roof','drain','rebar'].includes(base.tag))&&
   !['spall','ceiling','honeycomb','corrosion'].includes(base.tag)&&
   ((both>=.6&&!old)||(strength(m0)>=1&&both>=.45&&(!duel||win))||(strength(m0)>=1.25&&both>=.38&&win))){
   label.tag=label.first=top;label.second=base.first===top?base.second:base.first;label.rule='local-confirmation';label.duel=null;
 }
 const indexed=Object.fromEntries(maps.map(m=>[m.key,m]));
 if(safe&&label.tag===base.tag){
  const split=splitVisible(label,indexed,whole,pairs);
  if(split.split==='swap')Object.assign(label,{tag:split.tag,first:split.tag,second:split.second,rule:'area-and-whole'});
  if(held(base.tag)&&regional.valid&&avg('control')<.25){
   const keys=maps.filter(m=>m.value>=m.high&&whole[m.key]>=.66&&!risk(m.key)&&[base.first,base.second,top].includes(m.key)&&ok(m.key,base.first===m.key?base.second:base.first));
   if(keys.length===1){
    const k=keys[0].key;
    Object.assign(label,{tag:k,first:k,second:k===base.first?base.second:base.first,rule:'area-held'});
   }
  }
 }
 const relevant=[label.tag,label.caution,held(label.tag)?label.first:null,held(label.tag)?label.second:null];
 let regs=[];
 if((!held(label.tag)||avg('control')<.35)&&relevant.some(k=>isClass(k)&&k!=='control')){
  for(const m of maps){
   const k=m.key,main=k===label.tag,prior=relevant.includes(k);
   if(m.value<m.low)continue;
   if(!prior){
    if(m.value<m.high||avg('control')>.36)continue;
    if(avg(k)<.018&&m.value<m.call&&whole[k]<.38)continue;
    if(risk(k)&&(!safe||label.caution||risk(label.tag)||avg(k)<.1||m.value<m.call||!isClass(label.tag)))continue;
   }
   regs.push({key:k,box:m.box,score:(main?5:prior?2:0)+m.value/m.high});
  }
 }
 const z=adjudicate(label,null,[],regs);
 label.findings=z.findings;
 const danger=label.findings.find(f=>f.review);
 if(danger&&!label.caution)label.caution=danger.key;
 const compare=label.caution||label.second;
 const spec=pairs.find(r=>[r.a,r.b].includes(label.first)&&[r.a,r.b].includes(compare)&&label.first!==compare);
 if(spec){
  let ahead=spec.a===label.first?spec.probA:1-spec.probA;
  label.duel={a:label.first,b:compare,reason:label.duel?.reason==='veto'?'veto':ahead>.8?'agrees':ahead<.2?'opposes':'close'};
 }else label.duel=null;
 return label;
}
globalThis.Field7=Object.freeze({adjudicate,splitVisible,apply,read,classes:Object.freeze(classes),validBox});
})();

