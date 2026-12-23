#!/usr/bin/env python3
"""Tests for report.py and check_split.py. No photo, no model, standard library only.   python3 test_rules.py"""
import json, os, shutil, subprocess, sys, tempfile, unittest
sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check_split, report

def world(*items):
    """items: (family, country, old tag, new tag). One region and one independent group each."""
    rows, answers, groups = {}, {}, {}
    for n, (family, country, old, new) in enumerate(items):
        rows[f'r{n}'] = {'rid': f'r{n}', 'photo': f'p{n}', 'family': family, 'country': country, 'found': 'words'}; groups[f'g{n}'] = {'side': 'test', 'photos': [f'p{n}']}
        answers[f'r{n}'] = {'rid': f'r{n}', 'old': {'tag': old, 'ms': 100}, 'new': {'tag': new, 'ms': 100}}
    return rows, {'groups': groups, 'regions': {r: 'test' for r in rows}}, answers, {n: {'bytes': 1000, 'sha256': ''} for n in ('old', 'new')}

STEADY = [(f, 'Qatar', t, t) for f, t in [('crack', 'crack'), ('damp', 'stain'), ('spall', 'spall'), ('corrosion', 'corrosion'), ('asphalt', 'asphalt'), ('brokenTile', 'brokenTile'), ('burn', 'burn'), ('ceiling', 'ceiling'), ('glass', 'glass'), ('pond', 'pond')]]
PEEL = [('peel', 'Qatar', 'unsure', 'peel')] * 6
KUWAIT = 'no country loses'

