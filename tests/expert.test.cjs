'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const name of ['field-guide','orders','guard','visual-core','expert'])require('../public/'+name+'.js');
const heads=require('../public/vision/specialists-v4.json');
const pairs=[['burn','socket'],['glass','window']];
const scores=values=>VisualCore.LABELS.map(k=>values[k]||0);
const parts=p=>[Math.log(p/(1-p)),0,0];
const risk=s=>Guard.assessment({scan:s}).level;
test('routing needs a leading family class and combined mass of at least .34',()=>{
 for(const [i,[sign,obj]] of pairs.entries()){
  const v=scores({[obj]:.2,[sign]:.14,door:.17,mold:.17,pipe:.17,peel:.15});
  assert.equal(Expert.family(v),i);
  v[VisualCore.LABELS.indexOf(sign)]-=.0001;
  v[VisualCore.LABELS.indexOf('door')]+=.0001;
  assert.equal(Expert.family(v),-1);
  const other=scores({[obj]:.19,[sign]:.19,pipe:.62});
  assert.equal(Expert.family(other),-1);
  assert.deepEqual(Expert.decide(other,[8,8,8]),VisualCore.combine(other));
 }
});
test('D4 exported weights and slot summation match the fit.py linear combination',()=>{
 assert.equal(heads.length,2);
 for(const [i,h] of heads.entries()){
  const [sign,obj]=pairs[i];
  assert.deepEqual(h.keys,pairs[i]);
  for(const [name,n] of Object.entries({axis:384,short:768,long:4608,bias:2,combine:4})){
   assert.equal(h[name].length,n);assert.ok(h[name].every(Number.isFinite));
  }
  const views=[.01,.75,.99999].map((p,j)=>({
   x:Array.from({length:1536},(_,k)=>Math.sin(k+j)/32),
   score:scores({[sign]:p,[obj]:1-p}),
   ratio:Math.max(-5,Math.min(5,Math.log((p+.0001)/(1-p+.0001))))
  }));
  const dot=(w,x)=>w.reduce((a,v,k)=>a+v*x[k],0);
  const expected=dot(h.combine,[
   dot(h.short,views[0].x)+h.bias[0],
   dot(h.long,views.flatMap(v=>v.x))+h.bias[1],
   views[0].ratio,(views[1].ratio+views[2].ratio)/2
  ]);
  const actual=views.reduce((sum,v,j)=>sum+Expert.part(h,j,v.x.slice(0,768),v.x.slice(768),v.score),0);
  assert.ok(Math.abs(actual-expected)<1e-10);
 }
});
test('strong specialist evidence promotes the sign at .78 only and cannot downgrade a decided hazard',()=>{
 for(const [sign,obj] of pairs){
  const v=scores({[obj]:.84,[sign]:.16});
  assert.equal(Expert.decide(v,parts(.77999)).tag,obj);
  assert.equal(Expert.decide(v,parts(.78)).tag,sign);
  const danger=scores({[sign]:.68,[obj]:.32});
  assert.deepEqual(Expert.decide(danger,[-20,-20,-20]),VisualCore.combine(danger));
 }
});
test('low evidence can resolve an object only below the safety cutoffs and with no held hazard',()=>{
 for(const [sign,obj] of pairs){
  const v=scores({[obj]:.5,tile:.26,[sign]:.24});
  assert.equal(Expert.decide(v,parts(.21999)).tag,obj);
  assert.equal(Expert.decide(v,parts(.22001)).tag,'unsure');
  assert.equal(Expert.decide(scores({[obj]:.48,tile:.27,[sign]:.25}),parts(.01)).tag,'unsure');
  for(const alt of ['burn','glass','ceiling','spall']){
   const w=scores({[obj]:.62,[alt]:.21,tile:.17});
   const result=Expert.decide(w,parts(.001));
   assert.equal(result.tag,'unsure');assert.equal(risk(result),1);
  }
 }
});
test('incomplete or nonfinite view data keeps whole-frame result',()=>{
 const v=scores({socket:.8,burn:.2}),before=VisualCore.combine(v);
 for(const broken of [undefined,[],[10],[10,10],[10,10,10,10],[10,'1',10],[10,Infinity,10],[10,10,NaN],[null,10,10]]){
  assert.deepEqual(Expert.decide(v,broken),before);
 }
 assert.throws(()=>Expert.decide([1],[1,2,3]),/scores/);
 assert.throws(()=>Expert.verdict(v,null,[NaN]),/scores/);
});
test('null, sparse or wrong-shaped specialist parts cannot promote a diagnosis or crash analysis',()=>{
 const v=scores({socket:.8,burn:.2});
 for(const broken of [null,{}, {length:3}, [10,,10],Array(3)]){
  assert.deepEqual(Expert.decide(v,broken),VisualCore.combine(v));
 }
});
test('remote disagreement, low support and absent remote on non-critical results',()=>{
 const v=scores({window:.55,door:.35,glass:.1});
 const detail={result:Expert.decide(v,parts(.01))};
 assert.equal(Expert.verdict(v,detail,null).tag,'window');
 assert.equal(Expert.verdict(v,detail,scores({window:.9,door:.1})).tag,'window');
 assert.equal(Expert.verdict(v,detail,scores({window:.6,door:.4})).tag,'unsure');
 const conflict=Expert.verdict(v,detail,scores({burn:.85,door:.15}));
 assert.deepEqual([conflict.tag,conflict.first,conflict.second],['conflict','window','burn']);
 assert.equal(risk(conflict),1);
});
test('remote opinions never suppress a decided specialist sign, on-site smoke or water warning',()=>{
 for(const [sign,obj] of pairs){
  const v=scores({[obj]:.8,[sign]:.2}),detail={result:Expert.decide(v,parts(.99))};
  for(const remote of [v,scores({tile:.9,door:.1}),scores({door:.52,tile:.48})]){
   const scan=Expert.verdict(v,detail,remote);
   assert.equal(scan.tag,sign);assert.equal(risk(scan),1);
   assert.equal(risk({...scan,danger:true}),3);
   if(sign==='burn'){
    assert.equal(risk({...scan,activeWater:true}),2);
    assert.equal(risk({...scan,marks:['socket.x3']}),3);
   }
  }
 }
});
test('a dissenting remote label must not erase an unresolved local hazard',()=>{
 for(const [sign,obj] of pairs){
  const v=scores({[obj]:.55,[sign]:.45}),remote=scores({tile:.82,door:.18});
  const local=Expert.decide(v,parts(.5));
  assert.equal(risk(local),1);
  for(const detail of [null,{result:local}])assert.ok(risk(Expert.verdict(v,detail,remote))>=1);
 }
});

