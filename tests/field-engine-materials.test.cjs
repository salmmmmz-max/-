'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../public/calc.js');
require('../public/materials.js');
const M=globalThis.Materials,Q=globalThis.Q;
const frozen=v=>{if(v&&typeof v==='object'){Object.values(v).forEach(frozen);Object.freeze(v)}return v};
const paint=(l,extra={})=>({kind:'paint',name:'صبغ أبيض',rows:[{l,w:1}],pack:16,coats:2,coverage:5,thinner:3,thinnerPer:16,...extra});
const tile=(l,extra={})=>({kind:'tile',name:'T-01',rows:[{l,w:1}],pack:.3,...extra});
const entry=(id,items,extra={})=>frozen({id,title:'بند '+id,place:'غرفة',site:'أ',state:'open',items:[].concat(items),...extra});
// Answer every open question the same way, as the engineer would on the sheet.
const review=(list,mode='merge',stock={},extra={})=>{
 const p=M.plan(list,'أ');
 return M.plan(list,'أ',{review:Object.fromEntries([...p.groups,...p.mixing].map(g=>[g.key,{mode,stock:stock[g.kind],...extra}])),confirmedStock:true});
};
const line=(p,kind)=>p.lines.find(x=>x.kind===kind);

test('two rooms with other coats, coverage and waste: need adds up, stock once, drums once',()=>{
 const list=[entry('1',paint(50,{stock:4})),entry('2',paint(30,{coats:3,coverage:6,waste:10,stock:4}))];
 const open=M.plan(list);
 assert.equal(open.groups.length,1);
 assert.equal(open.groups[0].varied,true);
 assert.deepEqual([open.ready,open.lines.length],[false,0]);
 assert.equal(review(list).ready,false,'a shared shelf needs one stated balance');
 const p=review(list,'merge',{paint:'٤'}),{r}=line(p,'paint');
 // 50*2/5 = 20 and 30*3/6*1.1 = 16.5
 assert.deepEqual([r.need,r.stock,r.buy,r.packs,r.ordered,r.surplus],[36.5,4,32.5,3,48,15.5]);
 assert.deepEqual(r.parts,[20,16.5]);
 const apart=review(list,'separate');
 assert.deepEqual(apart.lines.filter(x=>x.kind==='paint').map(x=>x.r.packs),[1,1]);
});

test('pack borders are exact after adding: 0.1 + 0.2 fills one 0.3 box, thirds do not drift',()=>{
 assert.equal(line(review([entry('1',tile(.1)),entry('2',tile(.2))]),'tile').r.packs,1);
 assert.equal(line(review([entry('1',tile(.1)),entry('2',tile('.20001'))]),'tile').r.packs,2);
 const third=n=>paint(n,{coats:1,coverage:3,pack:1,thinner:0});
 const p=review(['1','2','3'].map(id=>entry(id,third(1))));
 assert.deepEqual([line(p,'paint').r.need,line(p,'paint').r.packs,line(p,'paint').saved],[1,1,2]);
 assert.equal(Q.total([tile(.1),tile(.2)],{stock:'٠٫٣'}).packs,0);
 for(const bad of [[],null,[tile(1),paint(1)],[tile(1),tile(1,{pack:.4})]])assert.equal(Q.total(bad).ok,false);
 assert.equal(Q.total([tile(1),tile(0)]).ok,false);
});

test('items own stock and price never leak into a merged total',()=>{
 const r=Q.total([tile(.6,{stock:.3,price:9}),tile(.6,{stock:.3,price:9})]);
 assert.deepEqual([r.need,r.stock,r.packs,r.cost],[1.2,0,4,null]);
 const p=review([entry('1',tile(.3,{price:9})),entry('2',tile(.3,{price:10}))]);
 assert.equal(line(p,'tile').price,null);
 assert.equal(p.missingPrice,1);
});

test('mandatory room: paint, thinner consumption and thinner purchase are three separate numbers',()=>{
 for(const [stock,packs,surplus] of [[0,2,12],[4,1,0]]){
  const p=M.plan([entry('1',paint(50,{stock,price:90,thinnerPrice:40}))]);
  assert.equal(p.ready,true);
  const a=line(p,'paint').r,t=line(p,'thinner').r;
  assert.deepEqual([a.need,a.packs,a.surplus],[20,packs,surplus]);
  assert.deepEqual([t.need,t.packs,t.pack,t.ordered,t.surplus,t.cost],[3.75,1,20,20,16.25,40]);
  assert.equal(p.total,packs*90+40);
 }
});

