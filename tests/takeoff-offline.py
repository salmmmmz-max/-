"""Offline checks of the takeoff form. Use the shared engine for warning cases."""
from runpy import run_path
globals().update(run_path('tests/field-offline.py'))
with sync_playwright() as pw:
    browser=pw.webkit.launch(executable_path=os.getenv('WEBKIT_BIN'))
    p=prepared(browser,pw.devices['iPhone 15'])
    data=p.evaluate("""()=>{
        const b=Flow.fresh({id:'i',site:'أ',place:'المجلس',kind:'paint',title:'صبغ'},3);
        b.items=[{kind:'paint',rows:[{l:20,w:3,subtract:20}],coats:2,coverage:5,pack:''}];
        return {format:'daftar-field-1',book:{sites:['أ'],entries:[b]}};
    }""")
    restore(p,data,'بنضيف')
    p.evaluate('quantities(all()[0],0)')
    def f(name):return p.locator('#form [name='+name+']').first
    engine=p.evaluate("typeof Q.room==='function'")
    f('kind').select_option('area')
    f('kind').select_option('paint')
    assert f('subtract').input_value()=='20'
    if engine:
        assert f('thinnerPer').input_value()=='16'
        f('kind').select_option('count')
        f('n').fill('1,000')
        submit(p)
        assert '1000' in p.locator('#error').inner_text()
        f('kind').select_option('area')
        f('pack').fill('0')
        submit(p)
        assert 'العبوة' in p.locator('#error').inner_text()
        f('kind').select_option('paint')
    click(p,'addrow')
    click(p,'addrow')
    dismissed=[]
    def cancel(dialog):
        dismissed.append(dialog.type)
        dialog.dismiss()
    p.on('dialog',cancel)
    click(p,'close')
    p.keyboard.press('Escape')
    assert dismissed==['confirm','confirm'] and p.locator('.measure').count()==3
    if engine:
        p.evaluate('crew(all()[0])')
        f('hours').fill('1,200')
        submit(p)
        assert '1200' in p.locator('#error').inner_text()
        p.evaluate('quantities(all()[0],-1)')
        p.locator('#form summary').first.click()
        for key,value in [('roomL','4,250'),('roomW','4'),('roomH','3')]:f(key).fill(value)
        click(p,'roomMeasures')
        assert '4250' in p.locator('#error').inner_text() and not f('l').input_value()
        f('roomL').fill('5')
        for raw in ['1,250','١،٢٥٠']:
            f('roomCut').fill(raw)
            click(p,'roomMeasures')
            assert '1250' in p.locator('#error').inner_text() and not f('l').input_value()
        f('roomCut').fill('1.25')
        click(p,'roomMeasures')
        assert f('l').input_value() and '52.75' in p.locator('#result').inner_text()
        p.reload()
        p.wait_for_selector('[data-a=quick11]')
        p.evaluate('''async()=>{
            const q={kind:'length',name:'PVC 110',rows:[{l:'1,250'}],price:'100'};
            const b=log(all()[0],{items:[q]},'D11');
            await commit({entries:[b]});openEntry(b.id);
        }''')
        assert '1250' in p.locator('body').inner_text()
        p.evaluate("home('report')")
        body=p.locator('body').inner_text()
        assert '1250' in body and '0 من 1' in body
        assert p.evaluate("all()[0].items[0].rows[0].l")=='1,250'
    print('Offline takeoff passed, shared engine:',engine)
    browser.close()
