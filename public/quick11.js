'use strict';
const Quick11=(()=>{
 let saved=null,sandbox=null,rev=0,sync=Promise.resolve(),problem=null;
 const data=()=>activeDemo?sandbox:saved;
 const hasDraft=()=>!!data();
 const siteOwner=value=>book().sites.includes(value)?value:value.trim();
 const sameDraft=s=>!!data()&&siteOwner(data().site)===s;
 const setData=d=>{if(activeDemo)sandbox=d;else saved=d};
 async function load(){
  const stored=await DB.read('round11');saved=stored?.data||null;rev=stored?.rev||0;
 }
 const snapshot=()=>({rev,data:saved?structuredClone(saved):null});
 function adopt(change){saved=structuredClone(change.data);rev=change.rev+1;problem=null}
 const blank=s=>({site:s,shared:'',memo:'',due:'',rows:[]});
 const realPlace=(r,d)=>r.place.trim()||(!r.local?d.shared.trim():'');
 const clean=x=>norm(x).replace(/[\u064b-\u065f\u0640]/g,'').replace(/ة/g,'ه').replace(/[.,،:!؛\-_\s]+/g,' ').trim();
 // Keep the full note in the journal. For mixed observations evaluate each
 // independent assertion. "ولا" continues a denial rather than starting a finding.
 const denial=/(?:^|\s)(?:ما ?في(?:ها?)?|ما شفت|لا يوجد|لا توجد|مافيش)(?=\s|$)/;
 function clauses(text){
  if(!denial.test(text))return [text];
  return text.split(/\s+(?:(?:ولكن|لكن|بس)\s+|و\s*(?=(?:فيه?|عليه|فيها|ما ?في(?:ها?)?|لا يوجد|لا توجد|ما شفت|مافيش)\s))/u)
   .filter(part=>!denial.test(part));
 }
 function signals(r){
  const text=clean(r.raw+' '+r.title);
  const positive=[...new Set([clean(r.raw),clean(r.title)])].flatMap(clauses).join(' ');
  const hold=r.flags?.some(t=>/شغل بينغط|عمل مخفي/.test(t))||/تغطي|تغطيه|قبل (?:الصب(?!غ)|الدفن|الردم|التبليط|الاغلاق|القفل)|بيتغط|مخفي|تحت البلاط|قبل ما (?:نصب|نغطي|نسكر)/.test(text);
  // Only remove the negated phrase from classification. Keep the full original
  // note for review and re-evaluate independent hazards on either side.
  const negatedWire=/بدون (?:اي )?(?:اسلاك|سلك) (?:كهرب(?:اء)? )?(?:مكشوف|عاري)ه?/gu;
  const remaining=positive.replace(negatedWire,' ');
  const danger=flag=>flag.includes('خطر محتمل');
  const flagged=!denial.test(text)&&remaining===positive?r.flags?.some(danger):
   Round11.parse(remaining).some(part=>part.flags.some(danger));
  const risk=Guard.flaggedText(r.raw)||Guard.flaggedText(r.title)||flagged||/(?:صعق|شرار|حريق|خطر سقوط|سلك مكشوف|تسرب غاز|ريحه غاز|سقف (?:طا[يئ]ح|منهار)|(?:ماي|ماء|تسريب|بلل).{0,18}(?:مقبس|الكهرب|فيش|لوحه توزيع))/.test(remaining);
  return {hold,risk};
 }
 function duplicate(d,r,index,entries){
  const p=clean(realPlace(r,d)),t=clean(r.title);
  const match=b=>!b.trashed&&b.state!=='accepted'&&clean(b.place)===p&&
    ((!!r.before&&b.before===r.before)||(t&&clean(b.title)===t&&(!r.before||!!r.raw)));
  const old=entries.find(b=>b.site===d.site&&match(b));
  if(old)return 'بند مفتوح بنفس الوصف · '+(old.place||'بدون مكان')+' · '+day(old.created);
  const i=d.rows.findIndex((x,j)=>j<index&&x.take&&match({...x,place:realPlace(x,d)}));
  return i<0?'':'يشبه البند '+(i+1)+' في هالجولة';
 }
 function makeRow(x){
  const flags=[...(x.flags||[])],raw=x.raw||'';
  // "بدون فحص" qualifies an actual job. It does not negate the cover alert.
  const text=clean(raw),alert=signals({raw,title:x.title||'',flags});
  if(!alert.risk&&flags.some(t=>t.startsWith('خطر محتمل'))){
   flags.splice(flags.findIndex(t=>t.startsWith('خطر محتمل')),1,'نفي: تأكد قبل اعتماده');
  }
  const missingInsulation=/(?:اسلاك|سلك|كيبل|كابل|سطح) (?:كهرب(?:اء)? )?بدون عزل/.test(text);
  const hasFinding=denial.test(text)&&(alert.risk||clauses(text).some(part=>/(?:^| )(?:فيه?|فيها|عليه) (?!بدون |لا |ما )\S/.test(part)));
  const neg=!hasFinding&&(flags.some(t=>/^(?:نفي|حالة سليمة|إنجاز|سطر مكان)/.test(t))||
   /(^| )(?:ما في(?:ه)?|مافيه?|ما شفت|لا يوجد|لا توجد|مب|مو|ما عاد|مافيش) /.test(text)||
   (!alert.risk&&!alert.hold&&!missingInsulation&&/(^| )بدون /.test(text)));
  return {raw,title:(x.title||raw).slice(0,160),place:x.place||'',kind:Object.hasOwn(known,x.kind)?x.kind:'tool',
   flags,...(x.dateHint?{dateHint:x.dateHint}:{}),take:!neg,local:!!x.place,manual:false,before:'',scan:null,neg};
 }
 function detachPrimary(r){
  if(r.scan&&Guard.assessment({scan:r.scan}).level)r.danger=true;
  r.before=r.photos?.shift()||'';
  r.scan=null;r.confirm='';
  if(!r.manual&&!r.raw){r.title=r.before?'معاينة بالصور':'';r.kind='tool'}
 }
 function makeEntry(d,r,id,roundId,at){
  const {risk,hold}=signals(r),title=r.title.trim();
  const hidden=r.hold??hold,effective=r.flags.filter(t=>!(t==='حدّد المكان'&&realPlace(r,d)));
  const flags=effective.join(' · ');
  const review=r.neg||effective.some(t=>!t.startsWith('قياس مذكور'))||!title||r.kind==='tool'||(!!r.before&&!r.scan);
  const result=Flow.fresh({id,roundId,site:d.site,place:realPlace(r,d),kind:r.kind,title:title||'معاينة بالصور',
   roundPhotoLive:!!r.before,before:r.before,scan:r.scan||null,due:d.due,note:r.raw,roundRaw:r.raw,roundFlags:flags,roundReview:review,
   roundHold:hidden,fieldWarning:r.danger||risk?'خطر مباشر محتمل':'',
   next:r.dateHint==='tomorrow'&&hidden?'التغطية باجر حسب ملاحظة الجولة · راجع الموعد الفعلي وحدّد فحصًا قبله':review?'راجع نص الجولة قبل التكليف':hidden?'حدّد نقطة فحص قبل التغطية':''},at);
  for(const photo of r.photos||[])result.history.push({at,text:'صورة إضافية من الجولة',photo});
  return result;
 }
 const owner=()=>data()?.site?.trim()||'موقع غير محدّد';
 const label=()=>hasDraft()?owner()+' · كمّل الجولة':'جولة سريعة';
 const foreign=()=>!!site&&hasDraft()&&!sameDraft(site);
 function panel(list,report=false){
  const link=(a,t,icon,sub)=>`<button type="button" data-a="${a}">${I(icon,22)}<span>${t}<small>${sub}</small></span></button>`;
  const latest=list.filter(b=>b.roundId&&!b.importedFrom).sort((a,b)=>b.created-a.created)[0];
  return (!activeDemo&&problem?'<div class="alert" role="alert">ما انحفظت آخر تغييرات مسوّدة الجولة على الجهاز. لا تحدّث الصفحة. ارجع للجولة واحفظ البنود أو انسخ نصّك. '+E(problem.message)+'</div>':'')+`<div class="q11tools">${link('walk11','المسار','pin','فحوص كل غرفة')}${link('dispatch11','التكليف','user','حسب المسؤول')}${link('supply11','المواد','box','طلب المشتريات')}${link('daily11','اليومية','report','تقرير كل يوم')}</div>
  <div class="q11links">${report?btn('quick11',label(),'home','pale small'):btn('new','ملاحظة جديدة','plus','pale small')}
  ${latest?btn('round11','آخر جولة · '+list.filter(x=>x.roundId===latest.roundId&&x.site===latest.site).length,'hist','quiet small',latest.roundId,'data-site="'+E(latest.site)+'"'):hasDraft()?`<small>مسوّدة · ${E(data().site||'بدون موقع')}</small>`:`<small>${report?'الأدوات تشمل كل حالات الموقع':'سجّل عدّة بنود من «جولة سريعة»'}</small>`}</div>`;
 }
 function context(b){
  return `<div class="q11src">${btn('round11','بنود نفس الجولة','home','pale small',b.roundId,'data-site="'+E(b.site)+'"')}
   ${b.roundReview?`<p class="alert">راجع الملاحظة قبل التكليف. ${E(b.roundFlags)}</p>`:''}
   ${b.roundHold&&b.state==='open'?'<p class="advise">تذكّر فحص العمل قبل التغطية.</p>':''}
   ${b.roundRaw&&b.note!==b.roundRaw?`<details><summary>النص الأصلي</summary>${E(b.roundRaw)}</details>`:''}</div>`;
 }
 function summary(id,owner,justSaved=false){
  // A round can span sites after an edit. Never infer its owner from row order.
  const group=all().filter(b=>owner&&id&&b.site===owner&&b.roundId===id&&!b.importedFrom);
  const first=group[0];
  if(!first)return toast('ما فيه بنود أصلية لهالجولة في الموقع المحدّد.');
  const n=group.filter(b=>b.state!=='accepted'&&Guard.assessment(b).level).length;
  const make=(a,t,icon)=>btn(a,t,icon,'pale small');
  modal(justSaved?'انحفظت الجولة':'بنود الجولة',`<section class="q11stat"><b>${E(first.site)} · البنود ${group.length}</b><small>${when(first.created)}</small>
   <p>الأماكن ${new Set(group.map(b=>norm(b.place)).filter(Boolean)).size} · مراجعة النص ${group.filter(b=>b.roundReview).length} · التنبيهات ${n}</p></section>
   ${hasDraft()&&justSaved?'<div class="advise">خلّينا البنود اللي ما اخترتها بمسوّدة مستقلة عشان ما تضيع.</div>':''}
   ${btn('send','تجهيز تكليف الجولة','user','primary full')}
   <div class="split">${make('walk','مسار الموقع','pin')}${make('daily','يومية الموقع','report')}</div>
   <div class="list">${group.map(b=>entryRow(b)).join('')}</div>
   ${btn('print','طباعة الجولة أو PDF','report','outline full')}`,'',null,(a,v)=>{
    if(a==='print'){closeSheet();return printBook(group,first.site)}
    closeSheet();
    if(a==='view')return group.some(b=>b.id===v)?openEntry(v):undefined;
    const ls=all().filter(x=>x.site===first.site);
    if(a==='send')return Dispatch11.open(group,first.site,group.map(x=>x.id));
    if(a==='daily')return Daylog11.open(ls,first.site);
    if(a==='walk')return Walk11.open(ls,first.site);
   });
 }
 async function analyse(row){
  try{
   const r=await Vision.inspect(row.before),ver=r.version||(r.reduced?'D7':'D10');
   const scan={...(r.scores?Expert.verdict(r.scores,r.detail||null,null):{tag:'retake'}),at:Date.now(),
    version:ver,reduced:!!r.reduced||ver!=='D10',incomplete:!!r.incomplete,checked:false,
    zoom:r.detail?.regions||null,answer:'',manual:'',confirmed:'',activeWater:false};
   if(r.feat&&scan.tag!=='retake'){const vec=Lessons.encode(r.feat);if(vec)scan.vec=vec}
   const guess=Scan.suggested(scan);
   row.scan=scan;
   if(!row.raw&&!row.manual){row.title=guess.title;row.kind=guess.kind}
  }catch{row.scan=null}
 }
 async function decode(f){
  const im=new Image(),url=URL.createObjectURL(f);
  try{im.src=url;await im.decode();return Lens.encode(im)}finally{URL.revokeObjectURL(url)}
 }
 function open(capture=false){
  if(!activeDemo&&!storageOK)return toast('الحفظ غير متاح على هالمتصفح.');
  const pinned=foreign()&&!!data().site.trim();
  const d=data()||blank(site||(book().sites.length===1?book().sites[0]:''));
  const origin=book(),demo=activeDemo;
  let pendingRound,timer,writing=false,lock=false,dirty=false,ending=false;
  const exists=()=>!!(d.memo.trim()||d.rows.length||d.shared.trim()||d.due);
  const saveStatus=t=>{
   if($('#q11save'))$('#q11save').textContent=t;
   if($('#qrescue'))$('#qrescue').hidden=!problem;
  };
  function stage(){
   clearTimeout(timer);if(!dirty||ending)return sync;
   dirty=false;
   const value=exists()?d:null;
   setData(value);
   if(demo)return Promise.resolve();
   const copy=value?{...value,rows:d.rows.map(r=>({...r,...(r.photos?{photos:r.photos.slice()}:{})}))}:null;
   const item=pendingRound=DB.stage('round',copy,rev);
   saveStatus('جاري حفظ المسوّدة…');
   sync=sync.then(async()=>{
    try{
     await DB.walk({rev,data:copy});rev++;problem=null;
     DB.settled('round',item);
     if(pendingRound===item)pendingRound=null;
     else if(pendingRound)pendingRound.rev=rev;
     if(!dirty&&!pendingRound&&!ending&&data()===value)saveStatus('المسوّدة على هالجهاز');
    }
    catch(e){if(!/[ء-ي]/.test(e.message)&&e.name!=='QuotaExceededError')e=new Error('تعذّر الوصول للتخزين. صدّر نسخة قبل إعادة الفتح.');problem=e;dirty=true;saveStatus(e.name==='QuotaExceededError'?'امتلأ التخزين · صدّر نسخة قبل الخروج':'المسوّدة ما انحفظت · '+e.message);if(!sheet.open&&!activeDemo){render();toast('انتبه، ما انحفظت المسوّدة. لا تحدّث الصفحة.')}}
   });
   return sync;
  }
  function touched(){if(exists())setData(d);dirty=true;
   if(!demo){pendingRound=DB.stage('round',exists()?d:null,rev);saveStatus('التعديل ما انحفظ بعد')}clearTimeout(timer);timer=setTimeout(stage,280)}
  const resume=()=>{if(pendingRound&&!ending)sync.then(()=>{if(pendingRound&&!ending){dirty=true;stage()}})};
  window.addEventListener('pageshow',resume);
  const flush=()=>{if(!DB.away&&document.hidden)stage()};
  document.addEventListener('visibilitychange',flush);
  const cleanup=()=>{window.removeEventListener('pageshow',resume);if(ending&&pendingRound)DB.settled('round',pendingRound);document.removeEventListener('visibilitychange',flush);clearTimeout(timer);if(!ending)stage()};
  modalCleanup=cleanup;
  const memoBox=()=>`<label>ملاحظات الجولة<textarea name="qmemo" rows="4" maxlength="9200" placeholder="المجلس: تقشّر صبغ&#10;حمام الضيوف: تسريب تحت المغسلة&#10;المدخل: بلاطة مكسورة">${E(d.memo)}</textarea></label>
   <small>اكتب أو الصق ملاحظاتك، أو استخدم إملاء الكيبورد. كل ملاحظة بسطر. راجع التقسيم قبل الحفظ.</small>`;
  const siteBox=()=>`${input('qsite','الموقع',d.site,'اسم المشروع أو المبنى','maxlength="100" autocomplete="off" list="qsites"')}<datalist id="qsites">${book().sites.map(s=>option(s,s)).join('')}</datalist>
   <div class="split">${input('qshared','مكان مشترك',d.shared,'إذا ما ذُكر بالسطر','maxlength="120" list="qplaces"')}${input('qdue','موعد متابعة اختياري',d.due,'','type="date"')}</div>
   <datalist id="qplaces">${places()}</datalist>`;
  const places=()=>[...new Set(all().filter(b=>d.site===b.site&&b.place).map(b=>b.place))].map(s=>option(s,s)).join('');
  const photoTools=()=>`<div class="split">${btn('qc','تصوير بند','camera','outline')}${btn('qa','صور من الألبوم','image','outline')}</div>
  <input type="file" id="qfiles" hidden multiple accept="image/*">
  <small>كل صورة تصير بند مستقل. لربطها بنص، اضغط الكاميرا على البند بعد التقسيم. الفحص أولي على جهازك.</small>`;
  function tags(r,i){
   const hint=duplicate(d,r,i,all()),{hold,risk}=signals(r),danger=r.danger||risk;
   const level=Guard.assessment({title:r.title,note:r.raw,fieldWarning:danger?'خطر مباشر محتمل':'',scan:r.scan});
   const caution=level.level?`<div class="riskPanel stop"><b>${E(level.label)}</b><p>${E(level.action)}</p></div>`:'';
   const shown=r.flags.filter(t=>!(t==='حدّد المكان'&&realPlace(r,d)));const warning=shown.length?`<p class="q11review">${E(shown.map(t=>t.replace(/: /g,' · ')).join(' · '))} · راجعه قبل التكليف</p>`:'';
   return `${caution}${hint?`<div class="q11dup">${E(hint)}${check('qconfirm'+i,'تأكدت إنه بند مستقل',r.confirm===hint)}</div>`:''}${warning}
    ${r.neg?'<small>فيه نفي بالنص. تأكّد إنك تبي تسجّله.</small>':''}
    ${hold&&r.hold==null?'<small>يبدو فيه شغل بيتغطّى. راجع نقطة الفحص.</small>':''}`;
  }
  function indexLine(){
   const node=$('#q11index');if(!node)return;
   const checks=[],risk=[],dupes=[],without=[];
   const list=all();
   d.rows.forEach((r,i)=>{
    if(r.danger||signals(r).risk||Guard.assessment({scan:r.scan}).level)risk.push(i);
    if(r.flags.length||r.kind==='tool'||r.neg)checks.push(i);
    if(duplicate(d,r,i,list))dupes.push(i);
    if(!realPlace(r,d))without.push(i);
   });
   node.innerHTML=[[risk,'تنبيه','q11risk'],[checks,'راجع النص',''],[dupes,'تشابه',''],[without,'بلا مكان','']].filter(([ids])=>ids.length)
    .map(([ids,title,style])=>'<button type="button" data-a="qgoto" data-v="'+ids.join(',')+'" class="chip '+style+'">'+title+' · '+ids.length+'</button>').join('');
   node.hidden=!node.innerHTML;
  }
  function card(r,i){
   const hasPic=!!r.before,scan=r.scan;
   return `<article class="q11card" id="q11card${i}"><div class="q11check">${check('qtake'+i,'بند '+(i+1),r.take)}
    ${!hasPic?ico('qshot','تصوير للبند '+(i+1),'camera',i)+ico('qpick','ألبوم للبند '+(i+1),'image',i):ico('qclear',r.photos?.length?'فصل الأولى وترقية التالية':'فصل الصورة','x',i)}</div>
    ${hasPic?`<div class="q11photo"><button data-a="qzoom" type="button" data-v="${i}"><img alt="معاينة ${i+1}" src="${E(r.before)}"></button><div>${scan?`<b>${E(Scan.explain(scan.tag))}</b><small>${E(Guard.status(scan))}${scan.reduced||scan.incomplete?' · فحص جزئي':''}</small>`:`<small>الصورة مرفقة. الفحص اختياري على الجهاز.</small>${btn('qretry','افحص الصورة','','pale small',i)}`}</div></div>`:''}
    ${(r.photos||[]).map((pic,j)=>`<button type="button" data-a="qdetail" data-v="${i}:${j}" aria-label="عرض صورة إضافية"><img class="thumb" src="${E(pic)}" alt="صورة إضافية"></button>`).join('')}
    ${hasPic?btn('qextra','أضف صورة لنفس البند','image','pale small',i):''}
    ${r.dateHint==='tomorrow'?'<p class="advise">التغطية باجر حسب النص. ثبّت الموعد الفعلي قبل التكليف.</p>':''}
    ${r.raw?`<small class="q11raw">${E(r.raw)}</small>`:''}
    ${input('qtitle'+i,'الملاحظة',r.title,'وش لاحظت؟','maxlength="160"')}
    <div class="split">${input('qplace'+i,'المكان',r.place,r.local?'حدّد المكان':d.shared||'المكان المشترك','list="qplaces" maxlength="120"')}${select('qkind'+i,'الشغل',known,r.kind)}</div>
    <div id="q11flags${i}">${tags(r,i)}</div>
    ${r.replica?'<small>وصف مكرّر بدون صورة. حدّد المكان وعلّم على البند عشان ينحفظ.</small>':''}
    ${btn('qclone','نفس الملاحظة بمكان ثاني','copy','quiet small',i)}
    <details ${(r.hold??signals(r).hold)||r.danger?'open':''}><summary>التغطية والتنبيهات</summary>
    ${check('qhold'+i,'فيه عمل يحتاج فحص قبل التغطية',r.hold??signals(r).hold)}
    ${check('qdanger'+i,'لاحظت علامة خطر بالموقع',r.danger)}</details>
   </article>`;
  }
  function counter(){
   const n=d.rows.filter(r=>r.take).length;
   indexLine();const title=$('#form .foot button');
   if(title)title.textContent=d.rows.length&&d.memo.trim()?'قسّم النص الإضافي للمراجعة':d.rows.length?'حفظ المحدّد · '+n+' من '+d.rows.length:'قسّم الملاحظات للمراجعة';
  }
  function indicators(){
   d.rows.forEach((r,i)=>{
    const e=$('#q11flags'+i);if(!e)return;
    const h=tags(r,i);if(e.dataset.tags!==h){e.innerHTML=h;e.dataset.tags=h}
    field('qplace'+i).placeholder=r.local?'حدّد المكان':d.shared||'المكان المشترك';
    if(r.hold==null)field('qhold'+i).checked=signals(r).hold;
   });
   $('#qplaces').innerHTML=places();counter();
  }
  function draw(){
   const reviewing=d.rows.length>0;
   const header=`<div class="q11head"><b>${reviewing?'٢ · راجع كل بند':'١ · سجّل الجولة'}</b><small id="q11save">${demo?'تجربة منفصلة':problem?'راجع حفظ المسوّدة':pendingRound?'التعديل ما انحفظ بعد':data()?'مسوّدة محلية':'حفظ تلقائي على الجهاز'}</small></div>`;
   modal('جولة سريعة',header+
    (demo?'':`<div id="qrescue" role="alert" class="alert" ${problem?'':'hidden'}>آخر تعديل في الذاكرة فقط. لا تغلق الصفحة. احفظ نسخة في الملفات قبل الخروج ثم وفّر مساحة.${btn('qbackup','احفظ نسخة بالصور','download','primary full')}</div>`)+
    (foreign()?`<p class="alert">هذي مسوّدة ${E(owner())}، والعرض في ${E(site)}. لإضافة بند هناك أغلق الجولة واختر «سجّل بند».</p>`:'')+
    '<div class="fieldStatus" role="status">'+fieldStatus()+'</div>'+siteBox()+`<p class="q11safe">إذا فيه خطر مباشر، ابتعد واتصل بطوارئ قطر 999. لا تنتظر التصوير.</p>`+
    (reviewing?`<small>الدّفتر يقترح التقسيم والتصنيف. أي بند تشيل علامته يظل في المسوّدة.</small>
     <div class="q11index" id="q11index" hidden></div><section class="q11cards">${d.rows.map(card).join('')}</section>
     <details ${d.memo?'open':''}><summary>أضف نص أو صور للجولة</summary><div class="q11add">${memoBox()}${btn('qmore','قسّم وأضف','plus','pale full')}${photoTools()}</div></details>`:
     memoBox()+(demo?btn('qexample','جرّب نص جولة من ٤ ملاحظات','lab','pale full'):'')+photoTools())+
    `<p role="status" id="qmsg" hidden></p><details><summary>خيارات المسوّدة</summary><p>تصدير النسخة يشمل النص والصور، حتى لو ما قدر الدفتر يحفظ آخر تعديل.</p>${!demo?btn('qbackup','صدّر نسخة خاصة','download','pale full'):''}${btn('qdiscard','حذف مسوّدة الجولة','trash','quiet danger')}</details>`,
    'مراجعة',submit,handle,onInput);
   if(pinned)field('qsite').readOnly=true;
   $('#qfiles').onchange=e=>{
    const files=[...e.target.files];e.target.value='';
    if(files.length)run(()=>many(files));
   };
   counter();
  }
  function onInput(el){
   const k=el.name;if(!k||lock||pinned&&k==='qsite')return;
   if(['qsite','qshared','qdue','qmemo'].includes(k)){d[k.slice(1)]=el.value}
   else{
    const m=/^q([a-z]+)(\d+)$/.exec(k);if(!m)return;
    const i=+m[2],r=d.rows[i],key=m[1];if(!r)return;
    if(key==='confirm')r.confirm=el.checked?duplicate(d,r,i,all()):'';
    else r[key]=el.type==='checkbox'?el.checked:el.value;
    if(key==='place'){r.local=!!r.place.trim();r.confirm=''}
    if(key==='title'||key==='kind'){r.manual=true;r.confirm=''}
    if(['place','title','kind','take'].includes(key))for(let n=i;n<d.rows.length;n++){
     d.rows[n].confirm='';$('#q11flags'+n).dataset.tags='';
    }
   }
   touched();
   if(k==='qsite'||k==='qshared'){
    d.rows.forEach((x,j)=>{x.confirm='';const n=$('#q11flags'+j);if(n)n.dataset.tags=''});
   }
   if(k.startsWith('qconfirm'))$('#q11flags'+k.slice(8)).dataset.tags='';
   if(k==='qmemo'&&d.rows.length)counter();else if(k!=='qmemo'&&!k.startsWith('qconfirm'))indicators();
  }
  function append(){
   if(d.memo.length>9200)return warn('جزّئ النص على أكثر من جولة.');
   if(!d.memo.trim())return warn('اكتب ملاحظاتك أو اختر صور من الألبوم.');
   const capture=typeof FieldCapture==='undefined'?{site:'',items:Round11.parse(d.memo)}:FieldCapture.parse(d.memo,Round11.parse,book().sites);
   if(capture.ambiguous)return warn('اسم الموقع يحتمل أكثر من مبنى. اكتب الاسم المطابق تمامًا في النص. ما قسّمنا الجولة ولا غيّرنا الصور.');
   if(capture.mixed)return warn('في النص أكثر من موقع. افصل الملاحظات إلى جولة لكل موقع. النص والصور باقية في المسوّدة.');
   const names=capture.site?book().sites.filter(s=>FieldCapture.sameSite(s,capture.site)):[];
   if(names.length>1&&!names.includes(capture.site))return warn('فيه مواقع متشابهة. اكتب اسم الموقع المطابق في النص أو احذفه وحدّد الموقع في الخانة.');
   const selected=siteOwner(d.site);
   if(capture.site&&selected&&(!FieldCapture.sameSite(selected,capture.site)||
      names.length>1&&capture.site!==selected)){
    field('qsite').focus();return warn('النص يقول «'+capture.site+'». راجع خانة الموقع أو عدّل النص؛ ما حفظنا أي بند.');
   }
   if(capture.site&&!d.site.trim())d.site=names.includes(capture.site)?capture.site:names[0]||capture.site;
   const parsed=capture.items;
   if(!parsed.length)return warn('ما وضح النص. اكتب كل ملاحظة بسطر.');
   if(parsed.length+d.rows.length>70)return warn('خلّ الجولة إلى ٧٠ بند. جزّئ النص على جولتين، ما حذفنا شي.');
   const start=d.rows.length;
   for(const item of parsed){
    const row=makeRow(item);
    if(duplicate(d,row,d.rows.length,all()))row.take=false;
    d.rows.push(row);
   }
   d.memo='';touched();stage();draw();
   if(start)$('#q11card'+start).scrollIntoView({block:'center'});
  }
  function progress(msg){
   lock=true;const node=$('#qmsg');
   node.hidden=false;node.textContent=msg;
   sheet.querySelectorAll('input,textarea,select,button').forEach(el=>el.disabled=true);
   node.scrollIntoView({block:'center'});
  }
  function finish(i){
   lock=false;draw();if(i>=0)$('#q11card'+i)?.scrollIntoView({block:'center'});
  }
  async function many(files){
   if(files.length>16||files.length+d.rows.length>70)return warn('أضف إلى ١٦ صورة بالمرّة، و٧٠ بند بالجولة. ما أضفنا أي صورة من هالدفعة.');
   const start=d.rows.length;let bad=0;
   try{
    for(let i=0;i<files.length;i++){
     progress('أحفظ الصورة '+(i+1)+' من '+files.length+' محليًا. تقدر تبدأ الفحص بعد الحفظ.');
     let pic;try{pic=await decode(files[i])}catch{bad++;continue}
     await attach(pic);
    }
   }finally{finish(start)}
   if(bad)warn('تعذرت قراءة '+bad+' صورة. راجع الصور المضافة.');
  }
  async function attach(pic,i=d.rows.length){
   const row=d.rows[i]||makeRow({title:'معاينة بالصور'});row.confirm='';
   row.before=pic;d.rows[i]=row;touched();await stage();
   if(duplicate(d,row,i,all()))row.take=false;
   touched();await stage();
  }
  async function handle(a,v){
   const i=Number(v),r=d.rows[i];
   if(a==='qgoto'){
    const targets=v.split(',').map(Number),id=targets[0];
    if(!d.rows[id])return;
    const card=$('#q11card'+id);card.scrollIntoView({block:'start'});
    card.classList.add('q11marked');setTimeout(()=>card.classList.remove('q11marked'),1600);return;
   }
   if(a==='qexample'){
    if(d.memo.trim())return warn('قسّم النص الحالي أول عشان ما تفقده.');
    d.memo='المجلس: تقشر صبغ الجدار\nحمام الضيوف: تسريب تحت المغسلة\nالصالة: بلاطة مكسورة\nالمطبخ: ريحة احتراق عند المقبس';
    field('qmemo').value=d.memo;touched();return;
   }
   if(a==='qmore')return append();
   if(a==='qa')return $('#qfiles').click();
   if(a==='qzoom')return Lens.compare(r.before);
   if(a==='qbackup'){await stage();return backup()}
   if(a==='qdetail'){const [row,j]=v.split(':').map(Number);const pic=d.rows[row]?.photos?.[j];if(pic)return Lens.compare(pic);return}
   if(a==='qextra'){
    if((r.photos?.length||0)>=5)return warn('هذا البند فيه خمس صور إضافية.');
    const pic=await Lens.pick();if(!pic)return;
    (r.photos??=[]).push(pic);touched();await stage();return finish(i);
   }
   if(a==='qclone'){
    if(!r.title.trim()||r.before&&!r.raw&&!r.manual)return warn('اكتب وصف البند اللي تبي تكرّره أول.');
    if(d.rows.length>=70)return warn('الجولة وصلت إلى ٧٠ بند.');
    const copy=makeRow({raw:r.title.trim(),title:r.title.trim(),kind:r.kind,flags:r.flags});
    copy.local=true;copy.manual=true;copy.take=false;copy.hold=r.hold??signals(r).hold;copy.danger=r.danger||signals(r).risk;
    copy.replica=true;d.rows.splice(i+1,0,copy);touched();finish(i+1);field('qplace'+(i+1)).focus();return;
   }
   if(a==='qdiscard'){
    modal('حذف المسوّدة','بتنمسح مسوّدة الجولة مع صورها فقط. البنود اللي حفظتها تبقى في الدفتر.',
      'حذف المسوّدة',async()=>{await stage();if(!demo){await DB.walk({rev,data:null});rev++}ending=true;problem=null;setData(null);closeSheet()},null);
    return;
   }
   if(a==='qclear'){
    detachPrimary(r);
    touched();await stage();finish(i);return;
   }
   if(['qc','qshot','qpick','qretry'].includes(a)){
    const index=a==='qc'?d.rows.length:i;
    if(index>=70)return warn('الجولة وصلت إلى ٧٠ بند.');
    const pic=a==='qretry'?r.before:a==='qpick'?await Lens.pick():await Lens.capture(null);
    if(!pic)return;
    try{
     progress(a==='qretry'?'جاري الفحص على الجهاز…':'أحفظ الصورة على الجهاز…');
     if(a==='qretry'){await analyse(r);touched();await stage()}
     else await attach(pic,index);
    }
    finally{finish(index)}
   }
  }
  async function submit(){
   if(writing||lock)return;
   if(!d.rows.length)return append();
   if(d.memo.trim()){
    append();return;
   }
   if(!d.site.trim())return warn('اكتب اسم الموقع قبل الحفظ.');
   if(origin!==book()||demo!==activeDemo)return warn('تغير الدفتر، افتح الجولة من جديد.');
   const items=d.rows.filter(r=>r.take);
   if(!items.length)return warn('حدّد بند واحد على الأقل. تقدر ترجع للمسوّدة لاحقًا.');
   for(let i=0;i<d.rows.length;i++){
    const r=d.rows[i];if(!r.take)continue;
    if(r.replica&&!r.place.trim()){field('qplace'+i).focus();warn('حدّد مكان البند المكرّر رقم '+(i+1));return}
    const hint=duplicate(d,r,i,all());
    if(!r.title.trim()&&!r.before||hint&&r.confirm!==hint){
     const target=hint?field('qconfirm'+i):field('qtitle'+i);
     target?.focus();const caption=hint?'راجع التكرار في بند '+(i+1):'كمّل وصف البند '+(i+1);
     const tip=$('#q11flags'+i);tip.insertAdjacentHTML('afterbegin','<small class="alert" role="alert">'+caption+'</small>');
     tip.scrollIntoView({block:'center'});return;
    }
   }
   writing=true;
   try{
    // Restore preserves literal site identifiers, including different numeral scripts.
    const owner=siteOwner(d.site);
    if(!book().sites.includes(owner)&&book().sites.some(s=>norm(s)===norm(owner))){
     return warn('فيه موقع باسم مشابه. اكتب الاسم المطابق تمامًا أو اختره من القائمة.');
    }
    const id=uid(),at=Date.now(),entries=items.map(r=>makeEntry({...d,site:owner},r,uid(),id,at));
    if(!DB.validate({format:'daftar-field-1',book:{sites:[owner],entries}}))return warn('ما اكتمل التحقق من البنود. راجع الصور والبيانات قبل الحفظ.');
    const rest=d.rows.filter(r=>!r.take);
    const next=rest.length?{...d,site:owner,rows:rest}:null;
    progress('أحفظ الجولة…');await stage();
    await commit({entries:[...entries,...book().entries],sites:[...new Set([owner,...book().sites])]},false,{rev,data:next});
    if(!demo){rev++;problem=null}
    ending=true;setData(next);closeSheet();site=owner;home();summary(id,owner,true);
   }finally{writing=false;if(lock&&!ending)finish(-1)}
  }
  draw();if(!demo&&problem)touched();
  if(capture&&!data())return handle('qc','');
 }
 return {get savedDue(){return saved?.due},owner,label,foreign,panel,open,summary,context,load,snapshot,adopt,hasDraft,sameDraft,signals,duplicate,makeRow,makeEntry,detachPrimary,analyse};
})();
