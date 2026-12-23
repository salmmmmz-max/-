'use strict';
// The path for testing weights on private site photos (Python standard library only, made-up files).
const test=require('node:test'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process'),path=require('node:path');
test('gulf2 own photos: lock, privacy and report',()=>{
 const r=spawnSync('python3',['-B',path.join(__dirname,'../training/gulf2/own/test_own.py')],{encoding:'utf8'});
 assert.ifError(r.error);
 assert.equal(r.status,0,r.stderr);
});
