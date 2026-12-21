// RBF kernel ridge head, fitted on the reference feature space. No image or storage required.
let matrix;
export function classify(x,head){
 if(!Array.isArray(x)||x.length!==768||!x.every(t=>Number.isFinite(t)&&Math.abs(t)<=1.001))throw Error("shape");
 const vec=new Float64Array(768);
 for(let offset of [0,384]){
  let l=0;for(let i=offset;i<offset+384;i++)l+=x[i]*x[i];
  if(Math.abs(l-1)>.015)throw Error("scale");
  const scale=Math.sqrt(offset?1-head.weight:head.weight);
  for(let i=offset;i<offset+384;i++)vec[i]=scale*x[i];
 }
 if(!matrix)matrix=Int8Array.from(atob(head.vec),s=>s.charCodeAt(0));
 const z=new Array(head.labels.length).fill(0);
 for(let j=0;j<head.n;j++){
  const off=j*768,scale=head.scales[j];let diff=0;
  for(let k=0;k<768;k++){const d=vec[k]-matrix[off+k]*scale;diff+=d*d}
  const kernel=Math.exp(-head.gamma*diff);
  for(let r=0;r<z.length;r++)z[r]+=kernel*head.alpha[j][r];
 }
 const mx=Math.max(...z),p=z.map(v=>Math.exp(v-mx)),n=p.reduce((a,b)=>a+b);
 return p.map(v=>v/n);
}
export async function checkRequest(request,head){
 const reply=(payload,status=200)=>Response.json(payload,{status,headers:{'Cache-Control':'private, no-store'}});
 if(request.method!=='POST'||!request.headers.get('content-type')?.startsWith('application/json'))return reply({error:'format'},415);
 if(+request.headers.get('content-length')>22000)return reply({error:'payload'},413);
 try{
  const text=await request.text();
  if(text.length>22000)return reply({error:'size'},413);
  const body=JSON.parse(text);
  if(body.v!=='D3'||Object.keys(body).length!==2)throw Error('version');
  return reply({scores:classify(body.features,head),v:head.version});
 }catch{return reply({error:'features'},400)}
}
