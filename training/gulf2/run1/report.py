#!/usr/bin/env python3
"""Score the locked test: the shipped weights against the frozen candidate. Follows rule.json. No photo and no model is needed.
  python3 report.py                               read answers.jsonl, write test.json and TEST.md
  python3 report.py --check                       score again in memory and compare with both files
  python3 report.py --store <old.jsonl> <new.jsonl> <old weights> <new weights>     keep the answers of two runs of app.cjs
Percentages appear only for cells with 20 or more regions from 8 or more groups.

On a sound region every answer without a defect name is right, "unsure" included. That is the locked definition in rule.json.
How often the app abstained is counted apart, for every class.
Every locked region needs exactly one answer from each side. A repeated, missing or extra one stops the script, and the stored file stays as it was.
An answer must be one of the names in TAGS, letter for letter. Anything else, a space at the end included, stops the script too."""
import collections, hashlib, json, os, statistics, sys, tempfile
from math import comb
HERE = os.path.dirname(os.path.abspath(__file__)); RULE = json.load(open(os.path.join(HERE, 'rule.json')))
HIT = RULE['test']['strict_hit']; ABSTAIN = RULE['test']['abstain']; LEN = {**HIT, 'peel': ['peel', 'spall'], 'spall': ['spall', 'peel']}
DEFECTS = {t for v in HIT.values() for t in v} | {'honeycomb'}; MAIN = ['peel', 'crack', 'damp', 'spall', 'sound']; ORDER = MAIN + [k for k in HIT if k not in MAIN]
MIN = RULE['accuracy_percentage_only_if']; RUNS = ('old', 'new'); LANDS = (None, 'Qatar', 'Kuwait', 'Bahrain', 'United Arab Emirates', 'Oman', 'Saudi Arabia')
# Every name the app can answer: the labels of public/vision/field-v3.json, and the three ways to hold back. test_rules.py compares the list with the app's file.
TAGS = frozenset('asphalt brokenTile burn ceiling corrosion crack door drain duct efflorescence excavation fire formwork glass gypsum honeycomb hvac masonry mold other panel paver peel pipe plan pond pump rebar roof sanitary scaffold socket spall stain tank tile unrelated window'.split() + ABSTAIN)
FOUND = {'words': 'by words, no model', 'country': 'Gulf, ranked by a CLIP search', 'clip': 'by a CLIP search'}

def right(f, tag, hit=HIT): return tag not in DEFECTS if f == 'sound' else tag in hit[f]
def wrong(f, tag, hit=HIT): return tag in DEFECTS and not right(f, tag, hit)
def measured(x): return type(x) in (int, float) and 0 < x < float('inf')
def below(new, old, percent): return measured(new) and measured(old) and 100 * new < (100 + percent) * old       # "less than": the limit itself does not pass, a missing measure does not pass
def mcnemar(b, c): n = b + c; return 1. if not n else min(1., 2 * sum(comb(n, i) for i in range(min(b, c) + 1)) / 2 ** n)

def locked(lock, side='test'): return sorted(r for r, s in lock['regions'].items() if s == side)
def stop_if(bad, name):
    if any(bad.values()): raise ValueError(f'{name}: ' + '; '.join(f"{len(v)} {k} ({', '.join(sorted(map(str, v))[:5])})" for k, v in bad.items() if v))
def table_of(rows, ids, name, runs=()):
    """rid -> row, with exactly one row for every locked region and only names the app can answer. Otherwise ValueError."""
    seen = collections.Counter(r.get('rid') for r in rows); known = lambda x: isinstance(x, dict) and isinstance(x.get('tag'), str) and x['tag'] in TAGS
    stop_if({'repeated': [r for r, n in seen.items() if n > 1], 'missing': set(ids) - set(seen), 'not in the lock': set(seen) - set(ids),
             'with no answer the app can give': [r.get('rid') for r in rows if not all(map(known, [r.get(n) for n in runs] if runs else [r]))]}, name)
    return {r['rid']: r for r in rows}
def regions_of(rows, ids, name):
    """rid -> region. Each locked region is there once, with a class, a country and a source that the tables know. Otherwise ValueError."""
    seen = collections.Counter(r.get('rid') for r in rows); R = {r.get('rid'): r for r in rows}; mine = [R[i] for i in ids if i in R]; odd = lambda k, names: [r['rid'] for r in mine if r.get(k) not in names]
    stop_if({'repeated': [r for r, n in seen.items() if n > 1], 'missing': set(ids) - set(seen), 'with an unknown class': odd('family', ORDER), 'with an unknown country': odd('country', LANDS), 'with an unknown source': odd('found', FOUND)}, name)
    return R

