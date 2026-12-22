// Runs in a dedicated worker, on the device.
importScripts('./parts8.js','./fusion8.js','./field10.js','./pairs9.js','./decision9.js','./detail91.js','./field7.js','./gulf.js','./visual-core.js','./regions.js','./expert.js','./local-vote.js','./field-vote.js','./vision/ort.wasm.min.js');
ort.env.wasm.numThreads=1;
ort.env.wasm.proxy=false;
ort.env.wasm.wasmPaths=new URL('./vision/',self.location.href).href;
let clipSession,clipFiles,clipWeights,weights9,surfaceWeights,weights10;
// Small add-on weights. One dropped download must not disable a reader for the whole session.
async function optional(name){
 try{const res=await fetch('./vision/'+name);return res.ok?await res.json():null}catch{return null}
}
// A slow first download of the big model must not hold back the reading of the model already on the phone.
// Only the download is limited. It keeps going, and the next photo uses it.
function soon(job,ms=30000){
 let t;return Promise.race([job,new Promise((_,no)=>{t=setTimeout(()=>no(Error('slow')),ms)})]).finally(()=>clearTimeout(t));
}
async function fetchClip(){
 const res=await fetch('./vision/fusion8.json');
 if(!res.ok)throw Error('D8 weights');
 clipWeights=await res.json();
 const paths=["./vision/clip8.q.0", "./vision/clip8.q.1", "./vision/clip8.q.2", "./vision/clip8.q.3", "./vision/clip8.q.4", "./vision/clip8.q.5", "./vision/clip8.q.6", "./vision/clip8.q.7", "./vision/clip8.q.8", "./vision/clip8.q.9", "./vision/clip8.q.10"];
 return loadParts(paths,[8200000, 8200000, 8200000, 8200000, 8200000, 8200000, 8200000, 8200000, 8200000, 8200000, 7117001],'583fd1110a514667812fee7d684952aaf82a99b959760c8d7dca7e0ab9839299');
}
async function readClip(rgba,feat,cues){
 if(!clipSession){
  if(!clipFiles){clipFiles=fetchClip();clipFiles.catch(()=>{clipFiles=null})}
  const bytes=await soon(clipFiles);clipFiles=null;
  clipSession=ort.InferenceSession.create(bytes,{executionProviders:['wasm'],graphOptimizationLevel:'all'});
 }
 const s=await clipSession;
 weights9??=await optional('decision9.json');
 surfaceWeights??=await optional('detail91.json');
 weights10??=await optional('field10.json');
 const N=224*224,arr=new Float32Array(N*3),mean=[.48145466,.4578275,.40821073],std=[.26862954,.26130258,.27577711];
 for(let i=0;i<N;i++)for(let j=0;j<3;j++)arr[j*N+i]=(rgba[4*i+j]/255-mean[j])/std[j];
 const t=new ort.Tensor('float32',arr,[1,3,224,224]);let output;
 try{
  output=(await s.run({pixel_values:t}))[s.outputNames[0]];
  const x=feat.concat(Array.from(cues));
  const fusion=Fusion8.read(x,output.data,clipWeights);
  let paired=null;
  try{if(weights9)paired=Decision9.read(x,output.data,weights9)}catch{paired=null}
  let fine=null;
  try{if(paired&&surfaceWeights)fine=Detail91.read(x,output.data,surfaceWeights)}catch{fine=null}
  let scene=null;
  try{if(fine&&weights10)scene=Field10.read(x,output.data,weights10)}catch{scene=null}
  return {fusion,paired,fine,scene};
 }finally{t.dispose();output?.dispose()}
}
let session,head,experts,field,gulf,seven;
async function load(){
 const get=async path=>{const res=await fetch('./vision/'+path);if(!res.ok)throw Error('fetch');return res};
 head=await (await get('field-v3.json')).json();
 const parts=await Promise.all([0,1,2].map(async n=>new Uint8Array(await (await get('dino.v1.'+n)).arrayBuffer())));
 const model=new Uint8Array(24451943);
 let offset=0;for(const p of parts){model.set(p,offset);offset+=p.length}
 if(offset!==model.length)throw Error('model');
 return ort.InferenceSession.create(model,{executionProviders:['wasm'],graphOptimizationLevel:'all'});
}
self.onmessage=async e=>{
 const {rgba,id,slot,pair}=e.data;
 try{
  if(!session)session=load();
  const s=await session;
  experts??=await optional('specialists-v4.json');
  field??=await optional('field-v5.json');
  gulf??=await optional('gulf-v6.json');
  seven??=await optional('field-v7.json');
  const N=224*224,arr=new Float32Array(N*3),mean=[.485,.456,.406],std=[.229,.224,.225];
  for(let i=0;i<N;i++)for(let j=0;j<3;j++)arr[j*N+i]=(rgba[4*i+j]/255-mean[j])/std[j];
  const input=new ort.Tensor('float32',arr,[1,3,224,224]);
  const r=await s.run({pixel_values:input});const tokens=r[s.outputNames[0]].data;
  const feat=VisualCore.unpack(tokens),cues=VisualCore.details(tokens);
  const scores=VisualCore.local(feat,head,cues);
  const family=slot?pair:Expert.family(scores);
  let part,regions;
  if(family>=0&&experts?.[family]){
   part=Expert.part(experts[family],slot,feat,cues,scores);
   if(!slot)regions=Regions.propose(tokens,experts[family].axis);
  }
  let wider=null,reduced=!field?.confirmation;
  if(!slot&&family<0&&field){
   try{
    wider=FieldVote.evaluate(scores,feat,cues,tokens,field);
    if(wider){
     const base=VisualCore.combine(scores),proposed=FieldVote.select(base,wider);
     const check=FieldVote.confirmation(base,proposed,feat,cues,field.confirmation);
     if(check.gate==='invalid')reduced=true;
     if(check.gate==='invalid'||check.gate==='rejected')wider=null;
    }
   }catch{wider=null;reduced=true}
  }
  let regional=null,spatial=null;
  if(!slot&&family<0&&!reduced){
    try{regional=Gulf.read(feat.concat(Array.from(cues)),gulf);spatial=Field7.read(feat.concat(Array.from(cues)),tokens,seven)}catch{reduced=true}
  }
  let detailMaps=null;
  if(!slot&&!reduced&&!spatial&&seven){
   try{detailMaps=Field7.read(feat.concat(Array.from(cues)),tokens,seven).maps}catch{}
  }
  input.dispose();r[s.outputNames[0]].dispose();
  let fusion=null,paired=null,fine=null,scene=null;
  if(!slot&&!reduced){
   try{({fusion,paired,fine,scene}=await readClip(rgba,feat,cues))}
   catch{reduced=true;clipSession=null}   // a download still running stays in clipFiles
  }
  self.postMessage(slot?{id,version:'D9.1',part}:{id,version:'D9.1',fusion,paired,fine,scene,detailMaps,feat,scores,part,regions,family,wider,regional,spatial,reduced,incomplete:family>=0&&!regions});
 }catch(error){console.warn('Field analysis:',String(error).slice(0,300));session=null;self.postMessage({id,error:'engine'})}
};
