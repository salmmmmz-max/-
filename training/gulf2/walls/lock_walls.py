#!/usr/bin/env python3
"""Lock the Gulf walls test before any model answers it. It reads labels, observers and places only.

  python3 lock_walls.py            write split.json (refuses to overwrite a locked one)
  python3 lock_walls.py --check    rebuild it in memory and compare with the locked file

Every used region is test. Nothing here was ever trained on. One group = one iNaturalist observer, all places together: the strict count.
The fingerprints of the three weight files are part of the lock, so no candidate can be made after it."""
import collections, datetime, hashlib, json, os, sys
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'run2'))
import lock2 as L2
RULE = json.load(open(os.path.join(HERE, 'rule.json'), encoding='utf-8')); sha, digest = L2.sha, L2.digest

def load(): return [json.loads(l) for l in open(os.path.join(HERE, 'regions.jsonl'), encoding='utf-8')]
def body_of(rows):
    use = [r for r in rows if r['use']]; new, _, old, _ = L2.load(); name = lambda s: s.strip().lower()
    known, people = {r['photo'] for r in new + old}, {name(r['author']) for r in new + old}
    bad = [r['rid'] for r in use if r['photo'] in known or name(r['author']) in people]; assert not bad, ('also in run 1 or run 2', bad[:5])
    assert len({r['rid'] for r in rows}) == len(rows) and len({r['photo'] for r in use}) == len(use), 'one region per photo'
    assert all(r['country'] in L2.LANDS[:-1] and r['border_km'] > (r['accuracy_m'] or RULE['place']['no_accuracy_given_km'] * 1000) / 1000 for r in use), 'a country that the coordinates do not prove'
    G = collections.defaultdict(list)
    for r in use: G[r['author_key']].append(r['photo'])
    return {'version': 'gulf2-walls', 'unit': 'observer', 'groups': {g: {'sides': ['test'], 'photos': sorted(p)} for g, p in sorted(G.items())}, 'regions': {r['rid']: 'test' for r in sorted(use, key=lambda r: r['rid'])},
            'weights': RULE['weights'], 'files': {f: sha(os.path.join(HERE, f)) for f in ('regions.jsonl', 'rule.json')}}
def table(rows, body):
    R = {r['rid']: r for r in rows}; C = collections.defaultdict(lambda: [0, set()])
    for i in body['regions']:
        for c in (R[i]['country'], 'Gulf together'): C[c, R[i]['family']][0] += 1; C[c, R[i]['family']][1].add(R[i]['author_key'])
    return {c: {f: [C[c, f][0], len(C[c, f][1])] for f in L2.S1.SURFACE + L2.S1.GUARD if (c, f) in C} for c in L2.LANDS[:-1] + ['Gulf together']}

if __name__ == '__main__':
    path = os.path.join(HERE, 'split.json'); rows = load(); body = body_of(rows); h = digest(body)
    if '--check' in sys.argv:
        lock = json.load(open(path)); same = {k: lock[k] for k in body} == body and lock['sha256'] == h; print('split.json', 'matches' if same else 'DIFFERS', h); sys.exit(0 if same else 1)
    if os.path.exists(path): sys.exit('split.json is locked')
    out = {'locked_utc': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'), 'sha256': h, 'counts_regions_groups': table(rows, body), **body}
    json.dump(out, open(path, 'w'), indent=1, ensure_ascii=False); print(h)
    for c, v in out['counts_regions_groups'].items(): print(c, ' '.join(f'{f} {a}/{b}' for f, (a, b) in v.items()))
