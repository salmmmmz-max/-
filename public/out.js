'use strict';
function fileLink(blob,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;
 (sheet.open?sheet:document.body).append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
async function copyText(str){
 try{await navigator.clipboard.writeText(str);if(sheet.open){const n=$('#copied');if(n)n.textContent='تم النسخ'}else toast('تم النسخ')}
 catch{const el=$('#message');if(el){el.focus();el.select();if(!document.execCommand('copy'))warn('حدّد النص واختر نسخ.')}else warn('النسخ غير متاح.')}
}
async function markedPhoto(b){
 const f=b.scan?.focus;
 if(!b.before||!f)return b.before;
 const img=new Image();img.src=b.before;await img.decode();
 const c=document.createElement('canvas'),w=c.width=img.naturalWidth,h=c.height=img.naturalHeight;
 const ctx=c.getContext('2d');ctx.drawImage(img,0,0);
 const line=Math.max(2,Math.min(w,h)/150);
 for(const [k,color] of [[1.7,'#033939'],[1,'#ffcb63']]){
  ctx.strokeStyle=color;ctx.lineWidth=k*line;
  ctx.strokeRect(f.x*w,f.y*h,f.w*w,f.h*h);
 }
 return c.toDataURL('image/jpeg',.91);
}
function cardText(b){
 const accepted=b.state==='accepted',risk=Guard.assessment(b),flags=Guard.sentence(b.scan);
 const coverage=b.covered&&!b.coverState&&b.covered===b.submitted?'تسجيل آلي سابق للتغطية يحتاج مراجعة':
  b.covered?'تغطّى':b.coverState==='visible'?'مكشوف عند آخر معاينة':'ما تأكدت حالة التغطية';
 const cover=coverage+' · '+Flow.proofLabel(b)+(!accepted&&Flow.missed(b)?' · يلزم تحقّق بديل':'');
 return [accepted?'محضر استلام':'طلب متابعة',b.site+' · '+(b.place||'الموقع العام'),b.title,
  b.roundReview?'مسوّدة تحتاج مراجعة قبل التكليف':'','الحالة — '+Flow.states[b.state],b.who?'المسؤول — '+b.who:'',!accepted&&b.due?'المتابعة — '+(b.due.length===11?'راجع السنة · '+b.due:day(b.due+'T12:00:00')):'',
  'دورة المتابعة — '+b.cycle,
  !accepted&&risk.level>=2?'تنبيه — '+risk.label+' · '+risk.action:'',
  !accepted&&risk.level===1?'إشارة بصرية محتملة تحتاج معاينة مختص':'',
  flags?'ملاحظات الموقع — '+flags:'',
  !accepted&&b.scan&&!flags?Guard.status(b.scan):'',
  !accepted&&b.scan?.activeWater?'ملاحظة ميدانية — تقطير ماي':'',
  b.task?'المطلوب — '+b.task:'',b.criterion?'شرط الاستلام — '+b.criterion:'',
  b.hidden?'فحص قبل التغطية — '+b.point+' · '+cover:'',
  accepted?'تاريخ الاستلام — '+when(b.closed||b.updated):'',
  accepted&&b.inspectionResult?'نتيجة المختص — '+b.inspectionResult:'',
  b.reason&&!accepted?'سبب الإرجاع — '+b.reason:'',
  b.alt?(accepted?'التحقق البديل — ':'مرجع سابق للمراجعة — ')+b.alt+' · '+b.reference:'',b.review,b.quarantineCopy?'نسخة من بند معزول · الكميات للمراجعة فقط، خارج الإجمالي والطلب والصرف.':'',b.items.map(q=>{
   const r=Q.calc(q);
   return [globalThis.Materials?.said?.(q.name||Flow.types[q.kind])||(q.name||Flow.types[q.kind]),order(q,r),thinnerText(r),q.tools?.join('، ')].filter(Boolean).join(' · ');
  }).join('\n'),b.crew?crewText(b.crew):''].filter(Boolean).join('\n');
}
async function shareCard(b){
 const photo=b.state==='accepted'?b.after:await markedPhoto(b);
 const canShare=!!navigator.share;
 modal('بطاقة للمشاركة',`<div class="advise">راجع النص قبل المشاركة. يشمل ملاحظات الاختيار ونتائج الاستلام، ويستثني الأسعار وخانة تفاصيل المعاينة.</div>
 <textarea id="message" rows="9" aria-label="نص البطاقة">${E(cardText(b))}</textarea>${photo?`<div class="row"><img src="${photo}" class="thumb" alt="مرفق">${canShare?check('with',b.scan?.focus&&b.state!=='accepted'?'إرفاق الصورة مع إطار الموضع':'إرفاق الصورة عند المشاركة',false):'<small>تقدر تحفظ الصورة وتنسخ النص كل واحد لحاله.</small>'}</div>`:''}
 <span id="copied" role="status" class="hint"></span><div class="row wrapline">${canShare?btn('systemShare','مشاركة','share'):''}${btn('copy','نسخ النص','copy','pale')}${photo?btn('downloadpic','حفظ الصورة','download','quiet'):''}</div>`,'',null,async a=>{
   const text=$('#message').value;
   if(a==='copy')return copyText(text);
   const pic=photo&&new File([Uint8Array.from(atob(photo.split(',')[1]),x=>x.charCodeAt(0))],'daftar.jpg',{type:'image/jpeg'});
   if(a==='downloadpic')return fileLink(pic,pic.name);
   if(a==='systemShare'){
    let data={text};if(pic&&field('with')?.checked){
      if(!navigator.canShare?.({files:[pic],text}))return warn('مشاركة الصورة مو مدعومة هنا. احفظها وشارك النص لحاله.');
      data.files=[pic]
    }
    try{await navigator.share(data)}catch(e){if(e.name!=='AbortError')warn('تعذّرت المشاركة. تقدر تنسخ النص وتحفظ الصورة.')}
   }
 });
}
let reportMode='all';
const reportList=()=>inSite().filter(b=>reportMode==='all'||(reportMode==='open'?b.state!=='accepted':b.state==='accepted'));
function fieldStats(list){
 const d=Guard.recordStats(list);
 if(!d.total)return '';
 return `<details class="panel gradeTable"><summary>مقارنة الصور بمعاينتك · ${d.total} بند مستلم</summary>
 <p>حسب تقييمك لآخر قراءة قبل التصحيح. تشمل البنود المعروضة، بدون نسخ التعارض المكرّرة.</p>
 ${Object.entries({...Guard.verdicts,held:'توقّف عن الترجيح',unrated:'بدون تقييم'}).map(([v,label])=>`<div class="line"><span>${label}</span><b>${d[v]}</b></div>`).join('')}
 <small>هذا سجل ملاحظاتك على الجهاز. ما يغيّر التدريب وما يعطي نسبة دقّة عامة.</small></details>`;
}
function partialReport(){
 if(typeof DB==='undefined')return '';
 if(book().partialSource)return '<p class="alert">تقرير جزئي · يتضمّن بيانات من نسخة جزئية. راجع الأصول قبل الاعتماد على المجموع.</p>';
 return DB.unreadable(book())?'<p class="alert">تقرير جزئي · البنود المتعذّرة خارج الحصر والإجماليات. لا تعتمد المجموع للطلب أو الاستلام.</p>':'';
}
function reports(){
 let list=reportList(),lines=list.filter(b=>!b.quarantineCopy).flatMap(b=>b.items.map(q=>({b,q,r:Q.calc(q)})));
 const prices=lines.filter(o=>!o.r.warnings?.length&&o.r.cost!=null);
 app.innerHTML=`<div class="section row"><h1>التقارير</h1>${siteSelect()}</div>
 ${partialReport()}${Quick11.panel(inSite(),true)}
 <div class="chips">${Object.entries({all:'كل البنود',open:'المفتوحة',accepted:'المستلمة'}).map(([k,v])=>btn('mode',v,'',reportMode===k?'chip on':'chip',k)).join('')}</div>
 ${list.length?`<div class="panel space"><div class="row reportHeading"><h2>${E(site||'كل المواقع')}</h2>${btn('printList','طباعة أو PDF','report')}</div>
 <p>${list.length} بند · ${countState(list,'submitted')} للاستلام · ${countState(list,'accepted')} مستلم</p>
 <p class="hint">${list.filter(b=>b.state!=='accepted'&&Guard.assessment(b).level>=2).length} تنبيه ميداني · ${list.filter(awaitingCover).length} بانتظار مراجعة التغطية</p>
 <small>يشمل التقرير الصور ونتائج الفحص والحصر وسجل المتابعة. راجع التفاصيل قبل مشاركته.</small></div>
 ${fieldStats(list)}
 <div class="panel space"><h3>${I('box')} الحصر لكل بند</h3>
 ${lines.map(({b,q,r})=>`<div class="line"><div><b>${E(globalThis.Materials?.said?.(q.name||Flow.types[q.kind])||(q.name||Flow.types[q.kind]))}</b> · ${E(order(q,r))}<p class="hint">${E(b.site+' · '+b.place+' · '+b.title)}</p>${!r.warnings?.length&&r.thinnerLiters?`<small>${E(thinnerText(r))}</small>`:''}${q.tools?.length?`<small>${E(q.tools.join('، '))}</small>`:''}</div><b>${!r.warnings?.length&&r.cost!=null?E(fm(r.cost))+' ر.ق':'—'}</b></div>`).join('')||'<p class="hint">أضف حصر من داخل البند عشان يطلع هنا.</p>'}
 ${lines.length?`<div class="line"><b>إجمالي المسعّر (${prices.length} من ${lines.length})</b><b>${fm(prices.reduce((a,l)=>a+l.r.cost,0))} ر.ق</b></div><small>كل حسبة مستقلة. راجع المخزون المشترك قبل الطلب. الإجمالي للمواد الرئيسية المسعّرة فقط.</small>`:''}</div>
 <div class="list">${list.map(b=>entryRow(b)).join('')}</div>`:`<div class="panel empty">${I('report',34)}ما فيه بنود ضمن اختيارك.${btn('nav','الرجوع للمتابعة','','pale','home')}</div>`}`;
}
function roundPhotos(b){
 return b.history.filter(t=>t.text==='صورة إضافية من الجولة'&&t.photo).map(t=>t.photo);
}
async function printBook(list,title){
 if(!list.length)return;
 const paper=$('#paper');
 const marked=new Map();
 for(const b of list)if(b.scan?.focus)marked.set(b,await markedPhoto(b));
 const pics=(img,t)=>img?`<figure><img src="${img}"><figcaption>${t}</figcaption></figure>`:'';
 paper.innerHTML=`${partialReport()}<h2>دفتر المهندس ${activeDemo?'· مثال تجريبي':''}</h2><h1>${E(title||'كل المواقع')}</h1><p>${day(Date.now())} · ${list.length} بند · ${countState(list,'accepted')} مستلم</p>`+
 list.map(b=>`<article><h2>${E(b.title)} · ${Flow.states[b.state]}</h2>
 <b>${E(b.site+' · '+(b.place||'غير محدد'))}</b><p class="pre">${E(cardText(b).split('\n').slice(3).join('\n'))}</p>
 ${b.scan?`<p class="pre">${E(Scan.summary(b.scan))}</p>`:''}
 ${b.scan&&b.state==='accepted'&&Object.hasOwn(Guard.verdicts,b.verdict)?`<p>تقييم المهندس للقراءة · ${E(Guard.verdicts[b.verdict])}</p>`:''}
 ${b.note?`<p>المعاينة — ${E(b.note)}</p>`:''}
 ${Flow.proofPresent(b)?`<p>فحص قبل التغطية — ${E(Flow.proofLabel(b))} · ${E(b.proof.result||'صورة مباشرة')} · ${when(b.proof.at)}</p>`:''}
 <div class="printpics">${pics(marked.get(b)||b.before,b.scan?.focus?'قبل · الموضع المحدد':'قبل')}${pics(Flow.proofPresent(b)?b.proof.photo:'','قبل التغطية')}${pics(b.after,'بعد')}</div>
 ${roundPhotos(b).map((photo,i,list)=>i%2?'':'<div class="printpics">'+pics(photo,'الجولة · صورة إضافية '+(i+1))+pics(list[i+1],'الجولة · صورة إضافية '+(i+2))+'</div>').join('')}
 ${b.quarantineCopy?'<p>نسخة من بند معزول · الكميات للمراجعة فقط وخارج الإجمالي.</p>':''}
 ${b.items.map(q=>`<p><b>${E(globalThis.Materials?.said?.(q.name||Flow.types[q.kind])||(q.name||Flow.types[q.kind]))}</b> — ${E(summaryQty(q))}<br>
 ${Q.calc(q).warnings?.length?'':q.rows.map((r,i)=>E((r.name||'جزء '+(i+1))+' · '+[r.l,r.w,r.h,r.n||1].filter(Boolean).join(' × ')+' − '+(r.subtract||0)+' = '+fm(Q.calc(q).parts[i])+' '+measured(q.kind))).join('<br>')}</p>`).join('')}
 <h3>سجل المتابعة</h3>${b.history.map(t=>`<p>${when(t.at)} · ${E(t.text)}</p>`).join('')}</article>`).join('');
 await Promise.allSettled($$('#paper img').map(x=>x.decode()));window.print();
}
// Keep the original single JSON file. The envelope and each entry/round row
// are written separately, so the photos never have to share one JS string.
function backupCounts({book,round,draft}){
 return [book.entries.length,round?.rows.length??-1,draft?1:0,book.materials?.events.length||0,book.materials?.docs.length||0];
}
function backupBlob(obj){
 const {book,round,...rest}={...obj,book:DB.protectIssues(obj.book)},{entries,...meta}=book;
 Object.assign(rest,DB.backupHeader(book));
 const parts=[JSON.stringify({...rest,counts:backupCounts(obj)}).slice(0,-1)];
 function records(name,fields,rows){
  const prefix=JSON.stringify(fields).slice(0,-1);
  parts.push(',"'+name+'":',prefix,prefix.length>1?',':'',name==='book'?'"entries":[':'"rows":[');
  for(const [i,row] of rows.entries()){
   if(i)parts.push(',');
   parts.push(new Blob([JSON.stringify(row)]));
  }
  parts.push(']}');
 }
 if(round){const {rows,...fields}=round;records('round',fields,rows)}
 else if(round===null)parts.push(',"round":null');
 records('book',meta,entries);
 parts.push('}');
 return new Blob(parts,{type:'application/json'});
}
// Index quoted tokens (keys included) instead of materializing file.text().
// Native JSON.parse checks every token and the entire remaining grammar.
// Indices are generated for ALL strings, so user values cannot spoof a reference.
async function readBackup(file,chunkSize=512*1024){
 const decoder=new TextDecoder('utf-8',{fatal:true}),strings=[],syntax=[];
 let token=null,escaped=false;
 for(let pos=0;pos<file.size;pos+=chunkSize){
  const end=Math.min(pos+chunkSize,file.size);
  const text=decoder.decode(await file.slice(pos,end).arrayBuffer(),{stream:end<file.size});
  let start=0;
  for(let i=0;i<text.length;i++){
   const c=text[i];
   if(escaped){escaped=false;continue}
   if(token!==null&&c==='\\'){escaped=true;continue}
   if(c!=='"')continue;
   if(token===null){
    syntax.push(text.slice(start,i));
    token=[];start=i;
   }else{
    token.push(text.slice(start,i+1));
    syntax.push('"'+strings.length+'"');
    strings.push(JSON.parse(token.join('')));
    token=null;start=i+1;
   }
  }
  (token||syntax).push(text.slice(start));
 }
 if(token!==null)throw Error('Incomplete string');
 const raw=JSON.parse(syntax.join(''),(_,v)=>{
  if(typeof v==='string')return strings[v];
  if(!v||typeof v!=='object'||Array.isArray(v))return v;
  return Object.fromEntries(Object.entries(v).map(([k,x])=>[strings[k],x]));
 });
 if(Object.hasOwn(raw,'counts')&&JSON.stringify(raw.counts)!==JSON.stringify(backupCounts(raw)))throw Error('Incomplete backup');
 return raw;
}
function backup(){
 if(!storageOK||activeDemo)return warn('تعذّر فتح التخزين. لا تصدّر نسخة فاضية.');
 const partial=DB.unreadable(real);
 if(partial&&!confirm('النسخة لن تشمل '+partial+' من البنود المتعذّرة. احتفظ بالأصل. تصدّر نسخة جزئية؟'))return;
 const obj={format:'daftar-field-1',exported:new Date().toISOString(),book:DB.protectIssues(DB.prepare(real)),draft:draft||null,round:Quick11.snapshot().data};
 if(partial)obj.book={...obj.book,partialSource:true};
 Object.assign(obj,DB.backupHeader(obj.book));
 if(!DB.validate(obj))return warn('ما اجتازت بيانات الدفتر فحص النسخة. احتفظ ببيانات الجهاز.');
 const dates=DB.dateWarning(obj.book,obj.draft,obj.round);
 if(dates&&!confirm(dates+' تصدّر النسخة بالقيم الأصلية؟'))return;
 let file;
 try{file=backupBlob(obj)}catch{return warn('تعذّر تجهيز الملف. احتفظ بأصل الدفتر على هذا الجهاز.')}
 if(file.size>256*1024*1024&&!confirm('النسخة كبيرة وقد لا تكفي ذاكرة الجهاز لاسترجاعها. احتفظ بالأصل واختبر الاسترجاع على جهاز منفصل قبل المسح. تتابع التصدير؟'))return;
 const prefix=partial||real.partialSource?'Daftar-partial-':'Daftar-';
 fileLink(file,prefix+(obj.format==='daftar-field-2'?'v2-':'')+today()+'.json');
 if(obj.format==='daftar-field-2')return toast((partial||real.partialSource?'نسخة جزئية · ':'')+'نسخة ٢ · افتحها بإصدار يدعم قيود المخزن والحصر. احتفظ بالأصل.');
 toast(partial||real.partialSource?'نسخة جزئية للبنود المقروءة فقط. احتفظ بالأصل.':'النسخة تشمل الصور والمسودات والمحذوفات. احفظها بمكان خاص.');
}
function restore(raw){
 if(!storageOK||activeDemo)return warn('تعذّر فتح التخزين. استرجع النسخة من دفترك الأساسي.');
 const original=real,prior=draft;
 let p;try{p=DB.plan(raw,original,prior)}catch(e){if(e?.code==='legacy-stock')return warn('توقّف الاسترجاع دون تغيير الدفتر. نسخة قديمة فيها صرف يتجاوز الرصيد ومخزن آخر لنفس المادة. راجع الأصلين وأسماء المواقع قبل الدمج.');return warn('الملف مو نسخة سليمة من دفتر المهندس.')}
 const {conflicts,quarantined,draftMode}=p;
 const held=new Set(quarantined),ordinary=conflicts.filter(b=>!held.has(b));
 const round=Quick11.snapshot(),incoming=raw.round||null;
 const roundMode=!incoming?'none':DB.equal(round.data,incoming)?'same':round.data?'conflict':'restore';
 const names=list=>list.slice(0,5).map(b=>`<p class="hint">${E(b.site)} · ${E(b.title)}${b.trashed?' · في المحذوفات':''}</p>`).join('')+(list.length>5?`<p class="hint">و${list.length-5} غيرها</p>`:'');
 const checks=[...p.additions,...conflicts].filter(b=>b.state==='submitted'&&b.history.at(-1)?.previousClose).length;
 const dates=DB.dateWarning(raw.book,raw.draft,incoming);
 const info=`${raw.format==='daftar-field-2'?'<p>نسخة ٢ · تحفظ قيود المخزن والحصر. احتفظ بالأصل ولا تستخدم إصدارًا قديمًا.</p>':''}${p.partialSource?'<div class="advise">نسخة جزئية · قد ينقص الحصر بعض البنود. راجع الأصل قبل الاعتماد على الإجماليات.</div>':''}${dates?'<div class="advise">'+E(dates)+'</div>':''}${checks?'<div class="advise">'+checks+' استلام سابق يحتاج مراجعة التحقق البديل. حفظنا الأدلة.</div>':''}<p>بنضيف ${p.additions.length} بند و${p.sites.length-original.sites.length} موقع. فيه ${p.same} بند مطابق بنتخطّاه.</p>
 ${p.additions.length?`<details><summary>البنود الجديدة</summary>${names(p.additions)}</details>`:''}
 ${quarantined.length?`<div class="advise"><b>تعارض مع بند معزول · ${quarantined.length}</b>${names(quarantined)}
 <p>ما نقدر نقرأ الأصل. بنحتفظ به وبرقمه وروابط المخزون ونسترجع بقية البيانات.</p>
 ${check('keepIsolated','استرجع البنود المعزولة من الملف كنسخ مستقلة بصورها')}
 <small>لكل نسخة رقم جديد. كمياتها للمراجعة فقط، خارج إجمالي الحصر وطلب المواد والصرف.</small></div>`:''}
 ${ordinary.length?`<div class="advise"><b>${ordinary.length} بند بنفس الرقم ومحتوى مختلف</b>${names(ordinary)}${check('keepBoth','أضف نسخة مستقلة من كل بند مختلف')}<small>هذه النسخ تدخل في إجمالي الحصر إذا فيها كميات.</small></div>`:''}
 ${draftMode==='restore'?'<p>بنرجّع المسوّدة مع صورتها عشان تكمّلها.</p>':draftMode==='same'?'<p>المسوّدة موجودة عندك.</p>':draftMode==='conflict'?`<div class="advise">مسوّدتك الحالية محفوظة. النسخة فيها مسوّدة ثانية لموقع «${E(p.d.site||'مسودات مسترجعة')}».${check('keepDraft','أضف المسوّدة الثانية كبند مفتوح مستقل')}</div>`:''}
 ${roundMode==='restore'?'<p>بنسترجع مسوّدة الجولة وصورها.</p>':roundMode==='same'?'<p>مسوّدة الجولة موجودة عندك.</p>':roundMode==='conflict'?'<div class="advise">فيه مسوّدتين مختلفتين. بنحفظ جولتك الحالية وما بنكتب فوقها. احتفظ بملف النسخة حتى تكمّل الحالية، ثم استرجع الثانية.</div>':''}
 ${p.questions?.length?`<div class="alert"><b>تحتاج الحركات إلى تحديد المخزن</b><p>الحركات المسجّلة تُظهر عجزًا في المخزن. إذا تحقّقت من أن الحركات تخصّ مخزنًا واحدًا فاختره عند إتاحة الخيار ثم أعد الجرد. اترك الاختيار فارغًا لتعليق المادة في كل المخازن المحتملة. إذا راجعت الأصلين وحدّدت الموقع الآخر، اختره ليقتصر التعليق على الموقعين. لن ننقل أي حركة.</p>${p.questions.map((q,i)=>select('reviewSite'+i,E('المخزن الآخر محل التعارض · '+(q.type==='adjust'?'نقص جرد':q.type==='return-supplier'?'مرتجع للمورّد':'صرف')+' '+q.qty+' · '+Materials.parseKey(q.key).name+' · '+q.site),Object.fromEntries([['','تعليق جميع الاحتمالات'],...(q.parallel?[[q.site,'نفس المخزن بعد التحقق · '+q.site+' · يلزم جرد']]:[]),...q.candidates.map(s=>[s,s])]),'')).join('')}</div>`:''}
 ${p.stock.siteConflicts?.length?`<div class="alert"><b>تعارض موقع الحركة</b><p>بنحفظ السجلين ونوقف الصرف والطلب للمادة في الموقعين. احتفظ بالأصلين. إذا تأكدت أنه مخزن واحد، ألغِ الدمج ووحّد الاسم في الأصلين قبل الاسترجاع. الجرد وحده لا يحل اختلاف الموقع.</p>${p.stock.siteConflicts.map(row=>'<p>'+E(row.join(' ↔ '))+'</p>').join('')}</div>`:''}
 ${p.stock.recounts?.length?`<div class="alert"><b>تعارض جرد · يلزم عدّ فعلي جديد</b><p>بنحفظ الحركات ونعلّق الرصيد عند عجز الصرف أو اختلاف الجرد. الصرف والطلب متوقفان لهذه المادة حتى تسجّل الجرد من المخزن.</p>${p.stock.recounts.map(x=>'<p>'+E(x.site+' · '+Materials.parseKey(x.key).name)+'</p>').join('')}</div>`:''}
 ${p.stock.added-(p.stock.waiting||0)>0?`<p>بنضيف ${p.stock.added-(p.stock.waiting||0)} من حركات المخزن والطلبات المعتمدة.</p>`:''}${p.stock.waiting?`<div class="advise">${p.stock.waiting} حركة مخزن في النسخة تخالف سجلك. رصيدك ما يتغيّر، وبتلقاها في شاشة المخزن تقرّر عليها.</div>`:''}${p.stock.conflicts.length>(p.stock.decisions?.length||0)?'<div class="advise">فيه سجلات مخزن مختلفة عن اللي عندك. سجلك يبقى مثل ما هو.</div>':''}
 <small>بنحتفظ بكل شغلك الحالي.</small>`;
 modal('مراجعة الاسترجاع',info,'دمج النسخة',async v=>{
  if(real!==original||draft!==prior||!storageOK||activeDemo)return warn('تغيّرت بيانات الدفتر. افتح النسخة من جديد.');
  if(p.questions?.length)p=DB.plan(raw,original,prior,p.questions.map((_,i)=>v['reviewSite'+i]));
  const {next,recover,count,changed}=DB.merge(original,p,!!v.keepBoth,!!v.keepDraft,uid,Date.now(),!!v.keepIsolated);
  const change=roundMode==='restore'?{rev:round.rev,data:incoming}:null;
  if(change&&!DB.equal(Quick11.snapshot(),round))return warn('تغيّرت الجولة. افتح ملف النسخة من جديد.');
  if(changed||change){
   await DB.put(next,original,false,recover,change);
   if(change)Quick11.adopt(change);
   real=next;if(recover)draft=recover;
   if(!original.rev)navigator.storage?.persist?.().catch(()=>{});
  }
  site='';closeSheet();home();toast(change?'رجعنا مسوّدة الجولة وصورها.':changed?'تم الدمج · أضفنا '+count+' بند'+(recover?' ورجّعنا المسوّدة':''):'ما تغيّر شي في دفترك.');
 });
}
function offlineStatus(){
 const base=shellReady?'التدوين والحصر جاهزين بدون نت.':'فتح الدفتر بدون نت ما تأكّد على هالجهاز.';
 return base+' '+(offlineOK?'الفحص المحلي الكامل جاهز.':storageLimited?'المساحة ما كفت للفحص الكامل.':'الفحص المحلي الكامل غير جاهز؛ افتح الدفتر مع اتصال أول مرة.');
}
function prefs(){
 const trash=real.entries.filter(b=>b.trashed);
 modal('إعدادات الدفتر',`<h3>${I('storage')} البيانات على جهازك</h3><p class="hint">صورك وبنودك تُحفظ في هالمتصفح. صدّر نسخة بعد الجولة وقبل مسح بيانات التصفح أو تغيير الجهاز. ملف النسخة يشمل الصور ومسودّتي الملاحظة والجولة والمحذوفات. احفظ الملف بمكان خاص.</p>
 <div class="advise" id="offstatus">${offlineStatus()}</div>
 ${activeDemo?btn('exitDemo','الرجوع لدفتري','','primary'):`<div class="split">${btn('backup','تصدير نسخة','download','primary')}${btn('restore','استرجاع','hist','pale')}</div><input id="importer" type="file" accept="application/json,.json" hidden>
 <details><summary>المحذوفات (${trash.length})</summary>${trash.map(b=>`<div class="line">${E(b.title)} · ${E(b.site)} ${btn('undo','استرجاع','hist','pale small',b.id)}</div>`).join('')||'<p>ما فيه محذوفات.</p>'}</details>
 ${btn('demo','جرّب جولة على بيانات منفصلة','lab','pale')}`}
 <details class="q11guide"><summary>وش تختصر لك الجولة السريعة؟</summary>
 <h3>من الجوال للتكليف</h3>
 <p>اختر الموقع مرّة واكتب الملاحظات تحت بعض. خلّ المكان أول السطر، وبعده نقطتين ووصف اللي شفته.</p>
 <blockquote>المجلس: تقشر صبغ الجدار ٤ × ٣ م<br>الصالة: بلاطة مكسورة<br>حمام الضيوف: تسريب تحت المغسلة</blockquote>
 <p>اضغط «قسّم الملاحظات» وراجع المكان والتخصص. لو تكرر العيب في غرفة ثانية، انسخ الوصف وحدّد مكانها وأرفق صورتها. بيفضّل الدفتر الاحتفاظ بالبند المشكوك فيه كمسوّدة لين تراجعه.</p>
 <h3>وقت الجولة</h3>
 <p>«المسار» يجمع فحوص كل مكان. سمّ الغرفة بنفس الطريقة في كل جولة. التحذير على بند واحد يستبعد المكان المطابق من المسار العادي والتوزيع الجماعي. غياب التنبيه ما يثبت إن المكان آمن.</p>
 <h3>الكميات وطلب المواد</h3>
 <p>افتح الحصر داخل البند. لو كتبت أبعاد مستطيل واحد بالمتر، تقدر تنقلها بعد التحقق. اجمع المواد في «المواد» بعد تأكيد التطابق والمخزون. السعر والتقدير للمراجعة.</p>
 <h3>نهاية الدوام</h3>
 <p>من «اليومية» راجع أحداث اليوم وأدلة الفحص. النظام يعرض تنبيهات اللحظة بشكل منفصل. التصدير والمشاركة يدويين. ما يُغني الدفتر عن مستندات المشروع المعتمدة.</p>
 <a rel="noopener noreferrer" target="_blank" href="https://www.ashghal.gov.qa/en/Tenders/TenderBriefDocuments/ITC-023-Scope%20of%20services.pdf#page=37">مثال من أشغال قطر على سجلات الإشراف · ص ٣٧</a>
 </details>
 ${Scan.catalog()}
 <details><summary>حدود التشخيص ونتائج التجربة</summary>

 <h3>التكبير التلقائي · <bdi>D10</bdi></h3>
 <p>إذا احتاجت قراءة السطح تفاصيل أكثر، يختار الدفتر حتى جزأين من نفس الصورة ويعيد فحصهما على جهازك. اضغط على الصورة المصغّرة لمراجعة موضعها. الإطار يحدّد منطقة الفحص فقط. ممكن يفوّت العيب أو يخلط بين الشقوق وفواصل البناء.</p>
 <div class="advise"><b>تجربة الإصدار على ٤٨ صورة جديدة</b>
 <p>من ٤٠ صورة عطل، طابق الاسم الأول في ٢٨ بعد ما كان ٢٧ في <bdi>D9.1</bdi>. تحسّن التقشّر من ٨ إلى ٩ من ١٤. ظلت التشققات ٧ من ١٠. في الخليج أصاب ٨ من ١٤، منها حالتين من ٣ في قطر، في النسختين.</p>
 <p>فحص تفاصيل ١٧ صورة، وأضاف ٣ إطارات متوافقة. ما قسنا دقة الحدود. وسيط وقت الفحص على كروم ارتفع من ٠٫٥٨ إلى ٠٫٩٣ ثانية. ما اختبرناه على آيفون فعلي.</p>
 <p>ما سمّى عيب في صور المقارنة الثمان. ظهر تنبيه في ٥ من ٦ حالات مستهدفة، وفاته سقف متضرّر في قطر. لا تعتمد على غياب التنبيه لإثبات السلامة.</p></div>
 <details><summary>الاختبار السابق · <bdi>D9.1</bdi></summary><p>دخلت صور هالاختبار لاحقًا في تدريب D10. الأرقام هنا تخص النسخة السابقة.</p>
 <p>من مكان آمن، خذ صورة فيها العيب وجزء من السطح حوله. الدفتر يفحص الصورة محليًا. إذا كانت اللقطة بعيدة، اضغط على مكان العيب فيها لفحصه لحاله. الإطار تقريبي، والعلامة المرافقة احتمال يحتاج تحقق.</p>
 <div class="advise"><b>مقارنة على ٢٣٤ صورة منشورة</b>
 <p>طابق الاسم الأول ١١٧ من ١٧٨ صورة عطل، مقابل ١١٢ في <bdi>D8</bdi>. التردّد محسوب ضمن الأخطاء. سمّى عيبًا في ٣ من ٥٦ صورة مقارنة في الإصدارين. ما نضمن نفس النسبة على صورك.</p>
 <p>في الخليج طابق ٣ من ٢٤ عطلًا، منها حالة من ٤ في قطر. كثرت صور المباني القديمة واللقطات الواسعة. استخدمه كملاحظة أولية، وتحقّق ميدانيًا من التشخيص.</p></div>
 <div class="df-study"><div><b>العلامة</b><bdi>D8</bdi><bdi>D9.1</bdi></div><div><span>تقشّر الصبغ</span><bdi>49/78</bdi><bdi>53/78</bdi></div><div><span>تشقّق</span><bdi>26/42</bdi><bdi>26/42</bdi></div><div><span>أثر رطوبة</span><bdi>13/25</bdi><bdi>13/25</bdi></div><div><span>شبه عفن</span><bdi>9/14</bdi><bdi>10/14</bdi></div><div><span>تفتّت الخرسانة</span><bdi>9/9</bdi><bdi>9/9</bdi></div><div><span>أملاح ظاهرة</span><bdi>6/7</bdi><bdi>6/7</bdi></div><div><span>صدأ محتمل</span><bdi>0/2</bdi><bdi>0/2</bdi></div><div><span>تلف سقف</span><bdi>0/1</bdi><bdi>0/1</bdi></div></div>
 <p>التنبيه مستقل عن الاسم. ظهر في ٩ من ١٠ حالات مستهدفة، وفاته سقف متضرّر. ظهر في ٦ صور مقارنة من ٥٦. غياب التنبيه ما يعني إن الموقع آمن.</p>
 <p>من ٢٢ صورة متعددة العلامات طابق الدفتر علامتين في ٤ فقط. الاختبار بالمتصفح على صور من الويب. ما جرّبناه على آيفون فعلي.</p>
 </details><details><summary>اختبار النسخة الوسيطة · D9</summary>
 <p>على ٣٣٧ صورة طابق الاسم في ١٥٩ من ٢٣٧ عطلًا مقابل ١٥٥ في الإصدار السابق. التقط علامتين في ٢٣ من ٦٢ مقابل ١١. هالصور دخلت تدريب فحص الأسطح لاحقًا، عشان كذا اختبرناه على صور ثانية.</p>
 <p>طابق التعشيش في ١٣ من ١٣ بالنسختين. ما توفّرت صور تعشيش جديدة في الاختبار الأخير.</p></details>
 <p>تقدر تعلّم الدفتر من نتائج معايناتك المحفوظة على جهازك. تظهر لك الحالات المشابهة للمقارنة، وتبقى تنبيهات الصورة الحالية مستقلة.</p>
 <h3>أداء الصور الخليجية · <bdi>D6</bdi></h3>
 <p class="hint">صوّر العيب من مكان آمن. الدفتر يقترح العلامة الظاهرة من الصورة وحدها، وقد يخطئ أو يعطيك تنبيهًا إضافيًا. تأكيد السبب يحتاج معاينة.</p>
 <div class="advise"><b>اختبار مستقل بعد آخر تعديل</b>
 <p>من 34 صورة عطل، أصاب الدفتر في 24 بعد ما كان يصيب في 10. أخطأ في 6 وما حسم 4.</p>
 <small>من 20 صورة بدون تلف واضح، زادت الإنذارات الغلط من 3 إلى 4. الإنذار الزايد كان تعشيشًا محتملاً.</small></div>
 <div class="df-study"><div><b>العلامة</b><bdi>D5</bdi><bdi>D6</bdi></div><div><span>تقشّر الصبغ</span><bdi>0/7</bdi><bdi>5/7</bdi></div><div><span>تجمّع المياه</span><bdi>5/17</bdi><bdi>13/17</bdi></div><div><span>ضرر سقف</span><bdi>5/8</bdi><bdi>5/8</bdi></div><div><span>تلف رصف</span><bdi>0/1</bdi><bdi>1/1</bdi></div><div><span>شبه عفن</span><bdi>0/1</bdi><bdi>0/1</bdi></div></div>
 <p class="hint">صور التقشّر الخمس اللي عرفها الدفتر معها تحذير إضافي يحتاج مراجعة. نصف حالات هالدفعة تجمّع مياه. الأرقام تخص هالصور فقط.</p>
 <details><summary>دفعة التطوير الخليجية · 92 صورة</summary>
 <p class="hint">في التجربة الأولى أصاب الإصدار الجديد في 23 من 52. بعد مراجعة الخلط بين التقشّر وتفتّت الخرسانة، صار الصحيح 25. الدفتر السابق أصاب في 9. كل إصدار صنّف صورة واحدة غلط من 40 صورة مقارنة.</p>
 <div class="df-study"><div><b>العلامة</b><bdi>D5</bdi><bdi>D6</bdi></div><div><span>تقشّر الصبغ</span><bdi>0/16</bdi><bdi>10/16</bdi></div><div><span>تجمّع المياه</span><bdi>2/11</bdi><bdi>6/11</bdi></div><div><span>ضرر السقف</span><bdi>3/7</bdi><bdi>4/7</bdi></div><div><span>تفتّت الخرسانة</span><bdi>1/5</bdi><bdi>1/5</bdi></div><div><span>تلف رصف</span><bdi>0/4</bdi><bdi>1/4</bdi></div><div><span>أثر رطوبة</span><bdi>0/3</bdi><bdi>0/3</bdi></div><div><span>شبه عفن</span><bdi>0/3</bdi><bdi>0/3</bdi></div><div><span>تلف أسفلت</span><bdi>3/3</bdi><bdi>3/3</bdi></div></div>
 <p class="hint">في قطر وحدها، من هالدفعة، تحسّنت النتيجة من 6 إلى 11 من أصل 18. ما ظهر إنذار غلط في 24 صورة مقارنة.</p></details>
 <details><summary>حدود التعرّف على التعشيش</summary><p class="hint">في عيّنة مساندة غير موثّقة كلها بالخليج، كل إصدار عرف 11 من 13. ما عندنا صور اختبار كافية بمكان موثّق لقياس التعشيش في قطر. لا تعتمد على التصنيف وحده.</p></details>
 <p class="hint">درّبنا التحديث بملامح من 944 صورة، بينها 83 صورة جديدة مرتبطة بمواقع خليجية. غيرنا قواعد الدمج بعد الدفعة الأولى وثبّتناها قبل اختبار 54 صورة ثانية. المصدر يدل على موقع التصوير وقد تتشابه بعض المشاهد. جرّبنا الصور الثابتة في كروم، بدون تحديد العيب أو الجزء، وما قسنا التصوير الميداني بالآيفون.</p>
 <details><summary>اختبار سابق · <bdi>D5</bdi></summary>
 <p class="hint">فحصنا 430 صورة بالنسختين من 391 موقع ويب بمتصفّح كروم. ما دخلنا اسم العيب أو حدّدنا مكانه. عدد الإجابات الصحيحة من مجموع صور كل عيب ظاهر أدناه.</p>
 <div class="advise"><b>الأعطال الـ12 اللي شملها التدريب الجديد</b>
 <p>ارتفع التعرّف الصحيح من <bdi>67.7%</bdi> إلى <bdi>79.5%</bdi> على 303 صورة.</p>
 <small>التحديث أصاب في 241، وأخطأ في 36، وما حسم في 26. صحّح 36 حالة، واحتفظ بكل الحالات اللي عرفها الإصدار السابق.</small></div>
 <div class="df-study"><div><b>العلامة</b><bdi>D4</bdi><bdi>D5</bdi></div><div><span>تشقّق الجدار</span><bdi>28/35</bdi><bdi>33/35</bdi></div><div><span>أثر رطوبة</span><bdi>16/18</bdi><bdi>17/18</bdi></div><div><span>شبه عفن</span><bdi>12/20</bdi><bdi>15/20</bdi></div><div><span>تقشّر صبغ</span><bdi>8/19</bdi><bdi>9/19</bdi></div><div><span>تلف أسفلت</span><bdi>18/18</bdi><bdi>18/18</bdi></div><div><span>كسر بلاط</span><bdi>13/29</bdi><bdi>21/29</bdi></div><div><span>ضرر سقف</span><bdi>19/32</bdi><bdi>23/32</bdi></div><div><span>صدأ</span><bdi>31/40</bdi><bdi>35/40</bdi></div><div><span>ترسّبات بيضا</span><bdi>27/42</bdi><bdi>34/42</bdi></div><div><span>تعشيش</span><bdi>10/16</bdi><bdi>11/16</bdi></div><div><span>تجمّع ماي</span><bdi>8/11</bdi><bdi>8/11</bdi></div><div><span>تفتّت خرسانة</span><bdi>15/23</bdi><bdi>17/23</bdi></div></div>
 <p class="hint">راجعنا فئتين من الاختبار السابق على صور جديدة. هذي نتائج مستقلة عن مجموع الـ12.</p>
 <div class="df-study"><div><b>العلامة</b><bdi>D4</bdi><bdi>D5</bdi></div><div><span>أثر حراري</span><bdi>22/22</bdi><bdi>22/22</bdi></div><div><span>كسر زجاج</span><bdi>17/21</bdi><bdi>17/21</bdi></div></div>
 <p class="hint">من 84 صورة بلا عيب واضح كان عدد التصنيفات الخاطئة كتلف <bdi>5</bdi> في الإصدار السابق و<bdi>6</bdi> في الجديد. نحسب هنا النتيجة الرئيسية للصورة.</p>
 <p class="hint">أعطينا كل صورة وصفًا مرجعيًا واحدًا بحسب اللي يبان فيها. استخدمنا 321 صورة جديدة للتدريب من مواقع منفصلة ومعها ملامح قديمة. العينات صغيرة، والنتيجة ما تقيس الفيديو أو التصوير الفعلي بالآيفون. يصعب الجزم بالسبب أو السلامة من الصورة.</p>
 <h3>تحقّق مستقل بعد التعديل</h3>
 <p class="hint">راجعنا أخطاء الدفعة الأولى. المحاولة الأولى عرفت 244 من 303 ورفعت الإنذارات الغلط إلى 15 من 84. أضفنا فحصًا يستخدم 129 صورة تدريب إضافية، والأرقام فوق تبيّن النتيجة بعد التعديل.</p>
 <p class="hint">جرّبنا الدفتر بعدها على 129 صورة جديدة مستقلة. في عينة من ست فئات حدّد العيب الصح في 49 من 57 مقابل 42 سابقًا. عدد الإنذارات الخاطئة على صور المقارنة كان 2 من 72 سابقًا وصار 2 من 72.</p>
 </details><details><summary>تجربة سابقة · <bdi>D4</bdi></summary>
 <p class="hint">إذا رجّح الفحص وجود مقبس أو زجاج أو أثر تلف فيهما، يقدر يكبّر جزأين تلقائيًا ويعيد تحليلهما. تقدر تشوف الإطارين بعد الفحص. ما يلزمك تحدّد مكان العطل.</p>
 <p class="hint">جرّبنا الإصدارين على نفس 175 صورة منشورة من 159 موقع ويب، بدون تحديد العطل أو مكانه. درّبنا التحديث على 213 صورة من مواقع منفصلة مع ملامح من النموذج السابق. اعتمدنا الوصف الظاهر بالصور.</p>
 <div class="df-study">
 <div><b>نتائج الصور</b><bdi>D3</bdi><bdi>D4</bdi></div>
 <div><span>أثر حراري</span><bdi>21/27</bdi><bdi>25/27</bdi></div>
 <div><span>كسر زجاج</span><bdi>39/54</bdi><bdi>49/54</bdi></div>
 <div><b>صح في الفئتين</b><bdi>74.1%</bdi><bdi>91.4%</bdi></div>
 <div><span>إنذار غلط</span><bdi>1/94</bdi><bdi>2/94</bdi></div>
 </div>
 <p class="hint">من 81 صورة تلف، صحّحنا 14 حالة وفاتتنا 7. أخطأ الدفتر في 3 وتوقّف عن الحسم في 4. ومن 94 صورة مقارنة، أعطى إنذار حرارة على مقبس وإنذار كسر على شباك.</p>
 <p class="hint">هالاختبار في كروم للصور الثابتة ولنوعين من التلف فقط. ما يقيس باقي الأعطال أو الفيديو أو الأداء الميداني على الآيفون. الصورة ما تثبت سبب التلف ولا سلامة المكان.</p>
 <details><summary>وش حدود هالنسب؟</summary>
 <p class="hint">نطاق ويلسون التقريبي عند 95٪ للتعرّف الصحيح في هالعينة <bdi>${Expert.interval(74,81).join('–')}%</bdi> وللإنذارات الغلط <bdi>${Expert.interval(2,94).join('–')}%</bdi>. كل نطاق يخص نسبة وحدة. الصور قد تتشابه في المشهد أو المصدر، وهذا يحدّ من افتراض استقلالها. عينتنا ما تمثّل كل المواقع.</p>
 <a href="https://www.itl.nist.gov/div898/handbook/prc/section2/prc241.htm" target="_blank" rel="noopener">طريقة حساب النطاق · NIST</a></details>
 </details><details><summary>اختبار سابق مستقل · <bdi>D3</bdi></summary>
 <p class="hint">فحص الجهاز يقرأ الصورة كاملة وتفاصيلها قبل أي سؤال. يتعرّف على 14 علامة تلف و22 عنصر أو مشهد، ومعه فئتان للصور العامة وخارج النطاق.</p>
 <p class="hint">اختبرنا الإصدارين على نفس 228 صورة منشورة من 192 موقع ويب في كروم، بدون تحديد العطل أو قصّ مكانه. فصلنا مواقع الاختبار عن مواقع صور التدريب الجديدة البالغ عددها 441. استخدمنا أيضًا ملامح 1493 صورة من النموذج السابق.</p>
 <p class="hint">من 134 صورة عطل، سمّى الجهاز العلامة صح في 108 بدل 95، وأخطأ في 10 وتوقّف في 16. ومن 94 صورة للمقارنة، أبلغ عن عطل في 3 بدل 10. مع اشتراط اتفاق الرأيين أصاب في 99 من صور العطل وأخطأ في 5 وتوقّف في 30.</p>
 <p class="hint">فاته الأثر الحراري في صورتين من 17، وسمّى تجمّع الماي صح في 6 من 9. النتائج تخص هالصور، وبعض الفئات عيّنتها صغيرة. ما اختبرناه ميدانيًا على الآيفون. ما نقدر نجزم بسبب العطل أو سلامة القطعة من الصورة.</p>
 </details><p class="hint">أول تحميل كامل نحو ١٢٩ ميجابايت. الرأي المتصل يستخدم ملامح النموذج الأول فقط. بموافقتك يرسل 768 رقم لخادم الدفتر للرأي الثاني. ما فيه إرسال تلقائي لكلود أو ChatGPT.</p>
 <a href="./vision/about.txt" target="_blank" rel="noopener">مصادر النماذج والتراخيص</a></details>
 ${Scan.refs()}
 <details><summary>كيف أستخدمه على الآيفون؟</summary><p class="hint">افتح الرابط في سفاري، اختر مشاركة ثم إضافة إلى الشاشة الرئيسية وفتح كتطبيق ويب. افتح الأيقونة أول مرة مع النت قبل إدخال شغلك. إذا بدأت من المتصفح صدّر بياناتك أولًا ثم استرجعها من الأيقونة.</p>
 <a href="https://support.apple.com/ar-qa/guide/iphone/iph42ab2f3a7/ios" target="_blank" rel="noopener">دليل آبل</a></details>`,'',null,(a,v)=>{
  if(a==='backup')backup();
  if(a==='restore')$('#importer').click();
  if(a==='undo')return replace(log(real.entries.find(b=>b.id===v),{trashed:false},'استرجاع من المحذوفات'),'رجع البند للدفتر',true);
  if(a==='demo'||a==='exitDemo'){closeSheet();toggleDemo(a==='demo')}
 });
 if($('#importer'))$('#importer').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  try{restore(await readBackup(f))}catch{warn('تعذّرت قراءة النسخة كاملة. لم تُسترجع بيانات. احتفظ بالأصل وتحقق من الملف ومساحة الجهاز.')}
 };
}
