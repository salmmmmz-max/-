'use strict';
const numInput=(k,t,val='',ph='')=>input(k,t,val,ph,'inputmode="decimal" dir="ltr" maxlength="16" autocomplete="off"');
const fm=n=>n>0&&n<.005?'<0.005':Q.fmt(n);
const materialUnit=k=>({paint:'لتر',tile:'م²',area:'م²',concrete:'م³',length:'م',count:'قطعة'})[k];
const measured=k=>k==='paint'?'م²':materialUnit(k);
const packName=k=>k==='paint'?'درام':'كرتون';
function order(q,r=Q.calc(q)){
 if(r.warnings?.length)return measurementWarning(r);
 if(!r.ok)return r.error;
 return !r.buy?'المتوفر يكفي':r.packs!==null?fm(r.packs)+' '+(r.packLabel||packName(q.kind))+' × '+fm(r.pack)+' '+r.unit:fm(q.kind==='count'?Math.ceil(r.buy):r.buy)+' '+r.unit;
}
function thinnerText(r){
 if(r.warnings?.length)return '';
 if(!r.thinnerLiters)return '';
 // D11 always purchased 20 L. New engines return the product's pack size.
 const purchase=r.thinnerPacks?fm(r.thinnerPacks)+' عبوة × '+fm(r.thinnerPack??20)+' لتر':'المتوفر يكفي';
 return 'خلط الثينر '+fm(r.thinnerLiters)+' لتر · الشراء '+purchase;
}
function summaryQty(q){
 const r=Q.calc(q);if(r.warnings?.length)return measurementWarning(r);if(!r.ok)return r.error;
 return [fm(r.net)+' '+measured(q.kind),'الشراء · '+order(q,r),r.cost!==null?(q.kind==='paint'?'قيمة الصبغ فقط · ':'')+fm(r.cost)+' ر.ق':'',thinnerText(r)].filter(Boolean).join(' — ');
}
function crewText(v){
 const c=Q.crew(v);if(!c.ok)return c.error;
 if(c.warnings?.length)return 'المدة تحتاج مراجعة · '+measurementWarning(c);
 return 'لفني واحد '+fm(c.one)+' ساعة، مع '+fm(v.workers)+' فني '+fm(c.total)+' ساعة ('+c.days+' يوم عمل)';
}
function measurementWarning(result){
 return (result.warnings||[]).map(w=>w.code==='separator'?
  w.label+' «'+w.raw+'» هل تقصد '+w.read+' أو '+w.other+'؟ اكتب الرقم بلا فاصل آلاف وبنقطة للكسر.':
  w.code==='pack'?'حجم العبوة لازم يكون أكبر من صفر أو اتركه فارغًا.':'راجع '+w.label).join(' ');
}
function crew(b){
 const d=b.crew||{workers:'2',day:'8',fixed:'0'};
 let derived=false;
 const rateWarning=()=>measurementWarning({warnings:Revisit.rateWarnings(b.items[+field('quantitySource').value],field('productivity').value)});
 function update(el){
  if(el?.name==='hours')derived=false;
  if(derived&&['quantitySource','productivity'].includes(el?.name)){
   field('hours').value='';derived=false;
  }
  const v=values(),r=Q.crew(v);
  $('#crewOut').innerHTML=measurementWarning(r)?E(measurementWarning(r)):r.ok?`<b>${E(crewText(v))}</b><p>فرق الوقت ${fm(r.one-r.total)} ساعة</p>`:'أدخل ساعات الشغل وعدد الفنيين لحساب المدة.';
 }
 modal('تقدير وقت الشغل',`<p class="hint">حط تقديرك للعمل اللي يتوزع بين الفنيين. وقت الانتظار مثل الجفاف ما ينقسم عليهم.</p>${Revisit.rateForm(b)}<div class="split">${numInput('hours','ساعات شغل فني واحد',d.hours,'مثل 12')}${numInput('workers','عدد الفنيين',d.workers)}${numInput('fixed','ساعات انتظار ثابتة',d.fixed)}${numInput('day','ساعات يوم العمل',d.day)}</div>
 <div id="crewOut" class="focus"></div><small>التقدير يفترض توزيع الشغل بالتساوي. عدد الأيام محسوب بأيام العمل مع الانتظار.</small>`,
 'حفظ التقدير',async v=>{
  if(v.productivity&&rateWarning())return warn(rateWarning());
  delete v.quantitySource;delete v.productivity;const r=Q.crew(v);if(!r.ok)return warn(r.error);if(measurementWarning(r))return warn(measurementWarning(r));await replace(log(b,{crew:v},'تقدير المدة • '+crewText(v)))},a=>{
   if(a!=='useRate')return;
   const warning=rateWarning();
   if(warning)return warn(warning);
   const out=Revisit.hours(b.items[+field('quantitySource').value],field('productivity').value);
   if(!out)return warn('أدخل إنتاجية فني واحد بالساعة، أكبر من صفر.');
   $('#error').hidden=true;field('hours').value=String(out);derived=true;update();field('hours').focus();
 },update);update();guardEdits();
}
// No image estimates. Only suggest one explicit metric rectangle or concrete volume.
// Refuse mixed units, shorthand with missing units, multiple dimensions and negation.
function dimension11(b,k){
 if(b.items?.length||b.roundReview||Guard.assessment(b).level||b.scan?.activeWater||!['area','paint','tile','concrete'].includes(k))return null;
 const text=String(b.note||b.title||'').normalize('NFC').replace(/[٠-٩۰-۹]/g,c=>c.charCodeAt(0)%16).replace(/[٫]/g,'.');
 if(/(?:مم|سم|ملم|سانت|ملي|انش|بوص|قدم|تقريب|غير مؤكد|مبدئي|لا يوجد|ما فيه|خصم|ناقص|بدون|فتحات|نسبة|٪|%|[<>=~±])/i.test(text))return null;
 const count=k==='concrete'?3:2,segment='(\\d{1,4}(?:\\.\\d{1,4})?)';
 const op=String.raw`\s*(?:متر|م|m)?\s*(?:[×xX*]|في)\s*`;
 const rx=new RegExp('(?:^|[\\s:،(])('+Array(count).fill(segment).join(op)+'\\s*(?:متر|م|m))(?=$|[\\s،؛)!.])','gu');
 const matches=[...text.matchAll(rx)];
 if(matches.length!==1)return null;
 const match=matches[0],rest=text.slice(0,match.index)+' '+text.slice(match.index+match[0].length);
 if(/[0-9×*]|(?:^|\s)[xX](?:\s|$)/u.test(rest))return null;
 const [l,w,h]=match.slice(2);
 if(![l,w,...(h?[h]:[])].every(x=>Q.num(x)>0&&Q.num(x)<=1000))return null;
 return {l,w,...(h?{h}:{}),label:match[1]};
}
function specs11(b,k,list){
 if(b.roundReview||Guard.assessment(b).level||!['paint','tile'].includes(k))return [];
 const seen=new Set(),rows=[];
 for(const other of list){
  if(other.site!==b.site||other.id===b.id||other.trashed||other.importedFrom||other.recoveredDraft||other.roundReview)continue;
  for(const q of other.items||[]){
   if(q.kind!==k||!q.name?.trim()||!Q.calc(q).ok||!(Q.num(q.pack)>0)||
    k==='paint'&&(!(Q.num(q.coats)>0)||!(Q.num(q.coverage)>0)))continue;
   const spec=k==='paint'?{name:q.name,coats:q.coats,coverage:q.coverage,pack:q.pack}:{name:q.name,pack:q.pack};
   if(seen.has(JSON.stringify(spec)))continue;
   rows.push({spec,place:other.place});seen.add(JSON.stringify(spec));
   if(rows.length>=8)return rows;
  }
 }
 return rows;
}


