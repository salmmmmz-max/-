'use strict';
// Local quality and diversity selection, by Claude.
(()=>{
function chooseFrames(items, limit = 4) {
  const S = 64, n = Array.isArray(items) ? Math.min(items.length, 15) : 0;
  limit = Math.max(0, Math.min(Math.floor(Number(limit)) || 0, n));
  const cand = [];
  for (let i = 0; i < n; i++) {
    const g = items[i] && items[i].gray;
    if (!g || g.length !== S * S || !Number.isFinite(items[i].t)) continue;
    const h = new Float64Array(1024); let sum = 0;
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      const o = 2 * y * S + 2 * x, v = (g[o] + g[o + 1] + g[o + S] + g[o + S + 1]) / 4;
      h[y * 32 + x] = v; sum += v;
    }
    const mean = sum / 1024; let vr = 0;
    for (let k = 0; k < 1024; k++) vr += (h[k] - mean) ** 2;
    const sd = Math.sqrt(vr / 1024);
    if (mean < 35 || mean > 235 || sd < 8) continue;
    let gsum = 0;
    for (let y = 1; y < 31; y++) for (let x = 1; x < 31; x++) {
      const gx = h[y * 32 + x + 1] - h[y * 32 + x - 1], gy = h[(y + 1) * 32 + x] - h[(y - 1) * 32 + x];
      gsum += gx * gx + gy * gy;
    }
    const f = new Float64Array(64);
    for (let k = 0; k < 1024; k++) f[((k >> 5) >> 2) * 8 + ((k & 31) >> 2)] += h[k];
    let fm = 0; for (let k = 0; k < 64; k++) fm += f[k] / 64;
    let fn = 0; for (let k = 0; k < 64; k++) { f[k] -= fm; fn += f[k] * f[k]; }
    fn = Math.sqrt(fn) || 1; for (let k = 0; k < 64; k++) f[k] /= fn;
    cand.push({ i, sharp: gsum / (900 * (sd * sd + 1)), f });
  }
  cand.sort((a, b) => b.sharp - a.sharp || a.i - b.i);
  const pick = [];
  for (const c of cand) {
    if (pick.length >= limit) break;
    if (pick.every(p => p.f.reduce((s, v, k) => s + v * c.f[k], 0) < 0.9)) pick.push(c);
  }
  return pick.map(p => p.i).sort((a, b) => a - b);
}
globalThis.Frames=Object.freeze({chooseFrames});
})();
