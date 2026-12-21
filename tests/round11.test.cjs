// node --test tests/round11.test.cjs
'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const SRC=fs.readFileSync(path.join(__dirname,'../public/round11.js'),'utf8');
const ctx=vm.createContext({});vm.runInContext(SRC,ctx); // browser-like sandbox: no require, process or Buffer
const R=ctx.Round11,P=t=>JSON.parse(JSON.stringify(R.parse(t))); // plain copies across the vm realm
const F={hz:'خطر محتمل: يحتاج تقييم مختص',warn:'تنبيه أو استعجال مذكور',neg:'نفي: تأكد قبل اعتماده',ok:'حالة سليمة مذكورة: مو تصريح سلامة',cover:'شغل بينغطى: افحصه وصوّره قبل الإغلاق',
 multi:'أكثر من عيب: افصله عند المراجعة',places:'أكثر من مكان: حدد المكان',done:'إنجاز أو استلام مذكور: ما يُعتمد بدون تحقق',assign:'تكليف مذكور: ما يُعتمد تلقائيًا',
 measure:'قياس مذكور: تحقق منه بالموقع',ask:'سؤال أو شك: يحتاج تأكيد',unclear:'غير واضح: راجعه يدويًا',header:'سطر مكان بدون ملاحظة',follow:'قد يتبع سطر مكان سابق: حدد المكان',long:'نص طويل: تأكد ما فيه أكثر من ملاحظة'};
const KINDS=['paint','water','tile','power','site','finish','ac','roof','civil','tool'];
const one=t=>{const r=P(t);assert.equal(r.length,1,`expected one item for ${t}: ${JSON.stringify(r)}`);return r[0]};
const flags=t=>one(t).flags,hasF=(t,k)=>assert.ok(flags(t).includes(F[k]),`${t} -> ${k}: ${flags(t)}`),noF=(t,k)=>assert.ok(!flags(t).includes(F[k]),`${t} -/-> ${k}: ${flags(t)}`);
const DELIM=/^[\s؛;|•·▪◦●○■□◆◇➢►▶‣⁃]*$/u;
function covers(text,items){ // every raw is an exact, in-order substring and only blanks or hard delimiters fall between them
 let at=0;for(const it of items){const i=text.indexOf(it.raw,at);assert.ok(i>=0,`raw not found in order: ${it.raw}`);assert.match(text.slice(at,i),DELIM,`text dropped before: ${it.raw}`);at=i+it.raw.length}
 assert.match(text.slice(at),DELIM,'text dropped at the end')}
function shape(it){
 assert.deepEqual(Object.keys(it),['raw','title','place','kind','flags']);for(const k of ['raw','title','place','kind'])assert.equal(typeof it[k],'string');
 assert.ok(it.raw.length&&it.raw===it.raw.trim()&&it.title.length,'raw and title are never empty');assert.ok(KINDS.includes(it.kind),it.kind);
 assert.ok(Array.isArray(it.flags)&&it.flags.every(f=>Object.values(F).includes(f))&&new Set(it.flags).size===it.flags.length,JSON.stringify(it.flags));
 const order=Object.values(F);assert.deepEqual([...it.flags].sort((a,b)=>order.indexOf(a)-order.indexOf(b)),it.flags,'flags keep a stable order')}

