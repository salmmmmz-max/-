# Gulf walls: the locked test, read once on 23 December 2026

Old = the shipped `public/vision/field10.json`. New = a frozen candidate. Both candidates were pushed before this list was locked, and the lock was pushed before any weight file had answered on a photo of it.
All three weight files were read in Chromium through `Vision.inspect` of the app. The answers are in `answers.run3.jsonl` and `answers.run2.jsonl`. `python3 report_walls.py` prints this page from them, without photos or a model.
Percentages appear only for 20 or more regions from 8 or more independent groups. One group = one iNaturalist observer, all places together.
**This test alone cannot change the app.** It has no honeycombing. `rule.json` has the reasons, and it was written before the test.

Gulf peeling here: 25 regions from 16 groups. The rule asks for 20 from 8: enough.

## Shipped weights against the run-3 candidate

**Strict, by class**

On a sound region right means no defect name. An abstention there is both right and counted under abstained. It never says that a building is safe.

| | regions / groups | right, old | right, new | won, lost | wrong name | abstained | other tag |
| --- | --- | --- | --- | --- | --- | --- | --- |
| peel | 25 / 16 | 11 (44 %) | 9 (36 %) | +0 −2 | 13 → 14 | 1 → 2 | 0 → 0 |
| crack | 26 / 18 | 3 (12 %) | 6 (23 %) | +3 −0 | 17 → 13 | 6 → 7 | 0 → 0 |
| damp | 8 / 6 | 2 | 2 | +0 −0 | 5 → 5 | 1 → 1 | 0 → 0 |
| spall | 5 / 4 | 0 | 0 | +0 −0 | 5 → 3 | 0 → 2 | 0 → 0 |
| sound | 88 / 47 | 37 (42 %) | 49 (56 %) | +14 −2 | 51 → 39 | 37 → 49 | 0 → 0 |
| corrosion | 8 / 7 | 6 | 6 | +0 −0 | 2 → 2 | 0 → 0 | 0 → 0 |

**Strict, by country, all classes together**

This is the count that the rule uses.

| | regions / groups | right, old | right, new | won, lost | wrong name | abstained | other tag |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Bahrain | 14 / 4 | 6 | 7 | +1 −0 | 7 → 5 | 5 → 7 | 0 → 0 |
| Kuwait | 5 / 1 | 3 | 4 | +1 −0 | 2 → 1 | 3 → 4 | 0 → 0 |
| Oman | 52 / 21 | 17 (33 %) | 22 (42 %) | +6 −1 | 30 → 23 | 13 → 20 | 0 → 0 |
| Qatar | 15 / 6 | 9 | 8 | +1 −2 | 6 → 6 | 8 → 9 | 0 → 0 |
| Saudi Arabia | 35 / 15 | 11 (31 %) | 16 (46 %) | +5 −0 | 22 → 17 | 6 → 10 | 0 → 0 |
| United Arab Emirates | 39 / 19 | 13 (33 %) | 15 (38 %) | +3 −1 | 26 → 24 | 10 → 11 | 0 → 0 |
| Gulf together | 160 / 57 | 59 (37 %) | 72 (45 %) | +17 −4 | 93 → 76 | 45 → 61 | 0 → 0 |

**Defects only, by country**

| | regions / groups | right, old | right, new | won, lost | wrong name | abstained | other tag |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Bahrain | 5 / 2 | 2 | 2 | +0 −0 | 2 → 1 | 1 → 2 | 0 → 0 |
| Oman | 29 / 13 | 9 (31 %) | 9 (31 %) | +1 −1 | 15 → 13 | 5 → 7 | 0 → 0 |
| Qatar | 3 / 2 | 1 | 0 | +0 −1 | 2 → 2 | 0 → 1 | 0 → 0 |
| Saudi Arabia | 18 / 8 | 7 | 8 | +1 −0 | 9 → 8 | 2 → 2 | 0 → 0 |
| United Arab Emirates | 17 / 10 | 3 | 4 | +1 −0 | 14 → 13 | 0 → 0 | 0 → 0 |
| Gulf together | 72 / 31 | 22 (31 %) | 23 (32 %) | +3 −2 | 42 → 37 | 8 → 12 | 0 → 0 |

