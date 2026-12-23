#!/usr/bin/env python3
"""Separation test for the lock of run 2. Needs no model answer.
  python3 check2.py [photo folder]     exit code 1 on any broken rule
With the photo folder it also compares every train photo with every test photo (correlation of fine detail at 64x64, mirrored too)."""
import collections, json, os, re, sys
sys.dont_write_bytecode = True
import lock2 as L
FOUND = {'words': 'title, tags and description only, no model', 'author': 'every Gulf photo of one author looked at, no model', 'country': 'Gulf photos, ranked by a CLIP search before viewing', 'clip': 'CLIP search over world photos'}
bad = []
def rule(name, broken, note=''):
    print(('ok    ' if not broken else 'BROKEN'), name, note or (str(broken)[:200] if broken else ''))
    if broken: bad.append(name)

def main(photos=None):
    new, old, body = L.build(); body['files'] = L.files(); lock = json.load(open(os.path.join(L.HERE, 'split.json'))); R = {r['rid']: r for r in new + old}; side = lock['regions']
    rule('split.json rebuilds from the two region lists and the two join lists', {k: lock[k] for k in body} != body or L.digest(body) != lock['sha256'], lock['sha256'][:16])
    by = {s: [R[k] for k, v in side.items() if v == s] for s in ('train', 'test', 'off')}; first = {r['rid'] for r in old}
    for name, key in [('photo', lambda r: r['photo']), ('author key', lambda r: r['author_key']), ('author name', lambda r: r['author'].strip().lower()), ('image bytes', lambda r: r['sha1']), ('page', lambda r: r['page'])]:
        a, b = ({key(r) for r in by[s]} for s in ('train', 'test')); rule('no ' + name + ' on both sides', a & b, f'{len(a)} train, {len(b)} test')
    rule('no region of run 1 in the test', [r['rid'] for r in by['test'] if r['rid'] in first]); rule('no photo of run 1 in the test, used there or not', {r['photo'] for r in by['test']} & {r['photo'] for r in L.S1.load()[0] if r['use']})
    place = {}; [place.setdefault(r['photo'], set()).add(s) for s, v in by.items() for r in v]; joins = L.S1.load()[1] + json.load(open(os.path.join(L.HERE, 'joins.json')))
    rule('no joined pair across training and test', [j for j in joins if {'train', 'test'} <= place.get(j[0], set()) | place.get(j[1], set())], f'{len(joins)} pairs')
    rule('only regions that both readers call the same class', [r['rid'] for v in by.values() for r in v if not r['use']]); rule('every region has an open licence', [r['rid'] for v in by.values() for r in v if not re.match(r'CC BY(-SA)? \d', r['licence'])])
    rule('every region says how it was found', [r['rid'] for v in by.values() for r in v if r.get('found') not in FOUND]); src = collections.Counter(r['found'] for r in by['test'])
    rule('no test region comes from the CLIP search over world photos', [r['rid'] for r in by['test'] if r['found'] == 'clip'], ', '.join(f'{n} {k}' for k, n in src.items()))
    print(f"NOTE   {src['country']} test regions are Gulf photos that a CLIP search ranked before viewing. The app uses CLIP features, so they are not independent of a model")
    G1 = os.path.join(L.HERE, '..'); docs = [json.loads(l) for l in open(os.path.join(G1, 'sources.jsonl'), encoding='utf-8')]; tests = set(json.load(open(os.path.join(G1, 'split.json')))['test_villages']); names = {s['author'].lower() for s in docs if s['village_id'] in tests}
    rule('no author of the first set\'s unread test on the train side', {r['author'] for r in by['train'] if r['author'].lower() in names}); numbers = set(re.findall(r'(?<!\d)\d{8,11}(?!\d)', ' '.join(s['page_url'] for s in docs)))
    rule('no photo of the first set in the new list', [r['photo'] for r in new if r['photo'] in numbers or numbers & set(re.findall(r'\d{8,11}', r['title'] or ''))])
    if photos:
        import numpy as np
        from PIL import Image, ImageFilter
        def look(p): im = Image.open(os.path.join(photos, p + '.jpg')).convert('L').resize((64, 64), Image.LANCZOS); t = np.asarray(im, float) - np.asarray(im.filter(ImageFilter.GaussianBlur(4)), float); return t / (np.linalg.norm(t) or 1)
        H = {s: {p: look(p) for p in sorted({r['photo'] for r in by[s]})} for s in ('train', 'test')}; A, B = (np.stack(list(H[s].values())) for s in ('train', 'test')); a, b = (list(H[s]) for s in ('train', 'test'))
        flat = lambda t: t.reshape(len(t), -1); C = np.maximum(flat(A) @ flat(B).T, flat(A) @ flat(B[:, :, ::-1]).T); top = sorted(((round(float(C[i, j]), 3), a[i], b[j]) for i, j in zip(*np.where(C > .3))), reverse=True); twin = float((look('2512078157') * look('3683512608')).sum())
        print('      likeness of one photo published by two accounts (both on the train side)', round(twin, 3), '; most alike across the sides:', top[:4]); rule('no near-duplicate across the sides (fine-detail correlation .6 or more)', [t for t in top if t[0] >= .6] or twin < .9, f'{C.size} pairs')
    print('groups', dict(collections.Counter('+'.join(v['sides']) for v in lock['groups'].values())), 'regions', {s: len(v) for s, v in by.items()}); return 1 if bad else 0

if __name__ == '__main__': sys.exit(main(*sys.argv[1:2]))
