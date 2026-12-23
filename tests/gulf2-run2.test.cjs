'use strict';
// The lock of training run 2: the split rebuilds from the published lists, and nothing is shared between training and test (Python standard library only).
const test=require('node:test'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process'),path=require('node:path');
const py=(...a)=>{const r=spawnSync('python3',['-B',path.join(__dirname,'../training/gulf2/run2',a[0]),...a.slice(1)],{encoding:'utf8'});assert.ifError(r.error);return r};
test('gulf2 run 2: the locked split has not changed',()=>{const r=py('lock2.py','--check');assert.equal(r.status,0,r.stdout+r.stderr)});
test('gulf2 run 2: no photo, author, camera position or scene on both sides',()=>{const r=py('check2.py');assert.equal(r.status,0,r.stdout+r.stderr);assert.doesNotMatch(r.stdout,/^BROKEN/m)});
test('gulf2 run 2: the published tables come from the stored answers of the frozen candidate',()=>{const r=py('report2.py','--check');assert.equal(r.status,0,r.stdout+r.stderr)});
test('gulf2 run 2: the regions of a site named on both sides do not change the verdict of either run',()=>{const r=py('same_site.py');assert.equal(r.status,0,r.stdout+r.stderr);assert.equal((r.stdout.match(/rule points that change: none \| candidate passes: False/g)||[]).length,2,r.stdout)});
