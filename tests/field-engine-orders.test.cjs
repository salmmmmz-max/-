'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../public/calc.js');require('../public/materials.js');
const M=globalThis.Materials,T=1797890400000;
const json=x=>JSON.parse(JSON.stringify(x));
const wall=(id,l,extra={},more={})=>({id,title:'صبغ '+id,place:'المجلس',site:'أ',state:'open',items:[{kind:'paint',name:'أبيض',rows:[{l,w:1}],coats:2,coverage:5,pack:16,...extra}],...more});
let n=0;const eventId=()=>'e'+(++n);
const plan=(list,site='أ')=>{const p=M.plan(list,site),review={};for(const g of [...p.groups,...p.mixing])review[g.key]={mode:'merge',stock:'0'};return M.plan(list,site,{review,confirmedStock:true})};
const approve=(state,list,o={})=>M.commitOrder(state,plan(list,o.site),{id:'D'+(++n),at:T+n,eventId,...o});
const K=M.key('paint','أبيض');
const add=(state,type,qty,extra={})=>{const r=M.record(state.events,{id:eventId(),at:T+1000+n,site:'أ',key:K,type,qty,...extra});assert.equal(r.ok,true,r.error);return {...state,events:r.events}};

test('approval logs typed stock once, orders the shortfall, then asks for nothing more',()=>{
 const list=[wall(1,50,{stock:4})],r=approve(null,list);
 assert.equal(r.ok,true,r.error);
 const b=M.ledger(r.state.events,'أ').materials[K];
 assert.deepEqual([b.onHand,b.outstanding],[4,16]);
 const [again]=M.proposal(plan(list),r.state.events).lines;
 assert.deepEqual([again.toBuy,again.qty,again.known],[0,0,true]);
});

test('longer wall after approval: document flagged, only the extra is ordered, old version kept',()=>{
 const one=approve(null,[wall(1,50)]),bigger=[wall(1,100)];     // 20 L → 40 L, two drums ordered
 const [hit]=M.affectedDocs(one.state.docs,bigger);
 assert.deepEqual([hit.lines[0].oldNeed,hit.lines[0].newNeed],[20,40]);
 assert.equal(approve(one.state,bigger).ok,false,'a reason is required');
 const two=approve(one.state,bigger,{note:'زادت الجدران'});
 assert.equal(two.ok,true,two.error);
 assert.equal(two.state.docs.length,1);
 assert.deepEqual([two.doc.version,two.doc.history[0].lines[0].need,two.doc.lines[0].need],[2,20,40]);
 assert.equal(M.ledger(two.state.events,'أ').materials[K].outstanding,48);   // 32 on the way + 1 drum
 assert.equal(M.affectedDocs(two.state.docs,bigger).length,0);
 assert.equal(one.state.docs[0].version,1);
 // Each version's message asks for that version's order only.
 assert.match(M.orderedText(one.doc,one.state.events),/أبيض — 2 درام × 16 لتر/);
 assert.match(M.orderedText(two.doc,two.state.events),/أبيض — 1 درام × 16 لتر/);
 assert.doesNotMatch(M.orderedText(two.doc,two.state.events),/D\d|المجلس|ر\.ق/);
 assert.equal(M.supplierText('أ',[{key:K,name:'أبيض',qty:0}],[]),'');
 assert.match(M.supplierText('أ',[{key:K,name:'أبيض',qty:20}],[{key:K,pack:16,packLabel:'درام'}]),/20 لتر/);
});

test('a bad quantity refuses the whole approval; the person may lower or skip an order',()=>{
 const list=[wall(1,50)];
 for(const q of ['','x','-1'])assert.equal(approve(null,list,{quantities:{[K]:q}}).ok,false,q);
 const none=approve(null,list,{quantities:{[K]:'٠'}});
 assert.equal(none.ok,true);assert.equal(none.state.events.length,0);
 // Same paint in two pack sizes, partly on hand: no guess.
 const mix=[wall(1,50),wall(2,50,{pack:4})],s=add({events:[],docs:[]},'receive',5);
 assert.equal(M.proposal(plan(mix),s.events).lines[0].qty,null);
 assert.equal(approve(s,mix).ok,false);
 assert.equal(approve(s,mix,{quantities:{[K]:'35'}}).ok,true);
});

test('partial delivery, issue, return and closing the undelivered rest',()=>{
 let {state}=approve(null,[wall(1,50)]);
 const order=()=>M.ledger(state.events,'أ').materials[K];
 state=add(state,'receive',16);
 assert.deepEqual([order().onHand,order().outstanding],[16,16]);
 state=add(state,'issue',10,{ref:'1'});state=add(state,'return',2,{ref:'1'});
 assert.deepEqual([order().onHand,order().items['1'].used],[8,8]);
 const id=order().orders[0].id,cancel=qty=>M.record(state.events,{id:eventId(),at:T+9e6,site:'أ',key:K,type:'cancel',qty,order:id});
 assert.equal(cancel(17).ok,false);
 assert.equal(M.record(state.events,{id:'z',at:T,site:'أ',key:K,type:'cancel',qty:1}).ok,false);
 state={...state,events:cancel(16).events};
 assert.deepEqual([order().onHand,order().outstanding,order().orders[0].cancelled],[8,0,16]);
 // 20 needed, 8 used, 8 on hand: 4 more, one drum.
 assert.equal(M.proposal(plan([wall(1,50)]),state.events).lines[0].qty,16);
});