**Sound only, by country**

| | regions / groups | right, old | right, new | won, lost | wrong name | abstained | other tag |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Bahrain | 9 / 3 | 4 | 5 | +1 −0 | 5 → 4 | 4 → 5 | 0 → 0 |
| Kuwait | 5 / 1 | 3 | 4 | +1 −0 | 2 → 1 | 3 → 4 | 0 → 0 |
| Oman | 23 / 16 | 8 (35 %) | 13 (57 %) | +5 −0 | 15 → 10 | 8 → 13 | 0 → 0 |
| Qatar | 12 / 6 | 8 | 8 | +1 −1 | 4 → 4 | 8 → 8 | 0 → 0 |
| Saudi Arabia | 17 / 10 | 4 | 8 | +4 −0 | 13 → 9 | 4 → 8 | 0 → 0 |
| United Arab Emirates | 22 / 15 | 10 (45 %) | 11 (50 %) | +2 −1 | 12 → 11 | 10 → 11 | 0 → 0 |
| Gulf together | 88 / 47 | 37 (42 %) | 49 (56 %) | +14 −2 | 51 → 39 | 37 → 49 | 0 → 0 |

**Strict, Gulf by country and class**

| | regions / groups | right, old | right, new | won, lost | wrong name | abstained | other tag |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Bahrain peel | 1 / 1 | 1 | 1 | +0 −0 | 0 → 0 | 0 → 0 | 0 → 0 |
| Bahrain crack | 2 / 2 | 0 | 0 | +0 −0 | 1 → 1 | 1 → 1 | 0 → 0 |
| Bahrain spall | 1 / 1 | 0 | 0 | +0 −0 | 1 → 0 | 0 → 1 | 0 → 0 |
| Bahrain sound | 9 / 3 | 4 | 5 | +1 −0 | 5 → 4 | 4 → 5 | 0 → 0 |
| Bahrain corrosion | 1 / 1 | 1 | 1 | +0 −0 | 0 → 0 | 0 → 0 | 0 → 0 |
| Kuwait sound | 5 / 1 | 3 | 4 | +1 −0 | 2 → 1 | 3 → 4 | 0 → 0 |
| Oman peel | 13 / 6 | 6 | 5 | +0 −1 | 6 → 6 | 1 → 2 | 0 → 0 |
| Oman crack | 10 / 8 | 1 | 2 | +1 −0 | 6 → 5 | 3 → 3 | 0 → 0 |
| Oman damp | 3 / 2 | 0 | 0 | +0 −0 | 2 → 2 | 1 → 1 | 0 → 0 |
| Oman spall | 1 / 1 | 0 | 0 | +0 −0 | 1 → 0 | 0 → 1 | 0 → 0 |
| Oman sound | 23 / 16 | 8 (35 %) | 13 (57 %) | +5 −0 | 15 → 10 | 8 → 13 | 0 → 0 |
| Oman corrosion | 2 / 2 | 2 | 2 | +0 −0 | 0 → 0 | 0 → 0 | 0 → 0 |
| Qatar peel | 1 / 1 | 1 | 0 | +0 −1 | 0 → 1 | 0 → 0 | 0 → 0 |
| Qatar crack | 1 / 1 | 0 | 0 | +0 −0 | 1 → 0 | 0 → 1 | 0 → 0 |
| Qatar spall | 1 / 1 | 0 | 0 | +0 −0 | 1 → 1 | 0 → 0 | 0 → 0 |
| Qatar sound | 12 / 6 | 8 | 8 | +1 −1 | 4 → 4 | 8 → 8 | 0 → 0 |
| Saudi Arabia peel | 4 / 3 | 1 | 1 | +0 −0 | 3 → 3 | 0 → 0 | 0 → 0 |
| Saudi Arabia crack | 8 / 6 | 2 | 3 | +1 −0 | 4 → 3 | 2 → 2 | 0 → 0 |
| Saudi Arabia damp | 3 / 3 | 2 | 2 | +0 −0 | 1 → 1 | 0 → 0 | 0 → 0 |
| Saudi Arabia spall | 1 / 1 | 0 | 0 | +0 −0 | 1 → 1 | 0 → 0 | 0 → 0 |
| Saudi Arabia sound | 17 / 10 | 4 | 8 | +4 −0 | 13 → 9 | 4 → 8 | 0 → 0 |
| Saudi Arabia corrosion | 2 / 2 | 2 | 2 | +0 −0 | 0 → 0 | 0 → 0 | 0 → 0 |
| United Arab Emirates peel | 6 / 5 | 2 | 2 | +0 −0 | 4 → 4 | 0 → 0 | 0 → 0 |
| United Arab Emirates crack | 5 / 4 | 0 | 1 | +1 −0 | 5 → 4 | 0 → 0 | 0 → 0 |
| United Arab Emirates damp | 2 / 1 | 0 | 0 | +0 −0 | 2 → 2 | 0 → 0 | 0 → 0 |
| United Arab Emirates spall | 1 / 1 | 0 | 0 | +0 −0 | 1 → 1 | 0 → 0 | 0 → 0 |
| United Arab Emirates sound | 22 / 15 | 10 (45 %) | 11 (50 %) | +2 −1 | 12 → 11 | 10 → 11 | 0 → 0 |
| United Arab Emirates corrosion | 3 / 3 | 1 | 1 | +0 −0 | 2 → 2 | 0 → 0 | 0 → 0 |

