"""Full and partial material orders, before and after restoring a real backup offline."""
from runpy import run_path
globals().update(run_path('tests/field-offline.py'))

def order(p,partial):
    p.locator('#scope').select_option('أ')
    click(p,'supply11')
    if p.locator('[name=s11verified]').is_visible():
        p.locator('[name=s11verified]').check()
    def marked(text):
        assert ('حصر جزئي' in text)==partial,text[:200]
    marked(p.locator('#form').inner_text())
    marked(p.locator('#message').input_value())
    with p.expect_download() as dl:
        click(p,'s11csv')
    marked(dl.value.path().read_text())
    click(p,'s11approve')
    marked(p.locator('#form').inner_text())
    assert p.locator('[name=s11q0]').input_value()=='16'
    if partial:
        submit(p)
        p.locator('#error').filter(has_text='النقص').wait_for()
        assert p.evaluate('!book().materials?.events.length')
        p.locator('[name=s11partial]').check()
    else:
        assert p.locator('[name=s11partial]').count()==0
    submit(p)
    p.wait_for_function('book().materials?.events.length===1')
    p.reload()
    p.wait_for_selector('#scope')
    e=p.evaluate('book().materials.events[0]')
    assert (e['type'],e['site'],e['qty'])==('order','أ',16)
    assert p.evaluate("Q.calc(all().find(b=>b.site==='ب').items[0]).need")==48
    assert p.evaluate("!book().materials.events.some(e=>e.site==='ب')")
    p.context.close()

with sync_playwright() as pw:
    b=pw.webkit.launch(executable_path=os.getenv('WEBKIT_BIN'))
    device=pw.devices['iPhone 15']
    for broken in [True,False]:
        p=prepared(b,device)
        p.evaluate("""async broken=>{
          function paint(site,id,l){
            const e=Flow.fresh({site,id,title:'صبغ',kind:'paint',place:'مجلس'});
            e.items=[{name:'أبيض',kind:'paint',rows:[{l,w:1}],coats:2,coverage:5,pack:16}];
            return e;
          }
          const entries=[paint('أ','one',40),paint('ب','other',120)];
          if(broken)entries.push(paint('أ','two',80));
          await commit({entries,sites:['أ','ب']});
          if(!broken)return;
          const db=await new Promise(r=>{const q=indexedDB.open('muhandis-fieldbook-2');q.onsuccess=()=>r(q.result)});
          await new Promise(r=>{
            const tx=db.transaction('pages','readwrite');
            entries[2].items.push(null);
            tx.objectStore('pages').put(entries[2],'entry:two');
            tx.oncomplete=r;
          });
          db.close();
        }""",broken)
        p.reload()
        p.wait_for_selector('#scope')
        if broken:
            p.on('dialog',lambda d:d.accept())
            click(p,'prefs')
            with p.expect_download() as dl:
                click(p,'backup')
            data=json.loads(dl.value.path().read_text())
            click(p,'close')
        order(p,broken)
        print('Local partial' if broken else 'Full control','passed',flush=True)
        if broken:
            p=prepared(b,device)
            restore(p,data,'نسخة جزئية')
            p.reload()
            p.wait_for_selector('#scope')
            order(p,True)
            print('Restored partial passed',flush=True)
    b.close()
