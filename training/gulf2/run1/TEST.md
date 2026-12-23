# Run 1: the locked test, read once on 23 December 2026

Old = the shipped `public/vision/field10.json`. New = the frozen candidate `field10-run1.json`, pushed in e12ef79 before this test.
Both were read at the same time in Chromium through `Vision.inspect` of the app. The answers are in `answers.jsonl`. `python3 report.py` prints this page from them, without photos or a model.
Percentages appear only for 20 or more regions from 8 or more independent groups.

Corrected after QA's review of f222aec: the first version of this page did not count an abstention on a sound region as right, although `rule.json` does. No answer, label, split or weight changed. The candidate fails before and after the correction.
Also corrected after QA's review: the time table counted regions and called them photos. It is one timing per region: 284 regions of 283 photos.

**Strict, by class**

On a sound region right means no defect name. An abstention there is both right and counted under abstained. It never says that a building is safe.

| | regions / groups | right, old | right, new | won, lost | wrong name | abstained | other tag |
| --- | --- | --- | --- | --- | --- | --- | --- |
| peel | 53 / 46 | 37 (70 %) | 40 (75 %) | +3 −0 | 11 → 13 | 5 → 0 | 0 → 0 |
| crack | 40 / 31 | 23 (58 %) | 21 (52 %) | +1 −3 | 12 → 13 | 5 → 6 | 0 → 0 |
| damp | 37 / 29 | 23 (62 %) | 22 (59 %) | +3 −4 | 10 → 12 | 4 → 3 | 0 → 0 |
| spall | 26 / 22 | 11 (42 %) | 12 (46 %) | +1 −0 | 14 → 11 | 1 → 3 | 0 → 0 |
| sound | 72 / 53 | 46 (64 %) | 62 (86 %) | +16 −0 | 26 → 10 | 44 → 60 | 0 → 0 |
| corrosion | 19 / 16 | 12 | 12 | +0 −0 | 3 → 3 | 4 → 4 | 0 → 0 |
| asphalt | 10 / 10 | 10 | 10 | +0 −0 | 0 → 0 | 0 → 0 | 0 → 0 |
| brokenTile | 3 / 2 | 3 | 3 | +0 −0 | 0 → 0 | 0 → 0 | 0 → 0 |
| burn | 4 / 4 | 0 | 0 | +0 −0 | 4 → 4 | 0 → 0 | 0 → 0 |
| ceiling | 3 / 3 | 2 | 2 | +0 −0 | 1 → 1 | 0 → 0 | 0 → 0 |
| glass | 12 / 12 | 12 | 12 | +0 −0 | 0 → 0 | 0 → 0 | 0 → 0 |
| pond | 5 / 5 | 5 | 5 | +0 −0 | 0 → 0 | 0 → 0 | 0 → 0 |

**Strict, by country, all classes together**

This is the count that the rule uses.

| | regions / groups | right, old | right, new | won, lost | wrong name | abstained | other tag |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Bahrain | 1 / 1 | 0 | 0 | +0 −0 | 1 → 1 | 0 → 0 | 0 → 0 |
| Kuwait | 4 / 2 | 1 | 3 | +2 −0 | 3 → 1 | 0 → 2 | 0 → 0 |
| Oman | 3 / 3 | 2 | 2 | +0 −0 | 0 → 0 | 3 → 3 | 0 → 0 |
| Qatar | 16 / 3 | 5 | 6 | +1 −0 | 11 → 8 | 3 → 5 | 0 → 0 |
| Saudi Arabia | 2 / 2 | 2 | 2 | +0 −0 | 0 → 0 | 1 → 1 | 0 → 0 |
| United Arab Emirates | 21 / 9 | 11 (52 %) | 18 (86 %) | +7 −0 | 7 → 3 | 14 → 15 | 0 → 0 |
| world | 237 / 187 | 163 (69 %) | 170 (72 %) | +14 −7 | 59 → 54 | 42 → 50 | 0 → 0 |
| Gulf together | 47 / 20 | 21 (45 %) | 31 (66 %) | +10 −0 | 22 → 13 | 21 → 26 | 0 → 0 |

**Defects only, by country**

| | regions / groups | right, old | right, new | won, lost | wrong name | abstained | other tag |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Bahrain | 1 / 1 | 0 | 0 | +0 −0 | 1 → 1 | 0 → 0 | 0 → 0 |
| Kuwait | 1 / 1 | 1 | 1 | +0 −0 | 0 → 0 | 0 → 0 | 0 → 0 |
| Oman | 1 / 1 | 0 | 0 | +0 −0 | 0 → 0 | 1 → 1 | 0 → 0 |
| Qatar | 11 / 1 | 2 | 3 | +1 −0 | 9 → 6 | 0 → 2 | 0 → 0 |
| United Arab Emirates | 3 / 1 | 0 | 3 | +3 −0 | 0 → 0 | 3 → 0 | 0 → 0 |
| world | 195 / 155 | 135 (69 %) | 132 (68 %) | +4 −7 | 45 → 50 | 15 → 13 | 0 → 0 |
| Gulf together | 17 / 5 | 3 | 7 | +4 −0 | 10 → 7 | 4 → 3 | 0 → 0 |

