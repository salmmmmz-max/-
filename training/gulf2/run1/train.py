#!/usr/bin/env python3
"""Retrain the surface rows of the whole-image head (field10.json, D10) on frozen features. Follows rule.json.
  python3 train.py <work folder> [public folder]
The work folder holds views.json and views.f32 (lists.py, app.cjs features) and train.jsonl (app.cjs answers on the train side).
It never opens a test list, a test photo or a test answer. Writes cv.json, experiment.log and field10-run1.json beside this script.

W = W0 + D. Only the rows of control, crack, efflorescence, mold, peel, spall and stain get a D. All other rows keep their exact text.
  multinomial: log-loss over the 15 scores times 2, a damp region may be any of stain, efflorescence or mold
  ridge:       squared error to +1 / -1 per row, a damp region says nothing about the two other damp rows
Every region counts once over its 8 views, divided by the square root of its family's size. L2 on D in standardised features."""
import collections, datetime, hashlib, json, os, platform, random, re, subprocess, sys, time
import numpy as np, scipy
from scipy.linalg import solve
from scipy.optimize import minimize
HERE = os.path.dirname(os.path.abspath(__file__)); SEED = 20261223; FOLDS = 5; T = 2.0
TRAIN_ROWS = ['control', 'crack', 'efflorescence', 'mold', 'peel', 'spall', 'stain']
ROWS = {'damp': ['stain', 'efflorescence', 'mold'], 'sound': ['control']}
GRID = [('multinomial', l) for l in (1e-3, 3e-3, 1e-2, 3e-2, 1e-1, 3e-1)] + [('ridge', l) for l in (1, 3, 10, 30, 100, 300)]
MAIN = ['peel', 'crack', 'damp', 'spall']
RULE = json.load(open(os.path.join(HERE, 'rule.json'))); HIT = RULE['test']['strict_hit']; ABSTAIN = RULE['test']['abstain']
DEFECTS = {t for v in HIT.values() for t in v} | {'honeycomb'}
out = open(os.path.join(HERE, 'experiment.log'), 'a')
def say(*a):
    s = datetime.datetime.now(datetime.timezone.utc).strftime('%H:%M:%S ') + ' '.join(str(x) for x in a); print(s, flush=True); out.write(s + '\n'); out.flush()
def sha(p): return hashlib.sha256(open(p, 'rb').read()).hexdigest()

def load(work, pub):
    rows = {json.loads(l)['rid']: json.loads(l) for l in open(os.path.join(HERE, 'regions.jsonl'), encoding='utf-8')}
    lock = json.load(open(os.path.join(HERE, 'split.json'))); group = {p: g for g, v in lock['groups'].items() for p in v['photos']}
    views = json.load(open(os.path.join(work, 'views.json'))); X = np.fromfile(os.path.join(work, 'views.f32'), np.float32).reshape(-1, 2048).astype(float)
    ans = [json.loads(l) for l in open(os.path.join(work, 'train.jsonl'))]
    assert len(X) == len(views) and np.isfinite(X).all()
    rid = [v['key'].split('#')[0] for v in views]; assert all(lock['regions'][r] == 'train' for r in rid + [a['rid'] for a in ans])
    assert sorted(set(rid)) == sorted(a['rid'] for a in ans)
    return rows, group, rid, X, ans, open(os.path.join(pub, 'vision', 'field10.json')).read()

def folds(rids, rows, group):
    G = collections.defaultdict(list)
    for r in rids: G[group[rows[r]['photo']]].append(r)
    names = sorted(G); random.Random(SEED).shuffle(names); load = [collections.Counter() for _ in range(FOLDS)]; F = {}
    for g in sorted(names, key=lambda g: -len(G[g])):
        c = collections.Counter(rows[r]['family'] for r in G[g])
        k = min(range(FOLDS), key=lambda k: (sum((load[k][f] + n) * n for f, n in c.items()), sum(load[k].values()))); load[k].update(c); F[g] = k
    return {r: F[group[rows[r]['photo']]] for r in rids}, load

