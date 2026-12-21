'use strict';
// Quality findings C1-C4 on PR 3 and the runaway-schedule case from issue 1.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const dir=process.env.DAFTAR_PUBLIC||path.join(__dirname,'../public');
for(const f of ['calc.js','materials.js','supply11.js'])if(fs.existsSync(path.join(dir,f)))require(path.join(dir,f));
const {plan,draft,csv}=globalThis.Supply11,{calc,explain,schedule}=globalThis.Q;
const entry=(id,q)=>({id,title:'بند '+id,place:'غرفة',site:'أ',state:'open',items:[q]});
const paint=extra=>({kind:'paint',name:'A',rows:[{l:40,w:1}],coats:2,coverage:5,pack:16,thinner:3,thinnerPack:1,...extra});
// Answer every review the plan asks for, the way the sheet does.
function merged(list,stock){
 const first=plan(list),review={};
 for(const g of [...first.groups,...(first.mixing||[])])review[g.key]={mode:'merge',stock};
 return plan(list,'أ',{review,confirmedStock:true});
}
const mixing=p=>p.lines.filter(x=>x.kind==='thinner').reduce((s,x)=>s+x.r.need,0);

test('C1 two mixing recipes total 9 L in either order',()=>{
 const a=entry(1,paint({thinnerPer:16})),b=entry(2,paint({thinnerPer:8}));
 const out=[[a,b],[b,a]].map(list=>{
  const p=merged(list);
  assert.equal(p.ready,true,JSON.stringify(p.errors));
  assert.equal(p.lines.filter(x=>x.kind==='paint').reduce((s,x)=>s+x.r.need,0),32);
  return mixing(p);
 });
 assert.deepEqual(out,[9,9]);
});

test('C1 different thinner stocks need one reviewed shelf figure, never the first row',()=>{
 const a=entry(1,paint({thinnerPer:16,thinnerStock:0})),b=entry(2,paint({thinnerPer:16,thinnerStock:4}));
 for(const list of [[a,b],[b,a]]){
  assert.equal(merged(list,'').ready,false);
  const line=merged(list,'4').lines.find(x=>x.kind==='thinner');
  assert.deepEqual([line.r.need,line.r.stock,line.r.buy,line.r.packs],[6,4,2,2]);
 }
});

test('C1 thinner can size, price and separate shelves are independent of order too',()=>{
 const size=[entry(1,paint({thinnerPer:16})),entry(2,paint({thinnerPer:16,thinnerPack:20}))];
 const price=[entry(1,paint({thinnerPer:16,thinnerPrice:8})),entry(2,paint({thinnerPer:16,thinnerPrice:9}))];
 for(const pair of [size,price]){
  const [x,y]=[pair,[...pair].reverse()].map(l=>merged(l,'0').lines.filter(q=>q.kind==='thinner').map(q=>[q.r.pack,q.r.packs,q.r.cost]).sort((a,b)=>a[0]-b[0]));
  assert.deepEqual(x,y);
 }
 const shelf=[entry(1,paint({thinnerPer:16,thinnerStock:4})),entry(2,paint({thinnerPer:16,thinnerStock:4,name:'B'}))];
 const first=plan(shelf),review={};for(const g of [...first.groups,...first.mixing])review[g.key]={mode:'separate'};
 const p=plan(shelf,'أ',{review});
 assert.equal(p.needsStockCheck,true);assert.equal(p.ready,false);
});

test('C2 25 m of pipe in 6 m lengths: same pack unit in text and CSV, total, surplus and cost',()=>{
 const p=plan([entry(1,{kind:'length',name:'أنبوب',rows:[{l:25}],pack:6,price:10})]);
 const [{r}]=p.lines;
 assert.deepEqual([r.packs,r.packLabel,r.ordered,r.surplus,r.cost],[5,'عبوة',30,5,50]);
 assert.match(draft(p),/5 عبوة × 6 م/);
 assert.doesNotMatch(draft(p),/كرتون/);
 const [head,row]=csv(p).slice(1).split('\r\n').map(line=>line.slice(1,-1).split('","'));
 const cell=name=>row[head.indexOf(name)];
 assert.ok(head.includes('إجمالي التوريد'));
 assert.deepEqual([cell('كمية الطلب'),cell('وحدة الطلب'),cell('حجم العبوة'),cell('الوحدة'),cell('إجمالي التوريد'),cell('الباقي بعد الشغل')],['5','عبوة','6','م','30','5']);
 // Loose material keeps its own unit.
 const loose=plan([entry(1,{kind:'length',name:'أنبوب',rows:[{l:25}]})]);
 assert.match(csv(loose),/"25 م","25","م"/);
});

test('C3 summer hours never block a winter shift, and the season changes mid-job',()=>{
 const base={workers:1,from:'11:00',to:'14:00',off:[],outdoor:true,phases:[{hours:1}]};
 assert.equal(schedule({...base,start:'2026-12-22T11:00'}).finish,'2026-12-22T12:00');
 assert.equal(schedule({...base,start:'2026-07-01T11:00'}).ok,false);
 // Winter shift that runs into June has nowhere to work until 16 September: say so, don't spin.
 assert.equal(schedule({...base,start:'2026-05-31T11:00',phases:[{hours:3}]}).finish,'2026-05-31T14:00');
 assert.equal(schedule({...base,start:'2026-05-31T11:00',phases:[{hours:4}]}).ok,false);
 assert.equal(schedule({...base,start:'2026-09-15T11:00',from:'09:00',phases:[{hours:2}]}).finish,'2026-09-16T11:00');
 assert.equal(schedule({...base,start:'2026-05-31T11:00',from:'09:00',phases:[{hours:4}]}).finish,'2026-06-01T10:00');
});

test('C4 enough stock is explained as a remainder, not as 20 - 25 = 0',()=>{
 const item={kind:'paint',rows:[{l:50,w:1}],coats:2,coverage:5,stock:25};
 const text=explain(item).lines.map(x=>x.text).join('\n');
 assert.equal(calc(item).buy,0);
 assert.doesNotMatch(text,/− 25 = 0/);
 assert.match(text,/المتوفر يكفي، يبقى 5 لتر/);
 assert.doesNotMatch(text,/0 درام/);
 assert.match(explain({...item,stock:20}).lines.map(x=>x.text).join('\n'),/المتوفر يكفي/);
 const mix=explain({...item,stock:0,thinner:3,thinnerPer:16,thinnerStock:5}).lines.map(x=>x.text).join('\n');
 assert.match(mix,/المتوفر من الثينر يكفي/);
});

test('a tiny shift with huge hours answers at once with an Arabic error',()=>{
 const at=Date.now();
 const r=schedule({workers:1,start:'2026-12-22T07:00',from:'07:00',to:'07:01',off:[0,1,2,3,4,5],phases:Array(50).fill({hours:20000,wait:20000})});
 assert.equal(r.ok,false);assert.match(r.error,/[ء-ي]/);
 assert.ok(Date.now()-at<500);
 assert.equal(schedule({workers:4,start:'2026-12-22T07:00',phases:[{hours:2000}]}).ok,true);
});
