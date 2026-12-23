# Run 2: twice the training photos, and a new locked test from other authors

Status: **trained, candidate frozen, test not read yet.** Nothing in `public/` is changed.
Candidate `field10-run2.json`: margin 1, control margin 2, lambda 0.03, SHA-256 `a6c18f30a42b6a250f34afad4a0f3b7149bab0320096da732d7e79c1b9eeec82`, 320,383 bytes. Log: `experiment.log`, every setting: `cv.json`.

Run 1 did not pass. Its test is spent, so its photos may train here. The test of run 2 is new: 462 regions from 379 groups, and no author, place or scene of it is on the train side.

| regions / independent groups | train | locked test | test, Gulf only |
| --- | --- | --- | --- |
| peeling paint | 130 / 108 | 164 / 145 | 7 / 5 |
| crack | 86 / 69 | 45 / 42 | 5 / 2 |
| damp (stain, mould, salt) | 78 / 62 | 40 / 38 | 1 / 1 |
| spalling | 38 / 36 | 35 / 25 | 12 / 4 |
| sound surfaces and confusers | 159 / 114 | 108 / 94 | 18 / 12 |
| guard classes together | 113 | 70 | 0 |
| honeycombing | **0** | **0** | **0** |

The Gulf part of the test by country: Qatar 22 regions, Oman 10, United Arab Emirates 5, Kuwait 4, Bahrain 1, Saudi Arabia 1. The Gulf part of the train side has 77 regions. `split.json` has every count.

## Where the new photos come from

Flickr photos in the YFCC100M set (AWS Open Data, bucket `multimedia-commons`), only CC BY 2.0 and CC BY-SA 2.0. They are not in this repository. `regions.jsonl` has page, author, licence, date, SHA-1 and the marked area of each one, also of those that were dropped and why.

- **419 test regions were found by words** in about 20 languages in the title, tags and description. No model chose them. A photo is there only if its author is not in run 1.
- **14 are from Origins of Doha Project**, a survey of old Doha. All 82 photos of this author were looked at, without a model. Run 1 tested on other photos of this author. Nothing of this author was ever trained on, here or in run 1.
- **29 are Gulf photos that a CLIP search ranked** before viewing. The app uses CLIP features, so these are not independent of a model. The report counts them apart.

A Gulf photo counts as Gulf only with camera coordinates inside the border. Coordinates are published rounded to 0.01 degree, and only for Gulf photos.

## Labels

Two AI readers (Claude sessions) marked every region without seeing each other, the title, the place or any answer of the app. They are not engineers on site, and no label is an inspection. A region is used only when both name the same class, no face can be recognised and no large writing covers the surface. Of 540 regions, 473 stayed: 49 were dropped because the readers differed, 11 were no building surface, 5 had writing and 2 a face.

## Before training

1. The list, the split and `rule.json` are pushed in one commit before the training starts. `python3 lock2.py --check` rebuilds the split, `python3 check2.py` tests the separation.
2. The setting is chosen on the train side only, by whole groups, judged by the app's own final answer.
3. The candidate is frozen and pushed. After that the test is read once, with the shipped weights and with the candidate.

`rule.json` has the full rule. It is the rule of run 1: the candidate must be better on peeling paint by more than chance, and no class and no country may lose. Even then the app's weights stay as they are, because 7 Gulf peeling regions from 5 groups are not 20 from 8, and honeycombing has none.

## Run it again

```
python3 ../run1/fetch.py <photos>                  # photos of run 1, checked by SHA-1
python3 ../run1/fetch.py <photos> regions.jsonl   # photos of run 2, checked by SHA-1
python3 check2.py <photos>
python3 lists2.py <photos> <work>
PHOTOS=<photos> node ../run1/app.cjs features ../../../public <work>/views.json <work>/views.f32
PHOTOS=<photos> node ../run1/app.cjs answers  ../../../public <work>/train.json <work>/train.jsonl
python3 train2.py <work>
```
