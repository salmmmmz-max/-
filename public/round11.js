// round11.js: turns an engineer's Arabic round notes into review items. Pure browser JS, deterministic, no deps.
// Round11.parse(text) -> [{raw,title,place,kind,flags}]; raw is the exact text of each note and no line is ever dropped.
// Suggestions only: it never approves an assignment or a handover, never infers a measurement, never declares anything safe.
(()=>{'use strict';
const FLAG={hz:'خطر محتمل: يحتاج تقييم مختص',warn:'تنبيه أو استعجال مذكور',neg:'نفي: تأكد قبل اعتماده',ok:'حالة سليمة مذكورة: مو تصريح سلامة',
 cover:'شغل بينغطى: افحصه وصوّره قبل الإغلاق',multi:'أكثر من عيب: افصله عند المراجعة',places:'أكثر من مكان: حدد المكان',
 done:'إنجاز أو استلام مذكور: ما يُعتمد بدون تحقق',assign:'تكليف مذكور: ما يُعتمد تلقائيًا',measure:'قياس مذكور: تحقق منه بالموقع',
 ask:'سؤال أو شك: يحتاج تأكيد',unclear:'غير واضح: راجعه يدويًا',header:'سطر مكان بدون ملاحظة',follow:'قد يتبع سطر مكان سابق: حدد المكان',
 long:'نص طويل: تأكد ما فيه أكثر من ملاحظة'};
const KINDS=['ac','power','water','roof','tile','paint','finish','civil','site']; // field-guide.js groups; ties follow this order, none -> tool
const N=s=>s.normalize('NFKC').toLowerCase().replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u200C\u200D]/g,'').replace(/[أإآٱ]/g,'ا')
 .replace(/[ىی]/g,'ي').replace(/ة/g,'ه').replace(/ؤ/g,'و').replace(/ئ/g,'ي').replace(/[کگچ]/g,'ك').replace(/[٠-٩۰-۹]/g,d=>d.charCodeAt(0)%16);
