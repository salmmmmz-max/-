#!/usr/bin/env python3
"""Make the input lists of run 3 for ../run1/app.cjs: 8 views and one answer per region of both sides of ../run2/split.json.
  python3 lists3.py <photo folder> <out folder>"""
import hashlib, json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'run2')); sys.dont_write_bytecode = True
import lists2 as Q
def main(photos, out):
    new, _, old, _ = Q.L.load(); side = json.load(open(os.path.join(Q.L.HERE, 'split.json')))['regions']; os.makedirs(out, exist_ok=True); V = []; A = []; bad = []
    for s in ('train', 'test'):
        for r in sorted(new + old, key=lambda r: r['rid']):
            if side.get(r['rid']) != s: continue
            f = os.path.join(photos, r['photo'] + '.jpg')
            if not os.path.exists(f) or hashlib.sha1(open(f, 'rb').read()).hexdigest() != r['sha1']: bad.append(r['photo']); continue
            V += Q.views(r); A.append({'rid': r['rid'], 'file': r['photo'] + '.jpg', 'box': r['box']})
    json.dump(V, open(os.path.join(out, 'views.json'), 'w')); json.dump(A, open(os.path.join(out, 'train.json'), 'w')); print('regions', len(A), 'views', len(V), 'missing or changed photos', len(bad), bad[:5]); return 1 if bad else 0
if __name__ == '__main__': sys.exit(main(sys.argv[1], sys.argv[2]))
