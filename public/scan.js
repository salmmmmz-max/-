'use strict';
const Scan=(()=>{
 const {profiles:P,sources}=Guide;
 const messages={conflict:'اختلفت القراءتان',unsure:'الصورة تحتمل أكثر من تفسير',retake:'التفاصيل ما تكفي للفحص'};
 const explains=k=>P[k]?.name||(Object.hasOwn(messages,k)?messages[k]:'ما تحدّد العنصر');
 const isHeld=s=>['conflict','unsure'].includes(s?.tag);
 const viewKey=s=>P[s.manual]?s.manual:s.tag;
 const legacy={new:'أول مرة أشوفه',same:'ما لاحظت تغير',growing:'الشق يتّسع أو يمتدّ',rain:'عقب المطر',ac:'مع تشغيل المكيّف',water:'مع استخدام الماي',dry:'جاف ظاهريًا',wet:'فيه بلل',again:'البقع ترجع',fresh:'الصبغ جديد'};
 const danger='ابتعد عن الخطر ونبّه اللي حولك من مكان آمن. إذا فيه خطر مباشر اتصل بطوارئ قطر 999. لا تنتظر التصوير.';
 const power='لا تلمس الماي أو أي معدّة كهربائية قريبة. ابتعد وبلّغ مسؤول السلامة وكهربائيًا مؤهلًا فورًا.';
 const water='خلّ المختص يفحص مصدر التقطير أول. وضّح إذا الماي خارج من تصريف مخصّص له.';
 const alertKeys=new Set(['burn','ceiling','glass','spall']);
 const thermal=['socket','panel','burn'];
 const seen=s=>[s.tag,s.manual,s.first,isHeld(s)?s.second:null,s.review,s.caution,s.whole?.caution,s.whole?.tag,s.whole?.review,s.whole?.first,s.whole&&isHeld(s.whole)?s.whole.second:null];
 function safetyHint(s){
  const keys=seen(s);
  if(keys.some(k=>thermal.includes(k)))return 'حتى لو تعرّف على القطعة، ممكن يفوته أثر الاحتراق. لو فيه سواد أو ذوبان، ابتعد ولا تستخدمها أو تلمسها وبلّغ كهربائي مؤهل.';
  if(keys.some(k=>k==='window'||k==='glass'))return 'ممكن يفوته كسر الزجاج. لو فيه شرخ لا تفتح الضلفة، وأبعد المارّة عن مسار السقوط.';
  if(keys.some(k=>k==='gypsum'||k==='ceiling'))return 'لو فيه هبوط أو أجزاء معلّقة، ابتعد عن أسفل السقف وبلّغ مسؤول السلامة.';
  return '';
 }
 const urgent=s=>Guard.assessment({scan:s}).level>=2||s.danger||seen(s).some(k=>alertKeys.has(k))||s.answer==='growing'||s.activeWater&&[...seen(s),s.second].some(k=>[...thermal,'hvac','pump'].includes(k))||s.answer==='a'&&['panel','socket','crack','excavation','honeycomb','corrosion','masonry','brokenTile','fire','drain','asphalt'].includes(viewKey(s))||s.answer==='b'&&['gypsum','window','pond','tank','door','rebar','pump'].includes(viewKey(s));
 const evidence=s=>Guard.sentence(s)||P[viewKey(s)]?.options[s.answer]?.[0]||legacy[s.answer]||'';
 const qSigns={
 'formwork rebar':'هل تبي تفحص الشدة أو حديد التسليح داخلها؟',
 'pond drain':'هل المشكلة في فتحة التصريف أو في الماي المتجمّع حولها؟',
 'efflorescence peel':'هل تشوف ترسّبات بيضا أو طبقة صبغ مرتفعة؟',
 'spall rebar':'هل الحديد تجهيز للصب أو ظهر عقب تفتّت الخرسانة؟',
 'corrosion spall':'الصدأ على قطعة معدنية ظاهرة أو على حديد تحت غطاء خرساني متكسّر؟',
 'gypsum ceiling':'هل اللوح قيد التركيب أو نزل من مكانه بعد التركيب؟',
 'honeycomb spall':'هل الفراغات ظهرت أول ما فكّوا الشدّة أو بعد تكسّر غطاء قديم؟',
 'mold roof':'هل السواد طبقة عزل منتظمة على السطح أو بقع متفرقة؟',
 'burn socket':'هل فيه أثر انصهار أو سواد حول نقاط التوصيل؟ لا تلمسها.',
 'glass window':'هل فيه كسر بالزجاج أو تبي تفحص إطار الشباك؟',
 'pond roof':'هل التركيز على الماي المتجمع أو على طبقة العزل نفسها؟',
 'brokenTile tile':'هل فيه كسر أو ارتفاع بالبلاط، أو تبي تفحص طريقة التركيب؟',
 'crack masonry':'هل الخط يمشي بانتظام مع فواصل الطابوق أو يقطعها؟',
 'crack tile':'هل الخط يتكرر مع فواصل البلاط أو يمتد وسط البلاطة؟',
 'crack peel':'هل الخط ممتد في السطح أو أطراف طبقة الصبغ مرتفعة؟',
 'crack brokenTile':'هل الخط على خرسانة أو تشطيب الجدار أو على البلاطة نفسها؟',
 'stain hvac':'هل التقطير من مخرج صرف مخصّص أو ظهر على سطح مجاور للمكيّف؟',
 'peel stain':'هل فيه أثر ماي تحت التقشّر؟ قد تجتمع العلامتان.',
 'stain mold':'هل تتكرر بقعة البلل أو تشوف نقط داكنة؟ الاثنين ممكن يجتمعون.',
 'efflorescence mold':'هل الظاهر ترسّب أبيض يتبع الفواصل أو بقع داكنة متفرقة؟'
 };
 const tie=s=>qSigns[s.first+' '+s.second]||qSigns[s.second+' '+s.first]||'أي وصف أقرب للجزء اللي تقصده؟';
 function suggested(s){
  const p=P[viewKey(s)];
  const m=Guard.items(s)[0],topic=m&&P[m.key];
  return {title:s.danger?'خطر مباشر بالموقع':s.activeWater?'ماي يقطر بالموقع':m?(Guard.cue(s)?'ملاحظة ميدانية':topic.name)+' · '+Guard.choiceLabel(m.code):p&&p.kind!=='control'?(p.kind==='element'?'معاينة ':'')+p.name:'معاينة بالصور',next:advice(s).slice(0,180),kind:topic?.work||p?.work||'tool'};
 }
 const reviewTopic='راجع صورة معاينة مبنى أو موقع أعمال. حدّد العنصر ثم صف العلامات المرئية ومكانها. اذكر بديلين معقولين وسؤالًا يفرّق بينهما، وما يتطلب مختصًا أو قياسًا. لا تفترض عطلًا من وجود العنصر ولا تجزم بالسلامة. إذا ما تكفي الصورة، حدّد المعلومات الناقصة. جاوب بعربي بسيط.';
 const imageFile=p=>new File([Uint8Array.from(atob(p.split(',')[1]),v=>v.charCodeAt(0))],'inspection.jpg',{type:'image/jpeg'});
 function advice(s){
  if(s.danger)return danger;
  const risk=Guard.assessment({scan:s});
  if(risk.level>=2&&s.answer!=='growing'&&!(viewKey(s)==='burn'&&s.answer==='a'))return risk.action;
  if(!s.activeWater&&Guard.items(s)[0]&&!s.answer)return Guard.items(s)[0].action;
  const k=viewKey(s),p=P[k],ev=p?.options[s.answer]?.[1];
  if(k==='burn'&&s.answer==='a')return ev+(s.activeWater?' '+power:'');
  if(s.activeWater&&[...seen(s),s.second].some(t=>['panel','socket','burn','hvac','pump'].includes(t)))return power+(ev&&urgent(s)&&['ceiling','glass','spall','crack'].includes(k)?' '+ev:'');
  const action=s.answer==='growing'?'ابتعد واطلب تقييمًا إنشائيًا عاجلًا.':ev||p?.action||
   (s.tag==='retake'?'تأكد من وضوح العنصر والإضاءة من مكان آمن أو اختَر العنصر يدويًا.':'اختَر العنصر أو حدّد مكانه على الصورة. ما فيه حكم معتمد من هالقراءة.');
  if(seen(s).some(v=>alertKeys.has(v))&&!alertKeys.has(k))return 'ابتعد عن موضع الخطر المحتمل واطلب من المختص التحقق قبل المتابعة. '+(s.activeWater?water:'');
  if(s.answer==='growing')return action;
  if(s.activeWater)return (urgent(s)||ev?action+' ':'')+water;
  return action;
 }
 function summary(s){
  if(!s)return '';
  const key=viewKey(s);
  return [s.danger?danger:'',s.focus?'الصورة العامة — '+explains(s.whole?.tag):'',
   (s.focus?'فحص الجزء المحدد':'قراءة بصرية مبدئية')+' — '+explains(s.tag),
   isHeld(s)?(s.tag==='conflict'?'الجهاز رجّح '+explains(s.first)+' والمتصل رجّح '+explains(s.second):'للمراجعة فقط — '+explains(s.first)+' أو '+explains(s.second)):'',
   s.findings?.length?'مواضع تقريبية للمراجعة — '+s.findings.map(f=>explains(f.key)).join('، '):'',
   s.lesson?'نتيجة معاينة المستخدم — '+s.lesson.tags.map(explains).join('، ')+' · '+s.lesson.note:'',
   s.checked?'محلي ومتصل':'على الجهاز',s.review&&s.review!==s.tag?'اختلاف الرأي الثاني — '+explains(s.review):'',s.caution||s.whole?.caution?'تنبيه إضافي للمراجعة — '+explains(s.caution||s.whole.caution):'',s.zoom?'فُحص جزءان تلقائيًا':'',s.manual?'تحديد المستخدم — '+explains(key):'',
   Guard.status(s),!Guard.marks(s).length&&evidence(s)?'ملاحظة ميدانية — '+evidence(s):'',s.confirmed?'ملاحظة المهندس — '+s.confirmed:'',
   s.activeWater?'المستخدم لاحظ تقطير ماي':'',s.danger?'':safetyHint(s),s.danger?'':advice(s)].filter(Boolean).join('\n');
 }
 function checklist(s){
  const cue=Guard.cue(s),k=cue||viewKey(s),p=P[k],all=Guard.visible(k),picked=Guard.marks(s);
  const prior=picked.filter(id=>!all.includes(id));
  if(!all.length&&!prior.length)return '';
  const button=(id,fromPrior=false)=>{
   const f=Guard.dict[id],on=picked.includes(id);
   return `<button type="button" class="checkmark ${on?'marked':''} ${on&&f.level>=2?'serious':''}" data-a="mark" data-v="${id}" aria-pressed="${on}">${on?I('check',16):''}${E((fromPrior?P[f.key].name+' · ':'')+Guard.choiceLabel(id))}</button>`;
  };
  const selected=all.some(id=>picked.includes(id));
  const canClear=['socket','window','panel','tile','door','gypsum','masonry','tank','pump','scaffold','paver','fire','drain','duct','sanitary','hvac'].includes(k);
  return `<section class="checklist">
   ${all.length?`<div class="row"><b>${E(cue?'للتأكد من مكان آمن، وش تلاحظ؟':all.length>2?'وش لاحظت بالموقع؟':p.question)}</b><small>${selected?'من اختيارك':s.clearKey===k?'تمت المراجعة':'بانتظار التحقق'}</small></div>
   <div class="markGroup">${all.map(id=>button(id)).join('')}</div>
   ${selected||cue||!canClear?'':`<button type="button" class="clearCheck" data-a="clearView" aria-pressed="${s.clearKey===k}">${s.clearKey===k?I('check',16)+' ':''}عاينت وما رصدت شي من القائمة</button>`}
   ${!selected?`<small>${s.clearKey===k?'هذي ملاحظتك حسب القائمة وما تثبت السلامة.':'إذا ما تأكدت، احفظ البند وراجعه لاحقًا.'}</small>`:''}`:''}
   ${prior.length?`<b>ملاحظاتك من نفس الصورة</b><div class="markGroup">${prior.map(id=>button(id,true)).join('')}</div>`:''}
  </section>`;
 }
 function groups(){
  const out={};
  for(const k of VisualCore.LABELS){const p=P[k];if(p&&p.kind!=='control')(out[p.group]??=[]).push(k)}
  return out;
 }
 function choose(s){
  return `<label>تحديد أو تصحيح من الموقع<select name="manualField">${option('','احتفظ بقراءة الصورة',s.manual)}${Object.entries(groups()).map(([g,ks])=>`<optgroup label="${E(g)}">${ks.map(k=>option(k,P[k].name,s.manual)).join('')}</optgroup>`).join('')}${option('unrelated','شيء آخر',s.manual)}</select></label>`;
 }
 function catalog(){
  return `<details class="specs"><summary>وش يتعرّف عليه الدفتر؟</summary><p>يفرّق بين ${VisualCore.LABELS.filter(k=>P[k].kind==='element').length} عنصر أو مشهد و${VisualCore.LABELS.filter(k=>P[k].kind==='sign').length} علامة تستاهل فحص، ومعها فئتين للمشاهد العامة وخارج المجال.</p>
  ${Object.entries(groups()).map(([g,ks])=>`<p><b>${E(g)}</b><br>${ks.map(explains).join('، ')}</p>`).join('')}
  <p>القراءة مبدئية. ما تقيس الأبعاد أو مقاومة الخرسانة، وما تعتمد سلامة المنشأ أو جودة التنفيذ. يقدر يبيّن حتى ٣ علامات محتملة في الصورة الواحدة ضمن ١٢ فئة. الإطار يدل على مكان تقريبي، وغيابه ما ينفي وجود العيب.</p></details>`;
 }
 function refs(){
  return `<details class="specs"><summary>مراجع الفحص والسلامة</summary><p>اعتمد متطلبات المشروع والجهة المحلية. المراجع الدولية تساعدك في المعاينة.</p>${sources.filter((r,i)=>![3,5].includes(i)).map(r=>`<p><a href="${E(r.url)}" target="_blank" rel="noopener noreferrer">${E(r.title)}</a><br>${E(r.scope)}</p>`).join('')}</details>`;
 }
 function regionCard(s,selected){
   if(s.danger||!['D10','D9.1','D9','D8','D7'].includes(s.version))return '';
   const a=s.findings||[],d=s.duel;
   const rows=a.map((f,i)=>`<button type="button" class="d7-mark ${selected===i?'on':''}" data-a="findArea" data-v="${i}" aria-pressed="${selected===i}"><b>${i+1}</b><span>${E(explains(f.key))}</span><small>${f.key===s.tag?'العلامة الأولى':f.key===s.caution?'للمختص':f.review&&!f.risk?'علامة مرافقة محتملة':'احتمال مرافق'}</small></button>`).join('');
   const paired=d&&[d.a,d.b].includes(s.tag)&&a.some(f=>f.key!==s.tag&&f.review&&!f.risk&&[d.a,d.b].includes(f.key));
   const tip=d&&!paired?`<div class="d7-pair"><strong>فحص الفرق بين ${E(explains(d.a))} و${E(explains(d.b))}</strong><small>${['veto','opposes'].includes(d.reason)?'فيه اختلاف بين القراءات. راجع العلامتين بالميدان.':d.reason==='agrees'?'القراءة المتخصصة ترجّح العلامة الأولى. ممكن تجتمع العلامتان.':'ما تميّزت العلامتان بوضوح. نحتاج تحقق بالموقع.'}</small></div>`:'';
   return (rows?`<section class="d7-finds"><div><b>وين ظهرت العلامات؟</b>${btn('toggleMarks',selected===-2?'إظهار':'إخفاء','','quiet small')}</div>${rows}<small>الأُطر تقريبية. اضغط اسم العلامة لعرض موضعها. ${a.some(f=>f.review&&!f.risk)?'العلامة المرافقة احتمال مستقل، ووجودها ما يثبت سبب العطل.':'تأكيد السبب يحتاج معاينة.'}</small></section>`:'')+tip;
 }
 function mount(old,data,getPhoto,notify){
  let scan=data.scan?{...data.scan}:null,feature=null,local=null,detail=null,incomplete=false,reduced=false,engineVersion="D10",showRegion=-1,token=0;
  let selected=-1,comparison='';
  let chosenTitle='',chosenNext='',chosenKind='tool',selection,priorAlert=data.alertText||'';
  if(scan){
   const defaults=suggested(scan);
   chosenTitle=defaults.title;chosenNext=defaults.next;chosenKind=defaults.kind;
   if(scan.version==='D1'){
    const prev={crack:'شق ظاهر',stain:'بقعة تشبه أثر رطوبة',mold:'بقع شبيهة بالعفن',peel:'تقشّر أو انتفاخ بالصبغ'};
    chosenTitle=scan.activeWater?'ماي يقطر بالموقع':prev[scan.tag]||'معاينة بالصور';
    if(!prev[scan.tag])chosenNext='إعادة المعاينة وتوثيق العلامة';
   }
  }
  const panel=()=>$('#reading');
  const refresh=()=>{draw();auto();notify()};
  function position(){
   const pic=$('.previewDefect'),rect=$('#focusRect');
   if(!pic||!rect||!pic.naturalWidth)return;
   const box=pic.getBoundingClientRect(),scale=Math.min(box.width/pic.naturalWidth,box.height/pic.naturalHeight),w=pic.naturalWidth*scale,h=pic.naturalHeight*scale;
   let marks=$('#d7-marks');
   if(!marks){marks=document.createElement('div');marks.id='d7-marks';marks.setAttribute('aria-hidden','true');pic.after(marks)}
   marks.replaceChildren();
   if(!selection&&!scan?.danger&&selected!==-2&&showRegion<0){
    const area=scan?.focus||{x:0,y:0,w:1,h:1};
    for(const [i,f] of (scan?.findings||[]).entries()){
     if(selected>=0&&i!==selected||!Field7.validBox(f.box))continue;
     const a=f.box,el=document.createElement('div');
     el.className='d7-point'+(f.key===scan.tag?' main':'');
     Object.assign(el.style,{left:((box.width-w)/2+w*(area.x+area.w*a.x))+'px',top:((box.height-h)/2+h*(area.y+area.h*a.y))+'px',width:(w*area.w*a.w)+'px',height:(h*area.h*a.h)+'px'});
     const tag=document.createElement('b');tag.textContent=String(i+1);el.append(tag);marks.append(el);
    }
   }
   for(const tile of document.querySelectorAll('canvas[data-zoom]')){
    const a=scan?.zoom?.[Number(tile.dataset.zoom)];
    if(!a||![a.x,a.y,a.w,a.h].every(Number.isFinite)||a.w<=0||a.h<=0)continue;
    const sw=a.w*pic.naturalWidth,sh=a.h*pic.naturalHeight,r=Math.min(tile.width/sw,tile.height/sh);
    const c=tile.getContext('2d');
    c.clearRect(0,0,tile.width,tile.height);
    c.drawImage(pic,a.x*pic.naturalWidth,a.y*pic.naturalHeight,sw,sh,(tile.width-sw*r)/2,(tile.height-sh*r)/2,sw*r,sh*r);
   }
   const z=selection||(!scan?.danger&&scan?.focus)||scan?.zoom?.[showRegion];
   if(z){Object.assign(rect.style,{left:((box.width-w)/2+w*z.x)+'px',top:((box.height-h)/2+h*z.y)+'px',width:(w*z.w)+'px',height:(h*z.h)+'px'});rect.hidden=false}else rect.hidden=true;
   return {left:box.left+(box.width-w)/2,top:box.top+(box.height-h)/2,w,h};
  }
  function target(){
   const pic=$('.previewDefect');if(!pic)return;
   pic.onload=position;position();
   pic.onclick=e=>{
    if(busy||!scan||scan.danger)return;
    const g=position(); if(!g)return;
    const x=(e.clientX-g.left)/g.w,y=(e.clientY-g.top)/g.h;
    if(Math.min(x,y)<0||Math.max(x,y)>1)return;
    const edge=Math.min(g.w,g.h)*.54,w=edge/g.w,h=edge/g.h;
    showRegion=-1;selection={x:Math.max(0,Math.min(x-w/2,1-w)),y:Math.max(0,Math.min(y-h/2,1-h)),w,h};
    position();draw();
   };
  }
  window.addEventListener('resize',position);
  function draw(){
   const box=panel();if(!box)return;
   requestAnimationFrame(position);
   if(!getPhoto()){box.innerHTML='';return}
   target();
   if(!scan){box.innerHTML=btn('analyse','حلّل الصورة','camera','full pale');return}
   const s=scan,k=viewKey(s),p=P[k],held=isHeld(s),urgentNow=urgent(s);
   const ob=s.danger?'خطر مباشر حسب ملاحظتك':explains(s.tag);
   const commonGroup=held&&P[s.first]?.group===P[s.second]?.group?P[s.first]?.group:'';
   const category=held?(commonGroup||'للمراجعة'):s.tag==='retake'?'جودة الصورة':P[s.tag]?.group;
   const label=P[s.tag]?.kind==='element'?'العنصر المرجّح':P[s.tag]?.kind==='sign'?'العطل الظاهر المحتمل':'قراءة بصرية';
   const allowed=s.tag!=='retake'&&!s.danger;
   const cand=held?[s.first,s.second].filter(t=>P[t]&&P[t].kind!=='control'):[];
   const alt=!held&&!s.manual&&P[s.second]&&P[s.second].kind!=='control'&&(qSigns[s.tag+' '+s.second]||qSigns[s.second+' '+s.tag]);
   const cross=(t)=>t==='other'||t==='unrelated'?'بلا علامة محدّدة':explains(t);
   box.innerHTML=`${s.danger?'':selection?`<div class="focusTools"><b>الإطار يبيّن وش راح نفحص</b><div class="row">${btn('inspectArea','افحص الجزء','search','primary full')}${btn('cancelArea','إلغاء','','quiet')}</div><small>بيتحلّل على الجهاز، والصورة الكاملة بتظل محفوظة.</small></div>`:`<div class="targetHelp"><small>${I('search',16)} ${s.focus?'تم تحديد جزء. اضغط على الصورة لتغييره.':'الدفتر يفحص الصورة كاملة. تقدر تضغط على أي جزء لفحصه لحاله.'}</small>${s.focus?btn('restoreWhole','رجوع للكاملة','','quiet small'):''}</div>`}
    <section class="scanResult">
    <div class="row"><small>${I('camera',17)} ${s.focus?'جزء محدّد':label}${s.version==='D10'?' · <bdi>D10</bdi>':s.version==='D9.1'?' · <bdi>D9.1</bdi>':s.version==='D9'?' · <bdi>D9</bdi>':s.version==='D8'?' · <bdi>D8</bdi>':s.version==='D7'?' · <bdi>D7</bdi>':s.version==='D6'?' · <bdi>D6</bdi>':s.version==='D5'?' · <bdi>D5</bdi>':s.version==='D4'?' · <bdi>D4</bdi>':s.version==='D3'?' · <bdi>D3</bdi>':''}</small><span class="tag ${s.checked&&!held?'accepted':held?'open':'assigned'}">${s.checked?'محلي ومتصل':'على جهازك'}</span></div>
    ${s.focus?`<small>الصورة الكاملة · ${E(explains(s.whole?.tag))}</small>`:''}
    ${s.reduced?'<small>تعذّر تشغيل النموذج الموسّع. هذي قراءة الفحص السابق، أعد المحاولة بعد اكتمال التحميل.</small>':''}
    ${s.caution||s.whole?.caution?`<p class="alert" role="alert">إشارة ثانية تستاهل مراجعة المختص · ${E(explains(s.caution||s.whole.caution))}. ما نقدر نحسمها من الصورة. ${E(P[s.caution||s.whole.caution]?.action||'')}</p>`:''}
    ${s.review&&s.review!==s.tag?`<p class="alert">اختلف الرأي الثاني · ${E(cross(s.review))}. تنبيه الصورة باقٍ للمراجعة.</p>`:''}
    <div class="scanTopic"><small>${E(category)}</small><h2>${E(ob)}</h2></div>
    ${s.findings?.some(f=>f.fromCrop&&f.key===s.tag)&&!s.manual&&!s.danger?'<small class="df-detail-win">ظهر نفس الاحتمال في الصورة وفي الجزء المكبّر. راجع الإطار بالموقع.</small>':''}
    ${selection?'':regionCard(s,selected)}
    ${!selection&&!s.danger&&s.zoom?.length>0?`<div class="df-zoom"><div class="df-patches">${s.zoom.map((a,i)=>`<button type="button" class="df-patch" data-a="zoomView" data-v="${i}" aria-label="موضع التكبير ${i+1}" aria-pressed="${showRegion===i}"><canvas data-zoom="${i}" width="300" height="174"></canvas><b>${i+1}</b></button>`).join('')}</div><small>${s.zoom.length===2?'فحصنا جزأين':'فحصنا جزء واحد'} بالتكبير التلقائي. الإطار يوضح وين فحصنا، وقد يكون العيب بمكان ثاني.</small><div class="row">${s.zoom.map((area,i)=>btn('zoomView',showRegion===i?'إخفاء الإطار':'عرض الجزء '+(i+1),'search',showRegion===i?'primary small':'pale small',String(i))).join('')}</div></div>`:''}
    ${s.incomplete?'<small>بعض التفاصيل ما اكتمل فحصها. احتفظنا بقراءة الصورة الكاملة. تقدر تحدّد جزء بنفسك.</small>':''}
    ${s.danger?`<div class="urgentText" role="alert">${danger}</div><small>قراءة الصورة قبل التنبيه · ${E(explains(s.tag))}</small>`:`
    ${safetyHint(s)&&P[s.tag]?.kind!=='sign'&&Guard.assessment({scan:s}).level<2?`<div class="safetyNote">${E(safetyHint(s))}</div>`:''}
    ${Guard.cue(s)?checklist(s):''}
    ${held?`<div class="ambig"><p>${s.tag==='conflict'?`الجهاز رجّح ${E(cross(s.first))}، والمتصل رجّح ${E(cross(s.second))}.`:`للمراجعة · ${E(cross(s.first))} أو ${E(cross(s.second))}.`}</p><b>${E(tie(s))}</b><small>عدم الحسم ما يعني إن الموقع سليم. إذا العيب صغير، اضغط مكانه بالصورة وافحص الجزء لحاله.</small>${cand.length?`<div class="row wrapline">${cand.map(c=>btn('chooseField',explains(c),'',s.manual===c?'primary small':'outline small',c)).join('')}</div>`:''}</div>`:''}
    ${s.manual?`<h3>اخترت من الموقع · ${E(explains(k))}</h3>`:''}
    ${Guard.cue(s)?'':checklist(s)}
    ${!s.danger&&(held&&!s.manual&&!Guard.cue(s)||p?.kind==='control'||k==='retake')?`<details class="specs"><summary>الشغلة خارج القائمة؟</summary><p>سجّل اسم الجزء ووظيفته ووش تغيّر، ومتى بدأ. حدّد إذا الشغل قبل التغطية أو بعد التشغيل. أضف القياس ومرجع المخطّط إذا عندك، واختَر التخصص من «نوع الشغل» تحت.</p><p>تقدر تنسخ سؤال المراجعة الموسّعة تحت وترفق الصورة بنفسك. التشخيص التلقائي يقتصر على الفئات المدرّبة.</p></details>`:''}

    ${!['D3','D4','D5','D6','D7','D8','D9','D9.1','D10'].includes(s.version)&&!Guard.marks(s).length&&evidence(s)?`<small>سابقًا · ${E(evidence(s))}</small>`:''}
    <div role="status" class="scanAction ${s.activeWater?'wet':''} ${urgentNow?'urgentText':''}"><strong>${urgentNow?'الأولوية للسلامة':'وش الخطوة الجاية؟'}</strong><p id="scanAdvice">${E(advice(s))}</p></div>
    ${p?`<small>${E(p.limit)}</small>`:''}
    ${alt&&!Guard.marks(s).length&&!['socket','window','panel','glass','burn'].includes(k)?`<div class="ambig"><p>${E(alt)}</p>${btn('chooseField','أقصد '+explains(s.second),'','outline small',s.second)}</div>`:''}
    ${(!s.checked&&allowed)?`<div id="remoteZone">${btn('remoteCheck','خذ رأي ثاني بالنت','compare','full pale')}<small>يرسل 768 رقم تصف ملامح الصورة لخادم الدفتر، بدون الصورة واسم الموقع. الرأي المتصل يستعمل ملامح النموذج الأول فقط.</small></div>`:''}
    `}
    <div class="fieldFlags">${check('activeWater','فيه ماي يقطر الحين',!!s.activeWater)}${check('fieldDanger','فيه خطر مباشر، مثل شرر أو سقوط أجزاء',!!s.danger)}</div>
    ${Lessons.card(s,old?.id)}
    <details id="special" ${held||p?.kind==='control'||s.manual||s.tag==='retake'?'open':''}><summary>تحديد العنصر أو تصحيح القراءة</summary>
    ${choose(s)}
    ${input('engineerNote','وش شفت بنفسك؟',s.confirmed||'','سجّل القياس أو نتيجة الفحص','maxlength="300"')}
    <small>التصحيح لهذا البند فقط. لتعليم الدفتر استخدم نتيجة المعاينة بعد التحقّق.</small>
    </details>
    ${(s.version!=='D10'||s.reduced)&&!s.danger?btn('analyse','إعادة الفحص بالنموذج الجديد','search','pale full'):''}
    ${s.danger?'':`<details><summary>مراجعة موسّعة مع كلود أو ChatGPT</summary>
    <p class="hint">انسخ السؤال وأرفق الصورة الكاملة بنفسك. راجع أي معلومات خاصة قبل المشاركة.</p>
    <div class="row wrapline">${btn('copyPrompt','نسخ السؤال','copy','quiet small')}${btn('sendForReview','مشاركة الصورة','share','quiet small')}</div>
    <small id="promptFeedback"></small></details>`}</section>`;

   field('manualField').onchange=()=>setField(field('manualField').value);
   field('activeWater').onchange=()=>{s.activeWater=field('activeWater').checked;refresh()};
   field('fieldDanger').onchange=()=>{s.danger=field('fieldDanger').checked;selection=null;refresh();if(s.danger)box.scrollIntoView({block:'center'})};
   field('engineerNote').oninput=()=>{s.confirmed=field('engineerNote').value.trim();const el=$('#scanAdvice');if(el){el.textContent=advice(s);el.parentElement.classList.toggle('urgentText',urgent(s))}notify()};
  }
  function setField(k){scan.marks=Guard.marks(scan);scan.manual=P[k]?k:'';scan.answer='';scan.clearKey='';refresh()}
  function auto(){
   if(!scan)return;
   const defaults=suggested(scan),title=field('title'),next=field('next');
   if(!title||!next)return;
   if(!title.value||title.value===chosenTitle)title.value=chosenTitle=defaults.title;
   if(!next.value||next.value===chosenNext)next.value=chosenNext=defaults.next;
   if(field('kind').value===chosenKind)field('kind').value=chosenKind=defaults.kind;
  }
  const current=(photo,id)=>id===token&&sheet.open&&panel()&&photo===getPhoto();
  async function analyse(online=false,area=scan?.focus){
   const pic=getPhoto(),id=++token,prev=scan;
   if(!pic||prev?.danger)return;
   panel().innerHTML=`<div class="advise" role="status"><b class="processing">${online?'جاري أخذ رأي ثاني…':'جاري فحص الصورة وتفاصيلها على جهازك…'}</b><small>${online?'الصورة الأصلية ما تنرسل.':'أول تشغيل كامل يحتاج نحو ١٢٩ ميجابايت. خلّ الصفحة مفتوحة لين يكتمل التحميل.'}</small></div>`;
   try{
    if(!online||!feature||!local){
     const r=await Vision.inspect(pic,area);if(!current(pic,id))return;
     local=r.scores;feature=r.feat;detail=r.detail||null;incomplete=!!r.incomplete;engineVersion=r.version||(r.reduced?'D7':'D10');reduced=!!r.reduced||engineVersion!=='D10';
     if(r.reason&&prev&&area)throw Error('tiny');
    }
    const remote=online&&feature?await Vision.online(feature):null;
    if(!current(pic,id))return;
    const result=local?Expert.verdict(local,detail,remote):{tag:'retake'};
    const same=area===prev?.focus;
    selected=-1;comparison='';
    const baseFields=({tag,first,second,checked,version,answer,manual,at,zoom,incomplete,review,caution,reduced,findings,duel,lesson,vec})=>({tag,first,second,checked,version,answer,manual,at,zoom,incomplete,review,caution,reduced,findings,duel,lesson,vec});
    showRegion=-1;scan={...result,zoom:detail?.regions||null,incomplete,reduced,at:Date.now(),checked:!!remote,version:engineVersion,answer:same&&prev&&(prev.manual||prev.tag===result.tag)?prev.answer||'':'',manual:same?prev?.manual||'':'',confirmed:prev?.confirmed||'',activeWater:!!prev?.activeWater};
    if(feature&&result.tag!=='retake'){
     const vec=Lessons.encode(feature);
     if(vec){scan.vec=vec;if(same&&prev?.lesson&&vec===prev.vec)scan.lesson=prev.lesson}
    }
    if(prev){scan.marks=Guard.marks(prev);scan.clearKey=same&&viewKey(prev)===viewKey(scan)?prev.clearKey||'':''}
    if(prev&&Guard.assessment({scan:prev}).level>=2&&Guard.assessment({scan}).level<2)priorAlert=Guard.assessment({scan:prev}).action;
    if(area){scan.focus=area;scan.whole=prev.whole||baseFields(prev)}
    selection=null;refresh();
   }catch(err){
    if(!current(pic,id))return;
    selection=null;feature=local=null;
    draw();panel().insertAdjacentHTML('afterbegin',`<p class="alert">${online?'تعذّر الرأي المتصل. قراءة الجهاز باقية.':err.message==='tiny'?'الجزء المحدد صغير أو تفاصيله قليلة. القراءة السابقة باقية.':'ما اشتغل الفحص. تأكد من الاتصال أول مرة. تقدر تحفظ الملاحظة بدون تحليل.'}</p>`);
   }
  }
  function clear(){
   selected=-1;comparison='';
   if(scan&&Guard.assessment({scan}).level>=2)priorAlert=Guard.assessment({scan}).action;
   token++;scan=feature=local=selection=detail=null;showRegion=-1;incomplete=reduced=false;
   if(!old&&field('kind').value===chosenKind)field('kind').value=chosenKind='tool';
   if(!old&&chosenTitle&&field('title').value===chosenTitle)field('title').value='';
   if(chosenNext&&field('next').value===chosenNext)field('next').value='';
   draw();
  }
  function merged(v){
   for(const k of ['pairNow','engineerNote','fieldDanger','activeWater','scanAnswer','manualField'])delete v[k];
   v.scan=scan?{...scan}:null;
   if(priorAlert)v.alertText=priorAlert;
   if(old&&Guard.assessment(old).level>=2&&Guard.assessment(v).level<2)v.alertText=Guard.assessment(old).action;
   return v;
  }
  function reviewText(){
   const obs=evidence(scan);
   return [reviewTopic,scan.focus?'راجع الصورة كاملة. فحص الدفتر الإضافي كان لجزء من الصورة.':'',obs?'ملاحظتي في الموقع — '+obs:'',scan.activeWater?'فيه تقطير ماي حاليًا.':''].filter(Boolean).join('\n');
  }
  async function action(a,v){
   if(a==='findArea'||a==='toggleMarks'){
    if(!scan||scan.danger)return;
    selected=a==='toggleMarks'?(selected===-2?-1:-2):(selected===+v?-1:+v);
    showRegion=-1;draw();$('.previewDefect')?.scrollIntoView({block:'center'});return;
   }
   if(a==='comparison'||a==='teach'||a==='unlearn'){
    const node=$('#teach7');if(!node||!scan||scan.danger)return;
    const msg=t=>node.querySelector('.d7-status').textContent=t;
    if(a==='comparison'){
     const status=node.querySelector('#comparisonText'),btn=node.querySelector('[data-a="comparison"]');
     if(comparison||scan.lesson?.comparison&&comparison!=='-'){
      comparison='-';status.textContent='المقارنة مستبعدة عند الاعتماد';btn.textContent='إضافة صورة للمقارنة';return;
     }
     const pic=await Lens.pick();if(!pic)return;
     msg('جاري مقارنة الملامح على جهازك…');
     const r=await Vision.inspect(pic);
     if(!r.feat||r.reason||r.result?.caution||Guard.assessment({scan:r.result}).level>0)return msg('ما اعتمدنا المقارنة. فيها تنبيه أو ما تكفي للتأكد.');
     const v=Lessons.encode(r.feat);if(!v||v===scan.vec)return msg('اختر صورة مختلفة لنفس الخامة.');
     comparison=v;status.textContent='المقارنة جاهزة';btn.textContent='إزالة المقارنة';msg('اضغط اعتماد بعد اختيار العلامات.');return;
    }
    if(a==='teach'){
     const tags=Array.from(node.querySelectorAll('input:checked'),e=>e.value);
     const note=node.querySelector('#lessonNote').value.trim();
     if(!tags.length||tags.length>3)return msg('اختر من علامة إلى ثلاث تأكدت منها بالموقع.');
     if(note.length<3)return msg('سجّل نتيجة الفحص أو مرجعه أول.');
     scan.lesson={tags,note,at:Date.now(),comparison:comparison==='-'?'':comparison||scan.lesson?.comparison||''};
    }else delete scan.lesson;
    comparison='';refresh();const updated=$('#teach7');
    if(updated){updated.open=true;updated.querySelector('.d7-status').textContent=a==='teach'?'اعتمدت المعاينة. احفظ الملاحظة لإضافتها لحالاتك.':'استُبعدت المعاينة. احفظ التغيير.';updated.scrollIntoView({block:'nearest'})}
    return;
   }
   if(a==='mark'||a==='clearView'){
    const scroll=sheet.scrollTop;
    if(a==='mark')Guard.toggle(scan,v);else Guard.clearView(scan);
    refresh();sheet.scrollTop=scroll;
    const adviceEl=$('#scanAdvice');
    if(Guard.assessment({scan}).level>=2&&adviceEl)adviceEl.scrollIntoView({block:'nearest'});
    return;
   }
   if(a==='zoomView'&&scan?.zoom?.[+v]){
    showRegion=showRegion===+v?-1:+v;draw();
    $('.previewDefect')?.scrollIntoView({block:'center'});return
   }
   if(a==='chooseField')return setField(v);
   if(a==='inspectArea'&&selection)return analyse(false,selection);
   if(a==='cancelArea'){selection=null;return draw()}
   if(a==='restoreWhole'&&scan.whole){
    selected=-1;comparison='';
    feature=local=selection=detail=null;showRegion=-1;incomplete=reduced=false;scan={...scan.whole,answer:'',marks:Guard.marks(scan),confirmed:scan.confirmed,activeWater:scan.activeWater,danger:scan.danger};return refresh()
   }
   if(a==='analyse')return analyse();
   if(a==='remoteCheck')return analyse(true);
   if(a==='copyPrompt'){
    const out=$('#promptFeedback');
    try{await navigator.clipboard.writeText(reviewText());out.textContent='نسخت السؤال. أرفق الصورة معه في محادثتك.'}
    catch{out.textContent=reviewText()}
   }
   if(a==='sendForReview'){
    const file=imageFile(getPhoto());
    if(navigator.share&&navigator.canShare?.({files:[file]})){
     try{await navigator.share({files:[file],text:reviewText()})}catch(e){if(e.name!=='AbortError')fileLink(file,file.name)}
    }else fileLink(file,file.name);
   }
  }
  return {action,draw,analyse,clear,merged,cancel:()=>{token++},destroy:()=>{token++;feature=null;window.removeEventListener('resize',position)}};
 }
 return {suggested,mount,summary,advice,explain:explains,catalog,refs};
})();
