'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../public/calc.js');
const {calc,room,explain,schedule,crew}=globalThis.Q;
const walls={l:5,w:4,h:3,openings:[{area:2},{w:1,h:2}]};
const paint=extra=>({kind:'paint',rows:room(walls).rows,coats:2,coverage:5,pack:16,thinner:3,thinnerPer:16,...extra});

test('mandatory room: 50 m², 20 L, two drums leave 12 L, 4 L on hand leaves one drum',()=>{
 const a=calc(paint({stock:0})),b=calc(paint({stock:4}));
 assert.deepEqual([a.net,a.need,a.packs,a.ordered,a.surplus],[50,20,2,32,12]);
 assert.deepEqual([b.net,b.need,b.buy,b.packs,b.surplus],[50,20,16,1,0]);
 for(const r of [a,b])assert.deepEqual([r.thinnerLiters,r.thinnerPack,r.thinnerPacks],[3.75,20,1]);
});

test('mixing thinner stays 3.75 L whatever drum size is bought',()=>{
 for(const pack of [1,4,16,18,20])assert.equal(calc(paint({pack})).thinnerLiters,3.75,'pack '+pack);
 // Records without a mixing basis keep the D11 meaning, litres per pack.
 assert.equal(calc(paint({pack:4,thinnerPer:undefined})).thinnerLiters,15);
 assert.equal(calc(paint({pack:16,thinnerPer:''})).thinnerLiters,3.75);
});

test('thinner stock, can size and price stay apart from paint and from mixing',()=>{
 const r=calc(paint({thinnerStock:3,thinnerPack:1,thinnerPrice:8,price:100}));
 assert.deepEqual([r.thinnerLiters,r.thinnerBuy,r.thinnerPacks,r.thinnerSurplus,r.thinnerCost,r.cost],[3.75,.75,1,.25,8,200]);
 const enough=calc(paint({thinnerStock:5}));
 assert.deepEqual([enough.thinnerPacks,enough.thinnerSurplus],[0,1.25]);
 assert.equal(calc(paint({thinner:0,thinnerPrice:8})).thinnerCost,null);
 for(const bad of [{thinnerPer:0},{thinnerPack:0},{thinnerStock:-1}])assert.equal(calc(paint(bad)).ok,false);
});

test('surplus = stock + ordered - need for every kind, never negative',()=>{
 const rows=[{l:3.3,w:2.7,h:.15,n:3,subtract:.4}];
 for(const kind of ['paint','tile','area','length','concrete','count'])for(const stock of [0,2,1000])for(const pack of [undefined,7]){
  const item={kind,rows:kind==='count'?[{n:23}]:rows,stock,pack,waste:7.5};
  const r=calc(item);
  assert.equal(r.ok,true,kind+r.error);
  assert.ok(r.surplus>=0);
  assert.ok(Math.abs(r.stock+r.ordered-r.need-r.surplus)<1e-9);
  if(r.packs!==null)assert.ok(Math.abs(r.packs*r.pack-r.ordered)<1e-9);
 }
});

test('optional packs: membrane rolls, pipe lengths and boxes round up once, bulk stays bulk',()=>{
 const roll=calc({kind:'area',rows:[{l:10,w:5}],waste:10,pack:10,price:60});
 assert.deepEqual([roll.need,roll.packs,roll.ordered,roll.surplus,roll.cost,roll.packLabel],[55,6,60,5,360,'عبوة']);
 assert.equal(calc({kind:'length',rows:[{l:25}],pack:6}).packs,5);
 assert.equal(calc({kind:'count',rows:[{n:25}],pack:12}).packs,3);
 // D11 accepted these records, so an unusable pack size is ignored and reported.
 for(const q of [{kind:'count',rows:[{n:25}],pack:1.5},{kind:'length',rows:[{l:25}],pack:'0'},{kind:'area',rows:[{l:5,w:5}],pack:'x'}]){
  const r=calc(q);assert.deepEqual([r.ok,r.packs,r.buy,r.warnings[0].code],[true,null,25,'pack']);
 }
 assert.equal(calc({kind:'area',rows:[{l:10,w:5}],pack:' '}).packs,null);
});

test('repeated identical rooms deduct their openings in every room',()=>{
 const three=room({...walls,n:3,ceiling:true});
 assert.equal(calc(paint({rows:three.rows})).net,3*50+3*20);
 assert.equal(calc(paint({rows:room({l:'٤٫٣',w:'3.7',h:'2.85',openings:[{w:'.9',h:'2.1',n:2}]}).rows})).net,41.82);
 for(const bad of [{...walls,h:0},{...walls,openings:[{area:54}]},{...walls,openings:[{w:1}]},{...walls,n:1.5},{},null])
  assert.equal(room(bad).ok,false);
 assert.equal(room({l:'1,250',w:3,h:3}).warnings[0].other,1250);
 // Whatever room returns, calc must read.
 for(const o of [{w:.912345678,h:2.123456789},{w:.0003,h:.0003},{w:'0.1',h:'0.7',n:3}]){
  const r=room({...walls,openings:[o]});assert.equal(r.ok,true);assert.equal(calc(paint({rows:r.rows})).ok,true);
 }
});

