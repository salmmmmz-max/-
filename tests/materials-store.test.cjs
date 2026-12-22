'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const c=vm.createContext({structuredClone,crypto:globalThis.crypto});
for(const f of ['calc.js','materials.js','flow.js','visual-core.js','store.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../public',f),'utf8'),c,{filename:f});
const DB=vm.runInContext('DB',c),{Materials:M,Flow}=c,json=x=>JSON.parse(JSON.stringify(x));
let n=0;const id=()=>'x'+(++n),T=1797890400000;
const item=()=>({...json(Flow.fresh({id:'a1',site:'أ',title:'صبغ',place:'المجلس',kind:'paint'},T)),items:[{kind:'paint',name:'أبيض',rows:[{l:50,w:1}],coats:2,coverage:5,pack:16}]});
const entry=item(),made=M.commitOrder(null,M.plan([entry],'أ'),{id:'D1',at:T,eventId:id});
const book={sites:['أ'],entries:[entry],rev:1,materials:json(made.state)};
const file=b=>({...DB.backupHeader(json(b)),book:json(b),draft:null});
const empty={sites:[],entries:[],rev:0};

test('approved orders and stock survive export, restore and a second restore',()=>{
 assert.equal(DB.validate(file(book)),true);
 const one=DB.merge(empty,DB.plan(file(book),empty,null),false,false,id);
 assert.deepEqual(json(one.next.materials),book.materials);
 const again=DB.merge(one.next,DB.plan(file(book),one.next,null),false,false,id);
 assert.equal(again.changed,false);
});
test('a D11 file has no materials: nothing local is lost, and damaged records are refused',()=>{
 const {materials,...old}=book;
 assert.equal(DB.validate(file(old)),true);
 assert.deepEqual(json(DB.merge(book,DB.plan(file(old),book,null),false,false,id).next.materials),book.materials);
 assert.equal('materials' in DB.merge(empty,DB.plan(file(old),empty,null),false,false,id).next,false);
 const bad=file(book);bad.book.materials.events[0].qty='كثير';
 assert.equal(DB.validate(bad),false);
});
test('persist a newly identified pending reference even when no stock movement was added',()=>{
 const key=M.key('paint','A'),move=(id,at,type,qty,extra)=>({id,at,site:'أ',key,type,qty,...extra});
 const receive=move('R',3,'receive',10,{order:'O'}),count=move('C',4,'settle',10,{ref:'R',use:'count'});
 const issue=move('I',6,'issue',4,{ref:'i'}),skip=move('S',7,'settle',10,{ref:'R',use:'skip'});
 const base={...empty,sites:['أ']},incoming=file({...base,materials:{events:[receive,count,issue],docs:[]}});
 for(const done of [false,true]){
  const local={...base,materials:{events:[receive,count,skip],docs:[],pending:[{event:issue,done,ref:''}]}};
  const p=DB.plan(incoming,local,null);
  assert.equal(p.stock.added,0);
  const r=DB.merge(local,p,false,false,id);
  assert.equal(r.next.materials.pending[0].ref,'R');
  assert.equal(r.changed,true);
  assert.equal(r.next.materials.pending[0].done,done);
  assert.equal(M.ledger(r.next.materials.events,'أ').materials[key]?.onHand??0,0);
  assert.equal(DB.merge(r.next,DB.plan(incoming,r.next,null),false,false,id).changed,false);
 }
});

