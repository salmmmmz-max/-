"use strict";
// Run with node --test calc.test.cjs
const { test } = require("node:test");
const assert = require("node:assert/strict");
require("../public/calc.js");
const { num, fmt, calc, crew } = globalThis.Q;
const paint = {kind:"paint",rows:[{l:"٥",w:"٣",n:2,subtract:2}]};
const row = {l:5,w:3,h:0.2,n:2,subtract:1};
const invalid = result => {
  assert.equal(result.ok,false);
  assert.match(result.error,/[\u0621-\u064a]/);
};

test("Arabic, Persian, decimal separators and invalid input", () => {
  for (const s of [" ١٢٫٣٤ ","12.34","۱۲.۳۴","12,34","١٢،٣٤",12.34]) assert.equal(num(s),12.34);
  assert.equal(num("١٬٢٠٠٫٥"),1200.5);
  assert.equal(num("٫٥"),0.5);
  assert.equal(num("−٣"),-3);
  for (const s of ["",null,"   ","٣م","١٢٬٣",{},[],false,Infinity,NaN,1e27,"1e5","0x10","1.2.3","2-3",","])
    assert.equal(Number.isNaN(num(s)),true,String(s));
  assert.equal(fmt(2.505),"2.51");
  assert.equal(fmt(40191.2),"40191.2");
  assert.equal(fmt(0),"0");
  assert.equal(fmt("٠٫٥"),"0.5");
  assert.equal(fmt(-0),"0");
  assert.equal(fmt(null),"—");
});

test("paint defaults, row deductions applied once, no implicit thinner or price", () => {
  const result = calc({...paint,coverage:"",pack:" ",coats:null,waste:"",thinner:"",price:""});
  assert.deepEqual(result,{ok:true,error:"",net:28,base:11.2,need:11.2,buy:11.2,packs:1,unit:"لتر",
    pack:16,packLabel:"درام",ordered:16,surplus:4.8,stock:0,thinnerLiters:0,thinnerPacks:0,thinnerBuy:0,thinnerPack:20,thinnerOrdered:0,
    thinnerSurplus:0,thinnerCost:null,cost:null,parts:[28],warnings:[]});
});

test("paint waste, partial stock and thinner on used paint rather than cartons bought", () => {
  const item = {kind:"paint",rows:[{l:5,w:4,n:2},{l:10,w:5,subtract:10}],
    waste:"١٠", stock:"5", price:"۹۵٫۵", thinner:3};
  const original = JSON.stringify(item);
  assert.deepEqual(calc(item), {ok:true,error:"",net:80,base:32,need:35.2,buy:30.2,packs:2,
    unit:"لتر",pack:16,packLabel:"درام",ordered:32,surplus:1.8,stock:5,thinnerLiters:6.6,thinnerPacks:1,thinnerBuy:6.6,
    thinnerPack:20,thinnerOrdered:20,thinnerSurplus:13.4,thinnerCost:null,cost:191,parts:[40,40],warnings:[]});
  assert.equal(JSON.stringify(item),original);
  const onHand = calc({...item,stock:500});
  assert.equal(onHand.packs,0);
  assert.equal(onHand.buy,0);
  assert.equal(onHand.cost,0);
  assert.equal(onHand.thinnerLiters,6.6);
  const x = calc({...paint, rows:[{l:20,w:20}],thinner:3});
  assert.equal(x.thinnerLiters,30);
  assert.equal(x.thinnerPacks,2);
  assert.equal(calc({...paint,pack:8,coverage:7,coats:3,thinner:2}).thinnerLiters,3);
});

test("pack boundaries use exact values, never display rounding", () => {
  const tile = {kind:"tile",rows:[{l:0.1,w:1},{l:0.2,w:1}],pack:0.3,price:8.95};
  assert.equal(calc(tile).packs,1);
  assert.equal(calc(tile).cost,8.95);
  assert.equal(calc({...tile,pack:0.299999}).packs,2);
  assert.equal(calc({...tile,stock:0.3}).packs,0);
  const whole = calc({kind:"tile",rows:[{l:2.4,w:6}],price:13.2});
  assert.equal(whole.packs,10);
  assert.equal(whole.unit,"م²");
  assert.equal(whole.cost,132);
  assert.equal(calc({kind:"tile",rows:[{l:2.4,w:6.00001}]}).packs,11);
  for(let i=1;i<=500;i++){
    const m = calc({kind:"tile",rows:[{l:i/100,w:1.44,n:100}]});
    assert.equal(m.packs,i);
  }
});

test("other units, fractional waste, price per base unit, count purchases in whole pieces", () => {
  for (const [kind,net,unit] of [["area",29,"م²"],["length",9,"م"],["concrete",5,"م³"],["count",1,"قطعة"]]){
    const q = calc({kind,rows:[row],price:"٠"});
    assert.equal(q.net,net);
    assert.equal(q.need,net);
    assert.equal(q.unit,unit);
    assert.equal(q.packs,null);
    assert.equal(q.pack,null);
    assert.equal(q.cost,0);
  }
  const a = calc({kind:"concrete",rows:[row],waste:5,price:120,stock:2.25});
  assert.equal(a.need,5.25);
  assert.equal(a.buy,3);
  assert.equal(a.cost,360);
  const b = calc({kind:"count",rows:[{n:3}],waste:10,stock:1,price:2});
  assert.equal(b.buy,2.3);
  assert.equal(b.cost,6);
});

test("invalid fields, zero dimensions, impossible deductions and overflows fail with a message", () => {
  for (const item of [null,{}, {kind:"toString",rows:[row]}, {kind:"paint"}, {...paint,rows:[]},
    {kind:"paint",rows:[null]}, {kind:"area",rows:[{l:2}]},{kind:"length",rows:[{l:0}]},
    {kind:"concrete",rows:[{l:2,w:2}]},{kind:"count",rows:[{n:1.5}]},{kind:"count",stock:0.5,rows:[{n:2}]},
    {...paint,rows:[{l:2,w:5,subtract:10}]},{...paint,rows:[{l:2,w:5,subtract:-5}]},
    {...paint,rows:[{l:1e8,w:1e8}]},{...paint,price:1e22},{kind:"count",price:1e12,rows:[{n:1e8}]},
    {...paint,coverage:0},{...paint,pack:0},{...paint,stock:-1},{...paint,price:-1},{...paint,thinner:"x"},
    {...paint,waste:101},{...paint,coats:2.1},{...paint,coats:0}]) invalid(calc(item));
});

test("crew does not divide fixed time, assumes no productivity, and rounds elapsed days upward", () => {
  assert.deepEqual(crew({hours:12,workers:"٣",fixed:4,day:8}),{ok:true,error:"",one:16,total:8,days:1});
  assert.equal(crew({hours:12,workers:3,fixed:4.01,day:8}).days,2);
  assert.equal(crew({hours:0.1,workers:1,fixed:0.2,day:0.3}).days,1);
  assert.equal(crew({hours:4,workers:2,day:8}).total,2);
  for (const override of [{day:""},{hours:""},{workers:0},{workers:0.5},{day:25},{hours:-4},{fixed:-1}])
    invalid(crew({hours:10,workers:2,day:8,...override}));
  invalid(crew(null));
});
