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
