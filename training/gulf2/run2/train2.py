#!/usr/bin/env python3
"""Run 2: retrain seven rows of the whole-image head (field10.json, D10) on frozen features. Follows rule.json.
  python3 train2.py <work folder> [public folder]
The work folder holds views.json and views.f32 (lists2.py, ../run1/app.cjs features) and train.jsonl (../run1/app.cjs answers on the train side).
It never opens a test list, a test photo or a test answer. Writes cv.json, experiment.log and field10-run2.json beside this script.

W = W0 + D for the rows control, crack, efflorescence, mold, peel, spall and stain. Every other row keeps its exact text.
Log-loss over the 15 scores times 2, with a margin that exists only in training: on a peel, crack or damp region every wrong row gets some extra,
and on every defect region the control row gets some extra. So the right row has to win by more than that, and a sign is less easily lost.
A damp region may be any of stain, efflorescence or mold. L2 on D in standardised features.
Every region counts once over its 8 views, divided by the square root of its family's size, times .25 where the app does not let D10 change the answer,
times 1.5 for crack and damp."""
import os
os.environ.setdefault('OPENBLAS_NUM_THREADS', '1')
import collections, datetime, hashlib, json, platform, random, subprocess, sys, time
from math import comb
from multiprocessing import Pool
sys.dont_write_bytecode = True
import numpy as np, scipy
from scipy.optimize import minimize
import lock2 as L
HERE = L.HERE; RUN1 = L.RUN1; T = 2.0; FOLDS = 5
TRAIN_ROWS = ['control', 'crack', 'efflorescence', 'mold', 'peel', 'spall', 'stain']; ROWS = {'damp': ['stain', 'efflorescence', 'mold'], 'sound': ['control']}
TEST1 = json.load(open(os.path.join(RUN1, 'rule.json')))['test']; HIT = TEST1['strict_hit']; ABSTAIN = TEST1['abstain']; DEFECTS = {t for v in HIT.values() for t in v} | {'honeycomb'}
CLASSES = ['peel', 'crack', 'damp', 'spall', 'sound'] + L.S1.GUARD
MOVABLE = {'peel', 'crack', 'stain', 'efflorescence', 'mold', 'corrosion', 'masonry', 'door', 'window', 'gypsum', 'other', 'rebar', 'roof', 'tile', 'unsure'}     # answers that Field10.apply may change
LOG = [None]
def say(*a):
    s = datetime.datetime.now(datetime.timezone.utc).strftime('%H:%M:%S ') + ' '.join(str(x) for x in a); print(s, flush=True)
    if LOG[0]: LOG[0].write(s + '\n'); LOG[0].flush()
def sha(p): return hashlib.sha256(open(p, 'rb').read()).hexdigest()
def right(f, tag): return tag not in DEFECTS if f == 'sound' else tag in HIT[f]
def wrong(f, tag): return tag in DEFECTS and not right(f, tag)