**By how the photos were found**

The app uses CLIP features. Photos that a CLIP search ranked are easier for both weights than a blind sample, so those rows compare old with new and state no accuracy for the field.

| | regions / groups | right, old | right, new | won, lost | wrong name | abstained | other tag |
| --- | --- | --- | --- | --- | --- | --- | --- |
| surfaces found by a random draw of walls | 74 / 49 | 24 (32 %) | 36 (49 %) | +13 −1 | 48 → 36 | 24 → 36 | 0 → 0 |
| surfaces found by looking through every wall of Qatar, Kuwait and Bahrain | 26 / 8 | 15 (58 %) | 14 (54 %) | +1 −2 | 10 → 9 | 14 → 16 | 0 → 0 |
| surfaces found by a CLIP search for defects | 52 / 23 | 14 (27 %) | 16 (31 %) | +3 −1 | 33 → 29 | 7 → 9 | 0 → 0 |
| guard classes found by a random draw of walls | 1 / 1 | 0 | 0 | +0 −0 | 1 → 1 | 0 → 0 | 0 → 0 |
| guard classes found by looking through every wall of Qatar, Kuwait and Bahrain | 1 / 1 | 1 | 1 | +0 −0 | 0 → 0 | 0 → 0 | 0 → 0 |
| guard classes found by a CLIP search for defects | 6 / 6 | 5 | 5 | +0 −0 | 1 → 1 | 0 → 0 | 0 → 0 |

**Lenient, peel and spall accepted for each other. Never used for a decision**

| | regions / groups | right, old | right, new | won, lost | wrong name | abstained | other tag |
| --- | --- | --- | --- | --- | --- | --- | --- |
| peel | 25 / 16 | 12 (48 %) | 10 (40 %) | +0 −2 | 12 → 13 | 1 → 2 | 0 → 0 |
| spall | 5 / 4 | 1 | 0 | +0 −1 | 4 → 3 | 0 → 2 | 0 → 0 |

**What the app answered**

