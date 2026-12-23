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

test('two independent issues survive export and replay, suspending only the overdrawn shelf',async()=>{
 const empty={sites:[],entries:[],rev:0};
 const entries=['أ','ب'].map((site,i)=>Flow.fresh({id:'item'+i,title:'صبغ',site,kind:'paint',place:'غرفة'},2));
 const merge=(book,raw,choices=[])=>DB.merge(book,DB.plan(raw,book,null,choices),false,false,()=>null).next;
 for(const reverse of [false,true])for(const ref of ['',entries[0].id])for(const qty of [6,5,4])for(const withB of [true,false]){
  const source=(id,q)=>{
   const raw=file([first,...(withB?[independent]:[]),{...movement(id,'issue',q),...(ref?{ref}:{})}]);
   raw.book.entries=entries;
   return raw;
  };
  const left=source('i1',6),right=source('i2',qty);
  const [a,b]=reverse?[right,left]:[left,right];
  const merged=merge(merge(empty,a),b);
  const saved=await read({format:'daftar-field-1',book:merged});
  assert.ok(DB.validate(saved));
  const old=source('i1',6);
  old.book.materials.events.push(right.book.materials.events.at(-1));
  for(const backup of [old,saved]){
   let book=empty;
   for(let i=0;i<2;i++){
    if(withB&&qty>4&&!ref&&backup===old&&i===0){
     assert.equal(DB.plan(backup,book,null).questions.length,1);
     assert.equal(shelf({book:merge(book,backup)},'ب').onHand,null);
     book=merge(book,backup,['أ']); // explicitly checked the original pair
    }else{
     assert.equal(DB.plan(backup,book,null).questions.length,0);
     book=merge(book,backup);
    }
    assert.equal(book.entries.length,2);
    assert.equal(book.materials.events.length,withB?4:3);
    const raw={book},s=shelf(raw),e=book.materials.events;
    if(withB)assert.equal(shelf(raw,'ب').onHand,21);
    assert.equal(s.issued,6+qty);
    assert.equal(s.onHand,qty===4?0:null);
    assert.equal(Materials.record(e,movement('x','issue',1)).ok,false);
    if(qty>4){
     assert.equal(saved.format,'daftar-field-2');
     assert.equal(s.bookBalance,4-qty);
     assert.equal(s.recount.length,2);
     const arrival=Materials.record(e,movement('next','receive',10));
     assert.equal(arrival.balance.onHand,null);
     const fresh=Materials.recount(e,{...movement('actual','adjust',4),at:5});
     assert.equal(fresh.balance.onHand,4);
     const replay=merge({...book,materials:{...book.materials,events:fresh.events}},backup);
     assert.equal(shelf({book:replay}).onHand,4);
     assert.equal(Materials.record(replay.materials.events,movement('bad','issue',9)).ok,false);
    }
   }
  }
 }
});

test('a small legacy receipt cannot hide a moved issue, with explicit review for unlinked stock',async()=>{
 const wall={...Flow.fresh({id:'wall',site:'الشرقي',place:'غرفة',title:'طلاء',kind:'paint'},2),
  items:[{name:'أبيض',kind:'paint',coats:2,coverage:5,pack:16,rows:[{l:5,w:6.5}]}]};
 const initial={entries:[],sites:[],rev:0};
 const issue=movement('use','issue',6);
 const merge=(local,raw,choices=[])=>DB.merge(local,DB.plan(raw,local,null,choices),false,false,()=>null).next;
 for(const linked of [true,false])for(const prior of [false,true]){
  const events=[independent,{...first,site:'الشرقي'},movement('small','receive',2),
   {...issue,...(linked?{ref:'wall'}:{}),...(prior?{issueHold:true}:{})}];
  const raw=file(events);raw.book.entries=[wall];
  if(prior)Object.assign(raw,DB.backupHeader(raw.book));
  const plan=DB.plan(raw,initial,null);
  if(!linked){
   assert.equal(plan.questions.length,1);
   assert.equal(shelf({book:merge(initial,raw)},'ب').onHand,null);
   assert.equal(shelf({book:merge(initial,raw,['مجهول'])},'الشرقي').onHand,null);
  }else assert.equal(plan.questions.length,0);
  let book=merge(initial,raw,['الشرقي']);
  for(let i=0;i<2;i++){
   for(const site of ['أ','الشرقي']){
    const held=shelf({book},site);
    assert.equal(held.siteConflict,true);
    assert.equal(held.onHand,null);
    assert.equal(Materials.record(book.materials.events,movement('x','issue',9,site)).ok,false);
    assert.equal(Materials.recount(book.materials.events,movement('n','adjust',6,site)).ok,false);
   }
   assert.equal(Materials.purchase(Materials.plan([wall],'الشرقي'),book.materials.events).ok,false);
   assert.equal(shelf({book},'ب').onHand,21);
   assert.equal(book.materials.events.length,4);
   assert.equal(book.materials.events.find(e=>e.id==='use').site,'أ');
   const saved=await read({format:'daftar-field-1',book});
   assert.equal(saved.format,'daftar-field-2');
   const damaged=structuredClone(saved);delete damaged.book.materials.events.find(e=>e.id==='use').reviewSites;
   assert.equal(DB.validate(damaged),false);
   book=merge(merge(initial,saved),raw);
  }
 }
});