class Report(unittest.TestCase):
    def test_a_country_that_loses_a_sound_surface_is_rejected(self):
        """QA's case: a false alarm appears in Kuwait and another one disappears in Qatar, so the total stays the same."""
        D = report.score(*world(('sound', 'Kuwait', 'unsure', 'crack'), ('sound', 'Qatar', 'crack', 'unsure'), *PEEL, *STEADY))
        self.assertEqual((D['regions'], D['country']['Kuwait']['old']['right'], D['country']['Kuwait']['new']['right']), (18, 1, 0))
        self.assertEqual((D['class']['sound']['old']['wrong'], D['class']['sound']['new']['wrong']), (1, 1))
        self.assertFalse(D['gate'][KUWAIT]); self.assertFalse(D['gate']['candidate passes']); self.assertIn('Kuwait', D['losers'])
        self.assertEqual([k for k, v in D['gate'].items() if not v], [KUWAIT, 'candidate passes'])
    def test_the_same_set_without_that_loss_passes(self):
        D = report.score(*world(('sound', 'Kuwait', 'unsure', 'unsure'), ('sound', 'Qatar', 'crack', 'unsure'), *PEEL, *STEADY)); self.assertTrue(D['gate']['candidate passes'])
    def test_abstention_is_counted_apart_from_right(self):
        D = report.score(*world(('sound', None, 'unsure', 'other'), ('sound', None, 'conflict', 'peel'), ('peel', None, 'unsure', 'peel')))
        self.assertEqual(D['class']['sound']['old'], {'right': 2, 'wrong': 0, 'abstain': 2, 'other': 0}); self.assertEqual(D['class']['sound']['new'], {'right': 1, 'wrong': 1, 'abstain': 0, 'other': 0})
        self.assertEqual(D['class']['peel']['old'], {'right': 0, 'wrong': 0, 'abstain': 1, 'other': 0})
    def test_constant_answers_use_the_same_definition(self):
        D = report.score(*world(('sound', None, 'unsure', 'unsure'), ('sound', None, 'unsure', 'unsure'), ('peel', None, 'peel', 'peel'), ('spall', None, 'spall', 'spall')))
        self.assertEqual(D['constant']['unsure'], {'right': 2, 'false_alarms': 0}); self.assertEqual(D['constant']['peel'], {'right': 1, 'false_alarms': 2})
    def test_every_class_and_country_loss_is_rejected(self):
        base = [('sound', 'Qatar', 'unsure', 'unsure'), *PEEL, *STEADY]
        for n in range(len(base)):
            if base[n][0] == 'peel': continue
            f, c, old, _ = base[n]; D = report.score(*world(*base[:n], (f, 'Oman', old, 'honeycomb'), *base[n + 1:])); self.assertFalse(D['gate']['candidate passes'], base[n]); self.assertFalse(D['gate'][KUWAIT], base[n])
    def test_the_published_tables_come_from_the_stored_answers(self):
        D = json.loads(json.dumps(report.build())); self.assertEqual(json.load(open(os.path.join(report.HERE, 'test.json'))), D); self.assertEqual(open(os.path.join(report.HERE, 'TEST.md'), encoding='utf-8').read(), report.page(D))
        self.assertEqual((D['class']['sound']['old']['right'], D['class']['sound']['new']['right'], D['gulf']['old']['right'], D['gulf']['new']['right']), (46, 62, 21, 31)); self.assertFalse(D['gate']['candidate passes'])

    def test_timings_are_counted_by_region_and_photos_only_once(self):
        """QA's case: two regions of one photo are two timings but one photo."""
        rows, lock, A, W = world(('sound', 'Qatar', 'unsure', 'unsure'), ('peel', 'Qatar', 'peel', 'peel'), ('crack', None, 'crack', 'crack')); rows['r1']['photo'] = 'p0'; lock['groups'] = {'g0': {'photos': ['p0']}, 'g2': {'photos': ['p2']}}
        A['r2']['new'].update(reason='too small'); D = report.score(rows, lock, A, W); self.assertEqual([(D['time_ms'][n]['regions'], D['time_ms'][n]['photos']) for n in report.RUNS], [(3, 2), (2, 1)]); self.assertIn('| 3 / 2 |', report.markdown(D)); self.assertIn('| 2 / 1 |', report.markdown(D))
        D = report.build(); self.assertEqual([(D['time_ms'][n]['regions'], D['time_ms'][n]['photos']) for n in report.RUNS], [(284, 283)] * 2)
    def test_time_and_size_limits_are_strict_and_must_be_measured(self):
        """The rule says "less than 5 percent" and "less than 1 percent". The limit itself does not pass, and a missing measure does not pass."""
        def passes(ms, size, change=lambda A, W: None):
            rows, lock, A, W = world(('sound', 'Kuwait', 'unsure', 'unsure'), ('sound', 'Qatar', 'crack', 'unsure'), *PEEL, *STEADY)
            for a in A.values(): a['new']['ms'] = ms
            W['new']['bytes'] = size; change(A, W); return report.score(rows, lock, A, W)['gate']['candidate passes']
        for ms, size, ok in [(100, 1000, True), (104, 1009, True), (104.9, 1009, True), (105, 1000, False), (100, 1010, False), (106, 1000, False), (100, 1011, False), (90, 900, True)]: self.assertIs(passes(ms, size), ok, (ms, size))
        for name, change in {'no weights': lambda A, W: W.clear(), 'no new weights': lambda A, W: W.pop('new'), 'no old weights': lambda A, W: W.pop('old'), 'no size': lambda A, W: W['new'].pop('bytes'), 'size 0': lambda A, W: W['old'].update(bytes=0),
                             'one time missing': lambda A, W: A['r3']['new'].pop('ms'), 'old time missing': lambda A, W: A['r3']['old'].pop('ms'), 'old time endless': lambda A, W: [a['old'].update(ms=float('inf')) for a in A.values()], 'no new time': lambda A, W: [a['new'].pop('ms') for a in A.values()]}.items(): self.assertIs(passes(100, 1000, change), False, name)
        rows, lock, A, _ = world(('sound', 'Kuwait', 'unsure', 'unsure'), ('sound', 'Qatar', 'crack', 'unsure'), *PEEL, *STEADY); D = report.score(rows, lock, A); self.assertFalse(D['gate']['candidate passes']); report.markdown(D)

