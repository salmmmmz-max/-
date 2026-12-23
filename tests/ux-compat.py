"""Real offline readers. Only synthetic JPEGs, clean WebKit profiles and local Git trees."""
import base64
import os
import subprocess
import tempfile
from pathlib import Path
from runpy import run_path

globals().update(run_path('tests/field-offline.py'))
ROOT=Path.cwd()
BASE='3bbd52f509bcbe23360e1653f948cd29373c5660'
PREVIOUS='8c8abff8f20539f71336f74e6dc62f37b7c7db04'
INTERIM='b753cb6da05eb7ca3fdb3f6729a6a4d8f3257087'
def reader(browser,tree):
    try:
        os.chdir(tree)
        p=prepared(browser,pw.devices['iPhone 15'])
        p.set_default_timeout(30000)
        return p
    finally:
        os.chdir(ROOT)

def tree_at(tmp,sha):
    dst=Path(tmp)/sha
    dst.mkdir()
    with subprocess.Popen(['git','archive',sha,'public'],stdout=subprocess.PIPE) as src:
        subprocess.run(['tar','-x','-C',str(dst)],stdin=src.stdout,check=True)
        assert src.wait()==0
    return dst

def jpeg(rgb):
    b=io.BytesIO()
    Image.new('RGB',(32,32),rgb).save(b,format='JPEG')
    return 'data:image/jpeg;base64,'+base64.b64encode(b.getvalue()).decode()

def snapshots(p,kind):
    return p.evaluate("""([kind,pics])=>{
      const key=Materials.key('paint','أبيض'),d={id:'d',type:'receive',site:'أ',key,qty:10,at:1};
      const b={...d,id:'b',site:'ب',qty:21};
      const entry=Flow.fresh({id:'w',site:'ب',place:'غرفة',title:'بند',kind:'paint',before:pics[0]},2);
      const file=events=>({format:'daftar-field-1',book:{sites:['أ','الشرقي','ب'],entries:[entry],materials:{docs:[],events:[b,...events]}},
       draft:{site:'ب',title:'مسودة',before:pics[1]},
       round:{site:'ب',due:'',memo:'جولة',shared:'',rows:[{title:'صبغ',raw:'صبغ',kind:'paint',place:'غرفة',before:pics[2],flags:[]}]}});
      const out={...d,id:'out',type:'issue',qty:6,at:4};
      if(kind==='site')return [file([{...d,site:'الشرقي'}]),file([d,out])];
      if(kind==='clean')return [file([d,out]),file([d,out])];
      const c={...d,id:'count',type:'adjust',qty:2,at:5,note:'جرد'};
      return [file([d,c]),file([d,{...c,id:'other',at:6}])].map(f=>DB.backupHeader?{...f,...DB.backupHeader(f.book)}:f);
    }""",[kind,PICS])

def reopen(p):
    p.reload()
    p.wait_for_selector('[data-a=quick11]')
    assert p.evaluate('storageOK')

def save(p):
    click(p,'prefs')
    with p.expect_download() as download:
        click(p,'backup')
    data=json.loads(download.value.path().read_text())
    assert [data['book']['entries'][0]['before'],data['draft']['before'],data['round']['rows'][0]['before']]==PICS
    reopen(p)
    return data

def blocked(p,data):
    initial=p.evaluate('[book(),draft,Quick11.snapshot().data]')
    click(p,'prefs')
    p.locator('#importer').set_input_files(dict(name='stock.json',mimeType='application/json',buffer=json.dumps(data).encode()))
    p.locator('#error').wait_for(state='visible')
    assert p.locator('#error').inner_text().strip()
    assert not p.get_by_text('مراجعة الاسترجاع',exact=True).count()
    reopen(p)
    assert p.evaluate('[book(),draft,Quick11.snapshot().data]')==initial

