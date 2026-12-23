'use strict';
function sample(){
 const t=Date.now()-3600000,site='فيلا الوكرة';
 const a=Flow.fresh({id:'sample-paint',site,title:'تقشّر صبغ السقف',place:'مجلس الضيوف',kind:'paint',due:today(),note:'فيه أثر رطوبة بجانب فتحة التكييف. السبب للحين غير مؤكّد.',next:'متابعة فحص التكييف'},t);
 a.items=[{kind:'paint',name:'صبغ السقف',rows:[{l:'6',w:'5',n:'1',name:'السقف'}],coats:'2',coverage:'5',pack:'16',waste:'10',price:'175',tools:['رولر كبير','بروش']}];
 a.crew={hours:'6',workers:'2',fixed:'4',day:'8'};
 const b=Flow.move(Flow.fresh({id:'sample-water',site,title:'تسريب عند المغسلة',place:'الدور الأول · الحمام',kind:'water'},t),
 {type:'assign',who:'فني السباكة',hidden:true,point:'فحص الوصلة قبل إغلاق الجدار',criterion:'تأكيد زوال التسريب وتوثيق الفحص',due:addDay(1)},t+13000).item;
 const c=Flow.move(Flow.move(Flow.fresh({id:'sample-tile',site,title:'استبدال البلاط المكسور',place:'المدخل الرئيسي',kind:'tile'},t),
 {type:'assign',who:'فني البلاط',criterion:'مطابقة اللون وسلامة الحواف واستواء البلاط',due:today()},t+23000).item,{type:'submit'},t+37000).item;
 c.items=[{kind:'count',name:'بلاط المدخل',rows:[{n:'4'}],price:'18'}];
 const issue=Flow.fresh({id:'sample-socket',site,title:'اسوداد على مقبس',place:'المطبخ · خلف الباب',kind:'power',due:today(),note:'فيه ريحة احتراق عند المقبس. هذي ملاحظة تجريبية.'},t+39000);
 const d=Flow.fresh({id:'sample-hall',site,title:'تقشّر صبغ عند المدخل',place:'ممر الضيوف',kind:'paint',due:today()},t+41000);
 d.items=[{...a.items[0],rows:[{l:'3',w:'2',n:'1',name:'سقف الممر'}]}];
 return {rev:0,entries:[issue,b,c,a,d],sites:[site]};
}
let prevSite='';
function toggleDemo(on,id){
 if(on&&!activeDemo)prevSite=site;
 activeDemo=on;site=on?'':prevSite;reportMode='all';home();
 if(id)openEntry(id);
}
function discard(){confirmAction('حذف المسوّدة','بتنمسح مسوّدة الملاحظة مع صورتها.','مسح المسوّدة',async()=>{await DB.draft(null);draft=null;closeSheet();render()})}
async function click(a,v,el){
 if(sheet.open){
  if(a==='close')return modalAction?.allowClose?.()===false?undefined:closeSheet();
  return modalAction?.handle?.(a,v,el)
 }
 switch(a){
 case 'readEdit':return showEdit(v);
 case 'nav':return home(v);
 case 'back':focusId='';render();window.scrollTo(0,beforeDetail);return Walk11.resume();
 case 'leaveBackup':{
  const selected=DB.copies().find(x=>x.slot===v);
  if(!selected)return warn('تغيّرت النسخة. راجع مسوّدات الاسترجاع.');
  const file={format:'daftar-field-1',book:{sites:[],entries:[]},[selected.key]:selected.record.value};
  if(!(file.draft||file.round)||!DB.validate(file))return toast('ارجع للصفحة السابقة وانسخ التعديل قبل الإغلاق.');
  return fileLink(new Blob([JSON.stringify(file)],{type:'application/json'}),'Daftar-recovery-'+v.replace(':','-')+'.json');
 }
 case 'quick11':return Quick11.open();
 case 'roundPhoto':return Quick11.open(true);
 case 'round11':return Quick11.summary(v,el.dataset.site);
 case 'walk11':return Walk11.open(inSite(),site);
 case 'daily11':return Daylog11.open(inSite(),site);
 case 'dispatch11':return Dispatch11.open(inSite(),site);
 case 'supply11':return Supply11.open(inSite(),site);
 case 'resume11':return resumeEntry11();
 case 'new':return startEntry11();
 case 'scanNow':return startEntry11(true);
 case 'oldScan':return newEntry(current(),true);
 case 'view':return openEntry(v);
 case 'sample':return toggleDemo(true,v);
 case 'demo':return toggleDemo(true);
 case 'exitDemo':return toggleDemo(false);
 case 'discard':return discard();
 case 'prefs':return prefs();
 case 'filter':filter=filter===v&&roundFilters[v]?'active':v;if(v==='all'){needle='';$('#search').value=''}$$('.chip').forEach(el=>{el.classList.toggle('on',el.dataset.v===filter);el.setAttribute('aria-pressed',String(el.dataset.v===filter))});refreshRows();return;
 case 'search':$('#searchbar').hidden=!$('#searchbar').hidden;if($('#searchbar').hidden){needle='';$('#search').value='';refreshRows()}else $('#search').focus();return;
 case 'addsite':return editSite();
 case 'rename':return editSite(v);
 case 'sitereport':case 'picksite':site=v;reportMode='all';return home(a==='sitereport'?'report':'home');
 case 'mode':reportMode=v;return render();
 case 'printList':return printBook(reportList(),site);
 default:if(current())return detailAction(a,v,current());
 }
}
document.addEventListener('click',e=>{
 const el=e.target.closest('button[data-a]');if(!el)return;
 run(()=>click(el.dataset.a,el.dataset.v,el));
});
(async()=>{
 demoBook=sample();
 try{await DB.open();await DB.recover();real=DB.prepare(await DB.load())||blankBook();draft=await DB.read('draft')||null;storageOK=true;await Quick11.load()}
 catch(err){console.error(err)}
 render();
 if('serviceWorker'in navigator&&window.isSecureContext){
  try{
   const sw=navigator.serviceWorker;
   const showOffline=()=>{
    document.querySelectorAll('.fieldStatus').forEach(el=>el.innerHTML=fieldStatus());
    if($('#offstatus'))$('#offstatus').textContent=offlineStatus()};
   sw.addEventListener('controllerchange',()=>{shellReady=!!sw.controller;offlineOK=false;storageLimited=false;showOffline();sw.controller?.postMessage('prepare-vision')});
   sw.addEventListener('message',e=>{
    if(e.data?.type!=='vision-ready'||e.source&&sw.controller&&e.source!==sw.controller)return;
    offlineOK=e.data.ok===true;
    storageLimited=e.data.space===true;
    showOffline();
   });
   await sw.register('./sw.js',{updateViaCache:'none'});
   const registration=await sw.ready;
   shellReady=!!sw.controller;showOffline();
   registration.active?.postMessage('prepare-vision');
   window.addEventListener('online',()=>sw.controller?.postMessage('prepare-vision'));
  }catch(e){console.warn('Offline installation unavailable',e)}
 }
})();
window.addEventListener('afterprint',()=>$('#paper').innerHTML='');
// WebKit resets autocomplete-off fields to their defaults on a history return.
// Preserve only the visible form's text inputs, never file or password fields.
window.addEventListener('pagehide',()=>{
 for(const el of $$('#sheet input[autocomplete="off"]')){
  if(el.type==='text')el.defaultValue=el.value;
 }
});

window.addEventListener('pagehide',()=>modalAction?.checkpoint?.());
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)modalAction?.checkpoint?.();
});
