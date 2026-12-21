'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
for(const k of ['visual-core','field-guide','orders','guard','expert','local-vote','field-vote'])require('../public/'+k+'.js');
const {retainRisk,select,evaluate}=FieldVote;
const model=require('../public/vision/field-v5.json');
const f=o=>Object.freeze({...o});
const pick=(tag,second)=>f({tag,first:tag,second});
const evidence=(tag='peel',value=.92,strength=.91)=>({...pick(tag,'crack'),value,strength});
test('Retain hidden critical alternative on a newly resolved reading',()=>{
 const base=f({tag:'unsure',first:'burn',second:'socket'});
 const x=retainRisk(base,pick('socket','switch'));
 assert.deepEqual(x,{tag:'socket',first:'socket',second:'switch',caution:'burn',kept:'next'});
 assert.equal(retainRisk(base,pick('socket','burn')).caution,'burn');
 assert.equal(retainRisk(base,{tag:'conflict',first:'socket',second:'burn'}).caution,null);
});
test('Definite risk survives routine or uncertain alternatives',()=>{
 for(const tag of ['burn','glass','ceiling','spall']){
  const base=pick(tag,'window');
  for(const alt of ['window','tile','unsure','conflict'])assert.equal(retainRisk(base,pick(alt,'glass')).tag,tag);
 }
});
test('Agreement, different critical signs and invalid readings',()=>{
 assert.deepEqual(retainRisk(pick('spall','crack'),pick('spall','ceiling')),
  {tag:'spall',first:'spall',second:'ceiling',caution:null,kept:'next'});
 assert.equal(retainRisk(pick('burn','socket'),pick('glass','window')).caution,'burn');
 assert.equal(retainRisk(pick('burn','socket'),null).kept,'base');
 assert.equal(retainRisk(undefined,{}).tag,'unsure');
});
test('Do not divert specialist and off-topic cases without strong evidence',()=>{
 for(const tag of ['burn','glass','socket','window','retake']){
  const base=pick(tag,'other');assert.equal(select(base,evidence()),base);
 }
 const base=pick('tile','other');
 for(const alt of [null,evidence('crack',NaN),evidence('crack',.899),evidence('crack',.95,.67)])assert.equal(select(base,alt),base);
 assert.equal(select(base,evidence()).tag,'peel');
});
test('Unresolved sign needs both group and class support',()=>{
 const base=f({tag:'unsure',first:'stain',second:'spall'});
 assert.equal(select(base,evidence('peel',.6799)).tag,'unsure');
 assert.equal(select(base,evidence('peel',.8,.49)).tag,'unsure');
 const out=select(base,evidence('peel',.68,.5));
 assert.equal(out.caution,'spall');assert.equal(out.tag,'peel');
 assert.equal(Guard.assessment({scan:out}).level,1);
 assert.equal(Guard.assessment({scan:{...pick('tile','other'),whole:out}}).level,1);
});
test('Old signal with water is retained in dispatch and remote review',()=>{
 const result={tag:'stain',first:'stain',second:'mold',caution:'burn',activeWater:true};
 assert.equal(Guard.assessment({scan:result}).level,2);
 const remote=VisualCore.LABELS.map(k=>Number(k==='peel'));
 const x=Expert.verdict(remote,{result},remote);assert.equal(x.review,'peel');assert.equal(x.caution,'burn');
});
test('Published heads have complete dimensions and exactly the twelve target signs',()=>{
 const names=model.targets.map(i=>VisualCore.LABELS[i]);
 assert.deepEqual(names,['crack','stain','mold','peel','asphalt','brokenTile','ceiling','corrosion','efflorescence','honeycomb','pond','spall']);
 for(const [m,h,w] of [[model.wide,38,768],[model.details,12,1536],[model.centers.flat(),48,384]]){
  assert.equal(m.length,h);assert.ok(m.every(a=>a.length===w&&a.every(Number.isFinite)));
 }
 const scores=VisualCore.LABELS.map(k=>k==='stain'?1:0);
 const x=evaluate(scores,new Array(768).fill(0),new Float64Array(768),new Float32Array(384*257),{...model,bias:VisualCore.LABELS.map(k=>k==="stain"?12:0)});
 assert.ok(x&&names.includes(x.tag)&&Number.isFinite(x.value));
});
test('New code, models and shell are covered by offline caching',()=>{
 const shell=readFileSync(__dirname+'/../public/sw.js','utf8');
 const page=readFileSync(__dirname+'/../public/notebook.html','utf8');
 for(const k of ['local-vote.js','field-vote.js','field-v5.json','specialists-v4.json'])assert.ok(shell.includes(k));
 assert.ok(page.includes('field-vote.js'));
});