def status(p,site,qty):
    return p.evaluate("""([site,qty])=>{
      const events=book().materials.events,key=Materials.key('paint','أبيض');
      const l=s=>Materials.ledger(events,s).materials[key];
      const spend=(site,qty)=>Materials.record(events,{site,qty,key,id:'spend',type:'issue',at:20}).ok;
      return [l(site)?.onHand,spend(site,qty),l('ب').onHand,spend('ب',21)];
    }""",[site,qty])

def make(p,kind,reverse):
    files=snapshots(p,kind)
    if reverse:files.reverse()
    for f in files:
        restore(p,f,'بنضيف')
        reopen(p)
    return save(p)

def parallel_issues(browser,reverse):
    p=reader(browser,ROOT)
    a,b=snapshots(p,'clean')
    b=json.loads(json.dumps(b))
    for i,f in enumerate((a,b)):
        f['book']['entries'].append(dict(f['book']['entries'][0],id='local',site='أ'))
        f['book']['materials']['events'][-1].update(id='issue'+str(i),ref='local' if reverse else '')
    for f in ([b,a] if reverse else [a,b]):
        restore(p,f,'بنضيف')
        reopen(p)
    def check(p):
        assert status(p,'أ',1)==[None,False,21,True]
        assert p.evaluate("""()=>{
          const e=book().materials.events,key=Materials.key('paint','أبيض'),s=Materials.ledger(e,'أ').materials[key];
          return book().entries.length===2&&e.length===4&&s.bookBalance===-2&&s.issued===12&&
            s.recount.length===2&&Materials.record(e,{id:'new',site:'أ',type:'receive',key,at:9,qty:10}).balance.onHand===null;
        }""")
    check(p)
    data=save(p)
    assert data['format']=='daftar-field-2'
    p.context.close()
    # A file already exported by 4708244 carries both issues but no hold.
    old=json.loads(json.dumps(a))
    old['book']['materials']['events'].append(b['book']['materials']['events'][-1])
    for f in [old,data]:
        p=reader(browser,ROOT)
        for attempt in range(2):
            if f is old and not reverse and attempt==0:
                restore(p,f,'تعارض موقع الحركة')
                reopen(p)
                assert status(p,'أ',1)==[None,False,None,False]
                p.evaluate("Supply11.stock(all(),'أ')")
                p.locator('[name=s11review0]').select_option(value='أ')
                p.once('dialog',lambda dialog:dialog.accept())
                click(p,'s11identify')
                p.wait_for_function("book().materials.events.filter(e=>e.shelfProof==='parallel').length===2")
            else:
                restore(p,f,'تعارض جرد')
            reopen(p)
            check(p)
            assert save(p)['format']=='daftar-field-2'
        p.evaluate("Supply11.stock(all(),'أ')")
        click(p,'s11adjust')
        p.locator('[name=s11qty]').fill('4')
        p.locator('[name=s11note]').fill('عدّ فعلي بعد مراجعة الصرف')
        submit(p)
        p.wait_for_function('book().materials.events.length===5')
        reopen(p)
        restore(p,f,'بنضيف')
        reopen(p)
        assert status(p,'أ',9)==[4,False,21,True]
        p.context.close()
    print('Parallel issues',reverse,'both restores twice, 2 entries and photos intact, deficit held, recount 4, B 21',flush=True)

def upgrade_in_place(page):
    # Rebind the very same origin solely for the worker update. Open both
    # new documents with no server, before importing any backup.
    from urllib.parse import urlsplit
    url=page.url
    class NewReader(Shell):
        def end_headers(self):
            self.send_header('Cache-Control','no-store')
            super().end_headers()
    with ThreadingHTTPServer(('127.0.0.1',urlsplit(url).port),partial(NewReader,directory=str(ROOT/'public'))) as server:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            assert page.evaluate("""async()=>{
              const reg=await navigator.serviceWorker.ready;
              return new Promise((resolve,reject)=>{
                const timer=setTimeout(()=>reject(Error('update timeout')),45000);
                reg.onupdatefound=()=>{const w=reg.installing;w.onstatechange=()=>{
                  if(['activated','redundant'].includes(w.state)){clearTimeout(timer);resolve(w.state)}
                }};
                reg.update().catch(reject);
              });
            }""")=='activated'
        finally:
            server.shutdown()
    p=page.context.new_page()
    p.set_default_timeout(30000)
    p.goto(url)
    page.close()
    p.wait_for_selector('[data-a=quick11]')
    assert p.evaluate("storageOK&&typeof DB.backupHeader==='function'")
    return p