test('backup: valid state round-trips, damaged state is refused without throwing',()=>{
 const {state}=approve(null,[wall(1,50,{thinner:3,thinnerPer:16,stock:4})]);
 assert.equal(M.valid(json(state)),true);
 for(const ok of [null,undefined,{events:[],docs:[]}])assert.equal(M.valid(ok),true);
 const broken=f=>{const s=json(state);f(s);return s};
 for(const s of [[],{},{events:[]},{events:{},docs:[]},broken(s=>s.events[0].qty='x'),broken(s=>s.events.push({...s.events[0],qty:99})),broken(s=>s.events[0].key='["paint"]'),
  broken(s=>s.docs[0].lines[0].need=null),broken(s=>s.docs[0].lines=[]),broken(s=>s.docs[0].lines[0].rows[0].q=null),broken(s=>s.docs.push(s.docs[0])),broken(s=>s.docs[0].history=[{}]),broken(s=>s.docs[0]=null)])
  assert.equal(M.valid(s),false,JSON.stringify(s).slice(0,120));
});

test('restore: twice adds nothing, newer version wins, unrelated edits keep both',()=>{
 const one=approve(null,[wall(1,50)]),two=approve(one.state,[wall(1,100)],{note:'أ'}),other=approve(one.state,[wall(1,75)],{note:'ب'});
 const fresh=M.mergeState(null,json(two.state));
 assert.deepEqual(fresh.state.docs,json(two.state.docs));
 assert.equal(M.mergeState(fresh.state,json(two.state)).added,0);
 const up=M.mergeState(one.state,json(two.state));
 assert.equal(up.state.docs[0].version,2);assert.equal(up.conflicts.length,0);
 const down=M.mergeState(two.state,json(one.state));
 assert.equal(down.state.docs[0].version,2);assert.equal(down.added,0);
 const both=M.mergeState(two.state,json(other.state));
 assert.equal(both.state.docs.length,2);assert.equal(both.conflicts.length,1);
 assert.equal(M.current(both.state.docs,'أ').version,2);
 assert.equal(M.current(both.state.docs,'أ').lines[0].need,40);
 assert.equal(M.mergeState(both.state,json(other.state)).added,0);
 assert.equal(M.valid(both.state),true);
});

test('two sites never share stock, orders or the live document',()=>{
 const a=[wall(1,50)],b=[wall(2,50,{},{site:'ب'})];
 const s=approve(approve(null,a).state,b,{site:'ب'}).state;
 assert.equal(s.docs.length,2);
 assert.equal(M.ledger(s.events,'أ').materials[K].outstanding,32);
 assert.equal(M.current(s.docs,'ب').lines[0].rows[0].id,2);
 assert.equal(M.affectedDocs(s.docs,[wall(1,50),wall(2,90,{},{site:'ب'})]).length,1);
});

test('store request: item, place and quantities, minus what was issued, no prices',()=>{
 const b=wall(1,50,{thinner:3,thinnerPer:16,price:175});
 let r=M.request(b);
 assert.deepEqual(r.lines.map(x=>[x.name,x.need,x.short]),[['أبيض',20,null],['ثينر',3.75,null]]);
 assert.match(r.text,/المجلس · صبغ 1/);assert.match(r.text,/أبيض — 20 لتر/);assert.doesNotMatch(r.text,/175|ر\.ق/);
 let s=add({events:[],docs:[]},'receive',16);s=add(s,'issue',6,{ref:'1'});
 r=M.request(b,s.events);
 assert.deepEqual([r.lines[0].need,r.lines[0].onHand,r.lines[0].short],[14,10,4]);
 assert.equal(M.request({...b,items:[]}).text,'');
});

test('a quarantined review copy never produces an issue request or inherits stock references',()=>{
 const original=wall('two',9,{name:'رمادي',rows:[{l:9,w:5}]});
 const key=M.key('paint','رمادي');
 const stock=add(add({events:[]},'receive',9,{key}),'issue',4,{key,ref:'two'});
 const before=json(stock.events);
 const review={...original,id:'review',importedFrom:'two',quarantineCopy:true};
 const r=M.request(review,stock.events);
 assert.deepEqual(r.lines,[]);
 assert.equal(r.text,'');
 assert.equal(M.request(original,stock.events).lines[0].need,14);
 assert.deepEqual(stock.events,before);
});
