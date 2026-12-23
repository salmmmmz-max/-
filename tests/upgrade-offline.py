"""Upgrade real D11 at one origin. Fail one shell request, then retry."""
from runpy import run_path
import subprocess, tempfile, base64
from pathlib import Path
globals().update(run_path('tests/field-offline.py'))
class Upgrade(Shell):
    phase='old'
    missed=False
    def do_GET(self):
        self.directory=str(old if Upgrade.phase=='old' else candidate if Upgrade.phase=='same' else Path('public'))
        if Upgrade.phase=='offline' or Upgrade.phase=='fail' and self.path.split('?')[0]=='/materials.js':
            Upgrade.missed=True
            return self.send_error(503)
        super().do_GET()
    def end_headers(self):
        self.send_header('Cache-Control','no-store')
        super().end_headers()

phase_two=os.getenv('DAFTAR_PHASE2')=='1'
baseline='3bbd52f509bcbe23360e1653f948cd29373c5660' if phase_two else 'ff7a8de20fbe85b492dfa501b8db82a6f40fcf07'
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    old=Path(tmp)/'public'
    with subprocess.Popen(['git','archive',baseline,'public'],stdout=subprocess.PIPE) as proc:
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
            assert p.evaluate("typeof Materials!=='undefined' && typeof FieldCapture!=='undefined'")== (phase_two or phase=='retry')
            if phase_two:
                assert p.evaluate("typeof Quick11.label==='function'")== (phase=='retry')
            print(phase,status,flush=True)
        assert p.evaluate("""async()=>{for(const f of ['field-capture.js','materials.js','supply11.js','recognise.js','vision-client.js','vision/field10.json']){
          if(!(await fetch(f)).ok)return false
        }return true}""")
        # Same version string. Serve distinct bytes for B and inject a late quota
        # refusal inside the worker, without changing the runtime in public/.
        import hashlib, re, shutil
        candidate=Path(tmp)/'B'
        shutil.copytree('public',candidate)
        worker=(candidate/'sw.js').read_text()
        names=re.findall("'([^']+)'",worker.split('const shell=[')[1].split('];')[0])
        assert len(names)>50
        for name in names:
            if name.endswith(('.js','.css')):
                with (candidate/name).open('ab') as out:out.write(b'\n/* B */')
        def verify(root):
            got=p.evaluate("""async names=>Object.fromEntries(await Promise.all(names.map(async name=>{
                const data=await (await fetch(name,{cache:'no-store'})).arrayBuffer();
                const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',data));
                return [name,[...bytes].map(v=>v.toString(16).padStart(2,'0')).join('')];
            })))""",names)
            assert got=={name:hashlib.sha256((root/name).read_bytes()).hexdigest() for name in names}
        verify(Path('public'))
        for stage in ['quota','retry']:
            fault="""const originalPut=Cache.prototype.put;
            Cache.prototype.put=function(u,r){
             if(String(u).endsWith('/recognise.js'))return Promise.reject(new DOMException('full','QuotaExceededError'));
             return originalPut.call(this,u,r);
            };"""
            # Test-only hook in B. Keep this worker alive while a single cold
            # selection fails. Its next request must succeed without a restart.
            # Arm the fault synchronously in the tagged fetch event, before
            # the real handler. Background shell requests cannot consume it.
            reset="""'use strict';let faultPort;
            self.addEventListener('message',e=>{
              if(e.data!=='fail-selection')return;
              faultPort=e.ports[0];
              e.waitUntil(new Promise(resolve=>{
                faultPort.onmessage=()=>resolve();
                faultPort.postMessage('ready');
              }));
            });
            self.addEventListener('fetch',e=>{
              if(!faultPort||new URL(e.request.url).search!=='?fault=selection')return;
              selected=null;
              const keys=caches.keys.bind(caches);
              caches.keys=()=>{
                caches.keys=keys;
                faultPort.postMessage('rejected');
                return Promise.reject(Error('transient'));
              };
            });"""
            (candidate/'sw.js').write_text(worker+'\n'+fault if stage=='quota' else reset+'\n'+worker)
            Upgrade.phase='same'
            status=p.evaluate("""async()=>{const reg=await navigator.serviceWorker.ready;
              return new Promise((resolve,reject)=>{
                const timeout=setTimeout(()=>reject(Error('upgrade timeout')),35000);
                reg.onupdatefound=()=>{const w=reg.installing;w.onstatechange=()=>{
                  if(['redundant','activated'].includes(w.state)){clearTimeout(timeout);resolve(w.state)}
                }};
                reg.update().catch(reject)
              })}""")
            assert status==('redundant' if stage=='quota' else 'activated'),status
            Upgrade.phase='offline'
            verify(Path('public') if stage=='quota' else candidate)
            assert p.evaluate("DB.read('round11')")==before
            print('Same version',stage,status,len(names),'hashes matched',flush=True)
        statuses=p.evaluate("""async()=>{
            const channel=new MessageChannel();
            const ready=new Promise(resolve=>channel.port1.onmessage=resolve);
            navigator.serviceWorker.controller.postMessage('fail-selection',[channel.port2]);
            await ready;
            const rejected=new Promise(resolve=>{
                channel.port1.onmessage=e=>resolve(e.data);
                setTimeout(()=>resolve('fault not observed'),5000);
            });
            const get=async query=>{try{return (await fetch('notebook.html?'+query,{cache:'no-store'})).ok}catch{return false}};
            try{return [await get('fault=selection'),await rejected,await get('check=recovery')]}finally{channel.port1.postMessage('done')}
        }""")
        assert statuses==[False,'rejected',True],statuses
        verify(candidate)
        print('Transient selection rejection, same worker recovered',len(names),'files',flush=True)
        click(p,'quick11')
        assert p.locator('[name=qtitle0]').input_value()=='صبغ'
        assert p.locator('img').evaluate_all('(els,pic)=>els.some(e=>e.src===pic)',pic)
        server.shutdown()
    browser.close()
