#!/usr/bin/env python3
"""Test the shipped weights and a frozen candidate on your own site photos. The photos never leave this machine, and nothing is written inside the repository.

  python3 own.py lock   <photos> <work> <candidate.json> [country]     check the photos and lock the list, before any answer (country: Qatar)
  python3 own.py report <work>                                         after the two runs of ../run1/app.cjs that "lock" prints

Folders: <photos>/<defect>/<building or site>/<photo>.jpg     The defect fills the frame. One folder for each real building or site.
Defect:  تقشر تعشيش شرخ رطوبة تفتت صدأ سليم      or   peel honeycomb crack damp spall corrosion sound
The lock keeps a number for each building, never its name, and no coordinates. Every photo goes to the test. Nothing here trains.
Scoring and the rule for passing are those of ../run1/report.py and ../run1/rule.json."""
import collections, datetime, hashlib, json, os, shutil, struct, sys, shlex
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '../../..')); RUN1 = os.path.join(HERE, '..', 'run1'); sys.path.insert(0, RUN1)
import report as R
CLASS = {'تقشر': 'peel', 'تعشيش': 'honeycomb', 'شرخ': 'crack', 'شروخ': 'crack', 'رطوبة': 'damp', 'تفتت': 'spall', 'صدأ': 'corrosion', 'سليم': 'sound', **{k: k for k in ('peel', 'honeycomb', 'crack', 'damp', 'spall', 'corrosion', 'sound')}}
SHIPPED = os.path.join(ROOT, 'public', 'vision', 'field10.json'); LEAST = 100
R.HIT['honeycomb'] = R.LEN['honeycomb'] = ['honeycomb']; R.ORDER += [] if 'honeycomb' in R.ORDER else ['honeycomb']; R.FOUND = {**R.FOUND, 'own': 'your own site photos'}

def read(p):
    with open(p, 'rb') as f: return f.read()
def save(p, text):
    with open(p, 'w', encoding='utf-8') as f: f.write(text)
def load(p): return json.loads(read(p))
def sha(p): return hashlib.sha256(read(p)).hexdigest()
def size(p):
    """Width and height from the JPEG header. None if the file is not a JPEG, an iPhone HEIC for example."""
    d = read(p); i = 2
    if d[:2] != b'\xff\xd8': return None
    while i + 9 < len(d):
        if d[i] != 255: return None
        m, n = d[i + 1], struct.unpack('>H', d[i + 2:i + 4])[0]
        if 0xC0 <= m <= 0xCF and m not in (0xC4, 0xC8, 0xCC): h, w = struct.unpack('>HH', d[i + 5:i + 9]); return w, h
        i += 2 + n if m != 255 else 1
def twins(files):
    """Pairs of photos with the same fine detail, mirrored too. Needs numpy and Pillow; without them the check is left out and the lock says so."""
    try: import numpy as np; from PIL import Image, ImageFilter, ImageOps
    except ImportError: return None
    def look(p): im = ImageOps.exif_transpose(Image.open(p)).convert('L').resize((64, 64), Image.LANCZOS); t = np.asarray(im, float) - np.asarray(im.filter(ImageFilter.GaussianBlur(4)), float); return t / (np.linalg.norm(t) or 1)
    A = np.stack([look(p) for p in files]); f = lambda t: t.reshape(len(t), -1); C = np.maximum(f(A) @ f(A).T, f(A) @ f(A[:, :, ::-1]).T); return [(int(i), int(j)) for i, j in zip(*np.where(np.triu(C, 1) >= .6))]