test('thinner is shared once across paints with different drums, after its own review',()=>{
 const list=[entry('1',paint(50,{thinnerStock:2})),
  // No basis: D11 meaning, 3 L per 18 L drum.
  entry('2',paint(90,{name:'صبغ رمادي',pack:18,thinnerPer:undefined,thinnerStock:2}))];
 const p=M.plan(list);
 assert.deepEqual([p.groups.length,p.mixing.length,p.ready],[2,1,false]);
 const r=line(review(list,'merge',{thinner:2}),'thinner').r;
 assert.deepEqual([r.need,r.stock,r.buy,r.packs],[9.75,2,7.75,1]);
 const cans=M.plan([entry('1',paint(5)),entry('2',paint(5,{name:'ب',thinnerPack:4}))]);
 assert.equal(cans.mixing.length,2,'other can size stays apart');
 assert.equal(M.plan([entry('1',paint(5,{thinner:0}))]).mixing.length,0);
});

test('names, packs, mixing ratios, kinds and sites never merge by themselves',()=>{
 for(const extra of [{name:'صبغ ابيض'},{pack:4},{thinner:2},{thinnerPer:20}]){
  const p=M.plan([entry('1',paint(5)),entry('2',paint(5,extra))]);
  assert.equal(p.groups.length,2,JSON.stringify(extra));
 }
 assert.equal(M.plan([entry('1',paint(5)),entry('2',paint(5,{thinner:6,thinnerPer:32}))]).groups.length,1,'same ratio');
 assert.equal(M.plan([entry('1',tile(1)),entry('2',tile(1),{site:'ب'})],'أ').groups[0].rows.length,1);
 assert.equal(M.plan([entry('1',tile(1)),entry('2',tile(1),{site:'ب'})]).site,'');
});

test('near names become a question and nothing else',()=>{
 for(const [a,b] of [['صبغ أبيض','صبغ ابيض'],['خرسانة ٣٥','خرسانه 35'],['T-01','t 01'],['صَبغ','صبغ'],['مادة  عزل','مادة عزل']]){
  const p=M.plan([entry('1',tile(1,{name:a})),entry('2',tile(1,{name:b}))]);
  assert.equal(p.groups.length,2);
  assert.deepEqual(p.questions.map(q=>[q.type,...q.names]),[['name',a,b]]);
  assert.equal(p.ready,true);
 }
 const p=M.plan([entry('1',paint(5)),entry('2',paint(5,{pack:4}))]);
 assert.deepEqual([p.questions[0].type,p.questions[0].packs],['spec',[16,4]]);
 for(const [a,b] of [['صبغ أبيض','صبغ أسود'],['T-01','T-10'],['--','..']])
  assert.equal(M.plan([entry('1',tile(1,{name:a})),entry('2',tile(1,{name:b}))]).questions.length,0);
});

const paintKey=M.key('paint','صبغ أبيض'),lockKey=M.key('count','قفل');
let n=0;
const ev=(type,qty,extra={})=>({id:'e'+ ++n,at:1000+n,site:'أ',key:paintKey,type,qty,...extra});
const run=(...list)=>list.reduce((events,e)=>{const r=M.record(events,frozen({...e}));assert.equal(r.ok,true,r.error);return frozen(r.events)},frozen([]));
const at=(events,key=paintKey,site='أ')=>M.ledger(events,site).materials[key];

test('partial delivery, issue, return and supplier return add up exactly',()=>{
 const o=ev('order',48);
 const list=run(o,ev('receive',16.1,{order:o.id}),ev('receive','١٦٫٢',{order:o.id}),ev('issue',20,{ref:'1'}),ev('return',4.3,{ref:'1'}),ev('return-supplier',.6));
 const b=at(list);
 assert.deepEqual([b.ordered,b.received,b.outstanding,b.issued,b.returned,b.returnedSupplier,b.onHand],[48,32.3,15.7,20,4.3,.6,16]);
 assert.deepEqual(b.items['1'],{issued:20,returned:4.3,used:15.7});
 assert.deepEqual(b.warnings,[]);
 assert.equal(JSON.stringify(JSON.parse(JSON.stringify(list))),JSON.stringify(list));
});

