/* Offline purchase worksheet. No orders, writes or implicit material matches.
 * plan(entries, site).groups returns the keys for a second, reviewed plan.
 * options.review[key] = {mode: 'merge'|'separate'|'skip', stock?: string, omit?: number[]}.
 * Keys are scoped to a site and its exact input snapshot. */
(() => {
 'use strict';
 const kinds={paint:'صبغ',tile:'بلاط',concrete:'خرسانة',area:'مساحة',length:'طول',count:'عدد'};
 const blank=v=>v==null||String(v).trim()==='';
 const clean=v=>String(v??'').replace(/[\u0000-\u001f\u007f\u2028-\u202e\u2066-\u2069]/g,' ').trim();
 const val=(v,d=0)=>blank(v)?d:Q.num(v);
 const packName=k=>k==='paint'?'درام':'كرتون';
 const format=n=>n>0&&n<.005?'<0.005':Q.fmt(n);
 const ref=b=>[clean(b.place),clean(b.title)].filter(Boolean).join(' · ')||'بند بدون وصف';
 const sum=(list,key)=>list.reduce((s,x)=>s+key(x),0);
 const packed=k=>k==='paint'||k==='tile';
 function spec(q,r){
  return [q.kind,clean(q.name),r.pack,val(q.waste),...(q.kind==='paint'?[val(q.coats,2),val(q.coverage,5),val(q.thinner)]:[])];
 }
 function collect(list,siteName){
  const entries=list.filter(b=>b&&!b.trashed&&typeof b.site==='string'&&b.site.trim());
  const sites=[...new Set(entries.map(b=>b.site))];
  const site=siteName||(sites.length===1?sites[0]:'');
  const info={site,sites,groups:[],issues:[],active:0,submitted:0};
  if(!site)return info;
  const seen=new Set(),buckets=new Map(),names=new Map();
  for(const b of entries){
   if(b.site!==site)continue;
   if(b.state==='submitted')info.submitted++;
   if(!['open','assigned'].includes(b.state))continue;
   const source=ref(b),hold=reason=>info.issues.push({source,reason});
   if(b.importedFrom||b.recoveredDraft||b.id&&seen.has(b.id)){
    hold('نسخة مسترجعة أو مكررة، راجع الأصل أول');continue;
   }
   if(b.id)seen.add(b.id);
   info.active++;
   if(!Array.isArray(b.items)||!b.items.length){hold('ما فيه حصر');continue}
   b.items.forEach((q,i)=>{
    const r=Q.calc(q);
    if(!r.ok)return hold('حصر '+(i+1)+' · '+r.error);
    if(typeof q.name!=='string'||!clean(q.name))return hold(kinds[q.kind]+' · اكتب اسم المادة في الحصر');
    const name=q.name.trim(),kind=q.kind;
    const row={source,q,r,id:b.id,index:i};
    // Only comparable packages can share a calculation. Never deduce a product
    // from an entry title, trade, approximate spelling or diagnosis.
    const signature=JSON.stringify([name,...spec(q,r)]);
    const key=packed(kind)?signature:Symbol();
    if(!buckets.has(key)){
     const g={name:clean(name),kind,rows:[],pack:r.pack,unit:r.unit};
     buckets.set(key,g);
     const tag=JSON.stringify([kind,name]);
     if(!names.has(tag))names.set(tag,[]);
     names.get(tag).push(g);
    }
    buckets.get(key).rows.push(row);
   });
  }
  for(const family of names.values())if(family.length>1&&packed(family[0].kind))for(const g of family)g.different=true;
  for(const g of buckets.values()){
   const first=g.rows[0];
   g.key=JSON.stringify([site,g.rows.map(x=>[x.id,x.index,x.source,x.q])]);
   g.multiple=g.rows.length>1;
   g.shared=g.multiple&&g.rows.some(x=>x.r.stock>0);
   g.defaults=g.rows.some(({q})=>packed(q.kind)&&(blank(q.pack)||q.kind==='paint'&&(blank(q.coverage)||blank(q.coats))));
   g.settings=packed(g.kind)?[
    packName(g.kind)+' '+g.pack+' '+g.unit,'هدر '+val(first.q.waste)+'٪',
    ...(g.kind==='paint'?['الأوجه '+val(first.q.coats,2),'تغطية '+val(first.q.coverage,5)+' م²/لتر','ثينر '+val(first.q.thinner)+' لتر/درام']:[])
   ].join(' · '):'';
   info.groups.push(g);
  }
  info.groups.sort((a,b)=>Number(b.multiple)-Number(a.multiple));
  return info;
 }
 function resolve(info,options={}){
  const lines=[],errors=[],skipped=[];
  let excludedRows=0;
  for(const group of info.groups){
   const {name,kind,key}=group;
   const choice=options.review?.[key]||{};
   const omit=new Set(Array.isArray(choice.omit)?choice.omit:[]);
   const rows=choice.mode==='skip'?[]:group.rows.filter((x,i)=>!omit.has(i));
   excludedRows+=group.rows.length-rows.length;
   if(!rows.length){skipped.push(group);continue}
   const multiple=rows.length>1,shared=multiple&&rows.some(x=>x.r.stock>0);
   const prices=rows.map(x=>val(x.q.price,null));
   const price=prices.every(n=>n===prices[0])?prices[0]:null;
   const fail=reason=>errors.push({key,reason:name+' · '+reason});
   if(multiple&&!['merge','separate'].includes(choice.mode)){
    fail('اختر تجميع الطلب أو فصل المواد');continue;
   }
   if(multiple&&choice.mode==='merge'){
    if(shared&&blank(choice.stock)){fail('أدخل رصيد واحد للمجموعة، حتى لو صفر');continue}
    // Repeat the exact rational calculation on original dimensions and apply
    // waste, a single verified stock and whole-package rounding exactly once.
    const r=Q.calc({...rows[0].q,rows:rows.flatMap(x=>x.q.rows),stock:shared?choice.stock:0,price});
    if(!r.ok){fail(r.error);continue}
    const saved=!shared?sum(rows,x=>x.r.packs)-r.packs:null;
    lines.push({key,name,kind,rows,r,saved,price,merged:true});
   }else{
    for(const x of rows)lines.push({key,name,kind,rows:[x],r:x.r,price:val(x.q.price,null),saved:null,merged:false});
   }
  }
  // Two separately applied credits in the same unit could refer to one shelf.
  // Hold exports until the engineer confirms the allocations do not overlap.
  const credits=lines.filter(x=>x.r.stock>0);
  const needsStockCheck=new Set(credits.map(x=>x.r.unit)).size<credits.length;
  if(needsStockCheck&&options.confirmedStock!==true)errors.push({reason:'تأكّد إن أرصدة المخزن المنفصلة ما تتكرر.'});
  const orders=lines.filter(x=>x.r.buy>0),priced=orders.filter(x=>x.r.cost!==null);
  const total=sum(priced,x=>x.r.cost);
  if(!Number.isFinite(total)||total>Number.MAX_SAFE_INTEGER)errors.push({reason:'المجموع كبير جدًا، راجع الحصر.'});
  const ready=!!info.site&&!errors.length;
  return {...info,lines,orders,errors,skipped,excludedRows,needsStockCheck,ready,canExport:ready&&orders.length>0,
   total:ready&&priced.length?total:null,priced:priced.length,missingPrice:orders.length-priced.length};
 }
 const plan=(list,siteName='',options={})=>resolve(collect(list,siteName),options);
 function orderText({r,kind}){
  if(!r.buy)return 'المتوفر يكفي';
  if(r.packs!==null)return r.packs+' '+packName(kind)+' × '+r.pack+' '+r.unit;
  return (kind==='count'?Math.ceil(r.buy):r.buy)+' '+r.unit;
 }
 const header=(p,demo,date)=>[demo?'مثال تجريبي فقط':'','مسودة طلب مواد',clean(p.site),clean(date)].filter(Boolean).join(' · ');
 function draft(p,demo=false,date=''){
  if(!p.canExport)return '';
  return [header(p,demo,date),...p.orders.map((x,i)=>
    (i+1)+'. '+kinds[x.kind]+' · '+x.name+' — '+orderText(x)+(x.merged?' (طلب موحّد)':'')),
    'المواد الرئيسية فقط. يرجى تأكيد المواصفات والتوفر قبل التوريد.'].join('\n');
 }
 function csv(p,demo=false,date=''){
  if(!p.canExport)return '';
  const rows=[['المسودة','نوع الحصر','المادة','البنود','الاحتياج مع الهدر','الوحدة','المخزون','الناقص','الشراء','كمية الطلب','وحدة الطلب','حجم العبوة','سعر الوحدة ر.ق','قيمة تقديرية ر.ق','طريقة الطلب']];
  for(const x of p.lines){
   rows.push([header(p,demo,date),kinds[x.kind],x.name,x.rows.map(y=>y.source).join(' | '),x.r.need,x.r.unit,x.r.stock,x.r.buy,
    orderText(x),x.r.packs??(x.kind==='count'?Math.ceil(x.r.buy):x.r.buy),packed(x.kind)?packName(x.kind):x.r.unit,
    x.r.pack??'',x.price??'',x.r.cost??'غير مسعّر',x.merged?'موحّد':'منفصل']);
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
   <small>يحتاج ${E(format(r.need))} ${r.unit} · المتوفر ${E(r.stock)}${g.multiple?' · '+E(orderText({kind:g.kind,r})):''}</small>
   ${q.tools?.length?`<small>أدوات للحصر فقط · ${E(q.tools.join('، '))}</small>`:''}</div>`).join('');
  return `<section class="s11-group ${g.multiple?'s11-match':''}">
   <div class="row"><h3>${E(g.name)}</h3><b>${kinds[g.kind]} ${g.multiple?'· '+g.rows.length+' حصر':''}</b></div>
   ${g.settings?`<small>${E(g.settings)}</small>`:''}
   ${g.defaults?'<small class="s11-warn">راجع القيم الافتراضية للعبوة أو التغطية والأوجه.</small>':''}
   ${g.different?'<small class="s11-warn">نفس الاسم ورد بمواصفات حصر مختلفة، ففصلنا الحساب.</small>':''}
   ${g.multiple?'<small>شِل الصح عن أي حصر شريته من قبل.</small>':''}
   ${source}
   <div id="s11choice${i}">
   ${select('s11m'+i,g.multiple?(g.kind==='paint'?'نفس المنتج واللون واللمعة؟':'نفس الصنف والمقاس والدفعة؟'):'حالة الطلب',modes,g.multiple?'':'separate')}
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
   ${x.merged&&price===null&&r.buy?'<small class="s11-warn">السعر ناقص أو مختلف. ما حسبنا قيمة هالمجموعة.</small>':''}
   ${saved>0?`<b class="s11-save">وفّرت ${saved} ${packName(x.kind)}${price!==null?' · '+E(format(saved*price))+' ر.ق':''} مقارنة بالطلب المنفصل</b>`:''}
   ${r.thinnerLiters?`<small>استهلاك الثينر ${E(format(r.thinnerLiters))} لتر تقديري، خارج الطلب.</small>`:''}</div>`;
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
  const held=info.issues.map(x=>`<div class="s11-source">${E(x.source)}<small>${E(x.reason)}</small></div>`).join('');
  const html=`<div class="s11-sheet">
   ${demo?'<div class="alert">مثال تجريبي · ما يصلح للتوريد</div>':''}
   <div><h3>${I('box')}${E(info.site)}</h3>
   <p>للمعاينة وقيد التنفيذ · ${info.active} بند</p>
   <small>نستبعد بلاغات الإنجاز (${info.submitted}) والمستلم. راجع اللي شريته من قبل، والخانات الفاضية للمخزون محسوبة صفر.</small></div>
   ${held?`<details class="s11-held"><summary>خارج الحساب · ${info.issues.length} تحتاج مراجعة</summary>${held}</details>`:''}
   ${info.groups.map(formGroup).join('')}
   <div id="s11verify" class="alert" hidden>${check('s11verified','راجعت المخزون لكل طلب وأكّدت إن الأرصدة المنفصلة ما تتكرر.')}<small>لو الرصيد مشترك، اجمع المواد المتطابقة أو عدّل تخصيصه في الحصر.</small></div>
   <div id="s11out" class="s11-sheet" aria-live="polite"></div>
   <small>هذي معاينة مؤقتة للمواد الرئيسية. اختياراتك ما تغيّر الحصر وتنمسح إذا سكّرت.</small></div>`;
  let current;
  function refresh(target){
   const review=Object.create(null),verify=field('s11verified');
   if(target!==verify)verify.checked=false;
   info.groups.forEach((g,i)=>{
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
   info.groups.forEach((g,i)=>$('#s11result'+i).innerHTML=byKey.get(g.key)||'<small>مستبعد من الطلب</small>');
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
