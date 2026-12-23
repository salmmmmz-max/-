/* Materials for one site: purchase plan, stock movements and approved documents.
 * Pure data in, plain JSON out. No DOM, storage, network or messages, inputs are never changed.
 * plan(entries, site, {review, confirmedStock}) needs a person to confirm every merge:
 *   review[group.key] = {mode:'merge'|'separate'|'skip', stock?, omit?:[row positions]}.
 * Group keys contain the exact inputs, so an edit always asks for a new review.
 * Quantities are in the base unit (litres, m2, m3, m, pieces). Money is QAR. */
(() => {
 'use strict';
 const units={paint:'لتر',tile:'م²',area:'م²',concrete:'م³',length:'م',count:'قطعة',thinner:'لتر'};
 const plainThinner='ثينر';
 const blank=v=>v==null||String(v).trim()==='';
 const clean=v=>String(v??'').replace(/[\u0000-\u001f\u007f\u2028-\u202e\u2066-\u2069]/g,' ').trim();
 const val=(v,d=0)=>blank(v)?d:Q.num(v);
 const copy=v=>JSON.parse(JSON.stringify(v));
 const freeze=v=>{if(v&&typeof v==='object'){Object.values(v).forEach(freeze);Object.freeze(v)}return v};
 const fail=(error,extra)=>({ok:false,error,...extra});
 // "1,250" can be 1.25 or 1250. A quantity that moves stock or an order is asked again, never guessed.
 const unclear=v=>{const a=Q.ambiguous(v);return a?'راجع الفاصلة في «'+a.raw+'». اكتب '+a.other+' أو '+a.read+'.':''};
 const vague=q=>{const r=Q.calc(q),w=r.ok&&r.warnings.find(w=>w.code==='separator');return w?w.label+' · '+unclear(w.raw):''};
 // «RAL 9010 — 2 درام»: after a Latin name or a number the next figure would jump in front of the name on screen.
 const said=name=>/[A-Za-z0-9][^\p{L}\p{N}]*$/u.test(name)?name+'\u200f':name;
 const ref=b=>[clean(b.place),clean(b.title)].filter(Boolean).join(' · ')||'بند بدون وصف';
 // Stock identity. Pack size is left out: 4 L tins and 16 L drums fill the same shelf.
 const key=(kind,name)=>JSON.stringify([kind,clean(name)]);
 // Remembered, because a busy store asks for the same few keys once per movement.
 const known=new Map();
 function parseKey(k){
  if(typeof k!=='string')return null;
  if(known.has(k))return known.get(k);
  let found=null;
  try{const a=JSON.parse(k);if(Array.isArray(a)&&a.length===2&&Object.hasOwn(units,a[0])&&clean(a[1])===a[1]&&a[1]&&key(...a)===k)found=Object.freeze({kind:a[0],name:a[1]})}
  catch{}
  if(known.size>=500)known.clear();
  known.set(k,found);return found;
 }

 // For questions only. Never used to decide that two products are the same.
 const loose=s=>clean(s).normalize('NFKC').toLowerCase().replace(/[\u0610-\u061a\u064b-\u065f\u0670\u0640]/g,'')
  .replace(/[أإآٱ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)%16)).replace(/[^\p{L}\p{N}]/gu,'');

 /* ---- quantities ---- */
 // Restate "thinner per pack" as "per N litres" so paints with other packs add up exactly.
 const mixBasis=q=>blank(q.thinnerPer)?(blank(q.pack)?16:q.pack):q.thinnerPer;
 const ratio=q=>val(q.thinner)/Q.num(mixBasis(q));
 const thinnerName=q=>clean(q.thinnerName)||plainThinner;
 // Need of all rows, minus one stock, rounded to whole packs once.
 function quantity(kind,items,{stock=0,price=null}={}){
  if(kind!=='thinner')return Q.total(items,{stock,price});
  const t=Q.total(items.map(q=>({...q,thinnerPer:mixBasis(q),pack:16})),{thinnerStock:stock,thinnerPrice:price,thinnerPack:items[0].thinnerPack});
  if(!t.ok)return t;
  return {ok:true,error:'',need:t.thinnerLiters,stock:val(stock),buy:t.thinnerBuy,packs:t.thinnerPacks,pack:t.thinnerPack,packLabel:'عبوة',
   unit:units.thinner,ordered:t.thinnerOrdered,surplus:t.thinnerSurplus,cost:t.thinnerCost,thinnerLiters:0,warnings:[]};
 }
 const own=(kind,q)=>kind==='thinner'?{stock:q.thinnerStock,price:q.thinnerPrice}:{stock:q.stock,price:q.price};

 /* ---- plan ---- */
 // A restored copy stands in for its original only when that one is gone and no second copy claims the same.
 function doubles(entries){
  const live=entries.filter(b=>b&&!b.trashed),ids=new Set(live.map(b=>b.id)),copies=new Map();
  for(const b of live)if(b.importedFrom)copies.set(b.importedFrom,(copies.get(b.importedFrom)||0)+1);
  return b=>b.quarantineCopy?'original':b.recoveredDraft?'draft':!b.importedFrom?'':ids.has(b.importedFrom)?'original':copies.get(b.importedFrom)>1?'twin':'';
 }
 function collect(list,siteName){
  const entries=list.filter(b=>b&&!b.trashed&&typeof b.site==='string'&&b.site.trim());
  const sites=[...new Set(entries.map(b=>b.site))];
  const site=siteName||(sites.length===1?sites[0]:'');
  const info={site,sites,groups:[],mixing:[],issues:[],questions:[],active:0,submitted:0};
  if(!site)return info;
  const seen=new Set(),buckets=new Map(),mixing=new Map(),double=doubles(list);
  const put=(map,signature,kind,name,row)=>{
   if(!map.has(signature))map.set(signature,{name,kind,rows:[],pack:row.r.pack,unit:row.r.unit});
   map.get(signature).rows.push(row);
  };
  for(const b of entries){
   if(b.site!==site)continue;
   if(b.state==='submitted')info.submitted++;
   if(!['open','assigned'].includes(b.state))continue;
   const source=ref(b),hold=reason=>info.issues.push({source,reason});
   if(double(b)||b.id&&seen.has(b.id)){
    hold(double(b)==='draft'?'مسوّدة مسترجعة، افتح البند وراجعه واحفظه أول':'نسخة مسترجعة أو مكررة، راجع الأصل أول');continue;
   }
   if(b.id)seen.add(b.id);
   info.active++;
   if(!Array.isArray(b.items)||!b.items.length){hold('ما فيه حصر');continue}
   b.items.forEach((q,i)=>{
    const r=Q.calc(q);
    if(!r.ok)return hold('حصر '+(i+1)+' · '+r.error);
    if(vague(q))return hold('حصر '+(i+1)+' · '+vague(q));
    if(typeof q.name!=='string'||!clean(q.name))return hold('حصر '+(i+1)+' · اكتب اسم المادة في الحصر');
    const row={source,q,r,id:b.id,index:i},kind=q.kind,name=clean(q.name);
    // Coats, coverage and waste change how much is needed, not which product it is.
    put(buckets,JSON.stringify([kind,name,r.pack,kind==='paint'?ratio(q):0]),kind,name,row);
    if(r.thinnerLiters)put(mixing,JSON.stringify([thinnerName(q),r.thinnerPack]),'thinner',thinnerName(q),
     {...row,r:quantity('thinner',[q],own('thinner',q))});
   });
  }
  info.groups=[...buckets.values()];info.mixing=[...mixing.values()];
  for(const g of [...info.groups,...info.mixing]){
   g.key=JSON.stringify([site,g.kind,g.rows.map(x=>[x.id,x.index,x.source,x.q])]);
   g.material=key(g.kind,g.name);
   g.multiple=g.rows.length>1;
   g.shared=g.multiple&&g.rows.some(x=>x.r.stock>0);
   g.defaults=g.kind!=='thinner'&&g.rows.some(({q})=>q.kind==='paint'&&[q.pack,q.coverage,q.coats].some(blank)||q.kind==='tile'&&blank(q.pack));
   g.varied=g.multiple&&new Set(g.rows.map(({q})=>JSON.stringify([val(q.waste),q.kind==='paint'&&[val(q.coats,2),val(q.coverage,5)]]))).size>1;
  }
  for(const [i,g] of info.groups.entries())for(const h of info.groups.slice(i+1)){
   if(g.kind!==h.kind)continue;
   if(g.name===h.name){g.different=h.different=true;info.questions.push({type:'spec',kind:g.kind,names:[g.name],packs:[g.pack,h.pack],keys:[g.key,h.key]})}
   else if(loose(g.name)&&loose(g.name)===loose(h.name)){g.similar=h.similar=true;info.questions.push({type:'name',kind:g.kind,names:[g.name,h.name],packs:[g.pack,h.pack],keys:[g.key,h.key]})}
  }
  info.groups.sort((a,b)=>Number(b.multiple)-Number(a.multiple));
  return info;
 }
 function resolve(info,options={}){
  const lines=[],errors=[],skipped=[],excluded=[];
  for(const group of [...info.groups,...info.mixing]){
   const {name,kind,key,material}=group;
   const choice=options.review?.[key]||{};
   const omit=new Set(Array.isArray(choice.omit)?choice.omit:[]);
   const rows=choice.mode==='skip'?[]:group.rows.filter((x,i)=>!omit.has(i));
   for(const x of group.rows)if(!rows.includes(x))excluded.push({kind,id:x.id,index:x.index,source:x.source,q:x.q});
   if(!rows.length){skipped.push(group);continue}
   const line=(list,r,price,merged,saved=null)=>lines.push({key,material,name,kind,rows:list,r,price,merged,saved});
   const multiple=rows.length>1,shared=multiple&&rows.some(x=>x.r.stock>0);
   const reject=reason=>errors.push({key,reason:name+' · '+reason});
   if(multiple&&!['merge','separate'].includes(choice.mode)){reject('اختر تجميع الطلب أو فصل المواد');continue}
   if(multiple&&choice.mode==='merge'){
    if(shared&&blank(choice.stock)){reject('أدخل رصيد واحد للمجموعة، حتى لو صفر');continue}
    if(shared&&unclear(choice.stock)){reject(unclear(choice.stock));continue}
    const prices=rows.map(x=>val(own(kind,x.q).price,null));
    const price=prices.every(n=>n===prices[0])?prices[0]:null;
    const r=quantity(kind,rows.map(x=>x.q),{stock:shared?choice.stock:0,price});
    if(!r.ok){reject(r.error);continue}
    line(rows,r,price,true,!shared&&r.packs!==null?rows.reduce((s,x)=>s+x.r.packs,0)-r.packs:null);
   }else for(const x of rows)line([x],x.r,val(own(kind,x.q).price,null),false);
  }
  // Two separately applied credits in the same unit could refer to one shelf.
  // Hold exports until the engineer confirms the allocations do not overlap.
  const credits=lines.filter(x=>x.r.stock>0).map(x=>x.kind==='thinner'?x.kind:x.r.unit);
  const needsStockCheck=new Set(credits).size<credits.length;
  if(needsStockCheck&&options.confirmedStock!==true)errors.push({reason:'تأكّد إن أرصدة المخزن المنفصلة ما تتكرر.'});
  const orders=lines.filter(x=>x.r.buy>0),priced=orders.filter(x=>x.r.cost!==null);
  const total=priced.reduce((s,x)=>s+x.r.cost,0);
  if(!Number.isFinite(total)||total>Number.MAX_SAFE_INTEGER)errors.push({reason:'المجموع كبير جدًا، راجع الحصر.'});
  const ready=!!info.site&&!errors.length;
  return {...info,lines,orders,errors,skipped,excluded,excludedRows:excluded.length,needsStockCheck,ready,canExport:ready&&orders.length>0,
   total:ready&&priced.length?Math.round(total*1e6)/1e6:null,priced:priced.length,missingPrice:orders.length-priced.length};
 }
 const plan=(list,siteName='',options={})=>resolve(collect(list,siteName),options);

 /* ---- stock movements ---- */
 // Events: {id, at, site, key, type, qty, ref?, order?, note?}. ref = notebook item, order = id of an order event.
 // The list is only ever added to. A mistake is corrected with an adjust event and a reason.
 const types={order:'طلب',receive:'استلام',issue:'صرف',return:'إرجاع للمخزن','return-supplier':'إرجاع للمورد',adjust:'تسوية جرد',cancel:'إلغاء الباقي من الطلب',settle:'قرار على حركة معلّقة'};
 const inward={receive:1,return:1,issue:-1,'return-supplier':-1,adjust:1,order:0,cancel:0,settle:0};
 const sum=list=>{const r=Q.sum(list);if(!r.ok)throw new RangeError(r.error);return r.value};
 const minus=(a,b)=>sum([a,-b]);
 // A need such as 10/3 L never ends in decimals. Movements stay exact, figures worked out from a need are shown to 6.
 const near=list=>Math.round(list.reduce((a,b)=>a+b,0)*1e6)/1e6;
 // Refusals name the exact figures: two decimals can show the same number twice.
 const plain=n=>near([n])?String(near([n])):n?n.toFixed(15).replace(/\.?0+$/,''):'0';
 const wholePacks=(qty,pack)=>{const n=Math.round(qty/pack);return near([n*pack])===near([qty])?n:null};
 const fields=['id','at','site','key','type','qty','ref','order','note','use'];
 const same=(a,b)=>fields.every(k=>(a[k]??'')===(b[k]??''))&&JSON.stringify(a.resolves)===JSON.stringify(b.resolves);
 const siteMessage='تعارض موقع الحركة · الصرف والطلب متوقفان. راجع النسختين الأصليتين ووحّد الاسم قبل الدمج فقط إذا كان المخزن واحدًا.';
 const identities=e=>[e,...(e.siteVariants||[])];
 // Site review identifies affected shelves only. It never creates a
 // movement or moves an issue to a different project.
 const lockedShelves=e=>e.siteVariants||e.reviewSites?
  [...identities(e),...(e.reviewSites||[]).map(site=>({site,key:e.key}))]:[];
 const recountMessage='تعارض جرد · أعد عدّ المادة وسجّل الموجود الفعلي قبل الصرف أو الطلب.';
 const needsCount=list=>{
  const closed=new Set(list.filter(e=>!e.countHold&&e.resolves).flatMap(e=>e.resolves));
  return list.filter(e=>(e.countHold||e.issueHold)&&!closed.has(e.id)).map(e=>e.id).sort();
 };
 function readEvent(e){
  if(!e||typeof e!=='object')return fail('الحركة غير مكتملة.');
  const material=typeof e.key==='string'&&parseKey(e.key);
  if(typeof e.id!=='string'||!e.id.trim()||e.id.length>80)return fail('الحركة بدون رقم.');
  if(!Number.isFinite(e.at)||e.at<0)return fail('راجع وقت الحركة.');
  if(typeof e.site!=='string'||!e.site.trim())return fail('حدّد الموقع.');
  if(!material)return fail('حدّد المادة.');
  if(!Object.hasOwn(types,e.type))return fail('نوع الحركة غير معروف.');
  const qty=Q.num(e.qty);
  if(unclear(e.qty))return fail(unclear(e.qty));
  if(e.issueHold!==undefined&&(e.type!=='issue'||e.issueHold!==true))return fail('راجع حالة الصرف.');
  if(e.countHold!==undefined&&(e.type!=='adjust'||e.countHold!==true))return fail('راجع حالة الجرد.');
  if(e.resolves!==undefined&&(e.type!=='adjust'||!Array.isArray(e.resolves)||!e.resolves.length||
     !e.resolves.every(id=>typeof id==='string'&&id.trim()&&id.length<=80&&id!==e.id)))return fail('راجع مراجع الجرد.');
  if(!Number.isFinite(qty)||qty===0&&!e.resolves||qty<0&&e.type!=='adjust')return fail('اكتب كمية أكبر من صفر.');
  if(!Q.sum([qty]).ok)return fail('راجع دقة الكمية.');
  if(material.kind==='count'&&!Number.isInteger(qty))return fail('العدد لازم يكون صحيح بدون كسور.');
  for(const k of ['ref','order','note'])if(e[k]!=null&&(typeof e[k]!=='string'||e[k].length>1400))return fail('راجع بيانات الحركة.');
  if(e.type==='adjust'&&!clean(e.note))return fail('اكتب سبب التسوية.');
  if(e.order&&!['receive','cancel'].includes(e.type))return fail('رقم الطلب يخص الاستلام أو الإلغاء فقط.');
  if(e.type==='cancel'&&!e.order)return fail('حدّد الطلب اللي تلغي باقيه.');
  if(e.type==='settle'?!['count','skip'].includes(e.use)||blank(e.ref):e.use!=null)return fail('حدّد القرار على الحركة المعلّقة.');
  const out={id:e.id,at:e.at,site:e.site,key:e.key,type:e.type,qty};
  if(e.reviewSites!==undefined){
   const sites=e.reviewSites;
   if(!(e.type==='issue'||e.type==='adjust'&&qty<0||e.type==='return-supplier')||!Array.isArray(sites)||!sites.length||new Set(sites).size!==sites.length||
      !sites.every(s=>typeof s==='string'&&s.trim()&&s!==e.site&&s.length<10000))return fail(siteMessage);
   out.reviewSites=sites.slice();
  }
  if(e.siteVariants!==undefined){
   if(!Array.isArray(e.siteVariants)||!e.siteVariants.length)return fail(siteMessage);
   out.siteVariants=[];
   for(const v of e.siteVariants){
    if(v?.id!==e.id||v.siteVariants!==undefined)return fail(siteMessage);
    const other=readEvent(v);
    if(!other.ok)return fail(siteMessage);
    out.siteVariants.push(other.event);
   }
  }
  if(e.issueHold)out.issueHold=true;
  if(e.shelfProof!==undefined){
   if(e.type!=='issue'||!(e.shelfProof==='parallel'&&e.issueHold||e.shelfProof==='review'&&e.reviewSites))return fail(siteMessage);
   out.shelfProof=e.shelfProof;
  }
  if(e.countHold)out.countHold=true;
  if(e.countBasis!==undefined){
   if(!e.countHold||typeof e.countBasis!=='string'||!e.countBasis.trim()||e.countBasis.length>80)return fail(recountMessage);
   out.countBasis=e.countBasis;
  }
  if(e.reviewOrigin!==undefined){
   if(!e.reviewSites||typeof e.reviewOrigin!=='string'||!e.reviewOrigin)return fail(siteMessage);
   out.reviewOrigin=e.reviewOrigin;
  }
  if(e.reviewHistory!==undefined){
   if(!(e.reviewSites||e.reviewDecision)||!Array.isArray(e.reviewHistory)||!e.reviewHistory.length||
      !e.reviewHistory.every(x=>typeof x==='string'&&x))return fail(recountMessage);
   out.reviewHistory=[...new Set(e.reviewHistory)];
  }
  if(e.reviewScope!==undefined){
   if(!e.reviewDecision||typeof e.reviewScope!=='string'||!e.reviewScope)return fail(recountMessage);
   out.reviewScope=e.reviewScope;
  }
  if(e.reviewDecision!==undefined){
   if(!(e.countBasis||e.shelfProof==='parallel')||typeof e.reviewDecision!=='string'||!e.reviewDecision)return fail(recountMessage);
   out.reviewDecision=e.reviewDecision;
  }
  if(e.resolves)out.resolves=e.resolves.slice();
  if(e.use)out.use=e.use;
  for(const k of ['ref','order','note'])if(!blank(e[k]))out[k]=e[k];
  return {ok:true,event:out};
 }
 // Stored order and device clocks can differ, so totals never depend on list order.
 // At one instant incoming comes first: a delivery and its issue share a timestamp.
 const chronological=list=>list.slice().sort((a,b)=>a.at-b.at||(inward[b.type]*Math.sign(b.qty))-(inward[a.type]*Math.sign(a.qty))||(a.id<b.id?-1:a.id>b.id?1:0));
 function unique(events){
  const seen=new Map(),conflicts=[];
  for(const e of events){
   if(!seen.has(e.id))seen.set(e.id,e);
   else if(!same(seen.get(e.id),e))conflicts.push(e.id);
  }
  return {events:[...seen.values()],conflicts};
 }
 // Reconstruct a possible old deficit, never a spendable balance. Only
 // differences tied to a verified common receipt are alternatives. Legacy
 // holds alone say nothing about whether the counts were consecutive.
 function reviewDecision(events,key){
  // Canonical comparison of the exact unresolved backup. No names inferred.
  return JSON.stringify(events.filter(e=>e.key===key).map(e=>[
   ...fields.map(f=>e[f]??null),e.resolves,e.siteVariants,e.countHold,e.countBasis
  ]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0).concat(
   events.filter(e=>e.key===key&&e.reviewSites).map(e=>[e.site,e.reviewSites])));
 }
 function deductionDeficit(group){
  const list=chronological(sift(unique(group).events).counted);
  const open=new Set(needsCount(list));
  const receipts=new Set(list.filter(e=>e.type==='receive').map(e=>e.id));
  // A shortfall produced by issues alone belongs to issue review.
  // Never reopen a verified or settled count for that same shortfall.
  if(!list.some(e=>e.type==='return-supplier'||e.type==='adjust'&&e.qty<0&&
     !e.resolves&&(!e.countHold||open.has(e.id)&&!receipts.has(e.countBasis))))return false;
  // Apply resolved issues and their correction together. An intermediate
  // overdraft in that exact set is no longer evidence of a missing receipt.
  // Consume each issue once, even on replay or with skewed device clocks.
  const settled=new Map(list.filter(e=>e.issueHold&&!open.has(e.id)).map(e=>[e.id,-e.qty]));
  let running=0;
  for(const e of list){
   if(e.issueHold&&!open.has(e.id))continue;
   if(e.countHold&&(!open.has(e.id)||receipts.has(e.countBasis)))continue;
   const deltas=[running,inward[e.type]*e.qty];
   if(!e.countHold)for(const id of e.resolves||[]){
    if(settled.has(id)){deltas.push(settled.get(id));settled.delete(id)}
   }
   const n=Q.sum(deltas);
   if(!n.ok||n.value<0)return true;
   running=n.value;
  }
  return false;
 }
 function balance(k,list){
  // Retain both original readings for audit. Neither difference moves stock.
  const recount=needsCount(list);
  list=list.filter(e=>!e.countHold);
  const {kind,name}=parseKey(k),of=type=>list.filter(e=>e.type===type),qty=l=>sum(l.map(e=>e.qty));
  const orders=chronological(of('order')).map(e=>({id:e.id,at:e.at,ordered:e.qty,received:0,cancelled:0,outstanding:e.qty,over:0}));
  let unordered=0;
  const receipts=chronological(of('receive')),linked=e=>orders.find(o=>o.id===e.order);
  for(const e of receipts){const o=linked(e);if(o)o.received=sum([o.received,e.qty])}
  for(const e of of('cancel')){const o=linked(e);if(o)o.cancelled=sum([o.cancelled,e.qty])}
  for(const o of orders){const left=sum([o.ordered,-o.cancelled,-o.received]);o.outstanding=Math.max(0,left);o.over=Math.max(0,-left)}
  // A delivery with no order number closes the oldest open order placed before it, never a later one.
  for(const e of receipts)if(!linked(e)){
   let left=e.qty;
   for(const o of orders.filter(o=>o.at<=e.at)){
    const take=Math.min(left,o.outstanding);if(!take)continue;
    o.received=sum([o.received,take]);o.outstanding=minus(o.outstanding,take);left=minus(left,take);
   }
   unordered=sum([unordered,left]);
  }
  const items={};
  for(const e of [...of('issue'),...of('return')]){
   const to=e.ref||'',it=Object.hasOwn(items,to)?items[to]:items[to]={issued:0,returned:0,used:0};
   const f=e.type==='issue'?'issued':'returned';
   it[f]=sum([it[f],e.qty]);it.used=minus(it.issued,it.returned);
  }
  let running=0,negativeAt=null;
  for(const e of chronological(list)){running=sum([running,inward[e.type]*e.qty]);if(running<0&&negativeAt===null)negativeAt=e.at}
  // Bought directly with no order logged is normal, not an over-delivery.
  const over=orders.length?sum([unordered,...orders.map(o=>o.over)]):0,warnings=[];
  if(recount.length)warnings.push({code:'recount',text:recountMessage});
  if(over)warnings.push({code:'over-delivery',qty:over,text:'وصل '+plain(over)+' '+units[kind]+' زيادة عن المطلوب.'});
  if(running<0)warnings.push({code:'negative',qty:-running,text:'المصروف أكثر من الموجود بـ '+plain(-running)+' '+units[kind]+'. راجع الحركات أو سجّل جرد.'});
  else if(negativeAt!==null)warnings.push({code:'late-entry',at:negativeAt,text:'فيه صرف مسجّل قبل وقت استلامه. راجع أوقات الحركات.'});
  for(const [id,it] of Object.entries(items))if(it.used<0)warnings.push({code:'over-return',ref:id,qty:-it.used,text:'المرتجع أكثر من المصروف. راجع الحركات.'});
  return {key:k,kind,name,unit:units[kind],onHand:recount.length?null:running,
   ...(recount.length?{recount,bookBalance:running}:{}),ordered:qty(of('order')),received:qty(of('receive')),
   outstanding:sum(orders.map(o=>o.outstanding)),issued:qty(of('issue')),returned:qty(of('return')),
   returnedSupplier:qty(of('return-supplier')),adjusted:qty(of('adjust')),overDelivered:over,unordered,orders,items,warnings};
 }
 // {ok, materials:{[key]: balance}, conflicts:[ids], invalid:[ids], held:[ids]}. Listed rows are never counted.
 // A movement that names an order must match that order's site and material. Otherwise it is held for
 // review and not counted: a restored file can carry links that record() would have refused.
 // A person settles a held movement once: count it without the order, or never count it. The decision
 // stays with that movement, so a later, fuller restore cannot add the same delivery a second time.
 // The person can change the decision. The latest one holds.
 const verdicts=list=>{const m=new Map();for(const e of chronological(list))if(e.type==='settle')m.set(e.ref,e);return m};
 function sift(list,forced=new Map()){
  const orders=new Map(list.filter(e=>e.type==='order').map(e=>[e.id,e])),verdict=verdicts(list),held=[],settled=[];
  const counted=list.flatMap(e=>{
   const v=verdict.get(e.id),use=forced.get(e.id)||(v&&v.site===e.site&&v.key===e.key&&v.qty===e.qty?v.use:'');
   if(use)settled.push({id:e.id,site:e.site,use});
   if(use==='skip')return [];
   const o=e.order&&orders.get(e.order);
   if(!e.order||o&&o.site===e.site&&o.key===e.key)return [e];
   if(use==='count'&&e.type==='receive'){const {order,...rest}=e;return [rest]}
   held.push(e);return [];
  });
  return {counted,held,settled};
 }
 function ledger(events,site){
  const good=[],invalid=[];
  for(const e of Array.isArray(events)?events:[]){const r=readEvent(e);r.ok?good.push(r.event):invalid.push(e?.id??null)}
  const u=unique(good),parts=sift(u.events),mine=parts.counted.filter(e=>e.site===site),materials=Object.create(null);
  const held=parts.held.filter(e=>e.site===site).map(e=>e.id),settled=parts.settled.filter(e=>e.site===site).map(({id,use})=>({id,use}));
  try{for(const k of new Set(mine.map(e=>e.key)))materials[k]=balance(k,mine.filter(e=>e.key===k))}
  catch(e){if(e instanceof RangeError)return fail(e.message,{materials:{},conflicts:u.conflicts,invalid,held,settled});throw e}
  // A missing movement on the alternate shelf must not look like an empty,
  // untracked shelf. Keep both identities locked even after a fresh import.
  for(const e of u.events)for(const v of lockedShelves(e))if(v.site===site){
   const b=materials[v.key]??=balance(v.key,[]);
   if(!b.siteConflict)b.warnings.push({code:'site',text:siteMessage});
   b.siteConflict=true;b.onHand=null;
  }
  return {ok:true,error:'',site,materials,conflicts:u.conflicts,invalid,held,settled};
 }
 const empty=k=>balance(k,[]);
 // Returns a new list, or a refusal that leaves the caller's list as it was.
 // Only a newly entered absolute count can release this shelf. A zero
 // difference is still a meaningful confirmation of the physical balance.
 function recount(events,raw){
  const l=ledger(events,raw.site),b=l.materials?.[raw.key];
  if(b?.siteConflict)return fail(siteMessage);
  if(!l.ok||!b?.recount)return fail('تغيّر الجرد. افتح المخزن من جديد.');
  const actual=Q.num(raw.qty);
  if(blank(raw.qty)||unclear(raw.qty)||!Number.isFinite(actual)||actual<0)return fail('اكتب العدد الفعلي أو صفر.');
  const diff=Q.sum([actual,-b.bookBalance]);
  if(!diff.ok)return fail(diff.error);
  return append(events,{...raw,type:'adjust',qty:diff.value,resolves:b.recount},true);
 }
 function record(events,raw){return append(events,raw,false)}
 function append(events,raw,fresh){
  const r=readEvent(raw);
  if(!r.ok)return r;
  const e=r.event,old=events.find(x=>x.id===e.id);
  if(old)return same(old,e)?{ok:true,error:'',events,duplicate:true,warnings:[]}:fail('رقم الحركة مستخدم لحركة ثانية.');
  const now=ledger(events,e.site);
  if(!now.ok)return now;
  const b=now.materials[e.key]||empty(e.key),u=' '+b.unit;
  if(b.siteConflict||e.siteVariants||e.reviewSites)return fail(siteMessage);
  if(e.issueHold)return fail(recountMessage);
  if(e.countHold||!fresh&&e.resolves||b.recount&&!fresh&&['issue','return-supplier','adjust','order'].includes(e.type))return fail(recountMessage);
  if(e.order&&!b.orders.some(o=>o.id===e.order))return fail('ما لقينا الطلب لنفس المادة والموقع.');
  if(e.type==='settle'){
   const x=events.find(x=>x.id===e.ref);
   const before=now.settled.find(v=>v.id===e.ref);
   if(!x||!before&&!now.held.includes(e.ref)||x.key!==e.key||x.qty!==e.qty)return fail('الحركة مو معلّقة أو تغيّرت. افتح المخزن من جديد.');
   if(before?.use===e.use)return fail('هذا هو القرار المسجّل من قبل.');
   // A new decision must hold even when the phone clock went back since the first one.
   if(before)e.at=Math.max(e.at,verdicts(events).get(e.ref).at+1);
   if(e.use==='count'&&x.type!=='receive')return fail('هالحركة تنشال من الحساب فقط.');
  }
  if(e.type==='cancel'){
   const left=b.orders.find(o=>o.id===e.order)?.outstanding??0;
   if(e.qty>left)return fail('الباقي من الطلب '+plain(left)+u+' فقط.');
  }
  if(['issue','return-supplier'].includes(e.type)&&e.qty>b.onHand)
   return fail('الموجود '+plain(Math.max(0,b.onHand))+u+' وطلبت '+(e.type==='issue'?'صرف ':'إرجاع ')+plain(e.qty)+u+'. سجّل الاستلام أول أو قلّل الكمية.');
  if(e.type==='return'){
   const used=b.items[e.ref||'']?.used??0;
   if(!e.ref&&e.qty>used&&Object.values(b.items).some(x=>x.used>0))return fail('حدّد البند اللي رجعت منه المادة.');
   if(e.qty>used)return fail('المصروف '+(e.ref?'لهذا البند ':'')+plain(Math.max(0,used))+u+' فقط، ما ينرجع '+plain(e.qty)+u+'.');
  }
  if(e.type==='adjust'&&!fresh&&e.qty<0&&-e.qty>b.onHand)return fail('التسوية تخلّي الرصيد أقل من صفر.');
  const next=[...events,e],after=ledger(next,e.site);
  if(!after.ok)return after;
  if(e.type==='settle'&&b.onHand>=0&&(after.materials[e.key]?.onHand??0)<0)return fail('انصرف من هالكمية. سجّل جرد أول بدل ما تشيلها.');
  const codes=new Set(b.warnings.map(w=>w.code+w.qty));
  return {ok:true,error:'',events:next,duplicate:false,balance:after.materials[e.key]||empty(e.key),
   warnings:(after.materials[e.key]?.warnings||[]).filter(w=>!codes.has(w.code+w.qty))};
 }
 // Which movements of one list rest on its own decisions, when those are replaced by the forced ones: stock
 // issued that was not there otherwise, its returns, and counts of the shelf made after deciding. Each list is
 // judged by its own history, so stock that arrives later in the other notebook never pays for them.
 function resting(list,{site,key:k,forced}){
  const run=f=>chronological(sift(list,f).counted.filter(e=>e.site===site&&e.key===k)),step=e=>e.countHold?0:inward[e.type]*e.qty;
  const own=new Map(),out=[],refs=new Set();
  let total=0;
  for(const e of run()){total=sum([total,step(e)]);own.set(e.id,total)}
  const since=Math.min(...list.filter(e=>e.type==='settle'&&forced.has(e.ref)).map(e=>e.at));
  total=0;
  for(const e of run(forced)){
   const next=sum([total,step(e)]),back=e.type==='return'&&refs.has(e.ref||'');
   if(back||e.type==='adjust'&&e.at>=since||step(e)<0&&next<0&&own.get(e.id)>=0){out.push(e);if(e.type==='issue')refs.add(e.ref||'');continue}
   total=next;
  }
  return out;
 }
 // Restoring a backup: union by id. Same id with other content is reported, the local one stays.
 // waiting: what an earlier restore already set aside here. It never enters by restoring again.
 function mergeEvents(local,incoming,waiting=[]){
  const invalid=[],good=[];
  for(const e of incoming){const r=readEvent(e);r.ok?good.push(r.event):invalid.push(e?.id??null)}
  // Two notebooks can decide differently on one held delivery. The local decision stays, and whatever in the
  // file rests on the other one waits aside for the person. A decision made after seeing the local one is a
  // correction, so it is taken, unless something recorded here rests on the old one.
  const has=new Set(local.map(e=>e.id)),ids=new Set(good.map(e=>e.id)),mine=verdicts(local),theirs=verdicts(good),decisions=new Set(),aside=new Map();
  const wait=(list,ref)=>{for(const e of list)if(!has.has(e.id)&&!aside.get(e.id)){const known=aside.has(e.id);aside.set(e.id,ref);if(!known)decisions.add(ref)}};
  for(const x of waiting)if(ids.has(x.event.id)){const ref=x.ref||(x.event.type==='settle'?x.event.ref:'');aside.set(x.event.id,ref);if(!x.done&&ref)decisions.add(ref)}
  const settles=ref=>good.filter(e=>e.type==='settle'&&e.ref===ref),shelf=e=>e.site+'\n'+e.key,corrections=new Map(),stay=new Map();
  const put=(m,t,use)=>{if(!m.has(shelf(t)))m.set(shelf(t),{site:t.site,key:t.key,forced:new Map()});m.get(shelf(t)).forced.set(t.ref,use)};
  for(const [ref,t] of theirs){
   const v=mine.get(ref);
   if(!v||v.use===t.use)continue;
   if(ids.has(v.id)&&!has.has(t.id)&&!aside.has(t.id))put(corrections,t,t.use);
   else{if(!has.has(t.id))wait(settles(ref),ref);put(stay,v,v.use)}
  }
  for(const g of corrections.values())if(resting(local,g).length)for(const ref of g.forced.keys()){wait(settles(ref),ref);put(stay,mine.get(ref),mine.get(ref).use)}
  for(const g of stay.values())wait(resting(good,g),[...g.forced.keys()][0]);
  const join=()=>unique([...local,...good.filter(e=>!aside.has(e.id))]);
  // A return comes in only when an issue counted here covers it. Otherwise it waits, next to its issue if that waits.
  const use=e=>JSON.stringify([e.site,e.key,e.ref||'']),out=new Map(),coming=new Set(good.filter(e=>e.type==='return'&&!has.has(e.id)&&!aside.has(e.id)).map(e=>e.id));
  if(coming.size){
   const all=join().events;
   for(const e of all)if(e.type==='issue'||e.type==='return'&&!coming.has(e.id))out.set(use(e),sum([out.get(use(e))||0,e.type==='issue'?e.qty:-e.qty]));
   for(const e of chronological(all.filter(e=>coming.has(e.id)))){
    const left=minus(out.get(use(e))||0,e.qty);
    if(left>=0){out.set(use(e),left);continue}
    const ref=aside.get(good.find(x=>x.type==='issue'&&aside.has(x.id)&&use(x)===use(e))?.id);
    if(ref)wait([e],ref);else aside.set(e.id,'');
   }
  }
  const u=join();
  // A shared id in different warehouses is evidence of a conflict, never
  // authority to move inventory. Store the alternate records outside totals.
  const sources=new Map();
  for(const e of good){
   if(!sources.has(e.id))sources.set(e.id,[]);
   sources.get(e.id).push(e);
  }
  // Keep the alert's original movement set before a later file adds
  // recounts or other movements. Confirmation may happen after either.
  const origins=new Map();
  const origin=e=>{
   if(!origins.has(e.key))origins.set(e.key,reviewDecision(local,e.key));
   return origins.get(e.key);
  };
  let siteChanged=false;
  u.events=u.events.map(e=>{
   if(has.has(e.id)&&e.reviewSites&&!e.reviewOrigin)e={...e,reviewOrigin:origin(e)};
   const variants=(e.siteVariants||[]).slice();
   if(['issue','adjust','return-supplier'].includes(e.type)){
    const sites=new Set(e.reviewSites);
    for(const other of sources.get(e.id)||[])if(same(e,other)){
     for(const site of other.reviewSites||[])sites.add(site);
     if(other.shelfProof==='review')e={...e,shelfProof:'review'};
    }
    if(sites.size!==(e.reviewSites?.length||0)){
     // Reopen the alert for new evidence. Remember only exact decisions
     // made here, inactive until the warehouse is confirmed again.
     const {reviewOrigin,reviewDecision,reviewScope,...record}=e;
     e={...record,reviewSites:[...sites]};
     if(reviewDecision)e.reviewHistory=[...new Set([...(e.reviewHistory||[]),reviewDecision,...(reviewScope?[reviewScope]:[])])];
     siteChanged=true;
    }
   }
   if(e.type==='issue'&&!e.issueHold&&sources.get(e.id)?.some(v=>v.issueHold&&same(e,v)))e={...e,issueHold:true};
   for(const incoming of sources.get(e.id)||[])for(const v of identities(incoming)){
    if(v.site===e.site&&v.key===e.key||variants.some(x=>same(x,v)))continue;
    const {siteVariants,...snapshot}=v;
    variants.push(snapshot);siteChanged=true;
   }
   return variants.length?{...e,siteVariants:variants}:e;
  });
  // A count can include a shipment recorded only on the other device. Compare all
  // stock changes, ignoring device clocks. Suspend only adjustments, never receipts
  // or a shared prefix. Replaying either subset cannot start another fork.
  // Keep evidence of a fork only when we actually see two sides with
  // identical receipt identity and content. Replaying an old combined
  // ledger cannot manufacture that evidence for already held differences.
  const shared=new Map(),basis=new Map();
  const readingsOrDebits=new Set(u.events.filter(e=>['adjust','issue','return-supplier'].includes(e.type)).map(e=>e.id));
  const theirsCounted=new Set(sift(unique(good).events).counted.map(e=>e.id));
  for(const e of sift(unique(local).events).counted)if(e.type==='receive'&&theirsCounted.has(e.id)&&!lockedShelves(e).length&&
    sources.get(e.id)?.some(other=>same(e,other)&&!lockedShelves(other).length))
   shared.set(shelf(e),e.id);
  const forks=new Map(),heldIds=new Set(good.filter(e=>e.countHold).map(e=>e.id));
  for(const e of u.events){
   if((!inward[e.type]&&e.type!=='settle')||(has.has(e.id)&&ids.has(e.id)))continue;
   const k=shelf(e);
   if(!forks.has(k))forks.set(k,[[],[]]);
   forks.get(k)[has.has(e.id)?0:1].push(e.id);
  }
  for(const [k,[left,right]] of forks)if(left.length&&right.length){
   const parallel=left.some(id=>readingsOrDebits.has(id))&&right.some(id=>readingsOrDebits.has(id));
   for(const id of [...left,...right]){
    if(parallel&&!heldIds.has(id)&&shared.has(k))basis.set(id,shared.get(k));
    heldIds.add(id);
   }
  }
  u.events=u.events.map(e=>{
   if(e.type!=='adjust'||!heldIds.has(e.id)||e.countBasis)return e;
   const prior=sources.get(e.id)?.find(v=>v.countBasis&&same(e,v));
   const receipt=prior?.countBasis||(!e.countHold&&basis.get(e.id));
   return {...e,countHold:true,...(receipt?{countBasis:receipt}:{})};
  });
  return {events:u.events,siteChanged,added:u.events.length-unique(local).events.length,conflicts:u.conflicts,decisions:[...decisions],
   pending:good.filter(e=>aside.has(e.id)).map(event=>({event,ref:aside.get(event.id),done:false})),invalid,held:sift(u.events).held.map(e=>e.id)};
 }
 // What is still to be bought: need - used on these items - on hand - on the way, each counted once.
 // Extra use on one item is reported and never covers another item's need.
 function remaining(p,events){
  if(!p?.ready)return fail(p?.errors?.[0]?.reason||'كمّل مراجعة المواد أول.');
  const l=ledger(events,p.site);
  if(!l.ok)return l;
  const byKey=new Map();
  for(const x of p.lines){if(!byKey.has(x.material))byKey.set(x.material,[]);byKey.get(x.material).push(x)}
  const out=[];
  for(const [k,list] of byKey){
   const b=l.materials[k]||empty(k),kind=list[0].kind,rows=list.flatMap(x=>x.rows),packs=[...new Set(list.map(x=>x.r.pack))];
   // The pack only matters for rounding, need is summed in the base unit.
   const base=qs=>kind==='thinner'?qs:qs.map(q=>({...q,pack:rows[0].q.pack}));
   if(b.siteConflict)return fail(b.name+' · '+siteMessage);
   if(b.recount)return fail(b.name+' · '+recountMessage);
   const open=[],credit=[],over=[];
   let used=0;
   for(const id of new Set(rows.map(x=>x.id))){
    const qs=base(rows.filter(x=>x.id===id).map(x=>x.q)),need=quantity(kind,qs).need,u=Math.max(0,b.items[id]?.used??0);
    used=sum([used,u]);
    if(u<need){open.push(...qs);credit.push(u)}
    else if(u>need)over.push({id,need,used:u});
   }
   const need=quantity(kind,base(rows.map(x=>x.q)));
   const stock=sum([...credit,Math.max(0,b.onHand),b.outstanding]);
   const r=open.length?quantity(kind,open,{stock}):null;
   if(r&&!r.ok)return fail(r.error);
   out.push({key:k,kind,name:list[0].name,unit:units[kind],need:need.need,used,onHand:b.onHand,onOrder:b.outstanding,loose:Math.max(0,b.items['']?.used??0),ordered:r?r.ordered:0,
    toBuy:r?r.buy:0,packs:packs.length>1?null:r?r.packs:packs[0]===null?null:0,pack:packs.length>1?null:packs[0],over});
  }
  return {ok:true,error:'',site:p.site,lines:out};
 }

 /* ---- approved documents ---- */
 const stamp=at=>Number.isFinite(at)&&at>=0;
 // What was approved, enough to redo the sums later without the notebook.
 function snapshot(p){
  return {site:p.site,total:p.total,missingPrice:p.missingPrice,
   lines:p.lines.map(({material,name,kind,rows,r,price,merged})=>({key:material,name,kind,merged,unit:r.unit,pack:r.pack,packLabel:r.packLabel,price,
    need:r.need,stock:r.stock,buy:r.buy,packs:r.packs,ordered:r.ordered,surplus:r.surplus,cost:r.cost,
    rows:rows.map(x=>({id:x.id,index:x.index,source:x.source,q:x.q,need:x.r.need}))})),
   excluded:p.excluded.map(({kind,id,index,source,q})=>({kind,id,index,source,q}))};
 }
 function approve(p,{id,at,note=''}={}){
  if(!p?.ready||!p.lines?.length)return fail(p?.errors?.[0]?.reason||'كمّل مراجعة المواد قبل الاعتماد.');
  if(typeof id!=='string'||!id.trim())return fail('المستند بدون رقم.');
  if(!stamp(at))return fail('راجع وقت الاعتماد.');
  return {ok:true,error:'',doc:freeze(copy({format:'daftar-materials-1',id,version:1,at,note:clean(note),...snapshot(p),history:[]}))};
 }
 // A new version of the same document. Every earlier version stays readable inside it.
 function revise(doc,p,{at,note=''}={}){
  if(p?.site!==doc.site)return fail('المستند لموقع ثاني.');
  if(!clean(note))return fail('اكتب سبب التعديل.');
  if(stamp(at)&&at<doc.at)return fail('تاريخ الجهاز أقدم من آخر اعتماد. راجع الساعة.');
  const next=approve(p,{id:doc.id,at,note});
  if(!next.ok)return next;
  const {history,...old}=doc;
  return {ok:true,error:'',doc:freeze(copy({...next.doc,version:doc.version+1,history:[...history,old]}))};
 }
 // The part of an item that decides quantity. Renaming a wall or typing ٥ for 5 is no change.
 function meaning(q){
  const paint=q.kind==='paint',n=v=>Q.num(v);
  return JSON.stringify([q.kind,clean(q.name),blank(q.pack)?null:n(q.pack),val(q.waste),paint&&[val(q.coats,2),val(q.coverage,5),val(q.thinner)&&[val(q.thinner),n(mixBasis(q)),thinnerName(q)],val(q.thinnerPack,20)],
   (q.rows||[]).map(r=>[r?.l,r?.w,r?.h,r?.n,r?.subtract].map((v,i)=>i===3?val(v,1):blank(v)?0:n(v)))]);
 }
 const belongs=(line,q)=>{
  if(line.kind==='thinner')return q.kind==='paint'&&val(q.thinner)>0&&key('thinner',thinnerName(q))===line.key&&val(q.thinnerPack,20)===line.pack;
  return q.kind===line.kind&&key(q.kind,q.name)===line.key&&val(q.pack,{paint:16,tile:1.44}[q.kind]??null)===line.pack;
 };
 // The same product bought in another pack size: the wall still needs it, only the packs change.
 const repacked=(line,q)=>line.kind==='thinner'?q.kind==='paint'&&val(q.thinner)>0&&key('thinner',thinnerName(q))===line.key:q.kind===line.kind&&key(q.kind,q.name)===line.key;
 const inPack=(line,q)=>line.kind==='thinner'?{...q,thinnerPack:line.pack}:{...q,...(val(q.thinner)?{thinnerPer:mixBasis(q)}:{}),pack:line.pack??''};
 // Items have no ids of their own, and deleting the first one shifts the rest. Match unchanged
 // content first across the whole document, then position, then any item of the same material.
 function pair(doc,live){
  const slots=[...doc.lines.flatMap(line=>line.rows.map(row=>({line,row}))),...doc.excluded.map(row=>({row}))];
  const found=new Map(),at=new Map(),used=new Set(),cls=s=>(s.line||s.row).kind==='thinner'?'t':'m';
  const material=(s,q)=>s.line?belongs(s.line,q):cls(s)==='t'?val(q.thinner)>0&&thinnerName(q)===thinnerName(s.row.q):key(q.kind,q.name)===key(s.row.q.kind,s.row.q.name);
  const steps=[(s,q,i)=>i===s.row.index&&meaning(q)===meaning(s.row.q),(s,q)=>meaning(q)===meaning(s.row.q),(s,q,i)=>i===s.row.index&&material(s,q),(s,q)=>!!s.line&&material(s,q),(s,q,i)=>!!s.line&&i===s.row.index&&repacked(s.line,q),(s,q)=>!!s.line&&repacked(s.line,q)];
  for(const step of steps)for(const s of slots){
   if(found.has(s.row))continue;
   const items=live.get(s.row.id)?.items||[],tag=i=>cls(s)+s.row.id+'#'+i;
   const i=items.findIndex((q,i)=>q&&!used.has(tag(i))&&step(s,q,i));
   if(i>=0){used.add(tag(i));found.set(s.row,items[i]);at.set(s.row,tag(i))}
  }
  return {found,used,at,slots,cls};
 }
 function impact(doc,entries){
  // A copy approved while it stood alone is held again when its original or a second copy turns up, the same as in the plan.
  const double=doubles(entries),here=entries.filter(b=>b&&!b.trashed&&b.site===doc.site),copies=new Map(here.filter(double).map(b=>[b.id,double(b)]));
  const live=new Map(here.filter(b=>!copies.has(b.id)).map(b=>[b.id,b]));
  const {found,used}=pair(doc,live);
  const lines=doc.lines.map(line=>{
   const changes=[],now=[];
   for(const row of line.rows){
    const q=found.get(row),add=(type,extra)=>changes.push({type,id:row.id,source:row.source,oldNeed:row.need,newNeed:null,...extra});
    if(!q&&copies.has(row.id)){copies.get(row.id)==='original'?add('held',{newNeed:0}):add('invalid',{error:'نسختين لنفس البند، راجع وحدة منهم'});continue}
    if(!q){add('deleted',{newNeed:0});continue}
    const r=quantity(line.kind,[q]);
    if(!r.ok||vague(q)){add('invalid',{error:r.error||vague(q)});continue}
    const same=belongs(line,q);
    now.push(q);
    if(r.need!==row.need||!same)add('changed',{newNeed:r.need,...(same?{}:{newPack:r.pack})});
   }
   return {line,changes,now};
  });
  // New measurements of a material this document already covers. Rows left out at approval stay out.
  for(const b of live.values()){
   if(!['open','assigned'].includes(b.state))continue;
   for(const [i,q] of (b.items||[]).entries()){
    if(!Q.calc(q).ok||vague(q))continue;
    for(const x of lines){
     const tag=(x.line.kind==='thinner'?'t':'m')+b.id+'#'+i;
     if(used.has(tag)||!belongs(x.line,q))continue;
     used.add(tag);x.now.push(q);
     x.changes.push({type:'added',id:b.id,source:ref(b),oldNeed:0,newNeed:quantity(x.line.kind,[q]).need});
    }
   }
  }
  // Measured after approval and not in this order at all, a swapped product for example.
  const uncovered=[];
  for(const b of live.values()){
   if(!['open','assigned'].includes(b.state))continue;
   for(const [i,q] of (b.items||[]).entries()){
    if(!Q.calc(q).ok||!clean(q.name)||vague(q))continue;
    for(const [t,kind,name] of [['m',q.kind,clean(q.name)],...(q.kind==='paint'&&val(q.thinner)>0?[['t','thinner',thinnerName(q)]]:[])])
     if(!used.has(t+b.id+'#'+i))uncovered.push({key:key(kind,name),kind,name,id:b.id,source:ref(b),unit:units[kind],need:quantity(kind,[q]).need});
   }
  }
  const affected=lines.filter(x=>x.changes.length).map(({line,changes,now})=>{
   const invalid=changes.some(c=>c.type==='invalid');
   // The new order is counted in the pack bought now. Several sizes at once have no single answer: the need stays, the order is reviewed.
   const packs=[...new Set(now.map(q=>quantity(line.kind,[q]).pack))],mixed=!invalid&&packs.length>1,moved=packs.length===1&&packs[0]!==line.pack;
   const prices=[...new Set(now.map(q=>val(own(line.kind,q).price,null)))],price=moved?prices.length===1?prices[0]:null:line.price;
   const r=invalid?null:now.length?quantity(line.kind,mixed?now.map(q=>inPack(line,q)):now,{stock:line.stock,price}):{need:0,buy:0,packs:line.packs===null?null:0,ordered:0,cost:line.price===null?null:0};
   const order=mixed?null:r;
   return {key:line.key,name:line.name,kind:line.kind,unit:line.unit,pack:line.pack,packLabel:line.packLabel,mixed,newPack:packs.length===1?packs[0]:line.pack,
    oldNeed:line.need,newNeed:r?.need??null,oldPacks:line.packs,newPacks:order?.packs??null,oldOrdered:line.ordered,newOrdered:order?.ordered??null,
    oldCost:line.cost,newCost:order?.cost??null,orderChanged:!order||moved||order.ordered!==line.ordered,changes};
  });
  return {id:doc.id,version:doc.version,site:doc.site,affected:!!affected.length,orderChanged:affected.some(x=>x.orderChanged),lines:affected,uncovered};
 }
 const affectedDocs=(docs,entries)=>docs.map(d=>impact(d,entries)).filter(x=>x.affected);

 /* ---- saved state: {events, docs} kept with the notebook ---- */
 const canonical=v=>JSON.stringify(v,(k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(n=>[n,x[n]])):x);
 const num=v=>typeof v==='number'&&Number.isFinite(v),text=(v,max=1400)=>typeof v==='string'&&v.length<=max;
 function validVersion(d){
  return !!d&&typeof d==='object'&&d.format==='daftar-materials-1'&&text(d.id,120)&&!!d.id.trim()&&Number.isInteger(d.version)&&d.version>=1&&stamp(d.at)&&text(d.note)&&text(d.site,1400)&&!!d.site.trim()
   &&(d.total===null||num(d.total))&&Array.isArray(d.excluded)&&d.excluded.every(x=>x&&typeof x==='object')
   &&Array.isArray(d.lines)&&d.lines.length>0&&d.lines.every(x=>x&&!!parseKey(x.key)&&text(x.name)&&[x.need,x.stock,x.buy,x.ordered,x.surplus].every(num)&&(x.packs===null||num(x.packs))&&(x.cost===null||num(x.cost))
    &&Array.isArray(x.rows)&&x.rows.every(w=>w&&text(w.source,4000)&&num(w.need)&&Q.calc(w.q).ok));
 }
 const validDoc=d=>validVersion(d)&&Array.isArray(d.history)&&d.history.every(h=>validVersion(h)&&h.id===d.id&&h.version<d.version);
 // A damaged file must be refused as a whole. Never throws.
 function valid(state){
  try{return state==null||typeof state==='object'&&!Array.isArray(state)&&Array.isArray(state.events)&&state.events.every(e=>readEvent(e).ok)&&!unique(state.events).conflicts.length
   &&Array.isArray(state.docs)&&state.docs.every(validDoc)&&new Set(state.docs.map(d=>d.id)).size===state.docs.length
   &&(state.pending==null||Array.isArray(state.pending)&&state.pending.every(x=>x&&readEvent(x.event).ok&&(x.ref==null||typeof x.ref==='string')&&typeof x.done==='boolean')&&new Set(state.pending.map(x=>x.event.id)).size===state.pending.length)}
  catch{return false}
 }
 const none=()=>({events:[],docs:[]});
 // Restore: nothing local is replaced by unrelated content, and a second restore adds nothing.
 function mergeState(local,incoming){
  const a=local||none(),b=incoming||none(),m=mergeEvents(a.events,b.events,a.pending),docs=a.docs.slice(),conflicts=[...new Set([...m.conflicts,...m.decisions])];
  let added=m.added,waiting=0;
  // done: the person already looked at it and kept the local record. It is remembered, so it is not asked again.
  // Early test files have no ref. It is filled in only when the movement or the restored file names it.
  const found=new Map(m.pending.map(x=>[x.event.id,x.ref])),named=x=>({...x,ref:x.ref||(x.event.type==='settle'?x.event.ref:found.get(x.event.id)||'')}),taken=new Set(m.events.map(e=>e.id)),pending=(a.pending||[]).map(named).filter(x=>!taken.has(x.event.id)),seen=new Set(pending.map(x=>x.event.id));
  for(const x of [...m.pending,...(b.pending||[]).map(named)])if(!taken.has(x.event.id)&&!seen.has(x.event.id)){seen.add(x.event.id);pending.push(x);if(!x.done)waiting++;added++}
  const put=d=>{docs.push(d);added++};
  for(const d of b.docs){
   const i=docs.findIndex(x=>x.id===d.id),mine=docs[i];
   if(i<0){put(d);continue}
   if(canonical(mine)===canonical(d))continue;
   const holds=(big,small)=>{const {history,...now}=small,old=big.history.find(h=>h.version===small.version);return !!old&&canonical(old)===canonical(now)};
   if(holds(mine,d))continue;
   if(holds(d,mine)){docs[i]=d;added++;continue}
   const id=(d.id+'~'+d.version+'.'+d.at).slice(-120),copyDoc={...d,id,history:d.history.map(h=>({...h,id}))};
   conflicts.push(d.id);
   if(!docs.some(x=>x.id===id))put(copyDoc);
  }
  const counts=new Map();
  for(const e of m.events)if(e.type==='adjust'||e.issueHold){
   const k=JSON.stringify([e.site,e.key]);
   if(!counts.has(k))counts.set(k,[]);
   counts.get(k).push(e);
  }
  const recounts=[...counts.values()].filter(group=>needsCount(group).length)
   .map(([e])=>({site:e.site,key:e.key}));
  const wasHeld=new Set(a.events.filter(e=>e.countHold).map(e=>e.id));
  const issuesHeld=new Set(a.events.filter(e=>e.issueHold).map(e=>e.id));
  const countChanged=m.events.some(e=>e.countHold&&!wasHeld.has(e.id)||e.issueHold&&!issuesHeld.has(e.id));
  const siteConflicts=m.events.filter(e=>e.siteVariants||e.reviewSites).map(e=>lockedShelves(e).map(v=>v.site+' · '+parseKey(v.key).name));
  return {siteConflicts,siteChanged:m.siteChanged,state:{events:m.events,docs,...(pending.length?{pending}:{})},added,waiting,conflicts,decisions:m.decisions,recounts,countChanged};
 }
 // Movements set aside by a restore. take=true records them under the normal rules, all or nothing;
 // take=false keeps the local record.
 function review(state,ids,take,{at,eventId}){
  const list=chronological((state.pending||[]).filter(x=>ids.includes(x.event.id)).map(x=>x.event));
  let events=state.events;
  if(take&&list.some(e=>e.type==='adjust'))return fail('لا تعتمد فرق جرد من نسخة سابقة. احتفظ بسجلك وأعد العدّ الفعلي.');
  if(take)for(const e of list){
   // A decision is taken again here, by this person, now.
   const r=record(events,e.type==='settle'?{...e,id:eventId(),at}:e);
   if(!r.ok)return fail(r.error);
   events=r.events;
  }
  const pending=state.pending.flatMap(x=>!ids.includes(x.event.id)?[x]:take&&x.event.type!=='settle'?[]:[{...x,done:true}]);
  return {ok:true,error:'',state:{...state,events,pending}};
 }
 // The live document of a site: the newest approval that is not a restored copy.
 const current=(docs,site)=>docs.filter(d=>d.site===site&&!d.id.includes('~')).sort((x,y)=>y.at-x.at)[0]||null;

 /* ---- approving an order ---- */
 // What to order now for each material: the plan minus used, on hand and on the way. qty null = the person decides.
 function proposal(p,events){
  const l=ledger(events,p.site),left=remaining(p,events);
  if(!l.ok||!left.ok)return l.ok?left:l;
  return {ok:true,error:'',lines:left.lines.map(x=>{
   const known=!!l.materials[x.key],mine=p.lines.filter(q=>q.material===x.key),typed=known?0:sum(mine.map(q=>q.r.stock));
   const qty=!known?sum(mine.map(q=>q.r.ordered)):x.toBuy===0?0:mine.length>1&&new Set(mine.map(q=>q.r.pack)).size>1?null:x.packs===null?(x.kind==='count'?Math.ceil(x.toBuy):x.toBuy):x.ordered;
   return {...x,known,typed,qty};
  })};
 }
 // The same offer with packs and money, so the screen, the supplier text and the file ask for one quantity.
 function purchase(p,events){
  const offer=proposal(p,events);
  if(!offer.ok)return offer;
  const stock=Object.values(ledger(events,p.site).materials);
  const lines=offer.lines.map(x=>{
   const mine=p.lines.filter(q=>q.material===x.key),one=f=>{const v=[...new Set(mine.map(f))];return v.length===1?v[0]:null};
   const pack=one(q=>q.r.pack),price=one(q=>q.price),onHand=x.known?x.onHand:x.typed;
   const packs=pack===null||x.qty===null?null:wholePacks(x.qty,pack),units=pack===null?x.qty:packs;
   return {...x,onHand,pack,packs,packLabel:pack===null?'':one(q=>q.r.packLabel)||'',price,
    cost:x.qty===0?0:price===null||units===null?null:Math.round(units*price*1e6)/1e6,
    // Named, never deducted: need left out of this order, and stock under a name that differs only in spelling.
    aside:near(p.excluded.filter(e=>(e.kind==='thinner'?key('thinner',thinnerName(e.q)):key(e.kind,e.q.name))===x.key).map(e=>quantity(x.kind,[e.q]).need)),
    alike:x.known?[]:stock.filter(m=>m.key!==x.key&&m.kind===x.kind&&m.onHand+m.outstanding>0&&loose(m.name)===loose(x.name)).map(m=>({name:m.name,qty:near([m.onHand,m.outstanding])})),
    surplus:x.qty===null?null:Math.max(0,near([x.used,onHand,x.onOrder,x.qty,-x.need])),source:[...new Set(mine.flatMap(q=>q.rows.map(r=>r.source)))].join(' | ')};
  });
  const asked=lines.filter(x=>x.qty!==0),priced=asked.filter(x=>x.cost!==null);
  return {ok:true,error:'',lines,asked:asked.length,priced:priced.length,total:priced.length?Math.round(priced.reduce((s,x)=>s+x.cost,0)*1e6)/1e6:null};
 }
 // Approve or revise, log the typed stock once as the opening balance, and log the orders. All or nothing.
 function commitOrder(state,p,{id,at,note='',quantities={},eventId}){
  const s=state||none(),old=current(s.docs,p.site),offer=proposal(p,s.events);
  if(!offer.ok)return offer;
  const made=old?revise(old,p,{at,note}):approve(p,{id,at,note});
  if(!made.ok)return made;
  let events=s.events;
  for(const x of offer.lines){
   const raw=Object.hasOwn(quantities,x.key)?quantities[x.key]:x.qty,qty=blank(raw)?NaN:Q.num(raw);
   if(unclear(raw))return fail(x.name+' · '+unclear(raw));
   if(!Number.isFinite(qty)||qty<0)return fail(x.name+' · اكتب كمية الطلب، أو صفر إذا ما تبي تطلب.');
   for(const [type,n,extra] of [['adjust',x.typed,{note:'رصيد مكتوب في الحصر وقت الاعتماد'}],['order',qty,{ref:made.doc.id+'#'+made.doc.version}]]){
    if(!n)continue;
    const r=record(events,{id:eventId(),at,site:p.site,key:x.key,type,qty:n,...extra});
    if(!r.ok)return fail(x.name+' · '+r.error);
    events=r.events;
   }
  }
  return {ok:true,error:'',doc:made.doc,state:{...s,events,docs:[...s.docs.filter(d=>d!==old),made.doc]}};
 }
 // A new site name belongs to its orders and stock too, or everything would be asked for again.
 function renameSite(state,from,to){
  if(!state)return state;
  const move=x=>x.site===from?{...x,site:to}:x;
  return {...state,events:state.events.map(move),docs:state.docs.map(d=>d.site===from?{...move(d),history:d.history.map(move)}:d),
   ...(state.pending?{pending:state.pending.map(p=>({...p,event:move(p.event)}))}:{})};
 }
 // Measurements left out of the approved order on purpose, so a reopened order starts without them.
 // Each one answers for a single live measurement. {tag: 'out'|'ask'}, tag = rowTag(kind, entry id, position).
 // 'ask': identical measurements were partly left out and one of them is gone, nothing tells which one stayed.
 const rowTag=(kind,id,index)=>(kind==='thinner'?'t':'m')+id+'#'+index;
 function leftOut(doc,entries){
  const out={};
  if(!doc)return out;
  const double=doubles(entries),{at,slots,cls}=pair(doc,new Map(entries.filter(b=>b&&!b.trashed&&b.site===doc.site&&!double(b)).map(b=>[b.id,b])));
  const twin=s=>JSON.stringify([cls(s),s.row.id,meaning(s.row.q)]);
  const groups=new Map();
  for(const s of slots){const k=twin(s);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(s)}
  for(const g of groups.values()){
   if(g.every(s=>s.line))continue;
   const unsure=g.some(s=>s.line)&&g.some(s=>!at.has(s.row));
   for(const s of g)if(at.has(s.row)&&(unsure||!s.line))out[at.get(s.row)]=unsure?'ask':'out';
  }
  return out;
 }
 // Finished items of the approved order with nothing issued to them, while the log still shows that material on the shelf.
 function unlogged(doc,entries,events){
  const l=ledger(events,doc.site),out=[];
  if(!l.ok)return out;
  for(const b of entries)if(b.site===doc.site&&!b.trashed&&['submitted','accepted'].includes(b.state))
   for(const line of doc.lines){
    const m=l.materials[line.key];
    if(m?.onHand>0&&!(m.items[b.id]?.used>0)&&line.rows.some(x=>x.id===b.id)&&!out.some(x=>x.id===b.id&&x.key===line.key))out.push({id:b.id,source:ref(b),key:line.key,name:line.name});
   }
  return out;
 }
 // Items that got material while they were listed under another site.
 function issuedElsewhere(entries,events,site){
  const out=[];
  for(const other of new Set(events.filter(e=>e.site!==site).map(e=>e.site))){
   const l=ledger(events,other);
   for(const x of Object.values(l.materials))for(const b of entries)
    if(b.site===site&&!b.trashed&&['open','assigned'].includes(b.state)&&x.items[b.id]?.used>0)out.push({id:b.id,source:ref(b),name:x.name,unit:x.unit,qty:x.items[b.id].used,site:other});
  }
  return out;
 }
 // Text for the supplier: quantities asked for now, no prices, places or stock. lines: [{key,name,qty}], packs: [{key,pack,packLabel,packs}].
 function supplierText(site,lines,packs,date=''){
  const asked=lines.filter(x=>x.qty>0);
  if(!asked.length)return '';
  return ['طلب مواد · '+clean(site)+(date?' · '+date:''),...asked.map((x,i)=>{
   const {kind}=parseKey(x.key),unit=units[kind],mine=packs.filter(p=>p.key===x.key),of=(n,p)=>n+' '+p.packLabel+' × '+plain(p.pack)+' '+unit;
   const same=mine.length&&mine.every(p=>p.pack===mine[0].pack&&p.packLabel===mine[0].packLabel),whole=same&&mine[0].pack?wholePacks(x.qty,mine[0].pack):null;
   // Two pack sizes of one product keep their own counts, as long as they still add up to what is asked.
   const parts=!same&&mine.every(p=>p.pack&&p.packs>0)&&near(mine.map(p=>p.packs*p.pack))===near([x.qty])?mine:null;
   const sizes=parts&&[...new Set(parts.map(p=>p.pack))].map(v=>of(parts.reduce((n,p)=>n+(p.pack===v?p.packs:0),0),parts.find(p=>p.pack===v)));
   return (i+1)+'. '+said(x.name)+' — '+(whole?of(whole,mine[0]):sizes?.length?sizes.join(' + '):plain(x.qty)+' '+unit);
  }),'يرجى تأكيد المواصفات والتوفر قبل التوريد.'].join('\n');
 }
 // What the latest version of an approved document actually ordered.
 function orderedText(doc,events,date=''){
  if(events.some(e=>lockedShelves(e).some(v=>v.site===doc.site)))return '';
  const tag=doc.id+'#'+doc.version;
  return supplierText(doc.site,events.filter(e=>e.type==='order'&&e.ref===tag&&e.site===doc.site).map(e=>({key:e.key,name:parseKey(e.key).name,qty:e.qty})),doc.lines,date);
 }
 // A storekeeper gets the item, the place and quantities. No prices, no other site.
 function request(b,events=[]){
  if(b.quarantineCopy)return {lines:[],held:['نسخة من بند معزول · للمراجعة فقط'],text:''};
  const l=ledger(events,b.site),byKey=new Map(),held=[];
  for(const q of b.items||[]){
   if(vague(q)){held.push((clean(q.name)||'حصر')+' · '+vague(q));continue}
   if(!Q.calc(q).ok||!clean(q.name))continue;
   for(const [kind,name] of [[q.kind,clean(q.name)],...(q.kind==='paint'&&val(q.thinner)>0?[['thinner',thinnerName(q)]]:[])]){
    const k=key(kind,name);if(!byKey.has(k))byKey.set(k,[]);byKey.get(k).push(q);
   }
  }
  if([...byKey.keys()].some(k=>l.materials?.[k]?.siteConflict))return {lines:[],held:[siteMessage],text:''};
  if([...byKey.keys()].some(k=>l.materials?.[k]?.recount))return {lines:[],held:[recountMessage],text:''};
  const lines=[...byKey].map(([k,qs])=>{
   const {kind,name}=parseKey(k),r=quantity(kind,kind==='thinner'?qs:qs.map(q=>({...q,pack:qs[0].pack}))),stock=l.ok&&l.materials[k];
   const done=Math.max(0,stock?.items?.[b.id]?.used??0);
   if(!r.ok)return null;
   const need=Math.max(0,near([r.need,-done])),short=stock?Math.max(0,near([need,-Math.max(0,stock.onHand)])):null;
   return {key:k,kind,name,unit:units[kind],need,issued:done,onHand:stock?stock.onHand:null,short};
  }).filter(x=>x&&x.need>0);
  if(!lines.length)return {lines,held,text:''};
  const up=(x,n=x.need)=>Q.fmt(x.kind==='count'?Math.ceil(n):Math.ceil(n*100-1e-7)/100);
  return {lines,held,text:['طلب صرف مواد · '+clean(b.site),ref(b),...lines.map((x,i)=>(i+1)+'. '+said(x.name)+' — '+up(x)+' '+x.unit+(x.short?' (الناقص بالمخزن '+up(x,x.short)+' '+x.unit+')':'')),
   ...(held.length?['خارج الطلب لين تتراجع:',...held]:[]),
   'الكمية تقديرية من الحصر. سجّل المصروف والمرتجع.'].join('\n')};
 }

 globalThis.Materials=Object.freeze({reviewDecision,deductionDeficit,lockedShelves,units,types,unclear,said,key,parseKey,collect,resolve,plan,record,recount,ledger,mergeEvents,remaining,approve,revise,impact,affectedDocs,valid,mergeState,review,current,proposal,purchase,commitOrder,supplierText,orderedText,request,renameSite,leftOut,rowTag,unlogged,issuedElsewhere});
})();
