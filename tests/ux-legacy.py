"""Offline recovery from old IndexedDB records, including actual download and restore."""
from runpy import run_path
import base64
globals().update(run_path('tests/field-offline.py'))

with sync_playwright() as pw:
    browser=pw.webkit.launch(executable_path=os.getenv('WEBKIT_BIN'))
    device=pw.devices['iPhone 15']
    image=io.BytesIO()
    Image.new('RGB',(48,48),'orange').save(image,'JPEG')
    pic='data:image/jpeg;base64,'+base64.b64encode(image.getvalue()).decode()
    for mode in ['items','entry','draft','round']:
        p=prepared(browser,device)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.evaluate("""async ([mode,pic])=>{
          const entry=(id,site)=>Flow.fresh({id,site,title:'بند '+id,place:'مجلس',before:pic,kind:'paint'});
          const two=entry('two','ب');
          await commit({sites:['أ','ب'],entries:[entry('one','أ'),two]});
          const db=await new Promise(resolve=>{
            const q=indexedDB.open('muhandis-fieldbook-2');q.onsuccess=()=>resolve(q.result);
          });
          const due='10000-01-01';
          await new Promise(resolve=>{
            const tx=db.transaction('pages','readwrite'),s=tx.objectStore('pages');
            if(mode==='items')s.put({...two,items:[null]},'entry:two');
            if(mode==='entry')s.put({...two,due},'entry:two');
            if(mode==='draft')s.put({site:'ب',due,title:'مسودة',before:pic},'draft');
            if(mode==='round')s.put({rev:1,data:{site:'ب',due,memo:'',shared:'',rows:[{
              title:'صبغ',raw:'صبغ',place:'غرفة',kind:'paint',flags:[],take:true,before:pic}]}},'round11');
            tx.oncomplete=resolve;
          });
          db.close();
        }""",[mode,pic])
        def reload():
            p.reload()
            p.wait_for_selector('[data-a=quick11]')
            assert p.evaluate('storageOK')
        reload()
        if mode=='items':
            assert p.evaluate('DB.unreadable(real)')==1
            p.evaluate("""async()=>{await commit({entries:[...all(),Flow.fresh({
              id:'three',site:'أ',title:'ثالث',place:'غرفة',kind:'paint'})]})}""")
            reload()
            assert p.evaluate("DB.read('entry:two')")['items']==[None]
            assert p.evaluate("async()=> (await DB.read('book')).ids.includes('two')")
            p.evaluate("reports()")
            assert 'تقرير جزئي' in p.locator('#app').inner_text()
            p.evaluate("window.print=()=>{};printBook(all(),'الكل')")
            assert 'تقرير جزئي' in p.locator('#paper').text_content()
            p.evaluate("home()")
        else:
            assert '10000-01-01' in p.locator('#bar').inner_text()
            assert p.evaluate('!roundFilters.late[1](all()[1])')
        warnings=[]
        def accept(dialog):
            warnings.append(dialog.message)
            dialog.accept()
        p.on('dialog',accept)
        click(p,'prefs')
        with p.expect_download() as dl:
            click(p,'backup')
        data=json.loads(dl.value.path().read_text())
        assert len(warnings)==1 and ('جزئية' if mode=='items' else '10000-01-01') in warnings[0]
        assert not errors,errors
        p.context.close()
        p=prepared(browser,device)
        restore(p,data,'نسخة جزئية' if mode=='items' else '10000-01-01')
        reload()
        assert p.evaluate('all().length')==2
        assert p.evaluate("all().find(b=>b.id==='one').before")==pic
        if mode=='items':
            p.evaluate("reports()")
            assert 'تقرير جزئي' in p.locator('#app').inner_text()
            assert sorted(p.evaluate('all().map(b=>b.id)'))==['one','three']
        else:
            obj=p.evaluate(dict(entry="all().find(b=>b.id==='two')",draft="draft",round="Quick11.snapshot().data")[mode])
            assert obj['due']=='10000-01-01'
            assert (obj['rows'][0] if mode=='round' else obj)['before']==pic
            assert '10000-01-01' in p.locator('#bar').inner_text()
            assert p.evaluate('!roundFilters.late[1](all()[1])')
        p.context.close()
        print(mode,'offline export, restore and reload passed',flush=True)
    browser.close()
