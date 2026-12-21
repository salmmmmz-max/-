(()=>{
 'use strict';
 const LABELS=["crack","stain","mold","peel","other","asphalt","brokenTile","burn","ceiling","corrosion","door","drain","duct","efflorescence","excavation","fire","formwork","glass","gypsum","honeycomb","hvac","masonry","panel","paver","pipe","plan","pond","pump","rebar","roof","sanitary","scaffold","socket","spall","tank","tile","unrelated","window"];
 // D3 reads 256 local descriptors in the same inference. Patch data stays in the worker.
 function details(tokens){
  if(tokens.length!==257*384)throw Error('shape');
  const cues=new Float64Array(768),top=new Float64Array(8);
  for(let j=0;j<384;j++){
   let sum=0,ss=0;top.fill(-Infinity);
   for(let i=384+j;i<tokens.length;i+=384){
    const x=tokens[i];sum+=x;ss+=x*x;
    if(x>top[0]){
     let k=0;
     while(k<7&&x>top[k+1]){top[k]=top[k+1];k++}
     top[k]=x;
    }
   }
   cues[j]=Math.sqrt(Math.max(0,ss/256-(sum/256)**2));
   cues[384+j]=top.reduce((a,b)=>a+b,0)/8;
  }
  for(let offset of [0,384]){
   let q=0;for(let j=0;j<384;j++)q+=cues[offset+j]**2;
   if(!Number.isFinite(q))throw Error('patch');
   const length=Math.max(1e-8,Math.sqrt(q));
   for(let j=0;j<384;j++)cues[offset+j]/=length;
  }
  return cues;
 }
 function local(feats,model,cues){
  if(model.version!=='D3'||model.labels?.join()!==LABELS.join())throw Error('version');
  if(feats?.length!==768||cues?.length!==768)throw Error('shape');
  const dot=(a,x)=>a.reduce((v,w,i)=>v+w*x[i],0);
  const z=model.coef.map((c,j)=>dot(c,feats)+dot(model.localCues[j],cues)+model.bias[j]);
  const gate=dot(model.gate,feats)+model.offset;
  // Blend log odds for any visible defect while keeping the order within each group.
  const signs=new Set(model.signs);
  const total=active=>{
   const group=z.filter((_,i)=>signs.has(i)===active),mx=Math.max(...group);
   return mx+Math.log(group.reduce((s,x)=>s+Math.exp(x-mx),0));
  };
  const adjustment=model.mix*(gate-(total(true)-total(false)));
  for(const j of signs)z[j]+=adjustment;
  const mx=Math.max(...z),p=z.map(t=>Math.exp(t-mx)),n=p.reduce((a,b)=>a+b);
  if(!Number.isFinite(n))throw Error('score');
  return p.map(v=>v/n);
 }
 function unpack(tokens){
  if(tokens.length!==257*384)throw Error("shape");
  let v=new Float32Array(768);v.set(tokens.subarray(0,384));
  for(let i=384;i<tokens.length;i++)v[384+i%384]+=tokens[i]/256;
  for(let k of [0,384]){
   let s=0;for(let j=0;j<384;j++)s+=v[k+j]**2;s=Math.sqrt(s);
   if(!Number.isFinite(s)||s<1e-8)throw Error("vector");
   for(let j=0;j<384;j++)v[k+j]/=s;
  }
  return Array.from(v);
 }
 function rank(scores){
  if(!Array.isArray(scores)||scores.length!==LABELS.length||!scores.every(p=>Number.isFinite(p)&&p>=0&&p<=1)||Math.abs(scores.reduce((a,b)=>a+b)-1)>.002)throw Error('scores');
  const top=scores.map((v,i)=>({key:LABELS[i],v})).sort((a,b)=>b.v-a.v);
  const [a,b]=top;
  return {key:a.key,second:b.key,decided:a.v>=.68&&a.v-b.v>=.18,strong:a.v>=.8};
 }
 function combine(scores,remote,reason=''){
  if(reason)return {tag:'retake',reason};
  const a=rank(scores),b=remote?rank(remote):null;
  if(b&&b.key!==a.key)return {tag:'conflict',first:a.key,second:b.key};
  if(!a.decided||b&&!b.decided)return {tag:'unsure',first:a.key,second:a.second};
  return {tag:a.key,first:a.key,second:a.second};
 }
 function quality(d,minSize){
  if(minSize<100)return 'small';
  let s=0,sq=0;const n=d.length/4;
  for(let i=0;i<d.length;i+=4){const v=.299*d[i]+.587*d[i+1]+.114*d[i+2];s+=v;sq+=v*v}
  const mean=s/n;
  if(mean<16||mean>248)return 'dark';
  if(sq/n-mean*mean<8)return 'empty';
  return '';
 }
 globalThis.VisualCore=Object.freeze({local,unpack,details,rank,combine,quality,LABELS});
})();
