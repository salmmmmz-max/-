(function(root){'use strict';
// "12-A" is a building code, "12-المجلس" starts a room. Keep the
// boundary test on every suffix so a room cannot lose its first letter.
const suffix='(?:[A-Za-z0-9٠-٩۰-۹]+|[ء-ي])(?![\\p{L}\\p{N}])';
const detached='[\\p{Zs}\\t]+(?!و)[A-Za-zء-ي](?![\\p{L}\\p{N}])';
const sitePattern='(?:ال)?(?:فيلا|فل[ةه]|شقة|مبنى|بلوك|عمارة|برج)\\s*(?:رقم\\s*)?[0-9٠-٩۰-۹]{1,8}(?![0-9٠-٩۰-۹])(?:'+suffix+'|'+detached+')?(?:[\\p{Zs}\\t]*[\\p{Pd}_./][\\p{Zs}\\t]*'+suffix+')*';
const head=new RegExp('^\\s*('+sitePattern+')(?:\\s*[،,:：\\p{Pd}_./]\\s*|\\s+|(?=ال[ء-ي]))(?=\\S)','u');
const sites=new RegExp('(?:^|[^\\p{L}\\p{N}])(?:وب|ولل|ول|لل|و|ب|ل)?\\s*('+sitePattern+')','gu');
const norm=s=>s.normalize('NFKC').replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا');
const siteKey=s=>norm(s).trim().replace(/\p{Pd}/gu,"-").replace(/^(?:و)?(?:بال|ال|لل)(?=فيلا|فل[ةه]|شقة|مبنى|بلوك|عمارة|برج)/u,'').replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)&15))
 .replace(/[ \t]*([-_./])[ \t]*/g,'$1')
 .replace(/\s*(?:رقم\s*)?(?=\d)/u,'').replace(/(\d)[ \t]+([A-Za-zء-ي])$/u,'$1$2').replace(/\s+/g,' ');
const sameSite=(left,right)=>siteKey(left)===siteKey(right);
const tomorrow=/(?:^|\s)(?:و)?(?:باجر|باكر|بكرا|بكره|بكرة|غدا)(?=\s|$)/u;
const hazardLead=/^(?:و\s*)?(?:اللوح[ةه] مفتوح[ةه] بدون قفل|الحفر[ةه] ما عليها غطا)/u;
const coverLead=/^(?:و\s*)?(?:(?:باجر|باكر|بكرا|بكره|بكرة|غدا)\s+(?:الصبح\s+)?)?(?:بيدفنون|بيصبون|ب?يغطون|ب?يسكرون|ب?يقفلون|ب?يتغطى|ب?ينغطى)(?=\s|$)/u;
function parse(source,roundParse=root.Round11?.parse,knownSites=[]){
 if(typeof source!=='string')return {site:'',items:[]};
 const header=head.exec(source),body=header?source.slice(header[0].length):source;
 const names=new Map();
 // Restore keeps literal labels. Only collapse digit variants for a unique site.
 const byKey=new Map();
 for(const label of knownSites){
  const key=siteKey(label);
  if(!byKey.has(key))byKey.set(key,new Set());
  byKey.get(key).add(label);
 }
 // Match the user's spelling first. Folding hamza before matching can erase
 // a second literal identity even when both sites exist in the restored book.
 const rawNames=[...source.matchAll(sites)];
 const folded=[...norm(source).matchAll(sites)];
 const matches=rawNames.length===folded.length?rawNames:folded;
 for(const [,label] of matches){
  const key=siteKey(label),group=byKey.get(key);
  if(group?.size>1){
   if(matches!==rawNames||!group.has(label))return {site:'',items:[],ambiguous:true};
   names.set(label,label);
  }else names.set(key,label);
 }
 if(names.size>1)return {site:'',items:[],mixed:true};
 const ends=[0];let depth=0;
 for(let i=0;i<body.length;i++){
  const c=body[i];if('([{«'.includes(c))depth++;else if(')]}»'.includes(c))depth=Math.max(0,depth-1);
  else if(!depth&&'،,'.includes(c)){
   const next=norm(body.slice(i+1)).trimStart();
   if(coverLead.test(next)||hazardLead.test(next))ends.push(i+1);
  }
 }
 const items=ends.flatMap((start,index)=>roundParse(body.slice(start,ends[index+1]))).map(item=>item.flags.some(flag=>flag.startsWith('شغل بينغطى'))&&tomorrow.test(norm(item.raw))?{...item,dateHint:'tomorrow'}:item);
 return {site:header?.[1]||names.values().next().value||'',items:items.length?items:roundParse(source)};
}
const api=Object.freeze({parse,sameSite});if(typeof module==='object'&&module.exports)module.exports=api;else root.FieldCapture=api;
})(globalThis);
