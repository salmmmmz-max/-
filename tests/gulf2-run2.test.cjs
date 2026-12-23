'use strict';
// The lock of training run 2: the split rebuilds from the published lists, and nothing is shared between training and test (Python standard library only).
const test=require('node:test'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process'),path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const py=(...a)=>{const r=spawnSync('python3',['-B',path.join(__dirname,'../training/gulf2/run2',a[0]),...a.slice(1)],{encoding:'utf8'});assert.ifError(r.error);return r};
test('gulf2 run 2: the locked split has not changed',()=>{const r=py('lock2.py','--check');assert.equal(r.status,0,r.stdout+r.stderr)});
test('gulf2 run 2: no photo, author, camera position or scene on both sides',()=>{const r=py('check2.py');assert.equal(r.status,0,r.stdout+r.stderr);assert.doesNotMatch(r.stdout,/^BROKEN/m)});
test('gulf2 run 2: the published tables come from the stored answers of the frozen candidate',()=>{const r=py('report2.py','--check');assert.equal(r.status,0,r.stdout+r.stderr)});
test('gulf2 run 2: the regions of a site named on both sides do not change the verdict of either run',()=>{const r=py('same_site.py');assert.equal(r.status,0,r.stdout+r.stderr);assert.equal((r.stdout.match(/rule points that change: none \| candidate passes: False/g)||[]).length,2,r.stdout)});
test('gulf2: the stored reports can be checked without the two candidate files, a swapped candidate is refused',()=>{
 const from=path.join(__dirname,'../training/gulf2'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'gulf2-')),two=path.join(dir,'run2/field10-run2.json');
 const run=(...a)=>{const r=spawnSync('python3',['-B',path.join(dir,a[0]),...a.slice(1)],{encoding:'utf8'});assert.ifError(r.error);return r};
 try{
  fs.cpSync(from,dir,{recursive:true,filter:f=>!/field10-run[12]\.json$/.test(f)});
  for(const a of [['run1/report.py','--check'],['run2/report2.py','--check'],['run2/same_site.py'],['run2/lock2.py','--check'],['run2/check2.py']]){const r=run(...a);assert.equal(r.status,0,a.join(' ')+r.stdout+r.stderr)}
  let r=run('run2/report2.py','--store','a.jsonl','b.jsonl',path.join(__dirname,'../public/vision/field10.json'),two);assert.notEqual(r.status,0);
  fs.writeFileSync(two,'{}');r=run('run2/report2.py','--check');assert.notEqual(r.status,0);assert.match(r.stderr,/not the candidate that was frozen/);
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});
