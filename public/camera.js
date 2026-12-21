/* Device-only images. No network, geolocation or embedded source metadata. */
(() => {
  'use strict';
  const styles = document.createElement('style');
  styles.textContent = `
    dialog.df-lens {
      --paper:#fffcf5; --accent:#ffcb63; --deep:#083e43;
      margin:auto; padding:0; position:fixed; inset:0; box-sizing:border-box;
      color:var(--paper); background:#062d32; border:0; text-align:right;
      width:min(100vw,680px); height:min(100vh,900px); height:min(100dvh,900px);
      max-width:100vw; max-height:100vh;max-height:100dvh; overflow:hidden;
      font:inherit; direction:rtl; border-radius:22px; color-scheme:dark;
      box-shadow:0 24px 80px #01191dd9;
    }
    dialog.df-lens::backdrop {background:#02171bd9;backdrop-filter:blur(4px)}
    dialog.df-lens:not([open]) {display:none}
    dialog.df-lens[open] {display:flex;flex-direction:column}
    .df-lens * {box-sizing:border-box}
    .df-lens .df-head,.df-lens .df-row,.df-lens .df-btn,.df-lens .df-bar {
      display:flex;align-items:center;justify-content:space-between;gap:10px
    }
    .df-lens .df-head {
      padding:calc(10px + env(safe-area-inset-top,0px)) 16px 10px;
      flex-shrink:0;font-size:18px;line-height:1.45;background:var(--deep)
    }
    .df-lens .df-btn {
      cursor:pointer; position:static; appearance:none; padding:9px 14px; margin:0;
      border:1px solid #ffffff59; border-radius:15px;color:var(--paper);background:#ffffff0a;
      font:inherit;font-size:16px;font-weight:700;line-height:1.45;
      min-height:46px;width:auto;justify-content:center;flex:auto;white-space:nowrap;
      letter-spacing:normal; touch-action:manipulation; box-shadow:none
    }
    .df-lens .df-btn svg {width:22px; height:22px;flex:none}
    .df-lens .df-btn:disabled {opacity:.45; cursor:wait}
    .df-lens .df-btn:active {background:#ffffff32}
    .df-lens .df-btn.df-shot {background:var(--accent);color:#0b3434;border-color:transparent}
    .df-lens .df-btn.df-close {padding:0; width:44px; min-height:44px; border:0;flex:none}
    .df-lens .df-btn:focus-visible,.df-lens input:focus-visible {outline:3px solid white;outline-offset:3px}
    .df-lens .df-stage {position:relative;display:grid;place-items:center;background:#02191c;
      flex:1 1 auto;min-height:0;overflow:hidden;isolation:isolate;user-select:none;-webkit-user-select:none}
    .df-lens .df-frame {position:relative;overflow:hidden;direction:ltr;max-width:100%;max-height:100%}
    .df-lens .df-frame img,.df-lens .df-frame video {
      display:block;position:absolute;inset:0;width:100%;height:100%;max-width:none;
      border-radius:0;object-fit:cover;object-position:50% 50%;pointer-events:none;image-orientation:from-image
    }
    .df-lens .df-foot {
      padding:8px 18px calc(14px + env(safe-area-inset-bottom,0px));
      flex:0 0 auto;display:grid;gap:6px;background:var(--deep)
    }
    .df-lens .df-bar {font-size:14px;white-space:nowrap;line-height:1.5}
    .df-lens input.df-range {
      width:100%;flex:1;min-width:60px;height:44px;cursor:pointer;accent-color:var(--accent);
      padding:0;margin:0;border:0;box-shadow:none;background:transparent;appearance:auto;
      -webkit-appearance:auto;direction:ltr;touch-action:pan-y
    }
    .df-lens .df-info {font-size:14px;line-height:1.6;color:#d9efec;text-align:center;margin:0;padding:0}
    .df-lens .df-info:empty,.df-lens [hidden] {display:none!important}
    .df-lens .df-divider {
      width:2px;height:100%;top:0;position:absolute;background:white;box-shadow:0 0 5px #0008;
      transform:translateX(-50%);pointer-events:none
    }
    .df-lens .df-divider span {
      position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);display:grid;place-items:center;
      width:44px;height:44px;border-radius:50%;background:white;color:var(--deep);box-shadow:0 3px 12px #001a
    }
    .df-lens .df-divider svg {width:24px;height:24px}
    .df-lens .df-tag {
      position:absolute;top:12px;display:block;padding:4px 13px;background:#05282dd9;
      font-size:14px;line-height:1.5;color:white;border-radius:20px;pointer-events:none;
    }
    .df-lens .df-a {left:10px} .df-lens .df-b {right:10px}
    @media(max-width:680px),(max-height:560px){dialog.df-lens{border-radius:0}}
    @media(max-height:500px){
      .df-lens .df-head{padding-block:3px}
      .df-lens .df-foot{gap:3px;grid-template-columns:1fr 1fr;padding:3px 16px calc(4px + env(safe-area-inset-bottom,0px))}
      .df-lens .df-info{grid-column:1 / -1}
      .df-lens .df-foot > :only-child{grid-column:1 / -1}
      .df-lens .df-btn{padding-inline:8px;font-size:14px}
    }
  `;
  document.head.appendChild(styles);

  const icons = {
    close:'M6 6l12 12M18 6L6 18',
    shot:'M9 4h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h3z M16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
    pick:'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2 M3 17l5-5 4 4 4-5 5 6M10 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0',
    drag:'M8 7l-5 5 5 5M16 7l5 5-5 5',
  };
  const icon = key => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[key]+'"/></svg>';
  const valid = src => typeof src === 'string' && /^data:image\/(?:jpeg|jpg|webp|png);base64,/i.test(src);
  const failure = 'تعذّر فتح الصورة. جرّب صورة ثانية بصيغة JPEG أو PNG.';
  const decode = src => new Promise((resolve,reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => img.naturalWidth && img.naturalHeight ? resolve(img) : reject(new Error('empty'));
    img.onerror = () => reject(new Error('image'));
    img.src = src;
  });

  // Exactly the same centred crop as CSS object-fit:cover in the live frame.
  function encode(source, ratio) {
    const w = source.videoWidth || source.naturalWidth;
    const h = source.videoHeight || source.naturalHeight;
    if (!(w > 0 && h > 0)) throw new Error('empty');
    ratio = ratio || w / h;
    const sw = Math.min(w,h * ratio), sh = Math.min(h,w / ratio);
    const scale = Math.min(1,1440 / Math.max(sw,sh));
    const out = document.createElement('canvas');
    out.width = Math.max(1,Math.round(sw * scale));
    out.height = Math.max(1,Math.round(sh * scale));
    try {
      const ctx = out.getContext('2d',{alpha:false});
      ctx.fillStyle = '#fff';
      ctx.fillRect(0,0,out.width,out.height);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(source,(w-sw)/2,(h-sh)/2,sw,sh,0,0,out.width,out.height);
      const url = out.toDataURL('image/jpeg',0.81);
      if (!valid(url)) throw new Error('encode');
      return url;
    } finally {out.width = out.height = 1;}
  }

  // Keep click synchronous so iOS treats it as user initiated.
  function pick() {
    return new Promise(resolve => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.hidden = true;
      let done = false, timer;
      const cleanup = () => {
        window.clearTimeout(timer);
        window.removeEventListener('focus',resume);
        document.removeEventListener('visibilitychange',resume);
        input.remove();
      };
      const finish = async () => {
        if (done) return;
        done = true;
        const file = input.files?.[0];
        cleanup();
        if (!file) return resolve(null);
        let url;
        try {
          if (file.type.toLowerCase().includes('svg')) throw new Error('format');
          url = URL.createObjectURL(file);
          // HTMLImageElement honours embedded orientation in current Safari and Chrome.
          resolve(encode(await decode(url)));
        } catch {window.alert(failure);resolve(null);}
        finally {if(url) URL.revokeObjectURL(url);}
      };
      const resume = () => {
        clearTimeout(timer);
        if(!document.hidden) timer = window.setTimeout(finish,1800);
      };
      input.addEventListener('change',finish,{once:true});
      input.addEventListener('cancel',finish,{once:true});
      // Older pickers may return without dispatching cancel.
      window.addEventListener('focus',resume);
      document.addEventListener('visibilitychange',resume);
      (document.activeElement?.closest('dialog[open]') || document.body).appendChild(input);
      try {input.click();}catch{finish();}
    });
  }
  function shell(title) {
    const dialog = document.createElement('dialog');
    dialog.className = 'df-lens';
    dialog.dir = 'rtl';
    dialog.lang = 'ar';
    dialog.setAttribute('aria-label',title);
    dialog.innerHTML = '<div class="df-head"><strong></strong><button type="button" class="df-btn df-close" aria-label="إغلاق">'+icon('close')+'</button></div>'+
      '<div class="df-stage"><div class="df-frame"></div></div><div class="df-foot"><div class="df-info" role="status"></div></div>';
    dialog.querySelector('strong').textContent = title;
    const stage = dialog.querySelector('.df-stage'), frame = stage.firstElementChild;
    const foot = dialog.querySelector('.df-foot'), info = foot.firstElementChild;
    document.body.appendChild(dialog);
    let ratio = 1, active = true;
    function fit(r) {
      if (typeof r === 'number' && r > 0) ratio = r;
      const w = Math.min(stage.clientWidth,stage.clientHeight * ratio);
      frame.style.width = w+'px';
      frame.style.height = (w/ratio)+'px';
    }
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null;
    ro?.observe(stage);
    window.addEventListener('resize',fit);
    const hooks = [];
    let resolve;
    const result = new Promise(r => resolve = r);
    const finish = (value = null) => {
      if (!active) return;
      active = false;
      ro?.disconnect();
      window.removeEventListener('resize',fit);
      window.removeEventListener('pagehide',cancel);
      hooks.forEach(fn => fn());
      if(dialog.open)dialog.close();
      dialog.remove();
      resolve(value);
    };
    const cancel = () => finish();
    dialog.querySelector('.df-close').onclick = cancel;
    dialog.addEventListener('cancel',e => {e.preventDefault();cancel();});
    dialog.addEventListener('close',cancel);
    window.addEventListener('pagehide',cancel,{once:true});
    dialog.showModal();
    fit();
    return {frame,foot,info,fit,hooks,result,finish,alive:() => active};
  }

  function bar(ui,label,left,right,initial) {
    const holder = document.createElement('div');
    holder.dir='ltr';
    holder.className='df-bar';
    holder.innerHTML='<span dir="rtl"></span><input type="range" min="0" max="100" step="1" class="df-range"><span dir="rtl"></span>';
    holder.firstElementChild.textContent = left;
    holder.lastElementChild.textContent = right;
    const range=holder.querySelector('input');
    range.value=initial;
    range.setAttribute('aria-label',label);
    ui.foot.appendChild(holder);
    return range;
  }

  function capture(previous = null, {liveOnly = false} = {}) {
    const ghost = valid(previous);
    const blocked = 'التوثيق قبل التغطية يحتاج تصوير مباشر. إذا ما فتحَت الكاميرا، وثّق نتيجة الفحص بدل الصورة.';
    if (typeof HTMLDialogElement === 'undefined') {
      if (!liveOnly) return pick();
      window.alert(blocked);return Promise.resolve(null);
    }
    const ui = shell(liveOnly ? 'وثّق قبل التغطية' : ghost ? 'طابق زاوية الصورة' : 'صوّر الموقع');
    const video = document.createElement('video');
    video.setAttribute('playsinline','');video.playsInline=true;video.muted=true;video.autoplay=true;
    ui.frame.appendChild(video);
    const row = document.createElement('div');
    row.className = 'df-row';
    row.innerHTML = '<button type="button" class="df-btn df-shot" disabled>'+icon('shot')+'التقاط</button>'+
      '<button type="button" class="df-btn">'+icon('pick')+'صورة من الجهاز</button>';
    const shot = row.firstElementChild, choose = row.lastElementChild;
    if(liveOnly)choose.remove();
    let overlay, referenceRatio, slider, stream, epoch=0, picking=false, running=false;
    if (ghost) {
      slider=bar(ui,'وضوح الصورة السابقة','إخفاء','صورة قبل',36);
      slider.parentElement.hidden=true;
      slider.oninput=()=>{if(overlay)overlay.style.opacity=String(slider.valueAsNumber/100);};
    }
    ui.foot.appendChild(row);
    const stop = () => {
      epoch++;
      running=false;
      if(stream) stream.getTracks().forEach(t=>{t.onended=null;t.stop();});
      stream=null;
      video.pause();video.srcObject=null;
    };
    ui.hooks.push(stop);
    const offline = message => {
      stop();
      if(!ui.alive())return;
      ui.info.textContent=liveOnly ? blocked : message;
      shot.disabled=false;shot.innerHTML=icon('shot')+'فتح الكاميرا';
      if(slider) slider.parentElement.hidden=true;
      if(overlay)overlay.style.opacity='1';
    };
    const fit = () => {
      if(video.videoWidth && video.videoHeight) ui.fit(referenceRatio || video.videoWidth/video.videoHeight);
    };
    video.onresize=fit;
    const start = async () => {
      stop();
      const id=epoch;
      shot.innerHTML=icon('shot')+'التقاط'; shot.disabled=true;
      ui.info.textContent='نفتح الكاميرا…';
      try {
        if(!navigator.mediaDevices?.getUserMedia) throw new Error('no camera');
        const s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1440}}});
        if(id!==epoch || !ui.alive()) {s.getTracks().forEach(t=>t.stop());return;}
        stream=s;
        s.getVideoTracks().forEach(t=>t.onended=()=>offline('توقفت الكاميرا. افتحها من جديد أو اختر صورة.'));
        video.srcObject=s;
        await video.play();
        if (id!==epoch || !ui.alive())return;
        fit();running=true;
        shot.disabled=false;
        if (overlay) {
          slider.parentElement.hidden=false;slider.oninput();
          ui.info.textContent='حرّك الجوال لين تتطابق الزاويتان. الشفافية للمعاينة فقط.';
        } else ui.info.textContent=liveOnly ? 'صوّر الشغل وهو مكشوف قبل التغطية.' : '';
      } catch(e) {
        if(id===epoch)offline(e?.name==='NotAllowedError'?'اسمح للمتصفح بالكاميرا أو اختر صورة من جهازك.':'الكاميرا غير متاحة. تقدر تختار صورة من جهازك.');
      }
    };
    const visibility = () => {
      if(document.hidden && !picking)offline('توقفت الكاميرا. افتحها من جديد أو اختر صورة.');
    };
    document.addEventListener('visibilitychange',visibility);
    ui.hooks.push(()=>document.removeEventListener('visibilitychange',visibility));
    shot.onclick=()=>{
      if(!running){start();return;}
      if(video.readyState<2 || !video.videoWidth){ui.info.textContent='انتظر شوي لين تجهز الكاميرا.';return;}
      try {ui.finish(encode(video,referenceRatio));}
      catch {offline('تعذّر الالتقاط. جرّب الكاميرا مرة ثانية أو اختر صورة.');}
    };
    choose.onclick=async()=>{
      if(liveOnly || picking)return;
      picking=true;
      const shouldResume=running;
      stop();
      shot.disabled=choose.disabled=true;
      const photo=await pick();
      if(!ui.alive())return;
      picking=false;choose.disabled=false;
      if(photo)ui.finish(photo);
      else if(shouldResume)start();
      else offline('افتح الكاميرا أو اختر صورة من جهازك.');
    };
    if (ghost) {
      decode(previous).then(img=>{
        if(!ui.alive())return;
        overlay=img;img.alt='قبل الإصلاح';referenceRatio=img.naturalWidth/img.naturalHeight;
        ui.frame.appendChild(img);ui.fit(referenceRatio);
        if(running) {
          slider.parentElement.hidden=false;slider.oninput();
          ui.info.textContent='حرّك الجوال لين تتطابق الزاويتان. الشفافية للمعاينة فقط.';
        }
      }).catch(()=>{if(ui.alive())ui.info.textContent='تعذّر فتح الصورة السابقة. تقدر تصوّر بدونها.';});
    }
    start();
    return ui.result;
  }

  function compare(before,after) {
    if (!valid(before) && valid(after)) {before=after;after=null;}
    if (!valid(before)) {window.alert(failure);return Promise.resolve(null);}
    const both=valid(after), ui=shell(both?'قبل وبعد':'عرض الصورة');
    ui.info.textContent='نجهّز الصورة…';
    Promise.all((both?[before,after]:[before]).map(decode)).then(([a,b])=>{
      if(!ui.alive())return;
      const frame=ui.frame;
      ui.fit(a.naturalWidth/a.naturalHeight);
      a.alt = both?'قبل الإصلاح':'صورة الموقع';
      if(!both) {frame.appendChild(a);ui.foot.hidden=true;return;}
      b.alt='بعد الإصلاح';
      frame.append(b,a);frame.style.touchAction='none';frame.style.cursor='ew-resize';
      frame.insertAdjacentHTML('beforeend','<span class="df-tag df-a">قبل</span><span class="df-tag df-b">بعد</span><div aria-hidden="true" class="df-divider"><span>'+icon('drag')+'</span></div>');
      const line=frame.querySelector('.df-divider'),left=frame.querySelector('.df-a'),right=frame.querySelector('.df-b');
      ui.info.textContent='اسحب الفاصل للمقارنة';
      const slider=bar(ui,'نسبة ظهور صورة قبل الإصلاح','بعد فقط','قبل فقط',50);
      const draw=()=>{
        const n=slider.valueAsNumber;
        a.style.clipPath='inset(0 '+(100-n)+'% 0 0)';
        left.hidden=n<24;right.hidden=n>76;
        line.style.left=n+'%';
        slider.setAttribute('aria-valuetext','قبل '+n+'٪، بعد '+(100-n)+'٪');
      };
      slider.oninput=draw;draw();
      const drag=e=>{
        const box=frame.getBoundingClientRect();
        slider.value=Math.round(100*(e.clientX-box.left)/box.width);draw();
      };
      frame.onpointerdown=e=>{if(e.isPrimary){frame.setPointerCapture(e.pointerId);drag(e);}};
      frame.onpointermove=e=>{if(frame.hasPointerCapture(e.pointerId))drag(e);};
      globalThis.Changes?.attach(ui,a,b,slider,draw);
    }).catch(()=>{if(ui.alive())ui.info.textContent=failure;});
    return ui.result;
  }
  globalThis.Lens = Object.freeze({capture,pick,compare,encode});
})();
