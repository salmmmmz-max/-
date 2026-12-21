/* Offline purchase worksheet. No orders, writes or implicit material matches.
 * plan(entries, site).groups returns the keys for a second, reviewed plan.
 * options.review[key] = {mode: 'merge'|'separate'|'skip', stock?: string, omit?: number[]}.
 * Keys are scoped to a site and its exact input snapshot. */
(() => {
 'use strict';
 // Quantities, merging and stock rules live in materials.js. This file is the sheet only.
 const {plan,collect,resolve}=Materials;
 const kinds={paint:'صبغ',tile:'بلاط',concrete:'خرسانة',area:'مساحة',length:'طول',count:'عدد',thinner:'خلط'};
 const blank=v=>v==null||String(v).trim()==='';
 const clean=v=>String(v??'').replace(/[\u0000-\u001f\u007f\u2028-\u202e\u2066-\u2069]/g,' ').trim();
 const val=(v,d=0)=>blank(v)?d:Q.num(v);
 const format=n=>n>0&&n<.005?'<0.005':Q.fmt(n);
 const packName=r=>r.packLabel||'';
 const paintSpec=q=>[q.kind==='paint'?'الأوجه '+val(q.coats,2)+' · تغطية '+val(q.coverage,5)+' م²/لتر':'','هدر '+val(q.waste)+'٪'].filter(Boolean).join(' · ');
 const settings=g=>g.pack===null?'':[packName(g.rows[0].r)+' '+g.pack+' '+g.unit,
  g.kind==='thinner'||g.varied?'':paintSpec(g.rows[0].q),
  g.kind==='paint'&&val(g.rows[0].q.thinner)?'ثينر '+val(g.rows[0].q.thinner)+' لتر لكل '+val(g.rows[0].q.thinnerPer,g.pack)+' لتر':''].filter(Boolean).join(' · ');
 function orderText({r,kind}){
  if(!r.buy)return 'المتوفر يكفي';
  if(r.packs!==null)return r.packs+' '+packName(r)+' × '+r.pack+' '+r.unit;
  return (kind==='count'?Math.ceil(r.buy):r.buy)+' '+r.unit;
 }
 const header=(p,demo,date)=>[demo?'مثال تجريبي فقط':'','مسودة طلب مواد',clean(p.site),clean(date)].filter(Boolean).join(' · ');
 function draft(p,demo=false,date=''){
  if(!p.canExport)return '';
  return [header(p,demo,date),...p.orders.map((x,i)=>
    (i+1)+'. '+(x.kind==='thinner'?'':kinds[x.kind]+' · ')+x.name+' — '+orderText(x)+(x.merged?' (طلب موحّد)':'')),
    (p.orders.some(x=>x.kind==='thinner')?'المواد الرئيسية والثينر.':'المواد الرئيسية فقط.')+' يرجى تأكيد المواصفات والتوفر قبل التوريد.'].join('\n');
 }
 function csv(p,demo=false,date=''){
  if(!p.canExport)return '';
  const rows=[['المسودة','نوع الحصر','المادة','البنود','الاحتياج مع الهدر','الوحدة','المخزون','الناقص','الشراء','كمية الطلب','وحدة الطلب','حجم العبوة','سعر الوحدة ر.ق','قيمة تقديرية ر.ق','طريقة الطلب','الباقي بعد الشغل','إجمالي التوريد']];
  for(const x of p.lines){
   rows.push([header(p,demo,date),kinds[x.kind],x.name,x.rows.map(y=>y.source).join(' | '),x.r.need,x.r.unit,x.r.stock,x.r.buy,
    orderText(x),x.r.packs??(x.kind==='count'?Math.ceil(x.r.buy):x.r.buy),packName(x.r)||x.r.unit,
    x.r.pack??'',x.price??'',x.r.cost??'غير مسعّر',x.merged?'موحّد':'منفصل',x.r.surplus,x.r.ordered]);
  }
  const cell=v=>{
   let s=clean(v);
   if(/^[\s\u200b-\u200f\u2060]*[=+@\-＝＋＠－]/.test(s))s="'"+s;
   return '"'+s.replace(/"/g,'""')+'"';
  };
  return '\ufeff'+rows.map(row=>row.map(cell).join(',')).join('\r\n');
 }
 function formGroup(g,i){
  const modes=g.multiple?{
   '':'اختر بعد المراجعة',
   merge:'أكّدت التطابق، اجمعها',
   separate:'اطلب كل حصر بروحه',skip:'استبعد الكل من المسودة'
  }:{separate:'أضف للمسودة',skip:'استبعد من المسودة'};
  const source=g.rows.map(({source,r,q},j)=>`<div class="s11-source">
   ${g.multiple?check('s11use'+i+'_'+j,E(source),true):'<span>'+E(source)+'</span>'}
   ${g.varied&&g.kind!=='thinner'?`<small>${E(paintSpec(q))}</small>`:''}
   <small>يحتاج ${E(format(r.need))} ${r.unit} · المتوفر ${E(r.stock)}${g.multiple?' · '+E(orderText({kind:g.kind,r})):''}</small>
   ${g.kind!=='thinner'&&q.tools?.length?`<small>أدوات للحصر فقط · ${E(q.tools.join('، '))}</small>`:''}</div>`).join('');
  return `<section class="s11-group ${g.multiple?'s11-match':''}">
   <div class="row"><h3>${E(g.name)}</h3><b>${kinds[g.kind]} ${g.multiple?'· '+g.rows.length+' حصر':''}</b></div>
   ${settings(g)?`<small>${E(settings(g))}</small>`:''}
   ${g.defaults?'<small class="s11-warn">راجع القيم الافتراضية للعبوة أو التغطية والأوجه.</small>':''}
   ${g.different?'<small class="s11-warn">نفس الاسم ورد بعبوة أو خلط مختلف، ففصلنا الحساب.</small>':''}
   ${g.similar?'<small class="s11-warn">فيه مادة ثانية اسمها قريب. إذا هي نفسها وحّد الاسم في الحصر.</small>':''}
   ${g.varied&&g.kind!=='thinner'?'<small>الأوجه أو التغطية أو الهدر مختلفة بين البنود. نجمع احتياج كل بند حسب إعداداته.</small>':''}
   ${g.multiple?'<small>شِل الصح عن أي حصر شريته من قبل.</small>':''}
   ${source}
   <div id="s11choice${i}">
   ${select('s11m'+i,g.multiple?(g.kind==='thinner'?'نفس نوع الثينر؟':g.kind==='paint'?'نفس المنتج واللون واللمعة؟':'نفس الصنف والمقاس والدفعة؟'):'حالة الطلب',modes,g.multiple?'':'separate')}
   </div>
   ${g.shared?`<div id="s11stock${i}" hidden>${input('s11s'+i,'رصيد المجموعة الفعلي ('+g.unit+')','','اكتب صفر إذا ما فيه رصيد','inputmode="decimal" dir="ltr" maxlength="16" autocomplete="off"')}
   <small>هالرصيد يحل محل أرصدة البنود كلها. لا تجمع نفس المخزون مرتين.</small></div>`:''}
   <div id="s11result${i}" class="s11-result"></div></section>`;
 }
 function lineResult(x){
  const {r,saved,price}=x;
  const money=r.buy?(r.cost===null?'غير مسعّر':format(r.cost)+' ر.ق'):'';
  return `<div class="s11-order"><div class="row"><b>${E(orderText(x))}</b><span>${E(money)}</span></div>
   ${x.merged?`<small>الاحتياج ${E(format(r.need))} · الرصيد ${E(r.stock)} · الناقص ${E(format(r.buy))} ${r.unit}</small>`:''}
   ${r.buy&&r.surplus?`<small>الباقي بعد الشغل ${E(format(r.surplus))} ${r.unit}</small>`:''}
   ${x.merged&&price===null&&r.buy?'<small class="s11-warn">السعر ناقص أو مختلف. ما حسبنا قيمة هالمجموعة.</small>':''}
   ${saved>0?`<b class="s11-save">وفّرت ${saved} ${packName(r)}${price!==null?' · '+E(format(saved*price))+' ر.ق':''} مقارنة بالطلب المنفصل</b>`:''}</div>`;
 }
 function summary(p,demo){
  if(!p.groups.length)return '<div class="advise">ما فيه مواد جاهزة للطلب. أضف حصر باسم المادة في البند المفتوح.</div>';
  if(!p.ready)return `<div class="alert">باقي ${p.errors.length} للمراجعة قبل تجهيز المسودة.<br>${E(p.errors[0].reason)}</div>`;
  if(!p.orders.length)return `<div class="advise">${p.excludedRows?'ما بقي طلب بعد الاستبعاد.':'المتوفر يكفي كل المواد المحسوبة.'}</div>`;
  const estimate=p.total===null?'ما فيه أسعار مسجلة':format(p.total)+' ر.ق';
  return `<div class="s11-total">
   <div class="row"><b>قيمة المسعّر فقط</b><strong>${E(estimate)}</strong></div>
   <small>تقدير ${p.priced} من ${p.orders.length} سطر شراء · ${p.missingPrice} بدون سعر</small>
   ${p.excludedRows?`<small>استبعدت ${p.excludedRows} من الحصر.</small>`:''}
   </div>
   <label>نص المورد بدون الأسعار أو تفاصيل البنود
    <textarea id="message" rows="5" readonly>${E(draft(p,demo,today()))}</textarea>
   </label>
   <div class="s11-actions">${btn('s11copy','نسخ الطلب','copy')}${btn('s11csv','CSV بالأسعار','download','pale')}</div>
   <small>ملف CSV داخلي يشمل مواضع الشغل والمخزون. النسخ ما يرسل طلب ولا يخصم الرصيد.</small>
   <span id="copied" role="status" class="hint"></span>`;
 }
 function open(list,siteName=''){
  const info=collect(list,siteName);
  const demo=typeof activeDemo!=='undefined'&&activeDemo;
  if(!info.site){
   const pick=info.sites.map((s,i)=>btn('s11site',s,'site','pale full',i)).join('');
   return modal('طلب المواد',pick?'<p>اختر موقع واحد عشان ما تختلط الأرصدة.</p>'+pick:'<p>ابدأ بإضافة بند وحصر المواد.</p>','',null,(a,v)=>{
    if(a==='s11site'&&info.sites[+v])open(list,info.sites[+v]);
   });
  }
  const groups=[...info.groups,...info.mixing];
  const held=info.issues.map(x=>`<div class="s11-source">${E(x.source)}<small>${E(x.reason)}</small></div>`).join('');
  const html=`<div class="s11-sheet">
   ${demo?'<div class="alert">مثال تجريبي · ما يصلح للتوريد</div>':''}
   <div><h3>${I('box')}${E(info.site)}</h3>
   <p>للمعاينة وقيد التنفيذ · ${info.active} بند</p>
   <small>نستبعد بلاغات الإنجاز (${info.submitted}) والمستلم. راجع اللي شريته من قبل، والخانات الفاضية للمخزون محسوبة صفر.</small></div>
   ${held?`<details class="s11-held"><summary>خارج الحساب · ${info.issues.length} تحتاج مراجعة</summary>${held}</details>`:''}
   ${info.groups.map(formGroup).join('')}
   ${info.mixing.length?'<h3>ثينر الخلط</h3>'+info.mixing.map((g,i)=>formGroup(g,info.groups.length+i)).join(''):''}
   <div id="s11verify" class="alert" hidden>${check('s11verified','راجعت المخزون لكل طلب وأكّدت إن الأرصدة المنفصلة ما تتكرر.')}<small>لو الرصيد مشترك، اجمع المواد المتطابقة أو عدّل تخصيصه في الحصر.</small></div>
   <div id="s11out" class="s11-sheet" aria-live="polite"></div>
   <small>هذي معاينة مؤقتة للمواد. اختياراتك ما تغيّر الحصر وتنمسح إذا سكّرت.</small></div>`;
  let current;
  function refresh(target){
   const review=Object.create(null),verify=field('s11verified');
   if(target!==verify)verify.checked=false;
   groups.forEach((g,i)=>{
    const pick=field('s11m'+i),stock=field('s11s'+i),omit=[];
    let shared=false;
    if(g.multiple)g.rows.forEach((x,j)=>{
     const use=field('s11use'+i+'_'+j);
     if(target===use){pick.value='';if(stock)stock.value=''}
     if(!use.checked)omit.push(j);
     else if(x.r.stock>0)shared=true;
    });
    const single=g.rows.length-omit.length<2;
    $('#s11choice'+i).hidden=g.multiple&&single;
    if(g.shared)$('#s11stock'+i).hidden=single||!shared||pick.value!=='merge';
    review[g.key]={mode:pick.value,stock:stock?.value,omit};
   });
   current=resolve(info,{review,confirmedStock:verify.checked});
   const byKey=new Map();
   current.lines.forEach(x=>byKey.set(x.key,(byKey.get(x.key)||'')+lineResult(x)));
   current.errors.forEach(x=>{if(x.key)byKey.set(x.key,'<small class="s11-warn">'+E(x.reason)+'</small>')});
   groups.forEach((g,i)=>$('#s11result'+i).innerHTML=byKey.get(g.key)||'<small>مستبعد من الطلب</small>');
   $('#s11verify').hidden=!current.needsStockCheck;
   $('#s11out').innerHTML=summary(current,demo);
  }
  modal('طلب مواد الموقع',html,'',null,async a=>{
   if(!current.canExport)return;
   if(a==='s11copy')return copyText($('#message').value);
   if(a==='s11csv')return fileLink(new Blob([csv(current,demo,today())],{type:'text/csv;charset=utf-8'}),'daftar-'+(demo?'demo-':'')+'materials-'+today()+'.csv');
  },refresh);
  refresh();
 }
 globalThis.Supply11=Object.freeze({plan,open,draft,csv});
})();
