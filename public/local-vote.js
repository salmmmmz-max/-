'use strict';
// Claude's neighborhood contrast. The caller removes the global patch mean first.
(()=>{
function localVote(tokens, centers) {
  const D=384,G=16,N=256,T=6,K=Array.isArray(centers)?centers.length:0;
  const out=new Array(K).fill(0);
  if(!K||tokens?.length!==(N+1)*D)return out;
  const unit=v=>{if(!v||v.length!==D)return null; let s = 0;
    for (let j = 0; j < D; j++) s += v[j] * v[j];
    if (!(s > 1e-12) || !Number.isFinite(s)) return null;
    const r = 1 / Math.sqrt(s), u = new Float32Array(D); for (let j = 0; j < D; j++) u[j] = v[j] * r; return u; };
  const P = centers.map(c => (c && c.length === D && typeof c[0] === 'number' ? [c] : Array.isArray(c) ? c : []).map(unit).filter(Boolean));
  const S = new Float32Array(N * K), M = new Float32Array(N * K), valid = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const o = (i + 1) * D; let s = 0;
    for (let j = 0; j < D; j++) s += tokens[o + j] * tokens[o + j];
    if (!(s > 1e-12) || !Number.isFinite(s)) continue;
    valid[i] = 1; const r = 1 / Math.sqrt(s);
    for (let k = 0; k < K; k++) { let b = -Infinity;
      for (const u of P[k]) { let d = 0; for (let j = 0; j < D; j++) d += tokens[o + j] * u[j]; if (d > b) b = d; }
      S[i * K + k] = b * r; }
    let b1 = -Infinity, b2 = -Infinity, bk = -1;
    for (let k = 0; k < K; k++) { const v = S[i * K + k]; if (v > b1) { b2 = b1; b1 = v; bk = k; } else if (v > b2) b2 = v; }
    for (let k = 0; k < K; k++) { const comp = k === bk ? b2 : b1; M[i * K + k] = S[i * K + k] - (Number.isFinite(comp) ? comp : 0); }
  }
  for (let k = 0; k < K; k++) {
    if (!P[k].length) { out[k] = -2; continue; }
    const sm = [];
    for (let r = 0; r < G; r++) for (let c = 0; c < G; c++) {
      if (!valid[r * G + c]) continue; let s = 0, n = 0;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const rr = r + dr, cc = c + dc, i = rr * G + cc;
        if (rr < 0 || cc < 0 || rr >= G || cc >= G || !valid[i]) continue; s += M[i * K + k]; n++; }
      sm.push(s / n);
    }
    sm.sort((a, b) => b - a); const t = Math.min(T, sm.length);
    let s = 0; for (let j = 0; j < t; j++) s += sm[j]; out[k] = t ? s / t : 0;
  }
  return out;
}
function centered(tokens,mean,centers){
 const t=new Float32Array(tokens.length);
 for(let i=384;i<t.length;i++)t[i]=tokens[i]-mean[i%384];
 return localVote(t,centers);
}
globalThis.Neighborhood=Object.freeze({localVote,centered});
})();