test('dissenting electrical reading plus active water takes priority over the local glass recommendation',()=>{
 const v=scores({window:.8,glass:.2}),detail={result:Expert.decide(v,parts(.99))};
 const expected=Orders.get({tag:'socket',activeWater:true});
 assert.match(expected.task,/كهربائي/);
 for(const k of ['burn','socket','panel','hvac','pump']){
  const scan=Expert.verdict(v,detail,scores({[k]:.91,door:.09}));
  assert.deepEqual([scan.tag,scan.review],['glass',k]);
  assert.equal(risk(scan),1);
  scan.activeWater=true;
  assert.equal(risk(scan),2);
  assert.deepEqual(Orders.get(scan),expected);
  assert.deepEqual(Guard.order({scan}),expected);
  assert.equal(risk({...scan,danger:true}),3);
  assert.deepEqual(Guard.order({scan:{...scan,danger:true}}),Orders.get({danger:true}));
 }
});
test('a manual crop cannot erase wet electrical risk from the full frame or dissenting review',()=>{
 const expected=Orders.get({tag:'socket',activeWater:true});
 const crop={tag:'stain',activeWater:true,focus:{x:0,y:.25,w:.5,h:.5}};
 assert.equal(risk({...crop,whole:{tag:'door'}}),0);
 for(const whole of [
  {tag:'glass',review:'burn'}, {tag:'unsure',first:'panel',second:'door'},
  {tag:'conflict',first:'window',second:'socket'}, {tag:'tile',manual:'pump'}
 ]){
  const scan={...crop,whole};
  assert.equal(risk(scan),2);
  assert.deepEqual(Orders.get(scan),expected);
  assert.deepEqual(Guard.order({scan}),expected);
 }
});

const backupDB=()=>{
 require('../public/flow.js');require('../public/calc.js');
 const src=require('node:fs').readFileSync(require.resolve('../public/store.js'),'utf8');
 return require('node:vm').runInNewContext(src+'\nDB;', {Guard,Flow,VisualCore,Q});
};
const zoom=[{x:.25,y:.25,w:.5,h:.5},{x:0,y:0,w:1,h:1}];
const d4={tag:'glass',first:'glass',second:'window',review:'burn',checked:true,version:'D4',incomplete:false,zoom};
function backup(scan){
 const base={site:'أ',place:'المجلس',title:'معاينة',kind:'tile',before:'data:image/jpeg;base64,AA==',scan};
 const b=Flow.fresh({...base,id:'row-1'},12);
 return {format:'daftar-field-1',book:{sites:[base.site],entries:[b]},draft:base};
}
test('D4 backup round trip preserves zoom regions, dissent, wet safety priority and incomplete fallback',()=>{
 const db=backupDB(),empty={entries:[],sites:[],rev:0};
 for(const scan of [
  {...d4,activeWater:true},
  {tag:'stain',version:'D4',activeWater:true,focus:zoom[0],whole:d4,zoom:null,incomplete:true}
 ]){
  const raw=JSON.parse(JSON.stringify(backup(scan)));
  assert.equal(db.validate(raw),true);
  const plan=db.plan(raw,empty,null);
  const restored=db.merge(empty,plan,false,false,()=>'recovered',20);
  assert.deepEqual(restored.next.entries[0].scan,scan);
  assert.deepEqual(restored.recover.scan,scan);
  assert.equal(risk(restored.next.entries[0].scan),2);
  assert.equal(db.plan(raw,restored.next,restored.recover).same,1);
 }
});
test('backup rejects malformed zoom rectangles, completion flags or review labels at both levels',()=>{
 const db=backupDB();
 for(const invalid of [
  {zoom:[]},{zoom:[zoom[0]]},{zoom:[...zoom,zoom[0]]},{zoom:[null,zoom[1]]},
  {zoom:[{...zoom[0],w:0},zoom[1]]},{zoom:[{...zoom[0],x:.8},zoom[1]]},
  {zoom:[zoom[0],{...zoom[1],y:-1}]},{zoom:[zoom[0],{...zoom[1],h:'1'}]},
  {review:'unrecognized'},{incomplete:'yes'}
 ]){
  const malformed={...d4,...invalid};
  const draftOnly=backup(d4);draftOnly.draft.scan=malformed;
  assert.equal(db.validate(draftOnly),false);
  const entryOnly=backup(d4);
  entryOnly.book.entries[0].scan={tag:'tile',focus:zoom[0],whole:malformed};
  assert.equal(db.validate(entryOnly),false);
 }
});