| marked by eye | old | new |
| --- | --- | --- |
| peel | peel 11, honeycomb 3, corrosion 3, efflorescence 2, asphalt 1, glass 1, pond 1, spall 1, unsure 1, crack 1 | peel 9, honeycomb 3, corrosion 3, efflorescence 2, crack 2, unsure 2, asphalt 1, glass 1, pond 1, spall 1 |
| crack | peel 7, unsure 6, burn 3, crack 3, efflorescence 3, brokenTile 2, honeycomb 1, spall 1 | unsure 7, crack 6, burn 3, peel 3, brokenTile 2, efflorescence 2, corrosion 1, honeycomb 1, spall 1 |
| damp | honeycomb 3, mold 1, glass 1, pond 1, stain 1, unsure 1 | honeycomb 3, mold 1, glass 1, pond 1, stain 1, unsure 1 |
| spall | honeycomb 4, peel 1 | unsure 2, honeycomb 2, crack 1 |
| sound | unsure 37, burn 25, honeycomb 6, peel 6, efflorescence 5, brokenTile 4, corrosion 2, crack 2, glass 1 | unsure 49, burn 25, crack 4, efflorescence 2, peel 2, honeycomb 2, corrosion 1, brokenTile 1, glass 1, stain 1 |
| corrosion | corrosion 6, honeycomb 1, spall 1 | corrosion 6, honeycomb 1, spall 1 |

**A constant answer, same strict table, of 160 regions**

| answer | right | false alarms on sound |
| --- | --- | --- |
| old | 59 | 51 |
| new | 72 | 39 |
| always unsure | 88 | 0 |
| always other | 88 | 0 |
| always crack | 26 | 88 |
| always peel | 25 | 88 |
| always corrosion | 8 | 88 |

**Time and size**

| | median ms per region | p90 ms per region | timed regions / their photos | reduced or incomplete | retake | bytes | SHA-256 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| old | 2920.0 | 5150 | 160 / 160 | 1 | 0 | 320772 | `2faaae2071f7c1d3…` |
| new | 2632.0 | 4752 | 160 / 160 | 1 | 0 | 320427 | `06846d6068975f8e…` |

**Gate from rule.json**

- NO: peel: more right and McNemar below 0.05
- NO: no class loses
- NO: no country loses
- yes: false alarms on sound do not rise, total and Gulf
- yes: wrong names do not rise
- yes: time rises by less than 5 percent, download by less than 1 percent
- NO: candidate passes
- lost ground: peel 11 → 9, Qatar 9 → 8
- wrong names: 93 → 76

**False alarms on sound walls, by how the wall was chosen.** The draw is the fair sample.

| chosen | sound regions / observers | old | new |
| --- | --- | --- | --- |
| draw | 63 / 44 | 41 | 29 |
| census | 21 / 8 | 8 | 8 |
| search | 4 / 3 | 2 | 2 |

**Looked at after the test, it decided nothing.** Many crops hold part of the animal that the photo was taken for. The app often calls that dark shape on a wall a burn. A site photo rarely has one, so the count for all sound walls is too high for the field. `after_test.json` has the list.

| sound regions | regions / observers | false alarms, old | new | of these burn, old | new |
| --- | --- | --- | --- | --- | --- |
| wall only | 37 / 26 | 15 | 6 | 1 | 1 |
| an animal, plant or object is in the marked area | 51 / 32 | 36 | 33 | 24 | 24 |

## The same walls with the run-2 candidate, for comparison only

**Strict, by class**

On a sound region right means no defect name. An abstention there is both right and counted under abstained. It never says that a building is safe.

| | regions / groups | right, old | right, new | won, lost | wrong name | abstained | other tag |
| --- | --- | --- | --- | --- | --- | --- | --- |
| peel | 25 / 16 | 11 (44 %) | 9 (36 %) | +0 −2 | 13 → 13 | 1 → 3 | 0 → 0 |
| crack | 26 / 18 | 3 (12 %) | 5 (19 %) | +2 −0 | 17 → 12 | 6 → 9 | 0 → 0 |
| damp | 8 / 6 | 2 | 2 | +0 −0 | 5 → 5 | 1 → 1 | 0 → 0 |
| spall | 5 / 4 | 0 | 0 | +0 −0 | 5 → 2 | 0 → 3 | 0 → 0 |
| sound | 88 / 47 | 37 (42 %) | 52 (59 %) | +15 −0 | 51 → 36 | 37 → 52 | 0 → 0 |
| corrosion | 8 / 7 | 6 | 6 | +0 −0 | 2 → 2 | 0 → 0 | 0 → 0 |

**Strict, by country, all classes together**

This is the count that the rule uses.

