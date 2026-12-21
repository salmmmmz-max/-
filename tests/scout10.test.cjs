// Claude Code, adapted for this checkout. node tests/scout10.test.cjs — synthetic tests for scout10.js (no deps)
'use strict';
const fs=require('fs'),vm=require('vm');
vm.runInThisContext(fs.readFileSync(__dirname+'/../public/scout10.js','utf8'));
const {pick}=globalThis.Scout10;
let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL:',m)}};
const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const gauss=r=>()=>{let a=0;for(let i=0;i<4;i++)a+=r();return(a-2)*1.732};
function wall(w,h,{seed=1,sig=4,base=[200,195,185],grad=0}={}){
  const p=new Uint8ClampedArray(w*h*4),g=gauss(rng(seed));
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const k=(y*w+x)*4,n=g()*sig,gr=grad*(x/w-.5);
    p[k]=base[0]+n+gr;p[k+1]=base[1]+n+gr;p[k+2]=base[2]+n+gr;p[k+3]=255}
  return p}
const dark=(p,w,h,x,y,d)=>{x|=0;y|=0;if(x<0||y<0||x>=w||y>=h)return;const k=(y*w+x)*4;p[k]-=d;p[k+1]-=d;p[k+2]-=d};
// meandering, branching crack; returns its pixel list
function crack(p,w,h,cx,cy,len,d,seed=7){
  const r=rng(seed),pts=[];
  const walk=(x,y,a,L)=>{for(let i=0;i<L;i++){a+=(r()-.5)*1.1;x+=Math.cos(a);y+=Math.sin(a);
    const t=1+(r()<.4);for(let j=0;j<t;j++){dark(p,w,h,x+j*.7,y,d);pts.push([x,y])}
    if(r()<.015&&L>20)walk(x,y,a+(r()<.5?1:-1)*1.2,L/3|0)}};
  walk(cx,cy,r()*6.28,len/2);walk(cx,cy,r()*6.28+3.14,len/2);return pts}
function stain(p,w,h,cx,cy,R,amt){for(let y=0;y<h;y++)for(let x=0;x<w;x++){const q=((x-cx)**2+(y-cy)**2)/(R*R);if(q>1.6)continue;
  const a=amt*Math.exp(-q*1.5),k=(y*w+x)*4;p[k]-=a*.5;p[k+1]-=a*.7;p[k+2]-=a*1.6}}
const line=(p,w,h,x0,y0,x1,y1,d,t=2)=>{const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0));
  for(let i=0;i<=n;i++)for(let j=0;j<t;j++){const x=x0+(x1-x0)*i/n,y=y0+(y1-y0)*i/n;dark(p,w,h,x+(y1===y0?0:j),y+(y1===y0?j:0),d)}};
const inside=(r,w,h,pts)=>pts.filter(([x,y])=>x>=r.x*w&&x<=(r.x+r.w)*w&&y>=r.y*h&&y<=(r.y+r.h)*h).length/pts.length;
const hit=(r,w,h,cx,cy)=>r&&cx>=r.x*w&&cx<=(r.x+r.w)*w&&cy>=r.y*h&&cy<=(r.y+r.h)*h;
function inv(res,w,h,name){ok(Array.isArray(res)&&res.length<=2,name+': array<=2');
  for(const r of res){const sp=r.w*w,mn=Math.min(w,h);
    ok(r.x>=0&&r.y>=0&&r.x+r.w<=1+1e-9&&r.y+r.h<=1+1e-9,name+': in bounds '+JSON.stringify(r));
    ok(Math.abs(sp-r.h*h)<1e-6,name+': square in px');
    ok(sp/mn>=.42-1e-3&&sp/mn<=.63+1e-3,name+': side ratio '+(sp/mn).toFixed(3));
    ok(r.score>0&&r.score<1,name+': score in (0,1)')}
  if(res.length===2){const[a,b]=res,iw=Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*w,ih=Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y))*h;
    ok(iw*ih<=.2*Math.min(a.w*w,b.w*w)**2+1,name+': two ROIs separated')}}
const log=(n,r)=>console.log(n.padEnd(26),JSON.stringify(r.map(o=>({x:+o.x.toFixed(3),y:+o.y.toFixed(3),s:+o.w.toFixed(3),score:o.score}))));
const W=768,H=576;let p,r,c;

// 1 crack on plain wall (several seeds/positions)
let hits=0;const C1=[[200,150],[560,400],[380,300],[150,450],[620,120]];
C1.forEach(([x,y],i)=>{p=wall(W,H,{seed:i+1});c=crack(p,W,H,x,y,90,35,i+11);r=pick(p,W,H);inv(r,W,H,'crack'+i);
  if(r[0]&&inside(r[0],W,H,c)>=.8)hits++;if(i===0)log('crack plain',r)});
