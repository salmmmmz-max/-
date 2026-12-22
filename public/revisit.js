// Site memory stays local. History is a lead for the engineer, never input to the classifier.
(() => {
 'use strict';
 const profiles=Guide.profiles;
 const keyOf=s=>s?.manual||s?.tag;
 function signals(b){
  const s=b.scan;
  if(!s)return [];
  const set=new Map();
  if(s.activeWater)set.set('drip','تقطير ماي');
  for(const m of Guard.items(s)){
   if(profiles[m.route]?.kind==='sign')set.set(m.route,profiles[m.route].name);
   else set.set(m.code,Guard.choiceLabel(m.code));
  }
  const key=keyOf(s);
  const rejected=['wrong','partial','unclear'].includes(b.verdict);
  if((!rejected||s.manual)&&profiles[key]?.kind==='sign'&&s.clearKey!==key){
   set.set(key,profiles[key].name);
  }
  return [...set];
 }
 // Do not confuse a common element, a second guess, or two room names across sites with a defect.
 function history(b,entries,normalize=norm){
  const site=normalize(b.site),place=normalize(b.place);
  if(!site||!place||b.trashed||b.importedFrom)return [];
  return entries.filter(x=>x!==b&&x.id!==b.id&&!x.trashed&&!x.importedFrom&&
    x.created<(b.created??Infinity)&&normalize(x.site)===site&&normalize(x.place)===place)
   .sort((a,z)=>z.created-a.created);
 }
 function match(b,prior){
  const labels=new Map(signals(b));
  if(!labels.size)return null;
  let open=null,closed=null;
  for(const x of prior){
   const same=signals(x).find(([k])=>labels.has(k));
   if(!same)continue;
   if(x.state==='accepted'){
    const at=Number.isFinite(x.closed)?x.closed:x.updated;
    if(at<=(b.created??Infinity)&&(!closed||at>closed.at))closed={entry:x,at,label:same[1],accepted:true};
   }else if(!open||x.created>open.at)open={entry:x,at:x.created,label:same[1],accepted:false};
  }
  return closed||open;
 }
 function notice(b,prior,compact=false){
  const found=match(b,prior);
  if(!found)return compact&&prior.length?`<p class="hint advise">المكان له ${prior.length} بند سابق، منها «${E(prior[0].title)}».</p>`:'';
  const {entry:x,at,label,accepted}=found;
  const compare=b.before&&(x.after||x.before)&&Guard.assessment(b).level<2;
  const heading=accepted?'علامة مشابهة بعد استلام سابق':'بند مشابه ما زال مفتوح';
  const meta=accepted?'استلمت البند السابق يوم ':'تسجّل البند يوم ';
  const result=accepted&&(x.inspectionResult||x.review);
  const previous=result?`<p>نتيجة الاستلام السابق · ${E(result.slice(0,150))}${result.length>150?'…':''}</p>`:'';
  return `<div class="advise"><b>${heading}</b><p>${E(label)} في نفس المكان. ${meta}${E(day(at))}.</p>${compact?'':`${previous}<small>${accepted?'راجع نتيجة الاستلام. التشابه وحده ما يثبت رجوع العطل.':'تأكّد إنهم بندين مختلفين قبل تكليف الفني.'}</small>
   <div class="row wrapline">${btn('view','البند السابق','hist','quiet small',x.id)}${compare?btn('compareVisit',x.after?'قارن بصورة «بعد» السابقة':'قارن مع المعاينة السابقة','compare','pale small',x.id):''}</div>`}</div>`;
 }
 function compareVisit(b,id){
  const x=match(b,history(b,all()))?.entry;
  if(x&&x.id===id&&b.before&&(x.after||x.before)&&Guard.assessment(b).level<2)return Lens.compare(x.after||x.before,b.before);
 }
 function plan(b){
  if(b.state!=='open'||!b.scan||Guard.assessment(b).level>=2)return '';
  const proposal=Guard.order(b);
  return `<details class="scanBrief"><summary>خطة الفحص قبل الإصلاح</summary>
   <p>${E(proposal.task)}</p>${proposal.point?`<p><b>قبل التغطية</b> · ${E(proposal.point)}</p>`:''}
   <p><b>دليل الاستلام</b> · ${E(proposal.criterion)}</p><small>مسوّدة تقدر تعدّلها وقت التكليف. طريقة الإصلاح يحدّدها المختص بعد الفحص.</small></details>`;
 }
 const lines={
  peel:['paint','راجع سبب التقشّر أول. إذا اعتمدت الصبغ، أدخل طول وارتفاع السطح وعدد الأوجه.'],
  tile:['tile','أدخل أبعاد المساحة وراجع تغطية كرتون البلاط.'],
  brokenTile:['tile','بعد تحديد نطاق الإصلاح، أدخل أبعاد الجزء المطلوب وراجع تغطية الكرتون.'],
  pipe:['length','اعتمد الطول بالمتر من القياس الفعلي أو المخطط.'],
  crack:['length','سجّل امتداد الخط بالمتر من القياس المعتمد. ما يعطيك عرض الشق أو كمية مادة الإصلاح.'],
  masonry:['area','أدخل طول الجزء وعرضه بعد التحقق.'],
  stain:['area','احصر مساحة الأثر فقط. تحديد مصدر الرطوبة ومعالجته يسبق اختيار التشطيب.'],
  mold:['area','حدّد مساحة الأثر وفق المعاينة. ما تقدر تحدّد مادّة المعالجة من الصورة.'],
  roof:['area','راجع أبعاد السطح بالمتر من القياسات أو المخطط.'],
  pond:['area','سجّل المساحة بالمتر المربع. الحسبة ما تحدّد عمق الماي.']
 };
 function measure(b){
  const s=b.scan;
  if(Guard.assessment(b).level||s?.activeWater)return {kind:'area',hint:'راجع التنبيه مع المختص أول. نوع الحصر والقياسات تحدّدها بعد التحقق.'};
  if(s){
   const code=Guard.items(s)[0]?.route||keyOf(s);
   const pair=lines[code];
   if(Array.isArray(pair)&&profiles[code]?.work===b.kind&&s.clearKey!==code)return {kind:pair[0],hint:pair[1],suggested:true};
   return {kind:'area',hint:'اختر نوع الحصر من القياسات الفعلية بعد التحقق، الصورة ما تعطي أبعاد.'};
  }
  return {kind:({tile:'tile',site:'concrete',paint:'paint'})[b.kind]||'area',hint:''};
 }
 // Rate is for the entire operation per unit, e.g. both coats on one square metre.
 function rateWarnings(q,rate){
  const warnings=(Q.calc(q).warnings||[]).filter(w=>w.code==='separator');
  const speed=Q.ambiguous?.(rate);
  if(speed)warnings.push({code:'separator',label:'الإنتاجية',...speed});
  return warnings;
 }
 function hours(q,rate){
  if(rateWarnings(q,rate).length)return null;
  const r=Q.calc(q),speed=Q.num(rate);
  if(!r.ok||!Number.isFinite(speed)||speed<=0)return null;
  const total=r.net/speed;
  if(!Number.isFinite(total)||total<=0||total>Number.MAX_SAFE_INTEGER/100)return null;
  // Round up to 0.01 h once; absorb floating-point noise at exact boundaries.
  const steps=total*100;
  return Math.max(1,Math.ceil(steps-Number.EPSILON*steps*2))/100;
 }
 function rateForm(b){
  if(!b.items.length)return '';
  const choices=b.items.map((q,i)=>{
   const result=Q.calc(q);
   if(rateWarnings(q,'').length)return option(String(i),(q.name||Flow.types[q.kind])+' · راجع الفاصلة في الحصر');
   return result.ok?option(String(i),`${q.name||Flow.types[q.kind]} · ${fm(result.net)} ${measured(q.kind)}`):'';
  }).join('');
  if(!choices)return '';
  return `<details><summary>احسب ساعات فني من الحصر</summary>
   <label>الكمية الصافية<select name="quantitySource">${choices}</select></label>
   ${numInput('productivity','كم ينجز فني بالساعة بنفس الوحدة؟')}
   <small>الحسبة تخص السطر المختار فقط، بكل خطواته وأوجه الصبغ إن وجدت، بدون الهدر أو وقت الانتظار.</small>
   ${btn('useRate','استخدم الناتج في ساعات فني واحد','time','pale full')}</details>`;
 }
 globalThis.Revisit=Object.freeze({signals,history,match,notice,compareVisit,plan,measure,hours,rateWarnings,rateForm});
})();

