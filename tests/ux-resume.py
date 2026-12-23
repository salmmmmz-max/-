"""Two consecutive interruptions, including a same-page return and a stale tab."""
import base64
from runpy import run_path
globals().update(run_path('tests/field-offline.py'))
photos=[]
for i in range(5):
    buffer=io.BytesIO()
    Image.effect_noise((800,600),80).convert('RGB').save(buffer,'JPEG',quality=92)
    photos.append('data:image/jpeg;base64,'+base64.b64encode(buffer.getvalue()).decode())
assert sum(map(len,photos))>2000000 and len(set(photos))==5
with sync_playwright() as pw:
    b=pw.webkit.launch(executable_path=os.getenv('WEBKIT_BIN'))
    for scanned,stale in [(True,False),(False,False),(True,True)]:
        p=prepared(b,pw.devices['iPhone 15'])
        p.evaluate("""async ([photos,scanned])=>{
          const rows=photos.map((before,i)=>({before,title:'ملاحظة '+i,place:'غرفة '+i,kind:'paint',
            flags:[],raw:'صبغ',take:true,...(!i&&scanned?{scan:{tag:'retake',version:'D10'}}:{})}));
          const data={site:'أ',due:'',memo:'',shared:'',rows};
          if(!DB.validate({format:'daftar-field-1',book:{sites:[],entries:[]},round:data}))throw Error('fixture');
          await DB.walk({rev:0,data});
        }""",[photos,scanned])
        p.reload()
        p.wait_for_selector('[data-a=quick11]')
        click(p,'quick11')
        def leave(title,back):
            p.locator('[name=qtitle0]').evaluate("""(el,[title,back])=>{
              el.value=title;el.dispatchEvent(new Event('input',{bubbles:true}));
              window.dispatchEvent(new Event('pagehide'));
              if(!DB.fallback('round')?.linked)throw Error('no compact checkpoint');
              if(back)window.dispatchEvent(new Event('pageshow'));
            }""",[title,back])
        leave('أول',True)
        p.wait_for_function("async()=> (await DB.read('round11')).data.rows[0].title==='أول'")
        p.wait_for_function("document.querySelector('#q11save').textContent.includes('على هالجهاز')")
        assert p.evaluate("DB.copies().length")==0
        leave('ثاني',False)
        if stale:
            p.evaluate("""async()=>{
              const d=Quick11.snapshot();
              d.data.rows[0].title='مستقل';
              await new Promise((resolve,reject)=>{
                const q=indexedDB.open('muhandis-fieldbook-2');
                q.onsuccess=()=>{
                  const db=q.result,t=db.transaction('pages','readwrite');
                  t.objectStore('pages').put({...d,rev:d.rev+1},'round11');
                  t.oncomplete=()=>{db.close();resolve()};
                  t.onabort=reject;
                };
              });
            }""")
        p.reload()
        p.wait_for_selector('[data-a=quick11]')
        rows=p.evaluate("Quick11.snapshot().data.rows")
        assert rows[0]['title']==('مستقل' if stale else 'ثاني')
        assert [r['before'] for r in rows]==photos
        assert rows[0].get('scan')==({'tag':'retake','version':'D10'} if scanned else None)
        if stale:
            with p.expect_download() as dl:
                click(p,'leaveBackup')
            data=json.loads(dl.value.path().read_text())
            assert p.evaluate('f=>DB.validate(f)',data)
            rescued=data['round']['rows'][0]
            assert rescued['title']=='ثاني' and not rescued['before'] and not rescued.get('scan')
        else:
            assert not p.evaluate('DB.interrupted()')
        p.context.close()
        print('Two interruptions passed, scanned',scanned,'conflict',stale,flush=True)
    b.close()
