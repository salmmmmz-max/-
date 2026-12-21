'use strict';
// Local sampling only. No video blob, audio, or feature vector goes to the network.
(()=>{
 function browse(){
  return new Promise(resolve=>{
   const input=document.createElement('input');
   input.type='file';input.accept='video/*';input.hidden=true;
   let ended=false,timer;
   const finish=()=>{
    if(ended)return;ended=true;clearTimeout(timer);
    const file=input.files?.[0];input.remove();
    window.removeEventListener('focus',resume);
    document.removeEventListener('visibilitychange',resume);resolve(file||null);
   };
   const resume=()=>{clearTimeout(timer);if(!document.hidden)timer=setTimeout(finish,2400)};
   input.onchange=input.oncancel=finish;
   window.addEventListener('focus',resume);document.addEventListener('visibilitychange',resume);
   document.body.append(input);input.click();
  });
 }
 function times(d){
  if(!Number.isFinite(d)||d<.1||d>60.05)return [];
  const n=Math.min(15,Math.max(1,Math.ceil(d*2)));
  return Array.from({length:n},(_,i)=>d*(i+.5)/n);
 }
 function gray(rgba){
  const out=new Uint8ClampedArray(64*64);
  for(let i=0;i<out.length;i++)out[i]=.299*rgba[4*i]+.587*rgba[4*i+1]+.114*rgba[4*i+2];
  return out;
 }
 function check(signal){if(signal.aborted)throw Error('cancel')}
 function until(v,name,signal,start){
  check(signal);
  return new Promise((resolve,reject)=>{
   const timer=setTimeout(fail,16000);
   function finish(e){
    clearTimeout(timer);v.removeEventListener(name,ok);v.removeEventListener('error',fail);
    signal.removeEventListener('abort',fail);if(e)reject(Error('decode'));else resolve();
   }
   function ok(){finish()}function fail(){finish(true)}
   v.addEventListener(name,ok);v.addEventListener('error',fail);
   signal.addEventListener('abort',fail,{once:true});
   try{start()}catch{fail()}
  });
 }
 async function sample(file,signal,progress){
  if(!file||file.size>350*1024*1024)throw Error('size');
  const v=document.createElement('video'),c=document.createElement('canvas');
  c.width=c.height=64;
  const ctx=c.getContext('2d',{willReadFrequently:true});
  v.playsInline=true;v.muted=true;v.preload='auto';
  const url=URL.createObjectURL(file);
  const seek=async t=>{
   check(signal);
   if(v.readyState>=2&&!v.seeking&&Math.abs(v.currentTime-t)<.001)return;
   await until(v,'seeked',signal,()=>{v.currentTime=t});
   if(v.readyState<2)await until(v,'loadeddata',signal,()=>{});
  };
  try{
   await until(v,'loadedmetadata',signal,()=>{v.src=url;v.load()});
   const list=times(v.duration),items=[];
   if(!list.length)throw Error('duration');
   for(const t of list){
    progress('نختار اللقطات الواضحة · '+(items.length+1)+' من '+list.length);
    await seek(t);ctx.drawImage(v,0,0,64,64);
    items.push({t,gray:gray(ctx.getImageData(0,0,64,64).data)});
   }
   const picked=Frames.chooseFrames(items,4);
   if(!picked.length)throw Error('dark');
   const shots=[];
   for(const index of picked){
    const t=items[index].t;await seek(t);check(signal);
    shots.push({t,pic:Lens.encode(v)});
   }
   return shots;
  }finally{v.pause();v.removeAttribute('src');v.load();URL.revokeObjectURL(url);c.width=c.height=1}
 }
 async function analyse(shots,signal,progress,inspect=Vision.inspect){
  const rows=[];
  for(const shot of shots){
   check(signal);progress('نفحص اللقطة '+(rows.length+1)+' من '+shots.length);
   let result;
   try{const r=await inspect(shot.pic);result=r.reason?{tag:'retake'}:r.result}
   catch{result={tag:'error'}}
   check(signal);rows.push({...shot,scan:result});
  }
  return rows;
 }
 const errors={size:'اختر فيديو حجمه أقل من 350 ميجابايت.',duration:'اختر مقطع من ثانية إلى دقيقة.',dark:'ما لقينا لقطة واضحة. جرّب صورة ثابتة بإضاءة أفضل.'};
 async function open(zone,signal){
  const file=await browse();if(!file||!zone.isConnected||signal.aborted)return null;
  zone.innerHTML=`<div class="advise"><b role="status"></b><button class="btn quiet small" type="button">إيقاف الفحص</button></div>`;
  const status=zone.querySelector('[role="status"]');
  const progress=msg=>{status.textContent=msg};
  const aborter=new AbortController();const cancel=()=>aborter.abort();
  signal.addEventListener('abort',cancel,{once:true});
  zone.querySelector('button').onclick=cancel;
  const fail=new Promise(resolve=>aborter.signal.addEventListener('abort',()=>resolve(null),{once:true}));
  try{
   progress('نجهّز المقطع على جهازك…');
   const work=sample(file,aborter.signal,progress).then(shots=>analyse(shots,aborter.signal,progress));
   const rows=await Promise.race([work,fail]);
   if(!rows||!zone.isConnected){zone.replaceChildren();return []}
   const alerts=rows.filter(o=>Guard.assessment({scan:o.scan}).level>0);
   zone.innerHTML=`<div class="df-clips"><b>لقطات من المقطع · ${rows.length}</b>
    <small>فحصنا عيّنة من الفيديو على جهازك. اختر اللقطة اللي تبيها للملاحظة، وباقي اللقطات ما تنحفظ.</small>
    ${alerts.length?`<div class="alert" role="alert">إشارة تحتاج مراجعة عند ${alerts.map(o=>o.t.toFixed(1)+' ث').join('، ')}. ${E(Guard.assessment({scan:alerts[0].scan}).action)}</div>`:''}
    <div class="df-grid">${rows.map((o,i)=>`<button type="button" data-a="selectFrame" data-v="${i}" class="df-shot">
    <img alt="" src="${o.pic}"><span><bdi>${o.t.toFixed(1)}</bdi> ث</span>
    <b>${E(o.scan.tag==='error'?'تعذّر الفحص':Scan.explain(o.scan.tag))}</b><small>اختيار اللقطة</small></button>`).join('')}</div>
    ${btn('discardFrames','إغلاق اللقطات','','quiet full')} </div>`;
   zone.scrollIntoView({block:'nearest'});return rows;
  }catch(e){
   zone.replaceChildren();if(!aborter.signal.aborted)warn(errors[e.message]||'تعذّر فتح الفيديو. جرّب مقطع MP4 قصير أو اختر صورة من الألبوم.');return [];
  }finally{signal.removeEventListener('abort',cancel)}
 }
 globalThis.Clips=Object.freeze({open,times,gray,analyse});
})();