class Head:
    def __init__(s, text):
        m = json.loads(text); s.text, s.labels, s.W0, s.b0 = text, m['labels'], np.array(m['W']), np.array(m['b']); s.t = [s.labels.index(k) for k in TRAIN_ROWS]
    def scores(s, X, W, b): return X @ W.T + b
    def fit(s, X, fam, Y, w, form, lam):
        mu, sd = X.mean(0), X.std(0) + 1e-3 * X.std() + 1e-6; Z = np.hstack([(X - mu) / sd, np.ones((len(X), 1))]); w = w / w.sum(); base = s.scores(X, s.W0, s.b0); d = Z.shape[1]
        A = np.array([[k in ROWS.get(f, [f]) for k in s.labels] for f in fam]); it = 0
        if form == 'ridge':
            D = np.zeros((len(s.t), d)); known = {}
            for n, j in enumerate(s.t):
                use = ~(np.array([f == 'damp' for f in fam]) & (s.labels[j] in ROWS['damp'])) | Y[:, j]; key = use.tobytes()
                if key not in known: known[key] = (Z * (w * use)[:, None]).T @ Z + lam * np.eye(d)
                D[n] = solve(known[key], Z.T @ (w * use * (np.where(Y[:, j], 1., -1.) - base[:, j])), assume_a='pos')
        else:
            def f(t):
                D = t.reshape(len(s.t), d); S = T * base; S[:, s.t] = S[:, s.t] + Z @ D.T
                m = S.max(1, keepdims=True); P = np.exp(S - m); z = P.sum(1, keepdims=True); P /= z; q = P * A; h = q.sum(1, keepdims=True)
                G = (P - q / h)[:, s.t] * w[:, None]; return -(w * np.log(h[:, 0])).sum() + .5 * lam * (t @ t), (G.T @ Z + lam * D).ravel()
            r = minimize(f, np.zeros(len(s.t) * d), jac=True, method='L-BFGS-B', options={'maxiter': 500, 'maxfun': 700}); D = r.x.reshape(len(s.t), d) / T; it = r.nit
        W, b = s.W0.copy(), s.b0.copy(); W[s.t] += D[:, :-1] / sd; b[s.t] += D[:, -1] - D[:, :-1] @ (mu / sd); return W, b, it
    def write(s, W, b, path):
        i = s.text.index('"W":[[') + 5; j = s.text.index(']]', i); old = [r.strip('[]') for r in s.text[i:j].split('],[')]; k = s.text.index('"b":[') + 5; ob = s.text[k:s.text.index(']', k)].split(',')
        assert len(old) == len(ob) == len(s.labels); num = lambda x: repr(round(float(x), 7) + 0.)
        for n in s.t: old[n] = ','.join(num(x) for x in W[n]); ob[n] = num(b[n])
        t = s.text[:i] + '[' + '],['.join(old) + ']' + s.text[j + 1:k] + ','.join(ob) + s.text[s.text.index(']', k):]
        m = json.loads(t); assert np.abs(np.array(m['W']) - W).max() < 1e-7 and m['labels'] == s.labels; open(path, 'w').write(t); return m

def weigh(rid, rows):
    n = collections.Counter(rid); c = collections.Counter(rows[r]['family'] for r in set(rid)); return np.array([1 / n[r] / c[rows[r]['family']] ** .5 for r in rid])
def exact(rid, rows, labels):
    name = {'sound': 'control'}; return np.array([[name.get(rows[r]['label'], rows[r]['label']) == k for k in labels] for r in rid])
def tally(tags, rids, rows):
    t = collections.defaultdict(lambda: [0, 0, 0, 0])                     # right, wrong name, abstained or no defect named, regions
    for tag, r in zip(tags, rids):
        f = rows[r]['family']; x = t[f]; x[3] += 1
        if f == 'sound': x[1 if tag in DEFECTS else 2 if tag in ABSTAIN else 0] += 1
        else: x[0 if tag in HIT[f] else 1 if tag in DEFECTS else 2] += 1
    guard = [sum(v[i] for k, v in t.items() if k not in MAIN + ['sound']) for i in range(4)]
    return {**{k: t[k] for k in MAIN + ['sound']}, 'guard': guard, 'score': round(sum(t[k][0] / t[k][3] for k in MAIN) / 4 - t['sound'][1] / t['sound'][3], 4)}

