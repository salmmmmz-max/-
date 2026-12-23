'use strict';

// A draft belongs to the observation that created it, even after switching sites.
function resumeEntry11(){
 // Older backups may omit the site. Don't default those to the current project.
 if(!activeDemo&&draft&&draft.site==null)draft={...draft,site:''};
 return newEntry(null,false);
}

function startEntry11(visual=false){
 if(activeDemo||!draft)return newEntry(null,visual);
 const saved=draft,original=book(),selected=site;
 const origin=(saved.site||'').trim();
 const title=saved.title?.trim()||(saved.before?'معاينة بالصور':'مسوّدة للمعاينة');
 const changed=()=>activeDemo||draft!==saved||book()!==original||site!==selected;
 const stale=()=>warn('تغيّر الدفتر. أغلق النافذة وراجع المسوّدة من جديد.');
 const where=origin?'الموقع · '+E(origin):'موقع المسوّدة غير محدّد';
 const pic=saved.before?.startsWith('data:image/jpeg;base64,')?
  `<img class="thumb" alt="صورة المسوّدة" src="${E(saved.before)}">`:'';
 const chooseSite=origin?'':input('draftSite','وين كانت المعاينة السابقة؟','','اسم موقع المسوّدة','required maxlength="100" autocomplete="off" list="draftSites"')+
  `<datalist id="draftSites">${original.sites.map(s=>option(s,s)).join('')}</datalist>`;
 const destination=selected?'في «'+E(selected)+'»':'بموقع تختاره';
 modal('عندك مسوّدة سابقة',
  `<div class="row advise">${pic}<div><b>${E(title)}</b><p>${where}${saved.place?' · '+E(saved.place):''}</p></div></div>`+
  btn('resumeSaved11','كمّل المسوّدة السابقة','edit','pale full')+
  `<p>إذا تبي تبدأ ${visual?'فحص جديد':'ملاحظة جديدة'} ${destination}، بنحفظ المسوّدة بكل تفاصيلها كبند للمعاينة في موقعها الأصلي.</p>`+chooseSite,
  visual?'احفظها وابدأ فحص جديد':'احفظها وابدأ ملاحظة جديدة',async v=>{
   if(changed())return stale();
   const name=origin||(v.draftSite||'').trim();
   if(!name||(!origin&&name.length>100))return warn('حدّد موقع المسوّدة السابقة أول.');
   const owner=name;
   if(!original.sites.includes(owner)&&original.sites.some(s=>norm(s)===norm(owner)))
    return warn('اسم الموقع يشبه موقعًا آخر. كمّل المسوّدة واختر الاسم المطابق أولًا.');
   // Route unfinished work through individual review. A local draft isn't an imported duplicate.
   const item=Flow.fresh({...saved,id:uid(),site:owner,place:saved.place||'',title,kind:saved.kind||'tool',roundReview:true,roundRaw:title});
   // Check just this addition, keeping large existing photo collections off the hot path.
   if(!DB.validate({format:'daftar-field-1',draft:saved,book:{sites:[owner],entries:[item]}}))
    return warn('ما قدرنا نتحقّق من تفاصيل المسوّدة. كمّلها وراجع البيانات قبل الحفظ.');
   // DB.put checks both revisions and commits the entry and draft removal together.
   await commit({entries:[item,...original.entries],sites:[...new Set([...original.sites,owner])]},true);
   closeSheet();render();newEntry(null,visual);
  },action=>{
   if(action!=='resumeSaved11')return;
   if(changed())return stale();
   closeSheet();resumeEntry11();
  });
}
