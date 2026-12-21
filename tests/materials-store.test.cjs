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
const file=b=>({format:'daftar-field-1',book:json(b),draft:null});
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
