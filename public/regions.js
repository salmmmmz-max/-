'use strict';
// Claude authored the region selector. Input and output stay on the device.
(()=>{
function propose(tokens, axis) {
  const G = 16, D = 384, N = G * G;
  const FB = () => [{ x: 0.25, y: 0.25, w: 0.5, h: 0.5 }, { x: 0, y: 0, w: 1, h: 1 }];
  if (!tokens || !axis || tokens.length !== (N + 1) * D || axis.length !== D) return FB();
  let an = 0;
  for (let k = 0; k < D; k++) { if (!Number.isFinite(axis[k])) return FB(); an += axis[k] * axis[k]; }
  if (!(an > 1e-12)) return FB();
  an = Math.sqrt(an);
  const s = new Float64Array(N).fill(NaN); // cosine لكل رقعة، CLS مستبعد
  for (let i = 0; i < N; i++) {
    const o = (i + 1) * D; let dot = 0, pn = 0;
    for (let k = 0; k < D; k++) { const v = tokens[o + k]; dot += v * axis[k]; pn += v * v; }
    if (Number.isFinite(dot) && Number.isFinite(pn) && pn > 1e-12) s[i] = dot / (Math.sqrt(pn) * an);
  }
  const ok = Array.from(s).filter(Number.isFinite).sort((a, b) => a - b);
  if (ok.length < N / 4) return FB();
  const q = p => ok[Math.min(ok.length - 1, Math.floor(p * ok.length))];
  const med = q(0.5), hi = q(0.99);
  const m = new Float64Array(N);
  for (let r = 0; r < G; r++) for (let c = 0; c < G; c++) {
    let sum = 0, n = 0;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const rr = r + dr, cc = c + dc;
      if (rr < 0 || cc < 0 || rr >= G || cc >= G) continue;
      const v = s[rr * G + cc];
      if (Number.isFinite(v)) { sum += Math.min(v, hi) - med; n++; }
    }
    m[r * G + c] = n ? sum / n : -Infinity;
  }
  const best = skip => { let b = -1, bv = -Infinity; for (let i = 0; i < N; i++) if (!skip(i) && m[i] > bv) { bv = m[i]; b = i; } return [b, bv]; };
  const mk = (cy, cx, h, w) => {
    h = Math.max(1, Math.min(G, h)); w = Math.max(1, Math.min(G, w));
    const y = Math.max(0, Math.min(G - h, Math.floor(cy - h / 2 + 0.5)));
    const x = Math.max(0, Math.min(G - w, Math.floor(cx - w / 2 + 0.5)));
    return { x: x / G, y: y / G, w: w / G, h: h / G };
  };
  const [p, pv] = best(() => false);
  if (p < 0 || !(pv > 0)) return [mk(8, 8, 8, 8), mk(8, 8, 16, 16)];
  const pr = Math.floor(p / G), pc = p % G;
  let r0 = pr, r1 = pr, c0 = pc, c1 = pc;
  for (let r = Math.max(0, pr - 3); r <= Math.min(G - 1, pr + 3); r++)
    for (let c = Math.max(0, pc - 3); c <= Math.min(G - 1, pc + 3); c++)
      if (m[r * G + c] >= 0.5 * pv) { r0 = Math.min(r0, r); r1 = Math.max(r1, r); c0 = Math.min(c0, c); c1 = Math.max(c1, c); }
  const h1 = Math.min(8, Math.max(3, r1 - r0 + 3)), w1 = Math.min(8, Math.max(3, c1 - c0 + 3));
  const cy1 = (r0 + r1 + 1) / 2, cx1 = (c0 + c1 + 1) / 2;
  const A = mk(cy1, cx1, h1, w1);
  const inA = i => { const r = Math.floor(i / G), c = i % G;
    return r >= A.y * G - 1 && r < (A.y + A.h) * G + 1 && c >= A.x * G - 1 && c < (A.x + A.w) * G + 1; };
  const [q2, qv] = best(inA);
  const B = (q2 >= 0 && qv > 0.25 * pv)
    ? mk(Math.floor(q2 / G) + 0.5, (q2 % G) + 0.5, Math.min(12, Math.max(6, 2 * h1)), Math.min(12, Math.max(6, 2 * w1)))
    : mk(cy1, cx1, Math.min(G, 2 * h1 + 2), Math.min(G, 2 * w1 + 2));
  return [A, B];
}
globalThis.Regions=Object.freeze({propose});
})();
