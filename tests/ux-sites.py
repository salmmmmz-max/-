"""WebKit, server shut down before import. No real photos or site data."""
import base64
from runpy import run_path

globals().update(run_path('tests/field-offline.py'))


def case(browser, device, local, incoming, selected):
    p = prepared(browser, device)
    image = io.BytesIO()
    Image.new('RGB', (48, 48), 'orange').save(image, 'JPEG')
    pic = 'data:image/jpeg;base64,' + base64.b64encode(image.getvalue()).decode()
    original, other = p.evaluate("""([local, incoming, pic])=>{
      function file(site,id,qty) {
        const b=Flow.fresh({id,site,title:'صبغ',kind:'paint',place:'المجلس'},3);
        const assigned=Flow.move(b,{type:'assign',who:'فني',criterion:'مراجعة'},4).item;
        const item=Flow.move(assigned,{type:'submit'},5).item;
        const key=Materials.key('paint','A');
        const events=[{site,id:'r'+id,at:6,type:'receive',key,qty,order:'o'+id}];
        return {format:'daftar-field-1',book:{sites:[site],entries:[item],materials:{events,docs:[]}}};
      }
      const one=file(local,'local',2), two=file(incoming,'other',7);
      two.round={site:incoming,shared:'',memo:'',due:'',rows:[
        {title:'صورة الجولة',raw:'صورة الجولة',before:pic,kind:'paint',place:'غرفة',flags:[],local:true,take:true,scan:null}]};
      if(!DB.validate(one)||!DB.validate(two))throw Error('invalid synthetic file');
      return [one,two];
    }""", [local, incoming, pic])
    restore(p, original, 'بنضيف')
    if selected==local:
        # A single registered building accepts the two spellings in one round.
        click(p,'quick11')
        p.locator('[name=qmemo]').fill(local+'، المجلس فيه تقشر صبغ\n'+incoming+'، الحمام فيه تسريب')
        submit(p)
        p.locator('#q11card1').wait_for()
        assert p.locator('[name=qsite]').input_value()==local
        p.locator('summary').filter(has_text='خيارات المسوّدة').click()
        click(p,'qdiscard')
        submit(p)
        p.wait_for_function('!sheet.open')
    restore(p, other, 'بنسترجع مسوّدة الجولة')
    restore(p, other, 'مسوّدة الجولة موجودة')
    p.reload()
    p.wait_for_selector('#scope')
    assert snap(p) == other['round']
    assert p.evaluate('book().sites') == [local, incoming]
    before = p.evaluate('[book().materials,all()]')
    assert len(before[0]['events']) == len(before[1]) == 2
    assert all(b['state']=='submitted' for b in before[1])
    p.locator('#scope').select_option(selected)
    assert incoming in p.locator('[data-a=quick11]').first.inner_text()
    click(p, 'quick11')
    field = p.locator('[name=qsite]')
    assert field.input_value() == incoming
    # Keep the original attached row while exercising both add and submit.
    memo = incoming+'، المجلس فيه تقشر صبغ\n'+local+'، الحمام فيه تسريب'
    p.get_by_text('أضف نص أو صور للجولة', exact=True).click()
    p.locator('[name=qmemo]').fill(memo)
    click(p,'qmore')
    p.locator('#error').filter(has_text='أكثر من موقع').wait_for()
    submit(p)
    assert 'أكثر من موقع' in p.locator('#error').inner_text()
    p.wait_for_function("async m=>(await DB.read('round11')).data.memo===m",arg=memo)
    p.reload()
    p.wait_for_selector('#scope')
    assert snap(p)==dict(other['round'],memo=memo)
    assert p.evaluate('[book().materials,all()]')==before
    p.locator('#scope').select_option(selected)
    click(p,'quick11')
    if selected==incoming:
        conflict=local+'، الحمام فيه تسريب'
        for space in [' ',chr(160)]:
            field.fill(incoming+space)
            p.locator('[name=qmemo]').fill(conflict)
            submit(p)
            p.locator('#error').filter(has_text='راجع خانة الموقع').wait_for()
            p.wait_for_function("async x=>{const d=(await DB.read('round11')).data;return d.site===x[0]&&d.memo===x[1]}",arg=[incoming+space,conflict])
            p.reload()
            p.wait_for_selector('#scope')
            # Editing a site always invalidates duplicate confirmation.
            rows=[dict(r,confirm='') for r in other['round']['rows']]
            assert snap(p)==dict(other['round'],site=incoming+space,memo=conflict,rows=rows)
            assert p.evaluate('[book().materials,all()]')==before
            p.locator('#scope').select_option(selected)
            click(p,'quick11')
            assert field.is_editable()
    p.locator('[name=qmemo]').fill('')
    locked = not field.is_editable()
    submit(p)
    p.wait_for_selector('.q11stat')
    p.reload()
    p.wait_for_selector('#scope')
    record = p.evaluate('all().find(x=>x.before)')
    print(local, incoming, selected, 'locked', locked, 'saved', record['site'],flush=True)
    assert record['site'] == incoming and record['before'] == pic
    assert locked == (selected != incoming)
    assert snap(p) is None
    assert p.evaluate('[book().materials,all().filter(x=>!x.before)]') == before
    assert p.evaluate('all().length') == 3
    p.context.close()


with sync_playwright() as pw:
    b = pw.webkit.launch(executable_path=os.getenv('WEBKIT_BIN'))
    print('Offline WebKit', b.version, flush=True)
    for names in [['مبنى 1','مبنى ١'],['فيلا 12-أ','فيلا 12-ا']]:
        for order in [names, names[::-1]]:
            for selected in names:
                case(b, pw.devices['iPhone 15'], *order, selected)
    b.close()
