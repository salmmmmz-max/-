'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
require('../public/changes.js');
const {compare}=globalThis.Changes;
const w=144,h=114;

function frame(seed=3,dx=0,dy=0,{edit=false,gain=1,offset=0,noise=0}={}){
 const rgba=new Uint8ClampedArray(w*h*4);
 const f=(x,y)=>118+35*Math.sin((x+2*y)*.09)+22*Math.sin(y*.43)+
   28*Math.sin(.24*x+Math.cos(.18*y))+
   (((Math.floor(x/9)+Math.floor(y/13)*31)*seed%19+19)%19-9)*5;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const changed=edit&&x>=57+dx&&x<78+dx&&y>=41+dy&&y<55+dy;
  const v=changed?3:f(x-dx,y-dy)*gain+offset+noise*Math.sin(x*13+y*5);
  rgba.set([v,v,v,255],4*(y*w+x));
 }
 return rgba;
}
test('Difference map rejects uniform, unrelated, tiny and ambiguous repeated scenes',()=>{
 const all=new Uint8Array(w*h*4).fill(122);
 assert.equal(compare(all,all,w,h).ok,false);
 assert.equal(compare(frame(),frame(17),w,h).ok,false);
 assert.equal(compare(all,all,24,16).ok,false);
 const stripe=frame();
 for(let i=0;i<w*h;i++)stripe.fill(i%12<6?70:190,i*4,i*4+3);
 assert.equal(compare(stripe,stripe,w,h).ok,false);
});
test('Translation and global light changes alone create no change regions',()=>{
 for(const [x,y] of [[0,0],[8,-5],[-11,12],[3,4]]){
   const r=compare(frame(),frame(3,x,y,{gain:.91,offset:24,noise:3}),w,h);
   assert.equal(r.ok,true);
   assert.deepEqual([r.dx,r.dy],[x,y]);assert.equal(r.center,null);
   assert.equal(r.pixels.some(Boolean),false);
 }
});
test('Change coordinates track the after image and do not modify stored pixels',()=>{
 const a=frame(),b=frame(3,11,-9,{edit:true,gain:1.05,offset:8,noise:1});
 const savedA=a.slice(),savedB=b.slice();
 const r=compare(a,b,w,h);
 assert.equal(r.ok,true);
 assert.equal(r.pixels[39*w+79],1);
 assert.equal(r.pixels[15*w+15],0);
 assert.ok(Math.abs(r.center.x*w-78)<2&&Math.abs(r.center.y*h-39)<2);
 assert.deepEqual(savedA,a);assert.deepEqual(savedB,b);
});
test('Global exposure increase with saturated highlights avoids false change regions',()=>{
 const old=frame(),now=frame();
 for(let p=0;p<old.length;p+=4){
   const y=old[p]>150?250:old[p]+57;
   old.fill(y,p,p+3);now.fill(Math.round(1.08*y+17),p,p+3);
 }
 const result=compare(old,now,w,h);
 assert.equal(result.ok,true);
 assert.equal(result.center,null);
});
