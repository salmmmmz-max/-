const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),path=require('node:path');
for(const file of ['visual-core','field7','fusion8','field-guide','guard','orders','expert','lessons'])require('../public/'+file+'.js');
const model=require('../public/vision/fusion8.json');
const {protect,labels,read,apply}=Fusion8;
const X=(tag,o={})=>Object.freeze({tag,first:tag,second:null,caution:null,...o});
const alpha=k=>Object.fromEntries(labels.map(t=>[t,k===t?1:-1]));
const vote=k=>({main:alpha(k),aux:alpha(k)});
const keeps=(o,p)=>assert.equal(protect(o,p),o);
test('Explicit field labels, danger and image-quality gates come first',()=>{
 for(const o of [X('burn'),X('ceiling'),X('glass'),X('retake'),X('crack',{manual:'mold'}),X('peel',{danger:true})]){
  keeps(o,X('stain'));assert.equal(apply(o,vote('mold')),o);
 }
});
test('Structural risk persists in the only permitted switch from spall',()=>{
 keeps(X('spall'),X('peel',{caution:'spall'}));
 keeps(X('spall'),X('honeycomb'));
 const proposed=X('honeycomb',{caution:'spall'});
 assert.equal(protect(X('spall'),proposed),proposed);
 const old=X('spall',{second:'honeycomb'}),z=apply(old,vote('honeycomb'));
 assert.equal(z.tag,'honeycomb');assert.equal(z.caution,'spall');
 assert.equal(Guard.order({scan:z}).task,Guard.order({scan:old}).task);
});
test('Every uncertainty slot preserves each previous hazard',()=>{
 for(const key of ['burn','glass','spall','ceiling']){
  for(const where of ['first','second','caution','review']){
   for(const tag of ['conflict','unsure']){
    keeps(X(tag,{[where]:key}),X('peel'));
   }
  }
 }
});
test('Water toggled after the photo retains the electrical referral',()=>{
 for(const key of ['socket','panel','burn','pump','hvac']){
  for(const where of ['first','second','caution','review'])keeps(X('stain',{[where]:key}),X('mold'));
 }
});
test('Reject incomplete weights, feature corruption and invalid auxiliary scores',()=>{
 const x=new Float32Array(1536),u=new Float32Array(512).fill(1);
 const z=read(x,u,model);assert.deepEqual(Object.keys(z.main),labels);
 assert.throws(()=>read(x,u,{...model,encoder:'wrong'}));assert.throws(()=>read(x,u.slice(1),model));
 assert.throws(()=>read(x,new Float32Array(512),model));u[0]=NaN;assert.throws(()=>read(x,u,model));
 const b=X('crack'),v=vote('stain');v.aux.mold=Infinity;
 assert.equal(apply(b,v),b);assert.equal(apply(b,null),b);
});
test('Control evidence means uncertainty, never a clean bill of health',()=>{
 const b=X('crack',{second:'tile'});
 assert.equal(apply(b,vote('control')).tag,'unsure');
 for(const k of ['ceiling','burn','glass','spall'])assert.equal(apply(X(k),vote('control')).tag,k);
});
test('Region moves with an existing visual cue without changing its box',()=>{
 const box={x:.1,y:.3,w:.2,h:.4},b=X('unsure',{first:'stain',second:'mold',findings:[{key:'mold',box}]});
 const r=apply(b,vote('mold'));
 assert.equal(r.tag,'mold');assert.equal(r.second,'stain');assert.deepEqual(r.findings[0].box,box);
 assert.equal(Lessons.valid(r),true);assert.equal(b.tag,'unsure');
});
test('Paired risk never drops across all two-candidate combinations',()=>{
 const keys=VisualCore.LABELS;
 for(const first of keys)for(const second of keys)for(const tag of [first,'unsure']){
  const old=X(tag,{first,second});
  for(const c of labels){
   const r=apply(old,vote(c));
   for(const wet of [false,true]){
    const level=s=>Guard.assessment({scan:{...s,activeWater:wet}}).level;
    assert.ok(level(r)>=level(old),JSON.stringify([old,c,r]));
   }
  }
 }
});
test('All deployed CLIP pieces match the assembled model, byte for byte',()=>{
 const hash=require('node:crypto').createHash('sha256');let size=0;
 for(let i=0;i<11;i++){
  const data=fs.readFileSync(path.join(__dirname,'../public/vision/clip8.q.'+i));
  size+=data.length;hash.update(data);
 }
 assert.equal(size,89117001);
 assert.equal(hash.digest('hex'),'583fd1110a514667812fee7d684952aaf82a99b959760c8d7dca7e0ab9839299');
});
test('D8 review alert routes an unedited draft even with another title',()=>{
 for(const hazard of ['spall','ceiling','burn','glass']){
  const s={tag:'stain',first:'stain',caution:hazard,version:'D8'};
  assert.equal(Guard.order({scan:s}).task,Orders.get({tag:hazard}).task);
  assert.equal(Guard.order({scan:{...s,danger:true}}).task,Orders.get({danger:true}).task);
 }
});
