# Run 2: the locked test, read once on 23 December 2026

Old = the shipped `public/vision/field10.json`. New = the frozen candidate `field10-run2.json`, pushed before this test.
Both were read at the same time in Chromium through `Vision.inspect` of the app. The answers are in `answers.jsonl`. `python3 report2.py` prints this page from them, without photos or a model.
Percentages appear only for 20 or more regions from 8 or more independent groups.
Three test regions show a site that the train side also names (`same_site.json`). They are counted here, because the split was locked with them. `python3 same_site.py` scores the test without them: same verdict.


**Strict, by class**

On a sound region right means no defect name. An abstention there is both right and counted under abstained. It never says that a building is safe.

| | regions / groups | right, old | right, new | won, lost | wrong name | abstained | other tag |
| --- | --- | --- | --- | --- | --- | --- | --- |
| peel | 164 / 145 | 87 (53 %) | 99 (60 %) | +14 −2 | 65 → 55 | 12 → 10 | 0 → 0 |
| crack | 45 / 42 | 19 (42 %) | 17 (38 %) | +2 −4 | 19 → 22 | 7 → 6 | 0 → 0 |
| damp | 40 / 38 | 22 (55 %) | 25 (62 %) | +5 −2 | 12 → 12 | 6 → 3 | 0 → 0 |
| spall | 35 / 25 | 4 (11 %) | 12 (34 %) | +8 −0 | 29 → 19 | 2 → 4 | 0 → 0 |
| sound | 108 / 94 | 67 (62 %) | 79 (73 %) | +15 −3 | 41 → 29 | 57 → 69 | 0 → 0 |
| corrosion | 29 / 27 | 20 (69 %) | 19 (66 %) | +0 −1 | 6 → 6 | 2 → 3 | 1 → 1 |
| asphalt | 6 / 6 | 5 | 5 | +0 −0 | 0 → 0 | 1 → 1 | 0 → 0 |
| brokenTile | 4 / 4 | 2 | 1 | +0 −1 | 2 → 1 | 0 → 2 | 0 → 0 |
| burn | 5 / 5 | 0 | 0 | +0 −0 | 4 → 4 | 1 → 1 | 0 → 0 |
| ceiling | 3 / 3 | 3 | 3 | +0 −0 | 0 → 0 | 0 → 0 | 0 → 0 |
| glass | 12 / 11 | 8 | 8 | +0 −0 | 4 → 4 | 0 → 0 | 0 → 0 |
| pond | 11 / 11 | 9 | 9 | +0 −0 | 1 → 1 | 1 → 1 | 0 → 0 |

**Strict, by country, all classes together**

This is the count that the rule uses.

| | regions / groups | right, old | right, new | won, lost | wrong name | abstained | other tag |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Bahrain | 1 / 1 | 1 | 1 | +0 −0 | 0 → 0 | 1 → 1 | 0 → 0 |
| Kuwait | 4 / 2 | 1 | 2 | +1 −0 | 3 → 2 | 1 → 1 | 0 → 0 |
| Oman | 10 / 5 | 2 | 3 | +1 −0 | 6 → 4 | 4 → 5 | 0 → 0 |
| Qatar | 22 / 6 | 9 | 11 | +4 −2 | 13 → 10 | 3 → 7 | 0 → 0 |
| Saudi Arabia | 1 / 1 | 1 | 1 | +0 −0 | 0 → 0 | 1 → 1 | 0 → 0 |
| United Arab Emirates | 5 / 4 | 4 | 5 | +1 −0 | 1 → 0 | 2 → 3 | 0 → 0 |
| world | 419 / 361 | 228 (54 %) | 254 (61 %) | +37 −11 | 160 → 137 | 77 → 82 | 1 → 1 |
| Gulf together | 43 / 18 | 18 (42 %) | 23 (53 %) | +7 −2 | 23 → 16 | 12 → 18 | 0 → 0 |

**Defects only, by country**

| | regions / groups | right, old | right, new | won, lost | wrong name | abstained | other tag |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Kuwait | 3 / 1 | 0 | 1 | +1 −0 | 3 → 2 | 0 → 0 | 0 → 0 |
| Oman | 8 / 5 | 0 | 1 | +1 −0 | 6 → 4 | 2 → 3 | 0 → 0 |
| Qatar | 13 / 2 | 5 | 4 | +1 −2 | 8 → 8 | 0 → 1 | 0 → 0 |
| United Arab Emirates | 1 / 1 | 1 | 1 | +0 −0 | 0 → 0 | 0 → 0 | 0 → 0 |
| world | 329 / 287 | 173 (53 %) | 191 (58 %) | +26 −8 | 125 → 110 | 30 → 27 | 1 → 1 |
| Gulf together | 25 / 9 | 6 (24 %) | 7 (28 %) | +3 −2 | 17 → 14 | 2 → 4 | 0 → 0 |

