#!/usr/bin/env python3
"""Make the input lists of run 4 for ../run1/app.cjs: 8 views and one answer per used region of ../walls/regions.jsonl.
  python3 lists4.py <photo folder of ../walls/fetch_walls.py> <out folder>"""
import hashlib, json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'run2')); sys.dont_write_bytecode = True
import lists2 as Q
def main(photos, out):
    os.makedirs(out, exist_ok=True); V = []; A = []; bad = []
    for r in sorted(map(json.loads, open(os.path.join(HERE, '..', 'walls', 'regions.jsonl'), encoding='utf-8')), key=lambda r: r['rid']):
        if not r['use']: continue
        f = os.path.join(photos, r['photo'] + '.jpg')
        if not os.path.exists(f) or hashlib.sha1(open(f, 'rb').read()).hexdigest() != r['sha1']: bad.append(r['photo']); continue
        V += Q.views(r); A.append({'rid': r['rid'], 'file': r['photo'] + '.jpg', 'box': r['box']})
    json.dump(V, open(os.path.join(out, 'views.json'), 'w')); json.dump(A, open(os.path.join(out, 'walls.json'), 'w')); print('regions', len(A), 'views', len(V), 'missing or changed photos', len(bad), bad[:5]); return 1 if bad else 0
if __name__ == '__main__': sys.exit(main(sys.argv[1], sys.argv[2]))