| | regions / groups | right, old | right, new | won, lost | wrong name | abstained | other tag |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Bahrain | 14 / 4 | 6 | 7 | +1 −0 | 7 → 4 | 5 → 8 | 0 → 0 |
| Kuwait | 5 / 1 | 3 | 4 | +1 −0 | 2 → 1 | 3 → 4 | 0 → 0 |
| Oman | 52 / 21 | 17 (33 %) | 23 (44 %) | +7 −1 | 30 → 21 | 13 → 22 | 0 → 0 |
| Qatar | 15 / 6 | 9 | 10 | +1 −0 | 6 → 3 | 8 → 11 | 0 → 0 |
| Saudi Arabia | 35 / 15 | 11 (31 %) | 16 (46 %) | +5 −0 | 22 → 16 | 6 → 11 | 0 → 0 |
| United Arab Emirates | 39 / 19 | 13 (33 %) | 14 (36 %) | +2 −1 | 26 → 25 | 10 → 12 | 0 → 0 |
| Gulf together | 160 / 57 | 59 (37 %) | 74 (46 %) | +17 −2 | 93 → 70 | 45 → 68 | 0 → 0 |

**Defects only, by country**

| | regions / groups | right, old | right, new | won, lost | wrong name | abstained | other tag |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Bahrain | 5 / 2 | 2 | 2 | +0 −0 | 2 → 0 | 1 → 3 | 0 → 0 |
| Oman | 29 / 13 | 9 (31 %) | 9 (31 %) | +1 −1 | 15 → 12 | 5 → 8 | 0 → 0 |
| Qatar | 3 / 2 | 1 | 1 | +0 −0 | 2 → 0 | 0 → 2 | 0 → 0 |
| Saudi Arabia | 18 / 8 | 7 | 8 | +1 −0 | 9 → 7 | 2 → 3 | 0 → 0 |
| United Arab Emirates | 17 / 10 | 3 | 2 | +0 −1 | 14 → 15 | 0 → 0 | 0 → 0 |
| Gulf together | 72 / 31 | 22 (31 %) | 22 (31 %) | +2 −2 | 42 → 34 | 8 → 16 | 0 → 0 |

**Sound only, by country**

| | regions / groups | right, old | right, new | won, lost | wrong name | abstained | other tag |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Bahrain | 9 / 3 | 4 | 5 | +1 −0 | 5 → 4 | 4 → 5 | 0 → 0 |
| Kuwait | 5 / 1 | 3 | 4 | +1 −0 | 2 → 1 | 3 → 4 | 0 → 0 |
| Oman | 23 / 16 | 8 (35 %) | 14 (61 %) | +6 −0 | 15 → 9 | 8 → 14 | 0 → 0 |
| Qatar | 12 / 6 | 8 | 9 | +1 −0 | 4 → 3 | 8 → 9 | 0 → 0 |
| Saudi Arabia | 17 / 10 | 4 | 8 | +4 −0 | 13 → 9 | 4 → 8 | 0 → 0 |
| United Arab Emirates | 22 / 15 | 10 (45 %) | 12 (55 %) | +2 −0 | 12 → 10 | 10 → 12 | 0 → 0 |
| Gulf together | 88 / 47 | 37 (42 %) | 52 (59 %) | +15 −0 | 51 → 36 | 37 → 52 | 0 → 0 |

**Strict, Gulf by country and class**

