#!/usr/bin/env python3
"""Score both locked tests again without the test regions that name a site which the train side also names (same_site.json).
The splits stay as they were locked. No photo and no model is needed.  python3 same_site.py"""
import json, os, sys
sys.dont_write_bytecode = True
import lock2 as L, report2
R = report2.R      # the functions of run 1, with the extra source name of run 2
RUN = {'run1': os.path.join(L.HERE, '..', 'run1'), 'run2': L.HERE}

def without(run, drop):
    R.HERE = RUN[run]; lock = R.lock_file(); head, A = R.read_answers(os.path.join(R.HERE, 'answers.jsonl'), lock); rows = R.regions_of(R.load('regions.jsonl'), R.locked(lock), 'regions.jsonl')
    train = {r.rsplit('-', 1)[0] for r in R.locked(lock, 'train')}
    for rid, v in drop.items():
        if lock['regions'].get(rid) != 'test' or not v['train_photos'] or not set(v['train_photos']) <= train: raise ValueError(f'{run} {rid}: the list does not fit the locked split')
    small = {**lock, 'regions': {r: s for r, s in lock['regions'].items() if r not in drop}}
    return R.score(rows, lock, A, head['weights']), R.score({r: v for r, v in rows.items() if r not in drop}, small, {r: v for r, v in A.items() if r not in drop}, head['weights'])
def main():
    J = json.load(open(os.path.join(L.HERE, 'same_site.json'), encoding='utf-8')); line = lambda c: f"{c['old']['right']} -> {c['new']['right']} of {c['regions']}, won {c['won']}, lost {c['lost']}, p {c['mcnemar_p']}"
    for run in RUN:
        full, small = without(run, J[run]); print(f"{run}: {full['regions']} regions, {small['regions']} without the {len(J[run])} of a site named on both sides")
        for f, c in full['class'].items():
            d = small['class'].get(f)
            if d != c: print(f'  {f}: {line(c)}   without them: {line(d) if d else "none left"}')
        print('  rule points that change:', [k for k in full['gate'] if full['gate'][k] != small['gate'][k]] or 'none', '| candidate passes:', small['gate']['candidate passes'])

if __name__ == '__main__':
    try: sys.exit(main())
    except (ValueError, OSError) as e: sys.exit(f'stopped: {e}')