function quantities(b,index){
 const suggested=Revisit.measure(b);
 const q=b.items[index]||{kind:suggested.kind,rows:[{}]};
 const edit=index>=0,tools=['رولر صغير','رولر كبير','بروش','قفازات','بوتي'];
 let k=q.kind;
 const byKind=new Map(),priceUnits=new Map(),sizes=[];
 const basis=v=>['paint','tile'].includes(v.kind)||Q.num(v.pack)>0?'للعبوة':'لكل '+materialUnit(v.kind);
 if(q.price!=null)priceUnits.set(k,basis(q));
 function priceWarning(v){
  const from=priceUnits.get(k),to=basis(v);
  return Q.num(v.price)>0&&from&&from!==to?'السعر '+v.price+' كان '+from+' وصار ينحسب '+to+'. تأكّد من وحدة السعر.':'';
 }
 function roomPanel(){
  if(k!=='paint'||typeof Q.room!=='function'||edit)return '';
  return `<details><summary>احسب جدران غرفة دفعة وحدة</summary><div class="split">${numInput('roomL','طول الغرفة (م)')}${numInput('roomW','عرض الغرفة (م)')}${numInput('roomH','ارتفاع الجدار (م)')}${numInput('roomCut','مجموع الفتحات (م²)','0')}</div>
  ${check('roomCeiling','احسب السقف بعد')}${btn('roomMeasures','حوّل الأبعاد إلى قياس','ruler','pale full')}</details>`;
 }
 function shortcuts(){
  if(edit||b.roundReview||Guard.assessment(b).level)return '';
  const m=dimension11(b,k),templates=specs11(b,k,all());
  return roomPanel()+(m?`<section class="advise"><b>في ملاحظتك مقاس بالمتر</b><p><bdi>${E(m.label)}</bdi></p><small>تأكّد إن المقاس يخص الجزء المطلوب، وراجع الأبعاد والخصم قبل الحفظ.</small>${btn('dim11','استخدم القياس المكتوب','ruler','pale full')}</section>`:'')+
   (templates.length?`<details><summary>مواصفات مادة سابقة من نفس الموقع</summary><p class="hint">بعد مطابقة المنتج، انسخ الاسم والعبوة ومواصفات الصبغ فقط. ما ننسخ القياسات ولا الرصيد ولا السعر. راجع النشرة.</p>
   ${templates.map(({spec:s,place},i)=>btn('spec11',[s.name,place, s.pack+(k==='paint'?' لتر':' م²'),k==='paint'?s.coats+' أوجه · '+s.coverage+' م²/لتر':''].filter(Boolean).join(' · '),'copy','outline full',i)).join('')}</details>`:'');
 }
 function row(r={}){
  return `<div class="measure"><div class="row">${input('rowname','',r.name,'اسم الجزء (اختياري)','maxlength="80" aria-label="اسم الجزء"')}${ico('rmrow','حذف الجزء','x')}</div>
  <div class="split">${k!=='count'?numInput('l','الطول (م)',r.l):''}${!['count','length'].includes(k)?numInput('w',k==='paint'?'الارتفاع (م)':'العرض (م)',r.w):''}${k==='concrete'?numInput('h','السماكة (م)',r.h,'0.15'):''}${numInput('n',k==='count'?'العدد':'التكرار',r.n??'1')}${numInput('subtract','خصم إجمالي ('+measured(k)+')',r.subtract,'0')}</div></div>`;
 }
 function settings(src){
  const anyPack=k==='paint'||k==='tile',paint=k==='paint',engine=typeof Q.room==='function';
  return `<div class="split">${paint?numInput('coats','أوجه الصبغ',src.coats??2)+numInput('coverage','تغطية اللتر (م²)',src.coverage??5):''}
  ${anyPack?numInput('pack',paint?'حجم الدرام (لتر)':'مساحة الكرتون (م²)',src.pack??(paint?16:1.44)):engine?numInput('pack','الكمية في العبوة (اختياري)',src.pack):''}
  ${numInput('waste','الهدر (%)',src.waste,'0')}${numInput('stock','المتوفر ('+materialUnit(k)+')',src.stock,'0')}
  ${numInput('price','سعر '+(anyPack?packName(k):engine?'العبوة، أو سعر '+materialUnit(k)+' بلا عبوة':materialUnit(k))+' (ر.ق)',src.price,'اختياري')}</div>
  ${paint?`<small>هالقيم قابلة للتعديل. راجع تغطية المنتج وطريقة الاستخدام قبل حساب احتياجك.</small>
  <details ${src.thinner||src.tools?.length?'open':''}><summary>الثينر والأدوات</summary>
  ${numInput('thinner',engine?'لترات الثينر للخلط':'لترات ثينر لكل درام مستخدم',src.thinner,'0')}
  ${engine?`<div class="split">${numInput('thinnerPer','لترات الصبغ لهالنسبة',String(src.thinnerPer??'').trim()||String(src.pack??'').trim()||16)}${numInput('thinnerPack','حجم عبوة شراء الثينر (لتر)',src.thinnerPack??20)}${numInput('thinnerStock','مخزون الثينر (لتر)',src.thinnerStock,'0')}${numInput('thinnerPrice','سعر عبوة الثينر (ر.ق)',src.thinnerPrice)}</div>`:''}
  <p class="hint">اختياري حسب نشرة المنتج. احسب الخلط على الاستهلاك، واشترِ العبوات حسب النقص.</p>
  <div class="split">${tools.map((z,i)=>check('tool'+i,z,src.tools?.includes(z))).join('')}</div></details>`:''}`;
 }
 const readRows=()=>$$('.measure').map(e=>Object.fromEntries([...e.querySelectorAll('input')].map(x=>[x.name==='rowname'?'name':x.name,x.value.trim()])));
 function read(){
  const item={kind:k,rows:readRows(),tools:tools.filter((z,i)=>field('tool'+i)?.checked)};
  if(edit&&k==="paint"&&q.kind===k&&typeof q.thinnerName==="string")item.thinnerName=q.thinnerName;
  for(const key of ['name','coats','coverage','pack','waste','stock','price','thinner','thinnerPer','thinnerPack','thinnerStock','thinnerPrice'])if(field(key))item[key]=field(key).value.trim();
  return item;
 }
 function refresh(e){
  if(e?.name==='kind'&&e.value!==k){
   const previous=read();
   byKind.set(k,previous);
   k=e.value;
   const cached=byKind.get(k);
   $('#take11').innerHTML=shortcuts();
   if($('#measureNote'))$('#measureNote').hidden=k!==suggested.kind;
   // Carry current dimensions through kinds that hide them. Deductions belong to their own unit.
   const rows=previous.rows.map((r,i)=>{
    sizes[i]={...sizes[i],...r};
    return {...sizes[i],subtract:cached?.rows[i]?.subtract??''};
   });
   $('#rows').innerHTML=rows.map(row).join('');
   $('#options').innerHTML=settings(cached||{});
  }
  const v=read(),r=Q.calc(v);
  if(e?.name==='price'||!priceUnits.has(k)&&v.price)priceUnits.set(k,basis(v));
  $$('.measure [data-a="rmrow"]').forEach(x=>x.hidden=v.rows.length===1);
  const explanation=r.ok&&typeof Q.explain==='function'?Q.explain(v):null;
  const warning=measurementWarning(r);
  $('#result').innerHTML=r.ok?`<div class="row"><strong>المطلوب للشراء</strong><b>${E(order(v,r))}</b></div>
   <p>الصافي ${E(fm(r.net))} ${measured(k)} · الاستهلاك مع الهدر ${E(fm(r.need))} ${r.unit} · المتوفر ${E(fm(r.stock))} ${r.unit} · الناقص ${E(fm(r.buy))} ${r.unit}</p>
   ${r.surplus!=null?`<p>الفائض بعد الاستخدام ${E(fm(r.surplus))} ${r.unit}</p>`:''}
   ${r.thinnerLiters?`<p>${E(thinnerText(r))}${r.thinnerCost!=null?' · '+E(fm(r.thinnerCost))+' ر.ق':''}</p>`:''}
   ${warning?`<p class="alert">${E(warning)}</p>`:''}
   ${priceWarning(v)?`<p class="alert">${E(priceWarning(v))}</p>`:''}
   ${explanation?.ok?`<details><summary>كيف طلع الحساب؟</summary>${explanation.lines.map(l=>'<p>'+E(l.text)+'</p>').join('')}</details>`:''}
   ${r.cost!==null?`<p>قيمة المادة الرئيسية بسعر ${E(v.price)} ر.ق ${basis(v)} · ${E(fm(r.cost))} ر.ق</p>`:''}`:'النتيجة تظهر بعد إكمال القياسات الصحيحة.';
 }
 modal(edit?'تعديل الحصر':'حصر الكميات',`<div class="split">${select('kind','نوع الحصر',Flow.types,k)}${input('name','اسم المادة',q.name,'الاسم أو اللون','maxlength="100"')}</div>
 ${!edit&&suggested.hint?`<div class="hint" id="measureNote">${E(suggested.hint)}</div>`:''}<div id="take11">${shortcuts()}</div><div id="rows">${q.rows.map(row).join('')}</div>
 ${btn('addrow','إضافة جزء','plus','pale full')}<small>الخصم مرّة واحدة من مجموع كل جزء، مثل مساحة الأبواب والشبابيك. اجمع الأجزاء لنفس المادة قبل تقريب العبوات.</small>
 <div id="options">${settings(q)}</div><div class="focus calcresult" id="result" aria-live="polite"></div>`,'حفظ الحصر',async()=>{
  const item=read(),r=Q.calc(item);if(!r.ok)return warn(r.error);if(measurementWarning(r))return warn(measurementWarning(r));
  if(priceWarning(item)&&!confirm(priceWarning(item)+' تحفظ بالسعر الجديد؟'))return;
  const items=b.items.slice();items[edit?index:items.length]=item;
  await replace(log(b,{items},(edit?'تعديل حصر':'إضافة حصر')+' • '+(item.name||Flow.types[k])+' • '+summaryQty(item)));
 },(a,v,el)=>{
 if(a==='roomMeasures'){
  const rows=readRows();
  if(rows.length!==1||['name','l','w','h','subtract'].some(f=>rows[0][f])||Q.num(rows[0].n)!==1)return warn('خلّ صف القياس فاضي أول. ما بنستبدل أبعاد مسجّلة.');
  const cut=field('roomCut').value.trim(),area=cut?Q.num(cut):0;
  if(!Number.isFinite(area)||area<0)return warn('راجع مساحة الفتحات بالمتر المربع.');
  const proposed=Q.room({l:field('roomL').value,w:field('roomW').value,h:field('roomH').value,openings:area?[{area:cut}]:[],ceiling:field('roomCeiling').checked});
  if(!proposed.ok)return warn(proposed.error);
  if(measurementWarning(proposed))return warn(measurementWarning(proposed));
  $('#rows').innerHTML=proposed.rows.map(row).join('');el.closest('details').open=false;
 }
 if(a==='dim11'){
  const m=dimension11(b,k),rows=readRows();
  if(!m||rows.length!==1||['l','w','h'].some(f=>rows[0][f]))return warn('استخدم المقاس المكتوب على صف واحد فاضي عشان ما نستبدل قياسك.');
  for(const key of ['l','w','h'])if(field(key)&&m[key])field(key).value=m[key];
  el.hidden=true;
 }
 if(a==='spec11'){
  const spec=specs11(b,k,all())[+v]?.spec;if(!spec)return;
  if(field('name').value.trim()&&field('name').value.trim()!==spec.name)return warn('راجع اسم المادة الحالي. امسحه إذا تبي تغيّره.');
  for(const [key,val] of Object.entries(spec))if(field(key))field(key).value=val;
  el.closest('details').open=false;
 }
 if(a==='rmrow'&&$$('.measure').length>1){
  const i=$$('.measure').indexOf(el.closest('.measure'));
  sizes.splice(i,1);
  for(const x of byKind.values())x.rows.splice(i,1);
  el.closest('.measure').remove();
 }
 if(a==='addrow'){$('#rows').insertAdjacentHTML('beforeend',row());$('.measure:last-child input').focus()}refresh()},refresh);refresh();
 const snapshot=()=>JSON.stringify([read(),...['roomL','roomW','roomH','roomCut'].map(key=>field(key)?.value)]);
 const initial=snapshot();watchEdit();
 modalAction.allowClose=()=>snapshot()===initial&&byKind.size===0||confirm('تطلع بدون حفظ التغييرات في الحصر؟');
}
