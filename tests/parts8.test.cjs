const assert=require('node:assert/strict'),test=require('node:test'),crypto=require('node:crypto');
require('../public/parts8.js');
const sha=v=>crypto.createHash('sha256').update(v).digest('hex');
const whole=Uint8Array.from({length:10},(_,i)=>i+1),urls=[0,1,2];
const ok=[whole.slice(0,3),whole.slice(3,8),whole.slice(8)];
const mock=(t,table=ok)=>t.mock.method(globalThis,'fetch',async i=>{
 const r=table[i];if(r==='netfail')throw TypeError('network');
 return r instanceof Uint8Array?new Response(r):new Response(null,{status:r});
});
test('D8 collects ordered, variable size parts into a verified buffer',async t=>{
 mock(t);assert.deepEqual(await loadParts(urls,[3,5,2],sha(whole)),whole);
 assert.deepEqual(await loadParts(urls,10),whole);
});
test('D8 refuses short, long and swapped lengths',async t=>{
 mock(t);await assert.rejects(loadParts(urls,11),/short/);
 await assert.rejects(loadParts(urls,9),/overflow/);
 await assert.rejects(loadParts(urls,[3,4,3]),/part 1: length/);
});
test('D8 refuses a corrupted part of the correct size',async t=>{
 mock(t,[ok[0],Uint8Array.of(4,5,0,7,8),ok[2]]);
 await assert.rejects(loadParts(urls,10,sha(whole)),/digest mismatch/);
});
test('D8 can report a missing part or disconnected network',async t=>{
 const a=[ok[0],404,'netfail'];mock(t,a);
 await assert.rejects(loadParts(urls,10),/part 1: HTTP 404/);
 a[1]=ok[1];await assert.rejects(loadParts(urls,10),/part 2: fetch failed/);
});