test('split legacy deficit needs one identity decision before either warehouse can spend',async()=>{
 const empty={sites:[],entries:[],rev:0};
 const merge=(book,raw,choice)=>DB.merge(book,DB.plan(raw,book,null,[choice]),false,false,()=>null).next;
 for(const prior of [false,true])for(const reverse of [false,true]){
  const issues=['x','y'].map(id=>({...movement(id,'issue',3),...(prior?{issueHold:true}:{})}));
  const raw=file([independent,{...first,site:'الشرقي'},movement('small','receive',4),...issues]);
  if(reverse)raw.book.materials.events.reverse();
  if(prior)Object.assign(raw,DB.backupHeader(raw.book));
  const plan=DB.plan(raw,empty,null);
  assert.equal(plan.questions.length,1);
  assert.equal(plan.questions[0].qty,6);
  for(const choice of [undefined,'الشرقي']){
   let book=merge(empty,raw,choice);
   for(let i=0;i<2;i++){
    assert.equal(book.materials.events.length,5);
    assert.equal(shelf({book},'ب').onHand,choice?21:null);
    for(const site of ['أ','الشرقي']){
     assert.equal(shelf({book},site).onHand,null);
     assert.equal(Materials.record(book.materials.events,movement('test','issue',9,site)).ok,false);
    }
    const saved=await read({format:'daftar-field-1',book});
    assert.equal(saved.format,'daftar-field-2');
    book=merge(merge(empty,saved),raw);
   }
  }
 }
});

test('a deduction stranded by an old rename holds both warehouses even without any issue',async()=>{
 const empty={sites:[],entries:[],rev:0};
 const merge=(book,raw,choices=[])=>DB.merge(book,DB.plan(raw,book,null,choices),false,false,()=>null).next;
 for(const type of ['adjust','return-supplier'])for(const mixed of [false,true]){
  const events=[independent,{...first,site:'الشرقي'},movement('loss',type,type==='adjust'?-4:4)];
  if(mixed)events.push(movement('small','receive',4),movement('out','issue',4));
  for(const prior of [false,true]){
   const raw=file(events.map(e=>prior&&e.type==='adjust'?{...e,countHold:true}:e));
   if(prior)Object.assign(raw,DB.backupHeader(raw.book));
   const plan=DB.plan(raw,empty,null);
   assert.equal(plan.questions.length,1);
   assert.equal(shelf({book:merge(empty,raw)},'ب').onHand,null);
   let book=merge(empty,raw,['الشرقي']);
   for(let i=0;i<2;i++){
    assert.deepEqual(book.materials.events.map(e=>[e.id,e.qty,e.site]),events.map(e=>[e.id,e.qty,e.site]));
    assert.equal(shelf({book},'ب').onHand,21);
    for(const site of ['أ','الشرقي']){
     assert.equal(shelf({book},site).onHand,null);
     assert.equal(Materials.record(book.materials.events,movement('test','issue',9,site)).ok,false);
    }
    const saved=await read({format:'daftar-field-1',book});
    assert.equal(saved.format,'daftar-field-2');
    book=merge(merge(empty,saved),raw);
   }
  }
 }
});

