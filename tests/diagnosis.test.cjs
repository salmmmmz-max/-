'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
require('../public/visual-core.js');
const V=globalThis.VisualCore,head=require('../public/vision/field-v3.json');
const cloud=require('../app/api/vision/cloud.json');
test('D3 uses a separate gate for exactly the 14 visible signs',()=>{
 assert.equal(head.version,'D3');
 assert.equal(head.anchors+head.examples,cloud.n);
 assert.deepEqual(head.labels,cloud.labels);
 assert.deepEqual(head.signs.map(i=>head.labels[i]).sort(),
   'crack stain mold peel asphalt brokenTile burn ceiling corrosion efflorescence glass honeycomb pond spall'.split(' ').sort());
 assert.equal(head.localCues.length,38);
 assert.ok(head.localCues.every(row=>row.length===768&&row.every(Number.isFinite)));
});
test('selected patch responses use eight strongest values and exclude the class token',()=>{
 const t=new Float32Array(384*257);
 t.fill(9999,0,384);
 for(let k=0;k<256;k++){t[(k+1)*384]=k;t[(k+1)*384+1]=7}
 const r=V.details(t);
 assert.equal(r.length,768);
 assert.equal(r[0],1);
 assert.ok(r.slice(1,384).every(v=>v===0));
 assert.ok(Math.abs(r[384]/r[385]-251.5/7)<1e-10);
 assert.throws(()=>V.details(t.slice(384)),/shape/);
 t[385]=NaN;
 assert.throws(()=>V.details(t),/patch/);
});
test('gate changes sign mass without reordering signs or elements',()=>{
 const f=Array.from({length:768},(_,i)=>Math.sin(i)*.05);
 const a=V.local(f,head,f),b=V.local(f,{...head,offset:head.offset+2},f);
 const sum=x=>head.signs.reduce((s,i)=>s+x[i],0);
 assert.ok(sum(a)<sum(b));
 assert.ok(Math.abs(a[0]/a[1]-b[0]/b[1])<1e-8);
 assert.ok(Math.abs(a[10]/a[11]-b[10]/b[11])<1e-8);
 assert.throws(()=>V.local(f,head),/shape/);
 assert.throws(()=>V.local(f,{...head,version:'D2'},f),/version/);
});
test('D3 keeps decision threshold and does not send patch descriptors to server',async()=>{
 const p=Array(38).fill(0);p[0]=.6799;p[1]=1-p[0];
 assert.equal(V.combine(p).tag,'unsure');
 p[0]=.68;p[1]=.32;
 assert.equal(V.combine(p).tag,'crack');
 const {checkRequest}=await import('../app/api/vision/score.mjs');
 const features=Array(768).fill(.05103);
 for(const payload of [{v:'D3',features,cues:features},{v:'D3',features:features.concat(features)},{v:'D2',features}]){
  const response=await checkRequest(new Request('https://example.org/api/vision',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}),cloud);
  assert.equal(response.status,400);
 }
 const worker=fs.readFileSync(require.resolve('../public/recognise.js'),'utf8');
 assert.match(worker,/VisualCore\.details\(tokens\)/);
 assert.doesNotMatch(worker,/postMessage\(\{id,feat,cues/);
});