// "tags=terms" ('_' joins words, '*' = prefix). k:kind:weight, f:defect family, e:element, p:h|u|q place head|unit|qualifier,
// n/nx negation, fl filler, q quality and v function word (both a defect once negated), x:* flag words. Used for matching only.
// Local trade terms not covered by the core field guide.
const LEX=`f:peel k:paint:2=منفخ* منتفخ* تقشير
f:water=متجمع* تجمعات;f:broken=مفصول*;v f:broken=يتسكر يتصكر يتقفل
f:fall e:over=متدلي*;f:uneven=نازل*;f:uneven k:civil:1=حفرة
fl=ريحة رائحة
k:water:3=مغسلة مغاسل حوض سيفون* شطاف* مرحاض تواليت كرسي_افرنجي بانيو دش شاور خلاط* حنفية حنفيات صنبور بزبوز محبس بلف صمام مواسير ماسورة بيب بيبات انبوب انابيب مجاري صرف تصريف بالوعة بلاعة منهول بيارة خزان تانكي سخان* هيتر مضخة ماطور سباك
k:water:2 f:water=تسريب* تسرب* يسرب* تهريب يهرب تهرب تنقيط ينقط يقطر* تقطير قطرات يخر نشع* ينشع رشح* يرشح فيضان يفيض طفح* يطفح;k:water:2 f:block=انسداد مسدود* ينسد ريحة_مجاري ريحة_صرف;k:water:1 e:wet=ماي مويه مياه ماء
k:paint:3 e:coat=صبغ صبغة دهان دهانات بوية طلاء ورنيش معجون صباغ;k:paint:2 f:peel=تقشر* متقشر* يتقشر* تقشير قشور انتفاخ* منتفخ* فقاعات تفقع* مفقع*
k:paint:2 f:water=رطوبة رطوبات رطب بلل مبلل مبتل بقعة بقع تبقع* اصفرار عفن* متعفن* فطريات املاح تملح* تزهر* ترسبات ترسب*;f:water=تجمع_مويه تجمع_ماي تجمع_مياه
k:tile:3=سيراميك بورسلان رخام جرانيت كاشي وزرة وزرات ترويب ترويبة روبة فواصل عتبة شباك شبابيك دريشة دريشات نافذة نوافذ باب ابواب بيبان حلق مقبض كالون مفصلة مفصلات المنيوم مبلط
k:tile:3 e:tile=بلاط بلاطة بلاطات تايل تايلز;k:tile:3 e:glass=زجاج قزاز جام;k:tile:2 f:loose=مطبل* تطبيل;k:finish:3 e:over=جبس جبسية جبسبورد سقف_مستعار سقف_معلق سقف_جبس كرانيش كسوة كلادينج
k:finish:3=ديكور لياسة محارة تشطيب تشطيبات خزائن كبت كبتات خشب نجارة نجار سيليكون;k:power:3 e:light=ليت ليتات لايت لمبة لمبات انارة اضاءة سبوت سبوتات نجفة ثريا
k:power:3 e:elec=كهرباء كهربا فيش فيشة افياش بلك بلكات بريزة برايز مقبس مقابس سويتش* طبلون طبلونات لوحة_كهرباء لوحة_توزيع قاطع قواطع بريكر انتركم جرس كهربائي
k:power:3 e:wire=اسلاك سلك سيم سيمات واير وايرات كيبل كيبلات كابل كابلات;k:power:3 e:fire=طفاية طفايات كاشف_دخان انذار_حريق مخرج_طوارئ;k:power:2 f:broken=يفصل يرمش
k:power:2 f:burn h=تماس* ماس_كهربائي شرر شرارة دخان احتراق حريق شياط ذوبان ذايب صعق* يكهرب كهربني تكهرب*;k:power:2 f:burn=سخونة يسخن محترق*;k:power:2 f:burn sb=محروق* احترق
k:ac:3 e:equip=مكيف* كنديشن* كندشن سبليت دكت دكتات مجرى_هواء جريل* ديفيوزر فريون كمبروسر تكييف تهوية شفاط* مروحة مراوح ثرموستات وحدة_خارجية وحدة_داخلية;k:ac:2 f:water=تكثف* تكاثف*
k:roof:3=عزل عازل ممبرين بيتومين مرزام مزراب ميول;k:roof:1 p:h=سطح سطوح روف;k:site:3=طوب طابوق بلوك مباني;k:site:3 f:spall h=حديد_مكشوف حديد_ظاهر
k:site:3 e:struct=خرسانة كونكريت عمود اعمدة كمرة كمرات جسر جسور بيم سلاب سقف_خرساني بلاطة_خرسانية اساسات قواعد ميدة جدار_حامل جدار_استنادي حديد حديد_تسليح تسليح شدة شدات
k:site:2 f:crack=شرخ* شروخ تشرخ* متشرخ* تشقق* متشقق* شق شقوق فطر فطور تفطر* متفطر*;k:site:2 f:spall=تفتت* متفتت* تعشيش* فراغات;k:site:2 f:rust=صدا* صدي مصدي* تاكل* متاكل*
k:civil:3=اسفلت زفت انترلوك رصف رصيف بردورة كيرب سور بوابة مظلة عشب نجيل زراعة ري مطب ردم;k:civil:3 e:open=حفرة حفر حفريات خندق;k:civil:3 e:scaf=سقالة سقالات;e:open=منهول
e:guard=درابزين* حماية سياج غطا غطاء اغطية;e:over=سقف اسقف;e:surf=جدار جدران طوفة حائط حيطان ارضية ارضيات;e:gas=غاز;f:gas h=ريحة_غاز تسريب_غاز تهريب_غاز
f:broken=مكسور* مكسر* متكسر* تكسر* كسر منكسر* خربان* خراب عطلان* عطل* معطل* تعطل* تالف* تلف متضرر* ضرر عاطل ميت ميتة;f:fall=طايح* ساقط* سقوط تساقط* يطيح متدلي*;f:fall h=سقوط_اجزاء
f:loose=مفكوك* منفك* سايب* مرتخي* متخلخل* يتحرك يهتز اهتزاز*;f:uneven=مايل* ميلان انحناء منحني* انبعاج* اعوجاج معوج* هبوط* هابط* بارز* بروز فرق_منسوب تموج*
f:missing=ناقص* نقص مفقود* باقي منتهي_الصلاحية منتهية_الصلاحية;f:open=مفتوح*;f:bare=مكشوف* عاري* مقشر* مقشور*;f:dirty=خدوش خدش* مخدوش* وسخ* اوساخ متسخ* بقايا;e:wide=عريض* واسع* يكبر يزيد يتسع* متزايد* ممتد* يمتد
h pr=خطر خطير* خطورة;h=انهيار* ينهار منهار;pr=مشكلة مشاكل ملاحظات عيب عيوب شي شيء;n=ما مو مب موب مش ماهو مهوب لا ليس ليست لم لن ولا غير;n nx=مافي مافيه مافيها ماكو بدون بلا دون
fl nx=فيه فيها فيهم يوجد توجد هناك وجود;fl nx c=في;fl=اي عاد ابد ابدا شفت شفنا لاحظت لاحظنا لقيت لقينا;im=تلمس تستخدم تشغل تقرب تدخل تصعد تحط
q f:broken=سليم* زين مضبوط* شغال* تمام ممتاز* جيد* ok okay اوكي امن مطابق*;q f:uneven=مستوي*;q f:loose=ثابت* مثبت* محكم*;q f:missing=موجود* مركب* مكتمل*;q f:dirty=نظيف*
v f:broken=يشتغل يشغل يقفل يسكر يصكر ينفتح يفتح يطلع يوصل;v f:broken k:ac:2=يبرد يشفط;v f:broken k:water:2=يصرف يسحب;v f:broken k:power:2=يضوي يولع
x:done=تم تمت خلص* خلاص انتهى انتهت منتهي* انجز* منجز* انجاز اتصلح انصلح تصلح* صلحوه* اصلحوه* تعدل* تبدل* تركب* مستلم* استلم* استلام تسليم سلمنا سلموا اعتماد معتمد* اعتمد* مقبول* جاهز* done fixed
x:as=كلف* تكليف مكلف* اسند* مقاول* فني فنيين مختص* عامل عمال شركة مورد بلغ* ابلغ* تبليغ ابلاغ راسل* ارسل* اتصل* كلمت نطلب اطلب طلبت موعد يتابع متابعة مسؤول* امر_عمل
x:cv=بيدفنون بيدفنوا بيدفن بيصبون بيصبوا يتغطى بيتغطى ينغطى بينغطى تغطية يغطون* بيغطون* يسكرون* بيسكرون* يقفلون* مخفي* دفن دفان;cw=صب لياسة جبس تبليط بلاط ردم عزل تسكير سقف اغلاق صبغ;bf=قبل;ob=ملاحظة رصد مشاهدة كشف معاينة تصوير ابلاغ
x:ask=يمكن ممكن احتمال* محتمل* ربما اظن اعتقد يبدو يبان شكله شكلها غالبا متاكد* مدري تاكد* تاكيد شك مشكوك* يشبه كانه كنه وش ليش هل شنو ايش;x:wn=تنبيه انتبه* تحذير حذر احذر عاجل* مستعجل* ضروري* فوري* فورا حالا بسرعة اولوية مهم هام ممنوع يمنع ابتعد
u=م متر* امتار سم سنتي* ملم مم مللي* ملي لتر* كغ كيلو* كجم طن بوصة انش* درجة بار فولت امبير واط cm mm m kg;u2=مترين نص_متر ربع_متر;mn=طول عرض عمق سماكة سمك مساحة ارتفاع مسافة منسوب
lb=ملاحظة ملاحظات ملحوظة بند نقطة وصف عيب عيوب مشكلة حالة جولة معاينة;tr=سباكة كهرباء كهربا صبغ دهانات بلاط تكييف عزل جبس تشطيبات نجارة المنيوم انشاءات خرسانة زجاج
ct=بسبب نتيجة مع يعني خاصة خصوصا تقريبا لكن بس اللي الي الذي التي حيث لان لانه عشان مما يحتاج يبيله يبي لازم كذلك ايضا حتى او كمان نفس الى لين لما اذا لو هو هي هذا هذي منه منها
act=تركيب* ركب يركب تبديل* بدل يبدل استبدال* تغيير* يغير اصلاح* صلح يصلح تصليح* صيانة تنظيف* نظف ينظف تعديل* عدل معالجة* عالج فحص* يفحص تشييك تجربة اختبار* ضبط اضافة* ازالة* شيل يشيل فك توصيل* تمديد* ترميم* حشو سد تثبيت* ثبت تلميع* استكمال* اكمال* كمل يكمل اعادة*
p:h=مجلس مجالس صالة صالات ليوان ديوانية حمام حمامات دورة_مياه دورات_مياه مطبخ مطابخ غرفة غرف ماستر مخزن مستودع كراج جراج قراج باركنج مواقف حوش ساحة حديقة ملحق ملاحق درج سلم مدخل ممر ممرات لوبي استقبال بلكونة بلكون شرفة تراس شقة شقق فيلا فلة بيت منزل بدروم سرداب ميزانين مصلى مكتب مقلط واجهة مسبح
p:u=بلوك مبنى عمارة برج وحدة محل دور طابق;p:q=ضيوف رئيسي* خادمة خدم سائق دريول غسيل نوم اطفال بنات اولاد معيشة طعام جلوس رجال حريم عائلة خارجي* داخلي* ارضي* علوي* سفلي* اول* ثاني* ثالث* رابع* اخير* امامي* خلفي* شمالي* جنوبي* شرقي* غربي* يمين* يسار* كبير* صغير* حارس سباحة رقم
c=داخل جوا عند جنب يم قرب فوق تحت ورا خلف قدام امام حول`;
const ALL=new Map(),EX=new Map(),PX=[];
for(const g of LEX.split(/[;\n]/)){const [tags,terms='']=g.split('=');
 for(const term of terms.split(/\s+/).filter(Boolean)){const w=term.split('_').map(N),k=w.join(' ');let e=ALL.get(k);
  if(!e){ALL.set(k,e={w,t:new Set()});if(w[0].endsWith('*'))PX.push(e);else EX.set(w[0],[...(EX.get(w[0])||[]),e])}
  for(const t of tags.trim().split(/\s+/))e.t.add(t)}}