class Data:
    """The train side only: features of the views, the app's answers with their replay input, families and groups."""
    def __init__(s, work, pub, side):
        new, old, body = L.build(); s.rows = {r['rid']: r for r in new + old}; g_of = {p: g for g, v in body['groups'].items() for p in v['photos']}
        views = json.load(open(os.path.join(work, 'views.json'))); s.X = np.fromfile(os.path.join(work, 'views.f32'), np.float32).reshape(-1, 2048).astype(float); assert len(s.X) == len(views) and np.isfinite(s.X).all()
        s.rid = [v['key'].split('#')[0] for v in views]; s.ans = [json.loads(l) for l in open(os.path.join(work, 'train.jsonl'))]; s.rids = [a['rid'] for a in s.ans]; s.work, s.pub = work, pub
        train = {r for r, v in side.items() if v == 'train'}; assert set(s.rid) == set(s.rids) == train and len(s.rids) == len(train), 'the work folder is not the train side'
        s.group = {r: g_of[s.rows[r]['photo']] for r in s.rids}; s.fam = np.array([s.rows[r]['family'] for r in s.rid]); s.family = [s.rows[r]['family'] for r in s.rids]
        s.Q = np.array([a['head_input'] or [0] * 2048 for a in s.ans], float); s.text = open(os.path.join(pub, 'vision', 'field10.json')).read()
        m = json.loads(s.text); s.labels, s.W0, s.b0 = m['labels'], np.array(m['W']), np.array(m['b']); s.t = [s.labels.index(k) for k in TRAIN_ROWS]
        n = collections.Counter(s.rid); c = collections.Counter(s.family); free = {a['rid']: bool(a.get('replay')) and a['replay']['d91']['tag'] in MOVABLE for a in s.ans}
        s.w = np.array([1 / n[r] / c[f] ** .5 * (1 if free[r] else .25) * (1.5 if f in ('crack', 'damp') else 1) for r, f in zip(s.rid, s.fam)])
    def folds(s, seed):
        G = collections.defaultdict(list)
        for r in s.rids: G[s.group[r]].append(r)
        names = sorted(G); random.Random(seed).shuffle(names); load = [collections.Counter() for _ in range(FOLDS)]; F = {}
        for g in sorted(names, key=lambda g: -len(G[g])):
            c = collections.Counter(s.rows[r]['family'] for r in G[g]); k = min(range(FOLDS), key=lambda k: (sum((load[k][f] + n) * n for f, n in c.items()), sum(load[k].values()))); load[k].update(c); F[g] = k
        return {r: F[s.group[r]] for r in s.rids}
    def fit(s, use, margin, control, lam):
        X, fam, w = s.X[use], s.fam[use], s.w[use]; mu, sd = X.mean(0), X.std(0) + 1e-3 * X.std() + 1e-6; Z = np.hstack([(X - mu) / sd, np.ones((len(X), 1))]); w = w / w.sum(); d = Z.shape[1]
        A = np.array([[k in ROWS.get(f, [f]) for k in s.labels] for f in fam]); base = T * (X @ s.W0.T + s.b0)
        base += (margin * np.isin(fam, ['peel', 'crack', 'damp']))[:, None] * ~A; base[:, s.labels.index('control')] += control * (fam != 'sound')
        def f(t):
            D = t.reshape(len(s.t), d); S = base.copy(); S[:, s.t] += Z @ D.T; m = S.max(1, keepdims=True); P = np.exp(S - m); z = P.sum(1, keepdims=True); P /= z; q = P * A; h = q.sum(1, keepdims=True)
            G = (P - q / h)[:, s.t] * w[:, None]; return -(w * np.log(h[:, 0])).sum() + .5 * lam * (t @ t), (G.T @ Z + lam * D).ravel()
        r = minimize(f, np.zeros(len(s.t) * d), jac=True, method='L-BFGS-B', options={'maxiter': 300}); D = r.x.reshape(len(s.t), d) / T
        W, b = s.W0.copy(), s.b0.copy(); W[s.t] += D[:, :-1] / sd; b[s.t] += D[:, -1] - D[:, :-1] @ (mu / sd); return W, b, r.nit
    def write(s, W, b, path):
        i = s.text.index('"W":[[') + 5; j = s.text.index(']]', i); old = [r.strip('[]') for r in s.text[i:j].split('],[')]; k = s.text.index('"b":[') + 5; ob = s.text[k:s.text.index(']', k)].split(',')
        assert len(old) == len(ob) == len(s.labels); num = lambda x: repr(round(float(x), 7) + 0.)
        for n in s.t: old[n] = ','.join(num(x) for x in W[n]); ob[n] = num(b[n])
        t = s.text[:i] + '[' + '],['.join(old) + ']' + s.text[j + 1:k] + ','.join(ob) + s.text[s.text.index(']', k):]
        m = json.loads(t); assert np.abs(np.array(m['W']) - W).max() < 1e-7 and m['labels'] == s.labels; open(path, 'w').write(t)

DATA = [None]
def job(a):
    s = DATA[0]; name, (margin, control, lam), seed, k = a; F = s.folds(seed); use = np.array([F[r] != k for r in s.rid]); te = [i for i, r in enumerate(s.rids) if F[r] == k]
    W, b, n = s.fit(use, margin, control, lam); return name, seed, te, s.Q[te] @ W.T + b, n
