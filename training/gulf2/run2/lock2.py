#!/usr/bin/env python3
"""Lock run 2 before its training. It reads labels, authors and places only. It never sees a model answer.

  python3 lock2.py            write split.json (refuses to overwrite a locked one)
  python3 lock2.py --check    rebuild it in memory and compare with the locked file

One group = every photo of run 1 and run 2 joined by the same author (key or name), the same place, a near-duplicate or the same scene
(../run1/joins.json and joins.json). A group is never divided between training and test.

  train  the regions that run 1 used, both sides (its test is spent), and every new region that shares a group with one of them
  off    the run 1 regions of KEPT_OFF: their authors or places are in the test of the first set, which nobody has read yet. Not used in run 2
  test   every other new region, new photos of the KEPT_OFF authors included, because nothing of theirs is trained on"""
import collections, datetime, hashlib, json, os, sys
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__)); RUN1 = os.path.join(HERE, '..', 'run1'); sys.path.insert(0, RUN1)
import split as S1
KEPT_OFF = ('Origins of Doha Project', 'Diego Delso', 'NAVEEN SHARAF A', 'Snap®', 'isapisa', 'Francisco Anzola')
LANDS = ['Qatar', 'Kuwait', 'Bahrain', 'United Arab Emirates', 'Oman', 'Saudi Arabia', 'world']

def load():
    new = [json.loads(l) for l in open(os.path.join(HERE, 'regions.jsonl'), encoding='utf-8')]; joins = json.load(open(os.path.join(HERE, 'joins.json')))
    old, joins1 = S1.load(); lock1 = json.load(open(os.path.join(RUN1, 'split.json')))
    return new, joins, [r for r in old if r['rid'] in lock1['regions']], joins1

def groups(rows, joins):
    up = {}
    def find(x):
        up.setdefault(x, x)
        while up[x] != x: up[x] = up[up[x]]; x = up[x]
        return x
    known = {r['photo'] for r in rows}; pairs = [(f"p:{r['photo']}", k) for r in rows for k in (f"a:{r['author_key']}", f"n:{r['author'].strip().lower()}")] + [(f'p:{a}', f'p:{b}') for a, b, _ in joins if a in known and b in known]
    for a, b in pairs: up[find(a)] = find(b)
    G = collections.defaultdict(list)
    for r in rows: G[find('p:' + r['photo'])].append(r)
    return {min(r['photo'] for r in m): m for m in G.values()}

def build():
    new, joins, old, joins1 = load(); first = {r['rid'] for r in old}; use = [r for r in new if r['use']]; assert not first & {r['rid'] for r in new}
    G = groups(old + use, joins1 + joins); body = {'version': 'gulf2-run2', 'unit': 'author + place + near-duplicate group over both runs', 'groups': {}, 'regions': {}}
    before = groups(old, joins1); off = {r['rid'] for m in before.values() if any(r['author'].startswith(KEPT_OFF) for r in m) for r in m}
    for g, m in sorted(G.items()):
        trained = any(r['rid'] in first and r['rid'] not in off for r in m); held = any(r['rid'] in off for r in m); side = {}
        for r in m: side[r['rid']] = 'off' if r['rid'] in off or (trained and held and r['rid'] not in first) else 'train' if trained else 'test'
        body['groups'][g] = {'sides': sorted(set(side.values())), 'photos': sorted({r['photo'] for r in m})}; body['regions'].update(side)
    body['regions'] = dict(sorted(body['regions'].items())); return new, old, body

def digest(body): return hashlib.sha256(json.dumps(body, sort_keys=True, ensure_ascii=False, separators=(',', ':')).encode()).hexdigest()
def sha(p): return hashlib.sha256(open(p, 'rb').read()).hexdigest()
def files(): return {'run1/regions.jsonl': sha(os.path.join(RUN1, 'regions.jsonl')), 'run1/joins.json': sha(os.path.join(RUN1, 'joins.json')), **{'run2/' + f: sha(os.path.join(HERE, f)) for f in ('regions.jsonl', 'joins.json', 'rule.json')}}

def table(rows, body):
    R = {r['rid']: r for r in rows}; g_of = {p: g for g, v in body['groups'].items() for p in v['photos']}; C = collections.defaultdict(lambda: [0, set()])
    for rid, s in body['regions'].items():
        r = R[rid]
        for c in (r['country'] or 'world', *(['Gulf together'] if r['country'] else []), 'all'): k = (s, c, r['family']); C[k][0] += 1; C[k][1].add(g_of[r['photo']])
    return {s: {c: {f: [C[s, c, f][0], len(C[s, c, f][1])] for f in S1.SURFACE + S1.GUARD if (s, c, f) in C} for c in LANDS[:-1] + ['Gulf together', 'world', 'all'] if any(k[:2] == (s, c) for k in C)} for s in ('train', 'test', 'off')}

if __name__ == '__main__':
    path = os.path.join(HERE, 'split.json'); new, old, body = build(); body['files'] = files(); h = digest(body)
    if '--check' in sys.argv:
        lock = json.load(open(path)); same = {k: lock[k] for k in body} == body and lock['sha256'] == h; print('split.json', 'matches' if same else 'DIFFERS', h); sys.exit(0 if same else 1)
    if os.path.exists(path): sys.exit('split.json is locked')
    out = {'locked_utc': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'), 'sha256': h, 'counts_regions_groups': table(new + old, body), **body}
    json.dump(out, open(path, 'w'), indent=1, ensure_ascii=False); print(h)
    for s, t in out['counts_regions_groups'].items():
        for c, v in t.items(): print(s, c, ' '.join(f'{f} {a}/{b}' for f, (a, b) in v.items()))
