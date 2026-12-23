'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {readFileSync}=require('node:fs');

test('Seven jobs, urgent owner and next step, draft A on B with previous round',()=>{
 const elements={};
 const document={querySelector:s=>elements[s]??={insertAdjacentHTML(where,html){this.extra=html}}};
 const ctx=vm.createContext({document,structuredClone});
 const src=name=>readFileSync('public/'+name+'.js','utf8');
 for(const n of ['flow','field-guide','guard','ui','quick11'])vm.runInContext(src(n),ctx);
 vm.runInContext(src('start').split('let prevSite')[0],ctx);
 vm.runInContext(`
  real=sample();demoBook=sample();real.sites=['أ','ب'];
  real.entries=real.entries.concat(real.entries.slice(3).map((b,i)=>({...b,id:'more'+i})))
    .map((b,i)=>({...b,site:i<4?'أ':'ب',roundId:i>=4?'recent':''}));
  real.entries[0]=Flow.move({...real.entries[0],next:'استدع المختص'},
    {type:'assign',who:'فني الكهرباء',criterion:'تقرير'}).item;
  storageOK=shellReady=true;storageLimited=true;dashboard();
 `,ctx);
 assert.equal(vm.runInContext('all().length',ctx),7);
 for(const s of ['فني الكهرباء','استدع المختص','المطبخ','أ ·'])assert.ok(elements['#urgentRow'].innerHTML.includes(s),s);
 assert.doesNotMatch(readFileSync('public/style.css','utf8'),/\.who\s*\{\s*display:\s*none/);
 vm.runInContext(`
  site='ب';
  Quick11.adopt({data:{site:'أ',memo:'نص أ',rows:[{before:'photoA'}]},rev:0});
  dashboard();
 `,ctx);
 const html=elements['#app'].innerHTML;
 for(const s of ['أ · كمّل الجولة','سجّل بند في ب','المساحة غير كافية','التدوين جاهز'])assert.ok(html.includes(s),s);
 assert.ok(elements['#urgentRow'].extra.includes('آخر جولة'));
 assert.equal(vm.runInContext('Quick11.snapshot().data.rows[0].before',ctx),'photoA');
});