def cross(s, grid, seeds, workers=4):
    """grid: name -> (margin, control margin, lambda). Returns the app's final answer for every train region, each from a fold that never saw its group: name -> [answers per seed]."""
    DATA[0] = s; sets = {'shipped': s.Q @ s.W0.T + s.b0, **{f'{n}|{k}': np.zeros((len(s.rids), len(s.labels))) for n in grid for k in seeds}}
    with Pool(workers) as p:
        for name, seed, te, S, _ in p.imap_unordered(job, [(n, g, k, f) for n, g in grid.items() for k in seeds for f in range(FOLDS)]): sets[f'{name}|{seed}'][te] = S
    p, q = os.path.join(s.work, 'cv_scores.json'), os.path.join(s.work, 'cv_tags.json'); json.dump({n: v.tolist() for n, v in sets.items()}, open(p, 'w'))
    subprocess.run(['node', os.path.join(RUN1, 'replay.cjs'), s.pub, os.path.join(s.work, 'train.jsonl'), p, q], check=True); tags = json.load(open(q)); assert tags['app'] == [t[0] for t in tags['shipped']], 'the replay of the shipped head differs from the app'
    return tags['app'], {n: [[t[0] for t in tags[f'{n}|{k}']] for k in seeds] for n in grid}

def mcnemar(b, c): n = b + c; return 1. if not n else min(1., 2 * sum(comb(n, i) for i in range(min(b, c) + 1)) / 2 ** n)
P = np.array([[mcnemar(b, c) for c in range(250)] for b in range(250)])
def chance(s, old, new, size, draws=4000):
    """Share of draws in which the setting would pass the class part of the rule. One draw takes groups of the train side with replacement, class by class,
    until a class has as many regions as the locked test has. Only the class counts of the test are used."""
    rng = np.random.default_rng(L.S1.SEED); D = {}
    for f, k in size.items():
        G = collections.defaultdict(list); [G[s.group[r]].append(i) for i, r in enumerate(s.rids) if s.family[i] == f]
        st = np.array([[len(I), *(sum(z) for z in zip(*[(right(f, new[i]) and not right(f, old[i]), right(f, old[i]) and not right(f, new[i]), wrong(f, new[i]) - wrong(f, old[i])) for i in I]))] for I in G.values()])
        m = int(np.ceil(2 * k / st[:, 0].mean())) + 10; c = np.cumsum(st[rng.integers(0, len(st), (draws, m))], 1); D[f] = c[np.arange(draws), (c[:, :, 0] < k).sum(1).clip(0, m - 1)]
    p = D['peel']; peel = (p[:, 1] > p[:, 2]) & (P[p[:, 1], p[:, 2]] < .05); classes = np.all([v[:, 1] >= v[:, 2] for f, v in D.items() if f != 'sound'], 0); names = (D['sound'][:, 3] <= 0) & (sum(v[:, 3] for v in D.values()) <= 0)
    return float((peel & classes & names).mean()), float(peel.mean()), float(classes.mean())

def tally(s, tags):
    t = {f: [0, 0, 0, 0] for f in CLASSES}                    # right, wrong name, no name (of these right on sound), regions
    for tag, f in zip(tags, s.family): x = t[f]; x[0] += right(f, tag); x[1] += wrong(f, tag); x[2] += tag in ABSTAIN; x[3] += 1
    return t
def moves(s, old, new, f): return [sum(right(f, new[i]) and not right(f, old[i]) for i in range(len(old)) if s.family[i] == f), sum(right(f, old[i]) and not right(f, new[i]) for i in range(len(old)) if s.family[i] == f)]
def judge(s, old, runs, size):
    """runs: name -> [answers per seed]. Means over the seeds, and whether the setting is eligible."""
    base = tally(s, old); out = {}
    for n, R in runs.items():
        M = {f: np.mean([moves(s, old, r, f) for r in R], 0).round(2).tolist() for f in CLASSES}; C = np.mean([chance(s, old, r, size) for r in R], 0).round(4).tolist(); names = np.mean([sum(x[1] for x in tally(s, r).values()) for r in R])
        false = np.mean([tally(s, r)['sound'][1] for r in R]); guard = sum(M[f][0] - M[f][1] for f in L.S1.GUARD)
        out[n] = {'won_lost': M, 'chance': C[0], 'peel_significant': C[1], 'no_class_loses': C[2], 'false_alarms': round(float(false), 2), 'wrong_names': round(float(names), 2), 'eligible': bool(guard >= 0 and false <= base['sound'][1])}
    return base, out