**Sound only, by country**

| | regions / groups | right, old | right, new | won, lost | wrong name | abstained | other tag |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Bahrain | 1 / 1 | 1 | 1 | +0 −0 | 0 → 0 | 1 → 1 | 0 → 0 |
| Kuwait | 1 / 1 | 1 | 1 | +0 −0 | 0 → 0 | 1 → 1 | 0 → 0 |
| Oman | 2 / 1 | 2 | 2 | +0 −0 | 0 → 0 | 2 → 2 | 0 → 0 |
| Qatar | 9 / 5 | 4 | 7 | +3 −0 | 5 → 2 | 3 → 6 | 0 → 0 |
| Saudi Arabia | 1 / 1 | 1 | 1 | +0 −0 | 0 → 0 | 1 → 1 | 0 → 0 |
| United Arab Emirates | 4 / 3 | 3 | 4 | +1 −0 | 1 → 0 | 2 → 3 | 0 → 0 |
| world | 90 / 82 | 55 (61 %) | 63 (70 %) | +11 −3 | 35 → 27 | 47 → 55 | 0 → 0 |
| Gulf together | 18 / 12 | 12 | 16 | +4 −0 | 6 → 2 | 10 → 14 | 0 → 0 |

**Strict, Gulf by country and class**

| | regions / groups | right, old | right, new | won, lost | wrong name | abstained | other tag |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Bahrain sound | 1 / 1 | 1 | 1 | +0 −0 | 0 → 0 | 1 → 1 | 0 → 0 |
| Kuwait peel | 3 / 1 | 0 | 1 | +1 −0 | 3 → 2 | 0 → 0 | 0 → 0 |
| Kuwait sound | 1 / 1 | 1 | 1 | +0 −0 | 0 → 0 | 1 → 1 | 0 → 0 |
| Oman peel | 1 / 1 | 0 | 0 | +0 −0 | 0 → 0 | 1 → 1 | 0 → 0 |
| Oman crack | 1 / 1 | 0 | 0 | +0 −0 | 1 → 1 | 0 → 0 | 0 → 0 |
| Oman spall | 6 / 3 | 0 | 1 | +1 −0 | 5 → 3 | 1 → 2 | 0 → 0 |
| Oman sound | 2 / 1 | 2 | 2 | +0 −0 | 0 → 0 | 2 → 2 | 0 → 0 |
| Qatar peel | 2 / 2 | 1 | 1 | +0 −0 | 1 → 1 | 0 → 0 | 0 → 0 |
| Qatar crack | 4 / 1 | 3 | 1 | +0 −2 | 1 → 3 | 0 → 0 | 0 → 0 |
| Qatar damp | 1 / 1 | 1 | 1 | +0 −0 | 0 → 0 | 0 → 0 | 0 → 0 |
| Qatar spall | 6 / 1 | 0 | 1 | +1 −0 | 6 → 4 | 0 → 1 | 0 → 0 |
| Qatar sound | 9 / 5 | 4 | 7 | +3 −0 | 5 → 2 | 3 → 6 | 0 → 0 |
| Saudi Arabia sound | 1 / 1 | 1 | 1 | +0 −0 | 0 → 0 | 1 → 1 | 0 → 0 |
| United Arab Emirates peel | 1 / 1 | 1 | 1 | +0 −0 | 0 → 0 | 0 → 0 | 0 → 0 |
| United Arab Emirates sound | 4 / 3 | 3 | 4 | +1 −0 | 1 → 0 | 2 → 3 | 0 → 0 |

**By how the photos were found**

The app uses CLIP features. Photos that a CLIP search ranked are easier for both weights than a blind sample, so those rows compare old with new and state no accuracy for the field.

| | regions / groups | right, old | right, new | won, lost | wrong name | abstained | other tag |
| --- | --- | --- | --- | --- | --- | --- | --- |
| surfaces found by words, no model | 349 / 305 | 181 (52 %) | 209 (60 %) | +37 −9 | 143 → 121 | 72 → 74 | 0 → 0 |
| surfaces found Gulf, ranked by a CLIP search | 29 / 17 | 13 (45 %) | 17 (59 %) | +4 −0 | 14 → 9 | 12 → 15 | 0 → 0 |
| surfaces found all Gulf photos of one author, no model | 14 / 1 | 5 | 6 | +3 −2 | 9 → 7 | 0 → 3 | 0 → 0 |
| guard classes found by words, no model | 70 / 67 | 47 (67 %) | 45 (64 %) | +0 −2 | 17 → 16 | 5 → 8 | 1 → 1 |

