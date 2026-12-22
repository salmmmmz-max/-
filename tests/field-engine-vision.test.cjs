'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const base=path.join(__dirname,'../public');
const files='visual-core.js expert.js lessons.js fusion8.js pairs9.js decision9.js detail91.js anchor10.js scout10.js field7.js field10.js gulf.js field-vote.js vision-client.js'.split(' ');
const ctx=vm.createContext({console,setTimeout,clearTimeout,Intl,atob,btoa});
for(const f of files)vm.runInContext(fs.readFileSync(path.join(base,f),'utf8'),ctx,{filename:f});
vm.runInContext('globalThis.Client=Vision',ctx);
const {Client,Field10,Lessons}=ctx;
const plain=x=>JSON.parse(JSON.stringify(x));
const {cases}=require('./fixtures/vision-d12.json');
const run=id=>plain(Client.assess(structuredClone(cases.find(c=>c.id===id).worker)).whole10);

test('sound concrete the whole-image reader calls plain is a question, not honeycomb',()=>{
 for(const id of ['sound_7073_0','sound_7119_0']){
  assert.equal(cases.find(c=>c.id===id).d11,'honeycomb');
  const r=run(id);
  assert.deepEqual([r.tag,r.first,r.rule],['unsure','honeycomb','d12-doubt']);
 }
});
test('honeycomb with support from the whole-image reader keeps its name',()=>{
 assert.equal(run('sound_7095_1').tag,'honeycomb');
});
test('a crack line on the local map survives a plain verdict or another surface name',()=>{
 const held=run('crack_7084_0');
 assert.equal(cases.find(c=>c.id==='crack_7084_0').d11,'unsure');
 assert.deepEqual([held.tag,held.findings[0].key],['crack','crack']);
 const other=run('crack_7102_0');
 assert.equal(other.tag,'honeycomb');
 assert.ok(other.findings.some(f=>f.key==='crack'&&f.review));
 const both=run('crack_7124_0');
 assert.deepEqual([both.tag,both.first,both.second],['unsure','crack','brokenTile']);
 assert.equal(run('crack_7082_0').tag,'crack');
});
test('clear peeling, stain, mould and spalling are not weakened',()=>{
 for(const [id,tag] of [['cls03_020','peel'],['cls06_082','stain'],['cls00_547','mold'],['cls05_013','spall']])assert.equal(run(id).tag,tag);
 for(const c of cases)assert.ok(Lessons.valid(run(c.id)),c.id);
});

const labels=[...ctx.Fusion8.labels],score=(o)=>Object.fromEntries(labels.map(k=>[k,o[k]??-2]));
const box={x:.1,y:.1,w:.3,h:.3},line=[{key:'crack',value:1.2,low:.5,high:1,box}];
test('hazards, equipment, manual choices and missing scores are never touched',()=>{
 const v=score({control:2,honeycomb:0});
 for(const b of [{tag:'spall',first:'spall'},{tag:'burn',first:'burn'},{tag:'peel',first:'peel'},{tag:'honeycomb',first:'honeycomb',caution:'spall'},
  {tag:'honeycomb',first:'honeycomb',second:'spall'},{tag:'mold',first:'mold',second:'socket'},{tag:'honeycomb',first:'honeycomb',manual:'peel'},
  {tag:'honeycomb',first:'honeycomb',findings:[{key:'spall',risk:true,box}]},{tag:'unsure',first:'crack',second:'spall'}])
  assert.equal(Field10.doubt(b,v,line),b,JSON.stringify(b));
 const b={tag:'honeycomb',first:'honeycomb'};
 assert.equal(Field10.doubt(b,{control:2},line),b);
 assert.equal(Field10.doubt(b,score({control:0,honeycomb:0}),[]),b);
 assert.equal(Field10.doubt(b,v,[{...line[0],value:.99}]).first,'honeycomb');
 assert.equal(Object.keys(b).length,2);
});
test('a crop may add a box to the whole-image result, never rename it',()=>{
 const r={result:null,whole10:{tag:'honeycomb',first:'honeycomb',second:'mold',caution:null,findings:[]}};
 Client.anchor(r,[{scores:score({crack:3}),box}]);
 assert.equal(r.result.tag,'honeycomb');
 assert.deepEqual(plain(r.result.findings),[]);
 Client.anchor(r,[{scores:score({honeycomb:3}),box}]);
 assert.equal(r.result.tag,'honeycomb');
 assert.equal(r.result.findings[0].fromCrop,true);
});
test('a failed add-on download is retried in the same session',()=>{
 const src=fs.readFileSync(path.join(base,'recognise.js'),'utf8');
 for(const n of ['decision9','detail91','field10','specialists-v4','field-v5','gulf-v6','field-v7'])assert.match(src,new RegExp("\\?\\?=await optional\\('"+n+"\\.json'\\)"));
});

require('../public/visual-core.js');require('../public/field-vote.js');
test('two unresolved hazards are never reduced to one caution',()=>{
 const base={tag:'unsure',first:'spall',second:'glass'};
 assert.deepEqual(globalThis.FieldVote.retainRisk(base,{tag:'ceiling',first:'ceiling',second:'crack'}),{tag:'unsure',first:'spall',second:'glass',caution:null,kept:'base'});
 assert.equal(globalThis.FieldVote.retainRisk({...base,second:'crack'},{tag:'ceiling',first:'ceiling'}).caution,'spall');
});
test('a slow download of the big model gives the first reading in time and is used by the next photo',async()=>{
 const vm=require('node:vm'),src=fs.readFileSync(path.join(base,'recognise.js'),'utf8');
 let asked=0,made=0,done,limits=[],fire;const files=new Promise(r=>done=r);
 const session={outputNames:['o'],run:async()=>({o:{data:new Float32Array(4),dispose(){}}})};
 const c=vm.createContext({importScripts(){},console,URL,Float32Array,Array,self:{location:{href:'http://x/recognise.js'}},
  setTimeout:(f,ms)=>{limits.push(ms);fire=f;return 1},clearTimeout(){},
  ort:{env:{wasm:{}},Tensor:class{dispose(){}},InferenceSession:{create:async bytes=>{assert.equal(bytes,'89 MB');made++;return session}}},
  fetch:async()=>({ok:true,json:async()=>({})}),loadParts:()=>{asked++;return files},
  Fusion8:{read:()=>'fusion'},Decision9:{read:()=>null},Detail91:{read:()=>null},Field10:{read:()=>null}});
 vm.runInContext(src,c);
 const read=()=>vm.runInContext('readClip(new Uint8Array(4),[],[])',c),wait=()=>new Promise(r=>setImmediate(r));
 const first=read();await wait();fire();await assert.rejects(first,/slow/);assert.deepEqual([asked,made,limits],[1,0,[30000]]);
 const next=read();await wait();done('89 MB');assert.equal((await next).fusion,'fusion');
 // One download, one session, and the bytes are not kept in memory after it.
 assert.equal((await read()).fusion,'fusion');assert.deepEqual([asked,made],[1,1]);assert.equal(vm.runInContext('clipFiles',c),null);
});