def inspect_upgrade(before,old_file,reverse,linked,balance=6):
    p=upgrade_in_place(before)
    def check():
        observed=status(p,'أ' if reverse else 'الشرقي',9)
        print('In-place upgrade linked',linked,'reverse',reverse,observed,flush=True)
        assert observed==([balance,False,21,True] if reverse else [None,False,21,True])
        if not reverse:
            assert status(p,'أ',1)==[None,False,21,True]
            assert p.evaluate("""()=>{
              const e=book().materials.events;
              const entries=all().some(b=>b.site==='الشرقي')?all():[{...all()[0],site:'الشرقي',items:[{kind:'paint',name:'أبيض',coats:2,coverage:5,pack:16,rows:[{l:5,w:6.5}]}]}];
              const p=Materials.plan(entries,'الشرقي');
              return p.ready&&!Materials.purchase(p,e).ok&&Supply11.csv(p,false,'',e)==='';
            }""")
    if not linked and not reverse:
        print('Before identity review',status(p,'الشرقي',9),flush=True)
        assert status(p,'الشرقي',9)==[None,False,None,False]
        p.evaluate("Supply11.stock(all(),'أ')")
        p.locator('[name=s11review0]').select_option(label='الشرقي')
        p.once('dialog',lambda dialog:dialog.accept())
        click(p,'s11identify')
        p.wait_for_function("book().materials.events.some(e=>e.reviewSites?.length===1)")
    check()
    reopen(p)
    check()
    saved=save(p)
    assert [(e['id'],e['site'],e['qty']) for e in saved['book']['materials']['events']]==[(e['id'],e['site'],e['qty']) for e in old_file['book']['materials']['events']]
    p.context.close()

def independent_stock(browser,reverse,issue=False):
    p=reader(browser,ROOT)
    left,right=snapshots(p,'count')
    for f in (left,right):
        f['book']['materials']['events'][-1]['qty']=-6
        f['stockGuard']=p.evaluate('b=>DB.backupHeader(b).stockGuard',f['book'])
    if issue:
        e=right['book']['materials']['events'][-1]
        e.update(type='issue',qty=6)
        del e['note']
        del right['stockGuard']
        right['format']='daftar-field-1'
    if reverse:left,right=right,left
    def check(page,counted):
        want=4 if counted else None
        result=status(page,'أ',9)
        print('Independent stock',reverse,'issue',issue,'counted',counted,result,flush=True)
        assert result==[want,False,21,True]
        assert page.evaluate("book().materials.events.every(e=>!e.reviewSites)")
        assert page.evaluate("book().materials.events.length")==4+counted
    for f in [left,right]:
        restore(p,f,'بنضيف')
    check(p,False)
    for counted in [False,True]:
        if counted:
            p.evaluate("Supply11.stock(all(),'أ')")
            click(p,'s11adjust')
            p.locator('[name=s11qty]').fill('4')
            p.locator('[name=s11note]').fill('تأكيد الجرد')
            submit(p)
            p.wait_for_function('book().materials.events.length===5')
        reopen(p)
        check(p,counted)
        saved=save(p)
        fresh=reader(browser,ROOT)
        for i in range(2):
            restore(fresh,saved,'بنضيف')
            reopen(fresh)
            check(fresh,counted)
        if counted:
            for old in [left,right]:
                restore(fresh,old,'بنضيف')
                reopen(fresh)
                check(fresh,True)
        fresh.context.close()
    p.context.close()

