# Run 1: the locked test, read once on 23 December 2026

Old = the shipped `public/vision/field10.json`. New = the frozen candidate `field10-run1.json`, pushed in e12ef79 before this test.
Printed by `report.py`. Both runs were made at the same time in Chromium through `Vision.inspect` of the app. Every answer is in `test.json`.
Percentages appear only for 20 or more regions from 8 or more independent groups.

**Strict, by class**

| | regions / groups | right, old | right, new | won, lost | wrong name | abstained | other tag |
| --- | --- | --- | --- | --- | --- | --- | --- |
| peel | 53 / 46 | 37 (70 %) | 40 (75 %) | +3 −0 | 11 → 13 | 5 → 0 | 0 → 0 |
| crack | 40 / 31 | 23 (58 %) | 21 (52 %) | +1 −3 | 12 → 13 | 5 → 6 | 0 → 0 |
| damp | 37 / 29 | 23 (62 %) | 22 (59 %) | +3 −4 | 10 → 12 | 4 → 3 | 0 → 0 |
| spall | 26 / 22 | 11 (42 %) | 12 (46 %) | +1 −0 | 14 → 11 | 1 → 3 | 0 → 0 |
| sound | 72 / 53 | 2 (3 %) | 2 (3 %) | +0 −0 | 26 → 10 | 44 → 60 | 0 → 0 |
| corrosion | 19 / 16 | 12 | 12 | +0 −0 | 3 → 3 | 4 → 4 | 0 → 0 |
| asphalt | 10 / 10 | 10 | 10 | +0 −0 | 0 → 0 | 0 → 0 | 0 → 0 |
| brokenTile | 3 / 2 | 3 | 3 | +0 −0 | 0 → 0 | 0 → 0 | 0 → 0 |
| burn | 4 / 4 | 0 | 0 | +0 −0 | 4 → 4 | 0 → 0 | 0 → 0 |
| ceiling | 3 / 3 | 2 | 2 | +0 −0 | 1 → 1 | 0 → 0 | 0 → 0 |
| glass | 12 / 12 | 12 | 12 | +0 −0 | 0 → 0 | 0 → 0 | 0 → 0 |
| pond | 5 / 5 | 5 | 5 | +0 −0 | 0 → 0 | 0 → 0 | 0 → 0 |

**Strict, by country, all classes together**

| | regions / groups | right, old | right, new | won, lost | wrong name | abstained | other tag |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Bahrain | 1 / 1 | 0 | 0 | +0 −0 | 1 → 1 | 0 → 0 | 0 → 0 |
| Kuwait | 4 / 2 | 1 | 1 | +0 −0 | 3 → 1 | 0 → 2 | 0 → 0 |
| Oman | 3 / 3 | 0 | 0 | +0 −0 | 0 → 0 | 3 → 3 | 0 → 0 |
| Qatar | 16 / 3 | 2 | 3 | +1 −0 | 11 → 8 | 3 → 5 | 0 → 0 |
| Saudi Arabia | 2 / 2 | 1 | 1 | +0 −0 | 0 → 0 | 1 → 1 | 0 → 0 |
| United Arab Emirates | 21 / 9 | 0 (0 %) | 3 (14 %) | +3 −0 | 7 → 3 | 14 → 15 | 0 → 0 |
| world | 237 / 187 | 136 (57 %) | 133 (56 %) | +4 −7 | 59 → 54 | 42 → 50 | 0 → 0 |
| Gulf together | 47 / 20 | 4 (9 %) | 8 (17 %) | +4 −0 | 22 → 13 | 21 → 26 | 0 → 0 |

**Strict, Gulf by country and class**

| | regions / groups | right, old | right, new | won, lost | wrong name | abstained | other tag |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Bahrain spall | 1 / 1 | 0 | 0 | +0 −0 | 1 → 1 | 0 → 0 | 0 → 0 |
| Kuwait peel | 1 / 1 | 1 | 1 | +0 −0 | 0 → 0 | 0 → 0 | 0 → 0 |
| Kuwait sound | 3 / 1 | 0 | 0 | +0 −0 | 3 → 1 | 0 → 2 | 0 → 0 |
| Oman sound | 2 / 2 | 0 | 0 | +0 −0 | 0 → 0 | 2 → 2 | 0 → 0 |
| Oman corrosion | 1 / 1 | 0 | 0 | +0 −0 | 0 → 0 | 1 → 1 | 0 → 0 |
| Qatar crack | 5 / 1 | 2 | 2 | +0 −0 | 3 → 2 | 0 → 1 | 0 → 0 |
| Qatar damp | 1 / 1 | 0 | 0 | +0 −0 | 1 → 1 | 0 → 0 | 0 → 0 |
| Qatar spall | 5 / 1 | 0 | 1 | +1 −0 | 5 → 3 | 0 → 1 | 0 → 0 |
| Qatar sound | 5 / 2 | 0 | 0 | +0 −0 | 2 → 2 | 3 → 3 | 0 → 0 |
| Saudi Arabia sound | 2 / 2 | 1 | 1 | +0 −0 | 0 → 0 | 1 → 1 | 0 → 0 |
| United Arab Emirates damp | 3 / 1 | 0 | 3 | +3 −0 | 0 → 0 | 3 → 0 | 0 → 0 |
| United Arab Emirates sound | 18 / 9 | 0 | 0 | +0 −0 | 7 → 3 | 11 → 15 | 0 → 0 |

