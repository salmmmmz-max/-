#!/usr/bin/env python3
"""Run 3: the method of ../run2/train2.py on every photo that is already read. Follows plan.json. The result has no test.
  python3 train3.py <work folder> [public folder]
The work folder holds views.json, views.f32 and train.jsonl for the regions of both sides of ../run2/split.json (lists3.py, ../run1/app.cjs).
New against run 2: the training margin can also cover the guard classes, and the weight of crack regions is a setting."""
import collections, datetime, json, os, platform, subprocess, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'run2')); sys.dont_write_bytecode = True
import train2 as T2, folds3
from multiprocessing import Pool
import numpy as np, scipy
from scipy.optimize import minimize
L, T, FOLDS, ROWS, TRAIN_ROWS, say, sha = T2.L, T2.T, T2.FOLDS, T2.ROWS, T2.TRAIN_ROWS, T2.say, T2.sha

class Data(T2.Data):
    def join(s, sites):
        """Photos of one named site, whoever took them, become one group."""
        photo = {r: s.rows[r]['photo'] for r in s.rids}; g = folds3.join_sites({photo[r]: s.group[r] for r in s.rids}, sites); s.group = {r: g[photo[r]] for r in s.rids}
    def folds(s, seed): return folds3.folds(s.rids, s.group, dict(zip(s.rids, s.family)), seed)
    def fit(s, use, margin, guard, crack, lam, control):
        X, fam, w = s.X[use], s.fam[use], s.w[use] * np.where(s.fam[use] == 'crack', crack / 1.5, 1); mu, sd = X.mean(0), X.std(0) + 1e-3 * X.std() + 1e-6; Z = np.hstack([(X - mu) / sd, np.ones((len(X), 1))]); w = w / w.sum(); d = Z.shape[1]
        A = np.array([[k in ROWS.get(f, [f]) for k in s.labels] for f in fam]); base = T * (X @ s.W0.T + s.b0)
        base += (margin * np.isin(fam, ['peel', 'crack', 'damp']) + guard * np.isin(fam, L.S1.GUARD))[:, None] * ~A; base[:, s.labels.index('control')] += control * (fam != 'sound')
        def f(t):
            D = t.reshape(len(s.t), d); S = base.copy(); S[:, s.t] += Z @ D.T; m = S.max(1, keepdims=True); P = np.exp(S - m); z = P.sum(1, keepdims=True); P /= z; q = P * A; h = q.sum(1, keepdims=True)
            G = (P - q / h)[:, s.t] * w[:, None]; return -(w * np.log(h[:, 0])).sum() + .5 * lam * (t @ t), (G.T @ Z + lam * D).ravel()
        r = minimize(f, np.zeros(len(s.t) * d), jac=True, method='L-BFGS-B', options={'maxiter': 300}); D = r.x.reshape(len(s.t), d) / T
        W, b = s.W0.copy(), s.b0.copy(); W[s.t] += D[:, :-1] / sd; b[s.t] += D[:, -1] - D[:, :-1] @ (mu / sd); return W, b, r.nit

DATA = [None]
def job(a):
    s = DATA[0]; name, setting, seed, k = a; F = s.folds(seed); use = np.array([F[r] != k for r in s.rid]); te = [i for i, r in enumerate(s.rids) if F[r] == k]
    W, b, n = s.fit(use, *setting); return name, seed, te, s.Q[te] @ W.T + b
def cross(s, grid, seeds):
    DATA[0] = s; sets = {'shipped': s.Q @ s.W0.T + s.b0, **{f'{n}|{k}': np.zeros((len(s.rids), len(s.labels))) for n in grid for k in seeds}}
    with Pool(4) as p:
        for name, seed, te, S in p.imap_unordered(job, [(n, g, k, f) for n, g in grid.items() for k in seeds for f in range(FOLDS)]): sets[f'{name}|{seed}'][te] = S
    p, q = os.path.join(s.work, 'cv_scores.json'), os.path.join(s.work, 'cv_tags.json'); json.dump({n: v.round(6).tolist() for n, v in sets.items()}, open(p, 'w'))
    subprocess.run(['node', os.path.join(T2.RUN1, 'replay.cjs'), s.pub, os.path.join(s.work, 'train.jsonl'), p, q], check=True); tags = json.load(open(q)); assert tags['app'] == [t[0] for t in tags['shipped']], 'the replay of the shipped head differs from the app'
    return tags['app'], {n: [[t[0] for t in tags[f'{n}|{k}']] for k in seeds] for n in grid}

