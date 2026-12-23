#!/usr/bin/env python3
"""What the trained head can change at all. For every region: the answers that the app can end with when one row of the head wins by far, for each of the 15 rows, and when no row wins.
  python3 reach.py <train.jsonl of run 4> [public folder]      writes reach.json (Python standard library and Node)
Everything before the head (the scene, the maps, the earlier readers) is the shipped app's own answer, as saved by ../run1/app.cjs. No weight is trained or read here."""
import json, os, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
def main(answers, pub):
    rids = [json.loads(l)['rid'] for l in open(answers, encoding='utf-8')]; labels = json.load(open(os.path.join(pub, 'vision', 'field10.json')))['labels']; row = {k: [1000. * (k == l) for l in labels] for k in [*labels, 'none']}
    with tempfile.TemporaryDirectory() as d:
        a, b = os.path.join(d, 'scores.json'), os.path.join(d, 'tags.json'); json.dump({k: [v] * len(rids) for k, v in row.items()}, open(a, 'w')); subprocess.run(['node', os.path.join(HERE, '..', 'run1', 'replay.cjs'), pub, answers, a, b], check=True); tags = json.load(open(b))
    out = {r: sorted({tags[k][i][0] for k in row}) for i, r in enumerate(rids)}; assert len(out) == len(rids); open(os.path.join(HERE, 'reach.json'), 'w').write('{\n' + ',\n'.join(f'{json.dumps(r)}: {json.dumps(t)}' for r, t in sorted(out.items())) + '\n}\n')
    print('regions', len(out), 'where the head can change nothing', sum(len(t) == 1 for t in out.values())); return 0
if __name__ == '__main__': sys.exit(main(os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, '../../../public'))))
