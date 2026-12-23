#!/usr/bin/env python3
"""Make the input lists of run 2 for ../run1/app.cjs from the locked split.
  python3 lists2.py <photo folder> <out folder>
Photos are looked up as <photo folder>/<photo id>.jpg and must have the recorded SHA-1. The 8 views per train region follow run 1, with the same random seed."""
import hashlib, json, os, random, sys
sys.dont_write_bytecode = True
import lock2 as L
VIEWS = 8

def views(r):
    rng = random.Random('run1:' + r['rid']); x, y, w, h = r['box']; out = []
    for k in range(VIEWS):
        v = {'key': f"{r['rid']}#{k}", 'file': r['photo'] + '.jpg', 'box': r['box']}
        if k:
            s, t = rng.uniform(.72, 1), rng.uniform(.72, 1); v['box'] = [round(x + rng.random() * w * (1 - s), 5), round(y + rng.random() * h * (1 - t), 5), round(w * s, 5), round(h * t, 5)]
            v['flip'] = rng.random() < .5; v['gain'] = round(rng.uniform(.8, 1.2), 3); v['contrast'] = round(rng.uniform(.85, 1.15), 3)
        out.append(v)
    return out

def main(photos, out):
    new, _, old, _ = L.load(); side = json.load(open(os.path.join(L.HERE, 'split.json')))['regions']; os.makedirs(out, exist_ok=True); bad = []; lists = {'train': [], 'test': []}; V = []
    for r in sorted(new + old, key=lambda r: r['rid']):
        s = side.get(r['rid'])
        if s not in lists: continue
        f = os.path.join(photos, r['photo'] + '.jpg')
        if not os.path.exists(f) or hashlib.sha1(open(f, 'rb').read()).hexdigest() != r['sha1']: bad.append(r['photo']); continue
        lists[s].append({'rid': r['rid'], 'file': r['photo'] + '.jpg', 'box': r['box']})
        if s == 'train': V += views(r)
    json.dump(V, open(os.path.join(out, 'views.json'), 'w'))
    for s, l in lists.items(): json.dump(l, open(os.path.join(out, s + '.json'), 'w'))
    print('train regions', len(lists['train']), 'views', len(V), 'test regions', len(lists['test']), 'missing or changed photos', len(bad), bad[:5]); return 1 if bad else 0

if __name__ == '__main__': sys.exit(main(sys.argv[1], sys.argv[2]))
