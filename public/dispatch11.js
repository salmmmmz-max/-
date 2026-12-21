(()=>{
'use strict';
const clean=x=>typeof x==='string'?x.trim():'';
const stale='تغيّر الدفتر. اقفل النافذة وافتح التوزيع من جديد.';
const notice='للمتابعة فقط. ما يُعتبر إذن تنفيذ أو تغطية أو استلام.';
const fail=error=>({ok:false,error});
const cue=x=>Guard.flaggedText(x)||/خطر مباشر|خطر سقوط|صعق|حريق|أسلاك مكشوفة|اسلاك مكشوفه|انهيار|شرار/.test(x||'');
function uncertain(s){
 return !s||!Guide.profiles[s.tag]||Guide.profiles[s.tag].kind==='control'||!Guard.valid(s)||
  s.danger||s.caution||s.incomplete||s.manual&&s.manual!==s.tag||s.review&&s.review!==s.tag||
  Guard.items(s).some(x=>x.key!==s.tag||x.route!==s.tag||x.level)||
  s.whole&&(s.whole.tag!==s.tag||uncertain(s.whole));
}
// Use the same room keys as the inspection walk, but always scan the complete site.
const roomKey=place=>typeof norm==='function'?norm(place):clean(place).toLowerCase().replace(/[أإآ]/g,'ا').replace(/[٠-٩۰-۹]/g,c=>c.charCodeAt(0)%16).replace(/\s+/g,' ');
function roomAlerts(entries,site){
 const rooms=new Set();
 for(const b of entries){
  if(b.site!==site||b.trashed||b.state==='accepted'||!clean(b.place))continue;
  if(Guard.assessment(b).level>=1||[b.task,b.criterion,b.point,b.next].some(Guard.flaggedText))rooms.add(roomKey(b.place));
 }
 return rooms;
}
function warning(b,rooms){
 const risk=Guard.assessment(b),s=b.scan;
 if(risk.level)return risk.label+' · '+risk.action;
 if(rooms?.has(roomKey(b.place)))return 'تنبيه في نفس المكان. لا تتوجه له. راجع مسؤول السلامة والمختص من مكان آمن.';
 if(b.roundReview)return 'راجع نص الجولة وعدّله من البند قبل التكليف.';
 if(b.fieldWarning||[b.task,b.criterion,b.point,b.next,b.title,b.note,b.reason].some(cue))return 'فيه تنبيه يحتاج مراجعة فردية مع المختص.';
 if(s?uncertain(s):b.before||b.title==='معاينة بالصور')return 'الصورة تحتاج مراجعة فردية.';
 if(b.kind==='power'||['socket','panel','fire','scaffold','excavation','formwork'].includes(s?.tag))return 'راجع هالبند مع المختص بشكل منفرد.';
 return '';
}
function blocked(b,rooms){
 if(!b||b.trashed||b.state!=='open'||!clean(b.id))return 'البند غير متاح للتكليف.';
 return warning(b,rooms)||(!clean(b.site)||!clean(b.place)?'حدّد الموقع والمكان أول.':
  !clean(b.title)||b.recoveredDraft?'كمّل مراجعة الملاحظة أول.':'');
}
function draftRow(b){
 if(blocked(b))return null;
 const suggestion=b.scan?Guard.order(b):{};
 const point=clean(b.point)||clean(suggestion.point);
 return {id:b.id,updated:b.updated,who:'',task:clean(b.task)||suggestion.task||'معاينة '+clean(b.title)+' وتوثيق النتيجة.',
  criterion:clean(b.criterion)||suggestion.criterion||'',hidden:!!(point||b.hidden||b.roundHold),point,due:b.due||''};
}
// Pure all-or-nothing transition, run at preview and again on the current book before commit.
function prepare(entries,site,rows,at=Date.now()){
 if(!clean(site)||!rows.length)return fail('حدّد موقع وبند واحد على الأقل.');
 const byId=new Map(entries.map(b=>[b.id,b])),changed=new Map(),rooms=roomAlerts(entries,site);
 if(byId.size!==entries.length||!Number.isFinite(at))return fail(stale);
 for(const row of rows){
  const b=byId.get(row.id);
  if(!b||changed.has(row.id)||b.site!==site||!Number.isFinite(row.updated)||b.updated!==row.updated)return fail(stale);
  const why=blocked(b,rooms);
  if(why)return fail(why);
  const who=clean(row.who),task=clean(row.task),criterion=clean(row.criterion),point=clean(row.point),due=clean(row.due);
  const err=msg=>fail(b.place+' · '+b.title+' — '+msg);
  if(!who||who.length>100||!task||!criterion||task.length>1400||criterion.length>1400)return err('راجع المسؤول والمهمة وشرط الاستلام.');
  if(typeof row.hidden!=='boolean'||(!row.hidden&&draftRow(b).hidden)||row.hidden&&(!point||point.length>180))return err('حدّد الفحص قبل التغطية.');
  if([task,criterion,row.hidden&&point].some(cue))return err('فيه تنبيه. راجع البند منفرد.');
  if(due&&(!/^\d{4}-\d{2}-\d{2}$/.test(due)||!Number.isFinite(Date.parse(due))||new Date(due).toISOString().slice(0,10)!==due))return err('راجع الموعد.');
  const result=Flow.move(b,{type:'assign',who,task,criterion,hidden:row.hidden,point,due},at);
  if(!result.ok)return err(result.error);
  changed.set(row.id,result.item);
 }
 return {ok:true,entries:entries.map(b=>changed.get(b.id)||b),assigned:[...changed.values()]};
}
function hold(b){
 if(!b.hidden)return '';
 const point=clean(b.point)||'راجع نقطة الفحص مع المهندس';
 if(Flow.missed(b))return 'تغطّى بلا توثيق مسبق. يلزم تحقّق بديل · '+point;
 if(b.covered)return 'تغطّى بعد التوثيق · '+point;
 const condition=b.coverState==='unknown'?'حالة التغطية غير مؤكدة. راجع المهندس. ':
  Flow.proofValid(b)?'وُثّق الفحص. ':'يلزم توثيق الفحص. ';
 return condition+'لا تغطّي قبل مراجعة المهندس · '+point;
}
function packets(entries,site,date='',demo=false,allEntries=entries){
 if(!clean(site))return [];
 const people=new Map(),rooms=roomAlerts(allEntries,site);
 for(const b of entries){
  if(b.trashed||b.site!==site||!['assigned','submitted'].includes(b.state)||!clean(b.who))continue;
  const who=clean(b.who);
  if(!people.has(who))people.set(who,[]);
  people.get(who).push(b);
 }
 return [...people].map(([who,items])=>{
  items.sort((a,b)=>Guard.priority(a,date)-Guard.priority(b,date)||(a.due||'9999').localeCompare(b.due||'9999'));
  const text=[demo?'تجربة · بيانات افتراضية':'','متابعة '+who+' · '+site,notice,...items.map((b,i)=>{
   const alert=warning(b,rooms)||(!clean(b.place)||!clean(b.criterion)?'البيانات ناقصة. راجع المهندس.':'');
   const next=alert?'انتظر توجيه المختص.':b.state==='submitted'?'بانتظار معاينة المهندس.':b.task||'تابع البند مع المهندس.';
   const flags=b.scan&&Guard.sentence(b.scan);
   return ['\n'+(i+1)+'. '+(b.place||'مكان غير محدّد')+' · '+b.title,alert?'تنبيه — '+alert:'',
    flags?'من الموقع — '+flags:'',b.scan?.activeWater?'رُصد تقطير بالموقع':'',
    Flow.states[b.state]+(b.due?' · '+(b.due<date?'متأخر ':b.due===date?'اليوم ':'')+b.due:''),
    hold(b),b.reason?'سبب الإرجاع — '+b.reason:'','المتابعة — '+next,'شرط الاستلام — '+(b.criterion||'راجع المهندس')].filter(Boolean).join('\n');
  })].filter(Boolean).join('\n');
  return {who,count:items.length,text};
 });
}
function open(list,siteName='',preselectIds=[],cardsOnly=false){
 const origin=book(),rev=origin.rev,demo=activeDemo;
 const wanted=new Set(list.map(b=>b.id)),pre=new Set(preselectIds);
 const active=origin.entries.filter(b=>wanted.has(b.id)&&!b.trashed&&b.state!=='accepted');
 const sites=[...new Set(active.map(b=>b.site).filter(clean))];
 const fresh=()=>activeDemo===demo&&book()===origin&&origin.rev===rev;
 if(!siteName&&sites.length===1)siteName=sites[0];
 if(!clean(siteName)){
  return modal('توزيع الشغل',sites.length?'<p class="hint">اختر موقع واحد للتكليف وبطاقات الفنيين.</p>'+sites.map((s,i)=>btn('d11site',s+' · '+active.filter(b=>b.site===s).length,'site','outline full',i)).join(''):'<p class="hint">ما فيه بنود مفتوحة بموقع محدّد.</p>','',null,(a,v)=>{
   if(!fresh())return warn(stale);
   if(a==='d11site'&&sites[v])open(active,sites[v],preselectIds);
  });
 }
 const scoped=active.filter(b=>b.site===siteName),opened=scoped.filter(b=>b.state==='open');
 const rooms=roomAlerts(origin.entries,siteName);
 const eligible=opened.filter(b=>!blocked(b,rooms)),held=opened.filter(b=>blocked(b,rooms));
 const picks=new Set(eligible.filter(b=>pre.has(b.id)).map(b=>b.id)),drafts=new Map();
 const head='<div class="ds11-site">'+I('site')+'<b>'+E(siteName)+'</b>'+(demo?'<span>تجربة</span>':'')+'</div>';
 const cardCount=new Set(scoped.filter(b=>['assigned','submitted'].includes(b.state)).map(b=>clean(b.who)).filter(Boolean)).size;
 const common={who:'',criterion:''};
 const title=b=>'<b>'+E(b.title)+'</b><small>'+E(b.place||'المكان غير محدّد')+' · '+E(known[b.kind]||'أخرى')+(b.due?' · '+E(b.due):'')+'</small>';
 function showCards(items,justSaved=false){
  const snapshot=book(),cardRev=snapshot.rev,grouped=packets(items,siteName,today(),demo,snapshot.entries);
  modal(justSaved?'انحفظ التكليف · '+items.length:'بطاقات الفنيين',head+
   '<p class="hint">لكل مسؤول بطاقته. راجعها قبل النسخ. ما ينرسل شي تلقائيًا.</p>'+
   (justSaved?btn('d11all','كل تكاليف الموقع','user','pale full'):'')+
   grouped.map(({who,count,text},i)=>'<details class="ds11-card" '+(i===0?'open':'')+'><summary>'+E(who)+' · '+count+'</summary><textarea readonly aria-label="بطاقة '+E(who)+'" rows="10" id="d11copy'+i+'">'+E(text)+'</textarea>'+
   btn('d11copy','نسخ بطاقة '+who,'copy','primary full',i)+'<small id="d11done'+i+'" role="status"></small></details>').join('')+
   btn('d11back','رجوع للتوزيع','right','outline full'),'',null,async(a,v)=>{
    if(a==='d11all'||a==='d11back')return open(all(),siteName,[],a==='d11all');
    if(a!=='d11copy'||!grouped[v])return;
    const current=book();
    if(demo!==activeDemo||current!==snapshot||current.rev!==cardRev||
      packets(items,siteName,today(),demo,current.entries)[v]?.text!==grouped[v].text)return warn(stale);
    try{await navigator.clipboard.writeText(grouped[v].text);$('#d11done'+v).textContent='تم النسخ'}
    catch{const el=$('#d11copy'+v);el.focus();el.select();warn('حدّد نص البطاقة وانسخه يدويًا.')}
   });
 }
 function pick(){
  const bulk=eligible.length>1?btn('d11toggle',picks.size===eligible.length?'إلغاء التحديد':'تحديد المتاح','check','quiet small'):'';
  const cards=cardCount?btn('d11cards','بطاقات الفنيين · '+cardCount,'copy','pale full'):'';
  const choices=eligible.map((b,i)=>'<div class="ds11-choice">'+check('d11item'+i,title(b),picks.has(b.id))+'</div>').join('');
  const excluded=held.length?'<section class="ds11-hold"><b>مراجعة فردية · '+held.length+'</b>'+held.map((b,i)=>'<div>'+title(b)+'<p>'+E(blocked(b,rooms))+'</p>'+btn('d11single','فتح البند','left','outline small',i)+'</div>').join('')+'</section>':'';
  modal('توزيع الشغل',head+cards+
   (eligible.length?'<div class="ds11-bar"><b id="d11count" aria-live="polite">المحدّد · '+picks.size+'</b>'+bulk+'</div><div class="ds11-list">'+choices+'</div>':'<p class="hint">ما فيه بنود جاهزة للتكليف الجماعي.</p>')+excluded,
   eligible.length?'تجهيز التكليف':'',v=>{
    if(!fresh())return warn(stale);
    const chosen=eligible.filter((b,i)=>v['d11item'+i]);
    if(!chosen.length)return warn('حدّد البنود اللي بتكلّفها.');
    edit(chosen);
   },(a,v)=>{
    if(!fresh())return warn(stale);
    if(a==='d11cards')return showCards(scoped);
    if(a==='d11single'&&held[v]){closeSheet();return openEntry(held[v].id)}
    if(a==='d11toggle'){
     if(picks.size===eligible.length)picks.clear();else eligible.forEach(b=>picks.add(b.id));
     pick();
    }
   },el=>{
    if(!el.name.startsWith('d11item'))return;
    const id=eligible[Number(el.name.slice(7))].id;
    if(el.checked)picks.add(id);else picks.delete(id);
    $('#d11count').textContent='المحدّد · '+picks.size;
    const toggle=$('[data-a="d11toggle"]');
    if(toggle)toggle.lastChild.textContent=picks.size===eligible.length?'إلغاء التحديد':'تحديد المتاح';
   });
 }
 function edit(chosen){
  const names=[...new Set(scoped.map(b=>b.who).filter(clean))];
  const who=(name,label,val,ph)=>input(name,label,val,ph,'maxlength="100" list="d11crew"');
  const crew='<datalist id="d11crew">'+names.map(w=>option(w,w)).join('')+'</datalist>';
  const items=chosen.map((b,i)=>{
   const original=draftRow(b),r=drafts.get(b.id)||original;
   return '<section class="ds11-row"><div>'+title(b)+'</div>'+
    (b.scan?'<small>مسودة للمعاينة · '+E(Guard.status(b.scan))+'</small>':'')+
    area('task'+i,'المطلوب',r.task)+area('criterion'+i,'شرط الاستلام',r.criterion,chosen.length>1?'أو استخدم الشرط المشترك':'وش يثبت إن الشغل تم؟')+
    (original.hidden?'<b class="ds11-fixed">يلزم فحص قبل التغطية</b>':check('hidden'+i,'فيه شغل بيتغطّى',r.hidden))+
    '<div id="d11point'+i+'" '+(r.hidden?'':'hidden')+'>'+input('point'+i,'وش تفحص قبل التغطية؟',r.point,'','maxlength="180"')+'</div>'+
    '<details '+(r.who||r.due?'open':'')+'><summary>مسؤول مختلف أو موعد متابعة</summary>'+who('who'+i,'مسؤول هالبند',r.who,'نفس المسؤول فوق')+input('due'+i,'موعد المتابعة',r.due,'','type="date"')+'</details></section>';
  }).join('');
  function retain(v){
   common.who=v.who;common.criterion=v.criterion||'';
   return chosen.map((b,i)=>{
    const row=draftRow(b);
    const data={...row,who:v['who'+i],task:v['task'+i],criterion:v['criterion'+i],due:v['due'+i],hidden:row.hidden||!!v['hidden'+i],point:v['point'+i]};
    drafts.set(b.id,data);
    return {...data,who:data.who||common.who,criterion:data.criterion||common.criterion};
   });
  }
  modal('تجهيز التكليف · '+chosen.length,head+btn('d11pick','تعديل التحديد','right','quiet small')+crew+who('who','المسؤول عن البنود',common.who,'الاسم أو الجهة')+
   (chosen.length>1?area('criterion','شرط مشترك للخانات الفاضية فقط',common.criterion,'اختياري للبنود المتشابهة'):'')+
   '<small>راجع كل بند وحدّد الفحص قبل التغطية إذا لزم.</small>'+items,'مراجعة قبل الحفظ',v=>{
    if(!fresh())return warn(stale);
    const rows=retain(v),checkRows=prepare(book().entries,siteName,rows);
    if(!checkRows.ok)return warn(checkRows.error);
    review(chosen,rows,checkRows.assigned);
   },a=>{
    if(a==='d11pick'){retain(values());pick()}
   },el=>{
    if(el.name.startsWith('hidden'))$('#d11point'+el.name.slice(6)).hidden=!el.checked;
   });
 }
 function review(chosen,rows,assigned){
  const preview=assigned.map(b=>'<section class="ds11-row"><div>'+title(b)+'</div><b>'+E(b.who)+'</b><div>'+E(b.task)+'</div><div>شرط الاستلام · '+E(b.criterion)+'</div>'+(b.hidden?'<div class="alert">'+E(hold(b))+'</div>':'<small>ما تحدّد فحص قبل التغطية</small>')+'</section>').join('');
  modal('مراجعة التكليف',head+btn('d11edit','عدّل التفاصيل','edit','outline full')+preview+
   '<p class="advise">'+notice+'</p>'+check('reviewed','راجعت الأماكن والمسؤول وشروط الاستلام ونقاط التغطية لكل بند'),
   'حفظ التكليف · '+rows.length,async v=>{
    if(!v.reviewed)return warn('أكّد مراجعة البنود قبل الحفظ.');
    if(!fresh()||!book().sites.includes(siteName))return warn(stale);
    const result=prepare(book().entries,siteName,rows);
    if(!result.ok)return warn(result.error);
    await commit({entries:result.entries});
    render();showCards(result.assigned,true);
   },a=>{if(a==='d11edit')edit(chosen)});
 }
 if(cardsOnly&&cardCount)showCards(scoped);else pick();
}
globalThis.Dispatch11=Object.freeze({open,blocked,draftRow,prepare,packets});
})();
