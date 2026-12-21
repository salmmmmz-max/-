'use strict';require('../public/frames.js');const {chooseFrames}=Frames;
const frame = (fn, t) => { const g = new Uint8Array(4096);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) g[y * 64 + x] = Math.max(0, Math.min(255, Math.round(fn(x, y))));
  return { t, gray: g }; };
const ok = (name, cond) => { if (!cond) throw new Error('FAIL: ' + name); console.log('OK: ' + name); };
{ const checker = (x, y) => ((x >> 3) + (y >> 3)) % 2 ? 200 : 60;
  const items = [frame(checker, 0), frame(() => 10, 1),
                 frame((x, y) => checker(x, y) * 0.6 + 20, 2), frame((x) => (x >> 4) % 2 ? 190 : 70, 3)];
  ok('مكرر وإضاءة ومعتم', JSON.stringify(chooseFrames(items)) === '[0,3]'); }
{ const bars = x => ((x >> 4) % 2 ? 200 : 60);
  const blur = x => { let s = 0; for (let d = -4; d <= 4; d++) s += bars(Math.max(0, Math.min(63, x + d))); return s / 9; };
  let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
  const items = [frame(x => blur(x) + (rnd() - 0.5) * 40, 0), frame(x => bars(x), 1)];
  ok('الأوضح لا المشوش', JSON.stringify(chooseFrames(items, 1)) === '[1]'); }
