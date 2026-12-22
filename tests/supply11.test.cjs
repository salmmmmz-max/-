'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../public/calc.js');
require('../public/materials.js');
require('../public/supply11.js');
const {plan,draft,csv}=globalThis.Supply11;
const paint=(l,extra={})=>({kind:'paint',name:'صبغ السقف',rows:[{l,w:1}],pack:16,coats:2,coverage:'٥',waste:'10',price:175,...extra});
const tile=(l,extra={})=>({kind:'tile',name:'T-01',rows:[{l,w:1}],pack:'.3',price:11,...extra});
const entry=(id,q,extra={})=>({id,title:'البند '+id,place:'مكان داخلي',site:'أ',state:'open',items:q?[q]:[],...extra});
function reviewed(list,mode='merge',stock,site='أ'){
 const [group]=plan(list,site).groups;
 return plan(list,site,{review:{[group.key]:{mode,stock}}});
}

test('never mixes sites, includes assigned and flags missing, imported and invalid entries',()=>{
 const list=[entry(1,paint(5)),entry(1,paint(5)),entry(2,paint(2),{state:'assigned'}),entry(3,paint(5),{site:'ب'}),
  entry(4,paint(3),{trashed:1}),entry(5,paint(5),{state:'submitted'}),entry(6,paint(2),{state:'accepted'}),
  entry(7,paint(1),{importedFrom:6}),entry(8,null),entry(9,paint(0)),entry(10,paint(1,{name:' '}))];
 assert.equal(plan(list).ready,false);
 assert.equal(plan(list).lines.length,0);
 const p=reviewed(list);
 assert.equal(p.groups.length,1);
 assert.equal(p.groups[0].rows.length,2);
 assert.equal(p.lines[0].r.net,7);
 assert.equal(p.submitted,1);
 assert.equal(p.issues.length,5);
 assert.equal(plan(list,'ب').lines.length,1);
 assert.equal(plan(list,'other').canExport,false);
});

test('paint requires human confirmation and exact recomputation after deductions and waste',()=>{
 const list=[entry(1,paint(30,{rows:[{l:6,w:5}]})),entry(2,paint(6,{rows:[{l:4,w:2,subtract:2}]}))];
 const frozen=JSON.stringify(list);
 const pending=plan(list);
 assert.equal(pending.canExport,false);
 assert.equal(draft(pending),'');
 assert.equal(csv(pending),'');
 const merged=reviewed(list);
 assert.equal(merged.lines[0].r.need,15.84);
 assert.equal(merged.lines[0].r.packs,1);
 assert.equal(merged.lines[0].saved,1);
 assert.equal(merged.total,175);
 const separate=reviewed(list,'separate');
 assert.equal(separate.orders.length,2);
 assert.equal(separate.total,350);
 assert.equal(JSON.stringify(list),frozen);
 assert.equal(reviewed(list,'skip').canExport,false);
});

test('exact carton boundaries and overages, equivalent Arabic decimals',()=>{
 const list=[entry(1,tile(.1)),entry(2,tile('٠٫٢',{pack:'۰٫۳'}))];
 assert.equal(reviewed(list).lines[0].r.packs,1);
 list[1].items[0].rows[0].l='.20001';
 assert.equal(reviewed(list).lines[0].r.packs,2);
});

test('stock is explicit once per merged group, never summed or inherited',()=>{
 const list=[entry(1,tile(.4,{stock:.4})),entry(2,tile(.4,{stock:.4}))];
 for(const s of ['',undefined,-1,'NaN','١ م²']){
  const p=reviewed(list,'merge',s);
  assert.equal(p.canExport,false);
  assert.equal(p.total,null);
 }
 const p=reviewed(list,'merge','٠٫٤');
 assert.equal(p.lines[0].r.stock,.4);
 assert.equal(p.lines[0].r.packs,2);
 assert.equal(p.lines[0].saved,null);
 assert.equal(reviewed(list,'merge',0).lines[0].r.packs,3);
 assert.equal(reviewed(list,'merge','0.8').canExport,false);
 const q=reviewed(list,'separate');
 assert.equal(q.needsStockCheck,true);
 assert.equal(q.ready,false);
});

test('independent credits in same unit require acknowledgement, even for different names',()=>{
 const list=[entry(1,tile(.5,{stock:.1})),entry(2,tile(.5,{stock:.2,name:'T-02'}))];
 assert.equal(plan(list).canExport,false);
 assert.equal(plan(list,'أ',{confirmedStock:true}).canExport,true);
});

test('different specification or product never merges, review cannot cross site or edit boundaries',()=>{
 for(const extra of [{pack:12},{thinner:1},{name:'صبغ السقف 2'},{kind:'tile'}]){
  const p=plan([entry(1,paint(5)),entry(2,paint(5,extra))]);
  assert.equal(p.groups.length,2);
  assert.ok(p.lines.every(x=>!x.merged));
 }
 // Same product with other coats, coverage or waste: one offer, still nothing without a person.
 for(const extra of [{coats:3},{coverage:5.1},{waste:9}]){
  const p=plan([entry(1,paint(5)),entry(2,paint(5,extra))]);
  assert.equal(p.groups.length,1);
  assert.equal(p.groups[0].varied,true);
  assert.equal(p.lines.length,0);
  assert.equal(p.canExport,false);
 }
 const list=[entry(1,tile(.3)),entry(2,tile(.3))];
 const key=plan(list).groups[0].key;
 const options={review:{[key]:{mode:'merge'}}};
 assert.equal(plan(list,'أ',options).canExport,true);
 assert.equal(plan(list.map(b=>({...b,site:'ب'})),'ب',options).canExport,false);
 list[0].items[0].rows[0].l=.6;
 assert.equal(plan(list,'أ',options).canExport,false);
});