class Store(unittest.TestCase):
    """report.py --store in a copy of the folder with made-up answers, through the command line."""
    CASE = [('sound', 'Kuwait', 'unsure', 'crack'), ('sound', 'Qatar', 'crack', 'unsure'), *PEEL, *STEADY]
    def setUp(self):
        self.dir = tempfile.mkdtemp(); self.addCleanup(shutil.rmtree, self.dir); rows, lock, A, _ = world(*self.CASE); self.ids = sorted(rows)
        for f in ('report.py', 'rule.json', 'TEST.head.md'): shutil.copy(os.path.join(report.HERE, f), self.dir)
        self.write('regions.jsonl', rows.values()); open(self.path('split.json'), 'w').write(json.dumps(lock)); self.run = {n: [{'rid': r, **A[r][n]} for r in rows] for n in ('old', 'new')}
        for n in ('old', 'new'): open(self.path(n + '.json'), 'w').write('x' * 1000)
    def path(self, name): return os.path.join(self.dir, name)
    def write(self, name, rows): open(self.path(name), 'w').write(''.join(json.dumps(r) + '\n' for r in rows))
    def call(self, *a): return subprocess.run([sys.executable, '-B', self.path('report.py'), *a], capture_output=True, text=True)
    def store(self, old, new, weights=('old.json', 'new.json')):
        self.write('old.jsonl', old); self.write('new.jsonl', new); return self.call('--store', self.path('old.jsonl'), self.path('new.jsonl'), *map(self.path, weights))
    def kept(self): return open(self.path('answers.jsonl'), 'rb').read()
    def refused(self, *a, **k):
        before, files = self.kept(), sorted(os.listdir(self.dir)); r = self.store(*a, **k); self.assertNotEqual(r.returncode, 0, r.stdout); self.assertEqual(self.kept(), before); self.assertEqual(sorted(os.listdir(self.dir)), files); return r.stderr
    def test_a_complete_pair_is_stored_and_read_back(self):
        r = self.store(self.run['old'], self.run['new'][::-1]); self.assertEqual(r.returncode, 0, r.stderr); self.assertEqual(len(self.kept().splitlines()), 19); self.assertEqual(self.call().returncode, 0); self.assertEqual(self.call('--check').returncode, 0)
        self.assertFalse(json.load(open(self.path('test.json')))['gate']['candidate passes'])
    def test_a_repeated_answer_cannot_turn_a_rejection_into_a_pass(self):
        """QA's case: a second row for the Kuwait region, "unsure" after "crack". Both orders and both sides are refused, and the old file stays as it was."""
        self.assertEqual(self.store(self.run['old'], self.run['new']).returncode, 0); again = {**self.run['new'][0], 'tag': 'unsure'}
        for old, new in [(self.run['old'], self.run['new'] + [again]), (self.run['old'], [again] + self.run['new']), (self.run['old'] + [again], self.run['new']), (self.run['old'], self.run['new'] + [self.run['new'][0]])]: self.assertIn('r0', self.refused(old, new))
    def test_a_missing_extra_or_empty_answer_keeps_the_old_file(self):
        self.assertEqual(self.store(self.run['old'], self.run['new']).returncode, 0); o, n = self.run['old'], self.run['new']; extra = {'rid': 'r99', 'tag': 'peel', 'ms': 100}
        for old, new, name in [(o, n[:-1], 'r17'), (o[:-1], n, 'r17'), (o[:-1], n[:-1], 'r17'), (o, n + [extra], 'r99'), (o + [extra], n + [extra], 'r99'), (o, [{**n[0], 'tag': None}] + n[1:], 'r0'), (o, [{'tag': 'peel', 'ms': 1}] + n[1:], 'r0'), ([], [], 'r0')]: self.assertIn(name, self.refused(old, new))
    def test_missing_weights_keep_the_old_file(self):
        self.assertEqual(self.store(self.run['old'], self.run['new']).returncode, 0)
        for w in [(), ('old.json',), ('old.json', 'none.json')]: self.refused(self.run['old'], self.run['new'], weights=w)
    def test_a_stored_file_with_a_repeated_or_missing_row_is_not_scored(self):
        self.assertEqual(self.store(self.run['old'], self.run['new']).returncode, 0); self.assertEqual(self.call().returncode, 0); good = self.kept().decode().splitlines(True); page = open(self.path('test.json')).read()
        for lines in [good + [good[1]], good[:1] + [good[1].replace('crack', 'unsure')] + good[1:], good[:-1], good[1:], []]:
            open(self.path('answers.jsonl'), 'w').write(''.join(lines))
            for a in ([], ['--check']): self.assertNotEqual(self.call(*a).returncode, 0); self.assertEqual(open(self.path('test.json')).read(), page)
    def test_an_answer_the_app_cannot_give_is_refused(self):
        """QA's case: "crack " with a space at the end, or spaces only, was not a known defect name, so it counted as right on the sound Kuwait wall."""
        self.assertEqual(self.store(self.run['old'], self.run['new']).returncode, 0); self.assertEqual(self.call().returncode, 0); good = self.kept().decode(); page = open(self.path('test.json')).read(); self.assertFalse(json.loads(page)['gate']['candidate passes'])
        for tag in ['crack ', ' crack', '   ', '', 'Crack', 'crack\n', 'crаck', 'crack\u200b', 'cracks', 'sound', 'error', None, 3, ['crack']]:
            bad = [{**self.run['new'][0], 'tag': tag}] + self.run['new'][1:]; self.assertIn('r0', self.refused(self.run['old'], bad)); self.assertIn('r0', self.refused(bad, self.run['new']))
            open(self.path('answers.jsonl'), 'w').write(good.replace('"new": {"tag": "crack"', '"new": {"tag": ' + json.dumps(tag), 1)); self.assertNotEqual(self.kept().decode(), good)
            for a in ([], ['--check']): self.assertNotEqual(self.call(*a).returncode, 0, tag); self.assertEqual(open(self.path('test.json')).read(), page)
            open(self.path('answers.jsonl'), 'w').write(good)
    def test_every_answer_of_the_app_is_accepted(self):
        """Materials, fixtures and the three ways to hold back are true answers of the app. The list is the app's own."""
        app = os.path.join(report.HERE, '../../../public/vision/field-v3.json'); self.assertEqual(set(report.TAGS), set(json.load(open(app, encoding='utf-8'))['labels']) | {'unsure', 'conflict', 'retake'})
        for tag in sorted(report.TAGS): r = self.store(self.run['old'], [{**self.run['new'][0], 'tag': tag}] + self.run['new'][1:]); self.assertEqual(r.returncode, 0, (tag, r.stderr)); self.assertEqual(self.call().returncode, 0, tag); self.assertEqual(self.call('--check').returncode, 0, tag)
    def test_a_changed_region_list_is_not_scored(self):
        """The same mistake one file further: a repeated region row, or a class, country or source that nobody knows."""
        self.assertEqual(self.store(self.run['old'], self.run['new']).returncode, 0); self.assertEqual(self.call().returncode, 0); rows = [json.loads(l) for l in open(self.path('regions.jsonl'))]; page = open(self.path('test.json')).read()
        for name, bad in {'repeated': rows + [{**rows[0], 'country': 'Qatar'}], 'missing': rows[1:], 'class': [{**rows[0], 'family': 'sound '}] + rows[1:], 'country': [{**rows[0], 'country': 'Kuwait '}] + rows[1:], 'no country': [{**rows[0], 'country': ''}] + rows[1:], 'source': [{**rows[0], 'found': 'word'}] + rows[1:]}.items():
            self.write('regions.jsonl', bad)
            for a in ([], ['--check']): r = self.call(*a); self.assertNotEqual(r.returncode, 0, name); self.assertIn('r0', r.stderr, name); self.assertEqual(open(self.path('test.json')).read(), page)

