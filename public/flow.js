(()=>{
'use strict';
const states={open:'للمعاينة',assigned:'قيد التنفيذ',submitted:'للاستلام',accepted:'مستلم'};
const types={paint:'صبغ',tile:'بلاط',area:'مساحة',concrete:'خرسانة',length:'طول',count:'عدد'};
const methods=['اختبار موثّق','إعادة كشف ومعاينة','تقرير فني معتمد'];
const has=v=>typeof v==='string' && v.trim().length>0;
function fresh(props,at=Date.now()){
 return {...props,state:'open',items:[],created:at,updated:at,history:[{at,text:'تسجيل الملاحظة'}],cycle:1};
}
// Calendar days are local. The pass checkbox attests to the order within a day.
function localDay(at){
 const d=new Date(at);
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
function validRetest(day,start,end,zone){
 if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(start)||!Number.isFinite(end))return false;
 const date=new Date(day+'T00:00:00Z');
 if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==day||start>=end)return false;
 // Legacy records use the original strict local-day check. Never widen the interval.
 if(zone===undefined)return localDay(start)<=day&&day<=localDay(end);
 if(typeof zone!=='string'||!zone||zone.length>80)return false;
 try{
  const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',calendar:'gregory',numberingSystem:'latn'});
  return fmt.format(start)<=day&&day<=fmt.format(end);
 }catch{return false}
}
function move(b,a,at=Date.now()){
 const fail=error=>({ok:false,error}), ok=(patch,text,photo='')=>({ok:true,item:{...b,...patch,updated:at,history:[...b.history,{at,text,photo}]}}), state=b.state;
 if(at<b.updated)return fail('تاريخ الجهاز أقدم من آخر تحديث للبند. راجع الساعة.');
 switch(a.type){
 case 'assign':
  if(b.roundReview)return fail('راجع نص الجولة قبل التكليف.');
  if(state!=='open'||!has(b.place))return fail('حدّد المكان قبل التكليف.');
  if(!has(a.who)||!has(a.criterion))return fail('اكتب اسم المسؤول وشرط الاستلام.');
  if(a.hidden&&!has(a.point))return fail('حدّد وش تحتاج تفحص قبل التغطية.');
  return ok({state:'assigned',start:at,task:a.task||'',coverState:'',who:a.who,criterion:a.criterion,hidden:!!a.hidden,point:a.hidden?a.point:'',due:a.due||'',proof:null,covered:0,reason:''},'تكليف '+a.who+(a.task?' • '+a.task:'')+' • '+a.criterion+(a.hidden?' • قبل التغطية — '+a.point:''));
 case 'proof':
  if(!['assigned','submitted'].includes(state)||!b.hidden||b.covered)return fail('انتهى وقت التوثيق قبل التغطية.');
  if(a.seen!==true||!['pass','fail','pending'].includes(a.outcome)||!(has(a.result)||has(a.live))||(a.outcome==='pass'&&!has(a.result)))return fail('حدّد نتيجة الفحص ووثّقها وأكّد أن العمل مكشوف. نجاح الفحص يحتاج نتيجة مكتوبة.');
  return ok({coverState:'visible',proof:{at,cycle:b.cycle,outcome:a.outcome,result:a.result||'',photo:a.live||''}},'فحص قبل التغطية · '+({pass:'ناجح',fail:'مرفوض',pending:'معلّق'}[a.outcome])+' • '+b.point+' — '+(a.result||'صورة مباشرة'),a.live);
 case 'expose':
  if(state!=='assigned'||!b.hidden||!b.covered||b.cycle<2||!has(b.reason)||a.seen!==true||!has(a.result))
   return fail('بعد الإرجاع، أكّد المعاينة واكتب وش انكشف قبل الفحص الجديد.');
  return ok({coverState:'visible',covered:0,proof:null,start:at},'إعادة كشف بالموقع بعد الإرجاع · '+a.result);
 case 'cover':
  if(!['assigned','submitted'].includes(state)||!b.hidden||b.covered)return fail('سبق تسجيل التغطية أو ما فيه أعمال مخفية.');
  return ok({covered:at,coverState:'covered'},'تغطية العمل'+(proofValid(b)?' بعد فحص ناجح':' بلا فحص ناجح موثّق'));
 case 'visible':
  if(state!=='submitted'||!b.hidden||b.covered||b.coverState==='visible')return fail('ما تقدر تغيّر حالة التغطية بهالمرحلة.');
  return ok({coverState:'visible'},'المهندس أكّد أن العمل ما زال مكشوفًا');
 case 'submit':
  if(state!=='assigned')return fail('البند غير مكلّف.');
  if(b.hidden&&!b.covered&&!['visible','covered','unknown'].includes(a.coverState))return fail('حدّد حالة العمل أو اختر ما تأكدت.');
  {
   const coverState=!b.hidden?'':b.covered?'covered':a.coverState;
   const note={visible:'الشغل مكشوف',covered:'تأكّدت التغطية',unknown:'التغطية غير مؤكدة'};
   return ok({state:'submitted',submitted:at,coverState,covered:coverState==='covered'?(b.covered||at):0},'بلاغ إنجاز • بانتظار معاينة المهندس'+(note[coverState]?' • '+note[coverState]:''));
  }
 case 'accept': {
  if(state!=='submitted'||a.confirm!==true)return fail('أكّد تحقق شرط الاستلام بعد المعاينة.');
  if(b.hidden&&!b.covered&&(b.coverState!=='visible'||!proofValid(b)))
   return fail('تحقّق من حالة التغطية ووثّق الفحص إذا العمل ما زال مكشوف.');
  const alt=missed(b);
  if(typeof Guard!=='undefined'&&Guard.inspect(b)&&!has(a.note)&&!(alt&&has(a.reference)))
   return fail('سجّل نتيجة التحقق في الموقع قبل الاستلام.');
  if(typeof Guard!=='undefined'&&Guard.assessment(b).level>=2&&(!has(a.inspectionResult)||!a.resolved))
   return fail('وثّق مرجع فحص المختص وأكّد معالجة التنبيه قبل الاستلام.');
  if(alt&&!validRetest(a.retestDate,b.submitted,at))
   return fail('اختر تاريخ تحقق صحيحًا من يوم بلاغ الإنجاز إلى يوم الاستلام وأكّد إجراءه بعد البلاغ.');
  if(alt&&(!methods.includes(a.method)||!has(a.reference)||!has(a.retestResult)||a.pass!==true))
    return fail('فات التوثيق قبل التغطية. يلزم تحقق بديل ناجح مع نتيجة ومرجع.');
  const verdict=typeof Guard!=='undefined'&&b.scan&&Guard.verdict(b)!=='held'&&Object.hasOwn(Guard.verdicts,a.verdict)?a.verdict:'';
  return ok({state:'accepted',verdict,closed:at,inspectionResult:a.inspectionResult||'',alt:alt?a.method:'',reference:alt?a.reference:'',review:a.note||'',retestResult:alt?a.retestResult:'',retestDate:alt?a.retestDate:'',retestZone:alt?Intl.DateTimeFormat().resolvedOptions().timeZone:undefined},(alt?'استلام بتحقق بديل • '+a.method+' — '+a.reference+' · '+a.retestDate+' · '+a.retestResult:'استلام بعد المعاينة')+(a.note?' • '+a.note:'')+(a.inspectionResult?' • '+a.inspectionResult:'')+(verdict?' • تقييم القراءة — '+Guard.verdicts[verdict]:''),b.after);
 }
 case 'return':
 case 'reopen': {
  const back=a.type==='return';
  if(state!==(back?'submitted':'accepted')||!has(a.reason))return fail('اكتب السبب أولًا.');
  const result=ok({state:back?'assigned':'open',proof:null,inspectionResult:'',verdict:'',coverState:back&&b.covered?'covered':'',start:at,covered:back?b.covered:0,retestResult:'',retestDate:'',retestZone:undefined,reason:a.reason,cycle:b.cycle+1,due:a.due||'',after:'',submitted:0,closed:0,alt:'',reference:'',review:'',...(back?{}:{scan:null,task:'',alertText:'',fieldWarning:'',next:a.reason,before:b.after||b.before,criterion:'',who:'',hidden:false,point:''})},(back?'إرجاع للفني':'إعادة فتح')+' • '+a.reason+(!back&&b.scan&&typeof Scan!=='undefined'?' • المعاينة السابقة — '+Scan.summary(b.scan):''),back?b.after||'':b.before||'');
  if(!back&&b.roundPhotoLive){
   result.item.history[0]={...result.item.history[0],photo:b.before};
   result.item.history.at(-1).photo='';result.item.roundPhotoLive=false;
  }
  return result;
 }
 default:return fail('الإجراء غير متاح.');
 }
}
function proofPresent(b){
 return !!(b.proof&&Number.isFinite(b.proof.at)&&Number.isFinite(b.start)&&b.proof.at>=b.start&&b.proof.at<=b.updated&&(!b.covered||b.proof.at<=b.covered)&&(has(b.proof.photo)||has(b.proof.result)));
}
function proofValid(b){return proofPresent(b)&&b.proof.outcome==='pass'&&b.proof.cycle===b.cycle&&has(b.proof.result)}
function proofLabel(b){
 if(!b.proof)return 'دون توثيق سابق';
 if(proofValid(b))return 'فحص ناجح';
 if(proofPresent(b)&&b.proof.cycle===b.cycle){
  if(b.proof.outcome==='fail')return 'فحص مرفوض';
  if(b.proof.outcome==='pending')return 'فحص معلّق';
 }
 return 'توثيق قديم أو ناقص يحتاج مراجعة';
}
function missed(b){return !!b.hidden&&!!b.covered&&!proofValid(b)}
globalThis.Flow=Object.freeze({fresh,states,types,methods,move,validRetest,missed,proofLabel,proofValid,proofPresent});
})();