test('issuing or returning more than is there is refused in Arabic and changes nothing',()=>{
 const list=run(ev('receive',.3));
 const out=M.record(list,ev('issue',.30001,{ref:'1'}));
 assert.equal(out.ok,false);
 assert.match(out.error,/الموجود 0.3 لتر/);
 assert.equal(list.length,1);
 const after=run(ev('receive',.1),ev('receive',.2),ev('issue',.3,{ref:'1'})); // 0.1 + 0.2 covers 0.3
 assert.equal(at(after).onHand,0);
 assert.equal(M.record(after,ev('return',.4,{ref:'1'})).ok,false);
 assert.equal(M.record(after,ev('return',.1,{ref:'2'})).ok,false,'another item used nothing');
 assert.equal(M.record(after,ev('return-supplier',.1)).ok,false);
 assert.equal(M.record(after,ev('adjust',-.1,{note:'جرد'})).ok,false);
 assert.equal(M.record(after,ev('return',.3,{ref:'1'})).ok,true);
});

test('over-delivery is accepted and flagged per order, never hidden by another short order',()=>{
 const a=ev('order',16),b=ev('order',16),list=run(a,b);
 const r=M.record(list,ev('receive',20,{order:a.id}));
 assert.equal(r.ok,true);
 assert.deepEqual(r.warnings.map(w=>[w.code,w.qty]),[['over-delivery',4]]);
 assert.deepEqual([r.balance.outstanding,r.balance.overDelivered,r.balance.onHand],[16,4,20]);
 // Without an order number the oldest order closes first.
 const c=at(run(a,b,ev('receive',20)));
 assert.deepEqual(c.orders.map(o=>o.outstanding),[0,12]);
 const direct=at(run(ev('receive',5)));
 assert.deepEqual([direct.overDelivered,direct.unordered,direct.warnings],[0,5,[]]);
 assert.equal(M.record(list,ev('receive',1,{order:'nope'})).ok,false);
 assert.equal(M.record(run({...a,site:'ب'}),ev('receive',1,{order:a.id})).ok,false,'order of another site');
});

test('the same event restored again counts once, a changed copy is reported',()=>{
 const list=run(ev('order',16),ev('receive',16)),again=M.record(list,{...list[1]});
 assert.deepEqual([again.ok,again.duplicate,again.events.length],[true,true,2]);
 assert.equal(M.record(list,{...list[1],qty:17}).ok,false);
 const m=M.mergeEvents(list,[...list,{...list[1],qty:99},ev('receive',1),{id:'x'}]);
 assert.deepEqual([m.events.length,m.added,m.conflicts,m.invalid],[3,1,[list[1].id],['x']]);
 assert.deepEqual(M.mergeEvents(m.events,list).events,m.events);
 assert.equal(at([...list,...list]).onHand,16);
});

test('late and unordered timestamps give the same totals, and a gap in time is flagged',()=>{
 const inn=ev('receive',10,{at:50}),out=ev('issue',6,{at:20,ref:'1'});
 const a=at(run(inn,out)),b=at([out,inn]);
 assert.deepEqual(a,b);
 assert.equal(a.onHand,4);
 assert.deepEqual(a.warnings.map(w=>w.code),['late-entry']);
 for(const id of ['a','z'])assert.deepEqual(at([{...out,at:50,id},inn]).warnings,[],'same moment: delivery first');
 // Two phones merged: more issued than received is shown, not hidden or thrown.
 assert.deepEqual(at([inn,out,ev('issue',6,{ref:'2'})]).warnings.map(w=>[w.code,w.qty]),[['negative',2]]);
});

test('sites and materials are isolated and bad events never count',()=>{
 const list=run(ev('receive',5),ev('receive',7,{site:'ب'}),ev('receive',9,{key:M.key('paint','ثاني')}));
 assert.equal(at(list).onHand,5);
 assert.equal(at(list,paintKey,'ب').onHand,7);
 assert.equal(M.record(list,ev('issue',6,{ref:'1'})).ok,false);
 for(const bad of [null,{},ev('receive',0),ev('receive',-1),ev('receive','x'),ev('sell',1),ev('receive',1,{at:NaN}),ev('receive',1,{site:' '}),
  ev('receive',1,{key:'paint'}),ev('receive',1,{key:'["gold","x"]'}),ev('receive',1,{id:''}),ev('adjust',1),ev('issue',1,{order:'e1'}),ev('receive',1.5,{key:lockKey})]){
  const r=M.record(list,bad);assert.equal(r.ok,false,JSON.stringify(bad));assert.match(r.error,/[ء-ي]/);
  assert.equal(M.ledger([bad],'أ').invalid.length,1);
 }
 assert.equal(at(run(ev('adjust',12,{note:'رصيد افتتاحي'}),ev('adjust',-2,{note:'تالف'}))).onHand,10);
});

