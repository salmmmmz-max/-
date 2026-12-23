#!/usr/bin/env python3
"""Separation test for the locked split. Needs no model answer.
  python3 check_split.py [photo folder]     exit code 1 on any broken rule
With the photo folder it also compares every train photo with every test photo (correlation of fine detail at 64x64, mirrored too)."""
import collections, json, math, os, re, sys
sys.dont_write_bytecode = True
import split as S
HERE = S.HERE; OLD = os.path.join(HERE, '..'); bad = []
def rule(name, broken, note=''):
    print(('ok    ' if not broken else 'BROKEN'), name, note or (str(broken)[:200] if broken else ''))
    if broken: bad.append(name)

FOUND = ('words', 'country', 'clip')
def sources(regions):
    """How regions were found. words: title, tags and description only. country: Gulf photos, ranked by a CLIP search inside each country,
    then viewed. clip: CLIP search over the world photos. The app uses CLIP features, so country and clip are not independent of the model."""
    surface = [r for r in regions if r['family'] in S.SURFACE]
    return {'count': collections.Counter(r.get('found') for r in surface), 'unknown': [r['rid'] for r in regions if r.get('found') not in FOUND],
            'world_search': [r['rid'] for r in surface if r.get('found') == 'clip'], 'model_ranked': [r['rid'] for r in surface if r.get('found') == 'country']}


def main():
    rows, joins = S.load(); lock = json.load(open(os.path.join(HERE, 'split.json'))); R = {r['rid']: r for r in rows}; side = lock['regions']
    rows2, body = S.build(); rule('split.json rebuilds from regions.jsonl and joins.json', {k: lock[k] for k in body} != body or S.digest(body) != lock['sha256'], lock['sha256'][:16])
    by = {s: [R[k] for k, v in side.items() if v == s] for s in ('train', 'test')}
    for name, key in [('photo', 'photo'), ('author', 'author_key'), ('image bytes', 'sha1'), ('page', 'page')]:
        a, b = ({r[key] for r in by[s]} for s in ('train', 'test')); rule('no ' + name + ' on both sides', a & b, f'{len(a)} train, {len(b)} test')
    place = {r['photo']: side[r['rid']] for r in rows if r['rid'] in side}
    rule('no joined pair across the sides', [j for j in joins if place.get(j[0], 1) != place.get(j[1], 1) and j[0] in place and j[1] in place], f'{len(joins)} pairs')
    rule('only regions both looks agree on', [r['rid'] for s in by.values() for r in s if not r['use']])
    rule('every region has an open licence', [r['rid'] for s in by.values() for r in s if not re.match(r'CC BY(-SA)? \d', r['licence'])])
    src = sources(by['test']); rule('every region says how it was found', src['unknown'] + sources(by['train'])['unknown'])
    rule('no surface test region comes from the CLIP search over world photos', src['world_search'])
    print(f"NOTE   surface test regions: {src['count']['words']} found by words, without a model; {len(src['model_ranked'])} are Gulf photos that a CLIP search ranked before viewing, so they are not independent of a model")
    gulf = {s: [r for r in v if r['country']] for s, v in by.items()}
    def km(p, q): return math.hypot((p['lon'] - q['lon']) * 111.32 * math.cos(math.radians(p['lat'])), (p['lat'] - q['lat']) * 110.54)
    near = sorted((round(km(p, q), 2), p['photo'], q['photo'], p['title'][:28], q['title'][:28]) for p in {r['photo']: r for r in gulf['train']}.values() for q in {r['photo']: r for r in gulf['test']}.values())
    print('      nearest Gulf train and test photos, km between published coordinates (rounded to 0.01 degree, about 1 km):')
    for n in near[:6]: print('       ', *n)
    old = json.load(open(os.path.join(OLD, 'split.json'))); docs = [json.loads(l) for l in open(os.path.join(OLD, 'sources.jsonl'), encoding='utf-8')]
    tests = set(old['test_villages']); names = {s['author'].lower() for s in docs if s['village_id'] in tests}
    rule('no author of the first locked test on the train side', {r['author'] for r in by['train'] if r['author'].lower() in names})
    numbers = set(re.findall(r'(?<!\d)\d{8,11}(?!\d)', ' '.join(s['page_url'] for s in docs))); files = {s['page_url'].split('File:')[-1] for s in docs}
    rule('no photo of the first set in this one', [r['photo'] for r in rows if r['photo'] in numbers or r['page'].split('File:')[-1] in files or numbers & set(re.findall(r'\d{8,11}', r['title'] or ''))])
    if len(sys.argv) > 1:
        import numpy as np
        from PIL import Image, ImageFilter
        def look(p):
            im = Image.open(os.path.join(sys.argv[1], p + '.jpg')).convert('L').resize((64, 64), Image.LANCZOS)
            t = np.asarray(im, float) - np.asarray(im.filter(ImageFilter.GaussianBlur(4)), float); return t / (np.linalg.norm(t) or 1)
        def alike(t, u): return round(max(float((t * u).sum()), float((t * u[:, ::-1]).sum())), 3)
        twin = alike(look('4844770945'), look('g598ace49c8543780'))   # one photo that both sources hold, the second copy is unused
        H = {s: {p: look(p) for p in sorted({r['photo'] for r in v})} for s, v in by.items()}
        D = sorted(((alike(t, u), p, q) for p, t in H['train'].items() for q, u in H['test'].items()), reverse=True)
        print('      likeness of the known twin', twin, '; most alike photos across the sides:', D[:5])
        rule('no near-duplicate across the sides (fine-detail correlation .6 or more)', [d for d in D if d[0] >= .6] or twin < .9, f'{len(D)} pairs')
    G = collections.Counter(v['side'] for v in lock['groups'].values()); print('groups', dict(G), 'regions', {s: len(v) for s, v in by.items()})
    return 1 if bad else 0

if __name__ == '__main__': sys.exit(main())
