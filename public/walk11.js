// Inspection stops are read-only projections of the current notebook. The back link
// and the list of files opened in this session never change inspection records.
(()=>{
 'use strict';
 let back=null;
 function reset(){back=null}
 function returning(id){return !!back&&back.id===id&&back.demo===activeDemo}
 function warning(b){
  const risk=Guard.assessment(b);
  if(risk.level>=2)return risk;
  if([b.task,b.criterion,b.point,b.next].some(Guard.flaggedText))
   return {level:2,label:'تنبيه محتمل في نص المتابعة',action:'أحِل الملاحظة للمختص من مكان آمن قبل أي معاينة.'};
  return risk;
 }
 function task(b){
  const valid=Flow.proofValid(b),submitted=b.state==='submitted';
  if(b.roundReview)return ['مراجعة نص الجولة','حدّد العطل وراجع التفاصيل قبل التكليف.'];
  if(b.hidden&&b.covered&&!b.coverState&&b.covered===b.submitted)
   return ['راجع حالة التغطية','السجل القديم سجّل التغطية آليًا. تحقّق من الحالة ودليل الفحص.'];
  if(Flow.missed(b))
   return ['تحقّق بديل',Flow.proofLabel(b)+' قبل التغطية. يلزم تحقّق بديل ناجح بنتيجة ومرجع قبل الاستلام.'];
  if(awaitingCover(b)){
   if(submitted&&b.coverState!=='visible')
    return ['حالة التغطية غير مؤكدة',valid?'الفحص موثّق. أكّد هل الشغل ما زال مكشوف أو تغطّى.':'تأكّد من الحالة. إذا ما زال مكشوف وثّق فحصه، وإذا تغطّى سجّل التغطية.'];
   return ['فحص قبل التغطية','سجّل نتيجة الفحص أو صورة مباشرة والشغل مكشوف.'];
  }
  if(submitted)return ['معاينة الاستلام',Guard.inspect(b)?'راجع شرط الاستلام ووثّق نتيجة التحقّق بالموقع.':'قارن التنفيذ بشرط الاستلام وسجّل قرارك.'];
  if(b.state==='assigned')return [b.reason?'متابعة الإرجاع':'متابعة التنفيذ',b.reason||b.task||'راجع التقدّم مع المسؤول عن البند.'];
  if(b.roundHold)return ['فحص محتمل قبل التغطية','راجع نقطة الفحص وثبّتها عند التكليف.'];
  return ['معاينة أولية',b.scan&&Guard.status(b.scan)==='بانتظار التحقق الميداني'?'القراءة تحتاج تأكيد بالموقع قبل التكليف.':b.next||'حدّد المطلوب وشرط الاستلام قبل التكليف.'];
 }
 function row(b,date){
  const risk=warning(b),hold=awaitingCover(b)||Flow.missed(b)||b.state==='open'&&b.roundHold,[label,action]=task(b);
  const priority=Math.min(Guard.priority(b,date),hold?2:10);
  const notes=[];
  if(b.point&&b.hidden)notes.push('نقطة الفحص · '+b.point);
  if(b.hidden&&b.proof&&!Flow.proofValid(b))notes.push(Flow.proofLabel(b));
  if(b.hidden&&Flow.proofValid(b))notes.push('دليل الفحص · '+when(b.proof.at)+' · '+(b.proof.result||'صورة مباشرة'));
  if(b.criterion)notes.push('شرط الاستلام · '+b.criterion);
  return {id:b.id,title:b.title,who:b.who||'',due:b.due||'',late:!!b.due&&b.due.length===10&&b.due<date,
   label,action,notes,hold,risk,priority,copy:!!b.importedFrom};
 }
 const compare=(a,b)=>b.risk.level-a.risk.level||a.priority-b.priority||
  (a.due||'9999-12-31').localeCompare(b.due||'9999-12-31');
 function plan(list,siteName='',date=today()){
  const rooms=new Map(),visits=[],alerts=[],unknown=[];
  let count=0;
  for(const b of list){
   if(b.trashed||b.state==='accepted'||siteName&&siteName!==b.site)continue;
   // Scope by exact site identity. Only normalize the room notation within a site.
   const key=JSON.stringify([b.site,norm(b.place)]);
   if(!rooms.has(key))rooms.set(key,{key,site:b.site,place:(b.place||'').trim(),items:[]});
   rooms.get(key).items.push(row(b,date));count++;
  }
  const groups=new Map();
  for(const room of rooms.values()){
   room.items.sort(compare);
   // A second, ordinary job in the same room must never route someone into a hazard.
   if(room.items[0].risk.level){room.mode='remote';alerts.push(room)}
   else if(!room.place||!room.site){room.mode='missing';unknown.push(room)}
   else{
    room.mode='visit';
    if(!groups.has(room.site))groups.set(room.site,[]);
    groups.get(room.site).push(room);
   }
  }
  const order=(a,b)=>compare(a.items[0],b.items[0]);
  // Prioritize sites, then rooms within each site, without bouncing between sites.
  const sites=Array.from(groups.values(),group=>group.sort(order)).sort((a,b)=>order(a[0],b[0]));
  for(const group of sites)visits.push(...group);
  alerts.sort(order);unknown.sort(order);
  return {site:siteName||'كل المواقع',visits,alerts,unknown,count};
 }
 function itemHtml(item,mode,seen){
  let label=item.label,action=item.action,notes=item.notes;
  if(mode==='remote'){
   label=item.risk.level?item.risk.label:'معلّق مع تنبيه المكان';
   action=item.risk.level?item.risk.action:'خلّ المعاينة معلّقة لين يحدّد مسؤول السلامة نطاق العمل.';
   notes=item.hold?['في البند فحص تغطية معلّق.']:[];
  }else if(mode==='missing'){
   action='افتح البند وثبّت الموقع والمكان عشان يندرج مع باقي فحوصه.';
   notes=[];
  }
  const meta=[item.who,item.due?(item.late?'متأخر · ':'موعد ')+item.due:'',item.copy?'نسخة تعارض':''].filter(Boolean).join(' · ');
  return `<button type="button" class="wk11-job" data-a="wk11View" data-v="${E(item.id)}">
   <span class="wk11-type">${E(label)}${seen.has(item.id)?'<small>فتحت البند</small>':''}</span>
   <strong>${E(item.title)}</strong>${meta?'<small class="'+(item.late?'late':'')+'">'+E(meta)+'</small>':''}
   <span class="wk11-do">${E(action)}</span>
   ${notes.map(s=>'<small class="wk11-check">'+E(s)+'</small>').join('')}
   <span class="wk11-link">فتح البند ${I('left',16)}</span>
  </button>`;
 }
 function markup(p,selected,seen,demo){
  const unknownCount=p.unknown.reduce((n,r)=>n+r.items.length,0);
  const signs=p.alerts.reduce((n,r)=>n+r.items.filter(j=>j.risk.level).length,0);
  const jobs=r=>r.items.map(item=>itemHtml(item,r.mode,seen)).join('');
  const location=r=>'<small>'+E(r.site||'موقع غير محدّد')+'</small><b>'+E(r.place||'المكان غير محدّد')+'</b>';
  const alert=(r,i)=>`<section id="wk11-a${i}" class="wk11-room wk11-remote">
   <div class="wk11-head">${location(r)}</div>${jobs(r)}</section>`;
  function stop(r,i){
   const viewed=r.items.filter(j=>seen.has(j.id)).length;
   const owners=[...new Set(r.items.map(j=>j.who).filter(Boolean))].join('، ');
   return `<details id="wk11-v${i}" class="wk11-room" ${selected===r?'open':''}>
    <summary><span class="wk11-index">${i+1}</span>
     <span>${location(r)}<small>${E(r.items[0].label)} · ${r.items.length} بند${viewed?' · فتحت '+viewed:''}</small></span>
     ${I('down',20)}</summary>
    ${owners?'<small class="wk11-owners">'+I('user',16)+' المسؤولون · '+E(owners)+'</small>':''}
    ${jobs(r)}
    ${i+1<p.visits.length?btn('wk11Next','المحطة التالية','left','quiet full',i+1):''}
   </details>`;
  }
  return `<div class="wk11">
   <div class="wk11-top"><small>${demo?'مثال تجريبي · ':''}${E(p.site)} · ${p.count} بند مفتوح</small>
    <h3>محطات الفحص · ${p.visits.length}</h3>
    <span>تنبيهات للإحالة · ${signs} &nbsp; | &nbsp; مكان غير محدّد · ${unknownCount}</span>
   </div>
   ${p.count?'<small>جمعنا فحوص كل مكان حسب الأولوية. الترتيب ما يحسب المسافة وفتح البند ما يعني استلامه.</small>':'<p class="wk11-empty">ما فيه بنود مفتوحة ضمن اختيارك.</p>'}
   ${p.alerts.length?`<div class="wk11-alert" role="alert"><h3>${I('flag',19)} إحالة من مكان آمن</h3>
    <p>ابتعد عن مواضع التنبيه وبلّغ مسؤول السلامة والمختص. استبعدنا هالأماكن من محطات الفحص. تأكّد من حدود المنطقة قبل أي حركة.</p></div>
    ${p.alerts.map(alert).join('')}`:''}
   ${p.visits.length?'<h3 class="wk11-title">'+I('pin',18)+' محطات الفحص</h3>'+p.visits.map(stop).join(''):''}
   ${p.unknown.length?'<h3 class="wk11-title">حدّد المكان أول</h3>'+p.unknown.map((r,i)=>'<section id="wk11-u'+i+'" class="wk11-room"><div class="wk11-head"><b>'+E(r.site||'موقع غير محدّد')+'</b></div>'+jobs(r)+'</section>').join(''):''}
  </div>`;
 }
 function show(list,siteName,previous){
  const source=book(),rev=source.rev,demo=activeDemo;
  const p=plan(list,siteName),seen=previous?.seen||new Set();
  const rooms=[...p.alerts,...p.visits,...p.unknown];
  const find=id=>rooms.find(r=>r.items.some(j=>j.id===id));
  const selected=previous&&(rooms.find(r=>r.key===previous.key)||find(previous.id)||
   rooms.find(r=>r.key===previous.next))||p.visits[0];
  function focus(r){
   const [prefix,rows]=r.mode==='visit'?['v',p.visits]:r.mode==='remote'?['a',p.alerts]:['u',p.unknown];
   const el=$('#wk11-'+prefix+rows.indexOf(r));
   if(!el)return;
   if(r.mode==='visit')el.open=true;
   el.scrollIntoView({block:'start'});
  }
  modal('مسار الفحص',markup(p,selected,seen,demo),'',null,(a,v)=>{
   if(activeDemo!==demo||book()!==source||book().rev!==rev)return warn('تغيّرت بيانات الدفتر. افتح المسار من جديد.');
   if(a==='wk11Next'&&p.visits[+v])return focus(p.visits[+v]);
   if(a!=='wk11View')return;
   const room=find(v);
   if(!room)return;
   const next=room.mode==='visit'?p.visits[p.visits.indexOf(room)+1]:null;
   seen.add(v);
   closeSheet();
   back={id:v,siteName,key:room.key,next:next?.key,seen,demo};
   openEntry(v);
  });
  if(previous&&selected)focus(selected);
 }
 function open(list,siteName=''){reset();show(list,siteName)}
 function resume(){
  const cursor=back;
  reset();
  if(!cursor||activeDemo!==cursor.demo||focusId&&focusId!==cursor.id)return false;
  if(focusId||site!==cursor.siteName){
   focusId='';site=cursor.siteName;render();
  }
  show(inSite(),cursor.siteName,cursor);
  return true;
 }
 globalThis.Walk11=Object.freeze({open,reset,returning,resume,plan});
})();
