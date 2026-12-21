'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
require('../public/local-vote.js');
const {localVote}=Neighborhood;
const D=384;
const e=j=>{const v=new Float32Array(D);v[j]=1;return v};
function img(fn){const t=new Float32Array(257*D);
 for(let r=0;r<16;r++)for(let c=0;c<16;c++){
  const v=fn(r,c),o=(r*16+c+1)*D;if(v)for(let j=0;j<v.length;j++)t[o+j]=v[j];}
 return t;}
test('group of four moderate patches beats one extreme outlier with a zero patch',()=>{
 const s=localVote(img((r,c)=>r===0&&c===0?null:r>=4&&r<=5&&c>=4&&c<=5?[.6,.8,0]:r===12&&c===12?[0,0,1]:[1,0,0]),[e(0),e(1),e(2)]);
 assert.ok(s.length===3&&s.every(Number.isFinite)&&s[1]>s[2]);
});
test('multiple prototypes, invalid prototype and malformed tensor',()=>{
 const C=[e(0),[e(1),e(2)],new Float32Array(D)];
 const s=localVote(img((r,c)=>r>=7&&r<=8&&c>=7&&c<=8?[0,0,1]:[1,0,0]),C);
 assert.ok(s[2]===-2&&s[1]>-1&&s.every(Number.isFinite));
 assert.deepEqual(localVote(new Float32Array(5),C),[0,0,0]);
});