const like=(w,x)=>w.endsWith('*')?x.startsWith(w.slice(0,-1)):x===w,has=(u,x)=>u.t.has(x),tags=(u,p)=>[...u.t].filter(x=>x.startsWith(p)).map(x=>x.slice(p.length));
function cands(n){ // a normalized token plus its stems without proclitics (و ف + ب ل ك + ال, لل, عال): [[stem, stripped prefix]]
 const out=[[n,'']],add=(s,p)=>{if(s.length>1&&!out.some(o=>o[0]===s))out.push([s,p])},art=(s,p)=>{add(s,p);if(/^ال../.test(s))add(s.slice(2),p+'ال')};
 for(const [s,p] of /^[وف].../.test(n)?[[n,''],[n.slice(1),n[0]]]:[[n,'']]){art(s,p);if(/^[بلك]../.test(s))art(s.slice(1),p+s[0]);const m=/^(لل|عال)(..+)/.exec(s);if(m)add(m[2],p+m[1])}
 return out}
function units(s){ // word and number tokens of s, each merged with the longest lexicon entry that starts on it
 const T=[...s.matchAll(/\p{N}+|[\p{L}\p{M}\u200C\u200D]+/gu)].map(m=>{const n=N(m[0]);return{s:m.index,e:m.index+m[0].length,n,d:/^\d+$/.test(n),c:cands(n)}}),U=[];
 for(let i=0;i<T.length;){let b=null;
  for(const [x,p] of T[i].c)for(const e of (EX.get(x)||[]).concat(PX))if(like(e.w[0],x)&&e.w.every((w,k)=>!k||T[i+k]&&T[i+k].c.some(([y])=>like(w,y)))&&
   (!b||e.w.length>b.e.w.length||e.w.length===b.e.w.length&&b.e.w[0].endsWith('*')&&!e.w[0].endsWith('*')))b={e,p};
  const L=b?b.e.w.length:1;U.push({s:T[i].s,e:T[i+L-1].e,n:T[i].n,d:T[i].d,t:b?b.e.t:new Set(),p:b?b.p:''});i+=L}
 return U}
