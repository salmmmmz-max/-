(function(root){'use strict';
const sitePattern='(?:ال)?(?:فيلا|فل[ةه]|شقة|مبنى|بلوك|عمارة|برج)\\s*(?:رقم\\s*)?[0-9٠-٩۰-۹]{1,8}(?![0-9٠-٩۰-۹])[\\p{L}\\p{N}]*(?:[-_./][\\p{L}\\p{N}]+)*';
const head=new RegExp('^\\s*('+sitePattern+')(?:\\s*[،,:：]\\s*|\\s+)(?=\\S)','u');
const sites=new RegExp('(?:^|[^\\p{L}\\p{N}])(?:وب|ولل|ول|لل|و|ب|ل)?\\s*('+sitePattern+')','gu');
const norm=s=>s.normalize('NFKC').replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا');
const siteKey=s=>norm(s).trim().replace(/^(?:و)?(?:بال|ال|لل)(?=فيلا|فل[ةه]|شقة|مبنى|بلوك|عمارة|برج)/u,'').replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)&15))
 .replace(/\s*(?:رقم\s*)?(?=\d)/u,'').replace(/\s+/g,' ');
const sameSite=(left,right)=>siteKey(left)===siteKey(right);
const tomorrow=/(?:^|\s)(?:و)?(?:باجر|باكر|بكره|بكرة|غدا)(?=\s|$)/u;
const coverLead=/^(?:و\s*)?(?:(?:باجر|باكر|بكره|بكرة|غدا)\s+)?(?:ب?يغطون|ب?يسكرون|ب?يقفلون|ب?يتغطى|ب?ينغطى)(?=\s|$)/u;
function parse(source,roundParse=root.Round11?.parse){
 if(typeof source!=='string')return {site:'',items:[]};
 const header=head.exec(source),body=header?source.slice(header[0].length):source;
 const names=new Map();
 for(const match of norm(source).matchAll(sites))names.set(siteKey(match[1]),match[1]);
 if(names.size>1)return {site:'',items:[],mixed:true};
 const ends=[0];let depth=0;
 for(let i=0;i<body.length;i++){
  const c=body[i];if('([{«'.includes(c))depth++;else if(')]}»'.includes(c))depth=Math.max(0,depth-1);
  else if(!depth&&'،,'.includes(c)&&coverLead.test(norm(body.slice(i+1)).trimStart()))ends.push(i+1);
 }
 const items=ends.flatMap((start,index)=>roundParse(body.slice(start,ends[index+1]))).map(item=>item.flags.some(flag=>flag.startsWith('شغل بينغطى'))&&tomorrow.test(norm(item.raw))?{...item,dateHint:'tomorrow'}:item);
 return {site:header?.[1]||names.values().next().value||'',items:items.length?items:roundParse(source)};
}
const api=Object.freeze({parse,sameSite});if(typeof module==='object'&&module.exports)module.exports=api;else root.FieldCapture=api;
})(globalThis);
