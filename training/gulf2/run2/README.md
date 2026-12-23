# Run 2: twice the training photos, and a new locked test from other authors

Status: **finished. The candidate does not pass, so the app's weights stay as they are.** Nothing in `public/` is changed.

## Result of the locked test, read once

| | regions / groups | shipped | candidate | won, lost |
| --- | --- | --- | --- | --- |
| peeling paint | 164 / 145 | 87 (53 %) | 99 (60 %) | +14 −2, p = 0.004 |
| crack | 45 / 42 | 19 (42 %) | 17 (38 %) | +2 −4 |
| damp (stain, mould, salt) | 40 / 38 | 22 (55 %) | 25 (62 %) | +5 −2 |
| spalling | 35 / 25 | 4 (11 %) | 12 (34 %) | +8 −0 |
| guard classes together | 70 / 67 | 47 (67 %) | 45 (64 %) | +0 −2 |
| sound, no defect named | 108 / 94 | 67 (62 %) | 79 (73 %) | +15 −3 |
| of these the app abstained | | 57 | 69 | |
| wrong defect names, all classes | 462 / 379 | 183 | 153 | |
| Gulf, all classes | 43 / 18 | 18 (42 %) | 23 (53 %) | +7 −2 |

- **Why it fails:** the rule lets no class lose. Cracks lose two of 45, corrosion one of 29 and broken tile one of 4. Every other condition holds, peeling paint included.
- The gain on peeling paint is larger than chance, on authors the training never saw. It stays the same without the two peeling regions whose site is named on the train side too. It comes mostly from paint that the shipped head calls corrosion or salt.
- Four of the seven Gulf regions it wins are sound surfaces. Qatar's four cracks are one survey of one author, and the candidate loses two of them.
- `TEST.md` has every class, country, abstention and answer. `python3 report2.py --check` rebuilds it from `answers.jsonl`.

This test is spent. Its photos may train a later candidate, but they cannot test one.

## The sample

462 test regions from 379 groups. No author of the test is on the train side, and no camera position or scene the lock could see.

**Three test regions break the site rule.** A search by name after the test was read found them: Tate Modern (crack), Alcatraz and Eastern State Penitentiary (peeling). Photos of the same sites by other authors are on the train side. They have no camera position, so the lock missed them. The split stays as locked. Without the three, peeling goes 86 → 98 of 162 (p .0042), cracks 18 → 16 of 44, and the verdict is the same. Run 1 has five such regions, also without effect. `same_site.json` lists them and `python3 same_site.py` scores both tests without them. A site that no text names could still be on both sides.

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

## Order of events, all on 23 December 2026 (UTC)

| | commit | pushed |
| --- | --- | --- |
| list, split `4b25d2cd…`, `rule.json`, training script | b5c0083 | 01:53 |
| candidate `a6c18f30…`, `cv.json`, `experiment.log`, scoring script | f6ea731 | 01:56 |
| test read once with both weights | | 01:56 to 02:01 |

The setting was chosen on the train side only: 12 settings, 5 fold seeds, 5 folds of whole groups, 300 fits, judged by the app's own final answer. Chosen: margin 1, control margin 2, lambda 0.03. The train side put its chance to pass the class part of the rule at 0.69.
The candidate is `field10-run2.json`, 320,383 bytes against 320,772. Seven rows of one weight table differ from the shipped file. It stays outside the app.

## Run it again

```
python3 ../run1/fetch.py <photos>                  # photos of run 1, checked by SHA-1
python3 ../run1/fetch.py <photos> regions.jsonl   # photos of run 2, checked by SHA-1
python3 check2.py <photos>
python3 lists2.py <photos> <work>
PHOTOS=<photos> node ../run1/app.cjs features ../../../public <work>/views.json <work>/views.f32
PHOTOS=<photos> node ../run1/app.cjs answers  ../../../public <work>/train.json <work>/train.jsonl
python3 train2.py <work>
python3 report2.py --check
```