const shelfKey=M.key('paint','أبيض');
const movement=(id,type,qty,at,extra={})=>({id,type,qty,at,site:'أ',key:shelfKey,...extra});
const delivery=movement('r','receive',10,1);
const branch=(id,actual,at)=>({...book,materials:{docs:[],events:[delivery,movement(id,'adjust',actual-10,at,{note:'جرد'})]}});
const balance=s=>M.ledger(s.events,'أ').materials[shelfKey];
const receiveFile=(local,other)=>DB.merge(local,DB.plan(file(other),local,null),false,false,id);
test('parallel physical counts require a fresh absolute count, in either direction, including zero change',()=>{
 for(const [a,b] of [[12,12],[8,8],[8,12],[14,11]])for(const reverse of [false,true]){
  let local=branch('left',a,2),other=branch('right',b,7);
  if(reverse)[local,other]=[other,local];
  const preview=DB.plan(file(other),local,null);
  assert.equal(preview.stock.recounts.length,1);
  const merged=receiveFile(local,other).next;
  const s=merged.materials,plan=M.plan([entry],'أ');
  assert.deepEqual(json(balance(s).recount),['left','right']);
  assert.equal(balance(s).onHand,null);
  assert.equal(balance(s).bookBalance,10);
  assert.equal(s.events.length,3);
  assert.equal(M.valid(s),true);
  assert.equal(receiveFile(json(merged),other).changed,false);
  assert.equal(receiveFile(json(merged),local).changed,false);
  for(const type of ['order','issue','return-supplier','adjust'])
   assert.equal(M.record(s.events,movement('x',type,1,9,{note:'قديم'})).ok,false);
  assert.equal(M.record(s.events,movement('out','issue',13,9)).ok,false);
  assert.equal(M.purchase(plan,s.events).ok,false);
  assert.equal(M.commitOrder(s,plan,{id:'D',at:11,eventId:id}).ok,false);
  assert.equal(M.request(entry,s.events).text,'');
  const stale={event:movement('stale','adjust',2,6,{note:'جرد سابق'}),done:false};
  for(const state of [s,local.materials]){
   const review=M.review({...state,pending:[stale]},['stale'],true,{at:11,eventId:id});
   assert.equal(review.ok,false);
  }
  for(const actual of [0,8,10,12]){
   const r=M.recount(s.events,movement('fresh','adjust',actual,12,{note:'إعادة عدّ'}));
   assert.ok(r.ok,r.error);assert.equal(r.balance.onHand,actual);
   const fixed={...merged,materials:{events:r.events,docs:[]}};
   assert.ok(DB.validate(file(fixed)));
   assert.equal(M.purchase(plan,r.events).ok,true);
   assert.equal(M.record(r.events,movement('over','issue',actual+1,13)).ok,false);
   if(actual)assert.ok(M.record(r.events,movement('use','issue',actual,13)).ok);
   for(const older of [other,local,merged]){
    const repeated=receiveFile(json(fixed),older);
    assert.equal(repeated.changed,false);
    assert.equal(balance(repeated.next.materials).onHand,actual);
    assert.equal(balance(receiveFile(older,fixed).next.materials).onHand,actual);
   }
  }
 }
});
test('independent equal receipts add once each, serial counts share their history, other shelves stay usable',()=>{
 const a=branch('left',12,2),b=branch('right',12,3);
 const serial=json(a);
 serial.materials.events.push(movement('next','adjust',-4,4,{note:'عد لاحق'}));
 for(const [x,y] of [[a,serial],[serial,a]])assert.equal(balance(receiveFile(x,y).next.materials).onHand,8);
 const first={events:[delivery],docs:[]},second={events:[{...delivery,id:'another'}],docs:[]};
 const both=M.mergeState(first,second).state;
 assert.equal(balance(both).onHand,20);assert.equal(balance(M.mergeState(both,second).state).onHand,20);
 const s=receiveFile(a,b).next.materials;
 const arrived=M.record(s.events,movement('later','receive',3,10));
 assert.ok(arrived.ok);assert.equal(arrived.balance.onHand,null);
 const fresh=M.recount(arrived.events,movement('count','adjust',15,11,{note:'عد بعد استلام'}));
 assert.equal(fresh.balance.onHand,15);assert.equal(fresh.balance.received,13);
 const independent=M.record(s.events,movement('b','receive',16,11,{site:'ب'}));
 assert.ok(M.record(independent.events,movement('i','issue',16,12,{site:'ب'})).ok);
 const another=M.recount(s.events,movement('other','adjust',12,13,{note:'عد آخر'}));
 const fork=M.mergeState({events:fresh.events,docs:[]},{events:another.events,docs:[]}).state;
 assert.equal(balance(fork).onHand,null);
});
test('a parallel movement may already be in the physical count, including a recount',()=>{
 const wall=item();wall.items[0].rows=[{l:5,w:6.5}];
 const p=M.plan([wall],'أ');
 for(const again of [true,false])for(const reverse of [false,true]){
  const shared=again?receiveFile(branch('a',12,2),branch('b',8,3)).next.materials.events:[delivery];
  const initial=[...shared,movement('other','receive',21,4,{site:'ب'})];
  const make=events=>({...book,sites:['أ','ب'],materials:{events,docs:[]}});
  const shipment=make([...initial,movement('shipment','receive',2,5)]);
  const counted=make(again?M.recount(initial,movement('actual','adjust',12,180005,{note:'جرد'})).events:
   [...initial,movement('actual','adjust',2,180005,{note:'جرد'})]);
  const [x,y]=reverse?[counted,shipment]:[shipment,counted];
  let merged=x;
  for(let i=0;i<2;i++){
   merged=receiveFile(json(merged),y).next;
   const s=merged.materials;
   assert.equal(balance(s).onHand,null);
   assert.equal(balance(s).received,12);
   assert.equal(M.ledger(s.events,'ب').materials[shelfKey].onHand,21);
   assert.equal(M.record(s.events,movement('out','issue',13,180006)).ok,false);
   assert.equal(M.purchase(p,s.events).ok,false);
  }
  const fresh=M.recount(merged.materials.events,movement('verify','adjust',12,180007,{note:'عد بعد الشحنة'}));
  assert.equal(fresh.balance.onHand,12);
  for(const old of [x,y,merged,x,y]){
   const events=receiveFile(make(fresh.events),old).next.materials.events;
   assert.equal(balance({events}).onHand,12);
   assert.equal(M.record(events,movement('out','issue',13,180008)).ok,false);
   assert.equal(M.purchase(p,events).lines[0].toBuy,1);
   const newer=make([...events,movement('new','receive',2,180009)]);
   for(const [l,r] of [[newer,make(events)],[make(events),newer]])
    assert.equal(balance(receiveFile(l,r).next.materials).onHand,14);
  }
 }
});
test('a shared movement moved to another site locks both identities across restore and backup',()=>{
 const start={events:[delivery,movement('B','receive',21,2,{site:'ب'})],docs:[]};
 const east={...book,sites:['الشرقي','ب'],entries:[],materials:M.renameSite(start,'أ','الشرقي')};
 const old={...book,sites:['أ','ب'],entries:[],materials:{...start,events:[...start.events,movement('use','issue',6,3)]}};
 const spend=(s,site)=>M.record(s.events,movement('over','issue',9,4,{site})).ok;
 for(const [x,y] of [[east,old],[old,east]]){
  let merged=receiveFile(x,y).next;
  for(const other of [y,x,y]){
   const s=merged.materials;
   for(const site of ['الشرقي','أ']){
    assert.equal(spend(s,site),false);
    const shelf=M.ledger(s.events,site).materials[shelfKey];
    assert.equal(shelf.onHand,null);assert.ok(shelf.siteConflict);
    assert.equal(M.purchase(M.plan([{...entry,site}],site),s.events).ok,false);
    assert.equal(M.request({...entry,site},s.events).text,'');
    assert.equal(M.recount(s.events,movement('new','adjust',10,5,{site,note:'عد'})).ok,false);
   }
   assert.equal(s.events.length,3);assert.equal(s.events.find(e=>e.id==='use').qty,6);
   assert.equal(M.ledger(s.events,'ب').materials[shelfKey].onHand,21);
   assert.equal(spend(s,'ب'),true);
   assert.equal(receiveFile(merged,other).changed,false);
   merged=receiveFile(empty,json(merged)).next;
  }
 }
 const aligned={...east,sites:old.sites,materials:M.renameSite(east.materials,'الشرقي','أ')};
 for(const [x,y] of [[aligned,old],[old,aligned]]){
  const s=receiveFile(x,y).next.materials;
  assert.equal(balance(s).onHand,4);assert.equal(spend(s,'أ'),false);
 }
 const separate=M.mergeState(start,{docs:[],events:[{...delivery,id:'different',site:'أ '}]});
 assert.equal(balance(separate.state).onHand,10);
});
test('a site hold persists even when both names exist and no event is added',()=>{
 const local={...book,sites:['أ','الشرقي'],materials:{events:[delivery],docs:[]}};
 const there={...local,materials:M.renameSite(local.materials,'أ','الشرقي')};
 const plan=DB.plan(file(there),local,null);
 assert.equal(plan.stock.added,0);
 assert.equal(plan.stock.siteConflicts.length,1);
 const r=receiveFile(local,there);
 assert.ok(r.changed);
 assert.deepEqual(json(r.next.materials.events[0].siteVariants),json(there.materials.events));
 assert.equal(balance(r.next.materials).onHand,null);
 assert.equal(receiveFile(json(r.next),there).changed,false);
 const bad=json(r.next);bad.materials.events[0].siteVariants[0].id='unrelated';
 assert.equal(DB.validate(file(bad)),false);
});
