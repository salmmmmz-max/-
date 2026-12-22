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
        p.evaluate('quantities(all()[0],-1)')
        f('kind').select_option('paint')
        f('l').fill('20')
        f('w').fill('3')
        f('kind').select_option('area')
        f('w').fill('٤')
        click(p,'addrow')
        p.locator('.measure [name=l]').last.fill('4')
        p.locator('.measure [name=w]').last.fill('3')
        f('kind').select_option('paint')
        assert '92' in p.locator('#result').inner_text()
        submit(p)
        p.wait_for_function('!sheet.open')
        p.reload()
        p.wait_for_selector('[data-a=quick11]')
        assert p.evaluate('async()=>Q.calc((await DB.load()).entries[0].items.at(-1)).net')==92
        p.evaluate('quantities(all()[0],1)')
        assert '92' in p.locator('#result').inner_text()
        f('kind').select_option('length')
        p.locator('[data-a=rmrow]').last.click()
        f('l').fill('100')
        f('price').fill('10')
        f('pack').fill('6')
        assert 'للعبوة' in p.locator('#result .alert').inner_text()
        assert '170' in p.locator('#result').inner_text()
        submit(p)
        assert dismissed[-1]=='confirm' and len(dismissed)==3 and p.evaluate('sheet.open')
        p.remove_listener('dialog',cancel)
        p.once('dialog',lambda d:d.accept())
        submit(p)
        p.wait_for_function('!sheet.open')
        assert p.evaluate('async()=>Q.calc((await DB.load()).entries[0].items[1]).cost')==170
    print('Offline takeoff passed, shared engine:',engine)
    if engine:
        for raw in ['1,200','١،٢٠٠']:
            p.context.close()
            p=prepared(browser,pw.devices['iPhone 15'])
            item=data['book']['entries'][0]
            item['crew']=dict(hours=raw,workers='2',day='8',fixed='0')
            item['items']=[dict(kind='length',name='أنبوب',rows=[dict(l=l)]) for l in ['1,250','١،٢٥٠','1250']]
            restore(p,data,'بنضيف')
            p.evaluate('openEntry(all()[0].id)')
            for text in [p.locator('body').inner_text(),p.evaluate('cardText(all()[0])')]:
                assert '1200' in text and '1.2' in text and 'يوم عمل' not in text,text
            click(p,'crew')
            assert f('hours').input_value()==raw
            p.locator('#form summary').first.click()
            for index,speed in [('0','1'),('1','1'),('2','1,250'),('2','١،٢٥٠')]:
                f('quantitySource').select_option(index)
                f('productivity').fill(speed)
                click(p,'useRate')
                error=p.locator('#error').inner_text()
                assert '1250' in error and '1.25' in error,error
                assert f('hours').input_value()==raw and f('productivity').input_value()==speed
                submit(p)
                assert p.evaluate('all()[0].crew.hours')==raw
            for speed,hours in [('1','1250'),('١٢٥٠','1'),('1.25','1000')]:
                f('productivity').fill(speed)
                click(p,'useRate')
                assert f('hours').input_value()==hours
            f('productivity').fill('١،٢٥٠')
            assert not f('hours').input_value()
            f('productivity').fill('')
            corrected='1.2' if raw=='1,200' else '1200'
            f('hours').fill(corrected)
            submit(p)
            p.wait_for_function("h=>all()[0].crew.hours===h",arg=corrected)
            assert 'يوم عمل' in p.evaluate('cardText(all()[0])')
            assert p.evaluate('all()[0].items[1].rows[0].l')=='١،٢٥٠'
        print('Crew rate, source, restored card and explicit correction passed')
    browser.close()