def score(rows, lock, answers, weights=None, side='test'):
    """rows: rid -> region, lock: split.json, answers: rid -> {'old': {...}, 'new': {...}}. Returns every table and the gate."""
    group = {p: g for g, v in lock['groups'].items() for p in v['photos']}; ids = locked(lock, side); weights = weights or {}
    assert set(answers) == set(ids), ('answers and lock differ', len(answers), len(ids))
    fam = {r: rows[r]['family'] for r in ids}; land = {r: rows[r]['country'] or 'world' for r in ids}; tag = {n: {r: answers[r][n]['tag'] for r in ids} for n in RUNS}
    def cell(sel, hit=HIT):
        sel = list(sel); ok = {n: {r: right(fam[r], tag[n][r], hit) for r in sel} for n in RUNS}; out = {'regions': len(sel), 'groups': len({group[rows[r]['photo']] for r in sel})}
        for n in RUNS:
            bad = sum(wrong(fam[r], tag[n][r], hit) for r in sel); held = [r for r in sel if tag[n][r] in ABSTAIN]
            out[n] = {'right': sum(ok[n].values()), 'wrong': bad, 'abstain': len(held), 'other': sum(not ok[n][r] and not wrong(fam[r], tag[n][r], hit) and tag[n][r] not in ABSTAIN for r in sel)}
        won, lost = sum(ok['new'][r] and not ok['old'][r] for r in sel), sum(ok['old'][r] and not ok['new'][r] for r in sel)
        return {**out, 'won': won, 'lost': lost, 'mcnemar_p': round(mcnemar(won, lost), 4)}
    pick = lambda **k: [r for r in ids if ('f' not in k or fam[r] == k['f']) and ('c' not in k or land[r] == k['c']) and ('gulf' not in k or (land[r] != 'world') == k['gulf'])
                        and ('sound' not in k or (fam[r] == 'sound') == k['sound']) and ('found' not in k or rows[r]['found'] == k['found']) and ('main' not in k or (fam[r] in MAIN) == k['main'])]
    lands = sorted(set(land.values()), key=lambda c: (c == 'world', c)); D = {'side': side, 'regions': len(ids)}
    D['class'] = {f: cell(pick(f=f)) for f in ORDER if pick(f=f)}
    D['country'] = {c: cell(pick(c=c)) for c in lands}; D['gulf'] = cell(pick(gulf=True))
    D['country_defect'] = {c: cell(pick(c=c, sound=False)) for c in lands if pick(c=c, sound=False)}; D['gulf_defect'] = cell(pick(gulf=True, sound=False))
    D['country_sound'] = {c: cell(pick(c=c, sound=True)) for c in lands if pick(c=c, sound=True)}; D['gulf_sound'] = cell(pick(gulf=True, sound=True))
    D['country_class'] = {f'{c} {f}': cell(pick(c=c, f=f)) for c in lands if c != 'world' for f in ORDER if pick(c=c, f=f)}
    D['found'] = {f"{'surfaces' if m else 'guard classes'} found {FOUND[k]}": cell(pick(found=k, main=m)) for m in (True, False) for k in FOUND if pick(found=k, main=m)}
    D['lenient'] = {f: cell(pick(f=f), LEN) for f in ('peel', 'spall') if pick(f=f)}
    D['confusion'] = {n: {f: dict(collections.Counter(tag[n][r] for r in pick(f=f)).most_common()) for f in D['class']} for n in RUNS}
    size = {f: c['regions'] for f, c in D['class'].items()}
    D['constant'] = {t: {'right': sum(size[f] for f in size if right(f, t)), 'false_alarms': size.get('sound', 0) if t in DEFECTS else 0} for t in sorted(DEFECTS) + ['unsure', 'other']}
    clock = {n: [r for r in ids if not answers[r][n].get('reason')] for n in RUNS}; ms = {n: [answers[r][n].get('ms') for r in v] for n, v in clock.items()}; timed = all(v and all(map(measured, v)) for v in ms.values()); ms = {n: sorted(filter(measured, v)) for n, v in ms.items()}
    D['time_ms'] = {n: {'median': statistics.median(v) if v else None, 'p90': v[int(.9 * len(v))] if v else None, 'regions': len(v), 'photos': len({rows[r]['photo'] for r in clock[n] if measured(answers[r][n].get('ms'))})} for n, v in ms.items()}       # one timing per region; a photo can hold two
    D['reduced_or_incomplete'] = {n: sum(bool(answers[r][n].get('reduced') or answers[r][n].get('incomplete')) for r in ids) for n in RUNS}; D['retake'] = {n: sum(bool(answers[r][n].get('reason')) for r in ids) for n in RUNS}
    if weights: D['weights'] = weights
    C = D['class']; names = {n: sum(c[n]['wrong'] for c in C.values()) for n in RUNS}; peel = C.get('peel'); snd = C.get('sound'); gs = D['gulf_sound']
    G = {'peel: more right and McNemar below 0.05': bool(peel) and peel['new']['right'] > peel['old']['right'] and peel['mcnemar_p'] < .05,
         'no class loses': all(c['new']['right'] >= c['old']['right'] for f, c in C.items() if f != 'sound'),
         'no country loses': all(c['new']['right'] >= c['old']['right'] for c in D['country'].values()),
         'false alarms on sound do not rise, total and Gulf': bool(snd) and snd['new']['wrong'] <= snd['old']['wrong'] and gs['new']['wrong'] <= gs['old']['wrong'],
         'wrong names do not rise': names['new'] <= names['old'],
         'time rises by less than 5 percent, download by less than 1 percent': timed and below(*(D['time_ms'][n]['median'] for n in ('new', 'old')), 5) and below(*((weights.get(n) or {}).get('bytes') for n in ('new', 'old')), 1)}
    D['gate'] = {**{k: bool(v) for k, v in G.items()}, 'candidate passes': bool(all(G.values()))}; D['wrong_names'] = names
    D['losers'] = {f: [c['old']['right'], c['new']['right']] for f, c in {**C, **D['country']}.items() if c['new']['right'] < c['old']['right']}
    return D

