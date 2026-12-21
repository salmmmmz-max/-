'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
require('../public/field-vote.js');
const {confirmation}=FieldVote;
const fz=o=>Object.freeze({...o});
const v=(n,set={})=>{const a=new Float32Array(n);for(const k in set)a[k]=set[k];return a};
const cal=(cut,extra={})=>({coef:v(1536,{0:1,768:1}),bias:0,cut,...extra});
const B=fz({tag:'unsure',first:'burn',second:'socket',caution:null,kept:'next'});
const P=fz({tag:'burn',first:'burn',second:'socket',caution:null,kept:'next'});
const X=v(768,{0:.25}),C=v(768,{0:.25});
test('Unchanged, previously confirmed and non-defect calls pass unchanged',()=>{
 assert.equal(confirmation(fz({tag:'socket'}),fz({tag:'socket',first:'socket'}),null,null,null).gate,'skipped');
 assert.equal(confirmation(fz({tag:'burn'}),fz({tag:'burn',kept:'base'}),null,null,null).kept,'base');
 const r=confirmation(B,fz({tag:'socket',caution:'burn'}),[NaN],null,null);
 assert.equal(r.gate,'skipped');assert.equal(r.caution,'burn');
});
test('Admit at the boundary, preserve the old signal just below',()=>{
 assert.equal(confirmation(B,P,X,C,cal(.5)).tag,'burn');
 const r=confirmation(B,P,X,C,cal(.5000001));
 assert.equal(r.tag,'unsure');assert.equal(r.gate,'rejected');assert.equal(r.suppressed,'burn');
 assert.equal(r.first,'burn');
});
test('Reject a new visible defect without supporting evidence even for noncritical defects',()=>{
 for(const k of ['pond','honeycomb','corrosion','efflorescence','stain','mold','crack','brokenTile','peel','asphalt']){
  assert.equal(confirmation({tag:'unsure'},{tag:k},X,C,cal(1)).gate,'rejected');
 }
});
test('Reject nonfinite vectors, malformed calibration, wrong length and overflow',()=>{
 for(const [x,c] of [[v(768,{5:NaN}),cal(0)],[X,cal(0,{coef:v(10)})],[X,cal(0,{bias:Infinity})],[X,cal('0.5')],[v(768,{0:2}),cal(0,{coef:new Array(1536).fill(1e308)})]]){
  const r=confirmation(B,P,x,C,c);assert.equal(r.gate,'invalid');assert.equal(r.tag,'unsure');
 }
});