const skip=(tok,p)=>{let k=p.length-(/ال$/.test(p)?2:0),i=0;while(k-->0&&i<tok.length){i++;while(/\p{M}/u.test(tok[i]||''))i++}return i}; // بالمجلس -> المجلس
const any=(set,list)=>list.split(' ').some(x=>set.has(x)),RISK=[['elec wire light equip','water'],['struct','crack spall uneven broken rust loose'],['elec wire struct','bare'],
 ['glass','broken crack'],['open guard','missing open bare broken loose'],['scaf','loose missing uneven broken'],['fire','missing broken'],['tile','loose uneven'],['elec','broken loose missing open'],['wide','crack']];
function analyze(s){
 const U=units(s),A=new Set(),E=new Set(),K={},F=new Set(),C=[],head=x=>has(x,'p:h')||has(x,'p:u');let soft=true;
 U.forEach((u,i)=>{if(!has(u,'n'))return;let j=i+1,ex=has(u,'nx');while(U[j]&&has(U[j],'fl')){if(has(U[j],'nx'))ex=true;j++}const v=U[j];if(!v)return; // negation scope = next word
  if(has(v,'q')||has(v,'v'))v.inv=1;else if(has(v,'x:done'))v.neg=v.miss=1;else if(has(v,'pr')){v.neg=1;F.add('neg').add('ok')}
  else if(tags(v,'f:').length){v.neg=1;F.add('neg')}else if(has(v,'im'))F.add('warn');else if(ex&&(tags(v,'e:').length||tags(v,'k:').length))v.miss=1});
 for(let i=0;i<U.length;i++){const u=U[i];if(!head(u))continue;let j=i+1,multi=0; // place chain: head + qualifiers/numbers/heads, و+head = second place
  for(;U[j];j++){const v=U[j];if(has(v,'p:q')||v.d&&!(U[j+1]&&has(U[j+1],'u'))||v.e-v.s<3&&!v.t.size)continue;if(head(v)&&!v.p.startsWith('ف')){multi=multi||/^و/.test(v.p);continue}break}
  if(!has(u,'p:h')&&j===i+1)continue;const pre=U[i-1],c=!!pre&&has(pre,'c');
  C.push({i,s:u.s+skip(s.slice(u.s,u.e),u.p),e:U[j-1].e,con:c||/^[وف]?(ب|ل|عال)/.test(u.p),cs:c?pre.s:u.s,multi});for(let k=i;k<j;k++)U[k].ch=1;i=j-1}
 U.forEach((u,i)=>{const f=tags(u,'f:');if(u.miss)A.add('missing');else if(u.inv)f.forEach(x=>A.add(x));
  else if(!u.neg&&!has(u,'q')&&!has(u,'v'))f.forEach(x=>{A.add(x);if(x==='burn'&&!has(u,'sb'))soft=false});
  if(has(u,'q')&&!u.inv)F.add('ok');if(!u.ch)tags(u,'e:').forEach(x=>E.add(x));for(const x of tags(u,'k:')){const [k,w]=x.split(':');K[k]=(K[k]||0)+w/(u.neg?2:1)}
  if(has(u,'x:done')&&!u.neg&&!(/^تمت?$/.test(u.n)&&U[i+1]&&has(U[i+1],'ob')))F.add('done');if(has(u,'h')&&!u.neg)F.add('hz');
  for(const [t,f2] of [['x:as','assign'],['x:cv','cover'],['x:ask','ask'],['x:wn','warn']])if(has(u,t))F.add(f2);if(has(u,'bf')&&U.slice(i+1,i+4).some(v=>has(v,'cw')))F.add('cover');
  if(has(u,'u2')||u.d&&[U[i-1],U[i+1]].some(v=>v&&has(v,'u'))||has(u,'mn')&&U.slice(i+1,i+3).some(v=>v.d))F.add('measure')});
 if(/[؟?]/.test(s))F.add('ask');if(/[⚠‼❗🚨⛔🛑]|!!/u.test(s))F.add('warn');if(/[✅✔✓☑]/u.test(s))F.add('done');if(/\d\s*[x×*]\s*\d|\d\s*[%٪]/.test(N(s)))F.add('measure');
 if(A.has('burn')&&!(soft&&E.has('light')&&!any(E,'elec wire'))||A.has('gas')||A.has('fall')&&!E.has('coat')&&(!E.size||any(E,'over elec light glass struct guard tile wire surf'))||
  RISK.some(([e,f])=>any(E,e)&&any(A,f)))F.add('hz');
 if([...A].filter(x=>!['bare','open','block'].includes(x)).length>1)F.add('multi');
 const stated=A.size>0||U.some(u=>u.neg||['act','q','pr','h','im','x:done','x:as','x:cv','x:ask','x:wn'].some(x=>has(u,x)))||/[؟?⚠‼❗🚨⛔🛑✅✔✓☑]/u.test(s);
 return {U,C,A,E,K,F,stated,sym:A.size>0||U.some(u=>u.neg),subj:E.size>0||C.length>0||U.some(u=>tags(u,'k:').some(x=>x.endsWith(':3')))}}