test('a comma that may be a thousands mark is reported, its D11 value is kept',()=>{
 const r=calc({kind:'length',rows:[{l:'1,250'}]});
 assert.equal(r.net,1.25);
 assert.deepEqual(r.warnings,[{code:'separator',label:'الطول في السطر 1',raw:'1,250',read:1.25,other:1250}]);
 assert.equal(calc({kind:'length',rows:[{l:'١،٢٥٠'}]}).warnings[0].other,1250);
 for(const l of ['1.250','0,125','1,25','12,5','١٬٢٥٠','٢٫٧٥٠',1.25])assert.deepEqual(calc({kind:'length',rows:[{l}]}).warnings,[],String(l));
 for(const key of ['price','thinnerPack','thinnerPrice'])assert.equal(calc(paint({[key]:'1,100'})).warnings.length,1,key);
});

test('explanation repeats the calculated numbers in order and reports errors',()=>{
 const text=explain(paint({stock:4,waste:0,price:90})).lines.map(x=>x.text).join('\n');
 for(const part of ['18 × 3 − 4 = 50 م²','50 × 2 أوجه ÷ 5 = 20 لتر','20 − 4 = 16 لتر','1 درام × 16 = 16','20 × 3 ÷ 16 = 3.75 لتر','1 عبوة × 20 لتر','90 ر.ق'])
  assert.ok(text.includes(part),part+'\n'+text);
 assert.equal(explain({kind:'paint',rows:[]}).ok,false);
 assert.match(explain({kind:'count',rows:[{n:23}],waste:7.5,price:10}).lines.map(x=>x.text).join('\n'),/الشراء: 25 قطعة/);
});

test('8 divisible hours and 4 fixed: 12 for one technician, 8 for two',()=>{
 assert.equal(crew({hours:8,workers:1,fixed:4,day:8}).total,12);
 assert.equal(crew({hours:8,workers:2,fixed:4,day:8}).total,8);
});

test('schedule: work uses shifts, drying runs overnight and over Friday',()=>{
 const base={workers:1,start:'2026-12-21T07:00',phases:[{hours:4,wait:4},{hours:4}]};
 const one=schedule(base),two=schedule({...base,workers:2});
 assert.equal(one.finish,'2026-12-22T11:00');       // 07-11, dries to 15:00, next morning
 assert.equal(two.finish,'2026-12-21T15:00');       // 07-09, dries to 13:00, 13-15
 assert.equal(two.elapsedHours,8);
 // A 24 h cure is one calendar day, not three working days.
 assert.equal(schedule({...base,phases:[{hours:8,wait:24}]}).finish,'2026-12-22T15:00');
 const weekend=schedule({...base,start:'2026-12-24T07:00',phases:[{hours:10}]});
 assert.equal(weekend.phases[0].end,'2026-12-26T09:00');
 assert.equal(weekend.workDays,2);
});

test('schedule: outdoor midday pause, late start and invalid input',()=>{
 const r=schedule({workers:1,start:'2026-07-01T06:00',from:'06:00',to:'18:00',pause:{from:'10:00',to:'15:30'},phases:[{hours:5}]});
 assert.equal(r.finish,'2026-07-01T16:30');
 assert.equal(schedule({workers:1,start:'2026-12-21T16:00',phases:[{hours:1}]}).phases[0].start,'2026-12-22T07:00');
 // Qatar: outdoor work stops 10:00-15:30 from 1 June to 15 September, inclusive.
 const out=(start,extra)=>schedule({workers:1,start,to:'17:00',outdoor:true,off:[],phases:[{hours:4}],...extra});
 assert.equal(out('2026-06-01T07:00').finish,'2026-06-01T16:30');
 assert.equal(out('2026-09-15T07:00').finish,'2026-09-15T16:30');
 for(const day of ['2026-05-31','2026-09-16'])assert.equal(out(day+'T07:00').finish,day+'T11:00');
 assert.equal(out('2026-07-01T07:00',{outdoor:false}).finish,'2026-07-01T11:00');
 assert.equal(out('2026-07-01T07:00',{from:'10:00',to:'15:00'}).ok,false);
 const ok={workers:1,start:'2026-12-21T07:00',phases:[{hours:1}]};
 for(const bad of [{workers:0},{workers:1e12},{start:'2026-02-30T07:00'},{start:''},{from:'09:00',to:'08:00'},{from:'25:00'},{off:[0,1,2,3,4,5,6]},{off:'x'},
  {phases:[]},{phases:[{hours:0}]},{phases:[{hours:1,wait:-1}]},{pause:{from:'06:00',to:'16:00'}}]){
  const x=schedule({...ok,...bad});assert.equal(x.ok,false,JSON.stringify(bad));assert.match(x.error,/[ء-ي]/);
 }
 assert.equal(schedule().ok,false);
});

test('every D11 result field is unchanged for records saved by D11',()=>{
 // Frozen D11 outputs, produced by calc.js at ff7a8de.
 const saved=require('./fixtures/calc-d11.json');
 for(const {item,out} of saved){
  const now=calc(item);
  for(const [k,v] of Object.entries(out))assert.deepEqual(now[k],v,k+' '+JSON.stringify(item));
 }
 assert.ok(saved.length>=200);
});
