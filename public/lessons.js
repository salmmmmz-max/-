'use strict';
// Local non-parametric learning. The only training targets come from confirmed, saved cases.
// A matched case can add context but cannot cancel an alert, assign a trade or close a task.
(()=>{
const names='crack stain mold peel asphalt brokenTile ceiling corrosion efflorescence honeycomb pond spall'.split(' ');
function encode(x){
 if(!x||x.length!==768||!x.every(Number.isFinite))return '';
 const m=Math.max(...Array.from(x,Math.abs));if(!m)return '';
 return btoa(String.fromCharCode(...Array.from(x,t=>128+Math.round(127*t/m))));
}
const isVec=x=>typeof x==='string'&&/^[a-zA-Z0-9+/]{1024}$/.test(x);
function unit(x){
 if(!isVec(x))return null;
 const a=Float32Array.from(atob(x),t=>t.charCodeAt(0)-128);
 const z=Math.hypot(...a);return z>0?a.map(t=>t/z):null;
}
const keys=a=>Array.isArray(a)&&a.length<=3&&new Set(a).size===a.length&&a.every(k=>names.includes(k));
function valid(s){
 if(!s)return false;
 if(s.vec!=null&&!isVec(s.vec))return false;
 if(s.findings!=null&&(!Array.isArray(s.findings)||s.findings.length>3||!s.findings.every(f=>f&&names.includes(f.key)&&Field7.validBox(f.box))))return false;
 if(s.duel!=null&&(!names.includes(s.duel.a)||!names.includes(s.duel.b)))return false;
 const a=s.lesson;
 return !a||!!(isVec(s.vec)&&keys(a.tags)&&a.tags.length&&typeof a.note==='string'&&a.note.trim().length>=3&&a.note.length<=300&&Number.isFinite(a.at)&&a.at>0&&(!a.comparison||isVec(a.comparison)));
}
const dot=(a,b)=>a&&b?a.reduce((s,f,i)=>s+f*b[i],0):0;
function predict(vec,entries,exclude){
 const u=unit(vec);if(!u)return null;
 const seen=new Set(),candidates=[];
 for(const v of entries){
  const s=v.scan;
  if(v.id===exclude||v.trashed||!s?.lesson||!valid(s)||seen.has(s.vec))continue;
  const pos=dot(u,unit(s.vec));
  if(pos<.68||pos>.998)continue;
  const neg=dot(u,unit(s.lesson.comparison));
  if(neg&&neg+.025>=pos)continue;
  seen.add(s.vec);
  candidates.push({v,similarity:pos});
 }
 const group=candidates.sort((a,b)=>b.similarity-a.similarity).slice(0,4);
 if(!group.length)return null;
 const votes=new Map();let total=0;
 for(const {v,similarity} of group){
  const w=(similarity-.60)**2;total+=w;
  for(const k of v.scan.lesson.tags)votes.set(k,(votes.get(k)||0)+w);
 }
 const tags=[...votes].filter(([,w])=>w/total>=.6).sort((a,b)=>b[1]-a[1]).map(a=>a[0]).slice(0,3);
 return {count:group.length,tags,nearest:group[0].v};
}
function card(scan,id){
 if(!scan.vec||scan.danger||scan.tag==='retake')return '';
 const title=k=>E(Guide.profiles[k].name);
 const ref=predict(scan.vec,all(),id),a=scan.lesson;
 const info=ref?`<section class="d7-near"><small>من معايناتك السابقة · ${ref.count} مشابهة</small><b>${ref.tags.length?ref.tags.map(title).join(' · '):'المعاينات تختلف، راجعها قبل الاستنتاج'}</b><small>الأقرب · ${E(ref.nearest.site)} ${E(ref.nearest.place||'')} · ${day(ref.nearest.scan.lesson.at)}</small><p>${E(ref.nearest.scan.lesson.note)}</p><small>التشابه للمقارنة فقط. تنبيهات هالصورة مستقلة.</small></section>`:'';
 return info+`<details class="d7-teach" id="teach7"><summary>${a?'نتيجة معاينتك المحفوظة':'علّم الدفتر من معاينتك'}</summary>
 <p>بعد التحقق بالموقع، اختر حتى ٣ علامات شفتها وسجّل مرجع الفحص. نستخدم هالحالات على جهازك لمقارنة الصور الجاية.</p>
 <div class="d7-picks">${names.map(k=>`<label><input type="checkbox" aria-label="${title(k)}" value="${k}" ${a?.tags.includes(k)?'checked':''}><span>${title(k)}</span></label>`).join('')}</div>
 <label>نتيجة الفحص أو مرجعه<textarea id="lessonNote" rows="2" maxlength="300" placeholder="مثل قراءة جهاز الرطوبة ومكان القياس">${E(a?.note||'')}</textarea></label>
 <div class="d7-compare"><span id="comparisonText">${a?.comparison?'ملامح المقارنة موجودة':'اختياري · نفس السطح بمكان ما تظهر فيه العلامة'}</span>
 ${btn('comparison',a?.comparison?'إزالة المقارنة':'إضافة صورة للمقارنة','image','pale small')}</div>
 <small>نحفظ ملامح المقارنة فقط. تظل قراءة الكاميرا الأصلية والتنبيهات محفوظة.</small>
 <div class="row wrapline">${btn('teach','اعتماد نتيجة المعاينة','check','primary small')}${a?btn('unlearn','استبعاد من التعلّم','','quiet small'):''}</div>
 <span class="d7-status" role="status"></span></details>`;
}
globalThis.Lessons=Object.freeze({valid,encode,predict,card,names:Object.freeze(names),isVec});
})();