def markdown(D):
    out = []; say = out.append
    def table(title, cells, note=''):
        say(f'\n**{title}**\n'); note and say(note + '\n'); say('| | regions / groups | right, old | right, new | won, lost | wrong name | abstained | other tag |\n| --- | --- | --- | --- | --- | --- | --- | --- |')
        for name, c in cells:
            p = c['regions'] >= MIN['regions'] and c['groups'] >= MIN['independent_groups']; f = lambda n: f"{c[n]['right']}" + (f" ({100 * c[n]['right'] / c['regions']:.0f} %)" if p else '')
            say(f"| {name} | {c['regions']} / {c['groups']} | {f('old')} | {f('new')} | +{c['won']} −{c['lost']} | {c['old']['wrong']} → {c['new']['wrong']} | {c['old']['abstain']} → {c['new']['abstain']} | {c['old']['other']} → {c['new']['other']} |")
    table('Strict, by class', D['class'].items(), 'On a sound region right means no defect name. An abstention there is both right and counted under abstained. It never says that a building is safe.')
    table('Strict, by country, all classes together', [*D['country'].items(), ('Gulf together', D['gulf'])], 'This is the count that the rule uses.')
    table('Defects only, by country', [*D['country_defect'].items(), ('Gulf together', D['gulf_defect'])]); table('Sound only, by country', [*D['country_sound'].items(), ('Gulf together', D['gulf_sound'])])
    table('Strict, Gulf by country and class', D['country_class'].items())
    table('By how the photos were found', D['found'].items(), 'The app uses CLIP features. Photos that a CLIP search ranked are easier for both weights than a blind sample, so those rows compare old with new and state no accuracy for the field.')
    table('Lenient, peel and spall accepted for each other. Never used for a decision', D['lenient'].items())
    t = lambda d: ', '.join(f'{k} {v}' for k, v in d.items()); say('\n**What the app answered**\n\n| marked by eye | old | new |\n| --- | --- | --- |')
    for f in D['class']: say(f"| {f} | {t(D['confusion']['old'][f])} | {t(D['confusion']['new'][f])} |")
    say(f"\n**A constant answer, same strict table, of {D['regions']} regions**\n\n| answer | right | false alarms on sound |\n| --- | --- | --- |")
    for n in RUNS: say(f"| {n} | {sum(c[n]['right'] for c in D['class'].values())} | {D['class']['sound'][n]['wrong'] if 'sound' in D['class'] else 0} |")
    for x, v in sorted(D['constant'].items(), key=lambda t: -t[1]['right'])[:5]: say(f"| always {x} | {v['right']} | {v['false_alarms']} |")
    say('\n**Time and size**\n\n| | median ms per region | p90 ms per region | timed regions / their photos | reduced or incomplete | retake | bytes | SHA-256 |\n| --- | --- | --- | --- | --- | --- | --- | --- |')
    for n in RUNS: w = (D.get('weights') or {}).get(n) or {'bytes': '', 'sha256': ''}; m = D['time_ms'][n]; say(f"| {n} | {m['median']} | {m['p90']} | {m['regions']} / {m['photos']} | {D['reduced_or_incomplete'][n]} | {D['retake'][n]} | {w['bytes']} | `{w['sha256'][:16]}…` |")
    say('\n**Gate from rule.json**\n'); [say(f"- {'yes' if v else 'NO'}: {k}") for k, v in D['gate'].items()]
    say('- lost ground: ' + (', '.join(f'{k} {a} → {b}' for k, (a, b) in D['losers'].items()) or 'none')); say(f"- wrong names: {D['wrong_names']['old']} → {D['wrong_names']['new']}")
    return '\n'.join(out) + '\n'

