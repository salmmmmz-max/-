'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
require('../public/expert.js');
const {interval}=Expert;
test('Wilson percentages for the locked evaluation, rounded to 0.1 points',()=>{
 const eq = (a, b) => a.length === 2 && a[0] === b[0] && a[1] === b[1];
 if (!eq(interval(74, 81), [83.2, 95.8])) throw new Error('FAIL 74/81');
 if (!eq(interval(2, 94), [0.6, 7.4])) throw new Error('FAIL 2/94');
});
test('Limits at endpoints, symmetry, invalid denominators',()=>{
 for(let i=0;i<=100;i++){
  const [a,b]=interval(i,100),[c,d]=interval(100-i,100);
  assert.ok(a>=0&&a<=i&&b>=i&&b<=100);
  assert.equal(Math.round(10*(a+d)),1000);assert.equal(Math.round(10*(b+c)),1000);
 }
 for(const args of [[0,0],[2,1],[.2,2],[-1,4]])assert.ok(interval(...args).every(Number.isNaN));
});
