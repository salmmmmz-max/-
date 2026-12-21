'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
require('../public/visual-core.js');
const V=globalThis.VisualCore;
const wide=a=>a.concat(Array(V.LABELS.length-a.length).fill(0));
const a=wide([.7,.1,.1,.05,.05]),b=wide([.19,.65,.1,.04,.02]);
const weak=wide([.54,.38,.04,.02,.02]);
const base=path.join(__dirname,'../public');
test('the two readers need the same top label and both margins',()=>{
 assert.equal(V.combine(a,b).tag,'conflict');
 assert.equal(V.combine(a,weak).tag,'unsure');
 assert.equal(V.combine(weak,a).tag,'unsure');
 assert.equal(V.combine(a,a).tag,'crack');
 assert.equal(V.combine(a).tag,'crack');
 assert.equal(V.combine(a,a,'dark').tag,'retake');
 assert.equal(V.combine(wide([.03,.07,.08,.08,.74])).tag,'other');
 assert.throws(()=>V.rank([.1,.1,.1,.1,.1]));
 assert.throws(()=>V.rank([.3,null,.2,.4,.1]));
});
test('quality guard refuses tiny and empty images',()=>{
 assert.equal(V.quality(new Uint8ClampedArray(16).fill(129),101),'empty');
 assert.equal(V.quality(new Uint8ClampedArray(16),300),'dark');
 assert.equal(V.quality(new Uint8ClampedArray(16),80),'small');
 assert.equal(V.quality([55,55,55,255,128,128,128,255],200),'');
});
test('bundled model and worker have all assets to run without network',()=>{
 const sw=fs.readFileSync(path.join(base,'sw.js'),'utf8');
 let size=0;
 for(const name of fs.readdirSync(path.join(base,'vision'))){
  if(name.endsWith('.txt'))continue;
  assert.ok(sw.includes(name));
  if(name.startsWith('dino.'))size+=fs.statSync(path.join(base,'vision',name)).size;
 }
 assert.equal(size,24451943);
 for(const name of fs.readdirSync(base).filter(x=>/\.(js|css|ttf)$/.test(x)&&x!=='sw.js'))assert.ok(sw.includes(name));
 assert.ok(!fs.existsSync(path.join(base,'test-bench')));
});
const post=(obj,kind='application/json')=>new Request('https://example.org/api/vision',{method:'POST',headers:{'Content-Type':kind},body:JSON.stringify(obj)});
const cloud=require('../app/api/vision/cloud.json');
test('remote rejects extra data, images, invalid or oversized representations',async()=>{
 const {checkRequest}=await import('../app/api/vision/score.mjs');
 const vec=Array(768).fill(1/Math.sqrt(384));
 for(const q of [{v:'D3',features:vec,site:'private'},{v:'D3',features:[]},{v:'D3',features:Array(768).fill(0)},{v:'D3',features:[null,...vec.slice(1)]},{v:'D0',features:vec}]){
  const r=await checkRequest(post(q),cloud);
  assert.equal(r.status,400);
 }
 assert.equal((await checkRequest(post('jpeg','image/jpeg'),cloud)).status,415);
 assert.equal((await checkRequest(post('x'.repeat(24000)),cloud)).status,413);
});
test('local and remote both process normalized visual features',async()=>{
 const {checkRequest}=await import('../app/api/vision/score.mjs');
 const tokens=new Float32Array(257*384).fill(.5);
 const features=V.unpack(tokens);
 assert.equal(features.length,768);
 assert.throws(()=>V.unpack(tokens.slice(1)));
 assert.doesNotThrow(()=>V.rank(V.local(features,require('../public/vision/field-v3.json'),V.details(tokens))));
 const r=await checkRequest(post({features,v:'D3'}),cloud);
 assert.equal(r.status,200);
 assert.equal(r.headers.get('cache-control'),'private, no-store');
 const body=await r.json();
 assert.equal(body.v,'K3');
 assert.doesNotThrow(()=>V.rank(body.scores));
 assert.deepEqual(Object.keys(body).sort(),['scores','v']);
});