def main(work, pub):
    say('--- run', datetime.datetime.now(datetime.timezone.utc).date(), 'python', platform.python_version(), 'numpy', np.__version__, 'scipy', scipy.__version__, platform.machine())
    rows, group, rid, X, ans, text = load(work, pub); H = Head(text); rids = [a['rid'] for a in ans]; fam = [rows[r]['family'] for r in rid]
    for n, p in [('split.json', HERE), ('rule.json', HERE), ('regions.jsonl', HERE), ('views.json', work), ('views.f32', work), ('train.jsonl', work), ('field10.json', os.path.join(pub, 'vision'))]: say('sha256', n, sha(os.path.join(p, n)))
    say('views', len(X), 'regions', len(rids), 'groups', len({group[rows[r]['photo']] for r in rids}), dict(collections.Counter(rows[r]['family'] for r in rids)))
    F, load_ = folds(rids, rows, group); say('folds', [sum(l.values()) for l in load_], [dict(l) for l in load_][0]); fold = np.array([F[r] for r in rid]); w = weigh(rid, rows); Y = exact(rid, rows, H.labels)
    Q = np.array([a['head_input'] or [0] * 2048 for a in ans], float); qf = np.array([F[r] for r in rids]); sets = {'shipped': H.scores(Q, H.W0, H.b0).tolist()}; t0 = time.time()
    for form, lam in GRID:
        S = np.zeros((len(Q), len(H.labels))); its = []; t1 = time.time()
        for k in range(FOLDS):
            tr = fold != k; W, b, n = H.fit(X[tr], [f for f, u in zip(fam, tr) if u], Y[tr], w[tr], form, lam); S[qf == k] = H.scores(Q[qf == k], W, b); its.append(n)
        sets[f'{form} {lam:g}'] = S.tolist(); say('fitted', form, f'{lam:g}', 'iterations', its, f'{time.time() - t1:.1f} s')
    p, q = os.path.join(work, 'cv_scores.json'), os.path.join(work, 'cv_tags.json'); json.dump(sets, open(p, 'w')); subprocess.run(['node', os.path.join(HERE, 'replay.cjs'), pub, os.path.join(work, 'train.jsonl'), p, q], check=True)
    tags = json.load(open(q)); same = sum(a == b[0] for a, b in zip(tags['app'], tags['shipped'])); say('replay of the shipped head gives the app answer for', same, 'of', len(rids)); assert same == len(rids)
    res = {n: tally([t[0] for t in tags[n]], rids, rows) for n in sets}; old = res['shipped']; ok = []
    say('cells: right / wrong name / no name, of regions. sound: right / false alarm / abstained')
    for n, v in res.items():
        el = n != 'shipped' and v['guard'][0] >= old['guard'][0] and v['sound'][1] <= old['sound'][1]; ok += [n] if el else []
        say(f'{n:18}', ' '.join(f'{k} {"/".join(map(str, c[:3]))} of {c[3]}' for k, c in v.items() if k != 'score'), 'score', v['score'], 'eligible' if el else '')
    best = max(ok, key=lambda n: (res[n]['score'], float(n.split()[1]))) if ok else None; say('chosen', best)
    json.dump({'grid': [list(g) for g in GRID], 'folds': {r: F[r] for r in rids}, 'cells': ['right', 'wrong name (sound: false alarm)', 'no name (sound: abstained)', 'regions'], 'result': res, 'eligible': ok, 'chosen': best,
               'tags': {'rid': rids, 'shipped': tags['app'], **({best: [t[0] for t in tags[best]]} if best else {})}}, open(os.path.join(HERE, 'cv.json'), 'w'), indent=0)
    if not best or res[best]['score'] <= old['score']: say('no setting is better than the shipped head within the limits, no candidate'); return 1
    form, lam = best.split(); f = os.path.join(HERE, 'field10-run1.json'); hs = []
    for _ in range(2):
        W, b, n = H.fit(X, fam, Y, w, form, float(lam)); H.write(W, b, f); hs.append(sha(f))
    say('final fit on all train regions,', n, 'iterations, twice, same bytes', hs[0] == hs[1]); say('sha256 candidate', hs[1], os.path.getsize(f), 'bytes; shipped', os.path.getsize(os.path.join(pub, 'vision', 'field10.json')), 'bytes')
    say('size of the change per row', {k: round(float(np.linalg.norm(W[j] - H.W0[j]) / np.linalg.norm(H.W0[j])), 3) for k, j in zip(TRAIN_ROWS, H.t)}); say(f'done in {time.time() - t0:.0f} s'); return 0

if __name__ == '__main__': sys.exit(main(os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, '../../../public'))))
