# Run 4: does training on Gulf walls help on other Gulf walls?

Out-of-fold answers of the whole app chain, 5 fold seeds, one fixed setting. Every region is answered by a head that never saw its group. This compares two ways to train. It is not a test of a candidate.
Right names, strict. On a sound region right means no defect name. The interval draws whole groups again, 2,000 times.
Reachable (reach.py): the regions where some answer of the head makes the whole app right. In the others the rest of the app has already decided, and no training of this head can change it. For wrong names it is the number that no head can avoid. Added after the first run. It decides nothing.

## The 160 Gulf walls

| | regions / groups | shipped | trained without walls, mean (5 seeds) | trained with walls, mean (5 seeds) | with minus without (95 % interval) | reachable |
| --- | --- | --- | --- | --- | --- | --- |
| peel | 25 / 16 | 11 | 11.0 (12, 11, 12, 11, 9) | 11.2 (12, 11, 12, 11, 10) | +0.2 (-0.8 to +1.6) | 17 |
| crack | 26 / 18 | 3 | 7.0 (6, 7, 8, 7, 7) | 6.6 (6, 7, 6, 7, 7) | -0.4 (-1.0 to +0.0) | 13 |
| damp | 8 / 6 | 2 | 2.0 (2, 2, 2, 2, 2) | 2.0 (2, 2, 2, 2, 2) | +0.0 (+0.0 to +0.0) | 2 |
| spall | 5 / 4 | 0 | 0.0 (0, 0, 0, 0, 0) | 0.0 (0, 0, 0, 0, 0) | +0.0 (+0.0 to +0.0) | 1 |
| sound | 88 / 47 | 37 | 49.4 (49, 50, 49, 50, 49) | 50.0 (49, 50, 51, 51, 49) | +0.6 (-1.4 to +2.6) | 59 |
| corrosion | 8 / 7 | 6 | 6.0 (6, 6, 6, 6, 6) | 5.8 (5, 6, 6, 6, 6) | -0.2 (-0.6 to +0.0) | 6 |
| wrong names | 160 / 57 | 93 | 72.4 (72, 72, 73, 70, 75) | 71.2 (73, 72, 69, 70, 72) | lower is better | 47 |

## The 1,066 regions of runs 1 to 3

| | regions / groups | shipped | trained without walls, mean (5 seeds) | trained with walls, mean (5 seeds) | with minus without (95 % interval) | reachable |
| --- | --- | --- | --- | --- | --- | --- |
| peel | 294 / 246 | 182 | 209.8 (208, 208, 212, 213, 208) | 209.6 (208, 212, 209, 211, 208) | -0.2 (-3.2 to +2.8) | 241 |
| crack | 131 / 110 | 66 | 70.6 (70, 72, 72, 69, 70) | 71.4 (72, 72, 72, 69, 72) | +0.8 (-0.6 to +2.4) | 97 |
| damp | 118 / 100 | 73 | 83.4 (85, 86, 83, 82, 81) | 83.4 (82, 85, 84, 82, 84) | +0.0 (-2.4 to +2.6) | 93 |
| spall | 73 / 61 | 22 | 29.0 (28, 31, 30, 29, 27) | 28.8 (29, 32, 28, 27, 28) | -0.2 (-1.2 to +1.0) | 55 |
| sound | 267 / 206 | 174 | 204.6 (203, 205, 206, 205, 204) | 201.4 (204, 200, 201, 201, 201) | -3.2 (-8.0 to +1.8) | 242 |
| corrosion | 68 / 60 | 41 | 41.6 (42, 41, 41, 42, 42) | 41.6 (42, 41, 41, 42, 42) | +0.0 (-0.6 to +0.6) | 61 |
| asphalt | 27 / 27 | 25 | 25.0 (25, 25, 25, 25, 25) | 25.0 (25, 25, 25, 25, 25) | +0.0 (+0.0 to +0.0) | 25 |
| brokenTile | 9 / 8 | 7 | 6.0 (6, 6, 6, 6, 6) | 6.0 (6, 6, 6, 6, 6) | +0.0 (+0.0 to +0.0) | 7 |
| burn | 14 / 13 | 1 | 1.0 (1, 1, 1, 1, 1) | 1.0 (1, 1, 1, 1, 1) | +0.0 (+0.0 to +0.0) | 1 |
| ceiling | 8 / 8 | 6 | 6.0 (6, 6, 6, 6, 6) | 6.0 (6, 6, 6, 6, 6) | +0.0 (+0.0 to +0.0) | 6 |
| glass | 35 / 34 | 31 | 31.0 (31, 31, 31, 31, 31) | 31.0 (31, 31, 31, 31, 31) | +0.0 (+0.0 to +0.0) | 31 |
| pond | 22 / 22 | 20 | 20.0 (20, 20, 20, 20, 20) | 20.0 (20, 20, 20, 20, 20) | +0.0 (+0.0 to +0.0) | 20 |
| wrong names | 1066 / 787 | 350 | 290.0 (292, 288, 289, 287, 294) | 293.6 (296, 293, 292, 297, 290) | lower is better | 136 |