**Sound only, by country**

| | regions / groups | right, old | right, new | won, lost | wrong name | abstained | other tag |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Kuwait | 3 / 1 | 0 | 2 | +2 −0 | 3 → 1 | 0 → 2 | 0 → 0 |
| Oman | 2 / 2 | 2 | 2 | +0 −0 | 0 → 0 | 2 → 2 | 0 → 0 |
| Qatar | 5 / 2 | 3 | 3 | +0 −0 | 2 → 2 | 3 → 3 | 0 → 0 |
| Saudi Arabia | 2 / 2 | 2 | 2 | +0 −0 | 0 → 0 | 1 → 1 | 0 → 0 |
| United Arab Emirates | 18 / 9 | 11 | 15 | +4 −0 | 7 → 3 | 11 → 15 | 0 → 0 |
| world | 42 / 37 | 28 (67 %) | 38 (90 %) | +10 −0 | 14 → 4 | 27 → 37 | 0 → 0 |
| Gulf together | 30 / 16 | 18 (60 %) | 24 (80 %) | +6 −0 | 12 → 6 | 17 → 23 | 0 → 0 |

**Strict, Gulf by country and class**

| | regions / groups | right, old | right, new | won, lost | wrong name | abstained | other tag |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Bahrain spall | 1 / 1 | 0 | 0 | +0 −0 | 1 → 1 | 0 → 0 | 0 → 0 |
| Kuwait peel | 1 / 1 | 1 | 1 | +0 −0 | 0 → 0 | 0 → 0 | 0 → 0 |
| Kuwait sound | 3 / 1 | 0 | 2 | +2 −0 | 3 → 1 | 0 → 2 | 0 → 0 |
| Oman sound | 2 / 2 | 2 | 2 | +0 −0 | 0 → 0 | 2 → 2 | 0 → 0 |
| Oman corrosion | 1 / 1 | 0 | 0 | +0 −0 | 0 → 0 | 1 → 1 | 0 → 0 |
| Qatar crack | 5 / 1 | 2 | 2 | +0 −0 | 3 → 2 | 0 → 1 | 0 → 0 |
| Qatar damp | 1 / 1 | 0 | 0 | +0 −0 | 1 → 1 | 0 → 0 | 0 → 0 |
| Qatar spall | 5 / 1 | 0 | 1 | +1 −0 | 5 → 3 | 0 → 1 | 0 → 0 |
| Qatar sound | 5 / 2 | 3 | 3 | +0 −0 | 2 → 2 | 3 → 3 | 0 → 0 |
| Saudi Arabia sound | 2 / 2 | 2 | 2 | +0 −0 | 0 → 0 | 1 → 1 | 0 → 0 |
| United Arab Emirates damp | 3 / 1 | 0 | 3 | +3 −0 | 0 → 0 | 3 → 0 | 0 → 0 |
| United Arab Emirates sound | 18 / 9 | 11 | 15 | +4 −0 | 7 → 3 | 11 → 15 | 0 → 0 |

**By how the photos were found**

The app uses CLIP features. Photos that a CLIP search ranked are easier for both weights than a blind sample, so those rows compare old with new and state no accuracy for the field.

| | regions / groups | right, old | right, new | won, lost | wrong name | abstained | other tag |
| --- | --- | --- | --- | --- | --- | --- | --- |
| surfaces found by words, no model | 182 / 143 | 119 (65 %) | 126 (69 %) | +14 −7 | 51 → 46 | 39 → 47 | 0 → 0 |
| surfaces found Gulf, ranked by a CLIP search | 46 / 19 | 21 (46 %) | 31 (67 %) | +10 −0 | 22 → 13 | 20 → 25 | 0 → 0 |
| guard classes found Gulf, ranked by a CLIP search | 1 / 1 | 0 | 0 | +0 −0 | 0 → 0 | 1 → 1 | 0 → 0 |
| guard classes found by a CLIP search | 55 / 49 | 44 (80 %) | 44 (80 %) | +0 −0 | 8 → 8 | 3 → 3 | 0 → 0 |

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
| old | 184 | 26 |
| new | 201 | 10 |
| always unsure | 72 | 0 |
| always other | 72 | 0 |
| always peel | 53 | 72 |
| always crack | 40 | 72 |
| always efflorescence | 37 | 72 |

**Time and size**

| | median ms per region | p90 ms per region | timed regions / their photos | reduced or incomplete | retake | bytes | SHA-256 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| old | 1145.5 | 2102 | 284 / 283 | 1 | 0 | 320772 | `2faaae2071f7c1d3…` |
| new | 884.5 | 2087 | 284 / 283 | 1 | 0 | 320467 | `ffa1b1f3c2c14221…` |

**Gate from rule.json**

- NO: peel: more right and McNemar below 0.05
- NO: no class loses
- yes: no country loses
- yes: false alarms on sound do not rise, total and Gulf
- yes: wrong names do not rise
- yes: time rises by less than 5 percent, download by less than 1 percent
- NO: candidate passes
- lost ground: crack 23 → 21, damp 23 → 22
- wrong names: 81 → 67
