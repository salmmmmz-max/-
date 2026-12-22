"""WebKit same-tab navigation. Synthetic JPEGs, no external service."""
from runpy import run_path
import base64
import time
globals().update(run_path("tests/field-offline.py"))

with sync_playwright() as pw, ThreadingHTTPServer(('127.0.0.1',0),partial(Shell,directory='public')) as server:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.webkit.launch(executable_path=os.getenv('WEBKIT_BIN'))
    url=f'http://127.0.0.1:{server.server_port}/notebook.html'
    away=url.replace('notebook.html','logo.svg')
    for kind in ['draft','round11']:
        p=browser.new_context(**pw.devices['iPhone 15'],timezone_id='Asia/Qatar',locale='ar-QA').new_page()
        p.set_default_timeout(8000)
        p.add_init_script("""addEventListener('pageshow',e=>{
          if(e.persisted)sessionStorage.back=String(1+Number(sessionStorage.back||0));
        })""")
        p.goto(url)
        p.wait_for_function('!!navigator.serviceWorker.controller && storageOK',timeout=30000)
        image=io.BytesIO()
        Image.new('RGB',(64,64),'orange' if kind=='draft' else 'teal').save(image,'JPEG')
        pic='data:image/jpeg;base64,'+base64.b64encode(image.getvalue()).decode()
        p.evaluate("""async ([key,before])=>{
            if(key==='draft')await DB.draft({title:'أصل',site:'أ',place:'المجلس',kind:'paint',before});
            else await DB.walk({rev:0,data:{site:'أ',shared:'',memo:'',due:'',rows:[
              {place:'المجلس',title:'أصل',before,raw:'صبغ',kind:'paint',flags:[],take:true,local:true,scan:null}]}});
        }""",[kind,pic])
        p.reload()
        name='title' if kind=='draft' else 'qtitle0'
        read="""async key=>{const x=await DB.read(key),r=key==='draft'?x:x?.data?.rows[0];
                  return [r?.title,r?.before]}"""
        for n in range(8):
            p.wait_for_function('storageOK')
            if not p.locator('#form').count():
                if kind=='draft':p.evaluate('newEntry()')
                else:click(p,'quick11')
            title=f'تعديل {n}'
            f=p.locator(f'#form [name={name}]')
            f.fill(title)
            if n%2==0:
                p.wait_for_function("async ([k,t])=>(await ("+read+")(k))[0]===t",arg=[kind,title])
                if n==0:p.wait_for_timeout(3000)
            start=time.monotonic()
            p.goto(away)
            p.goto(url)
            p.wait_for_function('storageOK')
            actual=p.evaluate(read,kind)
            assert actual==[title,pic],(kind,n,actual[0],actual[1]==pic)
            assert time.monotonic()-start<8,'Reopen exceeded eight seconds'
            p.go_back()
            p.go_back()
            p.wait_for_function('storageOK')
            assert p.evaluate(read,kind)==[title,pic]
            print(kind,n,round(time.monotonic()-start,2),'s; cached returns',p.evaluate("sessionStorage.back||0"),flush=True)
        # Playwright may reload instead of restoring a cached page. Exercise
        # persisted lifecycle events separately on a live WebKit form.
        if not p.locator('#form').count():
            if kind=='draft':p.evaluate('newEntry()')
            else:click(p,'quick11')
        p.evaluate('''name=>{
            const el=document.querySelector('#form [name='+name+']');
            el.value='عودة';el.dispatchEvent(new Event('input',{bubbles:true}));
            window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));
        }''',name)
        assert p.evaluate("DB.away && DB.interrupted()")
        assert p.evaluate("DB.load().then(()=>false,()=>true)")
        p.evaluate("window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))")
        p.wait_for_function("async k=>(await ("+read+")(k))[0]==='عودة'",arg=kind)
        assert p.evaluate(read,kind)==['عودة',pic]
        assert not p.evaluate('DB.interrupted()')
        # A different, earlier revision must never replace the new draft.
        key='draft' if kind=='draft' else 'round'
        p.evaluate('''async key=>{
            const x=await DB.read(key==='draft'?key:'round11');
            const value=key==='draft'?x:x.data;
            (key==='draft'?value:value.rows[0]).title='تعارض';
            sessionStorage.setItem('daftar-leave-1:'+key,JSON.stringify({rev:0,value}));
            await DB.recover();
        }''',key)
        assert p.evaluate(read,kind)==['عودة',pic]
        assert p.evaluate('DB.interrupted()')
        print(kind,'persisted event resume and stale-copy protection passed',flush=True)
        p.reload()
        p.wait_for_selector('[data-a=leaveBackup]')
        with p.expect_download() as dl:
            click(p,'leaveBackup')
        exported=json.loads(dl.value.path().read_text())
        record=exported[key] if key=='draft' else exported[key]['rows'][0]
        assert record['title']=='تعارض' and record['before']==pic
        assert p.evaluate(read,kind)==['عودة',pic]
        # An existing stale conflict must not swallow another pre-debounce edit.
        if kind=='draft':p.evaluate('newEntry()')
        else:click(p,'quick11')
        p.locator(f'#form [name={name}]').fill('جديد ٠')
        p.goto(away)
        p.goto(url)
        p.wait_for_function('storageOK')
        buttons=p.locator('[data-a=leaveBackup]')
        assert buttons.count()==2
        for i,expected in enumerate(['تعارض','جديد ٠']):
            with p.expect_download() as dl:
                buttons.nth(i).click()
            exported=json.loads(dl.value.path().read_text())
            record=exported[key] if key=='draft' else exported[key]['rows'][0]
            assert record['title']==expected and record['before']==pic
            assert p.evaluate('(file)=>DB.validate(file)',exported)
        assert p.evaluate(read,kind)==['عودة',pic]
        print(kind,'both recovery downloads verified, durable version unchanged',flush=True)
        p.context.close()
    browser.close()
    server.shutdown()
