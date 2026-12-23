#!/usr/bin/env python3
"""Download the photos of regions.jsonl from the iNaturalist open data bucket and write the input list of ../run1/app.cjs.
  python3 fetch_walls.py <photo folder> <list.json>
A photo that changed since the lock (SHA-1) or cannot be read stops the script. The photos stay outside this repository."""
import hashlib, json, os, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__))
def main(photos, out):
    os.makedirs(photos, exist_ok=True); side = json.load(open(os.path.join(HERE, 'split.json')))['regions']; rows = [r for r in map(json.loads, open(os.path.join(HERE, 'regions.jsonl'), encoding='utf-8')) if r['rid'] in side]
    def one(r):
        f = os.path.join(photos, r['photo'] + '.jpg')
        try:
            if not os.path.exists(f): open(f, 'wb').write(urllib.request.urlopen(r['url'], timeout=60).read())
            return hashlib.sha1(open(f, 'rb').read()).hexdigest() == r['sha1']
        except OSError: return False
    with ThreadPoolExecutor(16) as p: ok = list(p.map(one, rows))
    bad = [r['photo'] for r, k in zip(rows, ok) if not k]; json.dump([{'rid': r['rid'], 'file': r['photo'] + '.jpg', 'box': r['box']} for r in sorted(rows, key=lambda r: r['rid'])], open(out, 'w')); print(len(rows), 'photos', len(bad), 'missing or changed', bad[:5]); return 1 if bad else 0
if __name__ == '__main__': sys.exit(main(sys.argv[1], sys.argv[2]))
