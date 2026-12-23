#!/usr/bin/env python3
"""Tests for own.py with made-up files, standard library only.   python3 test_own.py"""
import contextlib, io, json, os, shutil, struct, sys, tempfile, unittest
sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import own

load, save = own.load, own.save
def put(p, data):
    with open(p, 'wb') as f: f.write(data)
def jpeg(n, w=400, h=300): return b'\xff\xd8\xff\xe0\x00\x04' + bytes(2) + b'\xff\xc0\x00\x11\x08' + struct.pack('>HH', h, w) + bytes(10) + str(n).encode()

class Own(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp(); self.addCleanup(shutil.rmtree, self.dir); self.photos, self.work = (os.path.join(self.dir, d) for d in ('photos', 'work')); self.n = 0
        self.new = os.path.join(self.dir, 'candidate.json'); save(self.new, '{}'); keep = own.twins; own.twins = lambda files: []; self.addCleanup(setattr, own, 'twins', keep)
        for c in ('تقشر', 'تعشيش', 'سليم', 'شرخ'):
            for s in range(8): [self.add(c, f'برج {s}') for _ in range(3)]
    def add(self, c, s, data=None, name=None):
        self.n += 1; d = os.path.join(self.photos, c, s); os.makedirs(d, exist_ok=True); put(os.path.join(d, name or f'{self.n}.jpg'), data or jpeg(self.n))
    def quiet(self, f, *a):
        with contextlib.redirect_stdout(io.StringIO()): return f(*a)
    def lock(self, *a): return self.quiet(own.lock, self.photos, self.work, self.new, *a)
    def refused(self, words, *a):
        with self.assertRaises(ValueError) as e: self.lock(*a)
        self.assertIn(words, str(e.exception)); self.assertFalse(os.path.exists(os.path.join(self.work, 'lock.json')))
    def answers(self, name, tag): save(os.path.join(self.work, name + '.jsonl'), ''.join(json.dumps({'rid': r['rid'], 'tag': tag(r, k), 'ms': 100}) + '\n' for k, r in enumerate(load(os.path.join(self.work, 'lock.json'))['list'])))

    def test_lock_keeps_no_name_and_no_folder(self):
        l = self.lock(); text = own.read(os.path.join(self.work, 'lock.json')).decode(); self.assertNotIn('\\u0628', text); self.assertNotIn(self.photos, text)
        self.assertEqual(own.count(l), {'peel': (24, 8), 'crack': (24, 8), 'sound': (24, 8), 'honeycomb': (24, 8)}); self.assertEqual((len(l['groups']), len(load(os.path.join(self.work, 'list.json')))), (8, 96))
        with self.assertRaises(ValueError): self.lock()
    def test_an_arabic_country_and_a_folder_with_a_space_work(self):
        self.work = os.path.join(self.dir, 'my work'); out = io.StringIO()
        with contextlib.redirect_stdout(out): l = own.lock(self.photos, self.work, self.new, 'الكويت')
        self.assertEqual({r['country'] for r in l['list']}, {'Kuwait'}); self.assertIn(f"report '{self.work}'", out.getvalue()); self.assertIn(f"PHOTOS='{self.work}/photos'", out.getvalue())
    def test_bad_files_stop_the_lock(self):
        self.add('تقشر', 'برج 1', b'\x00\x00\x00\x18ftypheic' * 9, 'a.HEIC'); self.refused('not a JPEG photo')
    def test_small_photos_stop_the_lock(self): self.add('تقشر', 'برج 1', jpeg('s', 90, 500)); self.refused('smaller than')
    def test_one_photo_in_two_buildings_stops_the_lock(self): self.add('شرخ', 'برج 1', jpeg('x')); self.add('شرخ', 'برج 2', jpeg('x')); self.refused('more than once')
    def test_unknown_defect_and_loose_photo_stop_the_lock(self):
        self.add('غير معروف', 'برج 1'); self.refused('not a defect name'); shutil.rmtree(os.path.join(self.photos, 'غير معروف')); put(os.path.join(self.photos, 'تقشر', 'loose.jpg'), jpeg('l')); self.refused('inside a folder')
    def test_near_duplicates_across_buildings_stop_the_lock(self): own.twins = lambda files: [(0, len(files) - 1)]; self.refused('near-duplicates')
    def test_nothing_goes_into_the_repository(self):
        self.work = os.path.join(own.ROOT, 'training', 'gulf2', 'own', 'work'); self.refused('outside the repository'); self.assertFalse(os.path.exists(self.work))
    def test_another_country_name_is_refused(self): self.refused('country is one of', 'France')
    def test_report_follows_the_rule(self):
        self.lock(); name = {'sound': 'unsure', 'damp': 'stain'}; self.answers('old', lambda r, k: 'unsure' if r['family'] == 'peel' and k % 2 else name.get(r['family'], r['family'])); self.answers('new', lambda r, k: name.get(r['family'], r['family']))
        D = self.quiet(own.report, self.work); self.assertTrue(D['gate']['candidate passes']); self.assertEqual(D['class']['honeycomb']['new']['right'], 24); self.assertEqual(D['enough'], {'peel': True, 'crack': True, 'sound': True, 'honeycomb': True})
        self.answers('new', lambda r, k: 'spall' if r['family'] == 'honeycomb' and k % 3 == 0 else name.get(r['family'], r['family'])); D = self.quiet(own.report, self.work); self.assertFalse(D['gate']['no class loses']); self.assertFalse(D['gate']['candidate passes'])
    def test_changed_list_weights_or_answers_stop_the_report(self):
        self.lock(); tag = lambda r, k: 'unsure'; self.answers('old', tag); self.answers('new', tag); p = os.path.join(self.work, 'lock.json'); good = own.read(p).decode(); l = json.loads(good); l['list'][0]['family'] = 'burn'; save(p, json.dumps(l))
        with self.assertRaises(ValueError) as e: self.quiet(own.report, self.work)
        self.assertIn('list has changed', str(e.exception)); save(p, good); save(self.new, '{"a":1}')
        with self.assertRaises(ValueError) as e: self.quiet(own.report, self.work)
        self.assertIn('weights', str(e.exception)); save(self.new, '{}'); self.answers('new', lambda r, k: 'peel '); self.assertRaises(ValueError, self.quiet, own.report, self.work)

if __name__ == '__main__': unittest.main()
