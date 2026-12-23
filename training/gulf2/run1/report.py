#!/usr/bin/env python3
"""Score the locked test: the shipped weights against the frozen candidate. Follows rule.json.
  python3 report.py <old.jsonl> <new.jsonl> <train|test> <out.json> [old weights] [new weights]
Prints Markdown tables. Percentages appear only for cells with 20 or more regions from 8 or more groups."""
import collections, hashlib, json, os, statistics, sys
from math import comb
HERE = os.path.dirname(os.path.abspath(__file__)); RULE = json.load(open(os.path.join(HERE, 'rule.json')))
HIT = RULE['test']['strict_hit']; ABSTAIN = RULE['test']['abstain']; LEN = {**HIT, 'peel': ['peel', 'spall'], 'spall': ['spall', 'peel']}
DEFECTS = {t for v in HIT.values() for t in v} | {'honeycomb'}; MAIN = ['peel', 'crack', 'damp', 'spall', 'sound']; ORDER = MAIN + [k for k in HIT if k not in MAIN]
MIN = RULE['accuracy_percentage_only_if']
def mcnemar(b, c): n = b + c; return 1. if not n else min(1., 2 * sum(comb(n, i) for i in range(min(b, c) + 1)) / 2 ** n)
def kind(f, tag, hit=HIT):
    if f == 'sound': return 'wrong' if tag in DEFECTS else 'abstain' if tag in ABSTAIN else 'right'
    return 'right' if tag in hit[f] else 'wrong' if tag in DEFECTS else 'abstain' if tag in ABSTAIN else 'miss'

