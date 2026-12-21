(function(root){'use strict';
const sitePattern='(?:فيلا|فل[ةه]|شقة|مبنى|بلوك|عمارة|برج)\\s+(?:رقم\\s+)?[0-9٠-٩۰-۹]{1,8}';
const head=new RegExp('^\\s*('+sitePattern+')\\s*[،,:：]\\s*(?=\\S)','u');
const sites=new RegExp('(?:^|[^\\p{L}\\p{N}])(?:و|ب|ل|وب)?\\s*'+sitePattern+'(?![0-9٠-٩۰-۹])','gu');
const norm=s=>s.normalize('NFKC').replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا');
const tomorrow=/(?:^|\s)(?:و)?(?:باجر|باكر|بكره|بكرة|غدا)(?=\s|$)/u;
const coverLead=/^(?:و\s*)?(?:(?:باجر|باكر|بكره|بكرة|غدا)\s+)?(?:ب?يغطون|ب?يسكرون|ب?يقفلون|ب?يتغطى|ب?ينغطى)(?=\s|$)/u;
function parse(source,roundParse=root.Round11?.parse){
 if(typeof source!=='string')return {site:'',items:[]};
 const header=head.exec(source),body=header?source.slice(header[0].length):source;
 if((norm(source).match(sites)||[]).length>1)return {site:'',items:[],mixed:true};
 const ends=[0];let depth=0;
 for(let i=0;i<body.length;i++){
  const c=body[i];if('([{«'.includes(c))depth++;else if(')]}»'.includes(c))depth=Math.max(0,depth-1);
  else if(!depth&&'،,'.includes(c)&&coverLead.test(norm(body.slice(i+1)).trimStart()))ends.push(i+1);
 }
 const items=ends.flatMap((start,index)=>roundParse(body.slice(start,ends[index+1]))).map(item=>item.flags.some(flag=>flag.startsWith('شغل بينغطى'))&&tomorrow.test(norm(item.raw))?{...item,dateHint:'tomorrow'}:item);
 return {site:items.length&&header?header[1]:'',items:items.length?items:roundParse(source)};
}
const api=Object.freeze({parse});if(typeof module==='object'&&module.exports)module.exports=api;else root.FieldCapture=api;
})(globalThis);
