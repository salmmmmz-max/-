'use strict';
const $=s=>document.querySelector(s),$$=s=>Array.from(document.querySelectorAll(s)),app=$('#app'),sheet=$('#sheet');
const E=x=>String(x??'').replace(/[&<>"']/g,z=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[z]));
const paths={
 movie:'M4 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM16 10l6-4v12l-6-4Z',
 home:'M8 5H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3M9 2h6a1 1 0 0 1 1 1v3H8V3a1 1 0 0 1 1-1M7 12l1.5 1.5L11 10m2 2h4M7 17h10',
 site:'M2 21h20M4 21V4l10-2v19m0-13 6 2v11M8 8h2m-2 4h2m-2 4h2m7-2h.1M17 17h.1',
 report:'M5 2h10l5 5v15H5ZM14 2v6h6M9 18v-4m3 4v-8m3 8v-6',
 settings:'M9.6 3 10 1.8h4L15 5l2 .9 3-1 2 3.6-2.2 2.4v2.3L22 16l-2 3.2-3-1-2 1-1 3h-4l-1-3-2-1-3 1-2-3.3 2.2-2.7v-2.5L2 8.5l2-3.4 3 1 2-1ZM16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
 pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 storage:'M3 5c0-4 18-4 18 0S3 9 3 5v14q3 3 10 2M21 5v6M3 12q4 3 11 2m1 4 2.4 2.5L22 15',
 search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
 check:'M4 12l5.5 6L21 6', plus:'M12 4v16M4 12h16',x:'M6 6l12 12M6 18 18 6',down:'m6 9 6 6 6-6',left:'m15 6-6 6 6 6',right:'m9 6 6 6-6 6',
 cal:'M7 2v5m10-5v5M3 10h18M4 5h16l1 1v14l-1 1H4l-1-1V6ZM8 14h1m3 0h1m3 0h.1M8 17h1m3 0h1',
 time:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 6v6l4 2',
 user:'M5 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 paint:'M3 3h14v6H3zM17 6h4v6l-10 2v2m-2 0h4v6H9z',
 water:'M12 2C9 6 4 11 4 15a8 8 0 1 0 16 0c0-4-5-9-8-13ZM8 15q0 3 3 3',
 tile:'m2 8 10-5 10 5-10 5ZM2 12l10 5 10-5M2 16l10 5 10-5M7 5.5l10 5m-10 0 10-5',
 power:'M14 2 4 14h7l-1 8 10-13h-7Z',tool:'M14 7l4-4a6 6 0 0 0-7 8l-8 7 3 3 8-8a6 6 0 0 0 7-7l-4 4Z',
 camera:'M3 6h4l2-3h6l2 3h4a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3l-1-1V7ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 image:'M3 3h18v18H3ZM3 16l5-5 5 5 3-3 5 5M15 8a1 1 0 1 0 2 0 1 1 0 0 0-2 0',
 ruler:'m2 16 14-14 6 6L8 22ZM13 5l3 3M9 9l2 2m-6 2 3 3',
 edit:'m15 5 4 4M3 21l5-1L21 7l-4-4L4 16Z',
 trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
 share:'M5 10H3v11h18V10h-2M12 15V2m-5 5 5-5 5 5',
 download:'M3 16v5h18v-5M12 15V2m-5 8 5 5 5-5',
 copy:'M8 8h13v13H8ZM4 15H3V3h12v1',box:'m2 7 10-5 10 5v11l-10 5-10-5ZM2 7l10 5 10-5m-10 5v11M7 5l10 5',
 compare:'M12 2v20M8 5H3v14h5m8-14h5v14h-5M8 10l-2 2 2 2m8-4 2 2-2 2',
 lab:'M8 3h8m-6 0v7L3 20l1 1h16l1-1-7-10V3M7 15h10',
 flag:'M5 22V4q4-3 8 0t8 0v10q-4 3-8 0t-8 0',
 hist:'M3 5v6h6M3 11a9 9 0 1 1 2 7m7-12v6l4 2',
};
const I=(k,size=21)=>k?`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[k]||paths.tool}"/></svg>`:'';
const btn=(a,t,i='',cl='primary',v='',extra='')=>`<button type="button" class="btn ${cl}" data-a="${a}" data-v="${E(v)}" ${extra}>${I(i)}${E(t)}</button>`;
const ico=(a,t,i,v='')=>btn(a,'',i,'icon',v,`title="${t}" aria-label="${t}"`);
const input=(key,title,val='',ph='',opts='')=>`<label>${title}<input name="${key}" value="${E(val)}" placeholder="${E(ph)}" ${opts}${opts.includes('type="date"')&&!opts.includes('max=')?' max="9999-12-31"':''}></label>`;
const area=(key,title,val='',ph='')=>`<label>${title}<textarea rows="2" maxlength="1400" name="${key}" placeholder="${E(ph)}">${E(val)}</textarea></label>`;
const option=(k,t,sel)=>`<option value="${E(k)}" ${sel===k?'selected':''}>${E(t)}</option>`;
const select=(k,t,ob,sel)=>`<label>${t}<select name="${k}">${Object.entries(ob).map(([a,b])=>option(a,b,sel)).join('')}</select></label>`;
const check=(key,t,on=false)=>`<label class="check"><input type="checkbox" name="${key}" ${on?'checked':''}><span>${t}</span></label>`;
const field=k=>sheet.querySelector('[name="'+k+'"]');
function values(){return Object.fromEntries([...new FormData($('#form')).entries()].map(([k,v])=>[k,typeof v==='string'?v.trim():v]))}
const known={paint:'صبغ',water:'سباكة',tile:'بلاط',power:'كهرباء',site:'إنشاءات',finish:'تشطيبات',ac:'تكييف وتهوية',roof:'أسطح وعزل',civil:'أعمال موقع',tool:'أخرى'};
const blankBook=()=>({entries:[],sites:[],rev:0});
let real=blankBook(),demoBook,activeDemo=false,storageOK=false,offlineOK=false,shellReady=false,storageLimited=false,draft=null;
let tab='home',site='',filter='active',needle='',focusId='',modalAction,modalInput,modalCleanup,toastTimer,busy=false;
const book=()=>activeDemo?demoBook:real;
const all=()=>book().entries.filter(b=>!b.trashed),current=()=>all().find(b=>b.id===focusId),inSite=()=>all().filter(b=>!site||site===b.site);
const uid=()=>crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const norm=s=>String(s||'').trim().toLowerCase().replace(/[أإآ]/g,'ا').replace(/[٠-٩۰-۹]/g,c=>c.charCodeAt(0)%16).replace(/\s+/g,' ');
const today=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const addDay=n=>{const d=new Date();d.setDate(d.getDate()+n);return today(d)};
const df=(t,conf)=>new Date(t).toLocaleDateString('ar-QA-u-nu-latn',conf);
const day=t=>df(t,{day:'numeric',month:'long',year:'numeric'}),when=t=>df(t,{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'});
const due=b=>b.due?.length===11?'راجع السنة · '+b.due:b.due?b.due===today()?'اليوم':b.due===addDay(1)?'بكرة':day(b.due+'T12:00:00'):'';
function toast(msg){const e=$('#toast');e.textContent=msg;e.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>e.hidden=true,3200)}
function warn(msg){if(!sheet.open)return toast(msg);const e=$('#error');e.textContent=msg;e.hidden=false;e.scrollIntoView({block:'nearest'})}
function closeSheet(){modalAction?.removeCopy?.();const redraw=!!modalCleanup;if(modalCleanup)modalCleanup();modalCleanup=modalAction=modalInput=null;sheet.close();sheet.innerHTML='';document.body.classList.remove('modal');if(redraw)render()}
// Opt in only for forms without automatic draft storage. Keep our own
// baseline: WebKit history recovery changes defaultValue on pagehide.
// An interrupted edit is a reference copy only. Never replay a decision,
// an assignment or a measurement against a potentially different revision.
const editPrefix='daftar-interrupted-edit:';
function editCopies(){
 const result=[];
 try{
  for(let i=0;i<sessionStorage.length;i++){
   const key=sessionStorage.key(i);
   if(!key?.startsWith(editPrefix))continue;
   try{
    const copy=JSON.parse(sessionStorage.getItem(key));
    if(typeof copy?.title==='string'&&typeof copy.text==='string')result.push({...copy,key});
   }catch{}
  }
 }catch{}
 return result;
}
function watchEdit(){
 if(activeDemo||!modalAction)return;
 const form=$('#form'),owner=modalAction,b=current();
 const title=[$('#sheetTitle').textContent,b?.site,b?.place,b?.title].filter(Boolean).join(' · ');
 const key=editPrefix+uid();
 const fields=()=>Array.from(form.querySelectorAll('input,select,textarea'))
  .filter(x=>!['file','password','hidden','button','submit'].includes(x.type)&&x.name)
  .map(x=>[x.closest('label')?.firstChild?.textContent?.trim()||x.placeholder||x.name,
   x.type==='checkbox'?(x.checked?'نعم':'لا'):x.tagName==='SELECT'?x.selectedOptions[0]?.textContent||'':x.value]);
 const baseline=JSON.stringify(fields());
 let stored=false;
 owner.removeCopy=()=>{
  if(stored)try{sessionStorage.removeItem(key);stored=false}catch{}
 };
 owner.checkpoint=()=>{
  if(!sheet.open||form!==$('#form')||owner!==modalAction)return;
  const now=fields();
  if(JSON.stringify(now)===baseline)return owner.removeCopy();
  try{
   sessionStorage.setItem(key,JSON.stringify({title,text:now.map(([label,value])=>label+' — '+value).join('\n')}));
   stored=true;
  }catch{warn('تعذّر الاحتفاظ بنص التعديل. انسخه أو احفظه قبل الخروج.')}
 };
}
function editNotices(){
 if(activeDemo)return '';
 const copies=editCopies();
 if(!copies.length)return '';
 return '<div class="alert">نصوص من تعديلات لم يتأكد حفظها. راجعها قبل إدخالها من جديد.'+
  copies.map(c=>btn('readEdit',c.title,'edit','pale full',c.key)).join('')+'</div>';
}
function showEdit(key){
 const copy=editCopies().find(c=>c.key===key);
 if(!copy||activeDemo)return;
 modal('نص التعديل السابق','<b>'+E(copy.title)+'</b><p>للمراجعة فقط. الصور وقرارات الاستلام لا تُسترجع من هذا النص.</p><textarea readonly rows="10" aria-label="نص التعديل">'+E(copy.text)+'</textarea>'+
  btn('forgetEdit','حذف هذه النسخة النصية','trash','quiet full'),'',null,a=>{
   if(a==='forgetEdit'&&confirm('تحذف نص التعديل السابق؟')){
    sessionStorage.removeItem(key);closeSheet();render();
   }
  });
}
function guardEdits(photo=()=>null){
 watchEdit();
 const snapshot=()=>JSON.stringify(values());
 const original=snapshot(),image=photo();
 modalAction.allowClose=()=>snapshot()===original&&photo()===image||confirm('تطلع بدون حفظ التغييرات؟');
}
function modal(title,html,saveText,submitFn,handle,inputFn){
 modalAction={submitFn,handle};modalInput=inputFn;
 sheet.innerHTML=`<form id="form"><div class="sheethead"><h2 id="sheetTitle">${title}</h2>${ico('close','إغلاق','x')}</div>
 <div class="fields">${html}<p class="alert" id="error" role="alert" hidden></p></div>
 ${saveText?`<div class="foot"><button class="btn primary full" type="submit">${E(saveText)}</button></div>`:''}</form>`;
 if(!sheet.open)sheet.showModal();document.body.classList.add('modal');
 sheet.scrollTop=0;
 $('#form').onsubmit=e=>{e.preventDefault();run(async()=>modalAction?.submitFn?.(values()))};
 $('#form').oninput=e=>{if($('#error'))$('#error').hidden=true;modalInput?.(e.target)};
}
function requestClose(){
 if(!busy&&modalAction?.allowClose?.()!==false)closeSheet();
}
// Chromium can send a non-cancelable close request on repeated Escape/Back.
// Decide once, after restoring the same form for that case.
sheet.oncancel=e=>{if(e.cancelable===false)return;e.preventDefault();requestClose()};
sheet.onclose=()=>{
 if(sheet.open||!modalAction||!$('#form'))return;
 sheet.showModal();
 requestClose();
};
async function run(fn){if(busy)return;busy=true;try{await fn()}catch(err){console.error(err);warn(err.name==='QuotaExceededError'?'ما انحفظ التغيير. لا تغطّي العمل قبل حفظ الدليل. صدّر نسخة ووفّر مساحة أولًا.':(err.message||'تعذّر إكمال الخطوة.'))}finally{busy=false}}
async function commit(patch,clear=false,roundChange=null){
 const cur=book(),next={...cur,...patch,rev:cur.rev+1};
 if(activeDemo)demoBook=next;
 else{
  if(!storageOK)throw Error('التخزين المحلي غير متاح. افتح الدفتر في سفاري واسمح بتخزين البيانات.');
  await DB.put(next,cur,clear,null,roundChange);real=next;
  if(clear)draft=null;
  if(cur.rev===0)navigator.storage?.persist?.().catch(()=>{});
 }
}
async function replace(b,msg='تم الحفظ',exit=false){
 await commit({entries:book().entries.map(x=>x.id===b.id?b:x)});
 closeSheet();if(exit)home();else render();if(msg)toast(msg);
}
function log(b,patch,text,photo=''){
 const at=Date.now(),archive=b.roundPhotoLive&&Object.hasOwn(patch,'before')&&patch.before!==b.before;
 // Keep the original round photo on the day it was attached, even after replacement.
 const history=archive?b.history.map((h,i)=>i?h:{...h,photo:b.before}):b.history;
 return {...b,...patch,...(archive?{roundPhotoLive:false}:{}),updated:Math.max(at,b.updated,b.created),history:[...history,{at,text,photo:archive?'':photo}]};
}
let beforeDetail=0;
function home(t='home'){Walk11.reset();beforeDetail=0;tab=t;filter='active';needle='';focusId='';render();window.scrollTo(0,0)}
function openEntry(id){if(!Walk11.returning(id))Walk11.reset();if(!focusId)beforeDetail=window.scrollY;focusId=id;render();window.scrollTo(0,0)}
const tag=b=>`<span class="tag ${b.state}">${Flow.states[b.state]}</span>`;
const glyph=b=>`<span class="glyph ${E(b.kind)}">${b.before?`<img src="${b.before}" alt="">`:I(b.kind,25)}</span>`;
const countState=(ls,s)=>ls.filter(b=>s==='active'?b.state!=='accepted':s==='all'||b.state===s).length;
function leaveAlert(){
 if(activeDemo||!DB.interrupted())return '';
 const copies=DB.copies();
 const buttons=copies.map(({key,slot,record},i)=>{
  const d=record.value;
  const label=key==='draft'?'ملاحظة':'جولة';
  const preview=String(d.title||d.memo||d.rows?.[0]?.title||d.place||d.site||'').slice(0,44);
  return btn('leaveBackup','تصدير '+label+' '+(i+1)+' · '+preview+(record.textOnly?' (نص فقط)':''),'download','pale full',slot);
 }).join('');
 const full=DB.fallback('full:draft')||DB.fallback('full:round')||DB.fallback('full');
 return `<div class="alert" role="alert">آخر تعديل ما تأكّد حفظه. صدّر النسخ قبل إغلاق التبويب.
  ${full?'المساحة ما كفت لآخر تعديل. ارجع للصفحة السابقة وانسخه.':''}${buttons}</div>`;
}
function nav(){
 $('#top').innerHTML=`<div class="wrap toolbar"><button data-a="nav" data-v="home" class="brand"><img width="43" height="43" src="./logo.svg" alt="">دفتر المهندس</button>
 <nav>${Object.entries({home:'المتابعة',site:'المواقع',report:'التقارير'}).map(([k,n])=>btn('nav',n,k,k===tab?'selected':'',k)).join('')}</nav>
 <div class="tools"><button class="saved" aria-label="حالة التخزين" data-a="prefs">${I('storage',19)}<span>${storageOK?'حفظ محلي':'الحفظ متعذّر'}</span></button>${ico('prefs','إعدادات الدفتر','settings')}</div></div>`;
 const missing=activeDemo?0:DB.unreadable(real);
 const dates=activeDemo?'':DB.dateWarning(real,draft,{due:Quick11.savedDue});
 $('#bar').innerHTML=(dates?'<div class="alert" role="alert">'+E(dates)+'</div>':'')+leaveAlert()+editNotices()+(missing?'<div class="alert" role="alert">تعذّرت قراءة '+missing+' من البنود. احتفظنا بمراجعها. القائمة والتقارير والتصدير تشمل المقروء فقط. لا تعتمدها للاستلام. أعد فتح الدفتر.</div>':'')+(activeDemo?`<div class="demo">جولة تجريبية • ما تأثّر على دفترك ${btn('exitDemo','رجوع لدفتري','','small')}</div>`:'')+(!storageOK?'<div class="alert">ما قدرنا نفتح التخزين المحلي. جرّب سفاري قبل ما تسجّل شغلك.</div>':'');
}
function siteSelect(){
 return `<div class="scope">${I('pin',18)}<select aria-label="تحديد الموقع" id="scope">${option('','كل المواقع',site)}${book().sites.map(x=>option(x,x,site)).join('')}</select>${I('down',16)}</div>`;
}
function render(){
 stopThumbnails();
 nav();if(current())detail(current());else if(tab==='home')dashboard();else if(tab==='site')sitesView();else reports();
 if($('#scope'))$('#scope').onchange=e=>{site=e.target.value;needle='';filter='active';render()};
}
const awaitingCover=b=>b.hidden&&['assigned','submitted'].includes(b.state)&&!b.covered&&(!Flow.proofValid(b)||b.state==='submitted'&&b.coverState!=='visible');
const roundFilters={
 attention:['تنبيهات',b=>b.state!=='accepted'&&Guard.assessment(b).level>=2],
 hold:['قبل التغطية',awaitingCover],
 check:['ينتظر التحقّق',b=>b.state!=='accepted'&&(b.scan&&Guard.status(b.scan)==='بانتظار التحقق الميداني'||Flow.missed(b)||b.roundReview)],
 late:['متأخر',b=>b.state!=='accepted'&&b.due&&b.due.length===10&&b.due<today()]
};
function roundBar(list){
 const items=Object.entries(roundFilters).map(([k,[label,fn]])=>[k,label,list.filter(fn).length]).filter(a=>a[2]);
 if(!items.length)return '';
 return `<section class="roundBox"><b>أولويات الجولة</b><div class="roundList">${items.map(([k,label,n])=>`<button data-a="filter" data-v="${k}" aria-pressed="${filter===k}" class="chip roundFilter ${k}"><b>${n}</b> ${label}</button>`).join('')}</div></section>`;
}
function fieldStatus(){
 const note=!storageOK?'التخزين متعذّر':shellReady?'التدوين جاهز بلا نت':'التدوين محلي · الفتح بلا نت غير مؤكّد';
 const scan=offlineOK&&shellReady?'الفحص الكامل منزّل':storageLimited?'الفحص · المساحة غير كافية':'الفحص الكامل غير جاهز';
 return '<span>'+note+'</span><span>'+scan+'</span>';
}
function dashboard(){
 const list=inSite(),has=all().length>0;
 app.innerHTML=`<div class="hero"><img src="./villa.svg" class="villa" alt="">
 <div class="heroContent"><div class="date">${I('cal',18)}${df(Date.now(),{weekday:'long',day:'numeric',month:'long',year:'numeric'})}<bdi class="df-version">D11</bdi></div>
 <h1>${site?E(site):'جولة الموقع'}</h1>
 <div class="quick">${btn('quick11',Quick11.label(),'home','amber')}${!Quick11.hasDraft()?btn('roundPhoto','صوّر بند','camera','ghost'):''}${btn('scanNow','شخّص بصورة','camera','ghost')}</div></div></div>
 <div class="fieldStatus" role="status">${fieldStatus()}</div>
 ${Quick11.foreign()?btn('new','سجّل بند في '+site+' · تبقى مسوّدة '+Quick11.owner(),'plus','pale full'):''}
 ${draft&&!activeDemo?`<div class="panel row soft"><strong>مسوّدة · ${E(draft.site||'بدون موقع')}</strong>${btn('resume11','كمّل التسجيل','edit','small')}${ico('discard','مسح المسوّدة','trash')}</div>`:''}


 ${has||book().sites.length?`<div class="section row"><h2>متابعة البنود</h2>${siteSelect()}${ico('search','بحث في البنود','search')}</div>
 <div id="searchbar" ${needle?'':'hidden'}><input id="search" type="search" aria-label="بحث" value="${E(needle)}" placeholder="ابحث بالموقع أو الملاحظة أو اسم الفني"></div>
 <div id="urgentRow" class="list"></div>
 ${roundBar(list)}
 <div class="chips">${Object.entries({active:'المفتوحة',open:'للمعاينة',assigned:'قيد التنفيذ',submitted:'للاستلام',accepted:'المستلمة',all:'الكل'}).map(([k,t])=>`<button class="chip ${filter===k?'on':''}" data-a="filter" data-v="${k}">${t} <b>${countState(list,k)}</b></button>`).join('')}</div>
 <div class="list" id="entries"></div>`:`<div class="row section"><h2>جرّب جولة ميدانية</h2>${btn('demo','فتح المثال','lab','pale small')}</div>
 <div class="list examples">${demoBook.entries.slice(0,3).map(b=>entryRow(b,true)).join('')}</div>
 <p class="hint center">هذي بنود تجريبية. أول ما تسجّل ملاحظتك، بيظهر دفترك هنا.</p>`}`;
 ($('#urgentRow')||app).insertAdjacentHTML($('#urgentRow')?'afterend':'beforeend',Quick11.panel(list));
 if($('#entries'))refreshRows();
 if($('#search'))$('#search').oninput=e=>{needle=e.target.value;refreshRows()};
}
let thumbnails;
function stopThumbnails(){
 thumbnails?.disconnect();
 thumbnails=null;
}
function entryRow(b,d=false,defer=false){
 const overdue=b.state!=='accepted'&&b.due&&b.due.length===10&&b.due<today(),special=b.hidden&&b.state==='assigned'&&!b.covered&&!Flow.proofValid(b);
 const risk=Guard.assessment(b);
 const highlight=b.state==='accepted'?'':risk.level>=2?risk.label:b.roundReview?'راجع نص الجولة':b.hidden&&b.proof&&!Flow.proofValid(b)?Flow.proofLabel(b)+(b.covered?' · تحقّق بديل':' · لا تغطّي'):awaitingCover(b)?'راجع التغطية':risk.level===1?'إشارة بصرية للمراجعة':Flow.missed(b)?'تحقّق بديل مطلوب':b.scan&&Guard.status(b.scan)==='بانتظار التحقق الميداني'?'بانتظار التحقق':'';
 const action=b.state==='accepted'?(b.alt?'تحقّق بديل':'تم الاستلام'):special?'قبل التغطية':b.reason&&b.state==='assigned'?'راجع للفني':b.state==='submitted'?'راجع الشغل':b.state==='assigned'?(b.task||'تابع التنفيذ'):'عاين البند';
 return `<button class="entry" data-a="${d?'sample':'view'}" data-v="${b.id}">${defer&&b.before?'<span class="glyph"><img alt="" data-thumb></span>':glyph(b)}
 <div class="entrymain">${highlight?`<span class="entryFlag ${risk.level>=2?'severe':''}">${I('flag',14)} ${E(highlight)}</span>`:''}<strong>${E(b.title)}</strong><div class="sub">${I('pin',15)}${E(b.site)} · ${E(b.place||'بدون تحديد')}</div></div>
 <div class="who"><b>${E(b.who||'غير مكلّف')}</b><span>${E(action)}${b.state!=='accepted'&&b.next&&b.next!==action?' · '+E(b.next):''}</span></div><div class="rowend">${tag(b)}${b.due&&b.state!=='accepted'?`<small class="${overdue?'late':''}">${overdue?'متأخر • ':''}${E(due(b))}</small>`:''}</div>${I('left',18)}</button>`;
}
function refreshRows(){
 stopThumbnails();
 const day=today(),query=norm(needle),priority=new Map();
 const rank=b=>{
  if(!priority.has(b))priority.set(b,Guard.priority(b,day));
  return priority.get(b);
 };
 const list=inSite().filter(b=>(roundFilters[filter]?roundFilters[filter][1](b):countState([b],filter))&&
  (!query||norm([b.title,b.site,b.place,b.who,b.note,b.next,b.criterion,b.reason,b.task,b.scan?.confirmed,Guard.sentence(b.scan)].join(' ')).includes(query)))
  .sort((a,b)=>rank(a)-rank(b)||b.updated-a.updated);
 const defer=typeof IntersectionObserver==='function'&&list.length>20;
 const lead=$('#urgentRow');
 if(lead)lead.innerHTML=list.length?entryRow(list[0]):'';
 $('#entries').innerHTML=list.length?list.slice(lead?1:0).map(b=>entryRow(b,false,defer)).join(''):`<div class="empty">${I(needle?'search':'check',30)}${needle?'ما لقينا بند بهالكلمة.':filter==='active'?'ما عندك بنود مفتوحة هنا.':'ما فيه بنود بهالحالة.'}${btn('filter','عرض الكل','','pale small','all')}</div>`;
 if(defer){
  const photos=new Map(list.map(b=>[b.id,b.before]));
  thumbnails=new IntersectionObserver(entries=>{
   for(const {target,isIntersecting} of entries){
    if(!target.isConnected)continue;
    if(isIntersecting)target.src=photos.get(target.closest('button').dataset.v);
    else target.removeAttribute('src');
   }
  },{rootMargin:'400px'});
  for(const img of $$('#entries img[data-thumb]'))thumbnails.observe(img);
 }
}
function sitesView(){
 app.innerHTML=`<div class="section row"><h1>المواقع</h1>${btn('addsite','موقع جديد','plus')}</div><div class="cards">
 ${['',...book().sites].map((x,i)=>{const ls=all().filter(b=>!x||b.site===x);return `<div class="panel"><div class="row"><span class="glyph">${I('site',26)}</span><h3>${E(x||'كل المواقع')}</h3>${x===site?'<span class="tag accepted">محدّد</span>':''}</div>
 <p class="hint">${countState(ls,'active')} مفتوح · ${countState(ls,'submitted')} للاستلام · ${countState(ls,'accepted')} مستلم</p>
 <div class="row">${btn('picksite','فتح الجولة','home','pale',x)}${btn('sitereport','التقرير','report','quiet',x)}${x?ico('rename','تعديل الاسم','edit',x):''}</div></div>`}).join('')}</div>
 <p class="hint">اختيار موقع يثبّت اسمه لكل ملاحظة جديدة إلى أن تغيّره.</p>`;
}
function editSite(prev=''){
 modal(prev?'تعديل الموقع':'إضافة موقع',input('site','اسم الموقع',prev,'مثل فيلا الوكرة','required maxlength="100"'),prev?'حفظ الاسم':'بدء الجولة',async v=>{
  if(!v.site||book().sites.some(s=>s!==prev&&norm(s)===norm(v.site)))return warn('راجع الاسم. قد يكون الموقع موجودًا.');
  if(prev&&book().materials?.events.some(e=>e.siteVariants&&[e,...e.siteVariants].some(v=>v.site===prev)))return warn('تعارض موقع الحركة · راجع النسختين الأصليتين قبل تغيير الاسم.');
  if(prev&&Quick11.sameDraft(prev))return warn('فيه مسوّدة جولة على هالموقع. كمّلها أو غيّر موقعها قبل تعديل الاسم.');
  const sites=prev?book().sites.map(s=>s===prev?v.site:s):[v.site,...book().sites];
  const changes={sites,entries:book().entries.map(b=>b.site===prev?{...b,site:v.site}:b)};
  if(prev&&book().materials)changes.materials=Materials.renameSite(book().materials,prev,v.site);
  if(prev&&!activeDemo&&draft&&draft.site===prev){
   const updated={...draft,site:v.site},next={...real,...changes,rev:real.rev+1};
   await DB.put(next,real,false,updated);real=next;draft=updated;
  }else await commit(changes);
  site=v.site;closeSheet();home();
 });
 guardEdits();
}
