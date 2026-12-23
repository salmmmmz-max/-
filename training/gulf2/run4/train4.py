#!/usr/bin/env python3
"""Run 4: the same training as run 3, with and without the Gulf walls. Follows plan.json.
  python3 train4.py <work folder of run 3> <work folder of run 4> [public folder]
The work folder of run 4 holds views.json and views.f32 (lists4.py, ../run1/app.cjs features) and walls.jsonl (../run1/app.cjs answers with the shipped weights).
Writes cv.json, experiment.log and field10-run4.json beside this script. report4.py makes the tables."""
import os
os.environ.setdefault('OPENBLAS_NUM_THREADS', '1')
import collections, datetime, json, platform, subprocess, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); GULF = os.path.dirname(HERE); sys.path.insert(0, os.path.join(GULF, 'run3')); sys.dont_write_bytecode = True
import train3 as T3, lists4
from multiprocessing import Pool
import numpy as np, scipy
T2, L, say, sha, FOLDS = T3.T2, T3.L, T3.say, T3.sha, T3.FOLDS

class Data(T3.Data):
    def add(s, work, regions):
        """The walls. One photographer is one group. Views, features and weights follow the other regions."""
        views = json.load(open(os.path.join(work, 'views.json'))); X = np.fromfile(os.path.join(work, 'views.f32'), np.float32); ans = [json.loads(l) for l in open(os.path.join(work, 'walls.jsonl'))]; lists4.complete(views, ans, regions, X.size)
        X = X.reshape(-1, lists4.NUMBERS).astype(float); new = [a['rid'] for a in ans]; rid = [v['key'].split('#')[0] for v in views]; assert np.isfinite(X).all() and not set(new) & set(s.rids)
        s.wall = set(new); s.rows.update(regions); s.group.update({r: 'wall:' + regions[r]['author_key'] for r in new}); s.X = np.vstack([s.X, X]); s.rid = s.rid + rid; s.rids = s.rids + new; s.ans = s.ans + ans
        s.fam = np.array([s.rows[r]['family'] for r in s.rid]); s.family = [s.rows[r]['family'] for r in s.rids]; s.Q = np.vstack([s.Q, np.array([a['head_input'] or [0] * 2048 for a in ans], float)]); s.work = work
        with open(os.path.join(work, 'train.jsonl'), 'w') as f: f.writelines(json.dumps(a) + '\n' for a in s.ans)
        s.weights = {arm: s.weigh(lambda r: arm == 'with' or r not in s.wall) for arm in ('without', 'with')}
    def weigh(s, inside):
        """The weights of run 2, counted over the regions that this arm may train on."""
        n = collections.Counter(s.rid); c = collections.Counter(f for r, f in zip(s.rids, s.family) if inside(r)); free = {a['rid']: bool(a.get('replay')) and a['replay']['d91']['tag'] in T2.MOVABLE for a in s.ans}
        return np.array([1 / n[r] / max(1, c[f]) ** .5 * (1 if free[r] else .25) * (1.5 if f in ('crack', 'damp') else 1) for r, f in zip(s.rid, s.fam)])
    def head(s, arm, setting, leave_out=()):
        s.w = s.weights[arm]; return s.fit(np.array([r not in leave_out and (arm == 'with' or r not in s.wall) for r in s.rid]), *setting)

DATA = [None]
def job(a):
    s = DATA[0]; arm, setting, seed, k = a; F = s.folds(seed); out = {r for r in s.rids if F[r] == k}; te = [i for i, r in enumerate(s.rids) if r in out]; W, b, _ = s.head(arm, setting, out); return arm, seed, te, s.Q[te] @ W.T + b

def main(work3, work, pub):
    T2.LOG[0] = open(os.path.join(HERE, 'experiment.log'), 'a'); plan = json.load(open(os.path.join(HERE, 'plan.json'))); lock = json.load(open(os.path.join(L.HERE, 'split.json'))); t0 = time.time(); g = plan['setting']; setting = (g['margin'], g['guard_margin'], g['crack_weight'], g['lambda'], g['control_margin']); seeds = plan['folds']['seeds']
    say('--- run 4,', datetime.datetime.now(datetime.timezone.utc).date(), 'python', platform.python_version(), 'numpy', np.__version__, 'scipy', scipy.__version__, platform.machine()); assert lock['files'] == L.files(), 'a locked file of run 2 has changed'
    for n, p in [('plan.json', HERE), ('train4.py', HERE), ('train3.py', T3.HERE), ('sites.json', T3.HERE), ('regions.jsonl', os.path.join(GULF, 'walls')), ('views.json', work), ('views.f32', work), ('walls.jsonl', work), ('views.f32', work3), ('train.jsonl', work3), ('field10.json', os.path.join(pub, 'vision'))]: say('sha256', n, sha(os.path.join(p, n)))
    s = Data(work3, pub, {r: 'train' for r, v in lock['regions'].items() if v != 'off'}); s.join(json.load(open(os.path.join(T3.HERE, 'sites.json')))['sites'])
    s.add(work, {r['rid']: r for r in map(json.loads, open(os.path.join(GULF, 'walls', 'regions.jsonl'), encoding='utf-8')) if r['use']}); DATA[0] = s; say('regions', len(s.rids), 'of these walls', len(s.wall), 'views', len(s.X), 'groups', len(set(s.group.values())), dict(collections.Counter(s.family)))
    sets = {'shipped': s.Q @ s.W0.T + s.b0, **{f'{arm}|{k}': np.zeros((len(s.rids), len(s.labels))) for arm in plan['arms'] for k in seeds}}
    with Pool(4) as p:
        for arm, seed, te, S in p.imap_unordered(job, [(arm, setting, k, f) for arm in plan['arms'] for k in seeds for f in range(FOLDS)]): sets[f'{arm}|{seed}'][te] = S
    a, b = os.path.join(work, 'cv_scores.json'), os.path.join(work, 'cv_tags.json'); json.dump({n: v.round(6).tolist() for n, v in sets.items()}, open(a, 'w')); subprocess.run(['node', os.path.join(T2.RUN1, 'replay.cjs'), pub, os.path.join(work, 'train.jsonl'), a, b], check=True)
    tags = json.load(open(b)); assert tags['app'] == [t[0] for t in tags['shipped']], 'the replay of the shipped head differs from the app'; say('fitted', len(plan['arms']) * len(seeds) * FOLDS, 'heads in', round(time.time() - t0), 's')
    json.dump({'fold_seeds': seeds, 'groups': [s.group[r] for r in s.rids], 'rid': s.rids, 'shipped': tags['app'], **{arm: [[t[0] for t in tags[f'{arm}|{k}']] for k in seeds] for arm in plan['arms']}}, open(os.path.join(HERE, 'cv.json'), 'w'), indent=0)
    f = os.path.join(HERE, 'field10-run4.json'); hs = []
    for _ in range(2): W, c, n = s.head('with', setting); s.write(W, c, f); hs.append(sha(f))
    say('final fit on all regions,', n, 'iterations, twice, same bytes', hs[0] == hs[1]); say('sha256 candidate', hs[1], os.path.getsize(f), 'bytes. It has no test and stays outside the app'); say(f'done in {time.time() - t0:.0f} s'); return 0

if __name__ == '__main__': sys.exit(main(os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2]), os.path.abspath(sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, '../../../public'))))