test('what is left to buy counts use, shelf and deliveries on the way once',()=>{
 const list=[entry('1',paint(50)),entry('2',paint(50,{coats:3}))];           // 20 + 30 L
 const p=review(list),left=events=>M.remaining(p,events).lines.find(x=>x.kind==='paint');
 assert.deepEqual([left([]).need,left([]).toBuy,left([]).packs],[50,50,4]);
 const o=ev('order',16);
 let l=left(run(o,ev('receive',10,{order:o.id}),ev('issue',5,{ref:'1'})));     // 5 used, 5 on hand, 6 coming
 assert.deepEqual([l.used,l.onHand,l.onOrder,l.toBuy,l.packs],[5,5,6,34,3]);
 // Room 1 took 25 L for a 20 L need. The extra 5 L is gone and does not paint room 2.
 l=left(run(ev('receive',25),ev('issue',25,{ref:'1'})));
 assert.deepEqual([l.toBuy,l.over],[30,[{id:'1',need:20,used:25}]]);
 assert.equal(left(run(ev('receive',60))).toBuy,0);
 const sizes=review([entry('1',paint(50)),entry('2',paint(50,{pack:4}))]);
 const mixed=M.remaining(sizes,run(ev('receive',10))).lines.find(x=>x.kind==='paint');
 assert.deepEqual([mixed.need,mixed.toBuy,mixed.packs],[40,30,null]);
});

const list=()=>[entry('1',paint(50)),entry('2',[tile(.3),paint(30)])];
const edit=(l,id,items,extra)=>l.map(b=>b.id===id?entry(id,items,extra):b);
const approved=l=>{const r=M.approve(review(l),{id:'D1',at:10});assert.equal(r.ok,true,r.error);return r.doc};

test('approval is an immutable copy and needs a finished review',()=>{
 const l=list(),doc=approved(l);
 assert.equal(M.approve(M.plan(l),{id:'D1',at:1}).ok,false);
 for(const bad of [{at:1},{id:'D'},{id:' ',at:1}])assert.equal(M.approve(review(l),bad).ok,false);
 assert.ok(Object.isFrozen(doc)&&Object.isFrozen(doc.lines[0].rows[0].q.rows[0]));
 assert.notEqual(doc.lines[0].rows[0].q,l[0].items[0]);
 const a=doc.lines.find(x=>x.kind==='paint');
 assert.deepEqual([doc.version,a.need,a.packs,a.rows.map(r=>[r.id,r.index,r.need])],[1,32,2,[['1',0,20],['2',1,12]]]);
 assert.deepEqual(M.impact(JSON.parse(JSON.stringify(doc)),l).affected,false);
});

test('changed, deleted and added measurements name the line with old and new need and packs',()=>{
 const l=list(),doc=approved(l),of=(x,kind='paint')=>M.impact(doc,x).lines.find(y=>y.kind===kind);
 let x=of(edit(l,'1',paint(100)));
 assert.deepEqual([x.oldNeed,x.newNeed,x.oldPacks,x.newPacks,x.orderChanged],[32,52,2,4,true]);
 assert.deepEqual(x.changes.map(c=>[c.type,c.id,c.oldNeed,c.newNeed]),[['changed','1',20,40]]);
 assert.equal(of(edit(l,'1',paint(100)),'thinner').newNeed,9.75);
 // The approved balance and price still apply: 36 - 4 = 32 L, two drums, not three.
 const own=[entry('1',paint(50,{stock:4,price:90}))],y=M.impact(M.approve(M.plan(own),{id:'K',at:1}).doc,edit(own,'1',paint(90))).lines[0];
 assert.deepEqual([y.oldPacks,y.newPacks,y.oldCost,y.newCost],[1,2,90,180]);
 // Smaller change: need moves, the order of two drums does not.
 x=of(edit(l,'1',paint(49)));
 assert.deepEqual([x.newNeed,x.newPacks,x.orderChanged],[31.6,2,false]);
 assert.deepEqual(of(l.slice(1)).changes.map(c=>c.type),['deleted']);
 assert.deepEqual(of(edit(l,'1',paint(50),{trashed:1})).newNeed,12);
 x=of([...l,entry('3',paint(10,{coats:1}))]);
 assert.deepEqual([x.newNeed,x.changes.map(c=>[c.type,c.id,c.newNeed])],[34,[['added','3',2]]]);
 x=of(edit(l,'1',paint(0)));
 assert.deepEqual([x.newNeed,x.changes[0].type,x.orderChanged],[null,'invalid',true]);
 assert.equal(of(edit(l,'1',paint(50,{name:'صبغ أزرق'}))).changes[0].type,'deleted');
 assert.equal(M.impact(doc,[]).lines.every(y=>y.newNeed===0),true);
});

