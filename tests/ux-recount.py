"""Conflicting counts in two copies of the same shelf. Only a fresh count unlocks it."""
from runpy import run_path
globals().update(run_path('tests/field-offline.py'))

def run(browser,device,a,b,actual):
    p=prepared(browser,device)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    local,incoming=p.evaluate("""([a,b])=>{
      const item=Flow.fresh({id:'p',site:'أ',place:'غرفة',title:'حائط',kind:'paint'},2);
      item.items=[{name:'أبيض',kind:'paint',coats:2,coverage:5,pack:16,rows:[{l:50,w:1}]}];
      const key=Materials.key('paint','أبيض');
      const shared={id:'receive',type:'receive',site:'أ',key,qty:10,at:1};
      const file=(id,n,at)=>({format:'daftar-field-1',book:{sites:['أ'],entries:[item],
        materials:{docs:[],events:[shared,{...shared,id,type:'adjust',qty:n-10,at,note:'جرد'}]}}});
      return [file('left',a,3),file('right',b,7)];
    }""",[a,b])
    def reopen():
        p.reload()
        p.wait_for_selector('[data-a=quick11]')
        assert p.evaluate('storageOK')
    def shelf():
        return p.evaluate("Materials.ledger(book().materials.events,'أ').materials[Materials.key('paint','أبيض')]")
    restore(p,local,'بنضيف')
    reopen()
    assert shelf()['onHand']==a
    for _ in range(2):
        restore(p,incoming,'تعارض جرد')
        reopen()
        assert shelf()['onHand'] is None and shelf()['recount']==['left','right']
        assert p.evaluate("book().materials.events.length===3")
        assert p.evaluate("""()=>{
          const e=book().materials.events;
          return !Materials.record(e,{...e[0],id:'issue',type:'issue',qty:13}).ok&&
            !Materials.purchase(Materials.plan(all(),'أ'),e).ok;
        }""")
    click(p,'supply11')
    if p.locator('[data-a=s11site]').count():click(p,'s11site')
    if p.locator('[name=s11verified]').is_visible():p.locator('[name=s11verified]').check()
    assert 'تعارض جرد' in p.locator('#form').inner_text()
    assert not p.locator('[data-a=s11approve],[data-a=s11csv]').count()
    click(p,'s11stock')
    assert 'الرصيد معلّق' in p.locator('#form').inner_text()
    assert not p.locator('[data-a=s11take],[data-a=s11issue]').count()
    click(p,'s11adjust')
    assert not p.locator('[name=s11qty]').input_value()
    p.locator('[name=s11qty]').fill(str(actual))
    p.locator('[name=s11note]').fill('عد فعلي جديد')
    submit(p)
    p.wait_for_function('book().materials.events.length===4')
    reopen()
    assert shelf()['onHand']==actual
    for old in [local,incoming]:
        restore(p,old,'مطابق')
        reopen()
        assert shelf()['onHand']==actual
        assert p.evaluate('book().materials.events.length===4')
    assert p.evaluate("""n=>{
      const e=book().materials.events;
      return !Materials.record(e,{...e[0],id:'issue',type:'issue',qty:n+1}).ok&&
        Materials.purchase(Materials.plan(all(),'أ'),e).ok;
    }""",actual)
    # An independent receipt of the same size is a movement, not a count.
    if actual==10:
        second=json.loads(json.dumps(local))
        second['book']['materials']['events']=[dict(second['book']['materials']['events'][0],id='real-second')]
        for _ in range(2):
            restore(p,second,'بنضيف')
            reopen()
            assert shelf()['onHand']==20 and shelf()['received']==20
        click(p,'prefs')
        with p.expect_download() as dl:
            click(p,'backup')
        saved=json.loads(dl.value.path().read_text())
        p.context.close()
        p=prepared(browser,device)
        restore(p,saved,'بنضيف')
        reopen()
        assert shelf()['onHand']==20 and shelf()['received']==20
        assert p.evaluate('book().materials.events.length===5')
        print('Equal receipts counted separately, repeated restore and offline backup round trip passed',flush=True)
    assert not errors,errors
    print('Counts',a,b,'held across two offline restores, recounted',actual,'old snapshots replayed safely',flush=True)
    p.context.close()

with sync_playwright() as pw:
    browser=pw.webkit.launch(executable_path=os.getenv('WEBKIT_BIN'))
    print('WebKit',browser.version,flush=True)
    for a,b,actual in [(12,12,12),(8,8,8),(12,8,10),(8,12,0)]:
        run(browser,pw.devices['iPhone 15'],a,b,actual)
    browser.close()
