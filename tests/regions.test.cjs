'use strict';
require('../public/regions.js');const {propose}=Regions;
const T_G = 16, T_D = 384;
function make(fn) {
  const t = new Float32Array((T_G * T_G + 1) * T_D);
  for (let k = 0; k < T_D; k++) t[k] = NaN;
  for (let r = 0; r < T_G; r++) for (let c = 0; c < T_G; c++) {
    const [a, b] = fn(r, c), o = (r * T_G + c + 1) * T_D; t[o] = a; t[o + 1] = b;
  }
  return t;
}
const axis = new Float32Array(T_D); axis[0] = 1;
const inBounds = R => R.length === 2 && R.every(b => b.x >= 0 && b.y >= 0 && b.w > 0 && b.h > 0 && b.x + b.w <= 1 && b.y + b.h <= 1);
const covers = (b, r0, r1, c0, c1) => b.y <= r0 / 16 && b.y + b.h >= (r1 + 1) / 16 && b.x <= c0 / 16 && b.x + b.w >= (c1 + 1) / 16;
const check = (name, cond) => { if (!cond) throw new Error('FAIL: ' + name); console.log('OK: ' + name); };
{ const R = propose(make((r, c) =>
    (r === 3 || r === 4) && (c === 10 || c === 11) ? [0.8, 0.6] : (r === 12 && c === 2 ? [1, 0] : [0, 1])), axis);
  check('تجمع لا شاذ', inBounds(R) && covers(R[0], 3, 4, 10, 11) && R[0].x > 2 / 16
    && R[1].w * R[1].h > R[0].w * R[0].h); }
{ const R = propose(make((r, c) => (r < 2 && c < 2) ? [0.8, 0.6] : [0, 1]), axis);
  check('الحافة', inBounds(R) && R[0].x === 0 && R[0].y === 0 && covers(R[0], 0, 1, 0, 1)); }
{ const fb = JSON.stringify(propose(new Float32Array(10), axis));
  check('مدخلات تالفة', JSON.parse(fb).length === 2
    && fb === JSON.stringify(propose(make(() => [NaN, NaN]), axis))
    && fb === JSON.stringify(propose(make(() => [0, 1]), new Float32Array(T_D)))); }
