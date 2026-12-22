"""Upgrade real D11 at one origin. Fail one shell request, then retry."""
from runpy import run_path
import subprocess, tempfile, base64
from pathlib import Path
globals().update(run_path('tests/field-offline.py'))
class Upgrade(Shell):
    phase='old'
    missed=False
    def do_GET(self):
        self.directory=str(old if Upgrade.phase=='old' else Path('public'))
        if Upgrade.phase=='offline' or Upgrade.phase=='fail' and self.path.split('?')[0]=='/materials.js':
            Upgrade.missed=True
            return self.send_error(503)
        super().do_GET()
    def end_headers(self):
        self.send_header('Cache-Control','no-store')
        super().end_headers()

with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    old=Path(tmp)/'public'
    with subprocess.Popen(['git','archive','ff7a8de20fbe85b492dfa501b8db82a6f40fcf07','public'],stdout=subprocess.PIPE) as proc:
        subprocess.run(['tar','-xf','-','-C',tmp],stdin=proc.stdout,check=True)
        assert proc.wait()==0
    browser=pw.webkit.launch(executable_path=os.getenv('WEBKIT_BIN'))
    p=browser.new_context(**pw.devices['iPhone 15'],timezone_id='Asia/Qatar',locale='ar-QA').new_page()
    image=io.BytesIO()
    Image.new('RGB',(48,48),'orange').save(image,'JPEG')
    pic='data:image/jpeg;base64,'+base64.b64encode(image.getvalue()).decode()
    with ThreadingHTTPServer(('127.0.0.1',0),Upgrade) as server:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        p.goto(f'http://127.0.0.1:{server.server_port}/notebook.html')
        p.wait_for_function('!!navigator.serviceWorker.controller')
        p.wait_for_selector('[data-a=quick11]')
        p.evaluate("""async pic=>DB.walk({rev:0,data:{site:'أ',shared:'',memo:'مسودة',due:'',rows:[
          {place:'المجلس',title:'صبغ',before:pic,raw:'صبغ',kind:'paint',flags:[],take:true,local:true,scan:null}]}})""",pic)
        before=p.evaluate("DB.read('round11')")
        for phase in ['fail','retry']:
            Upgrade.phase=phase
            status=p.evaluate("""async()=>{const reg=await navigator.serviceWorker.ready;
              return new Promise((resolve,reject)=>{
                const timeout=setTimeout(()=>reject(Error('upgrade timeout')),35000);
                reg.onupdatefound=()=>{const w=reg.installing;w.onstatechange=()=>{
                  if(['redundant','activated'].includes(w.state)){clearTimeout(timeout);resolve(w.state)}
                }};
                reg.update().catch(reject)
              })}""")
            assert status==('redundant' if phase=='fail' else 'activated'),status
            assert Upgrade.missed
            Upgrade.phase='offline'
            previous=p
            p=previous.context.new_page()
            p.goto(f"http://127.0.0.1:{server.server_port}/notebook.html")
            previous.close()
            p.wait_for_selector('[data-a=quick11]')
            assert p.evaluate("DB.read('round11')")==before
            assert p.evaluate("typeof Materials!=='undefined' && typeof FieldCapture!=='undefined'")== (phase=='retry')
            print(phase,status,flush=True)
        assert p.evaluate("""async()=>{for(const f of ['field-capture.js','materials.js','supply11.js','recognise.js','vision-client.js','vision/field10.json']){
          if(!(await fetch(f)).ok)return false
        }return true}""")
        click(p,'quick11')
        assert p.locator('[name=qtitle0]').input_value()=='صبغ'
        assert p.locator('img').evaluate_all('(els,pic)=>els.some(e=>e.src===pic)',pic)
        server.shutdown()
    browser.close()