function enumSplit(p){ // "1- … 2- …" on one line splits only for a consecutive chain that is not a unit number (شقة ١٢ - …)
 const f=p.search(/\S/),M=[];
 for(const m of p.matchAll(/(^|\s)[(\[]?(\p{Nd}{1,3})(\s?[-–—.):\]])(?=\s)/gu)){
  const i=m.index+m[1].length,v=+N(m[2]),mark=m[3],prev=M[M.length-1];
  // A numbered list may end a sentence with "المجلس". Keep room IDs attached,
  // especially "شقة ٢ - صالة", unless the same tight bullet follows an observation.
  const unit=/(شقه|فيلا|فله|غرفه|دور|طابق|بلوك|مبني|عماره|برج|وحده|محل|مكتب|رقم|حمام|مجلس)$/.test(N(p.slice(Math.max(0,i-45),i)).trimEnd());
  if(unit&&!(prev&&v===prev.v+1&&mark===prev.mark&&!/^\s/.test(mark)&&
      analyze(p.slice(Math.max(prev.i,i-480),i)).sym))continue;
  M.push({i,v,mark});
 }
 for(const s of M.filter(m=>m.i===f||m.v===1)){const ch=[s];for(const m of M)if(m.i>ch[ch.length-1].i&&m.v===ch[ch.length-1].v+1)ch.push(m);
  if(ch.length>1)return [0,...ch.map(m=>m.i).filter(i=>i>f)].map((a,k,x)=>p.slice(a,x[k+1]))}
 return [p]}
