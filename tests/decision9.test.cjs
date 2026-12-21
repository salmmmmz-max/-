const assert=require('node:assert/strict'),test=require('node:test');
for(const f of ['visual-core','field7','fusion8','field-guide','guard','orders','pairs9','decision9','lessons'])require('../public/'+f+'.js')
const {addSecond}=Pairs9;
const A={x:.1,y:.1,w:.4,h:.4},B={x:.3,y:.3,w:.4,h:.4};
const S=(tag,o={})=>Object.freeze({tag,first:tag,second:null,caution:null,findings:[{key:tag,box:A,risk:false,status:'matches-tag',review:false}],...o});
const V=(key,p=.7,threshold=.5)=>({key,p,threshold}),M=(key,box=B,value=.8,low=.4)=>({key,box,value,low});
// Claude's five fixtures, adapted to node:test.
test('Secondary evidence leaves the rest of the record unchanged',()=>{
 const s=S('stain'),r=addSecond(s,[V('peel')],[M('peel')]);
 assert.equal(r.findings.length,2);
 assert.deepEqual(r.findings[1],{key:'peel',box:B,risk:false,status:'suspected',review:true});
 const {findings:x,...a}=r,{findings:y,...b}=s;assert.deepEqual(a,b);assert.equal(y.length,1);
});
test('Only compatible and noncritical second findings are eligible',()=>{
 for(const [tag,k]of [['stain','spall'],['honeycomb','spall'],['spall','honeycomb'],['stain','corrosion'],['peel','ceiling'],['corrosion','glass']]){
  const s=S(tag);assert.equal(addSecond(s,[V(k,.99)],[M(k)]),s)
 }
 assert.equal(addSecond(S('spall'),[V('corrosion')],[M('corrosion')]).findings[1].key,'corrosion')
});
test('Near-identical boxes rejected, partial overlap allowed',()=>{
 const s=S('stain');assert.equal(addSecond(s,[V('peel')],[M('peel',{...A})]),s);
 assert.equal(addSecond(s,[V('peel')],[M('peel',B)]).findings.length,2)
});
test('Reject damaged evidence and low spatial vote',()=>{
 const s=S('stain');
 for(const [v,m] of [[V('peel',.4),M('peel')],[V('peel'),M('peel',B,.3)],[V('peel'),M('peel',{x:.8,y:0,w:.3,h:.2})],[V('peel'),M('peel',{x:0,y:0,w:0,h:.2})],[V('peel',NaN),M('peel')],[V('peel'),M('mold')],[V('peel',1,0),M('peel')]])assert.equal(addSecond(s,[v],[m]),s)
});
test('Respect manual input, caps, uniqueness and keep the strongest only',()=>{
 for(const o of [{manual:true},{retake:true},{danger:true},{tag:'unsure'},{tag:'conflict'},{findings:[1,2,3].map(key=>({key,box:A}))},{findings:[{key:'peel',box:A}]}]){
  const s=S('stain',o);assert.equal(addSecond(s,[V('peel')],[M('peel')]),s)
 }
 const r=addSecond(S('stain'),[V('peel',.6),V('mold',.9)],[M('peel'),M('mold')]);
 assert.deepEqual(r.findings.map(f=>f.key),['stain','mold'])
});
const vote=k=>{const v=Object.fromEntries(Fusion8.labels.map(t=>[t,t===k?2:-2]));return {v,a:v,p:Object.fromEntries(Decision9.keys.map(t=>[t,-5]))}}
test('D9 never lowers any first or second hazard including wet electrical alternatives',()=>{
 for(const first of VisualCore.LABELS)for(const second of VisualCore.LABELS)for(const tag of [first,'unsure']){
  const b={tag,first,second,version:'D9'};
  for(const k of ['peel','stain','control','spall','honeycomb']){
   const r=Decision9.apply(b,vote(k),{maps:[]});
   for(const activeWater of [false,true]){
    const f=s=>Guard.assessment({scan:{...s,activeWater}}).level;
    assert.ok(f(r)>=f(b),JSON.stringify({b,r}));
   }
  }
 }
});
test('Missing or inconsistent scores retain the old result',()=>{
 const b=S('peel');for(const z of [null,{},vote('mold')]){
  if(z?.p)z.p.crack=NaN;
  assert.equal(Decision9.apply(b,z,{maps:[]}),b)
 }
});
test('D9 control votes cannot certify safety or remove a review cue',()=>{
 const b=S('crack',{caution:'spall',version:'D9'}),scan=Decision9.apply(b,vote('control'),{maps:[]});
 assert.equal(scan,b);assert.equal(Guard.order({scan}).task,Orders.get({tag:'spall'}).task)
});
test('D9 weight shapes, normalized input and nonfinite scores',()=>{
 const h=require('../public/vision/decision9.json'),x=Array(1536).fill(.04),u=Array(512).fill(.05);
 const v=Decision9.read(x,u,h),w=Decision9.read(x,u.map(a=>a*2),h);
 assert.deepEqual(v,w);
 assert.throws(()=>Decision9.read(x,u,{...h,version:'D8'}));
 assert.throws(()=>Decision9.read(x.slice(1),u,h));assert.throws(()=>Decision9.read(x,u.map(()=>0),h));
 assert.throws(()=>Decision9.read(x,u,{...h,paired:{W:[],b:[]}}));
 assert.throws(()=>Decision9.read(x,u.map(()=>NaN),h));
});
