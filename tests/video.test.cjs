'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
require('../public/video.js');
test('Bounded sample midpoints span the clip without seeking past the end',()=>{
 for(const d of [NaN,Infinity,0,-1,61])assert.deepEqual(Clips.times(d),[]);
 for(const d of [.25,1,3,8.5,60]){
  const t=Clips.times(d);
  assert.ok(t.length>0&&t.length<=15&&t.every((v,i)=>v>0&&v<d&&(!i||v>t[i-1])));
  assert.ok(Math.abs(t[0]+t.at(-1)-d)<1e-6);
 }
});
test('Each frame retains its own photo, timestamp and result, including unreadable frames',async()=>{
 const shots=['A','B','C','D'].map((pic,i)=>({pic,t:i+.4}));
 const ctrl=new AbortController(),seen=[];
 const rows=await Clips.analyse(shots,ctrl.signal,()=>{},async pic=>{
  seen.push(pic);if(pic==='B')throw Error();if(pic==='C')return {reason:'dark'};
  return {result:{tag:pic==='A'?'burn':'glass'}};
 });
 assert.deepEqual(seen,['A','B','C','D']);assert.deepEqual(rows.map(o=>o.scan.tag),['burn','error','retake','glass']);
 assert.deepEqual(rows.map(({t,pic})=>({t,pic})),shots);
});
test('A stopped clip cannot deliver a stale diagnosis or analyze later frames',async()=>{
 const ctrl=new AbortController(),seen=[];
 await assert.rejects(Clips.analyse([{pic:'A'},{pic:'B'}],ctrl.signal,()=>{},async pic=>{
  seen.push(pic);ctrl.abort();return {result:{tag:'burn'}};
 }),/cancel/);
 assert.deepEqual(seen,['A']);
});
