'use strict';
// Runs the Python tests of the training report (standard library only), so that CI covers them.
const test=require('node:test'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process'),path=require('node:path');
test('gulf2 run 1: scoring rule, photo sources and published tables',()=>{
 const r=spawnSync('python3',['-B',path.join(__dirname,'../training/gulf2/run1/test_rules.py')],{encoding:'utf8'});
 assert.ifError(r.error);
 assert.equal(r.status,0,r.stderr);
});
