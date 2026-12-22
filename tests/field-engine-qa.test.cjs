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
 vm.runInContext(code,vm.createContext({self,caches:{open,keys:async()=>[...stores.keys()],delete:async n=>stores.delete(n)},URL,setTimeout:f=>setTimeout(f,0),clearTimeout,AbortController,Response,
  fetch:async u=>{if(u===blocked)throw Error('offline');return res(u)}}));
 const fire=n=>{let p;on[n]({waitUntil:x=>p=x});return p};
 await assert.rejects(fire('install'));
 assert.deepEqual([...stores.get(D11).values()],['old','old']);
 assert.deepEqual([...stores.keys()].filter(n=>n!=='daftar-vision-1'),[D11]);   // the half update gives its room back
 blocked='';await fire('install');await fire('activate');
 assert.equal(stores.has(D11),false);
 const shell=[...stores].find(([n])=>n!=='daftar-vision-1')[1];
 for(const f of ['field10.js','vision-client.js','materials.js','supply11.js'])assert.ok(shell.has('https://x/'+f),f);
 const page=fs.readFileSync(path.join(dir,'notebook.html'),'utf8');
 assert.ok(page.indexOf('materials.js')<page.indexOf('supply11.js'));
});

test('C10 after an approved order the file, the text and the value ask only for what is missing',()=>{
 const q=l=>[entry(1,{kind:'paint',name:'A',rows:[{l,w:1}],coats:2,coverage:5,pack:16,thinner:3,thinnerPer:16,thinnerPack:1,price:50,thinnerPrice:10})];
 const cells=t=>t.slice(1).split('\r\n').map(r=>r.slice(1,-1).split('","')),col=(t,name)=>{const [head,...rows]=cells(t);return rows.map(r=>r[head.indexOf(name)])};
 let n=0;const eventId=()=>'e'+(++n),file=(l,events)=>csv(plan(q(l)),false,'',events);
 // Before any approval the first draft asks for everything.
 assert.deepEqual(col(csv(plan(q(50))),'كمية الطلب'),['2','4']);
 const first=M.commitOrder(null,plan(q(50)),{id:'D',at:5,eventId});assert.equal(first.ok,true,first.error);
 const same=M.purchase(plan(q(50)),first.state.events);assert.deepEqual([same.asked,same.total],[0,null]);
 // 100 m2 needs 40 L and 7.5 L thinner: 32 and 4 are on the way, so 1 drum and 4 tins, 90 QAR.
 const more=file(100,first.state.events);
 assert.match(more,/طلب شراء إضافي/);
 assert.deepEqual(col(more,'كمية الطلب'),['1','4']);assert.deepEqual(col(more,'قيمة تقديرية ر.ق'),['50','40']);
 assert.deepEqual(col(more,'بالطريق'),['32','4']);assert.deepEqual(col(more,'الاحتياج مع الهدر'),['40','7.5']);
 const buy=M.purchase(plan(q(100)),first.state.events);assert.equal(buy.total,90);
 const text=M.supplierText('أ',buy.lines,plan(q(100)).lines.map(x=>({key:x.material,pack:x.r.pack,packLabel:x.r.packLabel})));
 for(const x of buy.lines)assert.ok(text.includes(x.packs+' '+x.packLabel),text);
 // A part delivery moves stock from the road to the shelf and changes nothing in the request.
 const o=first.state.events.find(e=>e.type==='order'&&e.key===key),part=M.record(first.state.events,move('r',9,'receive',16,{order:o.id}));
 assert.equal(part.ok,true,part.error);
 const after=file(100,part.events);
 assert.deepEqual([col(after,'المخزون')[0],col(after,'بالطريق')[0]],['16','16']);assert.deepEqual(col(after,'كمية الطلب'),['1','4']);
 // Approving the revision leaves nothing to ask for.
 const second=M.commitOrder(first.state,plan(q(100)),{id:'x',at:10,note:'زادت المساحة',eventId});assert.equal(second.ok,true,second.error);
 assert.deepEqual(col(file(100,second.state.events),'كمية الطلب'),['0','0']);
});
test('C11 two different decisions on one held delivery: the local balance stays and the clash is reported',()=>{
 const wrap=events=>({events,docs:[]}),R=move('R',3,'receive',10,{order:'O'}),hand=s=>M.ledger(s.events,'أ').materials[key]?.onHand??0;
 const A=wrap([R,move('c',4,'settle',10,{ref:'R',use:'count'})]),B=wrap([R,move('s',5,'settle',10,{ref:'R',use:'skip'})]);
 for(const [mine,theirs,balance] of [[A,B,10],[B,A,0]]){
  const once=M.mergeState(mine,theirs),twice=M.mergeState(once.state,theirs);
  for(const r of [once,twice])assert.deepEqual([hand(r.state),r.conflicts,r.decisions],[balance,['R'],['R']]);
  // The other decision waits aside once, for the person, and is never dropped.
  assert.deepEqual([once.added,once.waiting,twice.added,twice.waiting],[1,1,0,0]);
  assert.deepEqual(twice.state.pending,[{event:theirs.events[1],ref:'R',done:false}]);assert.equal(M.valid(twice.state),true);
  const kept=M.review(once.state,[theirs.events[1].id],false,{at:20,eventId:()=>'n'});
  assert.equal(hand(kept.state),balance);assert.equal(M.mergeState(kept.state,theirs).waiting,0);assert.equal(kept.state.pending[0].done,true);
  const taken=M.review(once.state,[theirs.events[1].id],true,{at:20,eventId:()=>'n'});
  assert.equal(taken.ok,true,taken.error);assert.equal(hand(taken.state),10-balance);
  const after=M.mergeState(taken.state,theirs);assert.deepEqual([hand(after.state),after.waiting,after.decisions],[10-balance,0,[]]);
 }
 // The same decision taken twice, or imported again, is no clash.
 const A2=wrap([R,move('c2',6,'settle',10,{ref:'R',use:'count'})]);
 for(const r of [M.mergeState(A,A2),M.mergeState(A,A),M.mergeState(M.mergeState(A,A2).state,A2)])assert.deepEqual([hand(r.state),r.conflicts],[10,[]]);
 assert.deepEqual([hand(M.mergeState(wrap([R]),A).state)],[10]);
 // The person can change the decision, even after the clock went back, and that correction travels.
 const flip=M.record(A.events,move('f',1,'settle',10,{ref:'R',use:'skip'}));assert.equal(flip.ok,true,flip.error);
 assert.equal(hand(wrap(flip.events)),0);
 const travelled=M.mergeState(A,wrap(flip.events));assert.deepEqual([hand(travelled.state),travelled.conflicts],[0,[]]);
 assert.deepEqual([hand(M.mergeState(wrap(flip.events),A).state)],[0]);
 assert.equal(M.record(A.events,move('g',9,'settle',10,{ref:'R',use:'count'})).ok,false);
 // Part of it was issued: it cannot simply be taken out.
 const used=M.record(A.events,move('i',7,'issue',4));assert.equal(used.ok,true,used.error);
 assert.equal(M.record(used.events,move('h',8,'settle',10,{ref:'R',use:'skip'})).ok,false);
});
test('C12 the logged balance decides what is missing, not an old stock figure typed in the takeoff',()=>{
 const tiles=typed=>[entry(1,{kind:'count',name:'بلاط',rows:[{n:10}],stock:typed,price:5})],k=M.key('count','بلاط');
 const log=out=>[{id:'r',at:1,site:'أ',key:k,type:'receive',qty:10},...(out?[{id:'i',at:2,site:'أ',key:k,type:'issue',qty:out,ref:'other'}]:[])];
 for(const typed of [10,0]){
  const p=plan(tiles(typed)),b=M.purchase(p,log(4));
  assert.deepEqual([b.lines[0].onHand,b.lines[0].qty,b.total,b.asked],[6,4,20,1]);
  assert.match(M.supplierText('أ',b.lines,[]),/بلاط — 4 قطعة/);
  const [head,row]=csv(p,false,'',log(4)).slice(1).split('\r\n').map(l=>l.slice(1,-1).split('","')),at=n=>row[head.indexOf(n)];
  assert.deepEqual([at('المخزون'),at('كمية الطلب'),at('قيمة تقديرية ر.ق')],['6','4','20']);
  // Enough on the shelf: nothing is asked, whatever was typed.
  assert.deepEqual([M.purchase(p,log(0)).asked,M.purchase(p,log(0)).lines[0].qty],[0,0]);
 }
});
test('C13 a restored correction never turns the balance negative, both ways, twice, and nothing is dropped',()=>{
 const wrap=events=>({events,docs:[]}),R=move('R',3,'receive',10,{order:'O'}),c=move('c',4,'settle',10,{ref:'R',use:'count'});
 const hand=s=>M.ledger(s.events,'أ').materials[key]?.onHand??0,add=(l,e)=>{const r=M.record(l,e);assert.equal(r.ok,true,r.error);return r.events};
 const base=[R,c],issued=wrap(add(base,move('i',6,'issue',4,{ref:'x'}))),fixed=wrap(add(base,move('s',7,'settle',10,{ref:'R',use:'skip'})));
 for(const [mine,theirs,balance,id] of [[issued,fixed,6,'s'],[fixed,issued,0,'i']]){
  const once=M.mergeState(mine,theirs),twice=M.mergeState(once.state,theirs);
  for(const r of [once,twice]){
   assert.deepEqual([hand(r.state),r.conflicts,r.decisions],[balance,['R'],['R']]);
   assert.deepEqual(r.state.pending.map(x=>x.event.id),[id]);assert.equal(M.valid(r.state),true);
  }
  assert.deepEqual([once.waiting,twice.waiting,twice.added],[1,0,0]);
  // Taking it is refused while it does not add up.
  const forced=M.review(once.state,[id],true,{at:20,eventId:()=>'n'});assert.equal(forced.ok,false);assert.ok(forced.error);
 }
 // In the second notebook: count the delivery after all, then the issue can be taken.
 const w=M.mergeState(fixed,issued).state,again={...w,events:add(w.events,move('k',8,'settle',10,{ref:'R',use:'count'}))};
 const ok=M.review(again,['i'],true,{at:21,eventId:()=>'n'});
 assert.equal(ok.ok,true,ok.error);assert.deepEqual([hand(ok.state),ok.state.pending],[6,[]]);
 assert.deepEqual([M.mergeState(ok.state,issued).waiting,hand(M.mergeState(ok.state,issued).state)],[0,6]);
 // No issue in the way: the correction travels as before.
 const free=M.mergeState(wrap(base),fixed);assert.deepEqual([hand(free.state),free.conflicts,free.waiting,free.state.pending],[0,[],0,undefined]);
 // Approving an order keeps what is waiting.
 const kept=M.commitOrder(M.mergeState(issued,fixed).state,plan(room),{id:'D',at:30,eventId:(()=>{let n=0;return()=>'e'+(++n)})()});
 assert.equal(kept.ok,true,kept.error);assert.equal(kept.state.pending.length,1);
 for(const bad of [{},[{event:R,ref:'R'}],[{event:R,ref:5,done:false}],[{event:{...R,qty:0},ref:'R',done:false}],[{event:R,ref:'R',done:false},{event:R,ref:'R',done:true}]])assert.equal(M.valid({...issued,pending:bad}),false);
});
test('C14 an issue that rests on the other decision waits with it, other stock is not blocked',()=>{
 const wrap=events=>({events,docs:[]}),R=move('R',3,'receive',10,{order:'O'}),hand=(s,site='أ')=>M.ledger(s.events,site).materials[key]?.onHand??0;
 const add=(l,e)=>{const r=M.record(l,e);assert.equal(r.ok,true,r.error);return r.events};
 const skip=wrap(add([R],move('S',5,'settle',10,{ref:'R',use:'skip'})));
 let l=add([R],move('C',4,'settle',10,{ref:'R',use:'count'}));l=add(l,move('I',6,'issue',4,{ref:'i'}));l=add(l,move('B',7,'return',1,{ref:'i'}));
 l=add(l,{...move('X',8,'receive',7),site:'ب'});l=add(l,{...move('Y',9,'issue',2),site:'ب'});
 const count=wrap(l),ids=s=>(s.pending||[]).map(x=>x.event.id).sort();
 const once=M.mergeState(skip,count),twice=M.mergeState(JSON.parse(JSON.stringify(once.state)),count);
 for(const r of [once,twice]){assert.deepEqual([hand(r.state),hand(r.state,'ب'),ids(r.state),r.decisions],[0,5,['B','C','I'],['R']]);assert.equal(M.valid(r.state),true)}
 assert.deepEqual([twice.added,twice.waiting],[0,0]);
 const kept=M.review(once.state,['B','C','I'],false,{at:20,eventId:()=>'n'});assert.deepEqual([hand(kept.state),hand(M.mergeState(kept.state,count).state)],[0,0]);
 // Taking the whole set together adds up, because the decision comes with the issue.
 const all=M.review(once.state,['B','C','I'],true,{at:20,eventId:()=>'n'});assert.equal(all.ok,true,all.error);assert.equal(hand(all.state),7);
 assert.equal(hand(M.mergeState(all.state,count).state),7);
 // The other way round the balance was already 7 and stays.
 const back=M.mergeState(count,skip);assert.deepEqual([hand(back.state),ids(back.state)],[7,['S']]);
});
test('C15 restoring the same file again after new stock does not undo the choice to keep the local record',()=>{
 const wrap=events=>({events,docs:[]}),R=move('R',3,'receive',10,{order:'O'}),c=move('c',4,'settle',10,{ref:'R',use:'count'});
 const hand=s=>M.ledger(s.events,'أ').materials[key]?.onHand??0,add=(l,e)=>{const r=M.record(l,e);assert.equal(r.ok,true,r.error);return r.events};
 const issued=wrap(add([R,c],move('i',6,'issue',4,{ref:'x'}))),fixed=wrap(add([R,c],move('s',7,'settle',10,{ref:'R',use:'skip'})));
 for(const [mine,theirs,id,want] of [[issued,fixed,'s',16],[fixed,issued,'i',10]])for(const decide of [true,false]){
  let state=M.mergeState(mine,theirs).state;
  if(decide)state=M.review(state,[id],false,{at:8,eventId:()=>'n'}).state;
  state=JSON.parse(JSON.stringify({...state,events:add(state.events,move('N',9,'receive',10))}));
  const again=M.mergeState(state,theirs);
  assert.deepEqual([hand(state),hand(again.state),again.added,again.waiting,again.decisions],[want,want,0,0,decide?[]:['R']]);
  assert.deepEqual(again.state.pending.map(x=>[x.event.id,x.done]),[[id,decide]]);
 }
});
test('C16 the same movements give the same balance whether new stock came before or after the restore',()=>{
 const wrap=events=>({events,docs:[]}),R=move('R',3,'receive',10,{order:'O'}),hand=s=>M.ledger(s.events,'أ').materials[key]?.onHand??0;
 const add=(l,e)=>{const r=M.record(l,e);assert.equal(r.ok,true,r.error);return r.events},copy=x=>JSON.parse(JSON.stringify(x)),ids=s=>s.pending.map(x=>x.event.id).sort();
 const put=(s,e)=>({...s,events:add(s.events,e)}),decide=(s,take)=>{const r=M.review(s,ids(s),take,{at:30,eventId:()=>'n'});assert.equal(r.ok,true,r.error);return copy(r.state)};
 for(let out=1;out<=10;out++)for(let stock=1;stock<=12;stock++){
  const skip=wrap(add([R],move('S',5,'settle',10,{ref:'R',use:'skip'}))),N=move('N',9,'receive',stock);
  const count=wrap(add(add([R],move('C',4,'settle',10,{ref:'R',use:'count'})),move('I',6,'issue',out,{ref:'i'})));
  const late=copy(M.mergeState(put(skip,N),count).state),early=copy(M.mergeState(put(M.mergeState(skip,count).state,N),count).state);
  for(const s of [late,early]){
   assert.deepEqual([hand(s),ids(s)],[stock,['C','I']]);
   assert.equal(hand(M.mergeState(decide(s,false),count).state),stock);
   assert.equal(hand(M.mergeState(decide(s,true),count).state),stock+10-out);
  }
  // The other way: a correction waits while stock issued here came from that delivery, not from the later one.
  const base=[R,move('C',4,'settle',10,{ref:'R',use:'count'})],used=wrap(add(base,move('I',6,'issue',out,{ref:'i'}))),fixed=wrap(add(base,move('S',7,'settle',10,{ref:'R',use:'skip'})));
  for(const s of [M.mergeState(put(used,N),fixed).state,M.mergeState(put(M.mergeState(used,fixed).state,N),fixed).state])assert.deepEqual([hand(s),ids(s)],[10-out+stock,['S']]);
 }
 // An issue with its own stock goes in at once. A shelf count made after the other decision waits with it.
 const skip=wrap(add([R],move('S',5,'settle',10,{ref:'R',use:'skip'})));
 let l=add([R],move('P',3,'receive',5));l=add(l,move('J',4,'issue',2,{ref:'j'}));l=add(l,move('C',5,'settle',10,{ref:'R',use:'count'}));l=add(l,move('A',8,'adjust',-1,{note:'جرد'}));
 const m=M.mergeState(skip,wrap(l));assert.deepEqual([hand(m.state),ids(m.state)],[3,['A','C']]);
});
test('C17 waiting movements saved by the earlier test build open, keep their state and are not repeated',()=>{
 const wrap=events=>({events,docs:[]}),R=move('R',3,'receive',10,{order:'O'}),c=move('c',4,'settle',10,{ref:'R',use:'count'}),i=move('i',6,'issue',4,{ref:'x'}),s=move('s',7,'settle',10,{ref:'R',use:'skip'});
 const hand=x=>M.ledger(x.events,'أ').materials[key]?.onHand??0;
 for(const [mine,event,theirs,balance] of [[[R,c,i],s,[R,c,s],6],[[R,c,s],i,[R,c,i],0]])for(const done of [true,false]){
  const old={...wrap(mine),pending:[{event,done}]};
  assert.equal(M.valid(old),true);
  const moved=M.mergeState(null,old).state;assert.equal(M.valid(moved),true);assert.deepEqual([hand(moved),moved.pending.map(x=>[x.event.id,x.done])],[balance,[[event.id,done]]]);
  // An issue does not say which delivery it rests on: left open until the same file names it.
  assert.equal(moved.pending[0].ref,event===s?'R':'');
  const again=M.mergeState(old,wrap(theirs));
  assert.deepEqual([hand(again.state),again.added,again.waiting,again.state.pending],[balance,0,0,[{event,done,ref:'R'}]]);
 }
});
test('C18 a return never comes in without its issue, and the next order does not shrink because of it',()=>{
 const wrap=events=>({events,docs:[]}),copy=x=>JSON.parse(JSON.stringify(x)),add=(l,e)=>{const r=M.record(l,e);assert.equal(r.ok,true,r.error);return r.events};
 const base=[move('R',3,'receive',10,{order:'O'}),move('C',4,'settle',10,{ref:'R',use:'count'})],mat=s=>M.ledger(s.events,'أ').materials[key];
 const need=[{...entry('i',{kind:'paint',name:'A',rows:[{l:30,w:1}],coats:2,coverage:5,pack:16}),id:'i'}],buy=s=>M.purchase(plan(need),s.events).lines[0].qty;
 for(let out=1;out<=10;out++)for(let back=1;back<=out;back++)for(const keep of [true,false]){
  const issued=add(base,move('I',6,'issue',out,{ref:'i'})),later=wrap(add(issued,move('B',12,'return',back,{ref:'i'})));
  let s=M.mergeState(wrap(add(base,move('S',7,'settle',10,{ref:'R',use:'skip'}))),wrap(issued)).state;
  if(keep)s=M.review(s,['I'],false,{at:8,eventId:()=>'n'}).state;
  s=copy({...s,events:add(s.events,move('K',9,'settle',10,{ref:'R',use:'count'}))});
  const m=M.mergeState(s,later),again=M.mergeState(copy(m.state),later);
  for(const r of [m,again]){
   assert.deepEqual([mat(r.state).onHand,mat(r.state).items,buy(r.state)],[10,{},16]);
   assert.deepEqual(r.state.pending.map(x=>[x.event.id,x.done]),[['I',keep],['B',false]]);
  }
  assert.deepEqual([m.waiting,again.added],[1,0]);
  // Alone it is refused. With its issue it goes in, once.
  assert.equal(M.review(m.state,['B'],true,{at:30,eventId:()=>'n'}).ok,false);
  const both=M.review(m.state,['I','B'],true,{at:30,eventId:()=>'n'});assert.equal(both.ok,true,both.error);
  assert.deepEqual([mat(both.state).onHand,mat(M.mergeState(both.state,later).state).onHand],[10-out+back,10-out+back]);
 }
});
test('C19 «1,250» is asked again before it moves stock or an order, plain numbers go in',()=>{
 for(const [raw,other,read] of [['1,250',1250,1.25],['١٢،٠٠٠',12000,12],['10,500',10500,10.5]]){
  const text=M.unclear(raw);assert.ok(text.includes(String(other))&&text.includes(String(read)),text);
  for(const type of ['order','receive','adjust']){
   const r=M.record([],move('v',1,type,raw,{note:'جرد'}));assert.equal(r.ok,false,type);assert.equal(r.error,text);
  }
  // Whole pieces hid it best: 12,000 reads as 12, a valid count.
  assert.equal(M.record([],{...move('v',1,'receive',raw),key:M.key('count','مسمار')}).error,text);
 }
 for(const [raw,qty] of [['1250',1250],['1.25',1.25],['١٬٢٥٠',1250],['٢٫٧٥٠',2.75],['12,5',12.5],[1.25,1.25]])
  assert.equal(M.record([],move('v',1,'receive',raw)).events[0].qty,qty,String(raw));
 // Approval, with the typed quantity.
 const p=plan([entry('i',{kind:'length',name:'أنبوب',rows:[{l:100}]})]),k=p.lines[0].material;
 const go=q=>M.commitOrder(null,p,{id:'d',at:5,quantities:{[k]:q},eventId:()=>'e'});
 assert.equal(go('1,250').ok,false);assert.equal(go('1250').state.events[0].qty,1250);
 // One shelf figure for merged rows.
 const two=[1,2].map(i=>entry(i,{kind:'paint',name:'A',rows:[{l:30,w:1}],coats:2,coverage:5,pack:16,stock:'4'})),g=plan(two).groups[0].key;
 const merged=stock=>plan(two,'',{review:{[g]:{mode:'merge',stock}}});
 assert.equal(merged('1,250').canExport,false);assert.match(merged('1,250').errors[0].reason,/1250/);assert.equal(merged('4').ready,true);
 // Takeoffs saved in D11 kept it silently: held with the reason, the rest still counts.
 const old=plan([entry(1,{kind:'length',name:'أنبوب',rows:[{l:'1,250'}]}),entry(2,{kind:'length',name:'كيبل',rows:[{l:'20'}]})]);
 assert.deepEqual([...old.lines.map(x=>x.name)],['كيبل']);assert.equal(old.issues.length,1);assert.match(old.issues[0].reason,/1250/);
});
// The next five came from the owner's separate review session, reproduced here before the fix.
const wall=(id,l,extra)=>entry(id,{kind:'paint',name:'A',rows:[{l,w:1}],coats:2,coverage:5,pack:16,...extra});
const approve=(p,quantities={},state=null,note='تعديل')=>{let n=0;const r=M.commitOrder(state,p,{id:'D',at:(state?.docs[0]?.at||4)+1,note,quantities,eventId:()=>'o'+(state?.events.length||0)+'-'+(++n)});assert.equal(r.ok,true,r.error);return r};
test('C20 a need that never ends in decimals does not break the reopened order or the store request',()=>{
 const one=[wall(1,10,{coats:1,coverage:3})],first=approve(plan(one)),again=M.purchase(plan(one),first.state.events);
 assert.deepEqual([again.ok,again.lines[0].qty,again.lines[0].surplus],[true,0,12.666667]);
 assert.match(M.request(one[0],first.state.events).text,/3\.34 لتر/);
 // Any wall, coverage, stock and mix: reopened after approval, then with a longer wall.
 let endless=0;
 for(let i=0;i<400;i++){
  const extra={coats:1+i%3,coverage:3+i%10,pack:[1,4,16,18.9][i%4],waste:i%7,thinner:i%2?1+i%3:0,thinnerPer:7+i%5,thinnerPack:[1,4,20][i%3]},list=[wall(1,5+i*.37,extra)],a=approve(plan(list));
  if(String(plan(list).lines[0].r.need).length>15)endless++;
  const same=M.purchase(plan(list),a.state.events);assert.equal(same.asked,0,JSON.stringify(extra));
  const more=[wall(1,40+i*.71,extra)],b=M.purchase(plan(more),a.state.events);assert.equal(b.ok,true);
  for(const x of b.lines)if(x.qty)assert.ok(Number.isInteger(x.packs)&&x.surplus>=0&&x.surplus<x.pack+1e-6,JSON.stringify(x));
  M.request(more[0],a.state.events);assert.ok(csv(plan(more),false,'',a.state.events));
  assert.equal(M.purchase(plan(more),approve(plan(more),{},a.state).state.events).asked,0);
 }
 assert.ok(endless>50,String(endless));
});
test('C21 boxes of 1.44 m² stay boxes with their price in the additional order',()=>{
 for(let old=1;old<=30;old++)for(const more of [3,7,11]){
  const tile=l=>[entry(1,{kind:'tile',name:'بلاط',rows:[{l,w:1}],pack:1.44,price:50})],a=approve(plan(tile(old))),p=plan(tile(old+more)),x=M.purchase(p,a.state.events).lines[0];
  const boxes=Math.ceil((old+more)/1.44-1e-9)-Math.ceil(old/1.44-1e-9);
  assert.deepEqual([x.packs,x.cost],[boxes,boxes*50],old+'+'+more);
  assert.ok(M.supplierText('أ',[x],p.lines.map(y=>({key:y.material,pack:y.r.pack,packLabel:y.r.packLabel,packs:y.r.packs}))).includes(boxes+' كرتون × 1.44 م²'));
 }
});
test('C22 one paint in two pack sizes keeps both counts in the approved text',()=>{
 const list=[wall(1,20,{pack:4}),wall(2,80)],a=approve(plan(list)),k=M.key('paint','A');
 assert.match(M.orderedText(a.doc,a.state.events),/2 درام × 4 لتر \+ 2 درام × 16 لتر/);
 // The person asked for another total: no invented split.
 assert.match(M.orderedText(...Object.values((({doc,state})=>({doc,e:state.events}))(approve(plan(list),{[k]:'44'})))),/A\u200f — 44 لتر/);
});
test('C23 a renamed site keeps its approved order, stock and waiting movements',()=>{
 const list=[wall(1,50)],a=approve(plan(list)),state={...a.state,pending:[{event:move('w',3,'receive',4),ref:'',done:false}]};
 const next=M.renameSite(state,'أ','ب'),there=list.map(b=>({...b,site:'ب'}));
 assert.equal(M.valid(next),true);assert.equal(M.purchase(plan(there,'ب'),next.events).asked,0);
 assert.equal(M.current(next.docs,'ب').id,'D');assert.equal(M.current(next.docs,'أ'),null);assert.equal(next.pending[0].event.site,'ب');
 assert.equal(state.events[0].site,'أ');assert.equal(M.renameSite(undefined,'أ','ب'),undefined);
});
test('C24 what the person left out, and what the log cannot match, is said and not guessed',()=>{
 const list=[wall(1,50),entry(2,{kind:'length',name:'أنبوب',rows:[{l:9}]})],g=plan(list).groups.find(x=>x.name==='أنبوب');
 const a=approve(plan(list,'أ',{review:{[g.key]:{mode:'skip'}}}));
 assert.deepEqual(M.leftOut(a.doc,list),{[M.rowTag('length',2,0)]:'out'});assert.deepEqual(M.leftOut(null,list),{});
 // Received, used, never logged: named once the item is finished, silent after an issue or a count to zero.
 const add=(l,e)=>{const r=M.record(l,e);assert.equal(r.ok,true,r.error);return r.events};
 const got=add(a.state.events,move('r',20,'receive',32)),done=[{...list[0],state:'accepted'},list[1]];
 assert.deepEqual(M.unlogged(a.doc,list,got),[]);assert.deepEqual(M.unlogged(a.doc,done,got).map(x=>x.id),[1]);
 assert.deepEqual(M.unlogged(a.doc,done,add(got,move('c',21,'adjust',-32,{note:'جرد'}))),[]);
 // Issued with no item, and issued before the item moved to this site.
 assert.equal(M.purchase(plan([wall(1,100)]),add(got,move('i',21,'issue',20))).lines[0].loose,20);
 const used=add(got,move('i',21,'issue',20,{ref:'1'}));
 assert.deepEqual(M.issuedElsewhere([{...wall('1',50),site:'ب'}],used,'ب').map(x=>[x.qty,x.site]),[[20,'أ']]);
 assert.deepEqual(M.issuedElsewhere([wall('1',50)],used,'أ'),[]);
});
test('C25 buying the same paint in tins instead of drums is a pack change, not a wall that needs nothing',()=>{
 const list=[wall(1,50)],a=approve(plan(list)),tins=[wall(1,50,{pack:4})],x=M.impact(a.doc,tins);
 assert.deepEqual([x.affected,x.uncovered.length,x.lines[0].oldNeed,x.lines[0].newNeed],[true,0,20,20]);
 assert.deepEqual(x.lines[0].changes.map(c=>[c.type,c.newPack]),[['changed',4]]);
 assert.equal(M.impact(a.doc,list).affected,false);assert.equal(M.purchase(plan(tins),a.state.events).asked,0);
 // The new order is counted in the pack bought now, the same as the plan, the purchase and the file, both ways.
 for(const [from,to,packs] of [[16,4,5],[4,16,2]]){
  const one=pack=>[wall(1,50,{pack,price:pack*10})],first=approve(plan(one(from))),order=first.state.events[0];
  const none=M.record(first.state.events,move('c',9,'cancel',order.qty,{order:order.id})).events,l=M.impact(first.doc,one(to)).lines[0],b=M.purchase(plan(one(to)),none).lines[0];
  assert.deepEqual([l.newPacks,l.newOrdered,l.newPack,l.newCost,l.orderChanged],[packs,packs*to,to,packs*to*10,true]);
  assert.deepEqual([b.packs,b.qty,b.cost],[l.newPacks,l.newOrdered,l.newCost]);
  assert.ok(csv(plan(one(to)),false,'',none).includes(packs+' درام × '+to+' لتر'));assert.deepEqual([first.doc.lines[0].pack,first.doc.lines[0].ordered],[from,order.qty]);
 }
 // One room in drums, the other in tins now: the need is known, the split is the person's.
 const g=plan([wall(1,50),wall(2,50)]).groups[0].key,duo=approve(plan([wall(1,50),wall(2,50)],'أ',{review:{[g]:{mode:'merge'}}})),z=M.impact(duo.doc,[wall(1,50),wall(2,50,{pack:4})]).lines[0];
 assert.deepEqual([z.mixed,z.oldNeed,z.newNeed,z.newOrdered,z.newPacks,z.newCost,z.orderChanged],[true,40,40,null,null,null,true]);
 // The mix does not follow the tin when the ratio was "per drum", and tiles behave the same.
 const mix=[wall(1,50,{thinner:3})],b=approve(plan(mix)),y=M.impact(b.doc,[wall(1,60,{pack:4,thinner:3,thinnerPer:16})]);
 assert.deepEqual(y.lines.map(l=>[l.kind,l.oldNeed,l.newNeed]),[['paint',20,24],['thinner',3.75,4.5]]);
 const tile=pack=>[entry(1,{kind:'tile',name:'بلاط',rows:[{l:12,w:1}],pack})],c=approve(plan(tile(1.44)));
 assert.deepEqual(M.impact(c.doc,tile(1.62)).lines.map(l=>[l.oldNeed,l.newNeed,l.changes[0].newPack]),[[12,12,1.62]]);
});
test('C26 an unfinished review is refused, and what the balance cannot settle is named',()=>{
 const two=[wall(1,50),wall(2,75)],open=plan(two);
 assert.equal(M.remaining(open,[]).ok,false);assert.match(M.remaining(open,[]).error,/تجميع|فصل/);assert.equal(M.purchase(open,[]).ok,false);
 // Room 1 left out as bought before: the 32 L on the shelf may be its paint.
 const got=[move('r',1,'receive',32)],p=plan(two,'أ',{review:{[open.groups[0].key]:{omit:[0]}}}),x=M.purchase(p,got).lines[0];
 assert.deepEqual([x.qty,x.aside],[0,20]);
 // «صبغ ابيض» on the shelf, «صبغ أبيض» in the takeoff.
 const old=[{...move('r',1,'receive',32),key:M.key('paint','صبغ ابيض')}],y=M.purchase(plan([wall(1,50,{name:'صبغ أبيض'})]),old).lines[0];
 assert.deepEqual([y.qty,y.alike],[32,[{name:'صبغ ابيض',qty:32}]]);
 assert.deepEqual(M.purchase(plan([wall(1,50,{name:'رمادي'})]),old).lines[0].alike,[]);
});
test('C27 refusals show figures that differ, name the missing choice, and point at the comma',()=>{
 const k=M.key('concrete','خرسانة'),at=(id,type,qty,extra)=>({...move(id,2,type,qty,extra),key:k}),had=M.record([],{...at('r','receive',2.125),at:1}).events;
 assert.match(M.record(had,at('i','issue',2.13)).error,/الموجود 2\.125 م³ وطلبت صرف 2\.13 م³/);
 const out=M.record(had,at('i','issue',1,{ref:'a1'})).events;
 assert.equal(M.record(out,at('b','return',.5)).error,'حدّد البند اللي رجعت منه المادة.');
 const late=M.record(M.record([],{...at('o','order',6),at:1}).events,at('r','receive',6.004,{order:'o'}));
 assert.match(late.warnings.map(w=>w.text).join(),/وصل 0\.004 م³ زيادة/);
 for(const [q,text] of [[{kind:'count',name:'a',rows:[{n:'1,500'}]},/راجع الفاصلة في العدد.*1500/],[{kind:'area',name:'a',rows:[{l:'1,250.50',w:1}]},/راجع الفاصلة في الطول.*1250\.50/]])assert.match(calc(q).error,text);
 assert.equal(calc({kind:'count',rows:[{n:'1.5'}]}).error,'أدخل عددًا صحيحًا أكبر من صفر في العدد في السطر 1.');
 const {crew}=globalThis.Q;
 assert.equal(crew({hours:'1,200',workers:'2',fixed:'0',day:'8'}).warnings[0].other,1200);assert.equal('warnings' in crew({hours:'12',workers:'2',fixed:'0',day:'8'}),false);
 // The working is checked by hand, so typed figures stay as typed.
 const say=q=>explain(q).lines.map(l=>l.text).join('\n');
 assert.match(say({kind:'concrete',rows:[{name:'نظافة',l:10,w:10,h:.075}]}),/10 × 10 × 0\.075 = 7\.5 م³/);
 assert.match(say({kind:'tile',rows:[{l:30,w:2}],pack:1.4375}),/42 كرتون × 1\.4375 =/);
});
test('C28 leaving out one of two identical measurements leaves out that one only',()=>{
 const q=()=>({kind:'length',name:'أنبوب',rows:[{l:5}]}),pair=(...items)=>[{...entry('i',null),items}],tag=i=>M.rowTag('length','i',i);
 for(const omit of [0,1]){
  const list=pair(q(),q()),g=plan(list).groups[0],a=approve(plan(list,'أ',{review:{[g.key]:{mode:'separate',omit:[omit]}}})),doc=JSON.parse(JSON.stringify(a.doc));
  assert.deepEqual(M.leftOut(doc,list),{[tag(omit)]:'out'});assert.equal(M.impact(doc,list).affected,false);
  // The sheet reopens with that one unticked: the need stays 5 m and nothing is asked twice.
  const again=plan(list,'أ',{review:{[g.key]:{mode:'',omit:[omit]}}});
  assert.deepEqual([again.lines.length,again.lines[0].r.need,M.purchase(again,a.state.events).asked],[1,5,0]);
  // One of the twins is gone and nothing tells which: asked, not dropped.
  assert.deepEqual(M.leftOut(doc,pair(q())),{[tag(0)]:'ask'});
  // The left-out one was edited or moved elsewhere: the other keeps its place.
  const edited=[q(),q()];edited[omit].rows=[{l:7}];assert.deepEqual(M.leftOut(doc,pair(...edited)),{[tag(omit)]:'out'});
  // The ordered one grows: the document asks for its new size only, not for the twin as well.
  const grown=[q(),q()];grown[1-omit].rows=[{l:9}];assert.equal(M.impact(doc,pair(...grown)).lines[0].newNeed,9);
  // A new different item before them: still exactly one of the two, and never the new one.
  const moved=M.leftOut(doc,pair({...q(),name:'كيبل'},q(),q()));assert.deepEqual(Object.values(moved),['out']);assert.equal(tag(0) in moved,false);
 }
});
test('C19 a doubtful measurement never gives a figure to the order review or the store request',()=>{
 const pipe=l=>entry('i',{kind:'length',name:'أنبوب',rows:[{l}]}),cable=entry('c',{kind:'length',name:'كيبل',rows:[{l:9}]}),a=approve(plan([pipe('5')])),bad=pipe('1,250');
 const x=M.impact(a.doc,[bad]);
 assert.deepEqual([x.affected,x.lines[0].newNeed,x.lines[0].newOrdered,x.lines[0].changes[0].type],[true,null,null,'invalid']);assert.match(x.lines[0].changes[0].error,/1250/);
 // The same as an extra line, and as a material that was never in the order.
 const more={...pipe('5'),items:[pipe('5').items[0],bad.items[0],{...bad.items[0],name:'خرطوم'}]},y=M.impact(a.doc,[more,cable]);
 assert.deepEqual([y.affected,y.uncovered.map(u=>u.name)],[false,['كيبل']]);assert.equal(plan([more,cable]).issues.length,2);
 const r=M.request({...bad,items:[bad.items[0],cable.items[0]]},a.state.events);
 assert.deepEqual(r.lines.map(l=>l.name),['كيبل']);assert.equal(r.held.length,1);assert.match(r.text,/خارج الطلب لين تتراجع:\nأنبوب .*1250/);assert.equal(/أنبوب — /.test(r.text),false);
 assert.equal(M.request(bad,[]).text,'');assert.equal(M.request(bad,[]).held.length,1);
});
test('C29 the supplier text says exactly what was approved: small quantities and odd pack sizes',()=>{
 const go=(q,qty)=>{const p=plan([entry('i',{kind:'length',name:'أنبوب',...q})]),a=approve(p,qty===undefined?{}:{[p.lines[0].material]:qty}),s=JSON.parse(JSON.stringify(a.state));assert.equal(M.valid(s),true);return [M.orderedText(s.docs[0],s.events),s.events[0].qty]};
 const odd=go({rows:[{l:'12.5'}],pack:'0.125'});assert.equal(odd[1],12.5);assert.match(odd[0],/100 عبوة × 0\.125 م$/m);
 for(const n of ['0.004','1.004','2.125','1250.375'])assert.match(go({rows:[{l:n}]})[0],new RegExp('أنبوب — '+n.replace('.','\\.')+' م$','m'));
 assert.match(go({rows:[{l:9}]},'0.0000004')[0],/أنبوب — 0\.0000004 م$/m);
});
test('C31 a restored copy can be ordered once its original is gone, never next to it or twice',()=>{
 const o=wall(1,50),c={...wall('c',50),importedFrom:1},need=l=>plan(l,'أ').lines.map(x=>x.r.need);
 assert.deepEqual(need([o,c]),[20]);assert.deepEqual(need([c]),[20]);assert.deepEqual(need([{...o,trashed:5},c]),[20]);
 assert.deepEqual(need([{...o,state:'accepted'},c]),[]);assert.deepEqual(need([c,{...c,id:'c2'}]),[]);assert.deepEqual(need([{...wall('d',50),recoveredDraft:true}]),[]);
 assert.match(M.collect([{...wall('d',50),recoveredDraft:true}],'أ').issues[0].reason,/افتح البند وراجعه واحفظه/);
 const a=approve(plan([o]));assert.equal(M.impact(a.doc,[o,c]).affected,false);assert.deepEqual(M.impact(a.doc,[c]).lines[0].changes.map(x=>x.type),['deleted','added']);
});
test('C31 the original or a second copy coming back after approval is never added to the approved copy',()=>{
 const pipe=(id,l,x)=>({...entry(id,{kind:'length',name:'أنبوب',rows:[{l}]}),...x}),o=pipe('o',5,{trashed:9}),c=pipe('c',7,{importedFrom:'o'});
 const a=approve(plan([o,c])),doc=JSON.parse(JSON.stringify(a.doc)),events=JSON.parse(JSON.stringify(a.state.events));
 assert.equal(M.impact(doc,[o,c]).affected,false);
 const back=[{...o,trashed:0},c],x=M.impact(doc,back).lines[0],b=M.purchase(plan(back),events).lines[0];
 assert.deepEqual([x.newNeed,x.newOrdered,x.changes.map(y=>y.type)],[5,5,['held','added']]);assert.deepEqual([b.need,b.onOrder,b.qty],[5,7,0]);
 const two=[o,c,{...c,id:'c2'}],y=M.impact(doc,two).lines[0];
 assert.deepEqual([y.newNeed,y.newOrdered,y.changes.map(z=>z.type)],[null,null,['invalid']]);assert.equal(plan(two).lines.length,0);assert.equal(plan(two).issues.length,2);
 assert.deepEqual([doc.lines[0].ordered,events.map(e=>[e.type,e.qty])],[7,[['order',7]]]);assert.deepEqual(M.leftOut(doc,back),{});
});
test('C32 the quantity stays after a Latin product name in the copied texts',()=>{
 const pipe=[entry(1,{kind:'length',name:'PVC 110',rows:[{l:25}],pack:6})],p=plan(pipe),a=approve(p);
 for(const text of [draft(p),M.orderedText(a.doc,a.state.events)])assert.ok(text.includes('PVC 110\u200f — 5 عبوة'),text);
 assert.ok(M.request(pipe[0],a.state.events).text.includes('PVC 110\u200f — 25 م'));
 // Arabic names are left alone, and the name in the log and the file is never touched.
 assert.ok(!draft(plan([wall(1,50,{name:'صبغ'})])).includes('\u200f'));assert.equal(M.parseKey(a.state.events[0].key).name,'PVC 110');assert.ok(!csv(p).slice(1).includes('\u200f'));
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
