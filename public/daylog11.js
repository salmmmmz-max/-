// A daily report is a view of the journal. It never changes the job, its photos or its state.
(()=>{
 'use strict';
 const key=at=>today(new Date(at));
 const clock=at=>{
  const d=new Date(at);
  return [d.getHours(),d.getMinutes()].map(n=>String(n).padStart(2,'0')).join(':');
 };
 const context='الموقع والمكان واسم البند والمسؤول حسب بيانات الدفتر الحالية.';
 const limits='الأوقات بتوقيت الجهاز. الحصر وتقديرات المدة ما تثبت كميات التنفيذ.';
 const empty='ما فيه حركات مسجّلة بهالتاريخ ضمن النطاق.';
 const demoLabel='مثال تجريبي';
 const owner=b=>[b.site,b.place||'المكان غير محدد',b.who?'المسؤول '+b.who:'بدون مسؤول مسجّل'].join(' · ');
 const ident=b=>({title:b.title,where:owner(b),copy:!!b.importedFrom});
 function followUp(b){
  if(b.state==='accepted')return null;
  const risk=Guard.assessment(b),lines=[];
  if(risk.level)lines.push(risk.label+' — '+risk.action);
  if(b.hidden&&b.proof&&!Flow.proofValid(b))lines.push('قبل التغطية · '+Flow.proofLabel(b));
  const missed=Flow.missed(b);
  const legacy=b.hidden&&b.covered&&!b.coverState&&b.covered===b.submitted;
  if(risk.level&&(legacy||missed||awaitingCover(b)))
   lines.push('فحص التغطية معلّق. أحِل التنبيه للمختص من مكان آمن قبل أي معاينة.'+(missed&&!legacy?' يلزم تحقّق بديل موثّق.':''));
  else if(legacy)lines.push('سجل قديم فيه تغطية آلية. تأكّد من حالة العمل ودليل الفحص بالموقع.');
  else if(missed)lines.push('تغطّى بدون دليل صالح قبل التغطية. يلزم تحقّق بديل موثّق قبل الاستلام.');
  else if(awaitingCover(b)){
   if(b.state==='submitted'&&b.coverState!=='visible')lines.push('حالة التغطية غير مؤكدة. تحقّق منها بالموقع.');
   if(!Flow.proofValid(b))lines.push('وثّق الفحص قبل التغطية إذا الشغل مكشوف.');
   else lines.push('الفحص موثّق بتاريخ '+when(b.proof.at)+' · '+(b.proof.result||'صورة مباشرة'));
  }
  if(b.state==='open'&&b.roundHold)lines.push('نقطة فحص محتملة قبل التغطية من نص الجولة. تحتاج مراجعة المهندس.');
  if(b.state==='open'&&b.roundReview)lines.push('النص يحتاج مراجعة قبل التكليف.');
  if(!lines.length)return null;
  if(!risk.level&&b.hidden&&b.point)lines.push('نقطة الفحص — '+b.point);
  if(b.due)lines.push('موعد المتابعة — '+b.due);
  return {...ident(b),level:risk.level,lines};
 }
 // History text also contains free notes. Do not infer transitions from keywords,
 // reconstruct old owners, or treat current before/after photos as dated evidence.
 function build(list,date,siteName='',now=Date.now(),demo=false){
  const groups=[],watch=[];
  let entries=0,events=0,pictures=0,copies=0,previous='';
  for(const b of list){
   if(b.trashed||siteName&&b.site!==siteName)continue;
   const follow=followUp(b);
   if(follow)watch.push(follow);
   const rows=[];
   for(const h of b.history){
    if(!Number.isFinite(h.at)||!Number.isFinite(new Date(h.at).getTime()))continue;
    const stamp=key(h.at);
    if(stamp<date&&stamp>previous)previous=stamp;
    if(stamp===date)rows.push({at:h.at,text:h.text,photo:h.photo||(h===b.history[0]&&b.roundPhotoLive&&b.roundId&&h.at===b.created?b.before:'')});
   }
   if(!rows.length)continue;
   rows.sort((a,b)=>a.at-b.at);
   groups.push({...ident(b),rows});
   if(b.importedFrom){copies++;continue}
   entries++;events+=rows.length;pictures+=rows.filter(row=>row.photo).length;
  }
  groups.sort((a,b)=>Number(a.copy)-Number(b.copy)||a.rows[0].at-b.rows[0].at);
  watch.sort((a,b)=>b.level-a.level);
  return {date,site:siteName||'كل المواقع',now,demo,groups,watch,entries,events,pictures,copies,previous};
 }
 const stats=r=>[[r.entries,'بنود لها حركة'],[r.events,'حركات مسجّلة'],[r.pictures,'حركات معها صورة']];
 const current=r=>'تنبيهات وفحوص معلّقة الآن · '+when(r.now);
 const noWatch='ما فيه تنبيه أو فحص تغطية معلّق مسجّل. راجع الموقع قبل الاعتماد.';
 const copyNote='نسخة تعارض خارج الإحصاء';
 const copyTitle=g=>g.copy?g.title+' · '+copyNote:g.title;
 const activity=r=>'سجل يوم '+day(r.date+'T12:00:00');
 const countNote='الإحصاء يستثني نسخ التعارض. تفاصيلها مبيّنة للمراجعة.';
 function text(r,note=''){
  const lines=['دفتر المهندس · تقرير يومي'+(r.demo?' · '+demoLabel:''),r.site+' | '+r.date,
   stats(r).map(([n,label])=>label+' '+n).join(' · '),context,limits];
  if(r.copies)lines.push(countNote);
  lines.push('',activity(r));
  if(!r.groups.length)lines.push(empty);
  for(const g of r.groups){
   lines.push('• '+copyTitle(g),g.where);
   for(const row of g.rows)lines.push(clock(row.at)+' — '+row.text+(row.photo?' (صورة في السجل)':''));
  }
  if(note.trim())lines.push('','ملاحظة المهندس',note.trim());
  lines.push('',current(r),'حسب وضع الدفتر وقت إعداد التقرير، حتى لو اخترت يوم سابق.');
  if(!r.watch.length)lines.push(noWatch);
  for(const w of r.watch)lines.push('• '+copyTitle(w),w.where,...w.lines);
  return lines.join('\n');
 }
 function heading(g){
  return '<b>'+E(g.title)+'</b>'+(g.copy?' <small class="dl11-copy">'+copyNote+'</small>':'')+
   '<small>'+E(g.where)+'</small>';
 }
 function markup(r,note='',withPhotos=false,interactive=false){
  const events=g=>g.rows.map(h=>{
   const source=withPhotos&&h.photo&&/^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/.test(h.photo);
   const evidence=!h.photo?'':source?'<img alt="صورة السجل" src="'+h.photo+'">':'<small>'+I('image',15)+' صورة في السجل</small>';
   return '<div class="dl11-row"><time dir="ltr">'+clock(h.at)+'</time><div class="pre">'+E(h.text)+evidence+'</div></div>';
  }).join('');
  return `<div class="dl11-log">
    <div class="dl11-banner">
     <div class="dl11-caption">دفتر المهندس · تقرير يومي${r.demo?' · <b>'+demoLabel+'</b>':''}</div>
     <h2>${E(r.site)}</h2>
     <div class="dl11-stats">${stats(r).map(([n,label])=>'<div><b>'+n+'</b><span>'+label+'</span></div>').join('')}</div>
    </div>
    ${interactive&&r.watch.length?btn('dl11Watch','تنبيهات وفحوص معلّقة الآن · '+r.watch.length,'flag','dl11-jump full'):''}
    <h3>${I('hist',19)} ${E(activity(r))}</h3>
    <small>${context} ${limits}</small>
    ${r.copies?'<small class="dl11-copy">'+countNote+'</small>':''}
    ${r.groups.map(g=>'<section class="dl11-item">'+heading(g)+events(g)+'</section>').join('')||'<p class="dl11-empty">'+empty+'</p>'}
    ${note.trim()?'<section class="dl11-note"><b>ملاحظة المهندس</b><p class="pre">'+E(note.trim())+'</p></section>':''}
    <div class="dl11-current">
     <h3>${I('flag',19)} تنبيهات وفحوص معلّقة الآن</h3>
     <small>وضع الدفتر وقت إعداد التقرير · ${E(when(r.now))}</small>
     ${r.watch.map(w=>'<section class="dl11-item'+(w.level>=2?' dl11-risk':'')+'">'+heading(w)+w.lines.map(s=>'<p class="pre">'+E(s)+'</p>').join('')+'</section>').join('')||'<p>'+noWatch+'</p>'}
    </div>
   </div>`;
 }
 function open(list,siteName=''){
  const notes=new Map(),demo=activeDemo;
  let report;
  function refresh(){
   const value=field('dl11date').value,now=Date.now();
   const valid=value&&value<=key(now)&&field('dl11date').validity.valid;
   $('#dl11-feedback').textContent='';
   $('#dl11-manual').hidden=true;
   $('#dl11-manual').value='';
   report=valid?build(list,value,siteName,now,demo):null;
   $('#dl11-preview').innerHTML=report?markup(report,'',false,true):'<p class="alert">اختر تاريخ صحيح لليوم أو قبله.</p>';
   field('dl11note').value=notes.get(value)||'';
   $('#dl11-note-tag').textContent=field('dl11note').value.trim()?'مرفقة':'اختياري';
   field('dl11note').disabled=!valid;
   field('dl11pics').checked=false;
   $('#dl11-pics').hidden=!report?.groups.some(g=>g.rows.some(h=>h.photo));
   $('#dl11-previous').disabled=!report?.previous;
   $('#dl11-today').disabled=value===key(now);
   $('#dl11-print').disabled=$('#dl11-copy').disabled=!report;
  }
  async function action(a){
   if(a==='dl11Today'||a==='dl11Previous'){
    field('dl11date').value=a==='dl11Today'?today():report.previous;
    refresh();return;
   }
   if(!report)return;
   if(a==='dl11Watch'){
    const current=$('#dl11-preview .dl11-current');
    current.scrollIntoView({block:'start'});
    return;
   }
   const note=field('dl11note').value;
   if(a==='dl11Copy'){
    const message=text(report,note),status=$('#dl11-feedback'),manual=$('#dl11-manual');
    try{
     await navigator.clipboard.writeText(message);
     status.textContent='نسخت التقرير. راجعه قبل ما ترسله.';
    }catch{
     if(!manual.isConnected)return;
     manual.value=message;manual.hidden=false;manual.focus();manual.select();
     status.textContent='حدّد النص واختر نسخ.';
    }
   }
   if(a==='dl11Print'){
    const paper=$('#paper');
    paper.innerHTML=markup(report,note,field('dl11pics').checked);
    try{
     const imgs=$$('#paper img');
     if(imgs.length)await Promise.all(imgs.map(img=>img.decode()));
     if(sheet.open)window.print();
     else paper.innerHTML='';
    }catch{
     paper.innerHTML='';
     warn('تعذّرت الطباعة. إذا اخترت الصور جرّب تطبع بدونها.');
    }
   }
  }
  function change(el){
   if(el.name==='dl11date')refresh();
   if(el.name==='dl11note'&&report){
    notes.set(report.date,el.value);
    $('#dl11-note-tag').textContent=el.value.trim()?'مرفقة':'اختياري';
    $('#dl11-feedback').textContent='';
    $('#dl11-manual').hidden=true;
    $('#dl11-manual').value='';
   }
  }
  modal('تقرير يومي',`<div class="dl11-tools">
   ${input('dl11date','تاريخ التقرير',today(),'','type="date" max="'+today()+'" required')}
   ${btn('dl11Previous','السجل السابق','hist','small pale','','id="dl11-previous"')}
   ${btn('dl11Today','اليوم','','small outline','','id="dl11-today"')}
   </div>
   <div id="dl11-preview"></div>
   <details class="dl11-add"><summary>ملاحظة المهندس · <span id="dl11-note-tag"></span></summary>
    ${area('dl11note','تضاف للتقرير بس وتروح إذا سكّرت النافذة','','مثل أعمال بكرة أو عائق يحتاج قرار')}
   </details>
   <div id="dl11-pics">${check('dl11pics','إرفاق صور حركات هاليوم بالطباعة فقط')}</div>
   <small>راجع الأسماء وتفاصيل السجل قبل المشاركة. النسخ للنص فقط، وما ينرسل شي تلقائي.</small>
   <textarea id="dl11-manual" aria-label="نص التقرير للنسخ اليدوي" rows="5" readonly hidden></textarea>
   <div class="dl11-actions">
    <small id="dl11-feedback" role="status"></small>
    ${btn('dl11Copy','نسخ للواتساب','copy','primary','','id="dl11-copy"')}
    ${btn('dl11Print','طباعة أو PDF','report','pale','','id="dl11-print"')}
   </div>`,'',null,action,change);
  refresh();
 }
 globalThis.Daylog11=Object.freeze({open,build,text,markup});
})();