class Sources(unittest.TestCase):
    def one(self, family, found): return check_split.sources([{'rid': 'x', 'family': family, 'found': found}])
    def test_words(self): s = self.one('peel', 'words'); self.assertEqual((s['unknown'], s['world_search'], s['model_ranked']), ([], [], []))
    def test_country_is_named_as_ranked_by_a_model(self): s = self.one('peel', 'country'); self.assertEqual((s['unknown'], s['world_search'], s['model_ranked']), ([], [], ['x']))
    def test_clip_surface_breaks_the_rule_and_a_guard_class_does_not(self): self.assertEqual((self.one('peel', 'clip')['world_search'], self.one('glass', 'clip')['world_search']), (['x'], []))
    def test_unknown_or_missing_source_breaks_the_rule(self): self.assertEqual((self.one('peel', 'somewhere')['unknown'], self.one('glass', None)['unknown']), (['x'], ['x']))
    def test_the_locked_test_side(self):
        rows, _ = check_split.S.load(); side = report.json.load(open(os.path.join(report.HERE, 'split.json')))['regions']; s = check_split.sources([r for r in rows if side.get(r['rid']) == 'test'])
        self.assertEqual((s['count']['words'], s['count']['country'], s['unknown'], s['world_search']), (182, 46, [], []))

if __name__ == '__main__': unittest.main(warnings='ignore')
