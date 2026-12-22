'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {createHash}=require('node:crypto');
for(const name of ['flow','visual-core','calc','materials'])require('../public/'+name+'.js');
const {Flow,VisualCore,Q,Materials}=globalThis;
const {backupBlob,readBackup,DB}=vm.runInNewContext(['store','out'].map(n=>fs.readFileSync('public/'+n+'.js','utf8')).join('\n')+'\n;({backupBlob,readBackup,DB})',{Flow,VisualCore,Q,Materials,Blob,TextDecoder});
test('legacy arbitrary order, multibyte boundaries, escaped keys and truncated JSON',async()=>{
 const value=JSON.parse('{"__proto__":{},"nested":[0,true,null,"0","1"]}');
 value['حقل " خاص']='\\\nمبنى ١ 🌊';
 const json=JSON.stringify(value);
 for(const step of [1,2,9,32])assert.equal(JSON.stringify(await readBackup(new Blob([json]),step)),json);
 for(const text of [json.slice(0,-1),'{"a":"unfinished','{}{}','[1,]','{"x":"\\u00XX"}'])await assert.rejects(readBackup(new Blob([text]),3));
});
test('chunked backup preserves photo hashes, drafts and stock across repeated restores',async()=>{
 const large=process.env.DAFTAR_LOCAL_JPEG;
 const before='data:image/jpeg;base64,'+(large?fs.readFileSync(large):Buffer.alloc(1024,1)).toString('base64');
 const entries=Array.from({length:large?1225:12},(_,i)=>Flow.fresh({id:'e'+i,title:'ملاحظة',site:'أ',kind:'paint',place:'غرفة',before},3));
 const events=[{id:'r',site:'أ',at:4,type:'receive',key:Materials.key('paint','A'),qty:6,order:'o'}];
 const round={site:'أ',due:'',memo:'جولة',shared:'',rows:[{title:'صبغ',raw:'صبغ',kind:'paint',place:'غرفة',before,flags:[]}]};
 const obj={format:'daftar-field-1',book:{sites:['أ'],entries,materials:{events,docs:[]}},draft:{site:'أ',title:'مسودة',before},round};
 assert.ok(DB.validate(obj));
 const file=backupBlob(obj);
 if(large){
  assert.ok(file.size>require('node:buffer').constants.MAX_STRING_LENGTH);
  console.log('Bytes',file.size,'entries',entries.length);
 }else{
  const raw=JSON.parse(await file.text());raw.book.entries.pop();
  await assert.rejects(readBackup(new Blob([JSON.stringify(raw)])));
 }
 const step=large?524288:188;
 const limited={size:file.size,slice(a,b){assert.ok(b-a<=step);return file.slice(a,b)}};
 const raw=await readBackup(limited,step);
 assert.ok(DB.validate(raw));
 const hash=s=>createHash('sha256').update(s).digest('hex'),expected=hash(before);
 assert.equal(raw.book.entries.length,entries.length);
 for(const [i,e] of raw.book.entries.entries()){
  assert.equal(e.id,entries[i].id);assert.equal(hash(e.before),expected);
 }
 assert.equal(hash(raw.round.rows[0].before),expected);assert.equal(hash(raw.draft.before),expected);
 const empty={sites:[],entries:[],rev:0};
 const {next,recover}=DB.merge(empty,DB.plan(raw,empty,null),false,false,()=>null);
 const again=DB.merge(next,DB.plan(raw,next,recover),false,false,()=>null);
 assert.equal(again.changed,false);
 assert.equal(again.next.materials.events.length,1);
 assert.equal(again.next.materials.events[0].qty,6);
});

