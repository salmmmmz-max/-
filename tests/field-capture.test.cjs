const {test}=require('node:test');const assert=require('node:assert/strict');require('../public/round11.js');require('../public/field-capture.js');const {parse}=globalThis.FieldCapture;
test('dictation separates project, two defects and tomorrow coverage',()=>{const x=parse('فيلا ١٢، المجلس صبغه يتقشّر، غرفة ٣ فيها رطوبة، وباجر بيغطّون تمديدات حمام الدور الأول');assert.equal(x.site,'فيلا ١٢');assert.deepEqual(x.items.map(i=>i.place),['المجلس','غرفة ٣','حمام الدور الأول']);assert.equal(x.items[2].dateHint,'tomorrow');assert.equal(x.items[2].due,undefined);assert.ok(x.items[2].flags.some(f=>f.startsWith('شغل بينغطى')));assert.equal(x.items[1].dateHint,undefined);});
test('ordinary notes and negation keep existing parse',()=>{const s='المجلس: تقشّر صبغ\nغرفة ٣: مافيها رطوبة';assert.deepEqual(parse(s),{site:'',items:Round11.parse(s)});});
test('quoted-aside comma does not create an unrelated draft',()=>assert.equal(parse('غرفة ٣ فيها رطوبة (ملاحظة، وباجر بيغطون التمديدات)').items.length,1));
test('two sites cannot silently become a single-site round',()=>assert.equal(parse('فيلا ١٢، المجلس فيه رطوبة، وفيلا ١٣: السطح فيه تسريب').mixed,true));

test('Restored numeral variants retain separate identities in one memo',()=>{
 const labels=['مبنى ١','مبنى 1'];
 for(const [a,b] of [labels,labels.slice().reverse()]){
  const memo=a+'، المجلس فيه تقشر صبغ\n'+b+'، الحمام فيه تسريب';
  const split=parse(memo,Round11.parse,[a,b]);
  assert.equal(split.mixed,true);
  assert.deepEqual(split.items,[]);
  assert.equal(parse(memo,Round11.parse,[a]).items.length,2);
  assert.equal(parse(b+'، المجلس فيه رطوبة',Round11.parse,[a,b]).site,b);
 }
});

test('The original hamza distinguishes restored labels in both orders',()=>{
 for(const [a,b] of [['فيلا 12-أ','فيلا 12-ا'],['فيلا 12-ا','فيلا 12-أ']]){
  const memo=a+'، المجلس فيه تقشر صبغ\n'+b+'، الحمام فيه تسريب';
  assert.equal(parse(memo,Round11.parse,[a,b]).mixed,true);
  assert.equal(parse(memo,Round11.parse,[a]).items.length,2);
  assert.equal(parse('فيلا 12-إ، المجلس فيه رطوبة',Round11.parse,[a,b]).ambiguous,true);
 }
});