def main(work, pub):
    LOG[0] = open(os.path.join(HERE, 'experiment.log'), 'a'); rule = json.load(open(os.path.join(HERE, 'rule.json'))); lock = json.load(open(os.path.join(HERE, 'split.json'))); t0 = time.time()
    say('--- run 2,', datetime.datetime.now(datetime.timezone.utc).date(), 'python', platform.python_version(), 'numpy', np.__version__, 'scipy', scipy.__version__, platform.machine())
    assert lock['files'] == L.files(), 'a locked file has changed'
    for n, p in [('split.json', HERE), ('rule.json', HERE), ('regions.jsonl', HERE), ('train2.py', HERE), ('views.json', work), ('views.f32', work), ('train.jsonl', work), ('field10.json', os.path.join(pub, 'vision'))]: say('sha256', n, sha(os.path.join(p, n)))
    s = Data(work, pub, lock['regions']); say('train side: views', len(s.X), 'regions', len(s.rids), 'groups', len(set(s.group.values())), dict(collections.Counter(s.family)))
    size = {f: v[0] for f, v in lock['counts_regions_groups']['test']['all'].items()}; g = rule['tuning']['grid']; seeds = rule['tuning']['fold_seeds']
    grid = {f'margin {m:g} control {c:g} lambda {l:g}': (m, c, l) for m in g['margin'] for c in g['control_margin'] for l in g['lambda']}; say(len(grid), 'settings,', len(seeds), 'fold seeds,', FOLDS, 'folds each')
    old, runs = cross(s, grid, seeds); say('fitted', len(grid) * len(seeds) * FOLDS, 'heads in', round(time.time() - t0), 's; the replay of the shipped head gives the app answer for all', len(old)); base, res = judge(s, old, runs, size)
    say('shipped, right / wrong name / no name of regions:', ' '.join(f'{f} {a}/{b}/{c} of {n}' for f, (a, b, c, n) in base.items()))
    for n, v in sorted(res.items(), key=lambda t: -t[1]['chance']): say(f'{n:36}', ' '.join(f'{f} +{a:g} -{b:g}' for f, (a, b) in v['won_lost'].items() if a or b), '| false alarms', v['false_alarms'], 'wrong names', v['wrong_names'], '| chance', v['chance'], 'peel', v['peel_significant'], 'classes', v['no_class_loses'], '' if v['eligible'] else 'not eligible')
    ok = [n for n in res if res[n]['eligible']]; best = max(ok, key=lambda n: (round(res[n]['chance'], 2), grid[n][2], -grid[n][0], -grid[n][1])) if ok else None; say('chosen', best)
    json.dump({'grid': grid, 'fold_seeds': seeds, 'shipped': {'cells': ['right', 'wrong name', 'no name', 'regions'], **base}, 'result': res, 'chosen': best, 'answers': {'rid': s.rids, 'shipped': old, **({best: runs[best]} if best else {})}}, open(os.path.join(HERE, 'cv.json'), 'w'), indent=0)
    if not best or res[best]['chance'] < rule['tuning']['least_chance']: say('no setting reaches the least chance. No candidate, and the test stays unread'); return 1
    f = os.path.join(HERE, 'field10-run2.json'); hs = []
    for _ in range(2): W, b, n = s.fit(np.ones(len(s.X), bool), *grid[best]); s.write(W, b, f); hs.append(sha(f))
    say('final fit on the whole train side,', n, 'iterations, twice, same bytes', hs[0] == hs[1]); say('sha256 candidate', hs[1], os.path.getsize(f), 'bytes; shipped', os.path.getsize(os.path.join(pub, 'vision', 'field10.json')), 'bytes')
    say('size of the change per row', {k: round(float(np.linalg.norm(W[j] - s.W0[j]) / np.linalg.norm(s.W0[j])), 3) for k, j in zip(TRAIN_ROWS, s.t)}); say(f'done in {time.time() - t0:.0f} s'); return 0

if __name__ == '__main__': sys.exit(main(os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, '../../../public'))))