const key=Materials.key('paint','أبيض');
const movement=(id,type,qty,site='أ')=>({id,type,qty,site,key,at:1,...(type==='adjust'?{note:'عد'}:{})});
const first=movement('r','receive',10),independent=movement('B','receive',21,'ب');
const counts=[movement('c','adjust',2),movement('d','adjust',2)];
const file=events=>({format:'daftar-field-1',book:{entries:[],sites:['أ','ب','الشرقي'],materials:{events,docs:[]}}});
const read=raw=>readBackup(backupBlob(raw),13);
const legacyStock=raw=>({...raw,book:{...raw.book,materials:DB.plan(raw,{sites:[],entries:[]},null).stock.state}});
const shelf=(raw,site='أ')=>Materials.ledger(raw.book.materials.events,site).materials[key];
test('old readers accept simple stock, protected fields require a matching v2 index',async()=>{
 const old=await read(file([first,movement('use','issue',6),independent]));
 assert.equal(old.format,'daftar-field-1');
 assert.equal(shelf(legacyStock(old)).onHand,4);
 const variant={...first,siteVariants:[{...first,site:'الشرقي'}]};
 const raw=await read(file([variant,independent]));
 assert.equal(raw.format,'daftar-field-2');assert.ok(DB.validate(raw));
 assert.equal(shelf(raw).onHand,null);
 assert.equal(shelf(raw,'الشرقي').onHand,null);
 assert.equal(shelf(raw,'ب').onHand,21);
 for(const change of [
  x=>delete x.stockGuard,x=>delete x.book.materials.events[0].siteVariants,
  x=>x.book.materials.events[0].siteVariants[0].site='ب',x=>x.format='daftar-field-1',
  x=>x.format='daftar-field-99',x=>x.stockGuard.events.pop()
 ]){
  const broken=structuredClone(raw);change(broken);
  assert.equal(DB.validate(broken),false);
  assert.throws(()=>DB.plan(broken,{sites:[],entries:[]},null));
 }
 const partial=file([]);partial.book.partialSource=true;
 assert.equal((await read(partial)).format,'daftar-field-2');
 const pending=file([]);pending.book.materials.pending=[{done:false,event:variant}];
 assert.ok(DB.validate(await read(pending)));assert.equal((await read(pending)).format,'daftar-field-2');
});
test('stripped v1 conflicts never silently reapprove a stranded issue or concurrent counts',async()=>{
 const orphan=file([{...first,site:'الشرقي'},movement('use','issue',6),independent]);
 assert.throws(()=>legacyStock(orphan),{code:'legacy-stock'});
 for(const moves of [counts,[counts[0]],[counts[0],movement('delivery','receive',2)]]){
  const stripped=file([first,...moves,independent]),copy=structuredClone(stripped);
  const held=legacyStock(stripped);
  assert.deepEqual(stripped,copy);
  assert.equal(shelf(held).onHand,null);assert.equal(shelf(held,'ب').onHand,21);
  assert.equal(Materials.record(held.book.materials.events,movement('out','issue',13)).ok,false);
  const v2=await read(held);
  assert.equal(v2.format,'daftar-field-2');assert.ok(DB.validate(v2));
  const broken=structuredClone(v2);delete broken.book.materials.events[1].countHold;
  assert.equal(DB.validate(broken),false);
  const fresh=Materials.recount(v2.book.materials.events,{...movement('fix','adjust',12),at:10});
  assert.ok(fresh.ok);
  const fixed=await read(file(fresh.events));
  assert.equal(shelf(fixed).onHand,12);
  assert.equal(Materials.record(fixed.book.materials.events,movement('out','issue',13)).ok,false);
  assert.equal(shelf(fixed,'ب').onHand,21);
  for(let i=0;i<2;i++){
   const replay=DB.merge(fixed.book,DB.plan(stripped,fixed.book,null),false,false,()=>null);
   assert.equal(replay.changed,false);
   assert.equal(shelf({book:replay.next}).onHand,12);
  }
  const damaged=structuredClone(fixed);delete damaged.book.materials.events.at(-1).resolves;
  assert.equal(DB.validate(damaged),false);
 }
});
