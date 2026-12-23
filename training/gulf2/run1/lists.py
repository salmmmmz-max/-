#!/usr/bin/env python3
"""Make the input lists for app.cjs from regions.jsonl and the locked split.
  python3 lists.py <photo folder> <out folder>
Photos are looked up as <photo folder>/<photo id>.jpg and must have the recorded SHA-1.
Training views: the marked region itself and 7 crops that keep 72 to 100 % of it, with mirror and light changes, so the sign stays in view."""
import hashlib, json, os, random, sys
HERE = os.path.dirname(os.path.abspath(__file__)); VIEWS = 8

def main(photos, out):
    rows = [json.loads(l) for l in open(os.path.join(HERE, 'regions.jsonl'), encoding='utf-8')]
    side = json.load(open(os.path.join(HERE, 'split.json')))['regions']; os.makedirs(out, exist_ok=True); bad = []
    views, lists = [], {'train': [], 'test': []}
    for r in sorted((r for r in rows if r['rid'] in side), key=lambda r: r['rid']):
        f = os.path.join(photos, r['photo'] + '.jpg')
        if not os.path.exists(f) or hashlib.sha1(open(f, 'rb').read()).hexdigest() != r['sha1']: bad.append(r['photo']); continue
        lists[side[r['rid']]].append({'rid': r['rid'], 'file': r['photo'] + '.jpg', 'box': r['box']})
        if side[r['rid']] != 'train': continue
        rng = random.Random('run1:' + r['rid']); x, y, w, h = r['box']
        for k in range(VIEWS):
            v = {'key': f"{r['rid']}#{k}", 'file': r['photo'] + '.jpg', 'box': r['box']}
            if k:
                s, t = rng.uniform(.72, 1), rng.uniform(.72, 1)
                v['box'] = [round(x + rng.random() * w * (1 - s), 5), round(y + rng.random() * h * (1 - t), 5), round(w * s, 5), round(h * t, 5)]
                v['flip'] = rng.random() < .5; v['gain'] = round(rng.uniform(.8, 1.2), 3); v['contrast'] = round(rng.uniform(.85, 1.15), 3)
            views.append(v)
    json.dump(views, open(os.path.join(out, 'views.json'), 'w'))
    for s, l in lists.items(): json.dump(l, open(os.path.join(out, s + '.json'), 'w'))
    print('train regions', len(lists['train']), 'views', len(views), 'test regions', len(lists['test']), 'missing or changed photos', len(bad), bad[:5])
    return 1 if bad else 0

if __name__ == '__main__': sys.exit(main(sys.argv[1], sys.argv[2]))
