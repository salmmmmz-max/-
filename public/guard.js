// Local field observations are independent of any classifier score.
(()=>{
 'use strict';
 const P=Guide.profiles, dict=Object.create(null),byKey=Object.create(null);
 const immediate='ابتعد ونبّه اللي حولك من مكان آمن. عند الخطر المباشر اتصل بطوارئ قطر 999. لا تنتظر التصوير.';
 const water='لا تلمس الماي أو المعدّة. ابتعد وبلّغ مسؤول السلامة وكهربائيًا مؤهلًا فورًا.';
 const severe=new Set('crack.a spall.a honeycomb.a corrosion.a rebar.b masonry.a brokenTile.a glass.a glass.b window.b door.b gypsum.b ceiling.a ceiling.b drain.a tank.b pump.b panel.a socket.a fire.a burn.a burn.b pond.b excavation.a asphalt.a scaffold.a'.split(' '));
 const add=(key,id,label,action,level=0,route=key,answer=id)=>{
  const code=key+'.'+id;
  dict[code]={key,code,label,action,level,route,answer};
  (byKey[key]??=[]).push(code);
 };
 for(const [key,p] of Object.entries(P)){
  for(const [id,[label,action]] of Object.entries(p.options)){
   const code=key+'.'+id;
   add(key,id,label,action,code==='burn.a'?3:severe.has(code)?2:0);
  }
 }
 const extra=(k,label,route,id,level=2,action='')=>add(k,'x'+byKey[k].length,label,action||P[route].options[id]?.[1]||P[route].action,level,route,id);
 // Existing a/b codes are retained for earlier records.
 for(const k of ['socket','panel']){
  extra(k,'اسوداد أو ذوبان','burn','',2);
  extra(k,'دخان أو شرر الآن','burn','a',3);
 }
 extra('socket','الغطاء مكسور','socket','',2,'لا تستخدم النقطة ولا تلمسها. خلّ كهربائيًا مؤهلًا يراجع الغطاء والأجزاء المكشوفة.');
 extra('window','كسر أو شرخ بالزجاج','glass','',2);
 extra('door','كسر في زجاج الباب','glass','',2);
 extra('tile','بلاطة مفكوكة أو بارزة','brokenTile','a');
 extra('gypsum','أجزاء معلّقة','ceiling','');
 extra('formwork','ميل أو حركة في الدعائم','formwork','',2,'ابتعد عن منطقة الشدّة وبلّغ مسؤول السلامة ومهندس الأعمال المؤقتة فورًا.');
 extra('pump','بلل قرب التغذية الكهربائية','pump','',2,water);
 extra('hvac','بلل قريب من الكهرباء','hvac','',2,water);
 extra('duct','الدعامة مفكوكة','duct','',2,'ابتعد من أسفل المجرى وبلّغ مسؤول السلامة لفحص التعليق.');
 extra('scaffold','جزء مفقود أو غير ثابت','scaffold','',2,'لا تصعد. بلّغ مسؤول السلامة واطلب فحص السقالة من مختص قبل استخدامها.');
 extra('roof','تجمّع ماي','pond','',0);
 extra('pipe','تقطير عند وصلة','pipe','',0);
 extra('stain','بلل قريب من الكهرباء','panel','a',2,water);
 extra('peel','بقع داكنة متفرقة','mold','',0);
 extra('mold','تقشّر بالصبغ','peel','',0);
 extra('crack','تفتّت أو حديد مكشوف','spall','a');
 extra('masonry','ترسّبات بيضا','efflorescence','',0);
 extra('paver','حفرة مكشوفة بممر','paver','',2,'نبّه المارّة من مكان آمن وبلّغ المسؤول لتأمين موقع الحفرة.');
 const choiceLabel=code=>({'socket.a':'سخونة أو بلل','panel.a':'ريحة احتراق أو بلل','window.b':'إطار يتحرّك أو زجاج متضرّر'}[code]||dict[code]?.label||'');
 // The second guess can prompt a question, never a positive diagnosis.
 const cue=s=>{
  if(!s||s.manual||!['conflict','unsure'].includes(s.tag))return '';
  const keys=[s.first,s.second];
  return keys.includes('burn')?'socket':keys.includes('glass')?'window':keys.includes('ceiling')?'gypsum':keys.includes('spall')?'spall':'';
 };
 const visible=k=>({
  socket:['socket.x2','socket.x3','socket.x4','socket.a','socket.b'],
  panel:['panel.x2','panel.x3','panel.a','panel.b'],
  window:['window.x2','window.b','window.a']
 }[k]||byKey[k]||[]);
 const key=s=>s?.manual||s?.tag;
 const valid=s=>(s.marks==null||Array.isArray(s.marks)&&s.marks.length<=Object.keys(dict).length&&new Set(s.marks).size===s.marks.length&&s.marks.every(m=>typeof m==='string'&&Object.hasOwn(dict,m)))&&
  (s.clearKey==null||s.clearKey===''||typeof s.clearKey==='string'&&!!byKey[s.clearKey]);
 function marks(s){
  if(!s)return [];
  if(Array.isArray(s.marks))return s.marks.filter(x=>dict[x]);
  const legacy=x=>x?.answer==='growing'?'crack.a':key(x)+'.'+x?.answer;
  return [...new Set([legacy(s),legacy(s.whole)].filter(id=>dict[id]))];
 }
 const items=s=>marks(s).map(m=>dict[m]).sort((a,b)=>b.level-a.level);
 function toggle(s,code){
  if(!dict[code])return;
  let before=marks(s);
  const incompatible=[['burn.a','burn.b'],['spall.a','spall.b'],['rebar.a','rebar.b'],['formwork.a','formwork.b']];
  if(!before.includes(code))for(const pair of incompatible)if(pair.includes(code))before=before.filter(x=>!pair.includes(x));
  s.marks=before.includes(code)?before.filter(m=>m!==code):[...before,code];
  s.clearKey='';
  s.answer=items(s).find(m=>m.key===key(s)&&m.route===key(s)&&['a','b'].includes(m.answer))?.answer||'';
 }
 function clearView(s){
  const k=key(s);
  if(!byKey[k]||marks(s).some(id=>dict[id].key===k))return;
  s.marks=marks(s).filter(id=>dict[id].key!==k);
  s.answer='';s.clearKey=s.clearKey===k?'':k;
 }
 function sentence(s){
  const grouped=new Map();
  for(const mark of items(s)){
   const label=Array.isArray(s.marks)?choiceLabel(mark.code):mark.label;
   const name=cue(s)===mark.key?'علامة لاحظتها':P[mark.key].name;
   if(!grouped.has(name))grouped.set(name,[]);
   grouped.get(name).push(label);
  }
  return [...grouped].map(([k,ls])=>k+' • '+ls.join('، ')).join(' | ');
 }
 function status(s){
  if(!s)return '';
  if(s.danger)return 'خطر مباشر حسب ملاحظتك';
  const found=sentence(s);
  if(found)return 'ملاحظات الموقع — '+found;
  if(s.clearKey&&s.clearKey===key(s))return 'ما رصدت شي من القائمة عند المعاينة. هذا ما يثبت السلامة.';
  if(s.activeWater)return 'تقطير حسب ملاحظتك';
  return 'بانتظار التحقق الميداني';
 }
 function flaggedText(t){
  // This only raises a review cue. No arbitrary note text is sent to technicians.
  const signal=/ريح[ةه] (?:حريق|احتراق|شياط|غاز)|تسر[ي]?ب غاز|دخان|تماس كهربا|شرر|شرار|سقوط اجزاء|(?:اسلاك|سلك|كيبل|كابل) (?:كهرب(?:اء)? )?بدون (?:اي )?(?:عزل|عازل)|لوح[ةه] مفتوح[ةه] بدون قفل|حفر[ةه] ما عليها غطا|اسلاك (?:كهرب(?:اء)? )?(?:مكشوف[ةه]|عاري[ةه])|جدار (?:مايل|مائل) وبيطيح|سلك مكشوف|انهيار|زجاج مكسور|خطر (?:مباشر|سقوط)|صعق|سقف (?:طا[يئ]ح|منهار)|(?:فيش|مقبس|قاطع|سلك) (?:محترق|محروق|متفحم)/;
  const negative=new RegExp('(?:ما ?في(?:ها?|ش)?|لا يوجد|بدون|ولا|لا ارى|ما شفت|لا توجد)\\s+(?:اي\\s+)?(?:'+signal.source+')','g');
  return String(t||'').normalize('NFKC').replace(/[\u064B-\u065F\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/[ \t]+/g,' ').split(/[،,.؛!\n]/).some(part=>{
   const detail=part.replace(negative,'');
   const wet=/(?:ماي|مياه|ماء|موي[ةه]|تسريب|يقطر|بلل|مبلل)/,power=/(?:مقبس|الكهرب|فيش|لوح[ةه] توزيع|قاطع كهرب|السلك)/;
   return signal.test(detail)||(wet.test(detail)&&power.test(detail));
  });
 }
 function assessment(b){
  const s=b.scan||{},k=key(s),high=items(s).find(f=>f.level>0);
  const wet=s.activeWater&&[k,s.tag,s.first,s.second,s.review,s.caution,s.whole?.caution,s.whole?.tag,s.whole?.manual,s.whole?.review,s.whole?.first,s.whole?.second].some(x=>['pump','hvac','socket','panel','burn'].includes(x));
  const signal=[b.title,b.note,s.lesson?.note,s.confirmed,b.reason,b.fieldWarning].some(flaggedText);
  if(s.danger||high?.level===3)return {level:3,label:'خطر مباشر',action:immediate+(wet?' '+water:'')};
  if(wet)return {level:2,label:'بلل قرب معدّة محتملة',action:water};
  if(high)return {level:2,label:Array.isArray(s.marks)?choiceLabel(high.code):high.label,action:high.action};
  if(b.alertText)return {level:2,label:'تنبيه سابق يحتاج تحقق',action:b.alertText};
  if(signal)return {level:2,label:'راجع تنبيهًا في ملاحظتك',action:'ذُكرت علامة خطر محتملة. تحقّق من مكان آمن مع المختص. '+immediate};
  if(['burn','glass','ceiling','spall'].includes(s.manual))return {level:2,label:'تحديد ميداني يحتاج تحقق',action:P[s.manual].action};
  const confirmedRisk=s.lesson?.tags?.find(x=>['spall','ceiling'].includes(x));
  if(confirmedRisk)return {level:2,label:'نتيجة ميدانية تستدعي تحقّق المختص',action:P[confirmedRisk].action};
  if([s.tag,s.first,s.review,s.caution,s.whole?.caution,s.whole?.tag,s.whole?.review,s.whole?.first,['conflict','unsure'].includes(s.whole?.tag)?s.whole?.second:null,['conflict','unsure'].includes(s.tag)?s.second:null].some(x=>['burn','glass','ceiling','spall'].includes(x)))
    return {level:1,label:'إشارة بصرية تحتاج مراجعة',action:'قراءة غير مؤكدة. تجنّب موضع الخطر المحتمل واطلب معاينة المختص.'};
  return {level:0,label:'',action:''};
 }
 function inspect(b){return !!(b.scan||b.alertText||b.before||assessment(b).level);}
 function order(b){
  const s=b.scan||{},primary=items(s)[0],risk=assessment(b);
  if(risk.level===3)return Orders.get({danger:true});
  if(s.activeWater&&[key(s),s.tag,s.first,s.second,s.review,s.caution,s.whole?.caution,s.whole?.tag,s.whole?.manual,s.whole?.review,s.whole?.first,s.whole?.second].some(x=>['pump','hvac','socket','panel','burn'].includes(x)))return Orders.get(s);
  if(risk.level>=2&&(!primary||!primary.level)&&key(s)!=='burn'&&key(s)!=='glass'&&s.manual!=='spall'&&s.manual!=='ceiling')
   return Orders.get({danger:true});
  // Route draft orders by the unresolved safety cue, even for a non-critical title.
  if(['D10','D9.1','D9','D8'].includes(s.version)&&risk.level===1&&!s.manual&&!s.answer&&!primary){
   const keys=x=>[x?.tag,x?.first,x?.caution,x?.review,['unsure','conflict'].includes(x?.tag)?x.second:null];
   const hints=[...keys(s),...keys(s.whole)];
   const hazardKey=['burn','ceiling','glass','spall'].find(k=>hints.includes(k));
   if(hazardKey)return Orders.get({tag:hazardKey});
  }
  if(primary){
   const base=Orders.get({tag:primary.route,answer:primary.answer,activeWater:s.activeWater});
   if(primary.level>=2&&!primary.answer&&primary.route===primary.key&&primary.code.includes('.x'))
    return {...base,task:'إحالة فورية للمختص للتحقق من '+primary.label+' وتوثيق الإجراء قبل الاستخدام.',criterion:'تقرير المختص بنتيجة الفحص والإجراء ومعالجة الخطر وتاريخ إعادة التحقق.'};
   return base;
  }
  return Orders.get(s);
 }
 function priority(b,today){
  if(b.state==='accepted')return 10;
  const risk=assessment(b).level;
  if(risk>=2)return 3-risk;
  if(b.hidden&&b.state!=='open'&&!b.covered&&(!Flow.proofValid(b)||b.state==='submitted'&&b.coverState!=='visible'))return 2;
  if(risk===1||b.hidden&&b.covered&&!Flow.proofValid(b))return 3;
  if(b.due&&b.due.length===10&&b.due<today)return 4;
  return b.state==='submitted'?5:b.due===today?6:7;
 }
 const verdicts=Object.freeze({match:'طابق الحالة',partial:'عرف العنصر وفاته العيب',wrong:'قراءة مختلفة',unclear:'ما قدرت أحكم'});
 function verdict(b){
  if(!b.scan)return '';
  if(['retake','unsure','conflict'].includes(b.scan.tag))return 'held';
  return Object.hasOwn(verdicts,b.verdict)?b.verdict:'unrated';
 }
 function recordStats(entries){
  const stats={total:0,match:0,wrong:0,partial:0,unclear:0,held:0,unrated:0};
  for(const b of entries){
   if(b.state!=='accepted'||b.trashed||b.importedFrom||!b.scan)continue;
   stats.total++;stats[verdict(b)]++;
  }
  return stats;
 }
 globalThis.Guard=Object.freeze({verdicts,verdict,recordStats,dict,choiceLabel,cue,visible,toggle,clearView,marks,valid,items,assessment,inspect,order,priority,sentence,status,flaggedText});
})();