| | regions / groups | right, old | right, new | won, lost | wrong name | abstained | other tag |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Bahrain peel | 1 / 1 | 1 | 1 | +0 −0 | 0 → 0 | 0 → 0 | 0 → 0 |
| Bahrain crack | 2 / 2 | 0 | 0 | +0 −0 | 1 → 0 | 1 → 2 | 0 → 0 |
| Bahrain spall | 1 / 1 | 0 | 0 | +0 −0 | 1 → 0 | 0 → 1 | 0 → 0 |
| Bahrain sound | 9 / 3 | 4 | 5 | +1 −0 | 5 → 4 | 4 → 5 | 0 → 0 |
| Bahrain corrosion | 1 / 1 | 1 | 1 | +0 −0 | 0 → 0 | 0 → 0 | 0 → 0 |
| Kuwait sound | 5 / 1 | 3 | 4 | +1 −0 | 2 → 1 | 3 → 4 | 0 → 0 |
| Oman peel | 13 / 6 | 6 | 5 | +0 −1 | 6 → 5 | 1 → 3 | 0 → 0 |
| Oman crack | 10 / 8 | 1 | 2 | +1 −0 | 6 → 5 | 3 → 3 | 0 → 0 |
| Oman damp | 3 / 2 | 0 | 0 | +0 −0 | 2 → 2 | 1 → 1 | 0 → 0 |
| Oman spall | 1 / 1 | 0 | 0 | +0 −0 | 1 → 0 | 0 → 1 | 0 → 0 |
| Oman sound | 23 / 16 | 8 (35 %) | 14 (61 %) | +6 −0 | 15 → 9 | 8 → 14 | 0 → 0 |
| Oman corrosion | 2 / 2 | 2 | 2 | +0 −0 | 0 → 0 | 0 → 0 | 0 → 0 |
| Qatar peel | 1 / 1 | 1 | 1 | +0 −0 | 0 → 0 | 0 → 0 | 0 → 0 |
| Qatar crack | 1 / 1 | 0 | 0 | +0 −0 | 1 → 0 | 0 → 1 | 0 → 0 |
| Qatar spall | 1 / 1 | 0 | 0 | +0 −0 | 1 → 0 | 0 → 1 | 0 → 0 |
| Qatar sound | 12 / 6 | 8 | 9 | +1 −0 | 4 → 3 | 8 → 9 | 0 → 0 |
| Saudi Arabia peel | 4 / 3 | 1 | 1 | +0 −0 | 3 → 3 | 0 → 0 | 0 → 0 |
| Saudi Arabia crack | 8 / 6 | 2 | 3 | +1 −0 | 4 → 2 | 2 → 3 | 0 → 0 |
| Saudi Arabia damp | 3 / 3 | 2 | 2 | +0 −0 | 1 → 1 | 0 → 0 | 0 → 0 |
| Saudi Arabia spall | 1 / 1 | 0 | 0 | +0 −0 | 1 → 1 | 0 → 0 | 0 → 0 |
| Saudi Arabia sound | 17 / 10 | 4 | 8 | +4 −0 | 13 → 9 | 4 → 8 | 0 → 0 |
| Saudi Arabia corrosion | 2 / 2 | 2 | 2 | +0 −0 | 0 → 0 | 0 → 0 | 0 → 0 |
| United Arab Emirates peel | 6 / 5 | 2 | 1 | +0 −1 | 4 → 5 | 0 → 0 | 0 → 0 |
| United Arab Emirates crack | 5 / 4 | 0 | 0 | +0 −0 | 5 → 5 | 0 → 0 | 0 → 0 |
| United Arab Emirates damp | 2 / 1 | 0 | 0 | +0 −0 | 2 → 2 | 0 → 0 | 0 → 0 |
| United Arab Emirates spall | 1 / 1 | 0 | 0 | +0 −0 | 1 → 1 | 0 → 0 | 0 → 0 |
| United Arab Emirates sound | 22 / 15 | 10 (45 %) | 12 (55 %) | +2 −0 | 12 → 10 | 10 → 12 | 0 → 0 |
| United Arab Emirates corrosion | 3 / 3 | 1 | 1 | +0 −0 | 2 → 2 | 0 → 0 | 0 → 0 |

**By how the photos were found**

The app uses CLIP features. Photos that a CLIP search ranked are easier for both weights than a blind sample, so those rows compare old with new and state no accuracy for the field.

