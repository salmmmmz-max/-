#!/usr/bin/env node
'use strict';
// The app's last two steps (Field10.apply, Field10.doubt) in Node, on answers saved by app.cjs, with other head scores.
//   node replay.cjs <public> <answers.jsonl> <scores.json> <out.json>
// scores.json: {name:[[15 numbers per answer]]}   out.json: {app:[tag], name:[[tag,first,rule]]}
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const [root,answers,scores,out]=process.argv.slice(2),ctx=vm.createContext({console,setTimeout,clearTimeout,Intl,atob,btoa,structuredClone});
for(const f of 'visual-core.js expert.js lessons.js fusion8.js pairs9.js decision9.js detail91.js anchor10.js scout10.js field7.js field10.js gulf.js field-vote.js vision-client.js'.split(' '))
 vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),ctx,{filename:f});
const {Field10,Fusion8}=ctx,A=fs.readFileSync(answers,'utf8').trim().split('\n').map(l=>JSON.parse(l)),S=JSON.parse(fs.readFileSync(scores)),R={app:A.map(a=>a.tag)};
for(const [name,m] of Object.entries(S))R[name]=A.map((a,i)=>{
 if(!a.replay)return [a.tag,a.first,a.rule];               // no head answer (retake or reduced mode): the head cannot change it
 const v=Object.fromEntries(Fusion8.labels.map((k,j)=>[k,m[i][j]])),r=Field10.doubt(Field10.apply(structuredClone(a.replay.d91),v),v,a.replay.maps);
 return [r.tag,r.first||null,r.rule||null];
});
fs.writeFileSync(out,JSON.stringify(R));
