#!/usr/bin/env python3
"""Score the locked test of run 2 with the functions of ../run1/report.py, unchanged. Follows rule.json. No photo and no model is needed.
  python3 report2.py                 read answers.jsonl, write test.json and TEST.md
  python3 report2.py --check         score again in memory and compare with both files
  python3 report2.py --store <old.jsonl> <new.jsonl> <old weights> <new weights>     keep the answers of two runs of ../run1/app.cjs"""
import json, os, sys
sys.dont_write_bytecode = True
import lock2 as L, report as R
R.HERE = L.HERE; R.FOUND = {**R.FOUND, 'author': 'all Gulf photos of one author, no model'}
SHIPPED = '2faaae2071f7c1d345d6e3fbbefd692cc4c95eb5ee7dc61ace1c801f63348c70'       # field10.json in public/vision when run 2 was locked
CANDIDATE = 'a6c18f30a42b6a250f34afad4a0f3b7149bab0320096da732d7e79c1b9eeec82'     # field10-run2.json as pushed in f6ea731, before the test was read. The file may be absent from a merge, the fingerprint may not
_build, _markdown, _store = R.build, R.markdown, R.store

def frozen(weights):
    f = os.path.join(L.HERE, 'field10-run2.json')
    if os.path.lexists(f) and L.sha(f) != CANDIDATE: raise ValueError('field10-run2.json is not the candidate that was frozen before the test')
    if {n: w['sha256'] for n, w in weights.items()} != {'old': SHIPPED, 'new': CANDIDATE}: raise ValueError('the answers were not made with the shipped weights and the frozen candidate')
def build():
    lock = R.lock_file()
    if lock['files'] != L.files() or L.digest({k: lock[k] for k in ('version', 'unit', 'groups', 'regions', 'files')}) != lock['sha256']: raise ValueError('a locked file has changed')
    D = _build(); frozen(D['weights']); need = R.MIN
    peel = [r for r in R.load('regions.jsonl') if lock['regions'].get(r['rid']) == 'test' and r['family'] == 'peel' and r['country']]; group = {p: g for g, v in lock['groups'].items() for p in v['photos']}
    have = {'peeling paint from the Gulf': [len(peel), len({group[r['photo']] for r in peel})], 'honeycombing': [D['class'].get('honeycomb', {}).get(k, 0) for k in ('regions', 'groups')]}
    D['enough_to_change_the_app'] = {k: {'regions': a, 'groups': b, 'enough': a >= need['regions'] and b >= need['independent_groups']} for k, (a, b) in have.items()}; return D
def markdown(D):
    n = R.MIN; return _markdown(D) + f"\n**Enough test photos to change the app's weights?** The rule asks for {n['regions']} regions from {n['independent_groups']} independent groups.\n\n| | regions / groups | enough |\n| --- | --- | --- |\n" + ''.join(f"| {k} | {v['regions']} / {v['groups']} | {'yes' if v['enough'] else 'NO'} |\n" for k, v in D['enough_to_change_the_app'].items())
def store(answers, weights):
    frozen({n: {'sha256': L.sha(f)} for n, f in zip(R.RUNS, weights)}); return _store(answers, weights)
R.build, R.markdown, R.store = build, markdown, store

if __name__ == '__main__':
    try: sys.exit(R.main(sys.argv[1:]))
    except (ValueError, OSError) as e: sys.exit(f'stopped: {e}')
