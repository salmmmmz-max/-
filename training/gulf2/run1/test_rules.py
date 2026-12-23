#!/usr/bin/env python3
"""Tests for report.py and check_split.py. No photo, no model, standard library only.   python3 test_rules.py"""
import os, sys, unittest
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
        import json
        D = json.loads(json.dumps(report.build())); self.assertEqual(json.load(open(os.path.join(report.HERE, 'test.json'))), D); self.assertEqual(open(os.path.join(report.HERE, 'TEST.md'), encoding='utf-8').read(), report.page(D))
        self.assertEqual((D['class']['sound']['old']['right'], D['class']['sound']['new']['right'], D['gulf']['old']['right'], D['gulf']['new']['right']), (46, 62, 21, 31)); self.assertFalse(D['gate']['candidate passes'])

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
