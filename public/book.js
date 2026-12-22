'use strict';
function newEntry(old,visual=false){
 const data=old||(!activeDemo&&draft)||{},locked=old&&old.state!=='open';
 let photo=data.before||'',timer,reader,clips=[];
 const clipLife=new AbortController();
 let photoVersion=0;
 const lists=(id,ls)=>`<datalist id="${id}">${[...new Set(ls.filter(Boolean))].map(x=>option(x,x)).join('')}</datalist>`;
 const slot=()=>photo?`<div class="row"><img class="previewDefect" src="${photo}" alt="صورة المعاينة"><i id="focusRect" aria-hidden="true" hidden></i>${ico('clearphoto','إزالة الصورة','x')}</div>`:`<div class="fieldStatus" role="status">${fieldStatus()}</div><div class="split">${btn('snap','تصوير','camera','pale')}${btn('gallery','من الألبوم','image','outline')}</div><div class="df-video">${btn('scanVideo','فحص فيديو قصير','movie','pale full')}<small>حتى دقيقة · نختار تلقائيًا ٤ لقطات كحد أقصى. الرأي المتصل اختياري للقطة اللي تعتمدها فقط.</small><div id="videoZone"></div></div>`;
 const rescue=()=>{
  const box=$('#noteRescue');
  if(!box||clipLife.signal.aborted||!box.hidden)return;
  box.hidden=false;
  box.scrollIntoView({block:'center'});
 };
 let pendingNote;
 const noteState=text=>{if($('#noteState'))$('#noteState').textContent=text};
 function trackNote(){
  if(old||activeDemo||!storageOK||!sheet.open)return;
  const v=values();
  if(!v.title&&!v.note&&!photo&&!v.place&&!v.next&&!v.due&&v.kind==='tool'&&(!v.site||v.site===site))return;
  pendingNote=DB.stage('draft',reader.merged({...v,before:photo}));
  noteState('التعديل ما انحفظ بعد');
 }
 const persist=()=>{
  if(old||activeDemo||!storageOK||!sheet.open)return;
  const v=values();
  if(!(v.title||v.note||photo||v.place||v.next||v.due||v.kind!=='tool'||v.site&&v.site!==site)){
   if(pendingNote){DB.settled('draft',pendingNote);pendingNote=null}
   if(draft){draft=null;DB.draft(null).catch(()=>warn('تعذر تحديث المسوّدة.'))}
   return;
  }
  draft=reader.merged({...v,before:photo});
  const item=pendingNote=DB.stage('draft',draft);
  DB.draft(draft).then(()=>{
   DB.settled('draft',item);
   if(item===pendingNote&&!clipLife.signal.aborted){
    pendingNote=null;noteState('انحفظت المسوّدة على هالجهاز');
    if($('#noteRescue'))$('#noteRescue').hidden=true;
   }
  }).catch(()=>{if(item===pendingNote&&!DB.away)rescue()});
 };
 const update=()=>{trackNote();clearTimeout(timer);timer=setTimeout(persist,220);
  if(!locked){const s=field('site').value,p=field('place').value;
   const probe=reader?.merged({id:old?.id,created:old?.created,site:s,place:p,importedFrom:old?.importedFrom})||{};
   $('#prior').innerHTML=Revisit.notice(probe,Revisit.history(probe,all()),true);
   $('#places').innerHTML=[...new Set(all().filter(b=>b.site===s).map(b=>b.place))].map(x=>option(x,x)).join('')}
 };
 modal(visual?'تشخيص بالصورة':old?'تعديل الملاحظة':'ملاحظة جديدة',`<div class="scanIntro" ${photo?'hidden':''} id="scanIntro"><b>صوّر المشكلة والدفتر يفحصها تلقائيًا</b><small>من مكان آمن، خلّ المشكلة واضحة ومعها جزء من محيطها. ما تحتاج تختار نوع الشغل أو تحدّد مكان العطل.</small><small class="safetyLine">إذا فيه خطر مباشر، ابتعد واتصل بطوارئ قطر 999. لا تنتظر التصوير.</small>${visual?Scan.catalog():''}${visual?`<div class="checkZone">${check('pairNow','خذ الرأي الثاني تلقائيًا لهالصورة')}<small>يرسل 768 رقم تصف ملامحها لخادم الدفتر، بدون اسم الموقع أو الصورة. إذا ما فيه نت يظل فحص الجهاز.</small></div>`:''}${visual&&!activeDemo&&!old&&draft?'<p class="alert">فتحت مسوّدتك الحالية. كمّلها قبل بدء ملاحظة ثانية.</p>':''}</div><div id="photoSlot">${slot()}</div><div id="reading" aria-live="polite"></div>
 ${old?.roundReview?'<section class="advise"><b>راجع نص الجولة قبل التكليف</b><p>'+E(old.roundRaw)+'</p>'+check('rConfirmed','تأكدت من وصف البند ومكانه بعد المراجعة')+'</section>':''}
 ${input('title','وش لاحظت؟',data.title,'مثل تقشّر صبغ سقف المجلس','maxlength="160"')}
 ${locked?`<div class="advise">${E(data.site)} · ${E(data.place)}</div>`:
 input('site','الموقع',data.site??site,'اسم المبنى أو المشروع','required maxlength="100" list="siteList" autocomplete="off"')+lists('siteList',book().sites)+
 input('place','وين بالضبط؟',data.place,'الدور والغرفة أو رقم الوحدة','maxlength="120" list="places" autocomplete="off"')+lists('places',[])+'<div id="prior"></div>'}
 <div class="split">${select('kind','نوع الشغل',known,data.kind||'tool')}${input('due','موعد المتابعة',data.due,'','type="date"')}</div>
 <details ${data.note||data.next?'open':''}><summary>تفاصيل وخطوة جاية</summary>${area('note','تفاصيل المعاينة',data.note)}${input('next','وش باقي؟',data.next,'مثلاً أنتظر فحص السبّاك','maxlength="180"')}</details>
 ${old||activeDemo?'':`<small role="status" id="noteState"></small><div id="noteRescue" class="alert" role="alert" hidden>تعذّر الحفظ على الجهاز. لا تغلق الصفحة. احفظ نسخة في الملفات قبل إعادة الفتح.${btn('noteBackup','احفظ نسخة بالصور','download','primary full')}</div>`}`,
 old?'حفظ التعديل':'حفظ الملاحظة',async v=>{
   if(!v.title&&!photo)return warn('اكتب الملاحظة أو أرفق صورة.');
   if(locked){v.site=old.site;v.place=old.place}
   if(!v.site)return warn('اكتب اسم الموقع.');
   if(!book().sites.includes(v.site)&&book().sites.some(x=>norm(x)===norm(v.site)))
    return warn('فيه موقع باسم مشابه. اختر اسم الموقع المطابق من القائمة.');
   v.title=v.title||'معاينة بالصور';v.before=photo;reader.merged(v);
   if(old?.recoveredDraft){
    if(!v.place||!v.title.trim())return warn('راجع وصف المسوّدة المسترجعة ومكانها قبل حفظ البند.');
    v.recoveredDraft=false;
   }
   if(old?.roundReview&&v.rConfirmed){if(!v.place)return warn('حدّد مكان البند قبل تأكيد المراجعة.');v.roundReview=false;if(v.next==='راجع نص الجولة قبل التكليف')v.next=old.roundHold?'حدّد نقطة فحص قبل التغطية':''}delete v.rConfirmed;
   const b=old?log(old,v,(v.scan?'حفظ المعاينة • '+Scan.explain(v.scan.tag):'تعديل تفاصيل الملاحظة')+(old.scan&&JSON.stringify(old.scan)!==JSON.stringify(v.scan)?' • الفحص السابق — '+Scan.summary(old.scan):''),old.before!==photo?old.before:''):Flow.fresh({...v,id:uid()});
   const entries=old?book().entries.map(x=>x.id===b.id?b:x):[b,...book().entries];
   clearTimeout(timer);photoVersion++;reader.cancel();
   try{await commit({entries,sites:[...new Set([b.site,...book().sites])]},!old)}
   catch(e){reader.draw();if(old||activeDemo)throw e;persist();rescue();warn(e.name==='QuotaExceededError'?'امتلأت المساحة. صدّر نسخة قبل الخروج.':/[ء-ي]/.test(e.message)?e.message:'ما تم الحفظ. صدّر نسخة قبل إعادة فتح الدفتر.');return}
   if(pendingNote)DB.settled('draft',pendingNote);
   document.removeEventListener('visibilitychange',flush);clipLife.abort();clips=[];reader.destroy();modalCleanup=null;closeSheet();site=b.site;filter='active';needle='';openEntry(b.id);toast(old?'تم التعديل':'انحفظت الملاحظة');
 },async (a,v)=>{
   if(a==='noteBackup'){clearTimeout(timer);persist();return backup()}
   const online=!!field('pairNow')?.checked;
   if(a==='scanVideo'&&!photo){
    const rows=await Clips.open($('#videoZone'),clipLife.signal);
    if(rows)clips=rows;return;
   }
   if(a==='discardFrames'){clips=[];$('#videoZone')?.replaceChildren();return}
   if(a==='selectFrame'){
    const shot=clips[+v];if(!shot||photo)return;
    photo=shot.pic;
   }
   else if(a==='clearphoto'){photo='';if(field('pairNow'))field('pairNow').checked=false}
   else if(a==='gallery'||a==='snap'){const r=await (a==='snap'?Lens.capture(null):Lens.pick());if(!r)return;photo=r}
   else return reader.action(a,v);
   const version=++photoVersion;
   clips=[];reader.clear();$('#photoSlot').innerHTML=slot();$('#scanIntro').hidden=!!photo;update();
   if(photo){
    persist();
    // The observation owns the photo immediately. A late result may update
    // this exact open form only, never a saved item or a replacement shot.
    reader.analyse().then(()=>{
     if(online&&version===photoVersion&&!clipLife.signal.aborted&&sheet.open&&$('#remoteZone')&&navigator.onLine!==false)return reader.analyse(true);
    }).catch(()=>{if(version===photoVersion&&!clipLife.signal.aborted)warn('تعذّر الفحص. تقدر تحفظ الصورة والملاحظة.')});
   }
 },update);
 reader=Scan.mount(old,data,()=>photo,update);
 reader.draw();
 if(old)guardEdits(()=>photo);
 if(photo&&visual&&!data.scan)reader.analyse();
 window.addEventListener('pageshow',()=>{if(pendingNote&&sheet.open){clearTimeout(timer);persist()}},{signal:clipLife.signal});
 const flush=()=>{if(!DB.away&&!busy&&document.hidden){clearTimeout(timer);persist()}};
 document.addEventListener('visibilitychange',flush);
 modalCleanup=()=>{document.removeEventListener('visibilitychange',flush);clearTimeout(timer);persist();clipLife.abort();reader.destroy()};
 update();
}
const photoBox=(b,key,t)=>`<button class="photo" data-a="${b[key]?'zoom':'shot'}" data-v="${key}">${b[key]?`<img src="${b[key]}" alt="${t}">`:I('camera',26)}<span>${t}</span></button>`;
function detail(b){
 const open=b.state==='open',assigned=b.state==='assigned',pending=b.state==='submitted',done=b.state==='accepted';
 const missed=Flow.missed(b),risk=Guard.assessment(b);
 const waitCover=pending&&b.hidden&&!b.covered&&(b.coverState!=='visible'||!Flow.proofValid(b));
 const previous=all().filter(x=>b.place&&norm(x.place)===norm(b.place)&&b.site===x.site&&x.id!==b.id);
 const c=b.crew&&Q.crew(b.crew);
 const next=b.recoveredDraft?'راجع المسوّدة المسترجعة واحفظها قبل التكليف':b.roundReview?'راجع ملاحظة الجولة وحدّد العطل قبل التكليف':done?'تم الاستلام'+(b.alt?' بتحقق بديل':''):waitCover?'الإنجاز مبلّغ والتغطية تحتاج تحقق':open?(b.place?'راجع المطلوب وكلّف المختص':'حدّد المكان قبل التكليف'):missed?'يلزم تحقق بديل عند الاستلام':assigned?(b.hidden&&!Flow.proofValid(b)?'وثّق الشغل قبل التغطية':'تابع التنفيذ مع '+b.who):'الفني قال تم، راجع شرط الاستلام';
 const action=b.roundReview||b.recoveredDraft?btn('edit','مراجعة الملاحظة','edit'):open?(b.place?btn('assign',risk.level>=2?'إحالة لمختص':'تكليف فني','user'):btn('edit','تحديد المكان','pin')):assigned?btn('submit','الفني قال تم','check',b.hidden&&!Flow.proofValid(b)&&!b.covered?'outline':'primary'):pending?(waitCover?'':btn('accept','استلام الشغل','check'))+btn('return','إرجاع للفني','hist','outline'):btn('reopen','رجع العطل','hist','outline');
 app.innerHTML=`<div class="row section"><button class="back" data-a="back">${I('right',18)}${Walk11.returning(b.id)?'مسار الفحص':E(b.site)}</button>${!done?ico('edit','تعديل الملاحظة','edit'):''}${ico('share','مشاركة البند','share')}${ico('print','طباعة البند','report')}</div>
 <div class="detailgrid"><div class="stack">
 <article class="panel space"><div class="row">${tag(b)}<small>${day(b.created)}</small></div>
 <h1>${E(b.title)}</h1><div class="sub">${I('pin',18)}${E(b.site)} · ${E(b.place||'المكان غير محدّد')} · ${E(known[b.kind]||'أخرى')}</div>
 ${!done&&risk.level?`<section class="riskPanel ${risk.level>=2?'stop':''}" role="alert"><b>${I('flag',18)} ${E(risk.label)}</b><p>${E(risk.action)}</p></section>`:''}
 ${!done?Revisit.notice(b,Revisit.history(b,all())):''}
 ${b.roundId?Quick11.context(b):''}
 ${b.note?`<p class="pre">${E(b.note)}</p>`:''}
 ${b.scan?`<details class="scanBrief"><summary>${done?'المعاينة الأولى':E(Guard.status(b.scan))}</summary><p class="pre">${E(Scan.summary(b.scan))}</p></details>`:''}
 ${!done?btn('oldScan',b.scan?'راجع الفحص':b.before?'حلّل صورة المعاينة':'شخّص بصورة','camera','pale full'):''}
 ${Revisit.plan(b)}
 ${b.reason&&!done?`<p class="alert">سبب الرجوع — ${E(b.reason)}</p>`:''}
 <div class="focus"><h3>${E(next)}</h3>
 ${b.task?`<p><b>المطلوب</b> · ${E(b.task)}</p>`:''}
 ${!done&&b.next&&b.next!==risk.action&&(!b.task||b.next!==Scan.advice(b.scan||{}).slice(0,180))?`<p>${E(b.next)}</p>`:''}
 ${b.criterion?`<p>${E(b.who)} · شرط الاستلام — ${E(b.criterion)}</p>`:''}
 ${b.due&&!done?`<p class="sub ${b.due.length===10&&b.due<today()?'late':''}">${I('cal',17)}موعد المتابعة · ${E(due(b))}</p>`:''}
 ${b.hidden?`<div class="hold"><b>قبل التغطية · ${E(b.point)}</b>
 ${Flow.proofPresent(b)?`<div class="row">${b.proof.photo?`<button data-a="zoom" data-v="proof"><img class="thumb" src="${b.proof.photo}" alt="قبل التغطية"></button>`:''}<span>${E(({pass:'ناجح',fail:'مرفوض',pending:'معلّق'}[b.proof.outcome]||'توثيق قديم يحتاج مراجعة')+' · '+(b.proof.result||'صورة مباشرة'))} · ${when(b.proof.at)}</span></div>`:''}
 ${b.covered?`<small>${!b.coverState&&b.covered===b.submitted?'وقت التغطية مسجّل آليًا بالنسخة السابقة، راجعه':'تأكّدت التغطية'} · ${when(b.covered)}</small>`:pending?`<p>${b.coverState==='visible'?'العمل ما زال مكشوفًا.':'الفني قال تم. الشغل الحين مكشوف أو تغطّى؟'}</p>`:''}
 ${assigned&&b.covered&&b.cycle>1&&b.reason?btn('expose','انكشف العمل من جديد','hist','outline small'):''}
 ${(assigned||pending)&&!b.covered?`<div class="row wrapline">${pending&&Flow.proofValid(b)&&b.coverState!=='visible'?btn('visible','ما زال مكشوف','','primary small'):btn('proof',Flow.proofValid(b)?'تحديث التوثيق':pending?'مكشوف · وثّق الفحص':'وثّق قبل التغطية','camera',Flow.proofValid(b)?'pale small':'primary small')}${btn('cover','تغطّى العمل','','quiet small')}</div>`:missed&&!done?'<p class="alert">فات التوثيق. صورة التشطيب ما تكفي للاستلام.</p>':b.alt?`<p>${E(b.alt)} · ${E(b.reference)}</p>`:''}</div>`:''}
 ${done?`<p class="sub">${when(b.closed||b.updated)} · دورة ${b.cycle}</p>${b.inspectionResult?`<p>مرجع المختص · ${E(b.inspectionResult)}</p>`:''}${b.alt?`<p>${E(b.alt)} · ${E(b.reference)}</p>`:''}`:''}
 ${done&&b.verdict&&Object.hasOwn(Guard.verdicts,b.verdict)?`<p>تقييمك للقراءة · ${E(Guard.verdicts[b.verdict])}</p>`:''}
 ${done&&b.review?`<p>${E(b.review)}</p>`:''}
 <div class="row wrapline">${action}</div></div>
 <div class="row wrapline">${!done?btn('record','تحديث المتابعة','edit','quiet'):''}${btn('share',done?'مشاركة الاستلام':'بطاقة الفني','share','quiet')}</div>
 </article>
 <div class="panel space"><div class="row"><h3>صور المعاينة</h3>${b.before&&b.after?btn('compare','قارن الصورتين','compare','pale small'):''}</div>
 <div class="split">${['before','after'].map((k,i)=>`<div>${b[k]||!done?photoBox(b,k,i?'بعد':'قبل'):'<div class="empty">بلا صورة</div>'}
 ${!done?`<div class="row center">${b[k]?ico('shot','صورة جديدة','camera',k):''}${btn('pick','الألبوم','image','quiet small',k)}</div>`:''}</div>`).join('')}</div>
 ${!done&&b.before?'<small>صوّر «بعد» بالكاميرا وحرّك الشفافية عشان تضبط نفس زاوية «قبل».</small>':''}</div>
 </div><div class="stack">
 <div class="panel space"><div class="row"><h3>${I('ruler')} حصر الكميات</h3>${!done?btn('quantity',!b.items.length&&Revisit.measure(b).suggested?'حصر '+Flow.types[Revisit.measure(b).kind]:'إضافة','plus','pale small'):''}</div>
 ${b.quarantineCopy?'<p class="advise">نسخة من بند معزول · الكميات للمراجعة فقط، خارج الإجمالي وطلب المواد والصرف.</p>':''}
 ${b.items.map((q,i)=>`<div class="line"><div><b>${E(q.name||Flow.types[q.kind])}</b><p class="hint">${E(summaryQty(q))}</p>${q.tools?.length?`<small>${E(q.tools.join('، '))}</small>`:''}</div>${!done?ico('quantity','تعديل الحصر','edit',i)+ico('delqty','حذف الحصر','trash',i):''}</div>`).join('')||'<p class="hint">احسب الصبغ والبلاط والخرسانة أو سجّل أطوال وكميات على نفس البند.</p>'}
 <div class="line"><div><h3>${I('time')} وقت الشغل</h3><p class="hint">${c?.ok?E(crewText(b.crew)):'قارن المدة لفني واحد ومع زيادة العدد.'}</p></div>${!done?btn('crew',c?'تعديل':'احسب','','pale small'):''}</div></div>
 ${previous.length?`<div class="panel space"><h3>سجل نفس المكان</h3>${previous.map(x=>`<button class="line full" data-a="view" data-v="${x.id}">${E(x.title)} ${tag(x)}</button>`).join('')}</div>`:''}
 <div class="panel space"><h3>${I('hist')} سجل البند</h3>${b.history.map((r,i)=>`<div class="event"><div>${E(r.text)}<small>${when(r.at)}</small></div>${r.photo?`<button data-a="archivepic" data-v="${i}"><img class="thumb" src="${r.photo}" alt="مرفق"></button>`:''}</div>`).reverse().join('')}</div>
 ${btn('trash','نقل للمحذوفات','trash','quiet danger')}</div></div>`;
}
function step(b,type){
 let live='',body='',title='',save='';
 const risk=Guard.assessment(b),suggestion=Guard.order(b);
 const hasField=!!(b.scan||risk.level);
 const date=()=>input('due','موعد المتابعة',b.due||'','','type="date"');
 switch(type){
  case 'assign':
   title=risk.level>=2?'إحالة لمختص':'تكليف فني';save='حفظ التكليف';
   body=(risk.level?`<div class="riskPanel ${risk.level>=2?'stop':''}">${E(risk.action)}</div>`:'')+
   (hasField?`<div class="hint">${E(Guard.sentence(b.scan)||'المعاينة تحتاج تحقق')}. راجع مسودة التكليف وعدّلها قبل الحفظ.</div>`:'')+input('who','الفني أو الجهة المسؤولة',b.who,'اسم المسؤول','required maxlength="100" list="techs"')+`<datalist id="techs">${[...new Set(all().map(x=>x.who).filter(Boolean))].map(x=>option(x,x)).join('')}</datalist>`+
   area('task','وش المطلوب من المختص؟',b.task||(hasField?suggestion.task:''),'وصف المهمة أو الفحص المطلوب')+
   area('criterion','وش يثبت إن الشغل تم؟',b.criterion||(hasField?suggestion.criterion:''),'حدّد النتيجة اللي بتعاينها وقت الاستلام')+date()+
   check('hidden','فيه شغل بيتغطّى ويحتاج فحص قبله',!!b.roundHold)+`<div id="point" ${b.roundHold?'':'hidden'}>${input('point','وش تفحص قبل التغطية؟',hasField?suggestion.point:'','مثل الوصلة خلف الجدار','maxlength="180"')}</div>`;break;
  case 'expose':
   title='إعادة كشف العمل';save='سجّل الكشف للفحص';
   body=area('result','وش انكشف بالموقع؟','','حدّد الموضع اللي صار متاح للفحص')+
    check('seen','عاينت العمل مكشوفًا من جديد. ما زال يلزم فحص موثّق قبل التغطية.');break;
  case 'proof':
   title='فحص قبل التغطية';save='حفظ التوثيق';body=`<b>${E(b.point)}</b><div id="live">${btn('live','التقط صورة مباشرة','camera','pale full')}</div>`+
   select('outcome','نتيجة الفحص',{'':'اختر النتيجة',pass:'ناجح',fail:'مرفوض',pending:'معلّق'},'')+area('result','سجّل نتيجة الفحص','','النتيجة ومرجعها إن وجد')+check('seen','عاينت الشغل وهو مكشوف قبل التغطية');break;
  case 'cover':
   title='تسجيل التغطية';save='تأكيد التغطية';body=Flow.proofValid(b)?'تم توثيق الفحص. بتسجّل الآن إن العمل تغطّى.':'ما فيه توثيق. بعد تأكيد التغطية ما تقدر تضيف دليل سابق، وبيحتاج الاستلام تحقق بديل.';break;
  case 'visible':
   title='العمل مكشوف';save='تأكيد المعاينة';body='تأكدت بالموقع إن الشغل ما زال مكشوفًا وإن دليل الفحص يخص نفس العمل.';break;
  case 'submit':
   title='بلاغ إنجاز الفني';save='سجّل البلاغ';
   body=`<p>يبقى البند مفتوح لين تعاينه وتستلمه بنفسك.</p><b>${E(b.criterion)}</b>`+
   (b.hidden&&!b.covered?select('coverState','وش وضع الشغل الحين؟',{'unknown':'ما تأكدت','visible':'عاينته وهو مكشوف','covered':'تأكّدت إنه تغطّى'},'unknown')+
   '<small>إذا تغطّى بدون توثيق راح تحتاج تحقّق بديل. إذا ما تأكدت، تقدر تحسمها يوم تعاين.</small>':'');break;
  case 'accept':
   title='استلام الشغل';save='تأكيد الاستلام';body=`<b>${E(b.criterion)}</b>`+check('confirm','عاينت الشغل وتحقّق شرط الاستلام')+(Flow.missed(b)?
    `<div class="alert">فات فحص «${E(b.point)}». وثّق تحقق بديل مناسب ومعتمد، أو رجّع الشغل للفني.</div>`+
    select('method','طريقة التحقق',Object.fromEntries([['','اختر طريقة'],...Flow.methods.map(x=>[x,x])]),'')+input('retestDate','تاريخ التحقق البديل','','','type="date" min="'+today(new Date(b.submitted))+'" max="'+today()+'" required')+area('reference','مرجع الدليل','','رقم التقرير أو محضر الفحص')+area('retestResult','نتيجة التحقق البديل','','النتيجة المكتوبة بعد التحقق')+check('pass','تأكدت من نجاح التحقق البديل بعد بلاغ الإنجاز'):'')+area('note',Guard.inspect(b)&&!Flow.missed(b)?'وش كانت نتيجة التحقق بالموقع؟':'ملاحظة الاستلام (اختياري)','','اكتب النتيجة الفعلية، ما يكفي بلاغ الإنجاز')+
    (risk.level>=2?`<section class="riskPanel stop"><b>تنبيه يحتاج توثيق</b><p>${E(risk.label)}</p></section>`+area('inspectionResult','مرجع فحص المختص ونتيجته','','الجهة ورقم التقرير أو تاريخ المعاينة ونتيجتها')+check('resolved','راجعت نتيجة المختص وتحقّقت من معالجة التنبيه'):'')+
    (b.scan&&Guard.verdict(b)!=='held'?`<div class="reviewGrade"><b>قراءة ${b.scan.focus?'الجزء المحدّد':'الصورة'} قبل تصحيحك</b><p>${E(Scan.explain(b.scan.tag))}</p>${select('verdict','كيف كانت مقارنة بالمعاينة؟',{'':'تجاوز التقييم',...Guard.verdicts},'')}</div>`:'');break;
  case 'return':case 'reopen':
   title=type==='return'?'إرجاع للفني':'إعادة فتح البند';save=title;
   body=area('reason','وش السبب؟','','اكتب الملاحظة اللي تتطلب متابعة')+input('due','موعد المتابعة','','','type="date"')+'<p class="hint">تبقى المحاولة السابقة في السجل. أي شغل مخفي جديد له فحصه الخاص.</p>';break;
 }
 modal(title,body,save,async v=>{
  if(type==='assign'&&hasField&&!v.task)return warn('اكتب المهمة المطلوبة للمختص.');
  const result=Flow.move(b,{...v,type,live,hidden:!!v.hidden,seen:!!v.seen,confirm:!!v.confirm,pass:!!v.pass,resolved:!!v.resolved});
  if(!result.ok)return warn(result.error);
  await replace(result.item,type==='assign'?'تم التكليف. بطاقة الفني جاهزة للمشاركة.':'تم تحديث البند');
 },async a=>{if(a==='live'){const pic=await Lens.capture(null,{liveOnly:true});if(pic){live=pic;$('#live').innerHTML=`<div class="row"><img class="thumb" alt="فحص مباشر" src="${live}">${btn('live','إعادة التصوير','camera','pale')}</div>`}}},e=>{if(e.name==='hidden')$('#point').hidden=!e.checked});
 guardEdits(()=>live);
}
function record(b){
 modal('تحديث المتابعة',area('note','وش صار؟','','اكتب نتيجة المعاينة أو سبب الانتظار')+input('next','وش باقي؟',b.next,'','maxlength="180"')+input('due','موعد المتابعة',b.due,'','type="date"')+(b.state==='assigned'?input('who','المسؤول',b.who,'','required maxlength="100"'):''),
 'حفظ التحديث',async v=>{
  if('who'in v&&!v.who)return warn('حدّد المسؤول');
  if(!v.note&&v.due===(b.due||'')&&v.next===(b.next||'')&&(!v.who||v.who===b.who))return warn('اكتب تحديث أو غيّر موعد المتابعة.');
  const {note,...rest}=v;if(Guard.flaggedText(note))rest.fieldWarning='خطر مباشر محتمل';await replace(log(b,rest,[note,v.next,v.due,v.who&&v.who!==b.who?('نقل التكليف من '+b.who+' إلى '+v.who):v.who].filter(Boolean).join(' · ')||'تعديل موعد المتابعة'));
 });
 guardEdits();
}
function confirmAction(title,body,save,fn){modal(title,`<p>${E(body)}</p>`,save,fn)}
async function detailAction(a,v,b){
 if(['assign','submit','accept','return','reopen','expose','proof','cover','visible'].includes(a))return step(b,a);
 switch(a){
 case 'edit':return newEntry(b);
 case 'record':return record(b);
 case 'shot':case 'pick':{
  const r=await(a==='shot'?Lens.capture(v==='after'?b.before:null):Lens.pick());if(!r)return;
  const oldRisk=Guard.assessment(b);
  const save=()=>replace(log(b,{[v]:r,...(v==='before'?{scan:null,alertText:oldRisk.level>=2?oldRisk.action:''}:{})},'إضافة صورة '+(v==='before'?'قبل':'بعد')+(b[v]?' • حفظ السابقة بالسجل':'')+(v==='before'&&b.scan?' • الفحص السابق — '+Scan.summary(b.scan):''),b[v]));
  try{return await save()}catch(err){
   const reason=err.name==='QuotaExceededError'?'المساحة ما كفت. وفّر مساحة وحاول مرة ثانية.':'تعذّر حفظ الصورة على الجهاز.';
   modal('الصورة ما انحفظت',`<p class="alert">${reason} نزّل الصورة قبل الخروج.</p>
    <img class="previewDefect" src="${r}" alt="الصورة غير المحفوظة">${btn('saveShot','نزّل الصورة','download','pale full')}`,
    'حاول الحفظ مرة ثانية',save,a=>{
     if(a==='saveShot')fileLink(new Blob([Uint8Array.from(atob(r.split(',')[1]),c=>c.charCodeAt(0))],{type:'image/jpeg'}),'Daftar-photo-'+today()+'.jpg');
    });
   modalAction.allowClose=()=>confirm('الصورة ما انحفظت. تقفل بدونها؟');
  }
 }
 case 'compareVisit':return Revisit.compareVisit(b,v);
 case 'compare':return Lens.compare(b.before,b.after);
 case 'zoom':return Lens.compare(v==='proof'?b.proof.photo:v==='before'?await markedPhoto(b):b[v]);
 case 'archivepic':return Lens.compare(b.history[+v].photo);
 case 'quantity':return quantities(b,v===''?-1:+v);
 case 'delqty':return confirmAction('حذف الحصر','تشيل هالحسبة من البند؟','حذف',()=>replace(log(b,{items:b.items.filter((_,i)=>i!==+v)},'حذف حصر • '+summaryQty(b.items[+v]))));
 case 'crew':return crew(b);
 case 'trash':return confirmAction('نقل للمحذوفات','تقدر تسترجع البند من الإعدادات.','نقل البند',()=>replace({...b,trashed:true},'نُقل للمحذوفات',true));
 case 'share':return shareCard(b);
 case 'print':return printBook([b],b.site);
 }
}
