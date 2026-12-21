// scout10.js: picks up to 2 square ROIs likely holding small irregular wall defects. Pure, deterministic, no deps.
(()=>{'use strict';
const med=a=>{const s=Float32Array.from(a).sort(),m=s.length>>1;return s.length&1?s[m]:(s[m-1]+s[m])/2};
const rz=(a,fl)=>{const m=med(a),d=1.4826*med(a.map(v=>Math.abs(v-m)))+fl;return a.map(v=>(v-m)/d)};
function pick(p,w,h){
 if(!(p instanceof Uint8ClampedArray)||!Number.isInteger(w)||!Number.isInteger(h)||w<16||h<16||w>768||h>768||p.length!==w*h*4)return[];
 const f=Math.min(w,h)>=384?2:1,ff=f*f,dw=w/f|0,dh=h/f|0,cs=Math.max(4,Math.min(dw,dh)/24|0),gw=dw/cs|0,gh=dh/cs|0,n=gw*gh;
 const Y=new Float32Array(dw*dh),F=new Float64Array(n*9);
 for(let y=0;y<dh;y++)for(let x=0;x<dw;x++){let r=0,g=0,b=0;
  for(let j=0;j<f;j++)for(let i=0;i<f;i++){const k=((y*f+j)*w+x*f+i)*4;r+=p[k];g+=p[k+1];b+=p[k+2]}
  r/=ff;g/=ff;b/=ff;const l=Y[y*dw+x]=.299*r+.587*g+.114*b,cx=x/cs|0,cy=y/cs|0;
  if(cx<gw&&cy<gh){const o=(cy*gw+cx)*9;F[o+5]+=l;F[o+6]+=r-g;F[o+7]+=(r+g)/2-b;F[o+8]++}}
 for(let y=1;y<dh-1;y++){const cy=y/cs|0;if(cy>=gh)break;
  for(let x=1;x<dw-1;x++){const cx=x/cs|0;if(cx>=gw)break;
   const q=y*dw+x,gx=Y[q+1]-Y[q-1],gy=Y[q+dw]-Y[q-dw],c=gx*gx-gy*gy,s=2*gx*gy,o=(cy*gw+cx)*9;
   F[o]+=Math.sqrt(gx*gx+gy*gy);F[o+1]+=c;F[o+2]+=s;F[o+3]+=Math.abs(c);F[o+4]+=Math.abs(s)}}
 // per cell: texture energy E, multi-directionality M, colour/tone residual D after a linear (lighting) plane fit
 const E=new Float32Array(n),M=new Float32Array(n),D=new Float32Array(n),P=[0,0,0].map(()=>new Float32Array(n));
 const md=(A,o)=>(1-Math.hypot(A[o+1],A[o+2])/(A[o+3]+A[o+4]+1e-6))**2*Math.min(A[o+3],A[o+4])/Math.max(A[o+3],A[o+4],1e-6);
 for(let i=0;i<n;i++){const o=i*9;E[i]=F[o]/F[o+8];M[i]=md(F,o);for(let k=0;k<3;k++)P[k][i]=F[o+5+k]/F[o+8]}
 const xm=(gw-1)/2,ym=(gh-1)/2,sx=n*(gw*gw-1)/12,sy=n*(gh*gh-1)/12;
 for(const A of P){let m=0,bx=0,by=0;for(let i=0;i<n;i++){m+=A[i];bx+=A[i]*(i%gw-xm);by+=A[i]*((i/gw|0)-ym)}
  m/=n;bx/=sx||1;by/=sy||1;for(let i=0;i<n;i++)A[i]-=m+bx*(i%gw-xm)+by*((i/gw|0)-ym)}
 const ma=med(P[1]),mb=med(P[2]),ml=med(P[0]);
 for(let i=0;i<n;i++)D[i]=Math.hypot(P[1][i]-ma,P[2][i]-mb)+.5*Math.abs(P[0][i]-ml);
 const zE=rz(E,1.2),zD=rz(D,1.5),S=new Float32Array(n),T=new Float32Array(n),Q=new Float32Array(n),G=new Float64Array(5);
 const nb=(i,cb)=>{const x=i%gw,y=i/gw|0;for(let v=Math.max(0,y-1);v<=Math.min(gh-1,y+1);v++)for(let u=Math.max(0,x-1);u<=Math.min(gw-1,x+1);u++)cb(v*gw+u)};
 // texture counts only if multi-directional in the cell AND its 3x3 neighbourhood; straight-edge energy kept in Q
 for(let i=0;i<n;i++){G.fill(0);nb(i,j=>{for(let t=1;t<5;t++)G[t]+=F[j*9+t]});
  const e=Math.log1p(Math.max(0,zE[i]-2));T[i]=e*Math.min(1,4*Math.min(M[i],md(G,0)));Q[i]=e*(1-Math.min(1,4*M[i]))}
 // junction guard (door corners, grout crossings): subtract neighbours' straight-edge energy; tone term only off edges
 for(let i=0;i<n;i++){let q=0;nb(i,j=>{if(j!==i)q=Math.max(q,Q[j])});
  S[i]=Math.max(0,T[i]-q)+.6*Math.exp(-2*(T[i]+Q[i]))*Math.log1p(Math.max(0,zD[i]-2.5))}
 // window search: square side 0.42..0.63 of short edge, score = sum/side^0.6 (compact hits keep the small box, extended ones grow it)
 const cp=cs*f,mn=Math.min(w,h),I=new Float64Array((gw+1)*(gh+1)),W=gw+1;
 const find=()=>{for(let y=0;y<gh;y++)for(let x=0;x<gw;x++)I[(y+1)*W+x+1]=S[y*gw+x]+I[y*W+x+1]+I[(y+1)*W+x]-I[y*W+x];
  let b=null;for(const r of[.42,.525,.63]){const side=Math.min(Math.floor(.63*mn),Math.max(Math.ceil(.42*mn),Math.round(r*mn))),k=Math.max(1,Math.min(gw,gh,Math.round(side/cp)));
   for(let y=0;y+k<=gh;y++)for(let x=0;x+k<=gw;x++){const v=(I[(y+k)*W+x+k]-I[y*W+x+k]-I[(y+k)*W+x]+I[y*W+x])/k**.6;
    if(!b||v>b.v+1e-9)b={v,x,y,k,side}}}
  if(!b)return null;let sw=0,ax=0,ay=0;
  for(let y=b.y;y<b.y+b.k;y++)for(let x=b.x;x<b.x+b.k;x++){const v=S[y*gw+x];sw+=v;ax+=v*(x+.5);ay+=v*(y+.5)}
  const c=(u,lim)=>Math.max(0,Math.min(lim-b.side,Math.round(u*cp-b.side/2)));
  return{v:b.v,X:c(sw?ax/sw:b.x+b.k/2,w),Y:c(sw?ay/sw:b.y+b.k/2,h),s:b.side}};
 const out=[],a=find();if(!a||a.v<.1)return out;out.push(a);
 for(let i=0;i<n;i++){const x=(i%gw+.5)*cp,y=((i/gw|0)+.5)*cp;if(x>=a.X-cp&&x<=a.X+a.s+cp&&y>=a.Y-cp&&y<=a.Y+a.s+cp)S[i]=0}
 const b=find();
 if(b&&b.v>=Math.max(.1,.25*a.v)){const iw=Math.max(0,Math.min(a.X+a.s,b.X+b.s)-Math.max(a.X,b.X)),ih=Math.max(0,Math.min(a.Y+a.s,b.Y+b.s)-Math.max(a.Y,b.Y));
  if(iw*ih<=.2*Math.min(a.s*a.s,b.s*b.s))out.push(b)}
 return out.map(r=>({x:r.X/w,y:r.Y/h,w:r.s/w,h:r.s/h,score:Math.round(1e3*r.v/(r.v+1))/1e3}))}
globalThis.Scout10=Object.freeze({pick});
})();
