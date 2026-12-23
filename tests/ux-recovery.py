"""Synthetic WebKit checks with the loopback server shut down before use."""
from runpy import run_path
import base64
globals().update(run_path('tests/field-offline.py'))

with sync_playwright() as pw:
    b=pw.webkit.launch(executable_path=os.getenv('WEBKIT_BIN'))
    p=prepared(b,dict(pw.devices['iPhone 15'],viewport={'width':375,'height':667}))
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.evaluate("""async()=>{
      const entry=id=>Flow.fresh({id,title:'ملاحظة '+id,site:'أ',place:'المجلس',kind:'paint'});
      await commit({sites:['أ'],entries:[entry('one'),entry('two')]});
      const db=await new Promise(resolve=>{
        const q=indexedDB.open('muhandis-fieldbook-2');q.onsuccess=()=>resolve(q.result);
      });
      await new Promise(resolve=>{
        const tx=db.transaction('pages','readwrite');
        tx.objectStore('pages').put({id:'two',before:'broken'},'entry:two');
        tx.oncomplete=resolve;
      });
      db.close();
    }""")
    def reopen_page():
        p.reload()
        p.wait_for_selector('[data-a=quick11]')
        assert p.evaluate('storageOK')
    reopen_page()
    assert 'تعذّرت قراءة' in p.locator('#bar').inner_text()
    assert p.evaluate("all().map(x=>x.id)")==['one']
    p.evaluate("""async()=>{
      await commit({entries:[...all(),Flow.fresh({id:'three',site:'أ',title:'جديد',place:'المجلس',kind:'paint'})]});
      const collision={...all()[0],id:'two'};
      if(await commit({entries:[...all(),collision]}).then(()=>true,()=>false))throw Error('overwrote held id');
    }""")
    reopen_page()
    assert p.evaluate("DB.read('entry:two')")=={'id':'two','before':'broken'}
    assert p.evaluate("async()=>[...(await DB.read('book')).ids].sort()")==['one','three','two']
    assert p.evaluate("all().length")==2
    print('Unreadable entry retained, good entries usable and collision rejected')
    for cmd,name,value in [('crew(all()[0])','hours','37'),('quantities(all()[0])','name','قياس مميز'),
                           ("step(all()[0],'assign')",'who','فني اختبار'),('record(all()[0])','note','متابعة مميزة'),
                           ('newEntry(all()[0])','title','تعديل مميز')]:
        p.evaluate(cmd)
        p.locator('#form [name='+name+']').first.fill(value)
        reopen_page()
        click(p,'readEdit')
        assert value in p.locator('#form textarea').input_value(),cmd
        p.once('dialog',lambda d:d.accept())
        click(p,'forgetEdit')
        assert p.locator('[data-a=readEdit]').count()==0
        assert p.evaluate('all()[0].title')=='ملاحظة one'
    print('Five interrupted forms offered their text after reload without applying decisions')
    p.evaluate("crew(all()[0])")
    p.locator('[name=hours]').fill('12')
    p.once('dialog',lambda d:d.dismiss())
    click(p,'close')
    assert p.evaluate('sheet.open')
    p.once('dialog',lambda d:d.accept())
    click(p,'close')
    # Delay the image worker, without contacting another service.
    p.evaluate("""()=>{
      window.Worker=class {postMessage(){window.waiting=true} terminate(){}};
      newEntry();
    }""")
    sample=io.BytesIO()
    Image.effect_noise((450,450),65).convert('RGB').save(sample,'JPEG',quality=85)
    with p.expect_file_chooser() as chooser:
        click(p,'gallery')
    chooser.value.set_files(dict(name='noise.jpg',mimeType='image/jpeg',buffer=sample.getvalue()))
    p.wait_for_function('window.waiting===true')
    p.wait_for_function("!busy && document.querySelector('#photoSlot img')")
    p.locator('[name=site]').fill('أ')
    p.locator('[name=title]').fill('بلا انتظار')
    submit(p)
    p.wait_for_function("all()[0].title==='بلا انتظار'&&!sheet.open",timeout=4000)
    assert p.evaluate("!!all()[0].before")
    print('Duration dismissal guarded, note and JPEG saved during pending inspection')
    p.context.close()
    p=prepared(b,pw.devices['iPhone 15'])
    p.on('pageerror',lambda e:errors.append(str(e)))
    image=io.BytesIO()
    Image.effect_noise((450,450),65).convert('RGB').save(image,'JPEG',quality=85)
    photo_data='data:image/jpeg;base64,'+base64.b64encode(image.getvalue()).decode()
    assert len(photo_data)*30>5000000
    p.evaluate("""async pic=>{
      const rows=Array.from({length:30},(_,i)=>({title:'صورة '+i,place:'مجلس '+i,kind:'paint',flags:[],
        take:true,raw:'صبغ',before:pic.slice(0,-4)+btoa('A'+String(i).padStart(2,'0'))}));
      await DB.walk({rev:0,data:{site:'أ',memo:'',shared:'',due:'',rows}});
    }""",photo_data)
    reopen_page()
    # Stage an edit and leave synchronously, before the debounce writes.
    p.evaluate("""()=>{
      const d=Quick11.snapshot();
      d.data.rows[17].title='آخر كلمة';
      DB.stage('round',d.data,d.rev);
      window.dispatchEvent(new Event('pagehide'));
      if(!DB.fallback('round')?.linked)throw Error('missing compact checkpoint');
    }""")
    reopen_page()
    print(p.evaluate("()=>[Quick11.snapshot().rev,Quick11.snapshot().data.rows[17].title,DB.copies().length]"))
    assert p.evaluate("""async pic=>{
      const d=(await DB.read('round11')).data;
      return d.rows[17].title==='آخر كلمة'&&!DB.interrupted()&&
        d.rows.every((r,i)=>r.before===pic.slice(0,-4)+btoa('A'+String(i).padStart(2,'0')));
    }""",photo_data)
    print('30 large attachments linked only at matching revision, last word recovered')
    # A concurrent edit at another revision must win over a compact checkpoint.
    p.evaluate("""async()=>{
      const d=Quick11.snapshot();
      const other=structuredClone(d.data);
      other.rows[0].title='محفوظ';
      d.data.rows[0].title='عارض';
      DB.stage('round',d.data,d.rev);
      window.dispatchEvent(new Event('pagehide'));
      window.dispatchEvent(new Event('pageshow'));
      await DB.walk({rev:d.rev,data:other});
    }""")
    reopen_page()
    assert p.evaluate("Quick11.snapshot().data.rows[0].title==='محفوظ'&&DB.interrupted()")
    assert not errors,errors
    print('Stale checkpoint retained for text export, no photo reassignment')
    p.context.close()
    p=prepared(b,pw.devices['iPhone 15'])
    p.on('pageerror',lambda e:errors.append(str(e)))
    simple=io.BytesIO()
    Image.new('RGB',(48,48),'orange').save(simple,'JPEG')
    jpeg='data:image/jpeg;base64,'+base64.b64encode(simple.getvalue()).decode()
    p.evaluate("""async pic=>{
      const entries=Array.from({length:1400},(_,i)=>Flow.fresh({id:'job'+i,site:'أ',place:'مجلس',
        title:'صبغ '+i,kind:'paint',before:pic}));
      await commit({sites:['أ'],entries});home();
    }""",jpeg)
    assert p.locator('#entries [data-thumb]').count()==1399
    assert p.locator('#entries img[src]').count()<50
    p.evaluate("needle='1399';refreshRows()")
    assert p.locator('button.entry').count()==1
    click(p,'prefs')
    with p.expect_download() as dl:
        click(p,'backup')
    obj=json.loads(dl.value.path().read_text())
    assert len(obj['book']['entries'])==1400 and all(r['before']==jpeg for r in obj['book']['entries'])
    assert not errors,errors
    print('1400 small JPEG records, viewport-only thumbnails, search and complete JSON export')
    b.close()
