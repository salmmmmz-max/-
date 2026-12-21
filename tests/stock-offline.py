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
        item.items=[{name:'A',kind:'paint',rows:[{l:30,w:1}],coats:2,coverage:5,pack:16}];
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
    browser.close()