**Lenient, peel and spall accepted for each other. Never used for a decision**

| | regions / groups | right, old | right, new | won, lost | wrong name | abstained | other tag |
| --- | --- | --- | --- | --- | --- | --- | --- |
| peel | 164 / 145 | 97 (59 %) | 109 (66 %) | +14 −2 | 55 → 45 | 12 → 10 | 0 → 0 |
| spall | 35 / 25 | 10 (29 %) | 18 (51 %) | +8 −0 | 23 → 13 | 2 → 4 | 0 → 0 |

**What the app answered**

| marked by eye | old | new |
| --- | --- | --- |
| peel | peel 87, efflorescence 13, corrosion 12, unsure 12, spall 10, glass 9, crack 7, honeycomb 4, burn 3, stain 3, mold 3, brokenTile 1 | peel 99, spall 10, unsure 10, efflorescence 10, glass 9, crack 6, corrosion 6, honeycomb 4, mold 3, burn 3, stain 3, brokenTile 1 |
| crack | crack 19, unsure 7, peel 5, efflorescence 4, spall 3, brokenTile 2, honeycomb 2, ceiling 1, pond 1, stain 1 | crack 17, unsure 6, spall 6, efflorescence 6, peel 4, brokenTile 2, honeycomb 2, ceiling 1, pond 1 |
| damp | efflorescence 10, stain 9, unsure 6, mold 3, spall 3, peel 2, corrosion 2, honeycomb 2, brokenTile 1, pond 1, glass 1 | efflorescence 17, stain 7, spall 3, unsure 3, corrosion 2, honeycomb 2, mold 1, peel 1, brokenTile 1, pond 1, glass 1, crack 1 |
| spall | honeycomb 9, crack 7, peel 6, efflorescence 5, spall 4, unsure 2, corrosion 1, ceiling 1 | spall 12, honeycomb 7, peel 6, unsure 4, crack 3, efflorescence 2, ceiling 1 |
| sound | unsure 57, efflorescence 13, honeycomb 8, crack 7, glass 5, peel 4, other 4, stain 2, roof 2, door 1, burn 1, corrosion 1, tile 1, window 1, socket 1 | unsure 69, crack 7, glass 5, efflorescence 5, honeycomb 4, other 4, stain 2, peel 2, spall 2, roof 2, door 1, burn 1, corrosion 1, tile 1, window 1, socket 1 |
| corrosion | corrosion 20, spall 2, unsure 2, rebar 1, efflorescence 1, glass 1, mold 1, peel 1 | corrosion 19, unsure 3, spall 2, rebar 1, efflorescence 1, glass 1, mold 1, peel 1 |
| asphalt | asphalt 5, unsure 1 | asphalt 5, unsure 1 |
| brokenTile | efflorescence 2, brokenTile 2 | unsure 2, spall 1, brokenTile 1 |
| burn | ceiling 2, glass 1, corrosion 1, unsure 1 | ceiling 2, glass 1, corrosion 1, unsure 1 |
| ceiling | ceiling 3 | ceiling 3 |
| glass | glass 8, peel 2, burn 1, efflorescence 1 | glass 8, peel 3, burn 1 |
| pond | pond 9, unsure 1, asphalt 1 | pond 9, unsure 1, asphalt 1 |

**A constant answer, same strict table, of 462 regions**

| answer | right | false alarms on sound |
| --- | --- | --- |
| old | 246 | 41 |
| new | 277 | 29 |
| always peel | 164 | 108 |
| always unsure | 108 | 0 |
| always other | 108 | 0 |
| always crack | 45 | 108 |
| always efflorescence | 40 | 108 |

**Time and size**

| | median ms per region | p90 ms per region | timed regions / their photos | reduced or incomplete | retake | bytes | SHA-256 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| old | 2249.5 | 3472 | 462 / 461 | 1 | 0 | 320772 | `2faaae2071f7c1d3…` |
| new | 2219.5 | 3443 | 462 / 461 | 1 | 0 | 320383 | `a6c18f30a42b6a25…` |

**Gate from rule.json**

- yes: peel: more right and McNemar below 0.05
- NO: no class loses
- yes: no country loses
- yes: false alarms on sound do not rise, total and Gulf
- yes: wrong names do not rise
- yes: time rises by less than 5 percent, download by less than 1 percent
- NO: candidate passes
- lost ground: crack 19 → 17, corrosion 20 → 19, brokenTile 2 → 1
- wrong names: 183 → 153

**Enough test photos to change the app's weights?** The rule asks for 20 regions from 8 independent groups.

| | regions / groups | enough |
| --- | --- | --- |
| peeling paint from the Gulf | 7 / 5 | NO |
| honeycombing | 0 / 0 | NO |
