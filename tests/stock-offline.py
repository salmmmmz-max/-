"""Run from repository root with Python Playwright, WebKit and Pillow."""
import json
import os
from runpy import run_path

helpers = run_path("tests/field-offline.py")
click, restore = helpers["click"], helpers["restore"]
with helpers["sync_playwright"]() as pw:
    browser = pw.webkit.launch(executable_path=os.getenv("WEBKIT_BIN"))
    page = helpers["prepared"](browser, pw.devices["iPhone 15"])
    local, remote = page.evaluate("""()=>{
        const key=Materials.key('paint','A');
        const e=(id,at,type,qty,extra)=>({id,at,type,qty,key,site:'أ',...extra});
        const r=e('R',3,'receive',10,{order:'O'}),c=e('C',4,'settle',10,{ref:'R',use:'count'});
        const skip=e('S',7,'settle',10,{ref:'R',use:'skip'}),issue=e('I',6,'issue',4,{ref:'i'});
        const item=Flow.fresh({id:'i',site:'أ',place:'المجلس',kind:'paint',title:'صبغ'},3);
        item.items=[{name:'A',kind:'paint',thinnerName:'T-17',rows:[{l:30,w:1}],coats:2,coverage:5,pack:16}];
        const file=events=>({format:'daftar-field-1',book:{sites:['أ'],entries:[item],materials:{docs:[],events}}});
        return [file([r,c,skip]),file([r,c,issue])];
    }""")
    restore(page, local, 'بنضيف')
    restore(page, remote, 'حركة مخزن')
    page.reload()
    page.wait_for_function("book().materials?.pending?.length===1")
    state = page.evaluate("book().materials")
    assert state['pending'][0]['event']['id'] == 'I'
    assert state['pending'][0]['ref'] == 'R'
    assert not state['pending'][0]['done']
    assert page.evaluate("Materials.ledger(book().materials.events,'أ').materials[Materials.key('paint','A')]?.onHand??0") == 0
    click(page, 'supply11')
    if page.locator('[data-a=s11site]').count():
        click(page, 's11site')
    click(page, 's11stock')
    assert 'حركات من نسخة ثانية' in page.locator('#form').inner_text()
    click(page, 'close')
    restore(page, remote, 'مطابق')
    assert page.evaluate("book().materials") == state
    click(page, 'prefs')
    with page.expect_download() as download:
        click(page, 'backup')
    saved = json.loads(download.value.path().read_text())
    assert saved['book']['materials'] == state
    page.context.close()
    page = helpers["prepared"](browser, pw.devices["iPhone 15"])
    restore(page, saved, 'بنضيف')
    page.reload()
    page.wait_for_function("book().materials?.pending?.length===1")
    assert page.evaluate("book().materials") == state
    print("Offline material conflicts, ledger, export and restore passed on WebKit", browser.version)

    page.context.close()
    page = helpers["prepared"](browser, pw.devices["iPhone 15"])
    submit=helpers['submit']
    del local['book']['materials']
    restore(page, local, 'بنضيف')
    page.evaluate('quantities(all()[0],0)')
    submit(page)
    page.wait_for_function("all()[0].items[0].coats==='2'")
    page.reload()
    page.wait_for_function("all()[0]?.items[0]?.thinnerName==='T-17'")
    click(page,'supply11')
    if page.locator('[data-a=s11site]').count():click(page,'s11site')
    if page.locator('[name=s11verified]').is_visible():page.locator('[name=s11verified]').check()
    click(page,'s11approve')
    assert page.locator('[name=s11q0]').input_value()=='16'
    submit(page)
    for action,value in [('s11receive','١٠'),('s11issue','٦'),('s11return','٢')]:
        click(page,action)
        page.locator('[name=s11qty]').fill(value)
        submit(page)
    page.wait_for_function("book().materials.events.some(e=>e.type==='return')")
    state=page.evaluate('book().materials')
    assert len(state['docs'])==1
    click(page,'close')
    click(page,'prefs')
    with page.expect_download() as dl:click(page,'backup')
    saved=json.loads(dl.value.path().read_text())
    assert saved['book']['materials']==state
    page.context.close()
    page=helpers['prepared'](browser,pw.devices['iPhone 15'])
    restore(page,saved,'بنضيف')
    restore(page,saved,'مطابق')
    page.reload()
    page.wait_for_function("book().materials?.docs?.length===1")
    assert page.evaluate("book().materials")==state
    assert page.evaluate("Materials.ledger(book().materials.events,'أ').materials[Materials.key('paint','A')].onHand")==6
    print('Approved 16, received 10, issued 6, returned 2, 6 on hand after replay')
    page.locator('[data-a=nav][data-v=site]').first.click()
    click(page,'rename')
    page.locator('#form [name=site]').fill('ب')
    submit(page)
    page.wait_for_function("all()[0].site==='ب'")
    page.reload()
    page.wait_for_function("book().materials?.docs?.[0].site==='ب'")
    assert page.evaluate("Materials.ledger(book().materials.events,'ب').materials[Materials.key('paint','A')].onHand")==6
    assert page.evaluate("book().materials.events.every(e=>e.site==='ب')")
    print('Renamed site retains the order and 6 L after reload')
    # Reproduce a D11 save that rewrites metadata and knows nothing about stock.
    page.evaluate('''async()=>{
        const db=await new Promise(resolve=>{
            const r=indexedDB.open('muhandis-fieldbook-2',1);
            r.onsuccess=()=>resolve(r.result);
        });
        await new Promise((resolve,reject)=>{
            const tx=db.transaction('pages','readwrite'),s=tx.objectStore('pages');
            tx.oncomplete=resolve;tx.onabort=reject;
            const r=s.get('book');
            r.onsuccess=()=>{
                const {rev,sites,ids}=r.result;
                s.put({rev:rev+1,sites,ids},'book');s.put(rev+1,'rev');
            };
        });
        db.close();
    }''')
    page.reload()
    page.wait_for_function("book().materials?.docs?.[0].site==='ب'")
    assert page.evaluate("Materials.ledger(book().materials.events,'ب').materials[Materials.key('paint','A')].onHand")==6
    print('D11 metadata rewrite retained order and stock')
    browser.close()
