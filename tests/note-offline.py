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
    browser.close()