def predecision(browser,v59,v61,reverse,mixed):
    p=reader(browser,v61 if mixed else v59)
    pair=snapshots(p,'count')
    for i,f in enumerate(pair):
        events=f['book']['materials']['events']
        events[-1]['qty']=-6
        if mixed:
            events[-1]['qty']=-3
            if i:events.pop()
            events.append(dict(events[1],id='use'+str(i),type='issue',qty=8 if i else 3,at=3))
        f.pop('stockGuard')
        f.update(p.evaluate('b=>DB.backupHeader(b)',f['book']))
    if reverse:pair.reverse()
    for f in pair:restore(p,f,'بنضيف')
    if not mixed:
        raw=save(p)
        p.context.close()
        p=reader(browser,v61)
        restore(p,raw,'بنضيف')
    reopen(p)
    old=save(p)
    assert status(p,'أ',9)==[None,False,None,False]
    p=upgrade_in_place(p)
    p.evaluate("Supply11.stock(all(),'أ')")
    p.locator('[name=s11review0]').select_option(value='أ')
    p.once('dialog',lambda d:d.accept())
    click(p,'s11identify')
    p.wait_for_function("book().materials.events.every(e=>!e.reviewSites)")
    reopen(p)
    print('61 verified before count',reverse,mixed,status(p,'أ',9),flush=True)
    assert status(p,'أ',9)==[None,False,21,True]
    p.evaluate("Supply11.stock(all(),'أ')")
    click(p,'s11adjust')
    p.locator('[name=s11qty]').fill('4')
    p.locator('[name=s11note]').fill('تأكيد المخزن')
    submit(p)
    n=6 if mixed else 5
    p.wait_for_function('n=>book().materials.events.length===n',arg=n)
    reopen(p)
    after=save(p)
    for f in [old,old,after,after]:
        restore(p,f,'بنضيف')
        reopen(p)
        print('61 replay',reverse,mixed,status(p,'أ',9),flush=True)
        assert status(p,'أ',9)==[4,False,21,True]
        assert len(save(p)['book']['materials']['events'])==n
    if mixed:
        p.evaluate("Supply11.stock(all(),'أ')")
        click(p,'s11adjust')
        p.locator('[name=s11qty]').fill('3')
        p.locator('[name=s11note]').fill('جرد لاحق')
        submit(p)
        p.wait_for_function('book().materials.events.length===7')
        reopen(p)
        assert status(p,'أ',9)==[3,False,21,True]
        latest=save(p)
        fresh=reader(browser,ROOT)
        for f in [latest,latest,old]:
            restore(fresh,f,'بنضيف')
            reopen(fresh)
            print('Later count',reverse,status(fresh,'أ',9),flush=True)
            assert status(fresh,'أ',9)==[3,False,21,True]
            assert len(save(fresh)['book']['materials']['events'])==7
        fresh.context.close()
        # Confirm locally after importing the unresolved export FIRST.
        b2=json.loads(json.dumps(after))
        events=b2['book']['materials']['events']
        events.append(dict(events[0],id='newB',type='receive',site='ب',qty=2,at=10))
        b2.update(p.evaluate('b=>DB.backupHeader(b)',b2['book']))
        b2['counts']=p.evaluate('f=>backupCounts(f)',b2)
        for later in [after,latest,b2]:
            q=reader(browser,ROOT)
            expected=3 if later is latest else 4
            independent=23 if later is b2 else 21
            for f in [old,later,later]:
                restore(q,f,'بنضيف')
                reopen(q)
            assert status(q,'أ',9)==[None,False,None,False]
            intermediate=save(q)
            q.evaluate("Supply11.stock(all(),'أ')")
            q.locator('[name=s11review0]').select_option(value='أ')
            q.once('dialog',lambda d:d.accept())
            click(q,'s11identify')
            q.wait_for_function("book().materials.events.every(e=>!e.reviewSites)")
            reopen(q)
            confirmed=save(q)
            if later is after:
                first_confirmed=confirmed
                first_pending=intermediate
            if later is b2:
                t=reader(browser,ROOT)
                for f in [first_confirmed,old,intermediate]:
                    restore(t,f,'بنضيف')
                    reopen(t)
                    assert status(t,'أ',9)==([None,False,None,False] if f is intermediate else [4,False,21,True])
                t.evaluate("Supply11.stock(all(),'أ')")
                t.locator('[name=s11review0]').select_option(value='أ')
                t.once('dialog',lambda d:d.accept())
                click(t,'s11identify')
                t.wait_for_function("book().materials.events.every(e=>!e.reviewSites)")
                reopen(t)
                for f in [old,intermediate,first_pending]*2:
                    restore(t,f,'بنضيف')
                    reopen(t)
                    print('Second confirmation',reverse,status(t,'أ',9),flush=True)
                    assert status(t,'أ',9)==[4,False,23,True]
                    assert len(save(t)['book']['materials']['events'])==7
                t.context.close()
            for f in [intermediate,old,later,intermediate,old,later]:
                restore(q,f,'بنضيف')
                reopen(q)
                print('61 unresolved first',reverse,status(q,'أ',9),flush=True)
                assert status(q,'أ',9)==[expected,False,independent,True]
                assert len(save(q)['book']['materials']['events'])==(6 if later is after else 7)
            q.context.close()
            q=reader(browser,ROOT)
            for f in [confirmed,intermediate,old]:
                restore(q,f,'بنضيف')
                reopen(q)
                assert status(q,'أ',9)==[expected,False,independent,True]
            q.context.close()
    p.context.close()

