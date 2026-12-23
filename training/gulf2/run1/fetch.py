#!/usr/bin/env python3
"""Fetch the photos named in regions.jsonl into a folder outside the repository, and check each one's SHA-1.
  python3 fetch.py <photo folder> [other regions.jsonl]
Both sources are public buckets on AWS Open Data. No account or key is needed. A photo that no longer matches is not kept.
YFCC100M:  the object name is the MD5 of the photo address, each byte printed without a leading zero.
Landmarks: one byte range of one tar file, from gldv2_offsets.json."""
import hashlib, json, os, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__))

def get(url, span=None):
    for k in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'Range': f'bytes={span[0]}-{span[1]}'} if span else {}), timeout=40) as r: return r.read()
        except Exception:
            if k == 3: raise
            time.sleep(k + 1)

def main(out, regions=os.path.join(HERE, 'regions.jsonl')):
    assert not os.path.abspath(out).startswith(os.path.abspath(os.path.join(HERE, '../../..')) + os.sep), 'keep the photos outside the repository'
    os.makedirs(out, exist_ok=True); at = json.load(open(os.path.join(HERE, 'gldv2_offsets.json'))); rows = {}
    for l in open(regions, encoding='utf-8'): r = json.loads(l); rows[r['photo']] = r
    def one(r):
        p = os.path.join(out, r['photo'] + '.jpg')
        if os.path.exists(p) and hashlib.sha1(open(p, 'rb').read()).hexdigest() == r['sha1']: return True
        try:
            if r['source'] == 'gldv2': t, o, n = at[r['photo']]; d = get(f'https://s3.amazonaws.com/google-landmark/train/images_{t:03d}.tar', (o, o + n - 1))
            else:
                h = ''.join(f'{b:x}' for b in hashlib.md5(r['url'].encode()).digest()); d = get(f'https://multimedia-commons.s3-us-west-2.amazonaws.com/data/images/{h[:3]}/{h[3:6]}/{h}.jpg')
        except Exception as e: print(r['photo'], e); return False
        if hashlib.sha1(d).hexdigest() != r['sha1']: print(r['photo'], 'has changed'); return False
        open(p, 'wb').write(d); return True
    with ThreadPoolExecutor(24) as pool: ok = list(pool.map(one, rows.values()))
    print(sum(ok), 'of', len(ok), 'photos match their recorded SHA-1'); return 0 if all(ok) else 1

if __name__ == '__main__': sys.exit(main(*sys.argv[1:3]))