test('a later receipt does not erase evidence of an earlier unlinked deficit',()=>{
 const empty={sites:[],entries:[],rev:0};
 const raw=file([independent,{...first,site:'الشرقي'},movement('out','issue',6),{...movement('late','receive',10),at:2}]);
 const plan=DB.plan(raw,empty,null,['الشرقي']);
 assert.equal(plan.questions.length,1);
 const book=DB.merge(empty,plan,false,false,()=>null).next;
 assert.equal(shelf({book},'الشرقي').onHand,null);
 assert.equal(shelf({book},'ب').onHand,21);
});

test('held counts never stack or relock a resolved count on another warehouse',async()=>{
 const empty={sites:[],entries:[],rev:0};
 const merge=(book,raw)=>DB.merge(book,DB.plan(raw,book,null),false,false,()=>null).next;
 const branch=qty=>id=>{
  const raw=file([first,independent,{...movement(id,'adjust',qty-10),at:2}]);
  return {...raw,...DB.backupHeader(raw.book)};
 };
 for(const qty of [0,4,6])for(const reverse of [false,true]){
  const pair=['a','b'].map(branch(qty));
  if(reverse)pair.reverse();
  const joined=merge(merge(empty,pair[0]),pair[1]);
  for(const immediate of [true,false]){
   let book=joined;
   const restore=async expected=>{
    const saved=await read({format:'daftar-field-1',book});
    for(let i=0;i<2;i++){
     book=merge(i?book:empty,saved);
     assert.equal(shelf({book},'ب').onHand,21);
     assert.equal(shelf({book}).onHand,expected);
     assert.equal(book.materials.events.some(e=>e.reviewSites),false);
    }
   };
   if(!immediate)await restore(null);
   const result=Materials.recount(book.materials.events,{...movement('fresh','adjust',qty),at:4});
   assert.ok(result.ok);
   book={...book,materials:{...book.materials,events:result.events}};
   await restore(qty);
   for(const original of pair)book=merge(book,original);
   await restore(qty);
   assert.equal(book.materials.events.length,5);
   assert.ok(Materials.record(book.materials.events,movement('b-use','issue',21,'ب')).ok);
   assert.equal(Materials.record(book.materials.events,movement('bad','issue',9)).ok,false);
  }
 }
});

test('only a verified fork separates negative readings, never two consecutive legacy counts',async()=>{
 const empty={sites:[],entries:[],rev:0};
 const merge=(book,raw,choices=[])=>DB.merge(book,DB.plan(raw,book,null,choices),false,false,()=>null).next;
 const receipt=movement('small','receive',4);
 const counts=['a','b'].map((id,i)=>({...movement(id,'adjust',-3),at:2+i}));
 const raw=file([independent,{...first,site:'الشرقي'},receipt,...counts]);
 for(const prior of [false,true]){
  const source=structuredClone(raw);
  if(prior){
   for(const e of source.book.materials.events)if(e.type==='adjust')e.countHold=true;
   Object.assign(source,DB.backupHeader(source.book));
  }
  assert.equal(DB.plan(source,empty,null).questions.length,1);
  let book=merge(empty,source,['الشرقي']);
  for(let i=0;i<2;i++){
   assert.equal(shelf({book},'الشرقي').onHand,null);
   assert.equal(shelf({book},'ب').onHand,21);
   assert.equal(book.materials.events.length,5);
   assert.equal(Materials.record(book.materials.events,movement('bad','issue',9,'الشرقي')).ok,false);
   book=merge(merge(empty,await read({format:'daftar-field-1',book})),source);
  }
 }
 // Same ids, same quantities, this time from two separate documents.
 const branches=counts.map(e=>{
  const f=file([...raw.book.materials.events.slice(0,3),e]);
  return {...f,...DB.backupHeader(f.book)};
 });
 for(const pair of [branches,branches.slice().reverse()]){
  const original=merge(empty,pair[0]);
  const joined=merge(original,pair[1]);
  const saved=await read({format:'daftar-field-1',book:joined});
  for(const initial of [original,empty]){
   const book=merge(initial,saved);
   const proof=book.materials.events.filter(e=>e.countHold).map(e=>e.countBasis);
   assert.deepEqual(proof,['small','small']);
   const replay=merge(empty,await read({format:'daftar-field-1',book}));
   assert.equal(shelf({book:replay},'ب').onHand,21);
   assert.equal(shelf({book:replay},'الشرقي').onHand,10);
  }
  const damaged=structuredClone(saved);
  delete damaged.book.materials.events.find(e=>e.countHold).countBasis;
  assert.equal(DB.validate(damaged),false);
 }
});

