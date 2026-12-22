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
        return prepared(browser,pw.devices['iPhone 15'])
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
        for _ in range(2):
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

PICS=[jpeg(c) for c in ['orange','blue','green']]
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
    browser=pw.webkit.launch(executable_path=os.getenv('WEBKIT_BIN'))
    print('Offline reader compatibility WebKit',browser.version,flush=True)
    for reverse in [False,True]:parallel_issues(browser,reverse)
    base=tree_at(tmp,BASE)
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
        legacy.context.close()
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
