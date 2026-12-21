// anchor10.js: appends one crop-anchored box when the best crop clearly agrees with scan.tag.
// Pure and deterministic, no deps; never mutates its inputs, never renames the tag.
(()=>{'use strict';
const CLASSES=['asphalt','brokenTile','burn','ceiling','control','corrosion','crack','efflorescence','glass','honeycomb','mold','peel','pond','spall','stain'];
const TAGS=['peel','crack','efflorescence','mold','corrosion','stain','honeycomb'];
const BLOCKERS=['manual','danger','retake','marks','answer'];
const MARGIN=.35,MAX_FINDINGS=3,EPS=1e-9; // EPS only absorbs float rounding (e.g. 1.2-.85 < .35)

const isObj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const has=v=>v!==null&&typeof v==='object'?Object.keys(v).length>0:Boolean(v); // null false 0 '' [] {} = absent
const okBox=b=>isObj(b)&&[b.x,b.y,b.w,b.h].every(Number.isFinite)&&
  b.x>=0&&b.y>=0&&b.w>0&&b.h>0&&b.x+b.w<=1+EPS&&b.y+b.h<=1+EPS;
const okScores=s=>isObj(s)&&Object.keys(s).length===CLASSES.length&&
  Object.keys(s).every(k=>CLASSES.includes(k)&&Number.isFinite(s[k]));
const okPart=p=>isObj(p)&&okBox(p.box)&&okScores(p.scores);
const lead=(s,tag)=>s[tag]-Math.max(...CLASSES.filter(k=>k!==tag).map(k=>s[k])); // <=0 if another class ties or wins

function attach(scan,parts){
  if(!isObj(scan)||!TAGS.includes(scan.tag)||BLOCKERS.some(k=>has(scan[k])))return scan;
  const tag=scan.tag,old=scan.findings;
  if(!Array.isArray(old)||!Array.from(old).every(isObj)||old.length>=MAX_FINDINGS||old.some(f=>f.key===tag))return scan;
  if(!Array.isArray(parts)||parts.length>2||!Array.from(parts).every(okPart))return scan; // one bad part rejects the call
  const hits=parts.filter(p=>p.scores[tag]>=0&&lead(p.scores,tag)>=MARGIN-EPS);
  if(!hits.length)return scan;
  const {x,y,w,h}=hits.reduce((a,b)=>lead(b.scores,tag)>lead(a.scores,tag)?b:a).box; // clearest lead wins, tie -> first
  return {...scan,findings:[...old,{key:tag,box:{x,y,w,h},risk:false,review:false,status:'matches-tag',fromCrop:true}]};
}
globalThis.Anchor10=Object.freeze({attach});
})();