test('a verified receipt keeps a parallel count and issue separate through reimport',async()=>{
 const empty={sites:[],entries:[],rev:0};
 const merge=(book,raw)=>DB.merge(book,DB.plan(raw,book,null),false,false,()=>null).next;
 const counted=file([first,independent,{...movement('count','adjust',-6),at:3}]);
 Object.assign(counted,DB.backupHeader(counted.book));
 for(const out of ['issue','return-supplier'])for(const qty of [4,6])for(const reverse of [false,true]){
  const issued=file([first,independent,{...movement('out',out,qty),at:2}]);
  const [a,b]=reverse?[issued,counted]:[counted,issued];
  let book=merge(merge(empty,a),b);
  const check=async expected=>{
   for(let i=0;i<2;i++){
    const saved=await read({format:'daftar-field-1',book});
    book=merge(merge(empty,saved),saved);
    assert.equal(shelf({book},'ب').onHand,21);
    assert.ok(Materials.record(book.materials.events,movement('spend','issue',21,'ب')).ok);
    assert.equal(shelf({book},'أ').onHand,expected);
    assert.equal(book.materials.events.filter(e=>e.id==='out').length,1);
    assert.equal(book.materials.events.some(e=>e.reviewSites),false);
   }
  };
  await check(null);
  const fresh=Materials.recount(book.materials.events,{...movement('recount','adjust',4),at:5});
  assert.ok(fresh.ok);
  book=merge(merge({...book,materials:{...book.materials,events:fresh.events}},a),b);
  await check(4);
  assert.equal(book.materials.events.length,5);
 }
});

test('a same-warehouse decision supersedes only the matching unresolved backup',async()=>{
 const empty={sites:[],entries:[],rev:0};
 const merge=(book,raw)=>DB.merge(book,DB.plan(raw,book,null),false,false,()=>null).next;
 const counts=['one','two'].map((id,i)=>({...movement(id,'adjust',-6),at:2+i,countHold:true}));
 counts[0].reviewSites=['ب'];
 const prior=await read(file([first,independent,...counts]));
 const decision=Materials.reviewDecision(prior.book.materials.events,key);
 const local=structuredClone(prior.book);
 for(const e of local.materials.events)if(e.countHold){
  if(e.reviewSites)e.reviewDecision=decision;
  delete e.reviewSites;
  e.countBasis=first.id;
 }
 local.materials.events=Materials.recount(local.materials.events,{...movement('confirmed','adjust',4),at:5}).events;
 let book=merge(empty,await read({book:local}));
 for(let i=0;i<2;i++){
  book=merge(book,prior);
  assert.equal(shelf({book}).onHand,4);
  assert.equal(shelf({book},'ب').onHand,21);
 }
 for(const change of [e=>e[0].qty=11,e=>e.push(movement('extra','receive',7)),e=>e[2].reviewSites.push('الشرقي')]){
  const altered=structuredClone(prior);
  change(altered.book.materials.events);
  const next=merge(book,await read(altered));
  assert.equal(shelf({book:next},'ب').onHand,null);
 }
});

