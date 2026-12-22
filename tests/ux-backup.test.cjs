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
