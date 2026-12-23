'use strict';
// Run 4: the inputs must be complete before anything is trained, and the table comes from the stored answers (Python standard library only).
const test=require('node:test'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process'),path=require('node:path'),fs=require('node:fs');
const root=path.join(__dirname,'../training/gulf2'),dir=path.join(root,'run4'),py=(...a)=>{const r=spawnSync('python3',['-B',...a],{encoding:'utf8',cwd:dir});assert.ifError(r.error);return r},json=(...p)=>JSON.parse(fs.readFileSync(path.join(root,...p),'utf8'));
test('gulf2 run 4: the table matches the stored answers',()=>{const r=py('report4.py','--check');assert.equal(r.status,0,r.stdout+r.stderr)});
test('gulf2 run 4: one answer and the 8 planned views per region, or an error',()=>{
 const r=py('-c',`
import copy,json,lists4 as T
region={'rid':'made-up-0','photo':'made-up','box':[.1,.1,.8,.8]};R={'made-up-0':region};V=T.Q.views(region);A=[{'rid':'made-up-0'}];N=T.NUMBERS*8
def run(v,a,n):
    try:T.complete(v,a,R,n);return None
    except ValueError as e:return str(e)
moved=copy.deepcopy(V);moved[3]['box'][0]+=.01
print(json.dumps({'complete':run(V,A,N),'two answers':run(V,A*2,N),'one view':run(V[:1],A,T.NUMBERS),'no answer':run(V,[],N),'unknown answer':run(V,A+[{'rid':'other-0'}],N),'view twice':run(V+V[:1],A,N+T.NUMBERS),'view twice for a missing one':run(V[:7]+V[:1],A,N),'other box':run(moved,A,N),'numbers missing':run(V,A,N-1),'one view of numbers missing':run(V,A,N-T.NUMBERS)}))`);
 assert.equal(r.status,0,r.stderr);const o=JSON.parse(r.stdout);assert.equal(o.complete,null);
 for(const [k,m] of Object.entries({'two answers':/more than one answer/,'one view':/missing or unknown/,'no answer':/without an answer/,'unknown answer':/without a region/,'view twice':/there twice/,'view twice for a missing one':/there twice/,'other box':/differ from this script/,'numbers missing':/numbers for 8 views/,'one view of numbers missing':/numbers for 8 views/}))assert.match(String(o[k]),m,k);
});
test('gulf2 run 4: the stored answers hold every region once, and no photographer of the walls is in another group',()=>{
 const c=json('run4','cv.json'),plan=json('run4','plan.json'),walls=fs.readFileSync(path.join(root,'walls/regions.jsonl'),'utf8').trim().split('\n').map(JSON.parse).filter(r=>r.use),at=new Map(c.rid.map((r,i)=>[r,c.groups[i]]));
 assert.equal(at.size,c.rid.length);assert.equal(c.rid.length,1226);assert.equal(walls.length,160);assert.deepEqual(c.fold_seeds,plan.folds.seeds);
 for(const w of walls)assert.equal(at.get(w.rid),'wall:'+w.author_key);
 const of=new Set(walls.map(w=>w.rid));for(const [r,g] of at)assert.equal(g.startsWith('wall:'),of.has(r),r);
});
test('gulf2 run 4: only the seven rows of the plan differ from the shipped weights',()=>{
 const a=JSON.parse(fs.readFileSync(path.join(__dirname,'../public/vision/field10.json'),'utf8')),b=json('run4','field10-run4.json'),rows=json('run4','plan.json');assert.deepEqual(b.labels,a.labels);
 const changed=a.labels.filter((l,i)=>JSON.stringify([a.W[i],a.b[i]])!==JSON.stringify([b.W[i],b.b[i]]));assert.deepEqual(changed.slice().sort(),json('run3','plan.json').rows.slice().sort());assert.ok(!changed.includes('honeycomb'));assert.match(rows.candidate,/stays outside the app/);
});
