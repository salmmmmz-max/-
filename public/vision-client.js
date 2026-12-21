'use strict';
const Vision=(()=>{
 let worker,sequence=0,retire;
 function release(){worker?.terminate();worker=null;clearTimeout(retire)}
 function engine(rgba,slot=0,pair=-1){
  return new Promise((resolve,reject)=>{
   const id=++sequence;
   clearTimeout(retire);
   if(!worker)worker=new Worker('./recognise.js');
   const fail=()=>{clearTimeout(timer);release();reject(Error('engine'))};
   const timer=setTimeout(fail,85000);
   worker.onerror=fail;
   worker.onmessage=e=>{
    if(id!==e.data.id)return;
    if(e.data.error||e.data.version!=='D9.1')return fail();
    clearTimeout(timer);retire=setTimeout(release,75000);resolve(e.data);
   };
   worker.postMessage({id,rgba,slot,pair},[rgba.buffer]);
  });
 }
 let queue=Promise.resolve();
 function inspect(url,focus){
  const job=queue.then(()=>inspectOne(url,focus));
  queue=job.then(()=>{},()=>{});return job;
 }
 async function inspectOne(url,focus){
  const im=new Image();im.src=url;await im.decode();
  const canvas=document.createElement('canvas');canvas.width=canvas.height=224;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  const w=im.naturalWidth,h=im.naturalHeight;
  const pixels=area=>{
   const box=area?[area.x*w,area.y*h,area.w*w,area.h*h]:[0,0,w,h];
   ctx.drawImage(im,...box,0,0,224,224);
   return ctx.getImageData(0,0,224,224).data;
  };
  const rgba=pixels(focus),reason=VisualCore.quality(rgba,focus?Math.min(focus.w*w,focus.h*h):Math.min(w,h));
  if(reason)return {reason};
  const r=await engine(rgba);
  if(!focus&&r.regions?.length===2){
   const parts=[r.part];
   try{
    for(const [i,area] of r.regions.entries()){
     const crop=pixels(area);
     if(VisualCore.quality(crop,Math.min(w*area.w,h*area.h)*1.5))break;
     parts.push((await engine(crop,i+1,r.family)).part);
    }
   }catch{ /* retain the full-frame diagnosis on memory or worker failure */ }
   if(parts.length===3&&parts.every(Number.isFinite))r.detail={result:Expert.decide(r.scores,parts),regions:r.regions};
   else r.incomplete=true;
  }
  assess(r);
  if(r.whole10){
   const parts=[];
   // Only the two wide-view candidates use the extra passes. A manual crop
   // uses coordinates relative to itself and never starts another scout.
   if(!focus&&!r.regions?.length&&Math.min(w,h)>=260&&Field10.needs(r.d91,r.scene)){
    let work;
    try{
     const scale=Math.min(1,768/Math.max(w,h));
     work=document.createElement('canvas');
     const W=work.width=Math.round(w*scale),H=work.height=Math.round(h*scale);
     const c=work.getContext('2d',{willReadFrequently:true});
     c.drawImage(im,0,0,W,H);
     const zones=Scout10.pick(c.getImageData(0,0,W,H).data,W,H);
     for(const a of zones.slice(0,2)){
      const box={x:a.x,y:a.y,w:Math.min(1-a.x,a.w),h:Math.min(1-a.y,a.h)};
      const edge=Math.min(box.w*w,box.h*h);
      if(!Field7.validBox(box)||edge<112)continue;
      const rgba=pixels(box);
      if(VisualCore.quality(rgba,edge))continue;
      const crop=await engine(rgba);
      if(!crop.scene){r.incomplete=true;parts.length=0;break}
      parts.push({scores:crop.scene,box});
     }
    }catch{r.incomplete=true;parts.length=0}
    finally{if(work)work.width=work.height=1}
   }
   anchor(r,parts);
  }
  return finish(r);
 }
 // The decision chain has no DOM or worker calls, so tests can replay saved scores.
 // Every stage may only relabel within its own guards. The whole image names the sign.
 function assess(r){
  r.previous=Expert.verdict(r.scores,r.detail,null);
  r.result=FieldVote.select(r.previous,r.wider);
  r.baseline=Gulf.apply(r.result,r.regional);
  r.d7=Field7.apply(r.baseline,r.regional,r.spatial);
  r.d8=Fusion8.apply(r.d7,r.fusion,r.spatial);
  r.version=r.reduced?'D7':r.fine?'D9.1':r.paired?'D9':'D8';
  r.d9=r.paired?Decision9.apply(r.d8,r.paired,r.spatial):r.d8;
  r.result=r.fine?Detail91.apply(r.d9,r.fine,r.spatial?.maps||r.detailMaps):r.d9;
  r.d91=r.result;
  if(r.fine&&r.scene)r.whole10=Field10.doubt(Field10.apply(r.d91,r.scene),r.scene,r.spatial?.maps||r.detailMaps);
  return r;
 }
 // Crops may add a box to the whole-image result, never a different name.
 function anchor(r,parts){
  r.version='D10';
  const anchorBase=r.whole10.findings==null?{...r.whole10,findings:[]}:r.whole10;
  const anchored=parts.length?Anchor10.attach(anchorBase,parts):anchorBase;
  r.result=anchored===anchorBase?r.whole10:anchored;
  const areas=parts.map(p=>p.box);
  if(areas.length)r.detail={result:r.result,regions:areas,automatic:true};
  return r;
 }
 function finish(r){
  if(r.result!==r.previous)r.detail={...r.detail,result:r.result};
  for(const k of ['scene','detailMaps','fine','paired','fusion','spatial','regional','wider'])delete r[k];
  return r;
 }
 async function online(feat){
  const ctrl=new AbortController();const timer=setTimeout(()=>ctrl.abort(),14000);
  try{
   const res=await fetch('./api/vision',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',redirect:'error',signal:ctrl.signal,body:JSON.stringify({v:'D3',features:feat.map(z=>+z.toFixed(7))})});
   if(!res.ok)throw Error('network');
   const r=await res.json();if(r.v!=='K3')throw Error('server');
   VisualCore.rank(r.scores);return r.scores;
  }finally{clearTimeout(timer)}
 }
 return Object.freeze({inspect,online,release,assess,anchor,finish});
})();
