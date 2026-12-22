"""WebKit, network unavailable after first open. Simulate an IndexedDB failure."""
from runpy import run_path
globals().update(run_path('tests/field-offline.py'))
with sync_playwright() as pw:
    browser=pw.webkit.launch(executable_path=os.getenv('WEBKIT_BIN'))
    p=prepared(browser,{**pw.devices['iPhone 15'],'viewport':{'width':393,'height':760}})
    p.evaluate("newEntry()")
    site='الوكرة'*7
    p.locator('#form [name=site]').fill(site)
    p.locator('#form [name=place]').fill('المجلس')
    submit(p)
    p.locator('#error').wait_for()
    p.wait_for_function("document.querySelector('#error').getBoundingClientRect().bottom<=document.querySelector('.foot').getBoundingClientRect().top",timeout=2200)
    p.evaluate("""() => {DB.draft=DB.put=async()=>{throw new DOMException('Database closed','InvalidStateError')}}""")
    p.locator('#form [name=title]').fill('تقشّر')
    submit(p)
    p.locator('[data-a=noteBackup]').wait_for()
    assert 'Database closed' not in p.locator('#error').inner_text()
    with p.expect_download() as download:click(p,'noteBackup')
    data=json.loads(download.value.path().read_text())
    assert data['draft']['title']=='تقشّر' and data['draft']['site']==site
    assert p.evaluate('(data)=>DB.validate(data)',data)
    p.reload()
    p.wait_for_selector('[data-a=quick11]')
    p.evaluate('async s=>{await commit({sites:[s]});site=s;home()}',site)
    for tab in ['home','report']:
        p.locator(f'[data-a=nav][data-v={tab}]').first.click()
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),tab
    p.evaluate("async()=>{await commit({sites:['أ','ب'],entries:[Flow.fresh({site:'أ',place:'مجلس',id:'test',kind:'paint',title:'تجربة',recoveredDraft:true},5)]});site='أ';render()}")
    p.locator('[data-a=mode][data-v=open]').click()
    p.locator('#scope').select_option('ب')
    assert p.evaluate("site==='ب' && reportList().length===0")
    p.evaluate('newEntry(all()[0])')
    submit(p)
    p.wait_for_function('all()[0].recoveredDraft===false')
    print('Offline note validation, emergency download, long site name passed')
    p.evaluate('''()=>{openEntry(all()[0].id);window.putNote=DB.put;
      DB.put=async()=>{throw new DOMException('full','QuotaExceededError')}}''')
    photo(p,'pick','orange')
    p.locator('[data-a=saveShot]').wait_for()
    src=p.locator('#sheet img').get_attribute('src')
    assert not p.evaluate('async()=>(await DB.load()).entries[0].before')
    with p.expect_download() as dl:click(p,'saveShot')
    import base64
    assert dl.value.path().read_bytes()==base64.b64decode(src.split(',')[1])
    submit(p)
    p.locator('#error').wait_for()
    assert p.locator('#sheet img').get_attribute('src')==src
    p.evaluate('()=>{DB.put=window.putNote}')
    submit(p)
    p.wait_for_function('!sheet.open')
    p.reload()
    p.wait_for_selector('[data-a=quick11]')
    assert p.evaluate('async()=>(await DB.load()).entries[0].before')==src
    print('Existing note JPEG survived quota errors, download, retry and offline reload')
    p.evaluate('''async()=>{
      const transaction=IDBDatabase.prototype.transaction;
      IDBDatabase.prototype.transaction=function(...args){
        window.held=this;return transaction.apply(this,args);
      };
      await DB.load();held.close();
      await DB.draft({title:'مسودة بعد الإغلاق',site:'أ',place:'غرفة',kind:'paint'});
      for(const id of ['n1','n2']){
        const b=Flow.fresh({id,site:'أ',place:'غرفة',kind:'paint',title:id},6);
        await commit({entries:[...all(),b]});
      }
    }''')
    p.reload()
    p.wait_for_selector('[data-a=quick11]')
    assert p.evaluate("async()=>(await DB.read('draft')).title")=='مسودة بعد الإغلاق'
    assert sorted(p.evaluate("async()=>(await DB.load()).entries.map(x=>x.id)"))==['n1','n2','test']
    print('Closed handle recovered draft and two distinct saves after offline reload')
    # Simulate WebKit's poisoned document factory without disturbing the
    # browser's storage process. The blank frame uses its native factory.
    p.evaluate("""async()=>{
      const transaction=IDBDatabase.prototype.transaction;
      IDBDatabase.prototype.transaction=function(...args){
        window.held=this;return transaction.apply(this,args)
      };
      await DB.load();
      window.failName='QuotaExceededError';
      indexedDB.open=()=>{
        throw new DOMException('Connection to Indexed Database server lost. Refresh the page to try again',failName);
      };
      held.close();
    }""")
    assert p.evaluate("DB.load().then(()=>false,e=>e.name)")=='QuotaExceededError'
    assert p.locator('iframe').count()==0
    p.evaluate("window.failName='UnknownError'")
    for n in [1,2]:
        p.evaluate("""async n=>{
          if(n===2)window.held.close();
          await Promise.all([DB.draft({title:'استعادة '+n}),DB.load()]);
          const frame=document.querySelector('iframe');
          if(!frame.hidden||frame.contentWindow.location.href!=='about:blank')throw Error('not blank');
          const api=frame.contentWindow.IDBDatabase.prototype,tx=api.transaction;
          api.transaction=function(...args){window.held=this;return tx.apply(this,args)};
          await DB.load();
          for(const suffix of ['أ','ب'])await commit({sites:[...book().sites,suffix+n]});
        }""",n)
        assert p.locator('iframe').count()==1
    p.evaluate("window.dispatchEvent(new Event('pagehide'))")
    assert p.locator('iframe').count()==0
    assert p.evaluate("DB.load().then(()=>false,()=>true)")
    p.evaluate("window.dispatchEvent(new Event('pageshow'))")
    assert p.evaluate("async()=>(await DB.read('draft')).title")=='استعادة 2'
    p.reload()
    p.wait_for_selector('[data-a=quick11]')
    assert p.evaluate("async()=>(await DB.load()).sites.slice(-4)")==['أ1','ب1','أ2','ب2']
    assert p.evaluate("async()=>(await DB.read('draft')).title")=='استعادة 2'
    print('Two injected factory losses, 4 saves, pagehide cleanup and offline reload passed')
    # Editing, assigning, follow-up and rename have no automatic draft. Ask once
    # on discarded input. Untouched and auto-saved forms close without a prompt.
    prompts=[]
    def protect(dialog):
        prompts.append(dialog.message)
        if len(prompts)%2:dialog.dismiss()
        else:dialog.accept()
    p.on('dialog',protect)
    for action,name in [('record(all()[0])','note'),("step(all()[0],'assign')",'who'),
                        ('newEntry(all()[0])','title'),("editSite('أ')",'site')]:
        n=len(prompts)
        p.evaluate(action)
        click(p,'close')
        assert not p.evaluate('sheet.open') and len(prompts)==n
        p.evaluate(action)
        control=p.locator('#form [name='+name+']').first
        control.fill('تغيير غير محفوظ')
        p.keyboard.press('Escape')
        p.wait_for_function('sheet.open')
        assert len(prompts)==n+1 and control.input_value()=='تغيير غير محفوظ'
        click(p,'close')
        assert not p.evaluate('sheet.open') and len(prompts)==n+2
    p.evaluate('newEntry()')
    p.locator('#form [name=title]').fill('مسودة تلقائية')
    p.wait_for_function("document.querySelector('#noteState').textContent.includes('انحفظت')")
    click(p,'close')
    assert len(prompts)==8
    assert p.evaluate("async()=>(await DB.read('draft')).title")=='مسودة تلقائية'
    print('Four forms guarded, one decision per attempt, no prompt for automatic draft')
    p.evaluate('''()=>{
        newEntry();
        window.refusals=0;
        IDBDatabase.prototype.transaction=function(){
            refusals++;
            throw new DOMException('closed','InvalidStateError');
        };
    }''')
    p.locator('#form [name=title]').fill('لم تحفظ بعد')
    p.locator('[data-a=noteBackup]').wait_for()
    assert p.evaluate('refusals')==2
    assert 'انحفظت' not in p.locator('#noteState').inner_text()
    with p.expect_download() as copy:click(p,'noteBackup')
    assert json.loads(copy.value.path().read_text())['draft']['title']=='لم تحفظ بعد'
    print('Second refusal stops, unsaved text still exportable')
    browser.close()
