#!/usr/bin/env python3
"""Tables of run 4 from cv.json: the same training with and without the Gulf walls (Python standard library only).
  python3 report4.py            writes RESULT.md and prints it
  python3 report4.py --check    RESULT.md still matches the stored answers"""
import collections, json, os, random, sys
HERE = os.path.dirname(os.path.abspath(__file__)); GULF = os.path.dirname(HERE); sys.path.insert(0, os.path.join(GULF, 'run1')); sys.dont_write_bytecode = True
import report as R
ORDER = ['peel', 'crack', 'damp', 'spall', 'sound', 'corrosion', 'asphalt', 'brokenTile', 'burn', 'ceiling', 'glass', 'pond']
def rows_of(path): return {r['rid']: r for r in map(json.loads, open(os.path.join(GULF, path), encoding='utf-8'))}
def interval(diff, group, draws=2000):
    """95 percent interval of a sum of differences when whole groups are drawn again with replacement."""
    G = collections.defaultdict(float)
    for d, g in zip(diff, group): G[g] += d
    v = [G[g] for g in sorted(G)]; rng = random.Random(4); s = sorted(sum(rng.choice(v) for _ in v) for _ in range(draws)); return s[int(.025 * draws)], s[int(.975 * draws)]
def build():
    C, reach = (json.load(open(os.path.join(HERE, f))) for f in ('cv.json', 'reach.json')); walls = {k: v for k, v in rows_of('walls/regions.jsonl').items() if v['use']}; rows = {**rows_of('run1/regions.jsonl'), **rows_of('run2/regions.jsonl'), **walls}; n = len(C['fold_seeds']); out = {}
    assert len(C['rid']) == len(set(C['rid'])) == len(C['groups']) == len(C['shipped']) == len(reach) and set(C['rid']) == set(reach) and all(len(a) == len(C['rid']) for arm in ('without', 'with') for a in C[arm])
    for part, inside in (('walls', lambda r: r in walls), ('other', lambda r: r not in walls)):
        for f in ORDER:
            at = [i for i, r in enumerate(C['rid']) if inside(r) and rows[r]['family'] == f]
            if not at: continue
            ok = lambda tags: [R.right(f, tags[i]) for i in at]; runs = {arm: [ok(t) for t in C[arm]] for arm in ('without', 'with')}; diff = [sum(runs['with'][k][j] - runs['without'][k][j] for k in range(n)) / n for j in range(len(at))]
            out[part, f] = {'regions': len(at), 'groups': len({C['groups'][i] for i in at}), 'shipped': sum(ok(C['shipped'])), 'reachable': sum(any(R.right(f, t) for t in reach[C['rid'][i]]) for i in at), **{arm: [sum(v) for v in runs[arm]] for arm in runs}, 'difference': sum(diff), 'interval': interval(diff, [C['groups'][i] for i in at])}
        at = [i for i, r in enumerate(C['rid']) if inside(r)]; bad = lambda tags: sum(R.wrong(rows[C['rid'][i]]['family'], tags[i]) for i in at); out[part, 'wrong names'] = {'regions': len(at), 'groups': len({C['groups'][i] for i in at}), 'shipped': bad(C['shipped']), 'reachable': sum(all(R.wrong(rows[C['rid'][i]]['family'], t) for t in reach[C['rid'][i]]) for i in at), **{arm: [bad(t) for t in C[arm]] for arm in ('without', 'with')}}
    return out
def page(D):
    o = ['# Run 4: does training on Gulf walls help on other Gulf walls?\n', 'Out-of-fold answers of the whole app chain, 5 fold seeds, one fixed setting. Every region is answered by a head that never saw its group. This compares two ways to train. It is not a test of a candidate.', 'Right names, strict. On a sound region right means no defect name. The interval draws whole groups again, 2,000 times.', 'Reachable (reach.py): the regions where some answer of the head makes the whole app right. In the others the rest of the app has already decided, and no training of this head can change it. For wrong names it is the number that no head can avoid. Added after the first run. It decides nothing.\n']; m = lambda v: f'{sum(v) / len(v):.1f}'
    for part, title in (('walls', 'The 160 Gulf walls'), ('other', 'The 1,066 regions of runs 1 to 3')):
        o += [f'## {title}\n', '| | regions / groups | shipped | trained without walls, mean (5 seeds) | trained with walls, mean (5 seeds) | with minus without (95 % interval) | reachable |', '| --- | --- | --- | --- | --- | --- | --- |']
        for (p, f), v in D.items():
            if p == part: o.append(f"| {f} | {v['regions']} / {v['groups']} | {v['shipped']} | {m(v['without'])} ({', '.join(map(str, v['without']))}) | {m(v['with'])} ({', '.join(map(str, v['with']))}) | " + (f"{v['difference']:+.1f} ({v['interval'][0]:+.1f} to {v['interval'][1]:+.1f})" if 'difference' in v else 'lower is better') + f" | {v['reachable']} |")
        o.append('')
    return '\n'.join(o)
def main(a):
    m = page(build()); p = os.path.join(HERE, 'RESULT.md')
    if '--check' in a: same = open(p, encoding='utf-8').read() == m; print('RESULT.md', 'matches' if same else 'DIFFERS from', 'the stored answers'); return 0 if same else 1
    open(p, 'w', encoding='utf-8').write(m); print(m); return 0
if __name__ == '__main__': sys.exit(main(sys.argv[1:]))
