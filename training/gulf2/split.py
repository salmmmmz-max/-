"""Freeze the split. Whole villages go to one side, so a building, a photographer's series and every crop stay together.
Uses labels and places only. No model output exists when this runs."""
import json, random, hashlib, sys, collections, datetime
from labels import SECOND, IMPACT, VILLAGE
D = sys.argv[1]
rows = [json.loads(l) for l in open(D + '/commons.jsonl')]
regs = []
for r in rows:
    assert r['licence_ok']
    for i, g in enumerate(r['regions']):
        k = f"{r['id']}.{i}"; lab = SECOND.get(k, g['label'])
        if lab == 'unsure' or k in IMPACT: continue
        regs.append(dict(key=k, label=lab, country=r['country'], village=VILLAGE.get(r['id'], r['village_id']), site=r['site_id'], box=g['box']))
V = sorted({g['village'] for g in regs})
L = ['peel', 'crack', 'damp', 'spall', 'sound']
def count(vs): return collections.Counter(g['label'] for g in regs if g['village'] in vs)
def cc(vs): return collections.Counter((g['country'], g['label']) for g in regs if g['village'] in vs)
T = count(V); TC = cc(V)
best = None
for seed in range(20000):
    rnd = random.Random(seed); s = {v for v in V if rnd.random() < .5}
    a = count(s); c = cc(s)
    if any(not a[l] or a[l] == T[l] for l in L): continue
    cost = sum(abs(a[l] - .5 * T[l]) / T[l] for l in L) * 3 + sum(abs(c[k] - .5 * TC[k]) for k in TC) / len(TC)
    if best is None or cost < best[0]: best = (cost, seed, s)
_, seed, test = best
for g in regs: g['split'] = 'test' if g['village'] in test else 'train'
sha = {r['id']: hashlib.sha256(open(f"{D}/{r['file']}", 'rb').read()).hexdigest() for r in rows}
out = dict(frozen_utc=datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'), seed=seed, unit='village',
           test_villages=sorted(test), train_villages=sorted(set(V) - test),
           regions=regs, image_sha256=sha)
json.dump(out, open('split.json', 'w'), indent=1, ensure_ascii=False)
for s in ('train', 'test'):
    print(s, collections.Counter(g['label'] for g in regs if g['split'] == s), 'villages', len({g['village'] for g in regs if g['split'] == s}))
    print('  ', dict(collections.Counter((g['country'], g['label']) for g in regs if g['split'] == s)))