test('API: frozen, parse only, safe on bad input',()=>{
 assert.ok(Object.isFrozen(R));assert.deepEqual(Object.keys(R),['parse']);
 for(const bad of [undefined,null,0,{},[],['تسريب'],Symbol('x')])assert.deepEqual(P(bad),[]);
 assert.deepEqual(P(''),[]);assert.deepEqual(P(' \n\t\n '),[]);assert.deepEqual(P('•;|؛'),[]);
});
test('the three place examples from the brief',()=>{
 assert.deepEqual(one('المجلس: تقشر صبغ'),{raw:'المجلس: تقشر صبغ',title:'تقشر صبغ',place:'المجلس',kind:'paint',flags:[]});
 assert.deepEqual(one('تسريب تحت المغسلة في حمام الضيوف'),{raw:'تسريب تحت المغسلة في حمام الضيوف',title:'تسريب تحت المغسلة',place:'حمام الضيوف',kind:'water',flags:[]});
 assert.deepEqual(one('شقة ١٢ - صالة: شرخ بالجدار'),{raw:'شقة ١٢ - صالة: شرخ بالجدار',title:'شرخ بالجدار',place:'شقة ١٢ - صالة',kind:'site',flags:[]});
});
test('more place forms; a place inside the sentence stays in the title',()=>{
 let it=one('تقشر صبغ بالمجلس');assert.equal(it.place,'المجلس');assert.equal(it.title,'تقشر صبغ');
 it=one('المطبخ - تسريب تحت المغسلة');assert.equal(it.place,'المطبخ');assert.equal(it.title,'تسريب تحت المغسلة');
 it=one('شرخ بالجدار - غرفة النوم الرئيسية');assert.equal(it.place,'غرفة النوم الرئيسية');assert.equal(it.title,'شرخ بالجدار');
 it=one('تقشر صبغ سقف المجلس');assert.equal(it.place,'المجلس');assert.equal(it.title,'تقشر صبغ سقف المجلس');
 it=one('الدور الثاني: رطوبة بجدار الممر');assert.equal(it.place,'الدور الثاني');assert.equal(it.title,'رطوبة بجدار الممر');hasF('الدور الثاني: رطوبة بجدار الممر','places');
 it=one('شرخ بالجدار');assert.equal(it.place,'');assert.equal(it.title,'شرخ بالجدار');
 it=one('ملاحظة: تسريب من السيفون');assert.equal(it.place,'');assert.equal(it.title,'تسريب من السيفون');
});
test('splitting: lines, bullets, ؛ ; | and enumerations',()=>{
 const t='تسريب بالمطبخ\n• شرخ بالجدار • تقشر صبغ بالمجلس\nرطوبة بالحمام؛ ليت خربان بالممر | فيش مكسور; باب ما يتسكر';
 const r=P(t);covers(t,r);assert.deepEqual(r.map(x=>x.raw),['تسريب بالمطبخ','شرخ بالجدار','تقشر صبغ بالمجلس','رطوبة بالحمام','ليت خربان بالممر','فيش مكسور','باب ما يتسكر']);
 const e='1- الكنديشن ما يبرد بالمجلس 2- الليت ما يشتغل 3) ما فيه تسريب بالمطبخ';
 assert.deepEqual(P(e).map(x=>x.raw),['1- الكنديشن ما يبرد بالمجلس','2- الليت ما يشتغل','3) ما فيه تسريب بالمطبخ']);
 assert.deepEqual(P(e).map(x=>x.title),['الكنديشن ما يبرد','الليت ما يشتغل','ما فيه تسريب']);
 assert.deepEqual(P('١- تسريب بالمطبخ ٢- شرخ بالجدار').map(x=>x.raw),['١- تسريب بالمطبخ','٢- شرخ بالجدار']);
 assert.equal(P('شقة 1 - صالة: شرخ 2 - تسريب').length,1,'a unit number is not an enumeration');
 assert.equal(P('غرفة 2- تسريب 3- مرات').length,1);
});
test('commas split only clearly independent notes; decimals and descriptions stay whole',()=>{
 assert.deepEqual(P('تقشر صبغ بالمجلس، شرخ بجدار المطبخ').map(x=>[x.title,x.place]),[['تقشر صبغ','المجلس'],['شرخ بجدار المطبخ','المطبخ']]);
 assert.equal(P('تسريب تحت المغسلة، بسبب الوصلة').length,1);
 assert.equal(P('تسريب، وشرخ').length,1);hasF('تقشر، شرخ','multi');
 assert.equal(P('شرخ بعرض 0,5 ملم بالجدار').length,1);assert.equal(P('شرخ بعرض ٠٫٥ ملم و٢.٥ م طول').length,1);
 assert.equal(P('تقشر صبغ (بالمجلس، والصالة)').length,1,'no split inside brackets');
 assert.deepEqual(P('تسريب بالمطبخ. شرخ بالجدار').map(x=>x.raw),['تسريب بالمطبخ.','شرخ بالجدار']);
 assert.equal(P('شرخ بالجدار، يحتاج معالجة').length,1);
});
test('raw keeps the full text: odd, unknown and punctuation-only lines are not dropped',()=>{
 const t='  - xyz  \n...\n١٢٣\n؟؟\nتسريـــب  بالمطبخ!!\n\n\n🔧\nشي ثاني ما ادري وش هو';
 const r=P(t);covers(t,r);r.forEach(shape);assert.equal(r.length,7);
 assert.deepEqual(r.map(x=>x.raw),['- xyz','...','١٢٣','؟؟','تسريـــب  بالمطبخ!!','🔧','شي ثاني ما ادري وش هو']);
 for(const i of [0,1,2,5])assert.ok(r[i].flags.includes(F.unclear),r[i].raw);
 assert.equal(r[4].kind,'water');assert.ok(r[4].flags.includes(F.warn));
});
test('Gulf dialect',()=>{
 let it=one('الكنديشن ما يبرد');assert.equal(it.kind,'ac');
 it=one('الليت ما يشتغل في المجلس');assert.equal(it.kind,'power');assert.equal(it.place,'المجلس');assert.equal(it.title,'الليت ما يشتغل');noF('الليت ما يشتغل في المجلس','neg');
 assert.equal(one('مويه تخر من السقف').kind,'water');assert.equal(one('فيه فطر بالطوفة').kind,'site');
 assert.equal(one('البزبوز يهرب').kind,'water');assert.equal(one('الدريشة ما تتسكر').kind,'tile');
 it=one('الصبغ مقشر بالحوش');assert.equal(it.kind,'paint');assert.equal(it.place,'الحوش');
 assert.equal(one('الفيش حق المطبخ خربان').kind,'power');assert.equal(one('السيم طالع من البلك').kind,'power');
});
test('every kind, and tool when unknown',()=>{
 const K={paint:'تقشر صبغ',water:'تسريب تحت المغسلة',tile:'بلاطة مكسورة',power:'ليت خربان',site:'شرخ بالعمود',finish:'جبس السقف فيه فتحة',ac:'المكيف صوته عالي',
  roof:'العزل متضرر بالسطح',civil:'هبوط بالانترلوك',tool:'الشغل مو واضح'};
 for(const [k,t] of Object.entries(K))assert.equal(one(t).kind,k,t);
 assert.equal(one('xyz').kind,'tool');
});
test('negation stays in the text and is flagged',()=>{
 for(const t of ['ما فيه تسريب','لا يوجد شرخ بالجدار','بدون تسريب','ما عاد يسرب','ما شفت رطوبة ولا عفن']){const it=one(t);assert.equal(it.raw,t);assert.equal(it.title,t);hasF(t,'neg');noF(t,'hz');noF(t,'multi')}
 hasF('ما فيه خطر','ok');hasF('ما فيه خطر','neg');noF('ما فيه خطر','hz');hasF('مافي شي','ok');
 noF('الباب مو مستوي','neg');noF('الباب مو مستوي','ok');noF('الليت ما يشتغل','neg');
 hasF('المطبخ سليم','ok');hasF('تمام','ok');hasF('الشغل نظيف','ok');
 assert.equal(one('ما فيه تسريب').kind,'water','the trade stays visible for review');
});
test('missing, multi-defect, covered work, warnings',()=>{
 hasF('تقشر صبغ وشرخ بالجدار','multi');hasF('مكسور ومفكوك','multi');noF('تسريب ورطوبة وعفن','multi');noF('تقشر وانتفاخ بالصبغ','multi');
 hasF('تمديدات الكهرباء بالسقف قبل الجبس','cover');hasF('المواسير بتتغطى، بيتغطى بكرة','cover');hasF('صوّر الحديد قبل الصب','cover');noF('تسريب بالسقف','cover');
 hasF('عاجل: تسريب','warn');hasF('لا تلمس الفيش','warn');hasF('⚠️ فيش مكسور','warn');hasF('انتبه للدرج','warn');
 assert.equal(one('عاجل: تسريب').title,'عاجل: تسريب','a warning label is kept in the title');
});
test('hazards: explicit and implicit cues, not words alone',()=>{
 for(const t of ['سلك مكشوف بالحمام','تسريب مويه فوق الطبلون','المكيف يقطر على الفيش','شرخ بالعمود يتسع','شرخ يمتد بالجدار','ريحة غاز بالمطبخ','ريحة شياط من الفيش',
  'حفرة بدون غطا بالحوش','الدرابزين مفكوك','الزجاج مكسور بالدريشة','حديد مكشوف بالسقف','سقوط اجزاء من الجبس','بلاطة مفكوكة بالممر','الفيش مكسور','طفاية منتهية الصلاحية',
  'السقالة مايلة','تفتت الخرسانة بالكمرة','دخان من الطبلون','خطر'])hasF(t,'hz');
 for(const t of ['تقشر صبغ','اللمبة محروقة','الليت ما يشتغل','ما فيه دخان','رطوبة بالجدار','الصبغ طايح','شرخ شعري بالجدار','الباب مكسور'])noF(t,'hz');
});
test('done, assignment, measurements, questions are flagged and never approved or computed',()=>{
 hasF('تم إصلاح التسريب','done');hasF('✅ تسريب المطبخ','done');hasF('خلصوا الصبغ','done');noF('تم ملاحظة تسريب','done');noF('ما خلص الصبغ','done');
 hasF('كلفت المقاول يصلح الباب','assign');hasF('بلغت السباك','assign');
 hasF('شرخ طوله ٢ م','measure');hasF('تسريب 2م من الباب','measure');hasF('مساحة الرطوبة 3x2','measure');hasF('شرخ بعرض 0.5 ملم','measure');noF('شقة ١٢','measure');noF('الدور 2','measure');
 hasF('يمكن تسريب؟','ask');hasF('شكله تسريب','ask');
 for(const t of ['شرخ طوله ٢ م','تم إصلاح التسريب'])assert.deepEqual(Object.keys(one(t)),['raw','title','place','kind','flags']);
});
test('place headers are flagged and never copied to the notes under them',()=>{
 const t='المطبخ:\n- تسريب تحت المغسلة\n- رطوبة بالجدار\n\nسلك مكشوف\nالحمام: ريحة مجاري';
 const r=P(t);covers(t,r);r.forEach(shape);
 assert.deepEqual(r.map(x=>x.place),['المطبخ','','','','الحمام']);
 assert.ok(r[0].flags.includes(F.header));assert.ok(r[1].flags.includes(F.follow)&&r[2].flags.includes(F.follow));
 assert.ok(!r[3].flags.includes(F.follow),'a blank line ends the header block');assert.ok(!r[4].flags.includes(F.follow));
 assert.ok(one('شقة ١٢ - صالة').flags.includes(F.header));
 hasF('تسريب في المطبخ والحمام','places');assert.equal(one('تسريب في المطبخ والحمام').place,'المطبخ والحمام');
});
test('long notes are flagged, never truncated',()=>{
 const t='تسريب بسيط تحت المغسلة '.repeat(9).trim();const it=one(t);assert.equal(it.raw,t);assert.ok(it.flags.includes(F.long));
});
test('deterministic and stable; identical across sandboxes',()=>{
 const t='المجلس: تقشر صبغ\n1- تسريب 2- شرخ بالعمود يتسع\nما فيه تسريب، شرخ بالجدار';
 assert.deepEqual(P(t),P(t));require(path.join(__dirname,'../public/round11.js'));assert.deepEqual(JSON.parse(JSON.stringify(globalThis.Round11.parse(t))),P(t));
});
test('fuzz: never throws, never drops text, always well-formed',()=>{
 let s=7;const rnd=n=>(s=(s*1103515245+12345)%2147483648)%n;
 const bits=['تسريب','شرخ','المطبخ','بالمجلس','ما','فيه','،',',','.','؛',';','|','•','\n','\n\n',' ',' ','1-','2-','٣)','٢٫٥','0.5','م',':',' - ','(',')','؟','!','x','🔧','ـ','ً','والحمام','شقة','١٢','قبل','الجبس','مكشوف','سلك','لا','خطر','\u200f','\t'];
 for(let k=0;k<1500;k++){let t='';const n=1+rnd(40);for(let i=0;i<n;i++)t+=bits[rnd(bits.length)];const r=P(t);covers(t,r);r.forEach(shape)}
 for(let k=0;k<300;k++){let t='';const n=1+rnd(120);for(let i=0;i<n;i++)t+=String.fromCharCode(rnd(3)?0x600+rnd(256):32+rnd(96));const r=P(t);covers(t,r);r.forEach(shape)}
});
test('speed: a long round stays fast',()=>{
 const t=Array.from({length:1500},(_,i)=>`${i%9+1}- ${['تقشر صبغ بالمجلس','تسريب تحت المغسلة في حمام الضيوف','شقة ١٢ - صالة: شرخ بالجدار','ما فيه تسريب، شرخ بالعمود يتسع'][i%4]}`).join('\n');
 const t0=process.hrtime.bigint(),r=R.parse(t),ms=Number(process.hrtime.bigint()-t0)/1e6;assert.ok(r.length>=1500);assert.ok(ms<4000,`${ms} ms`);
});
