'use strict';
// The Gulf walls test: the lock rebuilds from the published list, shares nobody with the training photos, and the tables come from the stored answers (Python standard library only).
const test=require('node:test'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process'),path=require('node:path'),fs=require('node:fs');
const dir=path.join(__dirname,'../training/gulf2/walls'),py=(...a)=>{const r=spawnSync('python3',['-B',path.join(dir,a[0]),...a.slice(1)],{encoding:'utf8'});assert.ifError(r.error);return r};
const rows=()=>fs.readFileSync(path.join(dir,'regions.jsonl'),'utf8').trim().split('\n').map(JSON.parse);
test('gulf2 walls: the locked list has not changed and shares no photo and no author with runs 1 and 2',()=>{const r=py('lock_walls.py','--check');assert.equal(r.status,0,r.stdout+r.stderr)});
test('gulf2 walls: the tables come from the stored answers of the locked weights',()=>{const r=py('report_walls.py','--check');assert.equal(r.status,0,r.stdout+r.stderr)});
test('gulf2 walls: open licences only, coordinates rounded, no face, no picture in the repository',()=>{
 const L=rows(),open=new Set(['CC0 1.0','CC BY 4.0','CC BY-SA 4.0']);assert.ok(L.length>100);
 for(const r of L){assert.ok(open.has(r.licence),r.rid);for(const k of ['lon','lat'])assert.equal(r[k],Math.round(r[k]*10)/10,r.rid);assert.ok(!Object.keys(r).some(k=>k.startsWith('_')),r.rid)}
 assert.deepEqual(fs.readdirSync(dir).filter(f=>/\.(jpe?g|png|webp|npz|f32)$/i.test(f)),[]);
});
test('gulf2 walls: two runs of the shipped weights must give one answer per region, equal totals are not enough',()=>{
 const r=spawnSync('python3',['-B','-c',`
import copy,json,report_walls as T
R=T.R;real=R.read_answers;rows=R.regions_of(R.load('regions.jsonl'),R.locked(R.lock_file()),'regions.jsonl')
def run(change):
    def read(p,lock):
        head,A=real(p,lock);A=copy.deepcopy(A)
        if p.endswith('answers.run2.jsonl'):change(A)
        return head,A
    R.read_answers=read
    try:return [T.build()['run2']['class']['peel']['old'],None]
    except ValueError as e:return [None,str(e)]
    finally:R.read_answers=real
A=real(T.path('answers.run2.jsonl'),R.lock_file())[1];peel=[r for r in sorted(A) if rows[r]['family']=='peel' and rows[r]['country']=='Oman'];ok=[r for r in peel if R.right('peel',A[r]['old']['tag'])];no=[r for r in peel if r not in ok]
def swap(A):A[ok[0]]['old'],A[no[0]]['old']=A[no[0]]['old'],A[ok[0]]['old']
def slower(A):
    for t in A.values():t['old']['ms']+=1
def rule(A):A[ok[0]]['old']['rule']='made up'
hits=lambda A:sum(R.right('peel',A[r]['old']['tag']) for r in peel);B=copy.deepcopy(A);swap(B)
print(json.dumps({'same totals':hits(A)==hits(B),'as stored':run(lambda A:None),'only the time':run(slower),'swapped':run(swap),'other rule':run(rule)}))
# the example of the review: 25 peeling and 20 sound regions, 10 of 25 right in both runs, 20 of 25 answers differ
said=lambda right:{f'p{i}':{'old':{'tag':'peel' if i in right else 'sound'},'new':{'tag':'peel' if i<16 else 'sound'}} for i in range(25)}|{f's{i}':{'old':{'tag':'sound'},'new':{'tag':'sound'}} for i in range(20)}
a,b=said(range(10)),said(range(15,25));T.same_baseline(a,said(range(10)))
try:T.same_baseline(a,b);print('no error')
except ValueError as e:print('refused',e)
c=dict(b);c.pop('p0')
try:T.same_baseline(b,c);print('no error')
except ValueError as e:print('refused',e)`],{encoding:'utf8',cwd:dir});
 assert.equal(r.status,0,r.stderr);const [a,b,c]=r.stdout.trim().split('\n'),o=JSON.parse(a);assert.equal(o['same totals'],true);assert.equal(o['as stored'][1],null);assert.deepEqual(o['only the time'],o['as stored']);
 for(const [k,n] of [['swapped',2],['other rule',1]])assert.match(String(o[k][1]),new RegExp(`two different answers for ${n} regions`));
 assert.match(b,/^refused .* for 20 regions/);assert.match(c,/^refused .* for 1 regions: \['p0'\]/);
});
