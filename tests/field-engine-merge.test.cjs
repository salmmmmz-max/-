'use strict';
// Two notebooks start from one backup, work apart, then restore each other's file. Random but repeatable.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const dir=process.env.DAFTAR_PUBLIC||path.join(__dirname,'../public');
for(const f of ['calc.js','materials.js'])require(path.join(dir,f));
const M=globalThis.Materials,keys=[M.key('paint','A'),M.key('count','B')],sites=['أ','ب'],copy=x=>JSON.parse(JSON.stringify(x));
const balances=s=>Object.fromEntries(sites.flatMap(site=>{const l=M.ledger(s.events,site);assert.equal(l.ok,true,l.error);return keys.map(k=>[site+k,l.materials[k]?.onHand??0])}));

test('restores in any order lose nothing, repeat safely and never go negative through a disputed decision',()=>{
 let seed=7,n=0;const roll=k=>(seed=(seed*48271)%2147483647)%k,pick=a=>a[roll(a.length)],id=p=>p+(++n);
 const act=(state,at)=>{
  const site=pick(sites),l=M.ledger(state.events,site),type=pick(['receive','receive','issue','issue','return','adjust','order','settle','settle','review']);
  if(type==='review'){
   const open=(state.pending||[]).filter(x=>!x.done);if(!open.length)return state;
   const r=M.review(state,[pick(open).event.id],!!roll(2),{at,eventId:()=>id('n')});return r.ok?r.state:state;
  }
  let e={id:id('e'),at,site,key:pick(keys),type,qty:1+roll(9)};
  if(type==='settle'){
   const open=[...l.held,...l.settled.map(x=>x.id)];if(!open.length)return state;
   const ref=pick(open),x=state.events.find(v=>v.id===ref);e={...e,key:x.key,qty:x.qty,ref,use:pick(['count','skip'])};
  }
  if(type==='issue'||type==='return')e.ref=pick(['i','j']);
  if(type==='adjust'){e.qty*=pick([-1,1]);e.note='جرد'}
  if(type==='receive'&&!roll(3)){const o=l.materials[e.key]?.orders[0];if(o)e.order=o.id}
  const r=M.record(state.events,e);return r.ok?{...state,events:r.events}:state;
 };
 const work=(state,at,count)=>{for(let i=0;i<count;i++)state=act(state,at+i*2);return state};
 for(let round=0;round<1500;round++){
  let a={events:[],docs:[]},b;n=0;
  for(let i=0;i<1+roll(3);i++)a.events.push({id:id('H'),at:90+i,site:pick(sites),key:pick(keys),type:'receive',qty:5+roll(9),order:'gone'});
  a=work(a,100,roll(4));b=work(copy(a),121,roll(8));a=work(a,120,roll(8));
  if(!roll(3)){a=work(copy(M.mergeState(a,b).state),200,roll(4));b=work(b,201,roll(4))}
  for(const [mine,theirs] of [[a,b],[b,a]]){
   const m=M.mergeState(mine,theirs),s=copy(m.state),again=M.mergeState(s,theirs),before=balances(mine),after=balances(s),aside=s.pending||[],why='round '+round;
   assert.equal(M.valid(s),true,why);
   assert.equal(again.added,0,why);assert.deepEqual(balances(again.state),after,why);
   const entered=new Set(s.events.map(e=>e.id)),kept=new Set(aside.map(x=>x.event.id));
   for(const e of theirs.events)assert.ok(entered.has(e.id)!==kept.has(e.id),why+' '+e.id);
   for(const x of mine.pending||[])if(!theirs.pending)assert.equal(entered.has(x.event.id),false,why);
   for(const k in after)if(before[k]>=0&&after[k]<0){
    // Two notebooks can really issue the same stock. That shows a warning. A disputed decision must not cause it.
    const uses=new Map();
    for(const e of [...s.events,...aside.map(x=>x.event)])if(e.type==='settle'&&e.site+e.key===k)uses.set(e.ref,new Set([...(uses.get(e.ref)||[]),e.use]));
    assert.ok([...uses.values()].every(u=>u.size<2),why);
    assert.ok(M.ledger(s.events,k[0]).materials[k.slice(1)].warnings.some(w=>w.code==='negative'),why);
   }
  }
 }
});
