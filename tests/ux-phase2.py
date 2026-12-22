"""Local, synthetic, offline WebKit comparison. Run from repository root."""
import json
import os
import subprocess
import tempfile
import time
from pathlib import Path
from runpy import run_path

globals().update(run_path('tests/field-offline.py'))
BASE = '3bbd52f509bcbe23360e1653f948cd29373c5660'
out = Path('ux-evidence').resolve()
out.mkdir(exist_ok=True)


def measure(browser, device, width, height, after):
    variant = 'after' if after else 'before'
    device = dict(device, viewport=dict(width=width, height=height), device_scale_factor=1)
    p = prepared(browser, device)
    # prepared() closes the origin before reload. WebKit network emulation also blocks blob: images.
    p.wait_for_function('shellReady')
    p.evaluate("""async () => {
      const entries=Array.from({length:7},(_,i)=>Flow.fresh({
        id:uid(),site:i<4?'أ':'ب',place:i?'غرفة '+i:'المطبخ',
        title:i?'صبغ الجدار '+i:'اسوداد على مقبس',kind:i?'paint':'power',
        next:i?'':'استدعِ المختص',roundId:i>=4?'prior':'',
        note:i?'':'ريحة احتراق عند المقبس',due:today()
      }));
      entries[0]=Flow.move(entries[0],{type:'assign',who:'فني الكهرباء',criterion:'فحص المختص'}).item;
      await commit({sites:['أ','ب'],entries});home();
      await document.fonts.ready;
    }""")
    prefix = out / f'{variant}-{width}'
    def snap_screen(name):
        p.screenshot(path=str(prefix)+'-'+name+'.png')
    for scale in [100, 135]:
        p.evaluate("s=>document.documentElement.style.fontSize=s+'%'", scale)
        snap_screen(str(scale))
        info = p.evaluate("""() => {
          const b=document.querySelector('.entry'),r=b.getBoundingClientRect();
          const nav=document.querySelector('nav').getBoundingClientRect();
          const q=document.querySelector('.hero .quick'),buttons=[...q.querySelectorAll('button')].map(e=>e.getBoundingClientRect());
          const who=b.querySelector('.who').getBoundingClientRect();
          return {direction:getComputedStyle(q).flexDirection,who:who.bottom,
            sizes:buttons.map(x=>[x.width,x.height]),
            overlap:buttons.some((a,i)=>buttons.slice(i+1).some(d=>a.left<d.right&&a.right>d.left&&a.top<d.bottom&&a.bottom>d.top)),
            top:r.top,bottom:r.bottom,limit:nav.top,text:b.innerText,
            overflow:document.documentElement.scrollWidth-innerWidth,
            short:[...document.querySelectorAll('#app button,#top button')].filter(e=>e.offsetWidth&&(e.offsetHeight<44||e.offsetWidth<44)).map(e=>e.dataset.a)}
        }""")
        print(variant,width,scale,json.dumps(info,ensure_ascii=False),flush=True)
        if after:
            assert all(x in info['text'] for x in ['المطبخ','فني الكهرباء','استدعِ المختص'])
            assert info['overflow'] <= 1
            assert info['direction']=='row' and len(info['sizes'])==3
            assert not info['overlap'] and not info['short']
            assert min(min(x) for x in info['sizes'])>=44
            assert 0<info['who']<=info['bottom']<=info['limit'],info
    p.evaluate("document.documentElement.style.fontSize='100%'")
    p.locator('#scope').select_option('أ')
    p.evaluate("window.uxTaps=0;document.addEventListener('click',e=>{if(e.target.closest('button'))window.uxTaps++},true)")
    start = time.monotonic()
    if after:
        click(p,'roundPhoto')
    else:
        click(p,'quick11')
        click(p,'qc')
    buf=io.BytesIO()
    Image.new('RGB',(320,240),'teal').save(buf,'JPEG')
    with p.expect_file_chooser() as chooser:
        p.get_by_text('صورة من الجهاز',exact=True).first.click()
    chooser.value.set_files(dict(name='a.jpg',mimeType='image/jpeg',buffer=buf.getvalue()))
    title=p.locator('[name=qtitle0]')
    title.fill('علامة أ')
    p.locator('[name=qplace0]').fill('غرفة أ')
    p.wait_for_function("document.querySelector('#q11save')?.textContent.includes('على هالجهاز')")
    print(variant,width,'buttons to attached draft, excluding OS picker and typing',
          p.evaluate('window.uxTaps'),round(time.monotonic()-start,3),flush=True)
    p.set_viewport_size(dict(width=width,height=365))
    title.fill('علامة أ '+'نص طويل '*14)
    title.scroll_into_view_if_needed()
    snap_screen('reduced-viewport')
    p.set_viewport_size(dict(width=width,height=height))
    title.fill('علامة أ')
    p.wait_for_function("async()=> (await DB.read('round11'))?.data.rows[0].title==='علامة أ'")
    original=snap(p)
    assert original['rows'][0]['before'].startswith('data:image/')
    click(p,'close')
    p.locator('#scope').select_option('ب')
    snap_screen('site-b')
    if after:
        assert 'أ · كمّل الجولة' in p.locator('[data-a=quick11]').first.inner_text()
        click(p,'new')
        assert p.locator('[name=site]').input_value()=='ب'
        p.locator('[name=title]').fill('علامة ب')
        submit(p)
        p.wait_for_function("all().some(x=>x.title==='علامة ب'&&x.site==='ب'&&!x.before)")
        p.reload()
        p.wait_for_selector('[data-a=quick11]')
        assert snap(p)==original
        p.locator('#scope').select_option('ب')
        click(p,'quick11')
        assert p.locator('[name=qsite]').input_value()=='أ'
        assert not p.locator('[name=qsite]').is_editable()
        submit(p)
        p.wait_for_selector('.q11stat')
        p.reload()
        p.wait_for_selector('[data-a=quick11]')
        assert p.evaluate("""pic=>all().length===9&&all().some(x=>x.title==='علامة أ'&&x.site==='أ'&&x.before===pic)
          &&all().some(x=>x.site==='ب'&&x.title==='علامة ب'&&!x.before)""",original['rows'][0]['before'])
        for ok,space in [(False,False),(False,True),(True,False)]:
            p.evaluate("""([ok,space])=>navigator.serviceWorker.dispatchEvent(new MessageEvent('message',
              {data:{type:'vision-ready',ok,space}}))""",[ok,space])
            status=p.locator('.fieldStatus').first.inner_text()
            assert 'التدوين جاهز' in status
            assert ('منزّل' if ok else 'المساحة' if space else 'غير جاهز') in status
    p.context.close()


with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    root=Path.cwd()
    subprocess.run(['git','archive','--format=tar','--output='+tmp+'/base.tar',BASE,'public'],check=True)
    subprocess.run(['tar','-xf',tmp+'/base.tar','-C',tmp],check=True)
    b=pw.webkit.launch(executable_path=os.getenv('WEBKIT_BIN'))
    print('WebKit',b.version)
    try:
        for after in (False,True):
            os.chdir(root if after else tmp)
            for w,h in [(375,667),(430,932)]:
                measure(b,pw.devices['iPhone 15'],w,h,after)
    finally:
        os.chdir(root)
        b.close()

# Include the restored-site regression in the same CI invocation.
run_path('tests/ux-sites.py')