ok(hits===5,'crack plain: top ROI holds >=80% of crack in '+hits+'/5');
// 2 strong straight architectural edges + faint crack
p=wall(W,H);line(p,W,H,90,0,90,H-1,90,3);line(p,W,H,0,470,W-1,470,90,3);line(p,W,H,700,0,700,H-1,70,2);
c=crack(p,W,H,450,200,80,25,5);r=pick(p,W,H);inv(r,W,H,'lines');log('lines+faint crack',r);
ok(r[0]&&inside(r[0],W,H,c)>=.8,'lines: crack beats straight edges');
p=wall(W,H);line(p,W,H,90,0,90,H-1,90,3);line(p,W,H,0,470,W-1,470,90,3);r=pick(p,W,H);inv(r,W,H,'lines only');log('lines only',r);
ok(r.length===0||r[0].score<.35,'lines only: no/weak ROI');
// 3 repetitive tile grid + crack in one tile
p=wall(W,H);for(let x=24;x<W;x+=48)line(p,W,H,x,0,x,H-1,50,2);for(let y=24;y<H;y+=48)line(p,W,H,0,y,W-1,y,50,2);
let pg=Uint8ClampedArray.from(p);r=pick(pg,W,H);inv(r,W,H,'grid only');log('grid only',r);ok(r.length===0||r[0].score<.35,'grid only: no/weak ROI');
c=crack(p,W,H,300,330,70,40,9);r=pick(p,W,H);inv(r,W,H,'grid');log('grid+crack',r);ok(r[0]&&inside(r[0],W,H,c)>=.8,'grid: crack found');
// 4 blank / flat
r=pick(new Uint8ClampedArray(W*H*4).fill(128),W,H);ok(r.length===0,'blank -> []');
r=pick(wall(W,H,{sig:3}),W,H);inv(r,W,H,'plain');log('plain wall',r);ok(r.length===0||r[0].score<.3,'plain wall: no/weak ROI');
// 5 lighting gradient
p=wall(W,H,{grad:120});r=pick(p,W,H);inv(r,W,H,'gradient');log('gradient only',r);ok(r.length===0||r[0].score<.3,'gradient: no/weak ROI');
c=crack(p,W,H,520,380,80,35,4);r=pick(p,W,H);inv(r,W,H,'gradient+crack');ok(r[0]&&inside(r[0],W,H,c)>=.8,'gradient: crack found');
// 6 low-contrast moisture stain (no edges)
hits=0;[[250,200],[560,380],[400,150]].forEach(([x,y],i)=>{p=wall(W,H,{seed:20+i});stain(p,W,H,x,y,45,16);r=pick(p,W,H);inv(r,W,H,'stain'+i);
  if(hit(r[0],W,H,x,y))hits++;if(!i)log('stain',r)});ok(hits===3,'stain: found '+hits+'/3');
// 7 border/corner crack
p=wall(W,H);c=crack(p,W,H,W-25,H-25,70,40,3);r=pick(p,W,H);inv(r,W,H,'border');log('corner crack',r);ok(r[0]&&inside(r[0],W,H,c)>=.7,'border: corner crack covered');
p=wall(W,H);c=crack(p,W,H,15,20,60,40,8);r=pick(p,W,H);inv(r,W,H,'border2');ok(r[0]&&inside(r[0],W,H,c)>=.7,'border: top-left crack covered');
// 8 portrait
const PW=432,PH=768;p=wall(PW,PH);c=crack(p,PW,PH,250,600,80,35,2);r=pick(p,PW,PH);inv(r,PW,PH,'portrait');log('portrait',r);
ok(r[0]&&inside(r[0],PW,PH,c)>=.8,'portrait: crack found');
// 9 noise
r=pick(wall(W,H,{sig:25,seed:5}),W,H);inv(r,W,H,'noise');log('noise only',r);ok(r.length===0||r[0].score<.35,'noise only: no/weak ROI');
p=wall(W,H,{sig:18,seed:6});c=crack(p,W,H,300,250,90,60,6);r=pick(p,W,H);inv(r,W,H,'noise+crack');log('noise+crack',r);ok(r[0]&&inside(r[0],W,H,c)>=.8,'noise: crack found');
// 10 two separated defects
p=wall(W,H);const c1=crack(p,W,H,140,140,70,40,1),c2=crack(p,W,H,640,440,70,30,2);r=pick(p,W,H);inv(r,W,H,'two');log('two cracks',r);
ok(r.length===2&&r.some(o=>inside(o,W,H,c1)>=.8)&&r.some(o=>inside(o,W,H,c2)>=.8),'two: both cracks covered');
p=wall(W,H);c=crack(p,W,H,150,200,70,40,1);stain(p,W,H,600,400,45,18);r=pick(p,W,H);inv(r,W,H,'crack+stain');log('crack+stain',r);
ok(r.length===2&&r.some(o=>inside(o,W,H,c)>=.8)&&r.some(o=>hit(o,W,H,600,400)),'crack+stain: both covered');
// 11 invalid input
const good=wall(64,64);
for(const [a,b,d,n] of [[null,64,64,'null'],[undefined,64,64,'undef'],[[1,2,3],64,64,'array'],[new Uint8Array(64*64*4),64,64,'Uint8Array'],
  [good,63,64,'len mismatch'],[good,0,0,'zero'],[good,64.5,64,'float'],[good,NaN,64,'NaN'],[good,'64',64,'string'],
  [new Uint8ClampedArray(0),0,0,'empty'],[new Uint8ClampedArray(800*10*4),800,10,'too wide'],[new Uint8ClampedArray(8*8*4),8,8,'too small']])
  {let x;try{x=pick(a,b,d)}catch(e){x='threw '+e.message}ok(Array.isArray(x)&&x.length===0,'invalid '+n+' -> [] got '+JSON.stringify(x))}
