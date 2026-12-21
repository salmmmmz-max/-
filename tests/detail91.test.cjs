const assert=require('node:assert/strict'),test=require('node:test');
for(const f of ['visual-core','field7','fusion8','field-guide','guard','orders','detail91'])require('../public/'+f+'.js')
const vote=key=>Object.fromEntries(Detail91.keys.map(k=>[k,k===key?1:-2]));
const a={tag:'unsure',first:'window',second:'peel'};
const map=[{key:'peel',value:.5,low:.3,box:{x:.4,y:0,w:.3,h:.5}}];
test('Surface model needs finite normalized inputs and correct metadata',()=>{
 const w=require('../public/vision/detail91.json');
 const x=Array(1536).fill(.05),u=Array(512).fill(-.1);
 assert.deepEqual(Detail91.read(x,u,w),Detail91.read(x,u.map(z=>z*2),w));
 assert.throws(()=>Detail91.read(x,u,{...w,keys:[]}));
 assert.throws(()=>Detail91.read(x,Array(512).fill(0),w));
 assert.throws(()=>Detail91.read(x.slice(1),u,w));
});
test('Active hazard or manual choice always stays in force',()=>{
 for(const manual of [{manual:'mold'},{danger:true},{retake:true},{first:'socket'},{second:'pump'},{tag:'conflict'}]){
  const b={...a,...manual};
  assert.equal(Detail91.apply(b,vote('peel'),map),b)
 }
});
test('Preserve conflicting secondary hazards and structure a new surface hint only with a real box',()=>{
 const b={...a,first:'ceiling',second:'spall'};
 assert.equal(Detail91.apply(b,vote('peel'),map),b);
 const g={tag:'glass',first:'glass',version:'D9.1'};
 assert.equal(Detail91.apply(g,vote('peel'),[]),g);
 const next=Detail91.apply(g,vote('peel'),map);
 assert.equal(next.tag,'glass');assert.equal(next.findings[0].key,'peel');
 assert.equal(Guard.order({scan:next}).task,Guard.order({scan:g}).task);
});
test('No change of alert level or review trade on any pair, including water exposure',()=>{
 for(const first of VisualCore.LABELS)for(const second of VisualCore.LABELS)for(const tag of [first,'unsure']){
  const b={tag,first,second,version:'D9.1'};
  for(const key of ['peel','crack','control']){
   const next=Detail91.apply(b,vote(key),map);
   for(const activeWater of [false,true]){
    const f=s=>Guard.assessment({scan:{...s,activeWater}}).level;
    assert.ok(f(next)>=f(b),JSON.stringify({b,next}));
    if(f(b)===1)assert.equal(Guard.order({scan:next}).task,Guard.order({scan:b}).task);
   }
  }
 }
});
