"""Restore into the damaged notebook, with independent local and imported inventory."""
import base64
from runpy import run_path
globals().update(run_path('tests/field-offline.py'))

def jpeg(color):
    image=io.BytesIO()
    Image.new('RGB',(48,48),color).save(image,'JPEG')
    return 'data:image/jpeg;base64,'+base64.b64encode(image.getvalue()).decode()

def run(browser,device,keep):
    p=prepared(browser,device)
    photos=[jpeg(c) for c in ['orange','blue','green']]
    data=p.evaluate("""async photos=>{
      const entry=(id,site,i)=>Flow.fresh({id,title:'بند '+id,site,place:'مجلس',kind:'paint',before:photos[i]},2);
      const one=entry('one','أ',0),two=entry('two','أ',1),three=entry('three','ب',2);
      two.items=[{name:'رمادي',kind:'paint',rows:[{l:9,w:5}],coats:2,coverage:5,pack:16}];
      const key=Materials.key('paint','رمادي');
      const receipt=(site,id,qty)=>({site,id,qty,key,type:'receive',at:3});
      const local={events:[receipt('أ','r1',9),{id:'out',site:'أ',key,at:4,type:'issue',qty:4,ref:'two'}],docs:[]};
      const approved=Materials.approve(Materials.plan([two],'أ',{confirmedStock:true}),{id:'doc',at:5});
      if(!approved.ok)throw Error(approved.error);
      local.docs.push(approved.doc);
      await commit({sites:['أ'],entries:[one,two],materials:local});
      const raw={format:'daftar-field-1',book:{sites:['أ','ب'],entries:[one,two,three],
        materials:{events:[...local.events,receipt('ب','r2',16)],docs:local.docs}}};
      const backup=await readBackup(backupBlob(raw));
      if(!DB.validate(backup))throw Error('invalid fixture');
      const db=await new Promise(r=>{const q=indexedDB.open('muhandis-fieldbook-2');q.onsuccess=()=>r(q.result)});
      await new Promise(r=>{
        const tx=db.transaction('pages','readwrite');
        tx.objectStore('pages').put({...two,items:[null]},'entry:two');
        tx.oncomplete=r;
      });
      db.close();
      return backup;
    }""",photos)
    def reopen():
        p.reload()
        p.wait_for_selector('#scope')
        assert p.evaluate('DB.unreadable(real)')==1
    reopen()
    broken=p.evaluate("DB.read('entry:two')")
    assert broken['items']==[None] and broken['before']==photos[1]
    for turn in range(2):
        stats=p.evaluate("""raw=>{const x=DB.plan(raw,real,draft);
          return [x.additions.length,x.conflicts.length,x.same]}""",data)
        print('copy',keep,'restore',turn+1,'additions/conflicts/same',stats,flush=True)
        assert stats==([1,1,1] if not turn else [0,0,3] if keep else [0,1,2])
        click(p,'prefs')
        p.locator('#importer').set_input_files(dict(name='source.json',mimeType='application/json',buffer=json.dumps(data).encode()))
        p.locator('#sheetTitle').get_by_text('مراجعة الاسترجاع').wait_for()
        box=p.locator('[name=keepIsolated]')
        if keep and turn:
            assert box.count()==0
        else:
            assert 'معزول' in p.locator('#form').inner_text()
            assert not box.is_checked()
            if keep:box.check()
        submit(p)
        p.locator('#form').wait_for(state='hidden')
        reopen()
        assert p.evaluate("DB.read('entry:two')")==broken
        assert p.evaluate("async()=> (await DB.read('book')).ids.filter(id=>id==='two').length")==1
        entries=p.evaluate('all()')
        assert len(entries)==2+int(keep)
        assert {e['id']:e['before'] for e in entries if not e.get('importedFrom')}==dict(one=photos[0],three=photos[2])
        state=p.evaluate('book().materials')
        assert len(state['events'])==3 and len(state['docs'])==1
        assert state['docs'][0]['lines'][0]['rows'][0]['id']=='two'
        assert next(e['ref'] for e in state['events'] if e['id']=='out')=='two'
        assert p.evaluate("""['أ','ب'].map(site=>Materials.ledger(book().materials.events,site)
              .materials[Materials.key('paint','رمادي')].onHand)""")==[5,16]
        assert p.evaluate("Materials.plan(all(),'أ').lines.length")==0
        if keep:
            assert p.evaluate("cardText(all().find(e=>e.quarantineCopy)).includes('للمراجعة فقط')")
            copy=next(e for e in entries if e.get('importedFrom')=='two')
            assert copy['id'] not in ['one','two','three'] and copy['before']==photos[1]
            assert copy['items']==data['book']['entries'][1]['items']
            review=p.evaluate('b=>Materials.request(b,book().materials.events)',copy)
            assert review['lines']==[] and review['text']==''
            original=p.evaluate('b=>Materials.request(b,book().materials.events)',data['book']['entries'][1])
            assert original['lines'][0]['need']==14
            assert p.evaluate('book().materials')==state
            if turn:
                assert copy['id']==prior
                print('No issue text or lines on restored review copy, original needs 14 L, ledger unchanged',flush=True)
            prior=copy['id']
    p.evaluate("""async raw=>{
      const changed=structuredClone(raw);
      changed.book.entries[1].title='تعديل مستقل';
      changed.book.entries[0].title='تعارض عادي';
      const plan=DB.plan(changed,real,draft);
      if(plan.conflicts.length!==2||plan.quarantined.length!==1)throw Error('conflict grouping');
      const independent=DB.merge(real,plan,false,false,()=> 'isolated',9,true);
      if(independent.count!==1||independent.next.entries[0].importedFrom!=='two')throw Error('wrong copy');
      const ordinary=DB.merge(real,plan,true,false,()=> 'ordinary',9,false);
      if(ordinary.count!==1||ordinary.next.entries[0].importedFrom!=='one')throw Error('wrong ordinary copy');
      // Even an orphaned reference cannot silently become this copy's id.
      const refs=structuredClone(changed);
      refs.book.materials.events.push({id:'old',key:refs.book.materials.events[0].key,
        site:'أ',at:6,type:'issue',qty:1,ref:'retired'});
      const linked=DB.plan(refs,real,draft);
      for(const key of ['two','one','retired']){
        let rejected=false;
        try{DB.merge(real,linked,false,false,()=>key,9,true)}catch{rejected=true}
        if(!rejected)throw Error('reserved id '+key);
      }
      const unsafe={...real,entries:[...real.entries,raw.book.entries[1]],rev:real.rev+1};
      if(await DB.put(unsafe,real).then(()=>true,()=>false))throw Error('guard bypass');
    }""",data)
    assert p.evaluate("DB.read('entry:two')")==broken
    print('Two offline restores, original and images intact, balances A=5 B=16, no duplicate order, copy',keep,flush=True)
    p.context.close()

with sync_playwright() as pw:
    browser=pw.webkit.launch(executable_path=os.getenv('WEBKIT_BIN'))
    print('WebKit',browser.version,flush=True)
    for keep in [False,True]:run(browser,pw.devices['iPhone 15'],keep)
    browser.close()
