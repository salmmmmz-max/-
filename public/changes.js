/* Local, conservative before/after comparison for a repeated camera angle.
   Coordinates (dx,dy) map "before" to the visible "after" frame.
   No location identity, defect classification or repair decision is inferred. */
(() => {
  'use strict';
  const reject = reason => ({ok:false,reason});
  function features(rgba,w,h){
    const n=w*h,y=new Float32Array(n),gx=new Float32Array(n),gy=new Float32Array(n);
    for(let p=0;p<n;p++){
      const i=p*4;
      y[p]=(77*rgba[i]+150*rgba[i+1]+29*rgba[i+2])/256;
    }
    // Clamp the influence of isolated very strong edges.
    for(let j=1;j<h-1;j++)for(let i=1;i<w-1;i++){
      const p=j*w+i,dx=y[p+1]-y[p-1],dy=y[p+w]-y[p-w];
      const len=Math.sqrt(dx*dx+dy*dy);
      if(len>12){const s=1/Math.max(len,45);gx[p]=dx*s;gy[p]=dy*s}
    }
    return {y,gx,gy};
  }
  function align(a,b,w,h){
    const rx=Math.floor(w*.12),ry=Math.floor(h*.12);
    const l=rx+1,r=w-l,t=ry+1,end=h-t;
    function score(s,x0,x1,y0,y1,step){
      let dot=0,aa=0,bb=0;
      for(let y=y0;y<y1;y+=step)for(let x=x0;x<x1;x+=step){
        const i=y*w+x,j=i+s,u=a.gx[i],v=a.gy[i],m=b.gx[j],n=b.gy[j];
        dot+=u*m+v*n;aa+=u*u+v*v;bb+=m*m+n*n;
      }
      const minEnergy=.009*(x1-x0)*(y1-y0)/(step*step);
      return Math.min(aa,bb)<minEnergy ? -1 : dot/Math.sqrt(aa*bb);
    }
    const seen=[];
    let best={corr:-1};
    for(let dy=-ry;dy<=ry;dy++)for(let dx=-rx;dx<=rx;dx++){
      const corr=score(dy*w+dx,l,r,t,end,2);
      const match={dx,dy,corr};seen.push(match);
      if(corr>best.corr)best=match;
    }
    if(best.corr<.52)return null;
    const {dx,dy,corr}=best,shift=dy*w+dx;
    // Avoid ambiguous matches on repeated tiles and parallel line patterns.
    if(seen.some(o=>o.corr>corr-.05 && (Math.abs(o.dx-dx)>2||Math.abs(o.dy-dy)>2)))return null;
    if(score(shift,l,r,t,end,1)<.5)return null;
    // Require distributed support. A single matching logo is insufficient.
    const cols=new Set(),rows=new Set();let count=0;
    const cw=Math.floor((r-l)/3),ch=Math.floor((end-t)/3);
    for(let row=0;row<3;row++)for(let col=0;col<3;col++){
      const x=l+col*cw,y=t+row*ch;
      if(score(shift,x,x+cw,y,y+ch,1)>.48){rows.add(row);cols.add(col);count++}
    }
    return count>=4&&cols.size>=2&&rows.size>=2 ? {dx,dy} : null;
  }
  function compare(before,after,w,h){
    if(!Number.isInteger(w)||!Number.isInteger(h)||Math.max(w,h)>240||Math.min(w,h)<56||
       before?.length!==4*w*h||after?.length!==4*w*h)return reject('size');
    const a=features(before,w,h),b=features(after,w,h);
    const match=align(a,b,w,h);
    if(!match)return reject('alignment');
    const {dx,dy}=match,s=dy*w+dx;
    const x0=2+Math.max(dx,0),x1=w-2+Math.min(dx,0),y0=2+Math.max(dy,0),y1=h-2+Math.min(dy,0);
    // Fit an exposure slope on paired midtones only. Whole-image
    // percentile ratios are badly biased by saturated whites and new borders.
    const median=arr=>arr.sort((u,v)=>u-v)[arr.length>>1];
    const groups=Array.from({length:16},()=>[]),slopes=[];
    for(let y=y0;y<y1;y+=2)for(let x=x0;x<x1;x+=2){
      const j=y*w+x,v=a.y[j-s],u=b.y[j];
      if(v>8&&u>8&&v<246&&u<246)groups[Math.floor(v/16)].push([v,u]);
    }
    const centers=groups.filter(g=>g.length>=10).map(g=>[median(g.map(p=>p[0])),median(g.map(p=>p[1]))]);
    for(const [x,y] of centers)for(const [xx,yy] of centers)if(xx-x>=40)slopes.push((yy-y)/(xx-x));
    const gain=slopes.length>=3 ? Math.max(.73,Math.min(1.35,median(slopes))) : 1;
    const errors=[];
    for(let y=y0;y<y1;y+=3)for(let x=x0;x<x1;x+=3){
      const j=y*w+x;errors.push(b.y[j]-gain*a.y[j-s]);
    }
    const offset=median(errors),mad=median(errors.map(v=>Math.abs(v-offset)));
    if(mad>18)return reject('lighting');
    const threshold=Math.max(25,4*mad+8),mask=new Uint8Array(w*h);
    for(let i=0;i<a.y.length;i++)a.y[i]=Math.min(255,Math.max(0,gain*a.y[i]+offset));
    // Symmetric local match tolerates a residual pixel of camera shake.
    const near=[0,-1,1,-w,w,-w-1,-w+1,w-1,w+1];
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      const j=y*w+x,i=j-s,old=a.y[i],now=b.y[j];
      if(Math.abs(old-now)<threshold)continue;
      let ha=false,hb=false;
      for(const d of near){
        if(Math.abs(a.y[i+d]-now)<threshold)ha=true;
        if(Math.abs(old-b.y[j+d])<threshold)hb=true;
        if(ha&&hb)break;
      }
      if(!ha||!hb)mask[j]=1;
    }
    // Discard isolated residuals, retain the largest cluster for the text cue.
    const pixels=new Uint8Array(w*h);
    let largest=0,center=null,total=0;
    for(let i=0;i<mask.length;i++)if(mask[i]){
      const region=[i];mask[i]=0;
      let cx=0,cy=0;
      for(let k=0;k<region.length;k++){
        const p=region[k];cx+=p%w;cy+=Math.floor(p/w);
        for(const d of near)if(mask[p+d]){region.push(p+d);mask[p+d]=0}
      }
      if(region.length<Math.max(12,w*h*.00065))continue;
      for(const p of region)pixels[p]=1;
      total+=region.length;
      if(region.length>largest){largest=region.length;center={x:cx/largest/w,y:cy/largest/h}}
    }
    if(total>(x1-x0)*(y1-y0)*.35)return reject('widespread');
    return {ok:true,dx,dy,pixels,center};
  }

  function imageMap(a,b){
    const ratio=a.naturalWidth/a.naturalHeight;
    if(Math.min(a.naturalWidth,a.naturalHeight,b.naturalWidth,b.naturalHeight)<120)return reject('size');
    const w=Math.round(176*Math.min(1,ratio)),h=Math.round(176*Math.min(1,1/ratio));
    if(Math.min(w,h)<56)return reject('size');
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    function read(img){
      // The displayed photos both use centered object-fit:cover at the old ratio.
      const iw=img.naturalWidth,ih=img.naturalHeight;
      const sw=Math.min(iw,ih*ratio),sh=Math.min(ih,iw/ratio);
      ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.imageSmoothingQuality='high';
      ctx.drawImage(img,(iw-sw)/2,(ih-sh)/2,sw,sh,0,0,w,h);
      return ctx.getImageData(0,0,w,h).data;
    }
    const result=compare(read(a),read(b),w,h);
    if(!result.ok||!result.center)return result;
    const layer=ctx.createImageData(w,h),p=result.pixels;
    for(let i=0;i<p.length;i++)if(p[i]){
      const rim=!p[i-w]||!p[i+w]||!p[i+1]||!p[i-1];
      layer.data.set(rim?[255,209,88,245]:[255,112,27,140],i*4);
    }
    ctx.putImageData(layer,0,0);
    Object.assign(canvas.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none'});
    canvas.setAttribute('aria-hidden','true');
    return {...result,canvas};
  }

  function attach(ui,a,b,slider,draw){
    const toggle=document.createElement('button');
    toggle.type='button';toggle.className='df-btn';toggle.textContent='بيّن الفرق على صورة «بعد»';
    toggle.setAttribute('aria-pressed','false');ui.foot.appendChild(toggle);
    let result,active=false,saved=50,raf=0;
    const normal=ui.info.textContent;
    function status(){
      if(!active){ui.info.textContent=normal;return}
      const {x,y}=result.center;
      const area=(y<.33?'أعلى':y>.67?'أسفل':'وسط')+' '+(x<.33?'اليسار':x>.67?'اليمين':'الصورة');
      ui.info.textContent='أبرز فرق ظاهر '+area+'، ملوّن على صورة «بعد». الإضاءة والزاوية قد تأثّر، والفرق ما يثبت الإصلاح.';
    }
    function show(){
      if(active)saved=Number(slider.value);
      slider.value=active?0:saved;draw();
      result.canvas.hidden=!active;
      toggle.textContent=active?'إخفاء الفرق':'بيّن الفرق على صورة «بعد»';
      toggle.setAttribute('aria-pressed',String(active));toggle.classList.toggle('df-shot',active);
      status();
    }
    toggle.onclick=()=>{
      if(result?.canvas){active=!active;show();return}
      toggle.disabled=true;ui.info.textContent='نطابق الصورتين على جهازك…';
      raf=requestAnimationFrame(()=>{
        if(!ui.alive())return;
        try{result=imageMap(a,b)}catch{result=reject('error')}
        toggle.disabled=false;
        if(!result.canvas){
          toggle.hidden=true;
          ui.info.textContent=result.ok?'ما بان فرق واضح. راجع الصورتين بنفسك، فهذا ما يثبت الإصلاح.':
            'ما قدرنا نطابق التفاصيل بثقة. قارن يدويًا أو صوّر من نفس الزاوية والإضاءة.';
          return;
        }
        // The original before layer clips this overlay as the slider moves.
        ui.frame.insertBefore(result.canvas,a);active=true;show();
      });
    };
    ui.hooks.push(()=>{cancelAnimationFrame(raf);if(result?.canvas)result.canvas.width=result.canvas.height=1});
  }
  globalThis.Changes=Object.freeze({compare,attach});
})();