| | regions / groups | right, old | right, new | won, lost | wrong name | abstained | other tag |
| --- | --- | --- | --- | --- | --- | --- | --- |
| surfaces found by a random draw of walls | 74 / 49 | 24 (32 %) | 38 (51 %) | +14 −0 | 48 → 33 | 24 → 39 | 0 → 0 |
| surfaces found by looking through every wall of Qatar, Kuwait and Bahrain | 26 / 8 | 15 (58 %) | 16 (62 %) | +1 −0 | 10 → 7 | 14 → 17 | 0 → 0 |
| surfaces found by a CLIP search for defects | 52 / 23 | 14 (27 %) | 14 (27 %) | +2 −2 | 33 → 28 | 7 → 12 | 0 → 0 |
| guard classes found by a random draw of walls | 1 / 1 | 0 | 0 | +0 −0 | 1 → 1 | 0 → 0 | 0 → 0 |
| guard classes found by looking through every wall of Qatar, Kuwait and Bahrain | 1 / 1 | 1 | 1 | +0 −0 | 0 → 0 | 0 → 0 | 0 → 0 |
| guard classes found by a CLIP search for defects | 6 / 6 | 5 | 5 | +0 −0 | 1 → 1 | 0 → 0 | 0 → 0 |

**Lenient, peel and spall accepted for each other. Never used for a decision**

| | regions / groups | right, old | right, new | won, lost | wrong name | abstained | other tag |
| --- | --- | --- | --- | --- | --- | --- | --- |
| peel | 25 / 16 | 12 (48 %) | 10 (40 %) | +0 −2 | 12 → 12 | 1 → 3 | 0 → 0 |
| spall | 5 / 4 | 1 | 1 | +0 −0 | 4 → 1 | 0 → 3 | 0 → 0 |

**What the app answered**

| marked by eye | old | new |
| --- | --- | --- |
| peel | peel 11, honeycomb 3, corrosion 3, efflorescence 2, asphalt 1, glass 1, pond 1, spall 1, unsure 1, crack 1 | peel 9, corrosion 3, honeycomb 3, unsure 3, efflorescence 2, asphalt 1, glass 1, pond 1, spall 1, crack 1 |
| crack | peel 7, unsure 6, burn 3, crack 3, efflorescence 3, brokenTile 2, honeycomb 1, spall 1 | unsure 9, crack 5, peel 4, burn 3, efflorescence 2, corrosion 1, honeycomb 1, spall 1 |
| damp | honeycomb 3, mold 1, glass 1, pond 1, stain 1, unsure 1 | honeycomb 3, mold 1, glass 1, pond 1, stain 1, unsure 1 |
| spall | honeycomb 4, peel 1 | unsure 3, honeycomb 1, peel 1 |
| sound | unsure 37, burn 25, honeycomb 6, peel 6, efflorescence 5, brokenTile 4, corrosion 2, crack 2, glass 1 | unsure 52, burn 25, corrosion 2, efflorescence 2, peel 2, honeycomb 2, brokenTile 1, glass 1, crack 1 |
| corrosion | corrosion 6, honeycomb 1, spall 1 | corrosion 6, honeycomb 1, spall 1 |

**A constant answer, same strict table, of 160 regions**

| answer | right | false alarms on sound |
| --- | --- | --- |
| old | 59 | 51 |
| new | 74 | 36 |
| always unsure | 88 | 0 |
| always other | 88 | 0 |
| always crack | 26 | 88 |
| always peel | 25 | 88 |
| always corrosion | 8 | 88 |

**Time and size**

| | median ms per region | p90 ms per region | timed regions / their photos | reduced or incomplete | retake | bytes | SHA-256 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| old | 3067.0 | 5584 | 160 / 160 | 1 | 0 | 320772 | `2faaae2071f7c1d3…` |
| new | 2781.5 | 5035 | 160 / 160 | 1 | 0 | 320383 | `a6c18f30a42b6a25…` |

**Gate from rule.json**

- NO: peel: more right and McNemar below 0.05
- NO: no class loses
- yes: no country loses
- yes: false alarms on sound do not rise, total and Gulf
- yes: wrong names do not rise
- yes: time rises by less than 5 percent, download by less than 1 percent
- NO: candidate passes
- lost ground: peel 11 → 9
- wrong names: 93 → 70

**The same split of the sound walls for the run-2 candidate**

| sound regions | regions / observers | false alarms, old | new | of these burn, old | new |
| --- | --- | --- | --- | --- | --- |
| wall only | 37 / 26 | 15 | 6 | 1 | 1 |
| an animal, plant or object is in the marked area | 51 / 32 | 36 | 30 | 24 | 24 |
