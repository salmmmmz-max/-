#!/usr/bin/env python3
"""Score the Gulf walls test with the functions of ../run1/report.py, unchanged. Follows rule.json. No photo and no model is needed.
  python3 report_walls.py                 read the answers, write test.json and TEST.md
  python3 report_walls.py --check         score again in memory and compare with both files
  python3 report_walls.py --store <run3|run2> <old.jsonl> <new.jsonl> <old weights> <new weights>     keep the answers of two runs of ../run1/app.cjs"""
import json, os, sys
sys.dont_write_bytecode = True
import lock_walls as L
sys.path.insert(0, os.path.join(L.HERE, '..', 'run1'))
import report as R
R.HERE = L.HERE; R.FOUND = {'draw': 'by a random draw of walls', 'census': 'by looking through every wall of Qatar, Kuwait and Bahrain', 'search': 'by a CLIP search for defects'}; W = L.RULE['weights']; path = lambda n: os.path.join(L.HERE, n)

def same_baseline(a, b):
    """The shipped weights answered twice, once beside each candidate. Both times every region must have the same answer. Only the time may differ. Equal totals are not enough."""
    said = lambda t: {k: v for k, v in t['old'].items() if k != 'ms'}; differ = sorted(r for r in set(a) | set(b) if r not in a or r not in b or said(a[r]) != said(b[r]))
    if differ: raise ValueError(f'the shipped weights gave two different answers for {len(differ)} regions: {differ[:5]}')
def build():
    lock = R.lock_file(); body = L.body_of(L.load())
    if {k: lock[k] for k in body} != body or L.digest(body) != lock['sha256']: raise ValueError('a locked file has changed')
    out = {}; rows = R.regions_of(R.load('regions.jsonl'), R.locked(lock), 'regions.jsonl'); read = {c: R.read_answers(path(f'answers.{c}.jsonl'), lock) for c in ('run3', 'run2')}; same_baseline(*(A for _, A in read.values()))
    for c, (head, A) in read.items():
        if {n: w['sha256'] for n, w in head['weights'].items()} != {'old': W['shipped'], 'new': W[c]}: raise ValueError(f'answers.{c}.jsonl was not made with the locked weights')
        out[c] = R.score(rows, lock, A, head['weights']); plain = [r for r in R.locked(lock) if rows[r]['family'] == 'sound']
        out[c]['sound_by_choice'] = {k: {'regions': len(v), 'observers': len({rows[r]['author_key'] for r in v}), **{f'false alarms {n}': sum(R.wrong('sound', A[r][n]['tag'], R.HIT) for r in v) for n in ('old', 'new')}} for k in R.FOUND for v in [[r for r in plain if rows[r]['found'] == k]]}
    seen = set(json.load(open(path('after_test.json')))['object_in_area']); plain = [r for r in R.locked(lock) if rows[r]['family'] == 'sound']; assert seen <= set(plain)
    for c, D in out.items():
        A = R.read_answers(path(f'answers.{c}.jsonl'), lock)[1]; D['after_test'] = {k: {'regions': len(v), 'observers': len({rows[r]['author_key'] for r in v}), **{f'{w} {n}': sum(t(A[r][n]['tag']) for r in v) for n in ('old', 'new') for w, t in (('false alarms', lambda x: R.wrong('sound', x, R.HIT)), ('burn', lambda x: x == 'burn'))}} for k, v in (('wall only', [r for r in plain if r not in seen]), ('an animal, plant or object is in the marked area', [r for r in plain if r in seen]))}
    return out
def after(D): return ''.join(f"| {k} | {v['regions']} / {v['observers']} | {v['false alarms old']} | {v['false alarms new']} | {v['burn old']} | {v['burn new']} |\n" for k, v in D['after_test'].items())
def page(D):
    p = D['run3']['class']['peel']; enough = p['regions'] >= 20 and p['groups'] >= 8
    return ''.join([open(path('TEST.head.md'), encoding='utf-8').read(), f"\nGulf peeling here: {p['regions']} regions from {p['groups']} groups. The rule asks for 20 from 8: {'enough' if enough else 'NOT enough'}.\n",
                    '\n## Shipped weights against the run-3 candidate\n', R.markdown(D['run3']), '\n**False alarms on sound walls, by how the wall was chosen.** The draw is the fair sample.\n\n| chosen | sound regions / observers | old | new |\n| --- | --- | --- | --- |\n', *[f"| {k} | {v['regions']} / {v['observers']} | {v['false alarms old']} | {v['false alarms new']} |\n" for k, v in D['run3']['sound_by_choice'].items()],
                    '\n**Looked at after the test, it decided nothing.** Many crops hold part of the animal that the photo was taken for. The app often calls that dark shape on a wall a burn. A site photo rarely has one, so the count for all sound walls is too high for the field. `after_test.json` has the list.\n\n| sound regions | regions / observers | false alarms, old | new | of these burn, old | new |\n| --- | --- | --- | --- | --- | --- |\n', after(D['run3']),
                    '\n## The same walls with the run-2 candidate, for comparison only\n', R.markdown(D['run2']), '\n**The same split of the sound walls for the run-2 candidate**\n\n| sound regions | regions / observers | false alarms, old | new | of these burn, old | new |\n| --- | --- | --- | --- | --- | --- |\n', after(D['run2'])])
def store(c, answers, weights):
    if {n: L.sha(f) for n, f in zip(('old', 'new'), weights)} != {'old': W['shipped'], 'new': W[c]}: raise ValueError('these are not the locked weights')
    target = path(f'answers.{c}.jsonl')
    if os.path.exists(target): raise ValueError(f'answers.{c}.jsonl is there. The test is read once')
    R.store(answers, weights); os.replace(path('answers.jsonl'), target)
def main(a):
    if a[:1] == ['--store']: return store(a[1], a[2:4], a[4:])
    D = build(); m = page(D)
    if '--check' in a:
        same = json.load(open(path('test.json'))) == json.loads(json.dumps(D)) and open(path('TEST.md'), encoding='utf-8').read() == m; print('test.json and TEST.md', 'match' if same else 'DIFFER from', 'the stored answers'); return 0 if same else 1
    json.dump(D, open(path('test.json'), 'w'), indent=0, ensure_ascii=False); open(path('TEST.md'), 'w', encoding='utf-8').write(m); print(m)

if __name__ == '__main__':
    try: sys.exit(main(sys.argv[1:]))
    except (ValueError, OSError) as e: sys.exit(f'stopped: {e}')