ARABIC = {'peel': 'تقشر', 'honeycomb': 'تعشيش', 'crack': 'شروخ', 'damp': 'رطوبة', 'spall': 'تفتت', 'corrosion': 'صدأ', 'sound': 'سليم'}
COUNTRY = {'قطر': 'Qatar', 'الكويت': 'Kuwait', 'البحرين': 'Bahrain', 'الإمارات': 'United Arab Emirates', 'الامارات': 'United Arab Emirates', 'عمان': 'Oman', 'عُمان': 'Oman', 'السعودية': 'Saudi Arabia'}
def lock(photos, work, candidate, country='Qatar'):
    photos, work = os.path.abspath(photos), os.path.abspath(work); bad = []; rows = []
    country = COUNTRY.get(country, country)
    if country not in R.LANDS[1:]: raise ValueError('country is one of ' + ', '.join(R.LANDS[1:]))
    for p in (photos, work):
        if (p + os.sep).startswith(ROOT + os.sep): raise ValueError('keep your photos and the work folder outside the repository, it is public')
    if os.path.exists(os.path.join(work, 'lock.json')): raise ValueError('this work folder is locked already. A changed list needs a new folder, and photos that were tested once cannot test again')
    for c in sorted(os.listdir(photos)):
        if c.startswith('.'): continue
        if c not in CLASS: bad.append(f'{c}: not a defect name'); continue
        for s in sorted(os.listdir(os.path.join(photos, c))):
            d = os.path.join(photos, c, s)
            if s.startswith('.'): continue
            if not os.path.isdir(d): bad.append(f'{c}/{s}: photos go inside a folder for their building'); continue
            for f in sorted(os.listdir(d)):
                if f.startswith('.'): continue
                q = os.path.join(d, f); wh = size(q); note = 'not a JPEG photo' if not wh else f'smaller than {LEAST} px' if min(wh) < LEAST else None
                if note: bad.append(f'{c}/{s}/{f}: {note}')
                else: rows.append({'path': q, 'family': CLASS[c], 'site': s, 'sha256': sha(q)})
    n = collections.Counter(r['sha256'] for r in rows); bad += [f"{os.path.relpath(r['path'], photos)}: the same photo is there more than once" for r in rows if n[r['sha256']] > 1]; pairs = twins([r['path'] for r in rows]) if rows and not bad else []
    bad += [f"{os.path.relpath(rows[i]['path'], photos)} and {os.path.relpath(rows[j]['path'], photos)}: near-duplicates in two buildings or two classes" for i, j in pairs or [] if (rows[i]['site'], rows[i]['family']) != (rows[j]['site'], rows[j]['family'])]
    if bad or not rows: raise ValueError('nothing is locked:\n  ' + '\n  '.join(bad or ['no photo found']))
    site = {s: f'site-{k + 1}' for k, s in enumerate(sorted({r['site'] for r in rows}))}; os.makedirs(os.path.join(work, 'photos')); groups = collections.defaultdict(list); regions = []
    for r in sorted(rows, key=lambda r: r['sha256']):
        k = r['sha256'][:16]; shutil.copyfile(r['path'], os.path.join(work, 'photos', k + '.jpg')); groups[site[r['site']]].append(k); regions.append({'rid': k, 'photo': k, 'family': r['family'], 'country': country, 'found': 'own', 'sha256': r['sha256'], 'site': site[r['site']]})
    body = {'regions': {r['rid']: 'test' for r in regions}, 'groups': {g: {'photos': p} for g, p in groups.items()}, 'list': regions, 'near_duplicate_check': pairs is not None, 'weights': {'old': sha(SHIPPED), 'new': sha(candidate)}}
    out = {'locked_utc': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'), 'sha256': digest(body), 'place': 'the word of the person who took the photos', **body}; save(os.path.join(work, 'lock.json'), json.dumps(out, indent=1))
    save(os.path.join(work, 'list.json'), json.dumps([{'rid': r['rid'], 'file': r['photo'] + '.jpg', 'box': [0, 0, 1, 1]} for r in regions])); save(os.path.join(work, 'candidate.json'), json.dumps({'field10.json': os.path.abspath(candidate)}))
    print('locked', len(regions), 'photos of', len(site), 'buildings', out['sha256']); [print(f'  {f:10} {a} photos, {b} buildings' + ('' if a >= R.MIN['regions'] and b >= R.MIN['independent_groups'] else f"   too few for a decision, {R.MIN['regions']} from {R.MIN['independent_groups']} are needed")) for f, (a, b) in count(out).items()]
    q = lambda *p: shlex.quote(os.path.normpath(os.path.join(*p))); a = f"PHOTOS={q(work, 'photos')} node {q(RUN1, 'app.cjs')} answers {q(ROOT, 'public')} {q(work, 'list.json')}"
    print(f"Write the number above down, then run\n  {a} {q(work, 'old.jsonl')}\n  {a} {q(work, 'new.jsonl')} {q(work, 'candidate.json')}\n  python3 {q(HERE, 'own.py')} report {q(work)}"); return out

def digest(body): return hashlib.sha256(json.dumps(body, sort_keys=True, separators=(',', ':')).encode()).hexdigest()
def count(l): return {f: (sum(r['family'] == f for r in l['list']), len({r['site'] for r in l['list'] if r['family'] == f})) for f in R.ORDER if any(r['family'] == f for r in l['list'])}
def report(work):
    l = load(os.path.join(work, 'lock.json')); new = load(os.path.join(work, 'candidate.json'))['field10.json']; w = {'old': SHIPPED, 'new': new}
    if digest({k: l[k] for k in l if k not in ('locked_utc', 'sha256', 'place')}) != l['sha256']: raise ValueError('the locked list has changed')
    if {n: sha(f) for n, f in w.items()} != l['weights']: raise ValueError('the weights are not the ones of the lock')
    ids = R.locked(l); run = {n: R.table_of([json.loads(x) for x in read(os.path.join(work, n + '.jsonl')).decode().splitlines()], ids, n + '.jsonl') for n in R.RUNS}
    D = R.score(R.regions_of(l['list'], ids, 'lock.json'), l, {r: {n: run[n][r] for n in R.RUNS} for r in ids}, {n: {'bytes': os.path.getsize(f), 'sha256': sha(f)} for n, f in w.items()}); D['enough'] = {f: a >= R.MIN['regions'] and b >= R.MIN['independent_groups'] for f, (a, b) in count(l).items()}
    save(os.path.join(work, 'report.json'), json.dumps(D, indent=0)); save(os.path.join(work, 'report.md'), R.markdown(D)); print(R.markdown(D)); print('enough photos for a decision:', ', '.join(f"{f} {'yes' if v else 'NO'}" for f, v in D['enough'].items()))
    print('\nالخلاصة:', *(f"  {ARABIC.get(f, f)}: الأوزان الحالية أصابت {c['old']['right']} من {c['regions']}، والمرشّحة {c['new']['right']}" + ('.' if D['enough'][f] else '. العدد ما يكفي لقرار.') for f, c in D['class'].items()), sep='\n'); return D

if __name__ == '__main__':
    try:
        if len(sys.argv) < 3 or sys.argv[1] not in ('lock', 'report') or (sys.argv[1] == 'lock' and len(sys.argv) < 5): sys.exit(__doc__)
        (lock if sys.argv[1] == 'lock' else report)(*sys.argv[2:])
    except (ValueError, OSError) as e: sys.exit(f'stopped: {e}')
