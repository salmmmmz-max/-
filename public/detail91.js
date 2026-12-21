'use strict';
// Re-examine fine wall surfaces. The first alert, draft route and manual choice take priority.
(()=>{
const keys=['peel','crack','stain','spall','honeycomb','control'];
const danger=t=>['spall','glass','burn','ceiling'].includes(t);
function read(x,clip,m){
 if(m?.version!=='D9.1'||m.keys?.join()!==keys.join()||m.W?.length!==6||m.b?.length!==6||x.length!==1536||clip.length!==512)throw Error('surface model');
 const norm=Math.hypot(...clip);
 if(!Number.isFinite(norm)||norm<1e-8)throw Error('clip vector');
 const f=Array.from(x).concat(Array.from(clip,t=>t/norm));
 return Object.fromEntries(keys.map((k,i)=>{
  if(m.W[i]?.length!==2048)throw Error('weights');
  const z=m.W[i].reduce((r,w,j)=>r+w*f[j],m.b[i]);
  if(!Number.isFinite(z))throw Error('surface vote');
  return [k,z];
 }));
}
function apply(b,s,maps){
 if(!b||b.danger||b.manual||b.retake||!keys.every(k=>Number.isFinite(s?.[k])))return b;
 if([b.tag,b.first,b.second,b.caution,b.review].some(k=>['socket','panel','pump','burn','hvac'].includes(k)))return b;
 const old=b.tag,held=old==='unsure';
 if(!held&&!['window','door','other','masonry','gypsum','tile','crack','peel','efflorescence','honeycomb','glass','ceiling','spall','stain'].includes(old))return b;
 const top=s.crack>s.peel?'crack':'peel';
 const score=s[top],opposite=s[top==='peel'?'crack':'peel'];
 const map=maps?.find(f=>f.key===top&&f.value>f.low&&Field7.validBox(f.box));
 const strong=score>=.16&&s.control<0;
 if(danger(old)){
  if(top!=='peel'||!strong||score<.45||!map||s.spall>=-.6||s.stain>=0||b.findings?.length>=3||b.findings?.some(f=>f.key===top))return b;
  return {...b,findings:[...(b.findings||[]),{key:top,box:map.box,risk:false,review:true,status:'suspected'}]};
 }
 if(['peel','crack'].includes(old)&&s.control>.55&&s[old]<-.17&&!b.caution){
  return Fusion8.protect(b,{...b,tag:'unsure',first:old,findings:(b.findings||[]).filter(f=>f.risk),duel:null,rule:'d91-hold'});
 }
 if(old===top||score<-.5||score-opposite<.26||Math.max(s.honeycomb,s.spall,s.stain)>score-.25)return b;
 if(s.control>0||score-s.control<.02)return b;
 if(held&&!strong&&!(top==='peel'&&score>=-.2||map&&s.control<-.8))return b;
 if(['window','door','other','tile','masonry','gypsum'].includes(old)&&score<-.36)return b;
 if(old==='peel'&&!(top==='crack'&&score>=-.36&&s.peel<-.6))return b;
 if(['stain','crack','honeycomb'].includes(old)&&!strong)return b;
 if(old==='efflorescence'&&(top!=='crack'||score<.1))return b;
 const prior=[b.first,b.caution,held?b.second:null].filter(danger);
 const caution=b.caution||prior[0]||null;
 if(prior.some(k=>k!==caution))return b;
 const rest=(b.findings||[]).filter(f=>f.key!==top&&(f.risk||f.key===caution||f.status==='suspected'));
 const mark=b.findings?.find(f=>f.key===top)||map;
 if(mark)rest.unshift({key:top,box:mark.box,risk:false,status:'matches-tag',review:false});
 return Fusion8.protect(b,{...b,tag:top,first:top,second:held?b.first:old,caution,findings:rest.slice(0,3),rule:'d91-surface',duel:null});
}
globalThis.Detail91=Object.freeze({read,apply,keys:Object.freeze(keys)});
})();