// small sizes still valid
for(const [w,h] of [[16,16],[100,60],[60,100],[768,768],[768,17]]){const q=wall(w,h);crack(q,w,h,w/2,h/2,Math.min(w,h)/2,40);let x;try{x=pick(q,w,h)}catch(e){x=e}
  ok(Array.isArray(x),`size ${w}x${h} no throw`);if(Array.isArray(x))inv(x,w,h,`size ${w}x${h}`)}
// 12 determinism and immutability
p=wall(W,H);crack(p,W,H,300,300,80,40);const before=Buffer.from(p).toString('base64');const r1=JSON.stringify(pick(p,W,H)),r2=JSON.stringify(pick(p,W,H));
ok(r1===r2,'deterministic');ok(Buffer.from(p).toString('base64')===before,'input not mutated');ok(Object.isFrozen(globalThis.Scout10),'frozen export');
// 14 browser-like sandbox: no require/process/Buffer, only globalThis
{const ctx=vm.createContext({Uint8ClampedArray,Float32Array,Float64Array,Math,Number,Object});vm.runInContext(fs.readFileSync(__dirname+'/../public/scout10.js','utf8'),ctx);
 const q=wall(200,150);const c0=crack(q,200,150,100,75,50,40);const x=vm.runInContext('Scout10.pick',ctx)(q,200,150);ok(Array.isArray(x)&&x.length>0&&inside(x[0],200,150,c0)>=.8,'sandbox run w/o Node globals')}
// 15 subarray view with non-zero byteOffset
{const big=new Uint8ClampedArray(64+W*H*4),q=big.subarray(64);q.set(wall(W,H));const c0=crack(q,W,H,400,300,80,40);const x=pick(q,W,H);ok(x[0]&&inside(x[0],W,H,c0)>=.8,'subarray input')}
// 16 fuzz: random sizes/contents never throw, always satisfy invariants
{const R=rng(99);let bad=0;for(let t=0;t<150;t++){const w=16+(R()*753|0),h=16+(R()*753|0),q=new Uint8ClampedArray(w*h*4),mode=t%3;
  for(let i=0;i<q.length;i++)q[i]=mode===0?R()*256:mode===1?(i>>2)%w*255/w:((i>>8)&1)*255;
  try{const x=pick(q,w,h);const f0=fail;inv(x,w,h,`fuzz ${w}x${h}`);if(fail>f0)bad++}catch(e){bad++;ok(0,'fuzz threw '+e.message)}}
 ok(bad===0,'fuzz 150 cases clean')}
// 17 sweep (synthetic only): random crack positions/contrasts, plain wall + optional tile grid
{const R=rng(5);const tally={plain:[0,0],grid:[0,0],faint:[0,0]};
 for(let t=0;t<60;t++){const kind=t%3===0?'plain':t%3===1?'grid':'faint',q=wall(W,H,{seed:100+t});
  if(kind==='grid'){for(let x=24;x<W;x+=48)line(q,W,H,x,0,x,H-1,50,2);for(let y=24;y<H;y+=48)line(q,W,H,0,y,W-1,y,50,2)}
  const cx=40+R()*(W-80),cy=40+R()*(H-80),c0=crack(q,W,H,cx,cy,60+R()*60,kind==='faint'?18+R()*10:30+R()*20,200+t);
  const x=pick(q,W,H);tally[kind][1]++;if(x.some(o=>inside(o,W,H,c0)>=.8))tally[kind][0]++}
 for(const k in tally)console.log(`sweep ${k}: crack covered by a returned ROI in ${tally[k][0]}/${tally[k][1]}`);
 ok(tally.plain[0]>=18&&tally.grid[0]>=16,'sweep plain>=18/20 grid>=16/20')}
// 13 timing
for(const [w,h] of [[768,768],[768,576],[384,288]]){const q=wall(w,h);crack(q,w,h,w/3,h/3,80,40);for(let i=0;i<3;i++)pick(q,w,h);
  const N=30,t=process.hrtime.bigint();for(let i=0;i<N;i++)pick(q,w,h);const ms=Number(process.hrtime.bigint()-t)/1e6/N;
  console.log(`time ${w}x${h}: ${ms.toFixed(2)} ms/call`);ok(ms<40,`time ${w}x${h} < 40ms (desktop node)`)}
const src=fs.readFileSync(__dirname+'/../public/scout10.js','utf8');console.log(`size: ${src.split('\n').length-1} lines, ${src.length} chars`);
console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0);
