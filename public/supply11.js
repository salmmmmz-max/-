/* Offline purchase worksheet. Nothing is sent, and no material match is implicit.
 * Approval and stock movements are saved with the notebook only on the person's own save.
 * plan(entries, site).groups returns the keys for a second, reviewed plan.
 * options.review[key] = {mode: 'merge'|'separate'|'skip', stock?: string, omit?: number[]}.
 * Keys are scoped to a site and its exact input snapshot. */
(() => {
 'use strict';
 // Quantities, merging and stock rules live in materials.js. This file is the sheet only.
 const {plan,collect,resolve}=Materials;
 // Movements need a notebook that saves them. Without that support these screens stay hidden.
 const keeps=()=>typeof activeDemo!=='undefined'&&activeDemo||typeof DB!=='undefined'&&DB.keepsMaterials===true;
 const saved=()=>(typeof book==='function'&&book()?.materials)||{events:[],docs:[]};
 // A hidden record may belong to any site. Do not present the visible
 // material total as complete, even after a partial backup changes hands.
 const partial=()=>typeof book==='function'&&!!(book()?.partialSource||
  typeof DB!=='undefined'&&DB.unreadable?.(book()));
 const caution='حصر جزئي · قد تنقص الكميات. راجع البنود الناقصة قبل الطلب.';
 const notice=()=>partial()?'<div class="alert" role="alert">'+caution+'</div>':'';
 const marked=text=>partial()&&text?caution+'\n'+text:text;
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
 const header=(p,demo,date,title='مسودة طلب مواد')=>[partial()?caution:'',demo?'مثال تجريبي فقط':'',title,clean(p.site),clean(date)].filter(Boolean).join(' · ');
 function draft(p,demo=false,date=''){
  if(!p.canExport)return '';
  return [header(p,demo,date),...p.orders.map((x,i)=>
    (i+1)+'. '+(x.kind==='thinner'?'':kinds[x.kind]+' · ')+Materials.said(x.name)+' — '+orderText(x)+(x.merged?' (طلب موحّد)':'')),
    (p.orders.some(x=>x.kind==='thinner')?'المواد الرئيسية والثينر.':'المواد الرئيسية فقط.')+' يرجى تأكيد المواصفات والتوفر قبل التوريد.'].join('\n');
 }
 // Once a site has an approved order or logged stock, only what is still missing is a request.
 const tracked=p=>keeps()&&(!!Materials.current(saved().docs,p.site)||saved().events.some(e=>e.site===p.site||Materials.lockedShelves(e).some(v=>v.site===p.site)));
 // events: pass the stock log to export the additional order instead of the first draft.
 function csv(p,demo=false,date='',events=null){
  // With a stock log the real balance decides. The stock typed in the takeoff can be old.
  const extra=events&&p.ready&&Materials.purchase(p,events);
  if(events?!extra||!extra.ok||!p.lines.length:!p.canExport)return '';
  const rows=[['المسودة','نوع الحصر','المادة','البنود','الاحتياج مع الهدر','الوحدة','المخزون','الناقص','الشراء','كمية الطلب','وحدة الطلب','حجم العبوة','سعر الوحدة ر.ق','قيمة تقديرية ر.ق','طريقة الطلب','الباقي بعد الشغل','إجمالي التوريد',...(extra?['بالطريق','المصروف على البنود']:[])]];
  if(extra)for(const x of extra.lines)rows.push([header(p,demo,date,'طلب شراء إضافي'),kinds[x.kind],x.name,x.source,x.need,x.unit,x.onHand,x.toBuy,
   x.qty===null?'عبوات مختلفة، حدّد الكمية':x.qty===0?'المتوفر واللي بالطريق يكفي':x.packs!==null?x.packs+' '+x.packLabel+' × '+x.pack+' '+x.unit:x.qty+' '+x.unit,
   x.qty===null?'':x.packs??x.qty,x.packs!==null?x.packLabel||x.unit:x.unit,x.pack??'',x.price??'',x.cost??'غير مسعّر','إضافي',x.surplus??'',x.qty??'',x.onOrder,x.used]);
  else for(const x of p.lines){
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
 function formGroup(g,i,before={},live=false){
  const mark=g.rows.map(x=>before[Materials.rowTag(g.kind,x.id,x.index)]),out=mark.map(x=>x==='out'),gone=out.every(Boolean);
  const modes=g.multiple?{
   '':'اختر بعد المراجعة',
   merge:'أكّدت التطابق، اجمعها',
   separate:'اطلب كل حصر بروحه',skip:'استبعد الكل من المسودة'
  }:{separate:'أضف للمسودة',skip:'استبعد من المسودة'};
  const source=g.rows.map(({source,r,q},j)=>`<div class="s11-source">
   ${g.multiple?check('s11use'+i+'_'+j,E(source),!out[j]):'<span>'+E(source)+'</span>'}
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
   ${mark.includes('ask')?'<small class="s11-warn">كان فيه حصر مطابق مستبعد وقت الاعتماد وواحد منهم انحذف. تأكّد هل الباقي مطلوب.</small>':''}
   ${out.some(Boolean)?'<small>'+(gone?'استبعدتها':'استبعدت جزء منها')+' وقت الاعتماد، فخليناها برّا الطلب. رجّعها إذا تحتاجها.</small>':''}
   ${g.multiple?'<small>'+(live?'خل كل الشغل المطلوب محدّد. اللي انطلب ووصل وانصرف مسجّل ومطروح لحاله.':'شِل الصح عن أي حصر شريته من قبل.')+'</small>':''}
   ${source}
   <div id="s11choice${i}">
   ${select('s11m'+i,g.multiple?(g.kind==='thinner'?'نفس نوع الثينر؟':g.kind==='paint'?'نفس المنتج واللون واللمعة؟':'نفس الصنف والمقاس والدفعة؟'):'حالة الطلب',modes,g.multiple?'':gone?'skip':'separate')}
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
  if(!p.lines.length||!tracked(p)&&!p.orders.length)return `<div class="advise">${p.excludedRows?'ما بقي طلب بعد الاستبعاد.':'المتوفر يكفي كل المواد المحسوبة.'}</div>`;
  const live=tracked(p),doc=live&&Materials.current(saved().docs,p.site),offer=live&&Materials.purchase(p,saved().events);
  if(live&&!offer.ok)return `<div class="alert">${E(offer.error)}</div>`;
  // Not taken off the need: the log cannot know which item used it.
  const hint=live?offer.lines.map(x=>(x.aside>0&&x.onHand+x.onOrder>0?`<small class="s11-warn">استبعدت حصر يحتاج ${E(format(x.aside))} ${x.unit} من ${E(x.name)}. إذا مادته من نفس المخزن، رجّع الصح عشان تنحسب.</small>`:'')+x.alike.map(a=>`<small class="s11-warn">بالمخزن ${E(format(a.qty))} ${x.unit} باسم قريب «${E(a.name)}». إذا هي نفسها، رجّع الاسم مثل ما كان أو سوِّ جرد للاسمين.</small>`).join('')).join(''):'';
  const loose=live?offer.lines.filter(x=>x.loose>0&&x.qty!==0).map(x=>`<small class="s11-warn">انصرف ${E(format(x.loose))} ${x.unit} من ${E(x.name)} بدون بند محدّد، وما نقصناها من الاحتياج. لو كانت لهالشغل، قلّل الكمية وقت الاعتماد.</small>`).join(''):'';
  if(live&&!offer.asked)return '<div class="advise"><b>ما تحتاج تطلب شي الحين</b><br>الاحتياج مغطّى بالموجود واللي بالطريق.</div>'+hint+(doc&&Materials.impact(doc,p.list||[]).affected?btn('s11approve','حدّث الطلب المعتمد','check','primary full'):'');
  const text=live?Materials.supplierText(p.site,offer.lines,p.lines.map(x=>({key:x.material,pack:x.r.pack,packLabel:x.r.packLabel,packs:x.r.packs})),today()):draft(p,demo,today());
  const sums=live?offer:{total:p.total,priced:p.priced,asked:p.orders.length};
  const estimate=sums.total===null?'ما فيه أسعار مسجلة':format(sums.total)+' ر.ق';
  return `<div class="s11-total">
   <div class="row"><b>${live?'قيمة الطلب الإضافي':'قيمة المسعّر فقط'}</b><strong>${E(estimate)}</strong></div>
   <small>تقدير ${sums.priced} من ${sums.asked} سطر شراء · ${sums.asked-sums.priced} بدون سعر</small>
   ${p.excludedRows?`<small>استبعدت ${p.excludedRows} من الحصر.</small>`:''}
   </div>
   ${live?'<small>النص والملف والقيمة للناقص فقط، بعد الموجود واللي بالطريق.</small>':''}
   ${hint}${loose}
   ${live&&offer.lines.some(x=>x.qty===null)?'<small class="s11-warn">فيه مادة بعبوات مختلفة. حدّد كميتها وقت الاعتماد.</small>':''}
   <label>نص المورد بدون الأسعار أو تفاصيل البنود
    <textarea id="message" rows="5" readonly>${E(live?marked(text):text)}</textarea>
   </label>
   <div class="s11-actions">${btn('s11copy','نسخ الطلب','copy')}${btn('s11csv','CSV بالأسعار','download','pale')}</div>
   ${keeps()?btn('s11approve',Materials.current(saved().docs,p.site)?'راجع وعدّل الطلب المعتمد':'راجع واعتمد الطلب','check','primary full'):''}
   <small>ملف CSV داخلي يشمل مواضع الشغل والمخزون. النسخ ما يرسل طلب ولا يخصم الرصيد.</small>
   <span id="copied" role="status" class="hint"></span>`;
 }
 function open(list,siteName=''){
  const info=collect(list,siteName);
  const demo=typeof activeDemo!=='undefined'&&activeDemo;
  // Material left in the store outlives the items it was bought for.
  const stores=keeps()?[...new Set(saved().events.flatMap(e=>[e.site,...Materials.lockedShelves(e).map(v=>v.site)]))].filter(s=>s!==info.site&&!info.sites.includes(s)):[];
  const shelves=stores.length?'<p>مواقع ما فيها شغل مفتوح ولها مخزن مسجّل</p>'+stores.map((s,i)=>btn('s11shelf','مخزن '+s,'box','pale full',i)).join(''):'';
  if(!info.site){
   const pick=info.sites.map((s,i)=>btn('s11site',s,'site','pale full',i)).join('');
   return modal('طلب المواد',(pick?'<p>اختر موقع واحد عشان ما تختلط الأرصدة.</p>'+pick:'<p>ابدأ بإضافة بند وحصر المواد.</p>')+shelves,'',null,(a,v)=>{
    if(a==='s11site'&&info.sites[+v])open(list,info.sites[+v]);
    if(a==='s11shelf'&&stores[+v])stock(list,stores[+v]);
   });
  }
  const groups=[...info.groups,...info.mixing],logged=tracked(info),before=keeps()?Materials.leftOut(Materials.current(saved().docs,info.site),list):{};
  const held=info.issues.map(x=>`<div class="s11-source">${E(x.source)}<small>${E(x.reason)}</small></div>`).join('');
  const html=`<div class="s11-sheet">${notice()}
   ${demo?'<div class="alert">مثال تجريبي · ما يصلح للتوريد</div>':''}
   <div><h3>${I('box')}${E(info.site)}</h3>
   <p>للمعاينة وقيد التنفيذ · ${info.active} بند</p>
   <small>نستبعد بلاغات الإنجاز (${info.submitted}) والمستلم. راجع اللي شريته من قبل، والخانات الفاضية للمخزون محسوبة صفر.</small></div>
   ${keeps()?status(list,info.site)+btn('s11stock','المخزن والاستلام والصرف','box','pale full'):''}
   ${held?`<details class="s11-held"><summary>خارج الحساب · ${info.issues.length} تحتاج مراجعة</summary>${held}</details>`:''}
   ${info.groups.map((g,i)=>formGroup(g,i,before,logged)).join('')}
   ${info.mixing.length?'<h3>ثينر الخلط</h3>'+info.mixing.map((g,i)=>formGroup(g,info.groups.length+i,before,logged)).join(''):''}
   <div id="s11verify" class="alert" hidden>${check('s11verified','راجعت المخزون لكل طلب وأكّدت إن الأرصدة المنفصلة ما تتكرر.')}<small>لو الرصيد مشترك، اجمع المواد المتطابقة أو عدّل تخصيصه في الحصر.</small></div>
   <div id="s11out" class="s11-sheet" aria-live="polite"></div>
   <small>هذي معاينة مؤقتة للمواد. اختياراتك ما تغيّر الحصر وتنمسح إذا سكّرت.</small>${shelves}</div>`;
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
   current={...resolve(info,{review,confirmedStock:verify.checked}),list};
   const byKey=new Map();
   const whole=tracked(current)?'<small>حساب الحصر حسب الرصيد المكتوب فيه. اللي ينطلب الحين تحت.</small>':'';
   current.lines.forEach(x=>byKey.set(x.key,(byKey.get(x.key)||whole)+lineResult(x)));
   current.errors.forEach(x=>{if(x.key)byKey.set(x.key,'<small class="s11-warn">'+E(x.reason)+'</small>')});
   groups.forEach((g,i)=>$('#s11result'+i).innerHTML=byKey.get(g.key)||'<small>مستبعد من الطلب</small>');
   $('#s11verify').hidden=!current.needsStockCheck;
   $('#s11out').innerHTML=summary(current,demo);
  }
  modal('طلب مواد الموقع',html,'',null,async(a,v)=>{
   if(a==='s11shelf'&&stores[+v])return stock(list,stores[+v]);
   if(a==='s11stock')return stock(list,info.site);
   if(!(tracked(current)?current.ready&&current.lines.length:current.canExport))return;
   if(a==='s11approve')return approve(list,info.site,current);
   if(a==='s11copy')return copyText($('#message').value);
   if(a==='s11csv')return fileLink(new Blob([csv(current,demo,today(),tracked(current)?saved().events:null)],{type:'text/csv;charset=utf-8'}),'daftar-'+(demo?'demo-':'')+'materials-'+today()+'.csv');
  },refresh);
  refresh();
 }
 /* ---- approved orders and stock movements ---- */
 const T=()=>Date.now(),back=btnText=>btn('s11back',btnText,'right','quiet');
 // Changed measurements against the approved order, and what is still missing.
 function status(list,siteName){
  const doc=Materials.current(saved().docs,siteName),events=saved().events;
  const moved=Materials.issuedElsewhere(list,events,siteName);
  const note=moved.length?`<div class="alert"><b>انصرف لها من موقع ثاني</b><p>${moved.map(x=>E(x.source+' · '+x.name+' '+format(x.qty)+' '+x.unit+' من مخزن '+x.site)).join('<br>')}</p><small>ما نقصناها من الطلب. راجعها قبل ما تطلب.</small></div>`:'';
  if(!doc)return note;
  const quiet=Materials.unlogged(doc,list,events);
  return note+(quiet.length?`<div class="alert"><b>شغل خلص وما سجّلت له صرف</b><p>${quiet.map(x=>E(x.source+' · '+x.name)).join('<br>')}</p><small>الموجود بالسجل ممكن يكون أكثر من الواقع. سجّل الصرف أو سوِّ جرد قبل الطلب.</small></div>`:'')+changes(doc,list);
 }
 function changes(doc,list){
  const now=Materials.impact(doc,list);
  const head=`<small>آخر طلب معتمد · نسخة ${doc.version} · ${E(when(doc.at))}</small>`;
  const extra=now.uncovered.length?`<p><b>خارج الطلب المعتمد</b><br>${now.uncovered.map(x=>E(x.name+' · '+format(x.need)+' '+x.unit+' · '+x.source)).join('<br>')}</p>`:'';
  if(!now.affected&&extra)return `<div class="alert">${head}${extra}</div>`;
  if(!now.affected)return `<div class="advise">${head}<br>القياسات ما تغيّرت من وقت الاعتماد. لا تكرر الطلب.</div>`;
  return `<div class="alert"><b>تغيّر الحصر بعد الاعتماد</b><br>${head}${now.lines.map(x=>`<p><b>${E(x.name)}</b> · ${x.newNeed===null?'حساب غير مكتمل':E(format(x.oldNeed))+' ← '+E(format(x.newNeed))+' '+x.unit}${x.orderChanged&&x.newOrdered!==null?' · الطلب '+E(format(x.oldOrdered))+' ← '+E(format(x.newOrdered))+' '+x.unit:x.mixed?' · العبوات صارت مختلفة، راجع الطلب':x.newNeed===null?'':' · الطلب نفسه'}
    <br><small>${x.changes.map(c=>E(({changed:'تعدّل',deleted:'انحذف أو انتقل',held:'نسخة رجع أصلها، نحسب الأصل بس',added:'انضاف',invalid:'قياس ناقص'})[c.type]+' · '+c.source+(c.error?' · '+c.error:'')+('newPack' in c?' · العبوة صارت '+(c.newPack??'بدون تحديد')+(c.newPack?' '+x.unit:''):''))).join('<br>')}</small></p>`).join('')}${extra}</div>`;
 }
 async function save(state,then){
  await commit({materials:state});then();
 }
 function approve(list,siteName,p){
  const before=saved(),doc=Materials.current(before.docs,siteName),offer=Materials.proposal(p,before.events);
  if(!offer.ok)return warn(offer.error);
  modal(doc?'تعديل الطلب المعتمد':'اعتماد الطلب',`<div class="s11-sheet">${notice()}<p>راجع الكمية اللي بتطلبها الحين. الموجود واللي بالطريق مطروحين مرة وحدة.</p>
   ${offer.lines.map((x,i)=>`<section class="s11-group"><h3>${E(x.name)}</h3><small>الاحتياج ${E(format(x.need))} · ${x.known?'الموجود '+E(format(x.onHand))+' · بالطريق '+E(format(x.onOrder)):'الموجود '+E(format(x.typed))} ${x.unit}${x.used?' · انصرف '+E(format(x.used)):''}</small>
    ${x.qty===null?'<small class="s11-warn">نفس المادة بعبوات مختلفة. حدّد الكمية بنفسك.</small>':''}
    ${input('s11q'+i,'اطلب الحين ('+x.unit+')',x.qty===null?'':String(x.qty),'','inputmode="decimal" dir="ltr" maxlength="16" autocomplete="off"')}</section>`).join('')}
   ${partial()?check('s11partial','راجعت النقص في الحصر الجزئي وتحقّقت من كمية الطلب') : ''}
   ${input('s11note',doc?'سبب التعديل':'ملاحظة أو رقم الطلب','',doc?'مثلًا زادت مساحة المجلس':'اختياري','maxlength="300"')}
   <small>ما ينرسل شي للمورد. النسخة السابقة تبقى محفوظة في السجل.</small></div>`,doc?'حفظ النسخة الجديدة':'اعتماد الطلب',async v=>{
   if(partial()&&v.s11partial!=='on')return warn('راجع النقص في الحصر الجزئي وأكّد الكمية قبل الاعتماد.');
   if(saved()!==before&&JSON.stringify(saved())!==JSON.stringify(before))return warn('تغيّر المخزن. افتح الطلب من جديد.');
   const quantities=Object.fromEntries(offer.lines.map((x,i)=>[x.key,v['s11q'+i]]));
   const r=Materials.commitOrder(before,p,{id:uid(),at:T(),note:v.s11note||'',quantities,eventId:uid});
   if(!r.ok)return warn(r.error);
   await save(r.state,()=>stock(list,siteName));
  });
 }
 function stock(list,siteName){
  const state=saved(),l=Materials.ledger(state.events,siteName);
  const names=new Set([...collect(list,siteName).groups,...collect(list,siteName).mixing].map(g=>g.material));
  const keys=[...new Set([...Object.keys(l.materials),...names])],zero=k=>({...Materials.parseKey(k),key:k,unit:Materials.units[Materials.parseKey(k).kind],onHand:0,outstanding:0,issued:0,returned:0,warnings:[],orders:[]});
  const cards=keys.map(k=>l.materials[k]||zero(k));
  const mine=state.events.filter(e=>e.site===siteName).slice(-30).reverse();
  const oldCount=e=>e.type==='adjust'&&e.reviewSites&&e.countHold&&
   state.events.find(x=>x.type==='receive'&&x.site===e.site&&x.key===e.key&&!l.held.includes(x.id));
  const uncertain=state.events.filter(e=>(oldCount(e)||e.reviewSites?.length>1||e.shelfProof==='review')&&(e.site===siteName||e.reviewSites.includes(siteName)));
  const doc=Materials.current(state.docs,siteName),sent=doc&&!cards.some(x=>x.recount||x.siteConflict)?Materials.orderedText(doc,state.events,today(new Date(doc.at))):'';
  const held=l.held.map(id=>state.events.find(e=>e.id===id)).filter(Boolean);
  const waiting=(state.pending||[]).filter(x=>!x.done&&x.event.site===siteName&&!(x.event.type==='settle'&&l.settled?.some(v=>v.id===x.ref&&v.use===x.event.use))).map(x=>x.event),batches=[...new Set(waiting.map(e=>e.key))].map(k=>waiting.filter(e=>e.key===k));
  const settled=(l.settled||[]).map(v=>({e:state.events.find(e=>e.id===v.id),use:v.use}));
  modal('المخزن · '+E(siteName),`<div class="s11-sheet">${notice()}${status(list,siteName)}
   ${l.ok?'':`<div class="alert">${E(l.error)}</div>`}
   ${uncertain.map((e,i)=>`<section class="alert"><b>مراجعة موقع الحركة</b><p>${e.shelfProof==='review'?'عجز تراكمي في الصرف':E(Materials.types[e.type])+' '+E(format(e.qty))} · ${E(Materials.parseKey(e.key).name)} في ${E(e.site)} دون رابط كافٍ. تبقى المادة معلّقة في كل الاحتمالات حتى تتحقق من الأصلين.</p>
    ${select('s11review'+i,'الموقع الآخر محل التعارض',Object.fromEntries([['','اترك الرصيد معلّقًا'],...(oldCount(e)||e.shelfProof==='review'?[[e.site,'نفس المخزن بعد التحقق · '+e.site+' · يلزم جرد']]:[]),...e.reviewSites.map(s=>[s,s])]),'')}
    ${btn('s11identify','تأكيد الموقع بعد المراجعة','check','pale full',i)}</section>`).join('')}
   ${held.length?`<section class="alert"><b>${held.length} حركة معلّقة وما انحسبت</b><p>مربوطة بطلب ناقص أو لمادة أو موقع ثاني. قرّر على الحركة نفسها ولا تسجّلها من جديد، عشان ما تنحسب مرتين.</p>
    ${held.map((e,i)=>`<div class="s11-source">${E(Materials.types[e.type])} · ${E(Materials.parseKey(e.key).name)} · ${E(format(e.qty))}<small>${E(when(e.at))}${e.note?' · '+E(e.note):''}</small><div class="row wrapline">${e.type==='receive'?btn('s11count','وصلت فعلًا، احسبها','check','pale small',i):''}${btn('s11skip','لا تحسبها','x','quiet small',i)}</div></div>`).join('')}</section>`:''}
   ${batches.map((list,i)=>`<section class="alert"><b>حركات من نسخة ثانية تخالف سجلك</b><p>هالحركات ما دخلت رصيدك. راجع اللي صار فعلًا ثم قرّر.</p>
    ${list.map(e=>`<div class="s11-source">${E(Materials.types[e.type])} · ${E(Materials.parseKey(e.key).name)} · ${E(format(Math.abs(e.qty)))}<small>${e.type==='settle'?(e.use==='count'?'قرارها: محسوبة':'قرارها: غير محسوبة')+' · ':''}${E(when(e.at))}${e.note?' · '+E(e.note):''}</small></div>`).join('')}
    <div class="row wrapline">${btn('s11take','خذها من النسخة','check','pale small',i)}${btn('s11keep','خل سجلي مثل ما هو','x','quiet small',i)}</div></section>`).join('')}
   ${cards.map((x,i)=>`<section class="s11-group"><div class="row"><h3>${E(x.name)}</h3><b>${x.recount||x.siteConflict?'الرصيد معلّق':'موجود '+E(format(x.onHand))+' '+x.unit}</b></div>
    <small>${x.outstanding?'بالطريق '+E(format(x.outstanding))+' · ':''}مصروف ${E(format(x.issued))}${x.returned?' · مرتجع '+E(format(x.returned)):''} ${x.unit}</small>
    ${x.warnings.map(w=>`<small class="s11-warn">${E(w.text)}</small>`).join('')}
    <div class="row wrapline">${x.siteConflict?'':`${btn('s11receive','استلام','download','pale small',i)}${x.onHand>0?btn('s11issue','صرف','user','pale small',i):''}${x.issued>x.returned?btn('s11return','إرجاع','hist','pale small',i):''}${btn('s11adjust',x.recount?'إعادة الجرد':'جرد','edit','quiet small',i)}${x.outstanding?btn('s11cancel','إلغاء الباقي','x','quiet small',i):''}`}</div></section>`).join('')||'<p>ما فيه مواد بهالموقع للحين.</p>'}
   ${mine.length?`<details><summary>آخر الحركات · ${mine.length}</summary>${mine.map(e=>`<div class="s11-source">${E(Materials.types[e.type])}${e.countHold?' (فرق مستبعد)':e.resolves?' (إعادة عدّ)':''} · ${E(Materials.parseKey(e.key).name)} · ${E(format(Math.abs(e.qty)))}${e.qty<0?' نقص':''}<small>${E(when(e.at))}${e.note?' · '+E(e.note):''}</small></div>`).join('')}</details>`:''}
   ${settled.length?`<details><summary>حركات قرّرت عليها · ${settled.length}</summary>${settled.map(({e,use},i)=>`<div class="s11-source">${E(Materials.types[e.type])} · ${E(Materials.parseKey(e.key).name)} · ${E(format(e.qty))}<small>${use==='count'?'محسوبة':'غير محسوبة'} · ${E(when(e.at))}</small>${e.type==='receive'?btn('s11flip',use==='count'?'لا تحسبها':'احسبها','edit','quiet small',i):''}</div>`).join('')}</details>`:''}
   ${sent?`<details open><summary>نص آخر طلب معتمد</summary><textarea id="message" rows="5" readonly aria-label="نص الطلب">${E(marked(sent))}</textarea>${btn('s11copy','نسخ الطلب','copy','pale full')}<span id="copied" role="status" class="hint"></span></details>`:''}
   ${back('رجوع لطلب المواد')}</div>`,'',null,async(a,v)=>{
    if(a==='s11copy')return copyText($('#message').value);
    if(a==='s11back')return open(list,siteName);
    if(a==='s11identify'&&uncertain[v]){
     const e=uncertain[v],other=field('s11review'+v).value;
     const receipt=other===e.site&&oldCount(e);
     const parallel=(receipt||e.shelfProof==='review')&&other===e.site;
     if(!parallel&&!e.reviewSites.includes(other))return warn('حدّد الموقع الآخر بعد التحقق من الأصلين.');
     if(!confirm(parallel?'تحققت من الأصلين أن الحركات كلها تخص المخزن نفسه وأن المخازن الأخرى مستقلة؟ سيبقى الرصيد معلّقًا لحين الجرد.':'تحقّقت أن التعارض بين «'+e.site+'» و«'+other+'» فقط وأن باقي المخازن مستقلة؟ لن ننقل الصرف أو نغيّر الكميات.'))return;
     if(saved()!==state&&JSON.stringify(saved())!==JSON.stringify(state))return warn('تغيّر المخزن. افتحه من جديد.');
     // A local recount can already be present when the unresolved
     // snapshot arrives first. Bind confirmation to its earlier movements.
     const ids=new Set(state.events.filter(x=>x.site===e.site&&x.key===e.key&&(x.issueHold||x.countHold)).map(x=>x.id));
     const source=state.events.filter(x=>x.site!==e.site||x.key!==e.key||x.countHold||
      !x.resolves?.length||!x.resolves.every(id=>ids.has(id)));
     const decision=e.reviewOrigin||Materials.reviewDecision(source,e.key);
     const scope=Materials.reviewDecision(state.events,e.key);
     const verified={reviewDecision:decision,...(scope===decision?{}:{reviewScope:scope})};
     const events=state.events.map(x=>{
      if(receipt){
       if(x.type==='issue'&&x.site===e.site&&x.key===e.key&&!x.reviewSites)
        return {...x,issueHold:true,shelfProof:'parallel'};
       if(!x.countHold||x.key!==e.key||x.site!==e.site||x!==e&&x.reviewSites)return x;
       const {reviewSites,reviewOrigin,...rest}=x;
       return {...rest,countBasis:receipt.id,...(x===e?verified:{})};
      }
      if(parallel&&x.type==='issue'&&x.key===e.key&&x.site===e.site){
       const {reviewSites,reviewOrigin,...rest}=x;
       return x!==e&&reviewSites?x:{...rest,issueHold:true,shelfProof:'parallel',...(x===e?verified:{})};
      }
      if(x!==e)return x;
      const {shelfProof,reviewOrigin,...rest}=x;
      return {...rest,reviewSites:[other]};
     });
     return save({...state,events},()=>stock(list,siteName));
    }
    if(['s11take','s11keep'].includes(a)&&batches[v]){
     const r=Materials.review(state,batches[v].map(e=>e.id),a==='s11take',{at:T(),eventId:uid});
     if(!r.ok)return warn(r.error);
     return save(r.state,()=>stock(list,siteName));
    }
    const flip=a==='s11flip'&&settled[v];
    if(flip||['s11count','s11skip'].includes(a)&&held[v]){
     const e=flip?flip.e:held[v],use=flip?(flip.use==='count'?'skip':'count'):a==='s11count'?'count':'skip';
     const r=Materials.record(state.events,{id:uid(),at:T(),site:siteName,key:e.key,type:'settle',qty:e.qty,ref:e.id,use});
     if(!r.ok)return warn(r.error);
     return save({...state,events:r.events},()=>stock(list,siteName));
    }
    const type=({s11receive:'receive',s11issue:'issue',s11return:'return',s11adjust:'adjust',s11cancel:'cancel'})[a];
    if(type&&cards[v])move(list,siteName,cards[v],type);
   });
 }
 function move(list,siteName,x,type){
  const state=saved(),title={receive:'استلام مادة',issue:'صرف مادة',return:'إرجاع للمخزن',adjust:'جرد فعلي',cancel:'إلغاء الباقي من الطلب'}[type];
  const waiting=x.orders.filter(o=>o.outstanding>0),orders=Object.fromEntries(waiting.map(o=>[o.id,'طلب '+when(o.at)+' · باقي '+format(o.outstanding)+' '+x.unit]));
  const uses=q=>Q.calc(q).ok&&(x.kind==='thinner'?q.kind==='paint'&&(Q.num(q.thinner)||0)>0:Materials.key(q.kind,q.name)===x.key);
  const items=list.filter(b=>!b.quarantineCopy&&(b.site===siteName&&b.state!=='accepted'&&(b.items||[]).some(uses)||x.items?.[b.id]));
  const refs=Object.fromEntries([['','بدون بند محدّد'],...items.map(b=>[b.id,(b.place||'')+' · '+b.title+(type==='return'&&x.items?.[b.id]?' · مصروف '+format(x.items[b.id].used)+' '+x.unit:'')])]);
  const first=waiting[0]?.outstanding,preset=['receive','cancel'].includes(type)&&first?String(first):'';
  const waitingReview=type==='receive'&&Materials.ledger(state.events,siteName).held.some(id=>state.events.find(e=>e.id===id)?.key===x.key);
  modal(title,`<div class="s11-sheet"><h3>${E(x.name)}</h3>${waitingReview?'<div class="alert">فيه استلام معلّق لنفس المادة. إذا هي نفس الشحنة، ارجع وقرّر عليه بدل ما تسجّلها من جديد.</div>':''}<small>${x.recount?'تعارض جرد · عدّ الموجود الآن ولا تدخل فرق الجرد السابق.':'الموجود حسب السجل '+E(format(x.onHand))+' '+x.unit}${x.outstanding?' · بالطريق '+E(format(x.outstanding)):''}</small>
   ${['receive','cancel'].includes(type)&&waiting.length>(type==='cancel'?0:1)?select('s11order','الطلب',orders,waiting[0].id):''}
   ${input('s11qty',(type==='adjust'?'العدد الفعلي بالمخزن':'الكمية')+' ('+x.unit+')',preset,'','inputmode="decimal" dir="ltr" maxlength="16" autocomplete="off"')}
   ${['issue','return'].includes(type)?select('s11ref','لأي بند؟',refs,items.length===1?items[0].id:''):''}
   ${input('s11note',type==='adjust'?(x.recount?'ملاحظة إعادة الجرد':'سبب الفرق'):'ملاحظة','',type==='adjust'?'مثلًا انسكب درام':'اختياري','maxlength="300"')}
   ${back('رجوع للمخزن')}</div>`,'حفظ الحركة',async v=>{
   const typed=Q.num(v.s11qty);
   if(!Number.isFinite(typed))return warn('اكتب الكمية بالأرقام.');
   if(Materials.unclear(v.s11qty))return warn(Materials.unclear(v.s11qty));
   if(type==='adjust'&&x.recount){
    if(saved()!==state)return warn('تغيّر المخزن. افتح الجرد من جديد.');
    const r=Materials.recount(state.events,{id:uid(),at:T(),site:siteName,key:x.key,qty:v.s11qty,note:v.s11note});
    if(!r.ok)return warn(r.error);
    return save({...state,events:r.events},()=>stock(list,siteName));
   }
   // A count states what is really there. The difference is what gets logged.
   const diff=type==='adjust'?Q.sum([typed,-x.onHand]).value:typed;
   if(type==='adjust'&&diff===0)return warn('العدد مطابق للسجل، ما يحتاج تسوية.');
   if(type==='adjust'&&typed<0)return warn('العدد الفعلي ما يكون أقل من صفر.');
   const r=Materials.record(state.events,{id:uid(),at:T(),site:siteName,key:x.key,type,qty:diff,note:v.s11note||'',ref:v.s11ref||'',
    order:type==='cancel'?v.s11order:type==='receive'?waiting.find(o=>o.id===(v.s11order||waiting[0].id)&&typed<=o.outstanding)?.id||'':''});
   if(!r.ok)return warn(r.error);
   await save({...state,events:r.events},()=>{stock(list,siteName);if(r.warnings.length)warn(r.warnings.map(w=>w.text).join(' '))});
  },a=>{if(a==='s11back')stock(list,siteName)},el=>{
   if(el.name==='s11order'){const o=waiting.find(o=>o.id===el.value);if(o)field('s11qty').value=String(o.outstanding)}
  });
 }
 globalThis.Supply11=Object.freeze({plan,open,draft,csv,stock});
})();
