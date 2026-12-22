'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),path=require('node:path'),fs=require('node:fs');
const src=name=>fs.readFileSync(path.join(__dirname,'../public',name+'.js'),'utf8');
for(const k of ['visual-core','flow','field-guide','guard','orders','calc','lessons'])require('../public/'+k+'.js');
const {Flow,Guard,VisualCore,Guide,Lessons,Q,Orders}=globalThis;
const ctx=vm.createContext({document:{querySelector:()=>({})},Flow,Guard,VisualCore,Guide,Lessons,Q,Orders,console});
const quick=vm.runInContext(src('round11')+'\n'+src('ui')+'\n'+src('scan')+'\n'+src('quick11')+'\nQuick11',ctx);
const DB=vm.runInContext(src('store')+'\nDB',ctx);
const valid=b=>DB.validate({format:'daftar-field-1',book:{sites:[b.site],entries:[b]}});
const row=(title,place='',kind='paint',flags=[])=>quick.makeRow({title,raw:title,place,kind,flags});
const d={site:'الوكرة',shared:'مجلس ١',due:'',rows:[]};
const make=r=>quick.makeEntry(d,r,'QA-1','round-123',100);
test('Round metadata and evidence survive backup. A specific room overrides the fallback, and editable fields do not change raw notes',()=>{
 const r=row('تقشر صبغ الجدار','المخزن');
 r.title='باب المخزن';r.before='data:image/jpeg;base64,AA==';r.scan={tag:'peel',version:'D10'};
 const b=make(r);assert.equal(b.place,'المخزن');assert.equal(b.note,'تقشر صبغ الجدار');assert.equal(b.roundRaw,b.note);
 assert.equal(b.state,'open');assert.equal(b.roundId,'round-123');assert.ok(valid(b));
 assert.equal(valid({...b,roundFlags:[]}),false);assert.equal(valid({...b,roundReview:'true'}),false);
 assert.equal(make(row('الصبغ')).place,d.shared);
});
test('Duplicate warnings stop at site, location, accepted, trash and deliberately excluded rows',()=>{
 const x=row('تَقشّر صبغ','مجلس ١'),y=row('تقشر صبغ','مجلس 1'),list={...d,rows:[x,y]};
 assert.ok(quick.duplicate(list,y,1,[]));x.take=false;
 assert.equal(quick.duplicate(list,y,1,[]),'');
 const b=make(x);
 assert.ok(quick.duplicate(list,y,1,[b]));
 for(const alt of [{site:'الدوحة'},{place:'مجلس ٣'},{state:'accepted'},{trashed:true}])assert.equal(quick.duplicate(list,y,1,[{...b,...alt}]),'');
});
test('Negations and ambiguous text do not create unattended assignments',()=>{
 const x=row('ما فيه تسريب','المجلس','water');assert.equal(x.take,false);
 const info={type:'assign',who:'فني',criterion:'تحقق'};
 assert.equal(Flow.move(make(x),info,300).ok,false);
 assert.equal(Flow.move(make(row('وصف غير محدد','الصالة','water',['راجع الصياغة'])),info,300).ok,false);
 assert.equal(Flow.move(make(row('صبغ متقشر')),info,300).ok,true);
});
test('Safety persists across a title correction. A before-cover cue does not count as proof',()=>{
 const x=row('ريحة احتراق من المقبس','الصالة','power');x.title='فحص مفتاح';
 assert.ok(Guard.assessment(make(x)).level>=2);
 const b=make(row('تصوير قبل الردم','السطح','water'));
 assert.equal(b.roundHold,true);assert.equal(Flow.proofValid(b),false);
 const assigned=Flow.move(b,{type:'assign',hidden:true,point:'راجع',who:'فني',criterion:'فحص'},200).item;
 const covered=Flow.move({...assigned,proof:{at:50,result:'دورة سابقة'}},{type:'cover'},300).item;
 assert.match(covered.history.at(-1).text,/بلا فحص ناجح/);
 assert.equal(Flow.missed(covered),true);
 assert.equal(vm.runInContext('roundFilters.check[1]',ctx)(covered),true);
});
test('Photo batch uses local scores only, retains a manual description and does not drop the picture if analysis fails',async()=>{
 ctx.Vision={inspect:async()=>({scores:[],version:'D10'})};
 ctx.Expert={verdict:(_a,_b,online)=>{assert.equal(online,null);return {tag:'peel'}}};
 const r=row('وصف المهندس');r.before='data:image/jpeg;base64,AA==';
 await quick.analyse(r);assert.equal(r.scan?.tag,'peel');assert.equal(r.title,'وصف المهندس');assert.equal(r.scan.checked,false);
 assert.ok(valid(make(r)));
 ctx.Vision.inspect=async()=>{throw Error('offline')};await quick.analyse(r);
 assert.equal(r.scan,null);assert.ok(make(r).roundReview);assert.ok(r.before);
});
test('All new client files ship offline, without QA pages or source map leaks',()=>{
 const files=vm.runInNewContext(src('sw').split('const at=')[0]+';shell');
 const folder=path.join(__dirname,'../public');
 const required=fs.readdirSync(folder).filter(n=>/11\.(js|css)$/.test(n));
 for(const k of required)assert.ok(files.includes(k),k);
 for(const k of files)assert.ok(fs.existsSync(path.join(folder,k)),k);
 assert.ok(files.includes('quick11.js'));assert.equal(files.includes('qa11.html'),false);
});
test('Unusable partial optional model is releasable. Never delete a complete model or unrelated data.',async()=>{
 const names=new Set(),base='https://example.org/';
 const cache={keys:async()=>[...names].map(url=>({url})),delete:async url=>names.delete(url)};
 const sandbox={caches:{open:async k=>{assert.equal(k,'daftar-vision-1');return cache}},self:{registration:{scope:base},addEventListener(){}},URL};
 const {dropIncompleteModel,secondary}=vm.runInNewContext(src('sw')+'\n;({dropIncompleteModel,secondary})',sandbox);
 names.add(base+'vision/dino.v1.0');names.add(base+secondary[0]);
 assert.equal(await dropIncompleteModel(),true);assert.deepEqual([...names],[base+'vision/dino.v1.0']);
 secondary.forEach(n=>names.add(base+n));assert.equal(await dropIncompleteModel(),false);assert.equal(names.size,secondary.length+1);
});
const {dimension11,specs11}=vm.runInContext(src('takeoff')+';({dimension11,specs11})',ctx);
test('Only one unit-explicit measure can be copied. No photo estimate or automatic deduction',()=>{
 const rect=dimension11({note:'صبغ المجلس ٣٫٥ × ٤ م'},'paint');assert.equal(rect.l,'3.5');assert.equal(rect.w,'4');
 const volume=dimension11({note:'بلاطة ٤ م في ٣ م في ٠.١٥ متر'},'concrete');
 assert.equal(volume.h,'0.15');
 assert.equal(dimension11({note:'أرضية 4x5m'},'tile').w,'5');
 for(const note of ['٤ × ٥','4x5 سم','4x5x2 م','3×4 م و 2×5 م','صبغ تقريبا ٢ × ٥ م','٣ × ٥ م²','٦ في ٢ متر خصم النافذة','جدار ١٠ سم ٣×٦م','2.3 م','ما فيه 2x4 م','4 م × 3 م × 0.1 م','٥ × ٣ م عدد ٤','3 × 4 م إلى 5'])assert.equal(dimension11({note},'paint'),null,note);
 assert.equal(dimension11({note:'4 × 5 م',roundReview:true},'tile'),null);
 assert.equal(dimension11({note:'4 × 5 م',scan:{danger:true}},'tile'),null);
});
test('Copying a material carries no cost, quantity, labor, waste, stock or proof from previous work',()=>{
 const spec={name:'دهان داخلي',coats:'2',pack:'16',coverage:'5'},q={kind:'paint',...spec,waste:'10',stock:'2',price:'160',rows:[{l:'4',w:'3'}]};
 const b={id:'a',site:'موقع',items:[]},other={id:'b',site:'موقع',place:'صالة',items:[q]};
 const matches=specs11(b,'paint',[other,{...other,id:'c'},{...other,site:'أخرى'}]);
 assert.equal(matches.length,1);assert.deepEqual({...matches[0].spec},spec);
 assert.equal(specs11(b,'paint',[{...other,importedFrom:'d'},{...other,site:'أخرى'}]).length,0);
});
test('Room warning handles both word orders and distinguishing a second, non-negated risk',()=>{
 for(const note of ['فيش محروق','أسلاك مكشوفة','مقبس عليه ماي','تسريب عند لوحة توزيع','ما فيه دخان، لكن فيه ريحة احتراق','سقف طايح'])assert.ok(Guard.assessment({note}).level>=2,note);
 for(const note of ['ما فيه ريحة احتراق','ما فيه دخان','لا يوجد سلك مكشوف','رشح بالجدار'])assert.equal(Guard.flaggedText(note),false,note);
 assert.equal(quick.signals(row('راجع اللون قبل الصبغ')).hold,false);
 assert.equal(quick.signals(row('فحص التسليح قبل الصب')).hold,true);
});
test('Detaching the first photo promotes the next one without reusing its predecessor’s scan',()=>{
 const r=row('تقشر','المجلس');
 r.before='data:image/jpeg;base64,AA==';
 r.photos=['data:image/jpeg;base64,AQ==','data:image/jpeg;base64,Ag=='];
 const [next,last]=r.photos;
 r.scan={tag:'peel',version:'D10'};
 quick.detachPrimary(r);
 assert.equal(r.before,next);
 assert.equal(r.scan,null);
 const b=make(r);
 assert.equal(b.history.at(-1).photo,last);
 assert.equal(b.before,next);
 assert.ok(valid(b));
});
test('missing protection stays selected, a negated leak stays unselected',()=>{
 require('../public/round11.js');
 for(const raw of ['حفرة بدون غطا','السلم بدون درابزين','سقالة بدون حماية','طبلون بدون غطا','اسلاك كهرب عارية','الجدار مايل وبيطيح']){
  const r=quick.makeRow(Round11.parse(raw)[0]);
  assert.ok(r.take&&quick.signals(r).risk,raw);
 }
 assert.equal(quick.makeRow(Round11.parse('الحمام بدون تسريب')[0]).take,false);
});
test('missing electrical insulation is not a negated finding or a roofing hazard',()=>{
 require('../public/round11.js');
 const wires=quick.makeRow(Round11.parse('المطبخ: أسلاك بدون عزل')[0]);
 assert.ok(wires.take&&quick.signals(wires).risk);
 const roof=quick.makeRow(Round11.parse('السطح بدون عزل')[0]);
 assert.ok(roof.take&&!quick.signals(roof).risk);
});
test('missing inspection, ventilation or protection never drops the flagged second entry',()=>{
 require('../public/round11.js');require('../public/field-capture.js');
 for(const text of ['باجر بيدفنون مواسير الحوش بدون فحص','المطبخ فيه ريحة غاز بدون تهوية','المدخل فيه حفرة بدون أي غطاء']){
  const rows=FieldCapture.parse('فيلا ١٢، المجلس فيه رطوبة، '+text).items.map(quick.makeRow);
  assert.equal(rows.filter(r=>r.take).length,2,text);
  const b=JSON.parse(JSON.stringify(make(rows[1])));
  assert.ok(valid(b)&&(b.roundHold||b.fieldWarning));
 }
 assert.ok(!quick.makeRow(Round11.parse('الحمام بدون تسريب')[0]).take);
 assert.ok(!quick.makeRow(Round11.parse('ما فيه حفرة بدون غطاء')[0]).take);
});
test('only positive wire hazards travel with the round after backup and restore',()=>{
 require('../public/round11.js');require('../public/field-capture.js');
 for(const [text,take,risk] of [['المطبخ: أسلاك بدون عازل',true,true],['المطبخ بدون أسلاك مكشوفة',false,false],['السطح بدون عزل',true,false],['اللوحة مفتوحة بدون قفل',true,true],['الحفرة ما عليها غطا',true,true]]){
  const rows=FieldCapture.parse('فيلا ١٢، المجلس فيه رطوبة، '+text).items.map(quick.makeRow);
  assert.equal(rows.length,2,text);
  assert.equal(rows[1].take,take,text);
  assert.equal(quick.signals(rows[1]).risk,risk,text);
  const entries=rows.filter(r=>r.take).map((r,i)=>({...make(r),id:'entry'+i}));
  const raw=JSON.parse(JSON.stringify({format:'daftar-field-1',book:{sites:[d.site],entries}}));
  const empty={sites:[],entries:[],rev:0};
  const {next}=DB.merge(empty,DB.plan(raw,empty,null),false,false,()=>assert.fail());
  assert.equal(next.entries.length,take?2:1);
  assert.equal(next.entries.some(x=>!!x.fieldWarning),risk,text);
 }
});
test('negated wires cannot hide another confirmed hazard in either clause order, even on manual selection',()=>{
 require('../public/round11.js');require('../public/field-capture.js');
 for(const text of ['السلم بدون درابزين وبدون أسلاك مكشوفة','المدخل بدون أسلاك مكشوفة وفيه حفرة بدون غطاء',
  'المدخل فيه حفرة بدون غطاء وبدون أسلاك مكشوفة','السلم بدون أسلاك مكشوفة وبدون درابزين']){
  const rows=FieldCapture.parse('فيلا ١٢، المجلس فيه رطوبة، '+text).items.map(quick.makeRow);
  assert.equal(rows.length,2,text);
  assert.ok(rows[1].take,text);
  for(const manual of [false,true]){
   if(manual){rows[1].take=false;rows[1].take=true}
   const entries=rows.filter(r=>r.take).map((r,i)=>({...make(r),id:'row'+i}));
   const raw=JSON.parse(JSON.stringify({format:'daftar-field-1',book:{sites:[d.site],entries}}));
   const empty={sites:[],entries:[],rev:0};
   const {next}=DB.merge(empty,DB.plan(raw,empty,null),false,false,()=>assert.fail());
   const b=next.entries[1];
   assert.ok(b.fieldWarning&&b.roundReview,text);
   assert.ok(Guard.assessment(b).level>=2,text);
   assert.ok(!Flow.move(b,{type:'assign',who:'فني',criterion:'فحص'}).ok);
  }
 }
});
test('a denial applies to its own observation, never the next explicit finding',()=>{
 require('../public/round11.js');
 for(const [raw,take,risk] of [
  ['المطبخ ما فيه ريحة غاز وفيه أسلاك مكشوفة',true,true],
  ['المطبخ ما فيه تسريب وفيه سلك محروق',true,true],
  ['المطبخ ما فيه تسريب لكن فيه ريحة غاز',true,true],
  ['المجلس ما فيه تقشر وفيه حفرة بدون غطاء',true,true],
  ['الحمام ما فيه تسريب وفيه شرخ بالجدار',true,false],
  ['المطبخ فيه أسلاك مكشوفة وما فيه ريحة غاز',true,true],
  ['المطبخ ما فيه ريحة غاز',false,false],
  ['المطبخ ما فيه تسريب ولا ريحة غاز',false,false],
  ['المطبخ ما فيه تسريب وما فيه ريحة غاز',false,false],
  ['المطبخ ما فيه تسريب بس فيه ريحة غاز',true,true]
 ]){
  const r=quick.makeRow(Round11.parse(raw)[0]);
  assert.equal(r.take,take,raw);
  r.take=true;
  const b=JSON.parse(JSON.stringify(make(r)));
  assert.equal(!!b.fieldWarning,risk,raw);
  assert.equal(Guard.assessment(b).level>=2,risk,raw);
  assert.equal(b.roundRaw,raw);
  assert.ok(valid(b));
 }
});
test('mixed feminine denial and an explicit hazard survive filtering and restore',()=>{
 require('../public/round11.js');require('../public/field-capture.js');
 for(const text of ['الصالة ما فيها تسريب لكن فيها ريحة غاز','الغرفة ما فيها تسريب بس فيها دخان','الغرفة ما فيها تقشر وفيها أسلاك مكشوفة','الصالة فيها ريحة غاز وما فيها تسريب','المطبخ ما فيه تسريب لكن ريحة غاز موجودة','الغرفة ما فيها ريحة غاز']){
  const risk=text!=='الغرفة ما فيها ريحة غاز';
  const rows=FieldCapture.parse('فيلا ١٢، المجلس فيه رطوبة، '+text).items.map(quick.makeRow);
  assert.equal(rows.length,2);
  assert.equal(rows[1].take,risk,text);
  if(!risk)rows[1].take=true;
  const entries=rows.filter(r=>r.take).map((r,i)=>quick.makeEntry(d,r,'id'+i,'round',100+i));
  const file=JSON.parse(JSON.stringify({format:'daftar-field-1',book:{sites:[d.site],entries}}));
  const empty={sites:[],entries:[],rev:0};
  const {next}=DB.merge(empty,DB.plan(file,empty,null),false,false,()=>assert.fail());
  const saved=next.entries.find(x=>x.roundRaw.includes('غاز')||x.roundRaw.includes('دخان')||x.roundRaw.includes('أسلاك'));
  assert.ok(saved.roundReview,text);
  assert.equal(Guard.assessment(saved).level>=2,risk,text);
 }
});