test('different prices cannot silently choose a unit price, unpaid and zero cost distinct',()=>{
 const list=[entry(1,tile(.2)),entry(2,tile(.2,{price:14}))];
 const q=reviewed(list);
 assert.equal(q.total,null);
 assert.equal(q.missingPrice,1);
 assert.equal(q.canExport,true);
 const p=plan([entry(1,paint(2,{price:''})),entry(2,tile(.2,{price:0}))]);
 assert.equal(p.total,0);
 assert.equal(p.missingPrice,1);
 assert.equal(p.priced,1);
});

test('draft is price-free and contains no work locations, CSV quotes user data, both mark demo',()=>{
 const list=[entry(1,paint(3,{name:'  =1+1,"a"\n',tools:['أداة']})),entry(2,tile(.2,{stock:10}))];
 const p=plan(list);
 const text=draft(p,true,'2026-12-21');
 assert.match(text,/مثال تجريبي/);
 assert.match(text,/درام/);
 assert.doesNotMatch(text,/T-01|مكان داخلي|البند|175|أداة/);
 const file=csv(p,true,'2026-12-21');
 assert.ok(file.startsWith('\ufeff'));
 assert.match(file,/مثال تجريبي/);
 assert.ok(file.includes('"\'=1+1,""a"""'));
 assert.match(file,/175/);
 assert.equal(file.split('\r\n').length,3);
});

test('piece counts round up individually, other materials stay separate, tools are excluded',()=>{
 const count={kind:'count',name:'قفل',rows:[{n:2}],waste:10,price:4};
 const list=[entry(1,count),entry(2,count),entry(3,{kind:'concrete',name:'خلطة',rows:[{l:2,w:3,h:.15}],price:10})];
 assert.equal(plan(list).groups.length,2);
 assert.equal(plan(list).canExport,false);
 const together=reviewed(list);
 assert.equal(together.orders[0].r.ordered,5); // 2.2 + 2.2 pieces, not 3 + 3
 const p=reviewed(list,'separate');
 assert.equal(p.lines.length,3);
 assert.equal(p.total,33);
 assert.match(draft(p),/3 قطعة/);
 assert.match(draft(p),/0.9 م³/);
});

test('already-purchased rows leave the group before stock, price and package comparisons',()=>{
 const list=[entry(1,paint(30)),entry(2,paint(6)),entry(3,paint(40,{price:190,stock:12}))];
 const key=plan(list).groups[0].key;
 const selected=omit=>plan(list,'أ',{review:{[key]:{mode:'merge',omit}}});
 const p=selected([2]);
 assert.equal(p.excludedRows,1);
 assert.equal(p.orders[0].saved,1);
 assert.equal(p.total,175);
 assert.equal(p.orders[0].r.need,15.84);
 assert.equal(selected([0,1]).orders[0].merged,false);
 assert.equal(selected([0,1,2]).canExport,false);
});

test('modal preview follows the selected site, checkbox edits and explicit stock review',()=>{
 const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
 const fieldMap=new Map(), nodes=new Map();
 const element=selector=>{
  if(!nodes.has(selector))nodes.set(selector,{});
  return nodes.get(selector);
 };
 const sheet=element('#sheet');
 sheet.querySelector=selector=>fieldMap.get(selector.slice(7,-2));
 sheet.showModal=()=>{sheet.open=true};
 const context=vm.createContext({
  document:{querySelector:element,body:{classList:{add(){}}}}
 });
 for(const file of ['calc.js','materials.js','ui.js','supply11.js']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../public',file),'utf8'),context);
 }
 for(const name of ['s11use0_0','s11use0_1','s11m0','s11s0','s11verified'])fieldMap.set(name,{checked:true,value:''});
 const list=[entry(1,tile('.2',{stock:.1,name:'<b>T</b>'})),entry(2,tile('.2',{stock:.1,name:'<b>T</b>'})),entry(3,paint(10),{site:'ب'})];
 context.list=list;
 vm.runInContext('activeDemo=true;Supply11.open(list)',context);
 assert.match(sheet.innerHTML,/اختر موقع/);
 vm.runInContext("modalAction.handle('s11site','0')",context);
 assert.doesNotMatch(sheet.innerHTML,/<b>T<\/b>/);
 assert.match(sheet.innerHTML,/&lt;b&gt;T/);
 const output=()=>element('#s11out').innerHTML;
 const change=(name,patch)=>element('#form').oninput({target:Object.assign(fieldMap.get(name),patch)});
 assert.doesNotMatch(output(),/s11copy/);
 change('s11m0',{value:'merge'});
 assert.equal(element('#s11stock0').hidden,false);
 assert.doesNotMatch(output(),/s11copy/);
 change('s11s0',{value:'٠٫١'});
 assert.match(output(),/s11copy/);
 assert.match(output(),/مثال تجريبي/);
 assert.match(output(),/1 كرتون/);
 change('s11m0',{value:'separate'});
 assert.doesNotMatch(output(),/s11copy/);
 change('s11verified',{checked:true});
 assert.match(output(),/s11copy/);
 change('s11use0_0',{checked:false});
 assert.equal(element('#s11choice0').hidden,true);
 assert.equal(fieldMap.get('s11s0').value,'');
 change('s11use0_0',{checked:true});
 assert.doesNotMatch(output(),/s11copy/);
});
