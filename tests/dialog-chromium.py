"""Repeated Escape must not silently discard input or lock the background."""
from runpy import run_path
globals().update(run_path("tests/field-offline.py"))
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'))
    p=prepared(browser,pw.devices['Pixel 7'])
    p.evaluate("""async()=>{await commit({sites:['أ'],entries:[Flow.fresh({site:'أ',place:'مجلس',id:'t',kind:'paint',title:'صبغ'},5)]})}""")
    dialogs=[]
    def decide(d):
        dialogs.append(d.message)
        if len(dialogs)%5:d.dismiss()
        else:d.accept()
    p.on('dialog',decide)
    for action,name in [('record(all()[0])','note'),("step(all()[0],'assign')",'who'),
                        ('newEntry(all()[0])','title'),("editSite('أ')",'site'),('quantities(all()[0],-1)','name')]:
        p.evaluate(action)
        field=p.locator('#form [name='+name+']').first
        field.fill('اختبار الإغلاق')
        for i in range(5):
            n=len(dialogs)
            p.keyboard.press('Escape')
            p.wait_for_timeout(160)
            state=p.evaluate("[sheet.open,document.body.classList.contains('modal')]")
            assert state==[i<4,i<4] and len(dialogs)==n+1,(action,i,state,dialogs)
            if i<4:assert field.input_value()=='اختبار الإغلاق'
    print(browser.version,len(dialogs),'decisions, 5 forms retained and unlocked')
    browser.close()