**Lenient, peel and spall accepted for each other. Never used for a decision**

| | regions / groups | right, old | right, new | won, lost | wrong name | abstained | other tag |
| --- | --- | --- | --- | --- | --- | --- | --- |
| peel | 53 / 46 | 39 (74 %) | 42 (79 %) | +3 −0 | 9 → 11 | 5 → 0 | 0 → 0 |
| spall | 26 / 22 | 14 (54 %) | 13 (50 %) | +0 −1 | 11 → 10 | 1 → 3 | 0 → 0 |

**What the app answered**

| marked by eye | old | new |
| --- | --- | --- |
| peel | peel 37, unsure 5, spall 2, corrosion 2, honeycomb 2, efflorescence 2, glass 1, ceiling 1, mold 1 | peel 40, honeycomb 4, spall 2, efflorescence 2, glass 1, corrosion 1, ceiling 1, mold 1, stain 1 |
| crack | crack 23, unsure 5, spall 3, brokenTile 3, asphalt 2, honeycomb 2, mold 1, efflorescence 1 | crack 21, unsure 6, peel 3, spall 3, brokenTile 3, asphalt 2, mold 1, honeycomb 1 |
| damp | efflorescence 13, stain 7, spall 5, unsure 4, mold 3, burn 1, peel 1, honeycomb 1, ceiling 1, crack 1 | efflorescence 15, spall 5, stain 4, unsure 3, mold 3, peel 2, crack 2, burn 1, honeycomb 1, ceiling 1 |
| spall | spall 11, honeycomb 9, peel 3, efflorescence 2, unsure 1 | spall 12, honeycomb 7, efflorescence 3, unsure 3, peel 1 |
| sound | unsure 44, honeycomb 11, brokenTile 4, efflorescence 3, burn 3, crack 2, other 2, peel 1, spall 1, stain 1 | unsure 60, honeycomb 4, burn 3, other 2, spall 1, peel 1, brokenTile 1 |
| corrosion | corrosion 12, unsure 4, peel 2, mold 1 | corrosion 12, unsure 4, peel 1, mold 1, honeycomb 1 |
| asphalt | asphalt 10 | asphalt 10 |
| brokenTile | brokenTile 3 | brokenTile 3 |
| burn | ceiling 3, peel 1 | ceiling 3, peel 1 |
| ceiling | ceiling 2, spall 1 | ceiling 2, spall 1 |
| glass | glass 12 | glass 12 |
| pond | pond 5 | pond 5 |

**A constant answer, same strict table, of 284 regions**

| answer | right | false alarms on sound |
| --- | --- | --- |
| old | 140 | 26 |
| new | 141 | 10 |
| other | 72 | 0 |
| peel | 53 | 72 |
| crack | 40 | 72 |
| efflorescence | 37 | 72 |

time {'old': {'median': 1145.5, 'p90': 2102, 'photos': 284}, 'new': {'median': 884.5, 'p90': 2087, 'photos': 284}} reduced or incomplete {'old': 1, 'new': 1} retake {'old': 0, 'new': 0} {'file': 'field10.json', 'bytes': 320772, 'sha256': '2faaae2071f7c1d345d6e3fbbefd692cc4c95eb5ee7dc61ace1c801f63348c70'} {'file': 'field10-run1.json', 'bytes': 320467, 'sha256': 'ffa1b1f3c2c142211e58dc301874752a3cafaa06558f2da4930526658dd8de1b'}

**Gate from rule.json**

- NO: peel: more right and McNemar below 0.05
- NO: no class loses
- NO: no country loses
- yes: false alarms on sound do not rise, total and Gulf
- yes: wrong names do not rise
- yes: time within 5 percent, download within 1 percent
- NO: candidate passes
- lost ground: {'crack': [23, 21], 'damp': [23, 22], 'world': [136, 133]} ; wrong names {'old': 81, 'new': 67}