def prior_counts(browser,previous,reverse):
    p=reader(browser,previous)
    pair=snapshots(p,'count')
    for f in pair:
        f['book']['materials']['events'][-1]['qty']=-6
        f['stockGuard']=p.evaluate('b=>DB.backupHeader(b).stockGuard',f['book'])
    if reverse:pair.reverse()
    for f in pair:restore(p,f,'بنضيف')
    old=save(p)
    assert status(p,'أ',9)==[None,False,21,True]
    for upgrade in [True,False]:
        q=upgrade_in_place(p) if upgrade else reader(browser,ROOT)
        if not upgrade:
            for _ in range(2):
                restore(q,old,'بنضيف')
                reopen(q)
        assert status(q,'أ',9)==[None,False,None,False]
        q.evaluate("Supply11.stock(all(),'أ')")
        q.locator('[name=s11review0]').select_option(value='أ')
        q.once('dialog',lambda d:d.accept())
        click(q,'s11identify')
        q.wait_for_function('book().materials.events.filter(e=>e.countBasis).length===2')
        reopen(q)
        assert status(q,'أ',9)==[None,False,21,True]
        q.evaluate("Supply11.stock(all(),'أ')")
        click(q,'s11adjust')
        q.locator('[name=s11qty]').fill('4')
        q.locator('[name=s11note]').fill('جرد بعد مراجعة الأصلين')
        submit(q)
        q.wait_for_function('book().materials.events.length===5')
        reopen(q)
        for _ in range(2):
            restore(q,old,'بنضيف')
            reopen(q)
            print('59 held counts',reverse,upgrade,status(q,'أ',9),flush=True)
            assert status(q,'أ',9)==[4,False,21,True]
            assert len(save(q)['book']['materials']['events'])==5
        q.context.close()

def local_counts(browser,base):
    for legacy in [True,False]:
        p=reader(browser,base if legacy else ROOT)
        if legacy:
            make(p,'count',False)
            assert status(p,'أ',13)==[14,True,21,True]
            p=upgrade_in_place(p)
            for _ in range(2):
                assert status(p,'أ',13)==[None,False,21,True]
                reopen(p)
        else:
            f=snapshots(p,'clean')[0]
            f['book']['materials']['events'].pop()
            restore(p,f,'بنضيف')
        p.evaluate("Supply11.stock(all(),'أ')")
        click(p,'s11adjust')
        p.locator('[name=s11qty]').fill('12')
        p.locator('[name=s11note]').fill('عدّ فعلي')
        submit(p)
        p.wait_for_function('n=>book().materials.events.length===n',arg=5 if legacy else 3)
        for _ in range(2):
            reopen(p)
            assert status(p,'أ',13)==[12,False,21,True]
            assert status(p,'أ',12)[1]
        print('In-place counts legacy',legacy,'confirmed 12 twice, B 21',flush=True)
        p.context.close()