function softSplit(p){ // commas and sentence stops split only between two notes that each state a defect, the second with its own subject
 const cut=[0],out=[];let d=0;
 for(let i=0;i<p.length;i++){const c=p[i];if('([{«'.includes(c))d++;else if(')]}»'.includes(c))d=Math.max(0,d-1);
  else if(!d&&'،,.!?؟'.includes(c)&&!(/\d/.test(N(p[i-1]||''))&&/\d/.test(N(p[i+1]||''))))cut.push(i+1)}
 for(let k=0;k<cut.length;k++){const a=cut[k],z=k+1<cut.length?cut[k+1]:p.length,last=out[out.length-1];if(!p.slice(a,z).trim())continue;
  if(last){const x=analyze(p.slice(Math.max(last[0],last[1]-480),last[1])),y=analyze(p.slice(a,z)),f=y.U[0];if(!(x.sym&&y.sym&&y.subj&&!(f&&has(f,'ct')))){last[1]=z;continue}}
  out.push([a,z])}
 return out.map(([a,z])=>p.slice(a,z))}
const clean=s=>s.replace(/\s+/g,' ').replace(/^[\s\-–—:،,.؛;*]+|[\s\-–—:،,.؛;*]+$/g,''),key=x=>N(x).replace(/^ال/,'');
function item(raw,follows){
 const a=analyze(raw),F=new Set(a.F),lead=/^[\s\-–—*]*(?:[(\[]?\p{Nd}{1,3}\s?[-–—.):\]]\s+|[أابجدهوزحطيa-h][-–)]\s+)?/u.exec(raw)[0].length;
 const only=(a0,z,ok)=>{const X=a.U.filter(u=>u.s>=a0&&u.e<=z);return X.length>0&&X.length<=6&&X.every(ok)},inC=(a0,z)=>a.C.filter(c=>c.s>=a0&&c.e<=z),pl=u=>u.ch||has(u,'c');
 let ts=lead,te=raw.length,pc=[];const col=[...raw.matchAll(/[:：]/g)].map(m=>m.index).find(i=>i>lead&&!(/\d/.test(N(raw[i-1]))&&/\d/.test(N(raw[i+1]||''))));
 if(col!==undefined&&only(lead,col,u=>pl(u)||has(u,'lb')||has(u,'tr'))&&!a.U.some(u=>u.s<col&&tags(u,'f:').length)){ts=col+1;pc=inC(lead,col)} // "المجلس: …"
 else{const D=[...raw.matchAll(/\s[-–—]\s/g)].filter(m=>m.index>lead);let k=0;while(k<D.length&&only(lead,D[k].index,pl))k++; // "المطبخ - …" or "… - المطبخ"
  if(k&&k===D.length&&only(lead,raw.length,pl))pc=inC(lead,raw.length);else if(k){pc=inC(lead,D[k-1].index);ts=D[k-1].index+D[k-1][0].length}
  else if(D.length){const m=D[D.length-1],z=m.index+m[0].length;if(only(z,raw.length,pl)){pc=inC(z,raw.length);te=m.index}}}
 const last=a.U[a.U.length-1],tc=a.C.find(c=>c.con&&c.s>=ts&&last&&c.e===last.e); // "… في حمام الضيوف" at the end leaves the title
 if(!pc.length&&tc&&a.U.some(u=>u.s>=ts&&u.e<=tc.cs)){pc=[tc];te=tc.cs}
 if(!pc.length&&a.C.length){const i=a.U.findIndex(u=>u.s>=ts);pc=[a.C.find(c=>c.i===i)||a.C.find(c=>c.con)||a.C[0]]} // otherwise the title keeps it
 const place=pc.length?clean(raw.slice(pc[0].s,pc[pc.length-1].e)):'',title=clean(raw.slice(ts,te))||clean(raw.slice(lead))||raw;
 if(a.C.some(c=>c.multi)||a.C.some(c=>!pc.includes(c)&&key(raw.slice(c.s,c.e))!==key(place)))F.add('places');
 if(!a.stated)F.add(place&&!a.E.size?'header':'unclear');if(!place&&follows)F.add('follow');if(raw.length>160)F.add('long');
 return {raw,title,place,kind:KINDS.reduce((b,k)=>(a.K[k]||0)>(a.K[b]||0)?k:b,'tool'),flags:Object.keys(FLAG).filter(k=>F.has(k)).map(k=>FLAG[k])}}