def main(a, b, side, out, *weights):
    rows = {json.loads(l)['rid']: json.loads(l) for l in open(os.path.join(HERE, 'regions.jsonl'), encoding='utf-8')}; lock = json.load(open(os.path.join(HERE, 'split.json')))
    group = {p: g for g, v in lock['groups'].items() for p in v['photos']}; want = {r for r, s in lock['regions'].items() if s == side}
    R = {n: {x['rid']: x for x in map(json.loads, open(f))} for n, f in (('old', a), ('new', b))}
    for n, v in R.items(): assert set(v) == want, (n, len(v), len(want))
    ids = sorted(want); fam = {r: rows[r]['family'] for r in ids}; land = {r: rows[r]['country'] or 'world' for r in ids}
    def cell(sel, hit=HIT):
        c = {n: collections.Counter(kind(fam[r], R[n][r]['tag'], hit) for r in sel) for n in R}; k = {n: {r: kind(fam[r], R[n][r]['tag'], hit) == 'right' for r in sel} for n in R}
        won, lost = sum(k['new'][r] and not k['old'][r] for r in sel), sum(k['old'][r] and not k['new'][r] for r in sel)
        return {'regions': len(sel), 'groups': len({group[rows[r]['photo']] for r in sel}), **{n: {x: c[n][x] for x in ('right', 'wrong', 'abstain', 'miss')} for n in R}, 'won': won, 'lost': lost, 'mcnemar_p': round(mcnemar(won, lost), 4)}
    def show(name, c):
        p = c['regions'] >= MIN['regions'] and c['groups'] >= MIN['independent_groups']; f = lambda n: f"{c[n]['right']}" + (f" ({100 * c[n]['right'] / c['regions']:.0f} %)" if p else '')
        return f"| {name} | {c['regions']} / {c['groups']} | {f('old')} | {f('new')} | +{c['won']} −{c['lost']} | {c['old']['wrong']} → {c['new']['wrong']} | {c['old']['abstain']} → {c['new']['abstain']} | {c['old']['miss']} → {c['new']['miss']} |"
    head = lambda t: f'\n**{t}**\n\n| | regions / groups | right, old | right, new | won, lost | wrong name | abstained | other tag |\n| --- | --- | --- | --- | --- | --- | --- | --- |'
    D = {'side': side, 'regions': len(ids), 'class': {f: cell([r for r in ids if fam[r] == f]) for f in ORDER}}
    print(head('Strict, by class')); [print(show(f, D['class'][f])) for f in ORDER]
    D['country'] = {c: cell([r for r in ids if land[r] == c]) for c in sorted(set(land.values()), key=lambda c: (c == 'world', c))}; D['gulf'] = cell([r for r in ids if land[r] != 'world'])
    print(head('Strict, by country, all classes together')); [print(show(c, v)) for c, v in D['country'].items()]; print(show('Gulf together', D['gulf']))
    D['country_class'] = {f'{c} {f}': cell([r for r in ids if land[r] == c and fam[r] == f]) for c in D['country'] if c != 'world' for f in ORDER if any(land[r] == c and fam[r] == f for r in ids)}
    print(head('Strict, Gulf by country and class')); [print(show(c, v)) for c, v in D['country_class'].items()]
    D['lenient'] = {f: cell([r for r in ids if fam[r] == f], LEN) for f in ('peel', 'spall')}; print(head('Lenient, peel and spall accepted for each other. Never used for a decision')); [print(show(f, v)) for f, v in D['lenient'].items()]
    D['confusion'] = {n: {f: dict(collections.Counter(R[n][r]['tag'] for r in ids if fam[r] == f).most_common()) for f in ORDER} for n in R}
    print('\n**What the app answered**\n\n| marked by eye | old | new |\n| --- | --- | --- |'); t = lambda d: ', '.join(f'{k} {v}' for k, v in d.items()); [print(f"| {f} | {t(D['confusion']['old'][f])} | {t(D['confusion']['new'][f])} |") for f in ORDER]
    n = {f: D['class'][f]['regions'] for f in ORDER}; D['constant'] = {}
    for tag in sorted(DEFECTS) + ['unsure', 'other']: D['constant'][tag] = {'right': sum(n[f] for f in ORDER if kind(f, tag) == 'right'), 'false_alarms': n['sound'] if tag in DEFECTS else 0}
    k = {w: {'right': sum(c[w]['right'] for c in D['class'].values()), 'false_alarms': D['class']['sound'][w]['wrong']} for w in R}; top = sorted(D['constant'].items(), key=lambda t: -t[1]['right'])[:4]
    print(f"\n**A constant answer, same strict table, of {len(ids)} regions**\n\n| answer | right | false alarms on sound |\n| --- | --- | --- |"); [print(f"| {x} | {v['right']} | {v['false_alarms']} |") for x, v in list(k.items()) + top]
    ms = {w: [R[w][r]['ms'] for r in ids if not R[w][r]['reason']] for w in R}; D['time_ms'] = {w: {'median': statistics.median(v), 'p90': sorted(v)[int(.9 * len(v))], 'photos': len(v)} for w, v in ms.items()}
    D['reduced_or_incomplete'] = {w: sum(R[w][r]['reduced'] or R[w][r]['incomplete'] for r in ids) for w in R}; D['retake'] = {w: sum(bool(R[w][r]['reason']) for r in ids) for w in R}
    if weights: D['weights'] = {w: {'file': os.path.basename(f), 'bytes': os.path.getsize(f), 'sha256': hashlib.sha256(open(f, 'rb').read()).hexdigest()} for w, f in zip(R, weights)}
    print('\ntime', D['time_ms'], 'reduced or incomplete', D['reduced_or_incomplete'], 'retake', D['retake'], *(D.get('weights') or {}).values())
    C = D['class']; wrong = {w: sum(c[w]['wrong'] for c in C.values()) for w in R}; gs = cell([r for r in ids if land[r] != 'world' and fam[r] == 'sound'])
    G = {'peel: more right and McNemar below 0.05': C['peel']['new']['right'] > C['peel']['old']['right'] and C['peel']['mcnemar_p'] < .05,
         'no class loses': all(c['new']['right'] >= c['old']['right'] for f, c in C.items() if f != 'sound'), 'no country loses': all(c['new']['right'] >= c['old']['right'] for c in D['country'].values()),
         'false alarms on sound do not rise, total and Gulf': C['sound']['new']['wrong'] <= C['sound']['old']['wrong'] and gs['new']['wrong'] <= gs['old']['wrong'], 'wrong names do not rise': wrong['new'] <= wrong['old'],
         'time within 5 percent, download within 1 percent': D['time_ms']['new']['median'] <= 1.05 * D['time_ms']['old']['median'] and (not weights or D['weights']['new']['bytes'] <= 1.01 * D['weights']['old']['bytes'] + 0)}
    D['gate'] = {**{k: bool(v) for k, v in G.items()}, 'candidate passes': bool(all(G.values()))}; D['losers'] = {f: [c['old']['right'], c['new']['right']] for f, c in {**C, **D['country']}.items() if c['new']['right'] < c['old']['right']}
    print('\n**Gate from rule.json**\n'); [print(f"- {'yes' if v else 'NO'}: {k}") for k, v in D['gate'].items()]; print('- lost ground:', D['losers'] or 'none', '; wrong names', wrong)
    D['answers'] = [{'rid': r, 'family': fam[r], 'country': rows[r]['country'], 'old': R['old'][r]['tag'], 'new': R['new'][r]['tag'], 'old_rule': R['old'][r]['rule'], 'new_rule': R['new'][r]['rule']} for r in ids]
    json.dump(D, open(out, 'w'), indent=0, ensure_ascii=False)

if __name__ == '__main__': main(*sys.argv[1:])
