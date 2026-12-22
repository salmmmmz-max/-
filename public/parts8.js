'use strict';
// Sequential in-worker assembly by Claude for D8. No requests leave the site.
async function loadParts(urls,bytes,digest,{signal,step}={}){
 if(!Array.isArray(urls)||!urls.length)throw Error('urls');
 const per=Array.isArray(bytes)?bytes:null;
 if(per&&per.length!==urls.length)throw Error('bytes/urls count');
 const total=per?per.reduce((a,b)=>a+b,0):bytes;
 if(!Number.isSafeInteger(total)||total<=0||per&&!per.every(n=>Number.isSafeInteger(n)&&n>0))throw Error('bytes');
 const out=new Uint8Array(total);
 let off=0;
 for(let i=0;i<urls.length;i++){
  let res;
  try{res=await (signal?fetch(urls[i],{signal}):fetch(urls[i]))}catch{throw Error('part '+i+': fetch failed')}
  if(!res.ok)throw Error('part '+i+': HTTP '+res.status);
  let size=0;
  const add=part=>{
   if(off+size+part.length>total)throw Error('part '+i+': overflow');
   out.set(part,off+size);size+=part.length;step?.();
  };
  // Read as it arrives, so a slow part can be told from a stuck one.
  const reader=step&&res.body?.getReader?.();
  if(reader)for(;;){const {done,value}=await reader.read();if(done)break;add(value)}
  else add(new Uint8Array(await res.arrayBuffer()));
  if(per&&size!==per[i])throw Error('part '+i+': length '+size+' != '+per[i]);
  off+=size;
 }
 if(off!==total)throw Error('short: '+off+' != '+total);
 if(digest&&globalThis.crypto?.subtle){
  const h=new Uint8Array(await crypto.subtle.digest('SHA-256',out));
  const hex=Array.from(h,b=>b.toString(16).padStart(2,'0')).join('');
  if(hex!==String(digest).toLowerCase())throw Error('digest mismatch');
 }
 return out;
}
globalThis.loadParts=loadParts;