def legacy_delivery(browser,base,linked,split=False,count=None):
    # Exercise the original rename, receipt, issue and merge handlers.
    east=reader(browser,base)
    shared=snapshots(east,'clean')[0]
    shared['book']['sites']=['أ','ب']
    wall=shared['book']['entries'][0]
    wall.update(id='wall',site='أ',items=[dict(kind='paint',name='أبيض',coats=2,coverage=5,pack=16,rows=[dict(l=5,w=6.5)])])
    shared['book']['materials']['events'].pop()
    restore(east,shared,'بنضيف')
    east.locator('[data-a=nav][data-v=site]').first.click()
    east.locator('[data-a=rename][data-v="أ"]').click()
    east.locator('#form [name=site]').fill('الشرقي')
    submit(east)
    east.wait_for_function("all()[0].site==='الشرقي'")
    reopen(east)
    renamed=save(east)
    old=reader(browser,base)
    restore(old,shared,'بنضيف')
    old.evaluate("Supply11.stock(all(),'أ')")
    balance=8 if split else 6
    steps=[('s11receive','4'),('s11issue','3'),('s11issue','3')] if split else [('s11receive','2'),('s11issue','6')]
    if count:
        steps=[('s11adjust','6')] if count=='single' else [('s11receive','4'),('s11adjust','10'),('s11issue','4')]
    if count=='serial':
        steps=[('s11receive','4'),('s11adjust','11'),('s11adjust','8')]
    for n,(action,qty) in enumerate(steps,3):
        click(old,action)
        old.locator('[name=s11qty]').fill(qty)
        if action=='s11adjust':old.locator('[name=s11note]').fill('عد فعلي')
        if action=='s11issue':old.locator('[name=s11ref]').select_option('wall' if linked else '')
        submit(old)
        old.wait_for_function('n=>book().materials.events.length===n',arg=n)
    reopen(old)
    issued=save(old)
    for reverse,p,other in [(False,east,issued),(True,old,renamed)]:
        restore(p,other,'بنضيف')
        reopen(p)
        old_file=save(p)
        if count:
            print('Old count before upgrade',count,'reverse',reverse,status(p,'أ' if reverse else 'الشرقي',9),flush=True)
        expected=None if count else balance
        inspect_upgrade(p,old_file,reverse,linked,expected)
        current=reader(browser,ROOT)
        for attempt in range(2):
            if reverse or linked:
                restore(current,old_file,'بنضيف')
            else:
                click(current,'prefs')
                current.locator('#importer').set_input_files(dict(name='old.json',mimeType='application/json',buffer=json.dumps(old_file).encode()))
                current.locator('#sheetTitle').get_by_text('مراجعة الاسترجاع').wait_for()
                site=current.locator('[name=reviewSite0]')
                if not attempt:
                    print('File identity questions',count,site.count(),flush=True)
                    assert site.count()==1 and site.input_value()==''
                    site.select_option(label='الشرقي')
                else:assert not site.count()
                submit(current)
                current.locator('#form').wait_for(state='hidden')
            reopen(current)
            observed=status(current,'أ' if reverse else 'الشرقي',9)
            print('Old rename split',split,'count',count,'linked',linked,'reverse',reverse,observed,flush=True)
            assert observed==[expected if reverse else None,False,21,True]
            if not reverse:
                assert status(current,'أ',1)==[None,False,21,True]
                assert current.evaluate("""()=>{
                  const e=book().materials.events,p=Materials.plan(all(),'الشرقي');
                  return p.ready&&!Materials.purchase(p,e).ok&&Supply11.csv(p,false,'',e)==='';
                }""")
        saved=save(current)
        current.context.close()
        fresh=reader(browser,ROOT)
        restore(fresh,saved,'بنضيف')
        reopen(fresh)
        assert status(fresh,'أ' if reverse else 'الشرقي',9)==observed
        assert fresh.evaluate('book().materials.events.length')==2+len(steps)
        fresh.context.close()