def load(name): return [json.loads(l) for l in open(os.path.join(HERE, name), encoding='utf-8')]
def lock_file(): return json.load(open(os.path.join(HERE, 'split.json')))
def read_answers(path, lock):
    head, *A = [json.loads(l) for l in open(path, encoding='utf-8')] or [{}]
    if 'weights' not in head: raise ValueError(f'{path}: the first line does not name the weights')
    return head, table_of(A, locked(lock), path, RUNS)
def build():
    lock = lock_file(); head, A = read_answers(os.path.join(HERE, 'answers.jsonl'), lock); return score(regions_of(load('regions.jsonl'), locked(lock), 'regions.jsonl'), lock, A, head['weights'])
def page(D): return open(os.path.join(HERE, 'TEST.head.md'), encoding='utf-8').read() + markdown(D)
def store(answers, weights):
    """Checks both runs against the lock, writes a temporary file, reads it back, and only then replaces answers.jsonl."""
    if len(answers) != 2 or len(weights) != 2: raise ValueError('--store needs two answer files and two weight files')
    lock = lock_file(); sha = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest(); keep = ('tag', 'rule', 'ms', 'reduced', 'incomplete', 'reason')
    run = {n: table_of([json.loads(l) for l in open(f, encoding='utf-8')], locked(lock), f) for n, f in zip(RUNS, answers)}
    head = {'full_answers_sha256': {n: sha(f) for n, f in zip(RUNS, answers)}, 'weights': {n: {'file': os.path.basename(f), 'bytes': os.path.getsize(f), 'sha256': sha(f)} for n, f in zip(RUNS, weights)}}
    rows = [{'rid': r, **{n: {k: run[n][r][k] for k in keep if run[n][r].get(k)} for n in RUNS}} for r in locked(lock)]; d, tmp = tempfile.mkstemp(dir=HERE, prefix='.answers-')
    try:
        with os.fdopen(d, 'w', encoding='utf-8') as f: f.writelines(json.dumps(x, ensure_ascii=False) + '\n' for x in [head, *rows]); f.flush(); os.fsync(f.fileno())
        if read_answers(tmp, lock) != (head, {r['rid']: r for r in rows}): raise ValueError('the written file differs from the answers')
        os.chmod(tmp, 0o644); os.replace(tmp, os.path.join(HERE, 'answers.jsonl'))
    finally:
        if os.path.exists(tmp): os.unlink(tmp)

def main(a):
    if a[:1] == ['--store']: return store(a[1:3], a[3:])
    D = build(); P = os.path.join(HERE, 'test.json'); M = os.path.join(HERE, 'TEST.md')
    if '--check' in a:
        same = json.load(open(P)) == json.loads(json.dumps(D)) and open(M, encoding='utf-8').read() == page(D); print('test.json and TEST.md', 'match' if same else 'DIFFER from', 'the stored answers'); return 0 if same else 1
    json.dump(D, open(P, 'w'), indent=0, ensure_ascii=False); open(M, 'w', encoding='utf-8').write(page(D)); print(markdown(D))

if __name__ == '__main__':
    try: sys.exit(main(sys.argv[1:]))
    except (ValueError, OSError) as e: sys.exit(f'stopped: {e}')
