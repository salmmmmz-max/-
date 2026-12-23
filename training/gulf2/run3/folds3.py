#!/usr/bin/env python3
"""Folds of run 3: the groups of ../run2/split.json, joined where photos of different groups show one named site (sites.json).
  python3 folds3.py --check     rebuild the folds of every seed and show that no group and no named site is on two folds (Python standard library only)"""
import collections, json, os, random, sys
HERE = os.path.dirname(os.path.abspath(__file__)); RUN2 = os.path.join(HERE, '..', 'run2'); FOLDS = 5

def join_sites(group, sites):
    """photo -> group, site -> photos. Every photo of one site gets one group. A photo without a group is an error."""
    up = {}
    def top(g):
        while up.get(g, g) != g: g = up[g]
        return g
    for name, photos in sorted(sites.items()):
        missing = [p for p in photos if p not in group]
        if missing or len(photos) < 2: raise ValueError(f'{name}: {missing or "one photo only"}')
        tops = sorted({top(group[p]) for p in photos})
        for t in tops[1:]: up[t] = tops[0]
    return {p: top(g) for p, g in group.items()}
def folds(rids, group, family, seed):
    """The method of ../run2/train2.py: whole groups, largest first, to the fold where their classes are rarest. region -> fold."""
    G = collections.defaultdict(list)
    for r in rids: G[group[r]].append(r)
    names = sorted(G); random.Random(seed).shuffle(names); load = [collections.Counter() for _ in range(FOLDS)]; F = {}
    for g in sorted(names, key=lambda g: -len(G[g])):
        c = collections.Counter(family[r] for r in G[g]); k = min(range(FOLDS), key=lambda k: (sum((load[k][f] + n) * n for f, n in c.items()), sum(load[k].values()))); load[k].update(c); F[g] = k
    return {r: F[group[r]] for r in rids}
def crossing(F, group, sites, photo):
    """Groups and named sites whose regions are on more than one fold."""
    on = collections.defaultdict(set); where = {p: n for n, v in sites.items() for p in v}
    for r, k in F.items():
        on['group ' + group[r]].add(k)
        if photo[r] in where: on['site ' + where[photo[r]]].add(k)
    return sorted(n for n, k in on.items() if len(k) > 1)

def load():
    lock = json.load(open(os.path.join(RUN2, 'split.json'), encoding='utf-8')); rows = {}
    for run in ('run1', 'run2'):
        for l in open(os.path.join(HERE, '..', run, 'regions.jsonl'), encoding='utf-8'): r = json.loads(l); rows[r['rid']] = r
    rids = sorted(r for r, v in lock['regions'].items() if v != 'off'); return rids, {r: rows[r]['photo'] for r in rids}, {r: rows[r]['family'] for r in rids}, {p: g for g, v in lock['groups'].items() for p in v['photos']}, json.load(open(os.path.join(HERE, 'sites.json'), encoding='utf-8'))['sites']
def main():
    rids, photo, family, group, sites = load(); joined = join_sites(group, sites); count = lambda g: len({g[photo[r]] for r in rids}); bad = []
    print('regions', len(rids), 'groups', count(group), 'after the named sites are joined', count(joined), 'named sites', len(sites))
    for seed in json.load(open(os.path.join(HERE, 'plan.json'), encoding='utf-8'))['tuning']['fold_seeds']:
        by = {r: joined[photo[r]] for r in rids}; bad += [f'seed {seed}: {n}' for n in crossing(folds(rids, by, family, seed), by, sites, photo)]
    print('on two folds:', bad or 'none'); return 1 if bad else 0
if __name__ == '__main__': sys.exit(main())