PICS=[jpeg(c) for c in ['orange','blue','green']]
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
    browser=pw.webkit.launch(executable_path=os.getenv('WEBKIT_BIN'))
    print('Offline reader compatibility WebKit',browser.version,flush=True)
    for reverse in [False,True]:parallel_issues(browser,reverse)
    for reverse in [False,True]:
        for issue in [False,True]:independent_stock(browser,reverse,issue)
    v59=tree_at(tmp,'aadfe7d483341b5bf39e77a4c4b9aac8178480de')
    v61=tree_at(tmp,'153d68daf8b4b9906b3949cde08efe3a9f38fa42')
    for reverse in [False,True]:
        prior_counts(browser,v59,reverse)
        for mixed in [True,False]:predecision(browser,v59,v61,reverse,mixed)
    base=tree_at(tmp,BASE)
    local_counts(browser,base)
    for linked in [True,False]:legacy_delivery(browser,base,linked)
    legacy_delivery(browser,base,False,True)
    for case in ['single','mixed','serial']:legacy_delivery(browser,base,False,count=case)
    previous=tree_at(tmp,PREVIOUS)
    interim=tree_at(tmp,INTERIM)
    for kind,site,qty in [('site','الشرقي',9),('count','أ',13)]:
        old=reader(browser,previous)
        unguarded=make(old,kind,False)
        assert status(old,site,qty)==[None,False,21,True]
        old.context.close()
        legacy=reader(browser,base)
        restore(legacy,unguarded,'بنضيف')
        reopen(legacy)
        lost=save(legacy)
        before=status(legacy,site,qty)
        print('Actual 8c8abff to 3bbd52f',kind,before,flush=True)
        assert before==[10 if kind=='site' else 14,True,21,True]
        if kind=='site':
            inspect_upgrade(legacy,lost,False,False)
        else:
            upgraded=upgrade_in_place(legacy)
            for _ in range(2):
                assert status(upgraded,site,qty)==[None,False,21,True]
                assert save(upgraded)['format']=='daftar-field-2'
            upgraded.context.close()
        current=reader(browser,ROOT)
        if kind=='site':
            blocked(current,lost)
            restore(current,unguarded,'تعارض موقع الحركة')
            reopen(current)
            assert status(current,site,qty)==[None,False,21,True]
            assert save(current)['format']=='daftar-field-2'
        else:
            restore(current,lost,'تعارض جرد')
            reopen(current)
            assert status(current,site,qty)==[None,False,21,True]
        current.context.close()
        for reverse in [False,True]:
            p=reader(browser,ROOT)
            protected=make(p,kind,reverse)
            assert protected['format']=='daftar-field-2'
            assert status(p,site,qty)==[None,False,21,True]
            p.context.close()
            for path in [base,interim]:
                legacy=reader(browser,path)
                restore(legacy,snapshots(legacy,'clean')[0],'بنضيف')
                reopen(legacy)
                blocked(legacy,protected)
                assert status(legacy,'أ',9)==[4,False,21,True]
                healthy=save(legacy)
                legacy.context.close()
                current=reader(browser,ROOT)
                restore(current,healthy,'بنضيف')
                reopen(current)
                assert status(current,'أ',9)==[4,False,21,True]
                save(current)
                current.context.close()
            current=reader(browser,ROOT)
            for _ in range(2):
                restore(current,protected,'بنضيف')
                reopen(current)
                assert status(current,site,qty)==[None,False,21,True]
                if kind=='site':assert status(current,'أ',9)==[None,False,21,True]
                assert save(current)['book']['materials']==protected['book']['materials']
            print('Protected round trip',kind,reverse,'old readers rejected, healthy 4 refused 9, B 21, three JPEGs intact',flush=True)
            current.context.close()
    browser.close()
