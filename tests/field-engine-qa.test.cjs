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

const M=globalThis.Materials,key=M?.key('paint','A');
const room=[entry(1,{kind:'paint',name:'A',rows:[{l:50,w:1}],coats:2,coverage:5,pack:16})];
const move=(id,at,type,qty,extra)=>({id,at,site:'أ',key,type,qty,...extra});
test('C5 an old unlinked delivery never settles a later order',()=>{
 const add=(list,e)=>{const r=M.record(list,e);assert.equal(r.ok,true,r.error);return r.events};
 const early=add(add([],move('r',1,'receive',10)),move('o',2,'order',10));
 for(const list of [early,[...early].reverse()]){
  const [x]=M.remaining(plan(room),list).lines;
  assert.deepEqual([x.onHand,x.onOrder,x.toBuy,x.packs],[10,10,0,0]);
 }
 const late=add(add([],move('o',2,'order',20)),move('r',3,'receive',10));
 assert.deepEqual([M.remaining(plan(room),late).lines[0].onHand,M.remaining(plan(room),late).lines[0].onOrder],[10,10]);
});
test('C6 a restored movement linked to another site, material or a missing order is held, not counted',()=>{
 const R=move('R',3,'receive',10,{order:'O'}),O=move('O',2,'order',10);
 const hand=l=>M.ledger(l,'أ').materials[key]?.onHand??0;
 for(const o of [{...O,site:'ب'},{...O,key:M.key('paint','B')},null])for(const file of [[R,o],[o,R]].map(l=>l.filter(Boolean))){
  const m=M.mergeEvents([],file);
  assert.deepEqual(m.held,['R']);assert.equal(hand(m.events),0);assert.deepEqual(M.ledger(m.events,'أ').held,['R']);
 }
 for(const file of [[R,O],[O,R]]){const m=M.mergeEvents([],file);assert.deepEqual(m.held,[]);assert.equal(hand(m.events),10)}
});
test('C9 a held delivery is settled once and a later full restore never counts it twice',()=>{
 const R=move('R',3,'receive',10,{order:'O'}),O=move('O',2,'order',10),wrap=l=>({events:l,docs:[]});
 const bal=s=>{const l=M.ledger(s.events,'أ'),b=l.materials[key];return [b?.onHand??0,b?.outstanding??0,l.held.length]};
 const part=M.mergeState(null,wrap([R])).state,full=wrap([R,O]);
 assert.deepEqual(bal(part),[0,0,1]);
 const settle=use=>{const r=M.record(part.events,move('S',4,'settle',10,{ref:'R',use}));assert.equal(r.ok,true,r.error);return wrap(r.events)};
 const twice=s=>M.mergeState(M.mergeState(s,full).state,full).state;
 // Counted: 10 before and after the order shows up, and the order is then closed by that same delivery.
 assert.deepEqual(bal(settle('count')),[10,0,0]);assert.deepEqual(bal(twice(settle('count'))),[10,0,0]);
 // Refused: never comes back, the order stays open.
 assert.deepEqual(bal(settle('skip')),[0,0,0]);assert.deepEqual(bal(twice(settle('skip'))),[0,10,0]);
 // No decision: the full file explains it.
 assert.deepEqual(bal(twice(part)),[10,0,0]);
 // Two real deliveries of the same size are both kept, whichever way the first is settled.
 const second=s=>wrap(M.record(s.events,move('R2',5,'receive',10)).events);
 assert.equal(bal(twice(second(settle('count'))))[0],20);assert.equal(bal(twice(second(settle('skip'))))[0],10);
 assert.equal(M.valid(twice(settle('count'))),true);
 // Only a held movement can be settled, with its own quantity.
 for(const bad of [{ref:'R',use:'count',qty:9},{ref:'x',use:'skip'},{ref:'R'},{use:'skip'}])assert.equal(M.record(part.events,{...move('S',4,'settle',10),...bad}).ok,false);
 assert.equal(M.record(full.events,move('S',4,'settle',10,{ref:'R',use:'skip'})).ok,false);
});
test('C7 swapping the thinner product flags the approved order even at the same quantity',()=>{
 const q=name=>[entry(1,{...room[0].items[0],thinner:3,thinnerPer:16,thinnerPack:1,thinnerName:name})];
 const {doc}=M.approve(plan(q('T1')),{id:'D',at:5});
 const hit=M.impact(doc,q('T2'));
 assert.equal(hit.affected,true);assert.equal(hit.orderChanged,true);
 assert.deepEqual(hit.lines.map(x=>[x.name,x.oldNeed,x.newNeed]),[['T1',3.75,0]]);
 assert.deepEqual(hit.uncovered.map(x=>[x.name,x.need]),[['T2',3.75]]);
 const same=M.impact(doc,q('T1'));assert.deepEqual([same.affected,same.uncovered.length],[false,0]);
});
test('C8 a failed upgrade leaves the installed version complete, a retry moves all files together',async()=>{
 const vm=require('node:vm'),code=fs.readFileSync(path.join(dir,'sw.js'),'utf8');
 const D11='daftar-20261221-d11-11',stores=new Map([[D11,new Map([['https://x/field10.js','old'],['https://x/vision-client.js','old']])]]);
 const open=async n=>{if(!stores.has(n))stores.set(n,new Map());const m=stores.get(n);return {match:async u=>m.get(u),put:async(u,v)=>{m.set(u,v)},delete:async u=>m.delete(u),keys:async()=>[...m.keys()].map(url=>({url}))}};
 let blocked='https://x/field10.js';const on={};
 const res=url=>({ok:true,redirected:false,headers:{get:()=>''},clone:()=>({text:async()=>'sheetTitle'}),url});
 const self={registration:{scope:'https://x/'},location:{origin:'https://x'},addEventListener:(n,f)=>on[n]=f,skipWaiting:async()=>{},clients:{claim:async()=>{}}};
 vm.runInContext(code,vm.createContext({self,caches:{open,keys:async()=>[...stores.keys()],delete:async n=>stores.delete(n)},URL,setTimeout:f=>setTimeout(f,0),Response,
  fetch:async u=>{if(u===blocked)throw Error('offline');return res(u)}}));
 const fire=n=>{let p;on[n]({waitUntil:x=>p=x});return p};
 await assert.rejects(fire('install'));
 assert.deepEqual([...stores.get(D11).values()],['old','old']);
 blocked='';await fire('install');await fire('activate');
 assert.equal(stores.has(D11),false);
 const shell=[...stores].find(([n])=>n!=='daftar-vision-1')[1];
 for(const f of ['field10.js','vision-client.js','materials.js','supply11.js'])assert.ok(shell.has('https://x/'+f),f);
 const page=fs.readFileSync(path.join(dir,'notebook.html'),'utf8');
 assert.ok(page.indexOf('materials.js')<page.indexOf('supply11.js'));
});

test('a store with 3000 movements still answers quickly, and key checks stay strict',()=>{
 const T=1797890400000,keys=Array.from({length:20},(_,i)=>M.key('paint','صبغ '+i));
 const events=Array.from({length:3000},(_,i)=>({id:'v'+i,at:T+i,site:'أ',key:keys[i%20],type:i%3===2?'issue':'receive',qty:2}));
 const start=performance.now(),l=M.ledger(events,'أ'),again=M.mergeEvents(events,events),ms=performance.now()-start;
 assert.equal(l.ok,true);assert.equal(Object.keys(l.materials).length,20);assert.equal(again.added,0);
 // About 0.8 s before keys were remembered. Generous, so a slow machine does not fail it.
 assert.ok(ms<600,ms.toFixed(0)+' ms');
 for(let i=0;i<2;i++){
  assert.equal(M.parseKey('["paint"," صبغ"]'),null);assert.equal(M.parseKey('["paint", "صبغ"]'),null);assert.equal(M.parseKey(['paint','صبغ']),null);
  assert.deepEqual({...M.parseKey('["paint","صبغ"]')},{kind:'paint',name:'صبغ'});
 }
});
