#!/usr/bin/env python3
"""Make the input lists of run 4 for ../run1/app.cjs: 8 views and one answer per used region of ../walls/regions.jsonl.
  python3 lists4.py <photo folder of ../walls/fetch_walls.py> <out folder>"""
import hashlib, json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'run2')); sys.dont_write_bytecode = True
import lists2 as Q
NUMBERS = 2048
def complete(views, answers, regions, numbers):
    """One answer and the 8 expected views for every used region, and 2,048 numbers for every view. Anything else is an error, before a list is changed or a file is written."""
    want = {v['key']: v for r in regions.values() for v in Q.views(r)}; rids = [a['rid'] for a in answers]; keys = [v['key'] for v in views]; twice = lambda l: sorted({x for x in l if l.count(x) > 1})[:5] if len(set(l)) != len(l) else []
    for name, wrong in (('regions with more than one answer', twice(rids)), ('regions without an answer, or answers without a region', sorted(set(rids) ^ set(regions))[:5]), ('views that are there twice', twice(keys)),
                        ('views that are missing or unknown', sorted(set(keys) ^ set(want))[:5]), ('views that differ from this script', [v['key'] for v in views if v != want.get(v['key'])][:5])):
        if wrong: raise ValueError(f'{name}: {wrong}')
    if numbers != len(views) * NUMBERS: raise ValueError(f'{numbers} numbers for {len(views)} views')
def main(photos, out):
    os.makedirs(out, exist_ok=True); V = []; A = []; bad = []
    for r in sorted(map(json.loads, open(os.path.join(HERE, '..', 'walls', 'regions.jsonl'), encoding='utf-8')), key=lambda r: r['rid']):
        if not r['use']: continue
        f = os.path.join(photos, r['photo'] + '.jpg')
        if not os.path.exists(f) or hashlib.sha1(open(f, 'rb').read()).hexdigest() != r['sha1']: bad.append(r['photo']); continue
        V += Q.views(r); A.append({'rid': r['rid'], 'file': r['photo'] + '.jpg', 'box': r['box']})
    json.dump(V, open(os.path.join(out, 'views.json'), 'w')); json.dump(A, open(os.path.join(out, 'walls.json'), 'w')); print('regions', len(A), 'views', len(V), 'missing or changed photos', len(bad), bad[:5]); return 1 if bad else 0
if __name__ == '__main__': sys.exit(main(sys.argv[1], sys.argv[2]))