function parse(text){
 if(typeof text!=='string')return [];
 const out=[];let b=0,hb=-1; // b counts blank lines: a place header only covers its own block, and its place is never copied
 for(const line of text.split(/\r\n|[\n\r\v\f\u0085\u2028\u2029]/)){if(!line.trim()){b++;continue}
  for(const h of line.split(/[؛;|•·▪◦●○■□◆◇➢►▶‣⁃]/))for(const p of enumSplit(h))for(const s of softSplit(p)){const raw=s.trim();if(!raw)continue;
   const it=refine(item(raw,hb===b));out.push(it);if(it.flags.includes(FLAG.header))hb=b}}
 return out}
// An explicit room label may include equipment names. Do not let 'غرفة المضخات'
// turn an electrical observation into plumbing. Retain every original risk flag.
function refine(r){
 const lead=r.raw.replace(/^\s*(?:[•*-]\s*|\p{Nd}{1,2}[.)-]\s+)/u,'');
 const m=lead.match(/^([^:：،,;؛]{1,95})[:：]\s*(.+)$/);
 if(m&&/^(?:ال)?(?:غرفه|خزان|حوش|ملحق|سطح|مكتب|صاله|مجلس|مخزن|قبو|مواقف|حمام|مطبخ|ممر|شقه|دور|عنبر|مستودع|وحده)(?: |$)/.test(N(m[1]))&&
   !/(?:تسريب|تسرب|تقطير|تقشر|انتفاخ|شرخ|صدع|تعشيش|خطر|احتراق|دخان|هبوط|انهيار|مكسور|مكشوف|تالف)/.test(N(m[1]))&&!/^\p{Nd}/u.test(m[2])){
   const desc=item(m[2],false);
   r.place=m[1].trim().replace(/^و(?=ال)/,'');
   r.title=clean(m[2])||m[2];
   if(desc.kind!=='tool')r.kind=desc.kind;
 }
 const x=N(r.title);
 if(/(?:المويه|الماي|الماء|تسريب|يقطر|بلل)/.test(x)&&/(?:الفيش|فيش|مقبس|الكهرب|قاطع كهرب|لوحه توزيع)/.test(x)&&!r.flags.includes(FLAG.hz))r.flags.push(FLAG.hz);
 if(r.flags.includes(FLAG.measure)&&/^(?:صبغ|دهان|بلاط|سيراميك|خرسانه)\s/.test(x))r.flags=r.flags.filter(f=>f!==FLAG.unclear);
 return r;
}
globalThis.Round11=Object.freeze({parse});
})();
