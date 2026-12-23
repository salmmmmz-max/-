#!/usr/bin/env python3
"""Lock the train/test split of run 1. It reads labels, authors and places only. It never sees a model answer.

  python3 split.py            write split.json (refuses to overwrite a locked one)
  python3 split.py --check    rebuild it in memory and compare with the locked file

One group = every photo joined by the same author, the same place, a near-duplicate or the same scene (joins.json).
A group is never divided. Sides are balanced by label counts with a fixed seed."""
import collections, datetime, hashlib, json, os, random, sys
HERE = os.path.dirname(os.path.abspath(__file__)); SEED = 20261223
SURFACE = ['peel', 'crack', 'damp', 'spall', 'sound']                       # trained
GUARD = ['corrosion', 'asphalt', 'brokenTile', 'burn', 'ceiling', 'glass', 'pond']   # must not get worse
# share of each stratum that goes to the test
SHARE = {'peel': .42, 'crack': .45, 'damp': .48, 'spall': .60, 'sound': .42, 'gulf': .50, 'guard': .50}
# Sides fixed by a reason written before any run.
FIXED = {'Origins of Doha Project': ('test', 'the only Qatar site with several kinds of defect'),
         'Diego Delso': ('test', 'Souq Waqif is on the test side of the first split'),
         'NAVEEN SHARAF A': ('test', 'Sharjah heritage area is on the test side of the first split'),
         'Nouf Kinani': ('train', 'Old Jeddah is on the train side of the first split'),
         'Bjoertvedt': ('train', 'Al Fahidi is on the train side of the first split'),
         'Steven Byles': ('train', 'Al Zubarah Fort is on the train side of the first split'),
         'Bob McCaffrey': ('train', 'Al Hamra, next to Al Jazirah Al Hamra, which is on the train side of the first split'),
         'Snap®': ('test', 'the coordinates are on Failaka Island, on the test side of the first split'),
         'isapisa': ('test', 'the Museum of Islamic Art area is on the test side of the first split'),
         'Francisco Anzola': ('test', 'this author is on the test side of the first split'),
         'Ashashyou': ('train', 'this author is on the train side of the first split'),
         'Ahmed Rabea': ('train', 'this author is on the train side of the first split'),
         'Okhtyartist': ('train', 'this author is on the train side of the first split')}

def load():
    rows = [json.loads(l) for l in open(os.path.join(HERE, 'regions.jsonl'), encoding='utf-8')]
    return rows, json.load(open(os.path.join(HERE, 'joins.json')))

def groups(rows, joins):
    up = {}
    def find(x):
        up.setdefault(x, x)
        while up[x] != x: up[x] = up[up[x]]; x = up[x]
        return x
    def join(a, b): up[find(a)] = find(b)
    for r in rows: join('p:' + r['photo'], 'a:' + r['author_key'])
    known = {r['photo'] for r in rows}
    for a, b, _ in joins:
        if a in known and b in known: join('p:' + a, 'p:' + b)
    G = collections.defaultdict(list)
    for r in rows: G[find('p:' + r['photo'])].append(r)
    out = {}
    for members in G.values(): out[min(m['photo'] for m in members)] = members
    return out

def stratum(r):
    if r['family'] in GUARD: return 'guard', r['family']
    if r['country']: return 'gulf', r['family'] + '|' + r['country']
    return r['family'], r['family']

def build():
    rows, joins = load(); G = groups(rows, joins); used = {g: [r for r in m if r['use']] for g, m in G.items()}
    used = {g: m for g, m in used.items() if m}; side = {}; why = {}
    for g, m in sorted(used.items()):
        for r in G[g]:
            for name, (s, reason) in FIXED.items():
                if r['author'].startswith(name):
                    assert side.get(g, s) == s, ('two fixed sides', g); side[g] = s; why[g] = reason
        # Surface photos found by a model search are easier for that model, so they may only train.
        if any(r['found'] == 'clip' and r['family'] in SURFACE for r in m):
            assert side.get(g, 'train') == 'train', g; side[g] = 'train'; why.setdefault(g, 'found by a CLIP text search')
    free = sorted(g for g in used if g not in side); rng = random.Random(SEED); rng.shuffle(free)
    N = collections.Counter(); K = collections.Counter(); share = {}
    for m in used.values():
        for r in m:
            a, s = stratum(r); N[s] += 1; share[s] = SHARE[a]
        for s in {stratum(r)[1] for r in m}: K[s] += 1
    T = collections.Counter(); TK = collections.Counter()
    def add(g, k):
        for r in used[g]: T[stratum(r)[1]] += k
        for s in {stratum(r)[1] for r in used[g]}: TK[s] += k
    def cost(): return sum((T[s] - share[s] * N[s]) ** 2 / N[s] + (TK[s] - share[s] * K[s]) ** 2 / K[s] for s in N)
    for g, s in side.items():
        if s == 'test': add(g, 1)
    for g in free:
        side[g] = 'test' if rng.random() < .47 else 'train'
        if side[g] == 'test': add(g, 1)
    now = cost()
    for _ in range(30):
        moved = False
        for g in free:
            k = 1 if side[g] == 'train' else -1; add(g, k); c = cost()
            if c < now - 1e-9: now = c; side[g] = 'test' if k > 0 else 'train'; moved = True
            else: add(g, -k)
        if not moved: break
    regions = {}
    for g, m in used.items():
        for r in m: regions[r['rid']] = side[g]
    body = {'version': 'gulf2-run1', 'seed': SEED, 'unit': 'author + place + near-duplicate group', 'share_to_test': SHARE,
            'groups': {g: {'side': side[g], 'photos': sorted({r['photo'] for r in used[g]}), **({'fixed': why[g]} if g in why else {})} for g in sorted(used)},
            'regions': dict(sorted(regions.items()))}
    return rows, body

def digest(body): return hashlib.sha256(json.dumps(body, sort_keys=True, ensure_ascii=False, separators=(',', ':')).encode()).hexdigest()

def table(rows, body):
    R = {r['rid']: r for r in rows}; g_of = {p: g for g, v in body['groups'].items() for p in v['photos']}; C = collections.defaultdict(lambda: [0, set()])
    for rid, s in body['regions'].items():
        r = R[rid]; k = (s, r['country'] or 'world', r['family']); C[k][0] += 1; C[k][1].add(g_of[r['photo']])
    return {s: {c: {f: [C[s, c, f][0], len(C[s, c, f][1])] for f in SURFACE + GUARD if (s, c, f) in C} for c in ['Qatar', 'Kuwait', 'Bahrain', 'United Arab Emirates', 'Oman', 'Saudi Arabia', 'world'] if any(k[:2] == (s, c) for k in C)} for s in ('train', 'test')}

if __name__ == '__main__':
    path = os.path.join(HERE, 'split.json'); rows, body = build(); h = digest(body)
    if '--check' in sys.argv:
        old = json.load(open(path)); same = {k: old[k] for k in body} == body and old['sha256'] == h
        print('split.json', 'matches' if same else 'DIFFERS', h); sys.exit(0 if same else 1)
    if os.path.exists(path): sys.exit('split.json is locked')
    out = {'locked_utc': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'), 'sha256': h, 'counts_regions_groups': table(rows, body), **body}
    json.dump(out, open(path, 'w'), indent=1, ensure_ascii=False); print(h)
    for s, t in out['counts_regions_groups'].items():
        for c, v in t.items(): print(s, c, ' '.join(f'{f} {a}/{b}' for f, (a, b) in v.items()))
