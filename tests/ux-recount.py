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
      return [file('left',a,3),file('right',b,7)].map(f=>({...f,...DB.backupHeader(f.book)}));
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
        second['book']['materials']['events']=p.evaluate('book().materials.events')
        second['book']['materials']['events'].append(dict(second['book']['materials']['events'][0],id='real-second',at=2000000000000))
        second.update(p.evaluate('b=>DB.backupHeader(b)',second['book']))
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

def parallel_delivery(browser,device,reverse):
    p=prepared(browser,device)
    counted,shipment=p.evaluate("""()=>{
      const item=Flow.fresh({id:'wall',site:'أ',place:'غرفة',title:'حائط',kind:'paint'},2);
      item.items=[{name:'أبيض',kind:'paint',coats:2,coverage:5,pack:16,rows:[{l:5,w:6.5}]}];
      const key=Materials.key('paint','أبيض'),base={id:'base',site:'أ',type:'receive',key,qty:10,at:1};
      const fork=qty=>[base,{...base,id:'c'+qty,type:'adjust',qty:qty-10,note:'جرد',at:2}];
      const events=Materials.mergeEvents(fork(8),fork(12)).events;
      events.push({...base,id:'siteB',site:'ب',qty:21});
      const file=events=>{const book={entries:[item],sites:['أ','ب'],materials:{events,docs:[]}};return {...DB.backupHeader(book),book}};
      return [file(Materials.recount(events,{...base,id:'count',qty:12,note:'فعلي',at:180003}).events),
        file([...events,{...base,id:'shipment',qty:2,at:3}])];
    }""")
    local,other=(shipment,counted) if reverse else (counted,shipment)
    def verify(expected):
        p.reload()
        p.wait_for_selector('[data-a=quick11]')
        assert p.evaluate('storageOK')
        qty,received,b,allowed,csv=p.evaluate("""()=>{
          const e=book().materials.events,key=Materials.key('paint','أبيض');
          const shelf=s=>Materials.ledger(e,s).materials[key];
          return [shelf('أ').onHand,shelf('أ').received,shelf('ب').onHand,
            Materials.record(e,{...e[0],id:'out',type:'issue',qty:13,at:200000}).ok,
            Supply11.csv(Materials.plan(all(),'أ'),false,'',e)];
        }""")
        assert (qty,received,b,allowed)==(expected,12,21,False),(qty,received,b,allowed)
        if expected is None:
            assert csv==''
        else:
            assert '"13","لتر","12","1"' in csv,csv
    restore(p,local,'بنضيف')
    for _ in range(2):
        restore(p,other,'تعارض جرد')
        verify(None)
    click(p,'supply11')
    if p.locator('[data-a=s11site]').count():click(p,'s11site')
    click(p,'s11stock')
    click(p,'s11adjust')
    p.locator('[name=s11qty]').fill('12')
    p.locator('[name=s11note]').fill('شامل الشحنة')
    submit(p)
    p.wait_for_function('book().materials.events.length===7')
    verify(12)
    for old in [local,other]:
        restore(p,old,'مطابق')
        verify(12)
    print('Concurrent receipt, reverse',reverse,'held, recounted 12, issue 13 blocked, CSV shortage 1, B 21',flush=True)
    p.context.close()

def site_conflict(browser,device,reverse):
    p=prepared(browser,device)
    east,old=p.evaluate("""()=>{
      const key=Materials.key('paint','أبيض');
      const base={id:'receipt',type:'receive',key,site:'أ',qty:10,at:1};
      const initial={docs:[],events:[base,{...base,id:'other',site:'ب',qty:21}]};
      const file=(site,materials)=>({format:'daftar-field-1',book:{entries:[],sites:[site,'ب'],materials}});
      return [file('الشرقي',Materials.renameSite(initial,'أ','الشرقي')),
        file('أ',{docs:[],events:Materials.record(initial.events,{...base,id:'out',type:'issue',qty:6,at:2}).events})];
    }""")
    local,other=(old,east) if reverse else (east,old)
    restore(p,local,'بنضيف')
    for _ in range(2):
        restore(p,other,'تعارض موقع الحركة')
        p.reload()
        p.wait_for_selector('[data-a=quick11]')
        assert p.evaluate('storageOK')
        for site in ['الشرقي','أ']:
            result=p.evaluate("""site=>{
              const e=book().materials.events,key=Materials.key('paint','أبيض');
              const item=Flow.fresh({id:'wall',site,place:'غرفة',title:'حائط',kind:'paint'},2);
              item.items=[{name:'أبيض',kind:'paint',coats:2,coverage:5,pack:16,rows:[{l:5,w:6.5}]}];
              const shelf=s=>Materials.ledger(e,s).materials[key];
              const spend=s=>Materials.record(e,{id:'test',site:s,type:'issue',qty:9,at:3,key}).ok;
              return [e.length,shelf(site).onHand,spend(site),shelf('ب').onHand,spend('ب'),
                Supply11.csv(Materials.plan([item],site),false,'',e)];
            }""",site)
            assert result==[3,None,False,21,True,''],result
    p.evaluate("Supply11.stock(all(),'الشرقي')")
    assert 'تعارض موقع الحركة' in p.locator('#form').inner_text()
    assert not p.locator('[data-a=s11issue],[data-a=s11adjust]').count()
    p.context.close()
    print('Site rename, reverse',reverse,'both held after two offline restores, issue 9 and CSV blocked, B 21 usable',flush=True)

def verified_name(browser,device):
    p=prepared(browser,device)
    first,second=p.evaluate("""()=>{
      const key=Materials.key('paint','أبيض');
      const base={id:'same',type:'receive',key,site:'الشرقي',qty:10,at:1};
      const file=(site,events)=>({format:'daftar-field-1',book:{entries:[],sites:[site],materials:{docs:[],events}}});
      return [file('الشرقي',[base]),file('أ',[{...base,site:'أ'},{...base,site:'أ',id:'i',type:'issue',qty:6,at:2}])];
    }""")
    restore(p,first,'بنضيف')
    p.locator('[data-a=nav][data-v=site]').first.click()
    p.locator('[data-a=rename][data-v="الشرقي"]').click()
    p.locator('#form [name=site]').fill('أ')
    submit(p)
    p.wait_for_function("book().materials.events[0].site==='أ'")
    p.reload()
    for _ in range(2):
        restore(p,second,'بنضيف')
        p.reload()
        p.wait_for_selector('[data-a=quick11]')
        assert p.evaluate("""()=>{
          const e=book().materials.events,key=Materials.key('paint','أبيض');
          return e.length===2&&Materials.ledger(e,'أ').materials[key].onHand===4&&
            !Materials.record(e,{id:'over',site:'أ',type:'issue',qty:9,at:3,key}).ok;
        }""")
    print('Explicit rename on original before restore: 10 minus 6 leaves 4, issue 9 refused twice offline',flush=True)
    p.context.close()

with sync_playwright() as pw:
    browser=pw.webkit.launch(executable_path=os.getenv('WEBKIT_BIN'))
    print('WebKit',browser.version,flush=True)
    verified_name(browser,pw.devices["iPhone 15"])
    for reverse in [False,True]:
        site_conflict(browser,pw.devices["iPhone 15"],reverse)
    for reverse in [False,True]:
        parallel_delivery(browser,pw.devices["iPhone 15"],reverse)
    for a,b,actual in [(12,12,12),(8,8,8),(12,8,10),(8,12,0)]:
        run(browser,pw.devices['iPhone 15'],a,b,actual)
    browser.close()
