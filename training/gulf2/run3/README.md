# Run 3: one more real training, on every photo that runs 1 and 2 had read

**Status: failed its test on Gulf walls. Not for the app.** The app keeps `public/vision/field10.json`, byte for byte.

The test is in `../walls/`, locked after this candidate was frozen: 160 Gulf surfaces from 57 other photographers. False alarms on sound walls fell from 51 to 39 of 88, but peeling went from 11 to 9 of 25. Run 4 (`../run4/`) then trained with those walls too. It did not help.

Runs 1 and 2 each had a locked test, and each test was read once. A read test cannot judge a second model, so run 3 trains on both sides of both runs: 1,066 regions of 1,065 photos. The method is that of run 2. `plan.json` has the settings and was pushed before each training (commits 8cf9ae3 and 477a032).

## The first folds were wrong, and it changed the choice

Run 3 first used the groups of run 2 as they were. QA found that four known sites were on several folds, for example Alcatraz, photographed by four authors. Now `sites.json` joins nine named sites and `folds3.py` builds the folds: 800 groups became 787, and no group and no named site is on two folds. `tests/gulf2-run3.test.cjs` checks this in the repository's tests.

Only the fold unit changed. The grid, the seeds and the choice rule are the same. The cross-validation then ran again from the start.

| | first folds (commit c0ed88c) | sites joined, now |
| --- | --- | --- |
| groups | 800 | 787 |
| chosen | margin 2, guard 1, crack 2.5, lambda 0.03 | margin 2, guard 1, crack 1.5, lambda 0.1 |
| chance to pass the class part of the run-2 rule | 0.476 | 0.515 |
| candidate | `92e166e0…`, withdrawn | `06846d60…` |

787 is an upper limit, not a proof. A site that no title, tag or description names can still be in two groups.

## What the training showed, on the train side only

Grouped 5-fold cross-validation, 5 fold seeds, 400 fits, 498 seconds. These are out-of-fold answers of the whole app chain. They served to choose a setting, so they are an estimate, not a test.

| strict, right answers | shipped | run 3, mean of 5 seeds |
| --- | --- | --- |
| peeling paint, 294 regions | 182 | 209.8 |
| crack, 131 | 66 | 70.8 |
| damp, 118 | 73 | 84.2 |
| spalling, 73 | 22 | 29.6 |
| sound without a defect name, 267 | 174 | 203.2 |
| corrosion, 68 | 41 | 42 |
| broken tile, 9 | 7 | 6 |
| asphalt, burn, ceiling, glass, pond, 106 | 83 | 83 |
| wrong defect names, all 1,066 | 350 | 287 |
| Gulf, all classes, 120 | 57 | 78.4 |
| Gulf peeling, 8 | 3 | 5.6 |
| Gulf cracks, 10 | 3 | 2.6 |

Two weak points show here already. Broken tile loses one region in every seed. Cracks from the Gulf do not improve: Qatar's four go from 3 to 2 or 3, and the other six stay at 0.

- Shipped weights: `2faaae2071f7c1d345d6e3fbbefd692cc4c95eb5ee7dc61ace1c801f63348c70`, 320,772 bytes
- Candidate `field10-run3.json`: `06846d6068975f8ebb485879834ccae3ae83d7d36883973b16e4b40e069399f7`, 320,427 bytes. Trained twice, same bytes
- Rows trained: control, crack, efflorescence, mold, peel, spall, stain. Honeycombing and the guard rows are byte-equal to the shipped file

## Run it again

```
python3 training/gulf2/run3/folds3.py --check                  # folds only, Python standard library
python3 training/gulf2/run3/lists3.py <photos> <work>          # photos from ../run1/fetch.py
PHOTOS=<photos> node training/gulf2/run1/app.cjs features public <work>/views.json <work>/views.f32
PHOTOS=<photos> node training/gulf2/run1/app.cjs answers public <work>/train.json <work>/train.jsonl
python3 training/gulf2/run3/train3.py <work>
```

`experiment.log` is the real log of both trainings, with versions and the fingerprints of every input. `cv.json` has every setting of the second one.