test('deleting the first measurement does not blame the ones after it, twins are counted',()=>{
 const l=list(),doc=approved(l);
 const r=M.impact(doc,edit(l,'2',[paint(30)]));              // the tile was index 0
 assert.deepEqual(r.lines.map(x=>[x.kind,x.changes[0].type]),[['tile','deleted']]);
 const twin=M.impact(doc,edit(l,'2',[tile(.3),paint(30),paint(30)]));
 assert.deepEqual(twin.lines.find(x=>x.kind==='paint').changes.map(c=>c.type),['added']);
 // Two separate lines of one product in one item: only the edited one changes.
 const two=[entry('1',[tile(.3),tile(.6)])],d=M.approve(review(two,'separate'),{id:'S',at:1}).doc;
 const e=M.impact(d,edit(two,'1',[tile(.9),tile(.6)]));
 assert.deepEqual(e.lines.map(x=>[x.oldNeed,x.newNeed]),[[.3,.9]]);
 for(const mode of ['separate','merge']){
  const gone=M.impact(M.approve(review(two,mode),{id:'S',at:1}).doc,edit(two,'1',[tile(.6)]));
  assert.deepEqual(gone.lines.flatMap(x=>x.changes.map(c=>[c.type,c.oldNeed])),[['deleted',.3]],mode);
 }
});

test('labels, digits, progress and rows left out at approval raise no alarm',()=>{
 const l=list(),doc=approved(l);
 for(const same of [edit(l,'1',paint('٥٠',{rows:[{name:'جدار',l:'٥٠',w:'1',n:'1',subtract:''}],waste:'0',tools:['بروش']})),
  edit(l,'1',paint(50),{state:'accepted'}),[...l,entry('9',paint(9),{site:'ب'})],[...l,entry('8',paint(9),{state:'submitted'})]])
  assert.equal(M.impact(doc,same).affected,false);
 const p=M.plan(l),g=p.groups.find(x=>x.kind==='paint');
 const partial=M.plan(l,'أ',{review:{[g.key]:{mode:'merge',omit:[1]},[p.mixing[0].key]:{mode:'skip'}}});
 assert.deepEqual([partial.ready,partial.excludedRows],[true,3]);
 const d=M.approve(partial,{id:'P',at:1}).doc;
 assert.equal(M.impact(d,l).affected,false);
 assert.deepEqual(M.affectedDocs([d,doc],edit(l,'2',[tile(.6),paint(30)])).map(x=>x.id),['P','D1']);
 assert.deepEqual(M.affectedDocs([d,doc],edit(l,'2',[tile(.3),paint(60)])).map(x=>x.id),['D1']);
});

test('a revision keeps every earlier version and leaves the old document alone',()=>{
 const l=list(),v1=approved(l),before=JSON.stringify(v1),l2=edit(l,'1',paint(100));
 const v2=M.revise(v1,review(l2),{at:20,note:'زادت الجدران'}).doc,v3=M.revise(v2,review(l),{at:30,note:'رجعنا'}).doc;
 assert.equal(JSON.stringify(v1),before);
 assert.deepEqual([v3.id,v3.version,v3.history.map(h=>[h.version,h.at,h.lines.find(x=>x.kind==='paint').packs])],['D1',3,[[1,10,2],[2,20,4]]]);
 assert.equal(v3.history.some(h=>'history' in h),false);
 assert.equal(M.impact(v2,l2).affected,false);
 assert.equal(M.impact(v1,l2).affected,true);
 for(const bad of [{at:5,note:'x'},{at:20},{note:'x'}])assert.equal(M.revise(v1,review(l2),bad).ok,false);
 assert.equal(M.revise(v1,M.plan([entry('1',tile(1),{site:'ب'})]),{at:20,note:'x'}).ok,false);
});
