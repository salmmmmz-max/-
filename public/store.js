'use strict';
const DB=(()=>{
 let db,draftRev=0;
 // Symbol keys survive local book spreads but never become backup contents.
 const missing=Symbol('unreadable entries');
 const unreadable=book=>book?.[missing]?.length||0;
 // WebKit can freeze a transaction before firing its completion callback.
 // Fence the document synchronously, including late visibilitychange handlers.
 const live=new Set(),pending=new Map(),prefix='daftar-leave-1:';
 let away=false;
 function stage(key,value,rev=draftRev){
  const item={value,rev};
  if(value)pending.set(key,item);else pending.delete(key);
  return item;
 }
 function settled(key,item){
  if(pending.get(key)!==item)return;
  pending.delete(key);
  try{
   const record=JSON.parse(sessionStorage.getItem(prefix+key));
   // A successful pageshow write advances the durable revision by one.
   // Only retire the exact checkpoint for those same rows and attachments.
   if(record&&(equal(record.value,item.value)||
      record.linked&&equal(record,compact(key,item,true))))sessionStorage.removeItem(prefix+key);
  }catch{}
 }
 globalThis.window?.addEventListener?.('pagehide',()=>{
  away=true;
  for(const tx of live)try{tx.abort()}catch{}
  live.clear();
  cancelOpen?.();
  releaseFrame();
  for(const [key,item] of pending)checkpoint(key,item);
 });
 // Only the first pending edit can be replayed automatically. If it is still
 // present, keep later distinct edits in independent, export-only slots.
 // When its durable revision and all row attachments match, a large
 // round only needs a compact text delta. Never link by title or position alone.
 let savedRound;
 function remember(rev,data){
  savedRound=data?.rows?{rev,media:data.rows.map(r=>[r.before,r.photos?.slice()])}:null;
 }
 function compact(key,item,committed=false){
  if(key!=='round'||!savedRound||item.rev+(committed?1:0)!==savedRound.rev)return null;
  const rows=item.value?.rows;
  if(!rows||rows.length!==savedRound.media.length)return null;
  let size=0;
  for(const [i,r] of rows.entries()){
   const [photo,extra]=savedRound.media[i];
   if(r.before!==photo||!equal(r.photos,extra))return null;
   size+=photo?.length||0;
   for(const s of extra||[])size+=s.length;
  }
  if(size<2000000)return null;
  return {...item,textOnly:true,linked:true,value:{...item.value,rows:rows.map(r=>({...r,before:'',photos:undefined}))}};
 }
 function checkpoint(key,item){
  let slot=key;
  try{
   const small=compact(key,item);
   for(let i=1;;i++){
    const prior=fallback(slot);
    if(!prior)break;
    if(equal(prior.value,item.value)||small&&equal(prior,small))return;
    slot=key+':'+i;
   }
   try{sessionStorage.setItem(prefix+slot,JSON.stringify(small||item))}
   catch{
    // A text-only copy must never replace durable photos.
    const text=JSON.stringify({...item,textOnly:true},(k,v)=>
     k==='before'?'':k==='photos'||k==='scan'?undefined:v);
    sessionStorage.setItem(prefix+slot,text);
   }
   sessionStorage.removeItem(prefix+'full:'+key);
  }catch{try{sessionStorage.setItem(prefix+'full:'+key,'1')}catch{}}
 }
 function copies(){
  const result=[];
  for(const key of ['draft','round']){
   for(let i=0;;i++){
    const slot=i?key+':'+i:key,record=fallback(slot);
    // The recovery link needs the scan, but a portable text-only export
    // cannot attach a scan to a missing image. Leave the stored copy intact.
    if(key==='round'&&record?.textOnly&&Array.isArray(record.value?.rows)){
     record.value.rows=record.value.rows.map(r=>({...r,scan:undefined}));
    }
    if(record?.value)result.push({key,slot,record});
    if(i&&!record)break;
   }
  }
  return result;
 }
 globalThis.window?.addEventListener?.('pageshow',()=>{away=false});
 function interrupted(){
  try{return !!['draft','round','draft:1','round:1','full','full:draft','full:round'].find(k=>sessionStorage.getItem(prefix+k))}catch{return false}
 }
 function fallback(key){
  try{return JSON.parse(sessionStorage.getItem(prefix+key))}catch{return null}
 }
 async function recover(){
  for(const key of ['draft','round']){
   const item=fallback(key);
   if(!item||fallback(key+':1')||!item.value)continue;
   if(item.textOnly&&!(key==='round'&&item.linked))continue;
   let recovery=item.value;
   try{
    const current=await read(key==='draft'?'draft':'round11');
    const value=key==='draft'?current:current?.data;
    if(item.textOnly){
     if(current?.rev!==item.rev||!value?.rows||recovery.rows?.length!==value.rows.length)continue;
     recovery={...recovery,rows:recovery.rows.map((r,i)=>{
      const src=value.rows[i];
      return {...r,before:src.before,...(src.photos?{photos:src.photos}:{})};
     })};
    }
    if(!validate({format:'daftar-field-1',book:{sites:[],entries:[]},[key]:recovery}))continue;
    if(!equal(value,recovery)){
     if(item.rev!==(key==='draft'?draftRev:current?.rev||0))continue;
     if(key==='draft')await draft(item.value);
     else await walk({rev:item.rev,data:recovery});
    }
    if(equal(fallback(key),item))sessionStorage.removeItem(prefix+key);
   }catch{} // Keep the recovery copy and show the export action.
  }
 }
 let reopening,frame,cancelOpen;
 function releaseFrame(){
  if(!frame)return;
  db?.close?.();
  db=null;
  frame.remove();
  frame=null;
 }
 function begin(mode){
  if(db===null)throw Object.assign(Error('closed'),{name:'InvalidStateError'});
  try{return db.transaction('pages',mode,{durability:mode==='readwrite'?'strict':'default'})}
  catch(e){
   if(e.name!=='TypeError')throw e;
   return db.transaction('pages',mode);
  }
 }
 const run=(mode,callback,retried=false)=>new Promise((resolve,reject)=>{
  if(away)return reject(new Error('توقّف الحفظ عند مغادرة الصفحة.'));
  let tx;
  try{tx=begin(mode)}
  catch(err){
   // Only a closed handle before transaction creation is safe to retry.
   // Concurrent callers share the open, then re-enter the pagehide fence.
   if(retried||err.name!=='InvalidStateError')return reject(err);
   reopening??=recoverConnection().finally(()=>reopening=null);
   return reopening.then(()=>run(mode,callback,true)).then(resolve,reject);
  }
  live.add(tx);const s=tx.objectStore('pages');
  let result,error;
  tx.oncomplete=()=>{live.delete(tx);resolve(result)};
  tx.onabort=()=>{live.delete(tx);reject(error||tx.error||new Error('توقفت عملية الحفظ.'))};
  tx.onerror=()=>{};
  callback(s,v=>result=v,err=>{error=err;tx.abort()});
 });
 // A lost WebKit storage service can invalidate this document's factory.
 // Only that specific failure warrants a fresh same-origin about:blank realm.
 async function recoverConnection(){
  releaseFrame();
  try{return await connect(indexedDB,true)}
  catch(e){
   if(away||e.name!=='UnknownError'||!/connection to indexed database server lost/i.test(e.message))throw e;
   frame=document.createElement('iframe');
   frame.hidden=true;
   try{
    document.body.append(frame);
    await connect(frame.contentWindow.indexedDB,true);
   }catch(error){releaseFrame();throw error}
  }
 }
 function open(){return connect(indexedDB,false)}
 function connect(source,recovery){return new Promise((res,rej)=>{
  const q=source.open('muhandis-fieldbook-2',1);
  let ended=false,timer;
  function finish(err){
   if(ended)return;
   ended=true;
   if(timer)clearTimeout(timer);
   if(recovery)cancelOpen=null;
   if(err)rej(err);else res();
  }
  if(recovery){
   cancelOpen=()=>finish(new Error('توقّف الحفظ عند مغادرة الصفحة.'));
   timer=globalThis.setTimeout?.(()=>finish(new Error('تعذّر الاتصال بالتخزين. احفظ نسخة قبل الخروج.')),5000);
  }
  q.onupgradeneeded=()=>{
   // A different or emptied storage partition must never replace the existing book.
   if(recovery||ended){q.transaction.abort();return}
   q.result.createObjectStore('pages');
  };
  q.onsuccess=()=>{
   if(ended){q.result.close?.();return}
   db=q.result;db.onversionchange=()=>q.result.close();finish();
  };
  q.onerror=()=>finish(q.error||new Error('تعذّر فتح التخزين.'));
  q.onblocked=()=>finish(new Error('أغلق النسخ الأخرى من الدفتر ثم افتحه مجددًا.'));
 })}
 function read(key){return run('readonly',(s,done)=>{
  if(key==='draft'){
   const stamp=s.get('draft-rev');stamp.onsuccess=()=>{draftRev=stamp.result??0};
  }
  const r=s.get(key);r.onsuccess=()=>{
   if(key==='round11'&&r.result)remember(r.result.rev,r.result.data);
   done(r.result);
  };
 })}
 function draftCheck(s,stop,success,repeat){
  const stamp=s.get('draft-rev');
  stamp.onsuccess=()=>{
   if(repeat&&stamp.result===draftRev+1)return repeat(stamp.result);
   if((stamp.result??0)!==draftRev)return stop(new Error('تغيّرت المسوّدة بصفحة ثانية. احفظ شغلك بنسخة قبل تحديث الصفحة.'));
   success();
  };
 }
 function writeDraft(s,done,v){
  if(v)s.put(v,'draft');else s.delete('draft');
  s.put(draftRev+1,'draft-rev');done(draftRev+1);
 }
 function trackDraft(next){if(next!=null)draftRev=next}
 // A restored tab may have replayed this exact edit while the old page was frozen.
 // Acknowledge only identical data one revision ahead. Never bypass the save guard.
 function draft(val){return run('readwrite',(s,done,stop)=>{
  draftCheck(s,stop,()=>writeDraft(s,done,val),val?rev=>{
   const saved=s.get('draft');
   saved.onsuccess=()=>equal(saved.result,val)?done(rev):stop(new Error('تغيّرت المسوّدة بصفحة ثانية. احفظ نسخة قبل التحديث.'));
  }:null);
 }).then(trackDraft)}
 // Apply legacy checks before the book can be used, without rewriting
 // the original on open. Persist derived holds with the next real save.
 const upgraded=new WeakSet();
 function load(){
  let guard;
  return run('readonly',(s,done,stop)=>{
  const g=s.get('stockGuard2');g.onsuccess=()=>{guard=g.result};
  const q=s.get('book');
  q.onsuccess=()=>{
   const m=q.result;
   if(!m?.ids)return done(m);
   const entries=Array(m.ids.length),blocked=[];
   const known=new Set(m.sites);
   const out={...(m.partialSource===true?{partialSource:true}:{}),sites:m.sites,rev:m.rev,entries,...(m.materials?{materials:m.materials}:{})};
   if(!m.ids.length)done(out);
   let left=m.ids.length;
   function result(id,i,b){
    // Retain an unreadable key in the index. Neither importing nor saving
    // another item may overwrite it or turn a partial read into a deletion.
    if(!b||b.id!==id||!known.has(b.site)||!Array.isArray(b.history)||
       !validItems(b.items)||!Object.hasOwn(Flow.states,b.state)||
       typeof b.title!=='string'||!img(b.before)||!img(b.after)||!img(b.proof?.photo)||
       !b.history.every(e=>e&&img(e.photo)))blocked.push(id);
    else entries[i]=b;
    if(!--left){
     if(blocked.length){out[missing]=blocked;out.entries=entries.filter(Boolean)}
     done(out);
    }
   }
   const own=s.get('materials');
   own.onsuccess=()=>{if(own.result)out.materials=own.result};
   m.ids.forEach((id,i)=>{
    const r=s.get('entry:'+id);
    r.onsuccess=()=>result(id,i,r.result);
    r.onerror=e=>{
     if(r.error?.name!=='DataCloneError')return;
     e.preventDefault();result(id,i,null);
    };
   });
  };
 }).then(book=>{
  if(!book?.materials?.events?.length||typeof Materials==='undefined'||!Materials.valid(book.materials))return book;
  const reviewed=reviewWarehouses(book,book,[],[]);
  const trusted=guard&&equal(guard,backupHeader({materials:book.materials,entries:[]}).stockGuard);
  const legacy=trusted?null:legacyStock({format:'daftar-field-1',book:reviewed},true);
  const safe=protectIssues(legacy?.book||reviewed);
  if(safe.materials!==book.materials)upgraded.add(safe.materials);
  return safe;
 })}
 // Independent from the single-observation draft. A stale tab must never clear a newer walk.
 function stageWalk(s,stop,change,replay=false){
  const key='round11',req=s.get(key);
  req.onsuccess=()=>{
   if(replay&&change.data&&req.result?.rev===change.rev+1&&equal(req.result.data,change.data))return;
   if((req.result?.rev||0)!==change.rev)return stop(new Error('تغيّرت مسوّدة الجولة في صفحة ثانية. خذ نسخة من نصّك قبل تحديث الصفحة.'));
   s.put({rev:change.rev+1,data:change.data},key);
  };
 }
 function walk(change){
  return run('readwrite',(s,done,stop)=>stageWalk(s,stop,change,true))
   .then(()=>remember(change.rev+1,change.data));
 }
 function put(data,prev,clearDraft,recover,roundChange){return run('readwrite',(s,done,stop)=>{
  if(roundChange)stageWalk(s,stop,roundChange);
  if(clearDraft||recover)draftCheck(s,stop,()=>writeDraft(s,done,clearDraft?null:recover));
  const q=s.get('rev');
  q.onsuccess=()=>{
   if((q.result||0)!==prev.rev)return stop(new Error('تغيّر الدفتر بصفحة ثانية. حدّث الصفحة قبل الحفظ.'));
   const unchanged=new Set(prev.entries);
   const meta={rev:data.rev,sites:data.sites,ids:data.entries.map(b=>b.id)};
   if(data.partialSource===true||prev.partialSource===true)meta.partialSource=true;
   if(unreadable(prev)){
    const held=prev[missing];
    if(held!==data[missing]||held.some(id=>meta.ids.includes(id))||prev.sites.some(s=>!data.sites.includes(s)))
     return stop(new Error('تعارض مع بند تعذّرت قراءته. احتفظ بالنسخة الأصلية وأعد فتح الدفتر.'));
    meta.ids.push(...held);
   }
   const fail=()=>stop(new Error('ما تأكدنا من الحفظ. لا تغطّي الشغل قبل ما تراجع التوثيق.'));
   s.put(meta,'book');s.put(data.rev,'rev');
   const verify=s.get('book');
   verify.onsuccess=()=>{if(verify.result?.rev!==data.rev||verify.result.ids.length!==meta.ids.length)fail()};
   // D11 overwrites book metadata. Keep the ledger alongside it in this transaction.
   if(data.materials){
    const had=s.count('materials');
    had.onsuccess=()=>{
     if(had.result&&data.materials===prev.materials&&!upgraded.has(data.materials))return;
     // A modern serial adjustment has known history. Old writers cannot
     // create a matching index when they drop fields or change movements.
     const guard=backupHeader({materials:data.materials,entries:[]}).stockGuard;
     if(guard)s.put(guard,'stockGuard2');else s.delete('stockGuard2');
     s.put(data.materials,'materials');
     const kept=s.get('materials');
     kept.onsuccess=()=>{if(!equal(kept.result,data.materials))fail()};
    };
   }
   for(const b of data.entries){
    if(unchanged.has(b))continue;
    const key='entry:'+b.id;
    s.put(b,key);
    const check=s.get(key);
    check.onsuccess=()=>{
     const v=check.result;
     if(!v||v.updated!==b.updated||v.id!==b.id||v.state!==b.state||v.history.length!==b.history.length||
       v.before!==b.before||v.after!==b.after||v.proof?.photo!==b.proof?.photo||
       v.proof?.result!==b.proof?.result||v.history.at(-1)?.photo!==b.history.at(-1)?.photo)fail();
    };
   }
  }
 }).then(next=>{
  trackDraft(next);
  if(roundChange)remember(roundChange.rev+1,roundChange.data);
 })}
 const img=x=>x==null||x===''||typeof x==='string'&&x.length<6000000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(x);
 // Preserve five-digit dates written by old date controls, but never
 // infer a replacement year or treat them as overdue.
 const legacyDue=d=>typeof d==='string'&&/^[1-9]\d{4}-\d{2}-\d{2}$/.test(d)
  &&Number.isFinite(Date.parse('+0'+d+'T00:00:00Z'))
  &&new Date('+0'+d+'T00:00:00Z').toISOString().slice(2,13)===d;
 const dateOK=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)||legacyDue(d);
 function dateWarning(book,draft,round){
  const dates=[draft?.due,round?.due,...book.entries.map(b=>b.due)].filter(legacyDue);
  if(!dates.length)return '';
  return 'تنبيه · '+dates.length+' من مواعيد المتابعة بسنة من خمس خانات، منها '+dates[0]+'. احتفظنا بالقيمة الأصلية. راجع السنة قبل الاعتماد على الموعد.';
 }
 function validItems(items){
  try{return Array.isArray(items)&&items.every(i=>i&&typeof i==='object'&&Q.calc(i).ok&&
   (!i.tools||Array.isArray(i.tools)&&i.tools.every(t=>typeof t==='string'&&t.length<10000)))}
  catch{return false}
 }
 // Readers predating holds reject unknown formats before planning any writes.
 // Keep ordinary v1 files portable. A v2 file also carries a redundant index
 // of the fields whose loss would change a protected balance or takeoff.
 function backupHeader(book){
  const state=book.materials,events=state?.events||[],pending=(state?.pending||[]).map(x=>x.event);
  const guarded=e=>e.siteVariants||e.reviewSites||e.issueHold||e.type==='adjust';
  const copies=book.entries.filter(x=>x.quarantineCopy).map(x=>x.id);
  if(!book.partialSource&&!copies.length&&!events.some(guarded)&&!pending.some(guarded))return {format:'daftar-field-1'};
  const index=list=>list.map(e=>[e.id,e.site,e.key,e.type,e.at,e.qty,e.order??null,e.ref??null,e.use??null,
   e.countHold??false,e.resolves??null,e.siteVariants??null,...(e.issueHold?[true]:[]),...(e.reviewSites?[e.reviewSites]:[]),...(e.shelfProof?[e.shelfProof]:[]),...(e.countBasis?[{countBasis:e.countBasis}]:[]),...(e.reviewDecision?[e.reviewDecision]:[]),...(e.reviewOrigin?[{reviewOrigin:e.reviewOrigin}]:[]),...(e.reviewScope?[{reviewScope:e.reviewScope}]:[]),...(e.reviewHistory?[{reviewHistory:e.reviewHistory}]:[])]);
  return {format:'daftar-field-2',stockGuard:{events:index(events),pending:index(pending),copies,partial:!!book.partialSource}};
 }
 function check(raw){
  if(!Array.isArray(raw?.book?.entries)||!Array.isArray(raw.book.sites))return false;
  if(raw.format==='daftar-field-2'){
   const header=backupHeader(raw.book);
   if(header.format!==raw.format||!equal(header.stockGuard,raw.stockGuard))return false;
  }else if(raw.format!=='daftar-field-1'||Object.hasOwn(raw,'stockGuard')||raw.book.materials?.events?.some(e=>e?.shelfProof||e?.countBasis||e?.reviewOrigin||e?.reviewScope||e?.reviewHistory))return false;
  if(typeof Materials==='undefined'?raw.book.materials!=null:!Materials.valid(raw.book.materials))return false;
  const {entries,sites}=raw.book,txt=x=>typeof x==='string'&&x.length<10000;
  if(!sites.every(x=>txt(x)&&x.trim())||new Set(sites).size!==sites.length||new Set(entries.map(b=>b.id)).size!==entries.length)return false;
  const labels=VisualCore.LABELS;
  const validScan=s=>s&&typeof s==='object'&&(typeof Guard==='undefined'||Guard.valid(s))&&(typeof Lessons==='undefined'||Lessons.valid(s))&&[...labels,'unsure','conflict','retake'].includes(s.tag)
   &&['activeWater','danger','checked','incomplete','reduced'].every(k=>s[k]==null||typeof s[k]==='boolean')
   &&['first','second','manual'].every(k=>s[k]==null||s[k]===''||labels.includes(s[k]))
   &&(s.zoom==null||Array.isArray(s.zoom)&&(s.zoom.length===2||s.version==='D10'&&s.zoom.length===1)&&s.zoom.every(a=>a&&validArea(a)))
   &&(s.caution==null||['burn','glass','spall','ceiling'].includes(s.caution))
   &&(s.review==null||s.review==='unsure'||labels.includes(s.review))
   &&['confirmed','answer','version'].every(k=>s[k]==null||txt(s[k]));
  const validArea=f=>[f.x,f.y,f.w,f.h].every(Number.isFinite)&&f.x>=0&&f.y>=0&&f.w>0&&f.h>0&&f.x+f.w<=1.0000001&&f.y+f.h<=1.0000001;
  const extra=['task','coverState','alertText','inspectionResult','fieldWarning'];
  const annotations=b=>extra.every(k=>b[k]==null||txt(b[k]))&&(b.coverageUnknown==null||typeof b.coverageUnknown==='boolean');
  const hasScan=b=>b.scan==null||!!b.before&&validScan(b.scan)&&(b.scan.focus==null?b.scan.whole==null:validArea(b.scan.focus)&&!!b.scan.whole&&validScan(b.scan.whole)&&!b.scan.whole.focus&&!b.scan.whole.whole);
  if(raw.round!=null){
   const w=raw.round;
   const str=(o,k,max)=>typeof o[k]==='string'&&o[k].length<=max;
   if(typeof w!=='object'||Array.isArray(w)||!Object.keys(w).every(k=>['site','shared','memo','due','rows'].includes(k))
    ||!str(w,'site',100)||!str(w,'shared',120)||!str(w,'memo',9200)||!str(w,'due',11)||(w.due&&!dateOK(w.due))
    ||!Array.isArray(w.rows)||w.rows.length>70||!w.rows.every(r=>r&&typeof r==='object'&&!Array.isArray(r)
    &&Object.keys(r).every(k=>['title','place','raw','kind','flags','before','scan','photos','dateHint','take','local','manual','neg','confirm','replica','hold','danger'].includes(k))
    &&['title','place','raw','kind'].every(k=>str(r,k,9200))&&Array.isArray(r.flags)&&r.flags.length<=50&&r.flags.every(txt)
    &&['take','local','manual','neg','replica','hold','danger'].every(k=>r[k]==null||typeof r[k]==='boolean')
    &&(r.dateHint==null||r.dateHint==='tomorrow')&&(r.confirm==null||txt(r.confirm))
    &&img(r.before)&&hasScan(r)&&(r.photos==null||Array.isArray(r.photos)&&r.photos.length<=5&&r.photos.every(p=>!!p&&img(p)))))return false;
  }
  if(raw.draft!=null){
   const d=raw.draft,fields=['site','place','title','note','kind','next','due'];
   if(typeof d!=='object'||Array.isArray(d)||!Object.keys(d).length||!Object.keys(d).every(k=>[...fields,...extra,'before','scan','coverageUnknown'].includes(k))
      ||!fields.every(k=>d[k]==null||txt(d[k]))||!annotations(d)||!img(d.before)||!hasScan(d)
      ||(d.due&&!dateOK(d.due)))return false;
  }
  return entries.every(b=>annotations(b)&&['roundRaw','roundId','roundFlags'].every(k=>b[k]==null||txt(b[k]))
   &&['roundReview','roundHold','roundPhotoLive'].every(k=>b[k]==null||typeof b[k]==='boolean')&&(b.verdict==null||['','match','partial','wrong','unclear'].includes(b.verdict))&&typeof b.id==='string'&&/^[A-Za-z0-9-]{1,65}$/.test(b.id)&&sites.includes(b.site)&&txt(b.title)&&txt(b.place)&&txt(b.kind)&&(b.importedFrom==null||txt(b.importedFrom))&&(b.recoveredDraft==null||typeof b.recoveredDraft==='boolean')&&(b.quarantineCopy==null||b.quarantineCopy===true&&!!b.importedFrom)
   &&['retestDate','retestResult'].every(k=>b[k]==null||txt(b[k]))
   &&Number.isInteger(b.cycle)&&b.cycle>=1&&(!b.due||dateOK(b.due))
   &&(!b.proof||Number.isFinite(b.proof.at)&&b.proof.at>=b.start&&b.proof.at<=b.updated&&txt(b.proof.result))
   &&(b.state!=='accepted'||!b.hidden||((b.covered||b.coverState==='visible')&&(Flow.proofValid(b)||b.proof?.outcome==null&&Flow.proofPresent(b)))||Flow.methods.includes(b.alt)&&txt(b.reference)&&b.reference.trim())
   &&Object.hasOwn(Flow.states,b.state)&&typeof b.state==='string'&&Number.isFinite(b.created)&&Number.isFinite(b.updated)&&b.created<=b.updated
   &&Array.isArray(b.history)&&b.history.every(t=>Number.isFinite(t.at)&&txt(t.text)&&img(t.photo)&&(!t.scan||validScan(t.scan)))
   &&hasScan(b)
   &&img(b.before)&&img(b.after)&&img(b.proof?.photo)&&(!b.crew||Q.crew(b.crew).ok)
   &&validItems(b.items)
   &&['due','who','point','criterion','note','reason','review','alt','reference'].every(k=>b[k]==null||txt(b[k])));
 }
 // Normalize a copy on every entry path. Never manufacture a retest date
 // from the import time, or change the timestamps in the original history.
 function prepare(book){
  if(!Array.isArray(book?.entries))return book;
  const entries=book.entries.map(original=>{
   let b=original;
   if(!b||!Array.isArray(b.history))return b;
   if(Number.isFinite(b.updated)&&Number.isFinite(b.created)){
    const latest=b.history.reduce((t,h)=>Number.isFinite(h?.at)?Math.max(t,h.at):t,Math.max(b.created,b.updated));
    if(latest!==b.updated)b={...b,updated:latest};
   }
   if(b.state!=='accepted'||!b.hidden||!b.covered||Flow.proofValid(b))return b;
   // Older backups lack the source zone. If Qatar and this device disagree,
   // preserve the evidence and require confirmation instead of guessing a day.
   const ambiguous=b.retestZone===undefined&&
    Flow.validRetest(b.retestDate,b.submitted,b.closed)!==Flow.validRetest(b.retestDate,b.submitted,b.closed,'Asia/Qatar');
   if(!ambiguous&&Flow.methods.includes(b.alt)&&b.reference?.trim?.()&&b.retestResult?.trim?.()&&
       Flow.validRetest(b.retestDate,b.submitted,b.closed,b.retestZone))return b;
   const text=ambiguous?'استلام سابق يحتاج مراجعة · أكّد تاريخ التحقق الأصلي لاختلاف التوقيت':'استلام سابق يحتاج مراجعة · تحقق بديل ناقص أو تاريخه غير صالح';
   const event={at:b.updated,text,previousClose:b.closed,method:b.alt,reference:b.reference,
    retestDate:b.retestDate,retestResult:b.retestResult};
   return {...b,state:'submitted',closed:0,history:[...b.history,event]};
  });
  return {...book,entries};
 }
 function validate(raw){try{return !!check(raw)}catch{return false}}
 // Compare imported content as persisted JSON, regardless of key order.
 function equal(a,b){
  if(a===b)return true;
  if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
  const keys=o=>Object.keys(o).filter(k=>o[k]!==undefined);
  const ka=keys(a);
  return ka.length===keys(b).length&&ka.every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]));
 }
 function fromDraft(d){
  return {...d,site:d.site?.trim()||'مسودات مسترجعة',place:d.place||'',title:d.title||'مسوّدة مسترجعة',kind:d.kind||'tool'};
 }
 function shelves(events){
  const groups=new Map(),sites=new Map(),locked=new Set();
  for(const e of events){
   for(const v of Materials.lockedShelves(e))locked.add(JSON.stringify([v.site,v.key]));
   if(!sites.has(e.key))sites.set(e.key,new Set());
   sites.get(e.key).add(e.site);
   const key=JSON.stringify([e.site,e.key]);
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(e);
  }
  for(const id of locked)groups.delete(id); // warehouse identity must be resolved first
  return {groups,sites};
 }
 // Keep all issues in the book balance. A later delivery cannot release
 // an overdraft without a fresh count, even after another backup round trip.
 function protectIssues(book,recounts=[],joined=false){
  const events=book?.materials?.events;
  if(!events?.some(e=>e.type==='issue'))return book;
  const held=new Set();
  for(const group of shelves(events).groups.values()){
   const issues=group.filter(e=>e.type==='issue');
   if(!issues.length)continue;
   const {site,key}=issues[0],b=Materials.ledger(group,site).materials[key];
   if(b?.onHand<0){
    for(const e of issues)held.add(e.id);
    recounts.push({site,key});
   }
  }
  if(!held.size)return book;
  return {...book,materials:{...book.materials,events:events.map(e=>held.has(e.id)?{...e,issueHold:true,...(joined?{shelfProof:"parallel"}:{})}:e)}};
 }
 // A v1 round trip through an old reader can already have lost the holds.
 // Never infer warehouse identity from names. With a stranded issue and a
 // second location for that material, a safe balance cannot be reconstructed.
 function legacyStock(raw,local=false){
  if(raw?.format!=='daftar-field-1'||!raw.book?.materials)return raw;
  const {book}=raw,{events}=book.materials,{groups,sites}=shelves(events);
  const hold=new Set();
  for(const group of groups.values()){
   const [{site,key}]=group;
   if(!local&&sites.get(key).size>1&&group.some(e=>e.type==='issue')){
    const ledger=Materials.ledger(group,site);
    const b=ledger.materials[key];
    // A shared receipt and competing issues on one shelf are recoverable.
    // An orphan issue might belong to another warehouse after a rename.
    if(!ledger.ok||b?.onHand<0&&!b.received)return null;
   }
   const counts=group.filter(e=>e.type==='adjust');
   // Multiple differences, or a count alongside any movement,
   // could include a parallel receipt. Keep every original; require a new count.
   if(counts.length&&!counts.some(e=>e.countHold||e.resolves)&&
      (counts.length>1||counts.some(e=>e.qty<0)||group.some(e=>['receive','issue','return','return-supplier'].includes(e.type))))
    for(const e of counts)hold.add(e.id);
  }
  if(!hold.size)return raw;
  const materials={...book.materials,events:events.map(e=>hold.has(e.id)?{...e,countHold:true}:e)};
  return {...raw,book:{...book,materials}};
 }
 // A legacy merge can leave an issue at the old site even if a small
 // receipt there survived. A linked item supplies an exact second site.
 // A legacy deficit can also span several unlinked issues. A receipt
 // shared by two current restores is evidence, a negative total alone isn't.
 function reviewWarehouses(book,local,questions,choices){
  const events=book.materials?.events;
  if(!events?.some(e=>e.type==='issue'||e.type==='adjust'&&e.qty<0||e.type==='return-supplier'))return book;
  const owners=new Map(book.entries.map(b=>[b.id,b.site]));
  const prior=new Map((local.materials?.events||[]).map(e=>[e.id,e]));
  const {groups,sites}=shelves(events),reviews=new Map(),proof=new Map();
  for(const group of groups.values()){
   const {site,key}=group[0];
   const issues=group.filter(e=>e.type==='issue');
   // Exact links remain binding even if another deduction on the same
   // shelf also needs a human decision.
   for(const e of issues){
    const owner=e.ref&&owners.get(e.ref);
    if(owner&&owner!==site)reviews.set(e.id,[owner]);
   }
   if(sites.get(key).size>1){
    // A negative count difference or supplier return may have been
    // separated from its receipt. Reconstruct the old running balance
    // for diagnosis only, never to reapply suspended adjustments.
    const deductions=group.filter(e=>e.type==='adjust'&&e.qty<0||e.type==='return-supplier');
    // A verified reading can be replayed from the older copy without
    // losing its decision. Never carry a decision across changed events.
    const history=deductions.length&&group.map(e=>{
     const old=prior.get(e.id);
     if(!old?.countBasis||!e.countHold||e.countBasis)return e;
     const {countBasis,reviewDecision,reviewScope,reviewHistory,...record}=old;
     const receipt=prior.get(countBasis);
     return equal(e,record)&&receipt&&group.some(x=>x.id===countBasis&&equal(x,receipt))?old:e;
    });
    if(history&&Materials.deductionDeficit(history)){
      const candidates=[...sites.get(key)].filter(s=>s!==site);
      const anchor=deductions.slice().sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)[0];
      const old=prior.get(anchor.id);
      if(old?.reviewSites&&old.type===anchor.type&&old.site===site&&old.key===key&&old.at===anchor.at&&old.qty===anchor.qty){
       reviews.set(anchor.id,old.reviewSites);
      }else{
       const choice=choices[questions.length];
       questions.push({site,key,qty:Math.abs(anchor.qty),type:anchor.type,candidates});
       reviews.set(anchor.id,candidates.includes(choice)?[choice]:candidates);
      }
      continue;
    }
   }
   if(!issues.length)continue;
   const incoming=Q.sum(group.filter(e=>['receive','return','adjust'].includes(e.type)&&+e.qty>0).map(e=>+e.qty));
   const sameMove=(old,e)=>old&&old.site===site&&old.key===key&&old.qty===e.qty&&old.at===e.at&&old.type===e.type&&(old.ref||'')===(e.ref||'');
   const unlinked=issues.filter(e=>!e.ref||!owners.has(e.ref));
   const needsHistory=unlinked.length&&sites.get(key).size>1;
   const balance=needsHistory&&Materials.ledger(group,site).materials[key];

   const deficit=needsHistory&&((balance?.bookBalance??balance?.onHand)<0||
    issues.some(e=>e.issueHold&&e.shelfProof!=='parallel')||
    !issues.some(e=>e.issueHold)&&balance?.warnings.some(w=>w.code==='late-entry'));
   if(deficit&&incoming.ok&&issues.every(e=>e.qty<=incoming.value)){
    // One stable review for the whole shelf, never a guess from names.
    const sorted=unlinked.slice().sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
    const anchor=sorted.find(e=>sameMove(prior.get(e.id),e)&&prior.get(e.id).reviewSites)||sorted[0];
    const old=prior.get(anchor.id);
    const known=issues.every(e=>e.shelfProof==='parallel'||sameMove(prior.get(e.id),e)&&prior.get(e.id).shelfProof==='parallel');
    if(!known){
     if(sameMove(old,anchor)&&old.reviewSites){
      reviews.set(anchor.id,old.reviewSites);
      if(old.shelfProof==='review')proof.set(anchor.id,'review');
     }else{
      const candidates=[...sites.get(key)].filter(s=>s!==site),choice=choices[questions.length];
      questions.push({site,key,qty:balance?.issued,candidates,parallel:true});
      if(choice===site){
       for(const e of issues)proof.set(e.id,'parallel');
      }else{
       reviews.set(anchor.id,candidates.includes(choice)?[choice]:candidates);
       if(!candidates.includes(choice))proof.set(anchor.id,'review');
      }
     }
    }
   }
   for(const e of issues){
    const owner=e.ref&&owners.get(e.ref);
    if(owner||sites.get(key).size<2||(incoming.ok&&e.qty<=incoming.value))continue;
    const candidates=[...sites.get(key)].filter(s=>s!==site);
    const old=prior.get(e.id);
    if(old?.reviewSites&&sameMove(old,e)){
     reviews.set(e.id,old.reviewSites);continue;
    }
    const n=questions.length;
    questions.push({site,key,qty:e.qty,candidates});
    const chosen=choices[n];
    reviews.set(e.id,candidates.includes(chosen)?[chosen]:candidates);
   }
  }
  if(!reviews.size&&!proof.size)return book;
  return {...book,materials:{...book.materials,events:events.map(e=>{
   if(reviews.has(e.id)){
    const {shelfProof,...rest}=e;
    return {...rest,reviewSites:reviews.get(e.id),...(proof.has(e.id)?{shelfProof:'review'}:{})};
   }
   return proof.has(e.id)?{...e,issueHold:true,shelfProof:'parallel'}:e;
  })}};
 }
 function plan(raw,book,localDraft,choices=[]){
  raw={...raw,book:prepare(raw?.book)};
  if(!validate(raw))throw Error('الملف مو نسخة سليمة من دفتر المهندس.');
  // A decision made after exporting an unresolved copy supersedes that
  // exact earlier alert. New movements or changed sites require review.
  const events=raw.book.materials?.events;
  if(events?.some(e=>e.reviewSites)){
   const prior=new Map((book.materials?.events||[]).map(e=>[e.id,e]));
   const restored=events.map(e=>{
    const old=prior.get(e.id);
    if(!e.reviewSites||!old||old.reviewSites||e.siteVariants)return e;
    // Match only the original alert or the complete ledger as verified.
    // A carried origin alone does not authorize a new set of movements.
    const snapshot=Materials.reviewDecision(events,e.key);
    const decision=book.materials?.events.find(x=>x.site===e.site&&x.key===e.key&&!x.reviewSites&&x.reviewDecision&&
     (x.reviewDecision===snapshot||x.reviewScope===snapshot||x.reviewHistory?.includes(snapshot)));
    if(!decision)return e;
    const {reviewSites,reviewOrigin,reviewHistory:previousHistory,countBasis:previousBasis,issueHold:wasHeld,shelfProof:proof,...before}=e;
    const {reviewDecision,reviewScope,reviewHistory,countBasis,issueHold,shelfProof,...now}=old;
    if(!equal(before,now)||previousBasis&&previousBasis!==countBasis)return e;
    if(!events.some(x=>x.type==='receive'&&x.key===e.key&&x.site===e.site&&
       (!countBasis||x.id===countBasis)&&equal(x,prior.get(x.id))))return e;
    return old;
   });
   raw={...raw,book:{...raw.book,materials:{...raw.book.materials,events:restored}}};
  }
  raw=legacyStock(raw);
  if(!raw)throw Object.assign(Error('تعارض مخزن في نسخة قديمة'),{code:'legacy-stock'});
  const questions=[];
  raw={...raw,book:protectIssues(reviewWarehouses(raw.book,book,questions,choices))};
  const current=new Map(book.entries.map(b=>[b.id,b]));
  const copies=new Map();
  for(const b of book.entries)if(b.importedFrom){
   if(!copies.has(b.importedFrom))copies.set(b.importedFrom,[]);
   copies.get(b.importedFrom).push(b);
  }
  // DB.load deliberately leaves unreadable entries out of the visible list.
  // Their ids still belong to the original records, including all stock links.
  const reserved=new Set(book[missing]||[]);
  const conflicts=[],quarantined=[],additions=[];
  let same=0;
  for(const b of raw.book.entries){
   const existing=current.get(b.id);
   const held=reserved.has(b.id);
   if(!existing&&!held){additions.push(b);continue}
   if(equal(existing,b)||(copies.get(b.id)||[]).some(x=>equal(x,copy(b,x.id,held)))){
    same++;continue;
   }
   conflicts.push(b);
   if(held)quarantined.push(b);
  }
  const d=raw.draft||null;
  const recovered=d&&fromDraft(d);
  const archived=d&&book.entries.some(x=>typeof x.recoveredDraft==='boolean'&&Object.keys(recovered).every(k=>equal(x[k],recovered[k])));
  const draftMode=!d?'none':equal(d,localDraft)||archived?'same':localDraft?'conflict':'restore';
  const sites=[...new Set([...book.sites,...raw.book.sites])];
  // Orders and stock follow the book: restoring twice adds nothing, a clash keeps the local record.
  const stock=raw.book.materials?Materials.mergeState(book.materials,raw.book.materials):{state:book.materials,added:0,conflicts:[]};
  if(raw.book.materials){
   const combined={materials:stock.state},safe=protectIssues(combined,stock.recounts,true);
   if(safe!==combined){stock.state=safe.materials;stock.countChanged=true}
  }
  return {questions,additions,same,conflicts,quarantined,draftMode,sites,d,stock,partialSource:raw.book.partialSource===true};
 }
 function copy(b,id,held=false){return {...b,id,importedFrom:b.id,...(held?{quarantineCopy:true}:{}),title:b.title.length<9900?'نسخة مسترجعة · '+b.title:b.title}}
 function merge(book,p,keepBoth,keepDraft,id,at=Date.now(),keepIsolated=keepBoth){
  const additions=p.additions.slice(),reserved=new Set(book[missing]||[]);
  // Never reuse a historical reference for a newly generated copy. Leave
  // receipts, issues and approved quantities bound to their original ids.
  const used=new Set(reserved);
  for(const b of [...book.entries,...additions,...p.conflicts]){
   used.add(b.id);if(b.importedFrom)used.add(b.importedFrom);
  }
  const stock=p.stock.state;
  for(const e of stock?.events||[])used.add(e.ref);
  for(const x of stock?.pending||[])used.add(x.event.ref);
  for(const doc of stock?.docs||[])for(const version of [doc,...doc.history]){
   for(const line of version.lines)for(const row of line.rows)used.add(row.id);
   for(const row of version.excluded)used.add(row.id);
  }
  function freshId(){
   const key=id();
   if(used.has(key))throw Error('رقم النسخة مرتبط بسجل سابق. أعد المحاولة.');
   used.add(key);return key;
  }
  for(const b of p.conflicts){
   const held=reserved.has(b.id);
   if(held?keepIsolated:keepBoth)additions.push(copy(b,freshId(),held));
  }
  if(keepDraft&&p.draftMode==='conflict')additions.push(Flow.fresh({...fromDraft(p.d),recoveredDraft:true,id:freshId()},at));
  const sites=[...new Set([...p.sites,...additions.map(b=>b.site)])];
  const next={...book,...(p.partialSource?{partialSource:true}:{}),sites,entries:[...additions,...book.entries],rev:book.rev+1,...(p.stock.state?{materials:p.stock.state}:{})};
  const recover=p.draftMode==='restore'?p.d:null;
  if(!validate({...backupHeader(next),book:next,draft:recover}))throw Error('ما اكتمل التحقق من الدمج. دفترك ما تغيّر.');
  return {next,recover,count:additions.length,changed:!!recover||!!additions.length||!!p.stock.added||!!p.stock.siteChanged||!!p.stock.countChanged||!equal(book.materials?.pending,p.stock.state?.pending)||sites.length!==book.sites.length};
 }
 return {protectIssues,backupHeader,dateWarning,unreadable,stage,settled,recover,interrupted,fallback,copies,get away(){return away},keepsMaterials:true,open,read,draft,load,prepare,put,walk,validate,plan,merge,equal};
})();