test('subsequent stock counts ignore only the specific issue deficit closed by recount',()=>{
 const issues=[3,8].map((q,i)=>({...movement('u'+i,'issue',q),issueHold:true,shelfProof:'parallel',at:i+2}));
 const original=[first,...issues,{...movement('count','adjust',-3),countHold:true,countBasis:'r',at:3}];
 const settled=Materials.recount(original,{...movement('confirm','adjust',4),at:4});
 assert.ok(settled.ok);
 for(const q of [-1,1,-4]){
  const events=[...settled.events,{...movement('next','adjust',q),at:5}];
  assert.equal(Materials.deductionDeficit(events),false);
  assert.equal(Materials.deductionDeficit([...events,{...movement('unresolved','adjust',-8),at:6}]),true);
  const book=file([...events,independent]).book;
  const raw={book,...DB.backupHeader(book)};
  const result=legacyStock(raw);
  assert.equal(shelf(result).onHand,4+q);
  assert.equal(shelf(result,'ب').onHand,21);
 }
});

test('manual verification binds to the unresolved source, independent of later counts or deliveries',async()=>{
 const empty={sites:[],entries:[],rev:0};
 const merge=(book,raw)=>DB.merge(book,DB.plan(raw,book,null),false,false,()=>null).next;
 const counts=['one','two'].map((id,i)=>({...movement(id,'adjust',-6),at:2+i,countHold:true}));
 counts[0].reviewSites=['ب'];
 const x=await read(file([first,independent,...counts]));
 const origin=Materials.reviewDecision(x.book.materials.events,key);
 const y=structuredClone(x.book);
 for(const e of y.materials.events)if(e.countHold){
  delete e.reviewSites;
  e.countBasis=first.id;
 }
 y.materials.events=Materials.recount(y.materials.events,{...movement('confirm','adjust',4),at:4}).events;
 y.materials.events.push({...movement('next','adjust',-1),at:5});
 const z=await read({book:y});
 let book=merge(merge(empty,x),z);
 book=merge(book,z);
 const alert=book.materials.events.find(e=>e.reviewSites);
 assert.equal(alert.reviewOrigin,origin);
 const intermediate=await read({book});
 alert.reviewScope=Materials.reviewDecision(book.materials.events,key);
 alert.reviewDecision=alert.reviewOrigin;
 delete alert.reviewSites;delete alert.reviewOrigin;
 book=merge(empty,await read({book}));
 for(const f of [intermediate,x,z,intermediate,x,z]){
  book=merge(book,f);
  assert.equal(shelf({book}).onHand,3);
  assert.equal(shelf({book},'ب').onHand,21);
 }
 const changed=structuredClone(x);
 changed.book.materials.events.push(movement('unseen','issue',1));
 assert.equal(shelf({book:merge(book,await read(changed))},'ب').onHand,null);
});

test('confirming a new shipment retains earlier exact warehouse decisions without approving another shipment',async()=>{
 const empty={sites:[],entries:[],rev:0};
 const merge=(book,raw)=>DB.merge(book,DB.plan(raw,book,null),false,false,()=>null).next;
 const counts=['one','two'].map((id,i)=>({...movement(id,'adjust',-6),at:2+i,countHold:true}));
 counts[0].reviewSites=['ب'];
 const x=await read(file([first,independent,...counts]));
 const y=structuredClone(x.book);
 for(const e of y.materials.events)if(e.countHold){
  delete e.reviewSites;
  e.countBasis=first.id;
 }
 y.materials.events=Materials.recount(y.materials.events,{...movement('confirm','adjust',4),at:4}).events;
 const snapshots=[x];
 let local=empty;
 for(let i=0;i<3;i++){
  if(i)y.materials.events.push({...movement('shipment'+i,'receive',2,'ب'),at:4+i});
  const w=await read({book:merge(merge(empty,x),await read({book:y}))});
  snapshots.push(w);
  local=merge(local,w);
  assert.equal(shelf({book:local},'ب').onHand,null);
  const events=local.materials.events;
  const alert=events.find(e=>e.reviewSites);
  alert.reviewScope=Materials.reviewDecision(events,key);
  alert.reviewDecision=alert.reviewOrigin||alert.reviewScope;
  delete alert.reviewSites;delete alert.reviewOrigin;
  local=merge(empty,await read({book:local}));
  for(const f of [...snapshots,...snapshots]){
   local=merge(local,f);
   assert.equal(shelf({book:local}).onHand,4);
   assert.equal(shelf({book:local},'ب').onHand,21+i*2);
   assert.equal(local.materials.events.length,5+i);
  }
 }
});
