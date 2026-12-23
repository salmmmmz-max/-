# Run 3: one more real training, on every photo that runs 1 and 2 had read

**Status: a frozen candidate. Not for the app.** The app keeps `public/vision/field10.json`, byte for byte.

> 23 December, 03:27 UTC: QA found that four known sites were on several folds. The folds now join every named site (`sites.json`, `folds3.py`), and the cross-validation is running again. The table below is from the first folds.

Runs 1 and 2 each had a locked test, and each test was read once. A read test cannot judge a second model, so run 3 trains on both sides of both runs: 1,066 regions from 787 groups. The method is that of run 2. `plan.json` has the settings and was pushed before the training (commit 8cf9ae3).

## What the training showed, on the train side only

Grouped 5-fold cross-validation, 5 fold seeds, 400 fits. These are out-of-fold answers of the whole app chain, not a test.

| strict, right answers | shipped | run 3, mean of 5 seeds |
| --- | --- | --- |
| peeling paint, 294 regions | 182 | 213 |
| crack, 131 | 66 | 70 |
| damp, 118 | 73 | 84 |
| spalling, 73 | 22 | 33 |
| sound without a defect name, 267 | 174 | 207 |
| false alarms on sound, 267 | 93 | 60 |

Chosen: margin 2, guard margin 1, crack weight 2.5, lambda 0.03. In the same count its chance to pass the class part of the run-2 rule is 0.48, so about even. Of the guard classes one broken-tile region is lost and one corrosion region is won.

- Shipped weights: `2faaae2071f7c1d345d6e3fbbefd692cc4c95eb5ee7dc61ace1c801f63348c70`, 320,772 bytes
- Candidate `field10-run3.json`: `92e166e0ccdf224f76cdac27e8fda1315dd7fc547bd105283c2f06613549f949`, 320,381 bytes. Trained twice, same bytes
- Honeycombing and the guard rows were not trained and are byte-equal to the shipped file

## Run it again

```
python3 training/gulf2/run3/lists3.py <photos> <work>          # photos from ../run1/fetch.py
PHOTOS=<photos> node training/gulf2/run1/app.cjs features public <work>/views.json <work>/views.f32
PHOTOS=<photos> node training/gulf2/run1/app.cjs answers public <work>/train.json <work>/train.jsonl
python3 training/gulf2/run3/train3.py <work>
```

`experiment.log` is the real log, with versions and the fingerprints of every input. `cv.json` has every setting.
