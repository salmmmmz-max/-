'use strict';
// Claude's second-finding rule. Require both a paired classifier and local evidence.
(()=>{
function addSecond(scan, votes, maps) {
  const RISK = ['burn', 'glass', 'spall', 'ceiling'];
  const SURF = ['peel', 'stain', 'mold', 'efflorescence', 'crack'];
  if (!scan || typeof scan.tag !== 'string' || scan.manual || scan.retake || scan.danger
      || ['unsure', 'conflict'].includes(scan.tag)) return scan;
  const fs = Array.isArray(scan.findings) ? scan.findings : [];
  if (fs.length >= 3 || !Array.isArray(votes) || !Array.isArray(maps)) return scan;
  const f01 = v => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1;
  const okBox = b => b && ['x', 'y', 'w', 'h'].every(k => f01(b[k]))
    && b.w > 0 && b.h > 0 && b.x + b.w <= 1 && b.y + b.h <= 1;
  const iou = (a, b) => {
    const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
    const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    if (w <= 0 || h <= 0) return 0;
    const i = w * h; return i / (a.w * a.h + b.w * b.h - i);
  };
  const t = scan.tag;
  const paired = k => (SURF.includes(t) && SURF.includes(k))
    || (k === 'corrosion' && (t === 'spall' || t === 'honeycomb'))
    || (t === 'corrosion' && k === 'honeycomb');
  const taken = new Set([t, scan.caution, ...fs.map(f => f && f.key)]);
  const refs = [...fs.map(f => f && f.box), ...maps.filter(m => m && m.key === t).map(m => m.box)].filter(okBox);
  let best = null;
  for (const v of votes) {
    const k = v && v.key;
    if (typeof k !== 'string' || RISK.includes(k) || taken.has(k) || !paired(k)) continue;
    if (!f01(v.p) || !f01(v.threshold) || v.threshold <= 0 || v.p < v.threshold) continue;
    const m = maps.filter(m => m && m.key === k && okBox(m.box) && Number.isFinite(m.value)
      && Number.isFinite(m.low) && m.low>0 && m.value > m.low).sort((a, b) => b.value - a.value)[0];
    if (!m || refs.some(b => iou(b, m.box) >= 0.9)) continue;
    const s = v.p - v.threshold;
    if (!best || s > best.s) best = { k, box: m.box, s };
  }
  if (!best) return scan;
  return { ...scan, findings: [...fs,
    { key: best.k, box: { ...best.box }, risk: false, status: 'suspected', review: true }] };
}
globalThis.Pairs9=Object.freeze({addSecond});
})();
