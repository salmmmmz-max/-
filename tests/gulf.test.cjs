'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
require('../public/gulf.js');
const {reconcile,labels,read,apply}=Gulf;
const model=require('../public/vision/gulf-v6.json');
const base=(tag,o={})=>Object.freeze({tag,first:tag,...o});
function dist(x){
 const other=(1-Object.values(x).reduce((s,x)=>s+x,0))/(labels.length-Object.keys(x).length);
 return Object.fromEntries(labels.map(k=>[k,x[k]??other]));
}
const ctl=dist({control:.96}),p=dist({peel:.84}),m=dist({mold:.83});
const unsure=base('unsure',{first:'stain',second:'peel'});
test('No defect becomes a negative judgement',()=>{
 for(const tag of [...labels.slice(0,-1),'burn','glass','conflict','unsure','gypsum'])assert.equal(reconcile(base(tag),ctl,ctl,false).tag,tag);
});
test('Disagreement preserves the first result',()=>assert.equal(reconcile(unsure,p,m,true).tag,'unsure'));
test('An unsure call needs the detector gate',()=>{
 for(let b of [null,1,{},false,undefined])assert.equal(reconcile(unsure,p,p,b).tag,'unsure');
 assert.equal(reconcile(unsure,p,p,true).tag,'peel');
 assert.equal(reconcile(unsure,p,p,true,{exitMinBy:{peel:.9}}).tag,'unsure');
});
test('Two strong votes can resolve stain vs peel, weak ones cannot',()=>{
 assert.equal(reconcile(base('stain'),p,p,true).rule,'switch-defect');
 const weak=dist({peel:.6,stain:.3});
 assert.equal(reconcile(base('stain'),weak,weak,true).tag,'stain');
});
test('Alerts remain visible',()=>{
 for(const tag of ['burn','glass','retake','socket','window','panel'])assert.equal(reconcile(base(tag),p,p,true).tag,tag);
 const old=base('unsure',{first:'stain',second:'ceiling'});assert.equal(reconcile(old,p,p,true).caution,'ceiling');
 assert.equal(reconcile(base('unsure',{caution:'glass'}),p,p,true).caution,'glass');
 assert.equal(reconcile({...old,caution:'glass'},p,p,true).tag,'unsure');
});
test('No arbitrary output label, missing or malformed probabilities',()=>{
 for(const z of [{...p,peel:NaN},{...p,peel:1},{peel:1,control:0},{...p,thing:0},null])
 assert.equal(reconcile(unsure,z,p,true).rule,'bad-probs');
 assert.equal(reconcile(null,p,p,true).tag,'unsure');
 assert.equal(apply(unsure,null),unsure);
});
test('Production weights and inference are finite and dimensionally consistent',()=>{
 const v=new Array(1536).fill(.1),z=read(v,model);
 for(const output of [z.p,z.q])assert.ok(Math.abs(Object.values(output).reduce((s,a)=>s+a,0)-1)<1e-6);
 assert.equal(typeof z.valid,'boolean');
 assert.throws(()=>read(v.slice(1),model));assert.throws(()=>read(v,{...model,version:'D5'}));
 assert.throws(()=>read(v.fill(Infinity),model));
});
test('Keep guard against water over electrical equipment even when this is only an alternative',()=>{
 for(const second of ['socket','pump','hvac','panel','burn'])assert.equal(reconcile({...unsure,second},p,p,true).tag,'unsure');
});
require('../public/field-guide.js');
require('../public/orders.js');
require('../public/guard.js');
test('Changing a visual description never removes the existing structural alert',()=>{
 for(const tag of ['ceiling','spall'])for(const next of ['peel','pond']){
  const z=dist({[next]:.84}),b=base(tag);
  const scan=apply(b,{p:z,q:z,valid:true});
  assert.equal(scan.tag,next);assert.equal(scan.caution,tag);
  assert.ok(Guard.assessment({scan}).level>=Guard.assessment({scan:b}).level);
  assert.deepEqual(Guard.order({scan}),Guard.order({scan:b}));
  assert.equal(reconcile(base(tag,{caution:'glass'}),z,z,true).tag,tag);
  assert.equal(reconcile(b,z,z,false).tag,tag);
  assert.equal(reconcile(b,z,dist({[next]:.68}),true).tag,tag);
 }
});
test('A spall hint alongside honeycombing survives the work order',()=>{
 const z=dist({spall:.94}),b=base('honeycomb');
 const scan=apply(b,{p:z,q:z,valid:true});
 assert.equal(scan.tag,'honeycomb');assert.equal(scan.caution,'spall');
 assert.deepEqual(Guard.order({scan}),Guard.order({scan:base('spall')}));
 assert.equal(Guard.assessment({scan}).level,1);
});