def main(work, pub):
    T2.LOG[0] = open(os.path.join(HERE, 'experiment.log'), 'a'); plan = json.load(open(os.path.join(HERE, 'plan.json'))); lock = json.load(open(os.path.join(L.HERE, 'split.json'))); t0 = time.time()
    say('--- run 3,', datetime.datetime.now(datetime.timezone.utc).date(), 'python', platform.python_version(), 'numpy', np.__version__, 'scipy', scipy.__version__, platform.machine())
    assert lock['files'] == L.files(), 'a locked file of run 2 has changed'
    for n, p in [('plan.json', HERE), ('sites.json', HERE), ('train3.py', HERE), ('folds3.py', HERE), ('train2.py', L.HERE), ('split.json', L.HERE), ('views.json', work), ('views.f32', work), ('train.jsonl', work), ('field10.json', os.path.join(pub, 'vision'))]: say('sha256', n, sha(os.path.join(p, n)))
    s = Data(work, pub, {r: 'train' for r, v in lock['regions'].items() if v != 'off'}); before = len(set(s.group.values())); s.join(json.load(open(os.path.join(HERE, 'sites.json')))['sites']); say('regions already read:', len(s.rids), 'views', len(s.X), 'groups', before, 'after the named sites are joined', len(set(s.group.values())), dict(collections.Counter(s.family)))
    size = {f: v[0] for f, v in lock['counts_regions_groups']['test']['all'].items()}; t = plan['tuning']; g, seeds, c = t['grid'], t['fold_seeds'], t['control_margin']
    grid = {f'margin {m:g} guard {q:g} crack {k:g} lambda {l:g}': (m, q, k, l, c) for m in g['margin'] for q in g['guard_margin'] for k in g['crack_weight'] for l in g['lambda']}; say(len(grid), 'settings,', len(seeds), 'fold seeds,', FOLDS, 'folds each')
    old, runs = cross(s, grid, seeds); say('fitted', len(grid) * len(seeds) * FOLDS, 'heads in', round(time.time() - t0), 's'); base, res = T2.judge(s, old, runs, size)
    say('shipped, right / wrong name / no name of regions:', ' '.join(f'{f} {a}/{b}/{c} of {n}' for f, (a, b, c, n) in base.items()))
    for n, v in sorted(res.items(), key=lambda t: -t[1]['chance']): say(f'{n:44}', ' '.join(f'{f} +{a:g} -{b:g}' for f, (a, b) in v['won_lost'].items() if a or b), '| false alarms', v['false_alarms'], 'wrong names', v['wrong_names'], '| chance', v['chance'], 'peel', v['peel_significant'], 'classes', v['no_class_loses'], '' if v['eligible'] else '(not eligible)')
    ok = [n for n in res if res[n]['eligible']]; best = max(ok, key=lambda n: (round(res[n]['chance'], 2), grid[n][3], -grid[n][0], -grid[n][1], -grid[n][2])) if ok else None; say('chosen', best)
    json.dump({'grid': grid, 'fold_seeds': seeds, 'shipped': {'cells': ['right', 'wrong name', 'no name', 'regions'], **base}, 'result': res, 'chosen': best, 'answers': {'rid': s.rids, 'shipped': old, **({best: runs[best]} if best else {})}}, open(os.path.join(HERE, 'cv.json'), 'w'), indent=0)
    if not best: say('no setting is eligible. No candidate'); return 1
    f = os.path.join(HERE, 'field10-run3.json'); hs = []
    for _ in range(2): W, b, n = s.fit(np.ones(len(s.X), bool), *grid[best]); s.write(W, b, f); hs.append(sha(f))
    say('final fit on all regions already read,', n, 'iterations, twice, same bytes', hs[0] == hs[1]); say('sha256 candidate', hs[1], os.path.getsize(f), 'bytes. It has no test and stays outside the app'); say(f'done in {time.time() - t0:.0f} s'); return 0

if __name__ == '__main__': sys.exit(main(os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, '../../../public'))))
