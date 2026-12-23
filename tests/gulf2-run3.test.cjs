'use strict';
// Run 3: photos of one named site stay in one fold, whoever took them (Python standard library only).
const test=require('node:test'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process'),path=require('node:path');
const dir=path.join(__dirname,'../training/gulf2/run3'),py=(...a)=>{const r=spawnSync('python3',['-B',...a],{encoding:'utf8',cwd:dir});assert.ifError(r.error);return r};
test('gulf2 run 3: no group and no named site is on two folds, in any seed',()=>{const r=py('folds3.py','--check');assert.equal(r.status,0,r.stdout+r.stderr);assert.match(r.stdout,/on two folds: none/)});
test('gulf2 run 3: two made-up photos of one site by two authors share a fold in every seed, and split without the site',()=>{
 const r=py('-c',`
import json,folds3 as F
rids=[f'p{i}-0' for i in range(60)];photo={r:r[:-2] for r in rids};family={r:('peel','crack','sound')[i%3] for i,r in enumerate(rids)};author={photo[r]:'author '+str(i) for i,r in enumerate(rids)}
sites={'Old mill':['p3','p40'],'Old mill, yard':['p40','p41']};joined=F.join_sites(author,sites);seeds=range(1,41);run=lambda g:[F.folds(rids,{r:g[photo[r]] for r in rids},family,s) for s in seeds]
with_site,without=run(joined),run(author);by={r:joined[photo[r]] for r in rids}
print(json.dumps({'together':all(f['p3-0']==f['p40-0']==f['p41-0'] for f in with_site),'apart':sum(f['p3-0']!=f['p40-0'] for f in without),'crossing':[F.crossing(f,by,sites,photo) for f in with_site if F.crossing(f,by,sites,photo)],'seen':any(F.crossing(f,{r:author[photo[r]] for r in rids},sites,photo) for f in without),'groups':len(set(joined.values()))}))
try:F.join_sites(author,{'x':['p1','nobody']});print('no error')
except ValueError as e:print('refused',e)`);
 assert.equal(r.status,0,r.stderr);const [a,b]=r.stdout.trim().split('\n'),o=JSON.parse(a);assert.equal(o.together,true);assert.ok(o.apart>0);assert.deepEqual(o.crossing,[]);assert.equal(o.seen,true);assert.equal(o.groups,58);assert.match(b,/^refused/);
});
