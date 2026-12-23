# Run 1: retraining the whole-image head (D10) on licensed photos

Status: **trained and tested. The candidate does not pass the rule, so the app's weights are unchanged.**

## Result

12 settings, 5 grouped folds on the train side, then one candidate, pushed before the test (e12ef79), then one reading of the locked test. All tables are in `TEST.md`.

| locked test, right answers | regions / groups | shipped | candidate | won, lost |
| --- | --- | --- | --- | --- |
| peeling paint | 53 / 46 | 37 | 40 | +3 −0, p 0.25 |
| crack | 40 / 31 | 23 | 21 | +1 −3 |
| damp | 37 / 29 | 23 | 22 | +3 −4 |
| spalling | 26 / 22 | 11 | 12 | +1 −0 |
| guard classes | 56 / 50 | 44 | 44 | no change |
| sound: no defect named | 72 / 53 | 46 | 62 | +16 −0 |
| of these, abstained | | 44 | 60 | |
| Gulf, defects only | 17 / 5 | 3 | 7 | +4 −0 |
| Gulf, sound only | 30 / 16 | 18 | 24 | +6 −0 |

On a sound region the rule counts every answer without a defect name as right, "unsure" included. Almost all of that gain is abstention. It is not a statement that a wall or a building is safe.

- It fails the rule on three points: the gain on peeling paint is too small to be certain, and cracks and damp each lose ground. Three painted walls with a crack are now called peeling.
- What did improve: false alarms on sound walls (26 to 10) and wrong names in total (81 to 67).
- Five of the 284 test regions show a site that a train photo by another author also names: Alcatraz (2), Eastern State Penitentiary (1), Ohio State Reformatory (2). Found by name after the test; both weights give the same answers on them. `python3 ../run2/same_site.py` scores the test without them, same verdict.
- The first version of this page and of `report.py` left abstentions on sound regions out of the right answers, against `rule.json`. QA found it. The tables were counted again from the stored answers. No answer, label, split or weight changed, and the verdict is the same.
- Honeycombing is not in the training set, and it shows. On two honeycomb photos looked at locally the name stayed right with both weights, but the candidate's spalling score rose from −0.6 to 2.3 and from −0.3 to 1.7, close to the honeycomb score. A next run needs real honeycomb photos on the train side. (Figure 5 of doi 10.1038/s41598-025-06971-1, CC BY-NC-ND. Not used for training, not in the repository, not counted.)
- Time on the local web, one page, 24 photos twice: median 1.18 s with the shipped weights, 1.09 s with the candidate. File size 320,772 and 320,467 bytes.
- Offline: the real notebook page stored the reader (85 files, 124 MB), the server was switched off, and 12 of 12 photos got the same answer as online, with both weights. Chromium only. No iPhone and no WebKit reading of photos was tested.

| file | what it is |
| --- | --- |
| `regions.jsonl` | every marked region: page, author, licence, date, country and how it is known, box, both labels, whether it is used and why not, SHA-1 of the photo |
| `joins.json` | photos that must stay on one side: near-duplicates, same camera position, same scene |
| `split.json` | the locked split with its SHA-256, seed and counts |
| `rule.json` | how settings are chosen, how the test is scored and when weights may change. Written before training |
| `split.py`, `check_split.py` | rebuild the split, and test the separation of authors, places, photos and near-duplicates. It also counts how the test photos were found |
| `fetch.py`, `gldv2_offsets.json` | fetch the photos again from the two public buckets and check each SHA-1 |
| `lists.py`, `app.cjs` | input lists, and the app's own worker and decision chain in Chromium without a network |
| `train.py`, `replay.cjs` | the training run and its cross-validation. The app's own decision files judge every setting |
| `experiment.log`, `cv.json` | the real log of the run with all fingerprints, and every cross-validation answer |
| `field10-run1.json` | the frozen candidate, SHA-256 `ffa1b1f3c2c142211e58dc301874752a3cafaa06558f2da4930526658dd8de1b`. The app does not load it |
| `answers.jsonl` | every answer of both weights on the locked test |
| `report.py`, `TEST.md`, `test.json` | the strict comparison of old and new, made from `answers.jsonl`. `python3 report.py --check` rebuilds and compares it |
| `test_rules.py` | tests of the scoring rule and of the source check. `tests/gulf2-run1.test.cjs` runs them in CI |
| `offline.cjs` | the real notebook page reads photos with the server switched off |

## Where the photos come from

- Flickr photos in the YFCC100M set (AWS Open Data, bucket `multimedia-commons`), only CC BY 2.0 and CC BY-SA 2.0.
- Wikimedia Commons photos in Google Landmarks v2 (bucket `google-landmark`), only CC BY and CC BY-SA.
- The photos are not in this repository. `regions.jsonl` has the page and the file address of each one.

A Gulf photo counts as Gulf only with camera coordinates inside the border (YFCC100M) or a Commons category of a named building there. A title or the author's country is not used as evidence.
Published coordinates are rounded to 0.01 degree.

## How the labels were made

Both looks were made by AI readers (Claude sessions), not by an engineer on site. No label here is an inspection.

1. First look at every region, before any answer of the app.
2. Second look by separate readers who saw only a numbered crop: no first label, caption, place or author.
3. A region is used only when both looks name the same family. 613 of 763 stayed. So the set holds the clearer cases and is easier than the field.

Families: `peel`, `crack`, `damp` (stain, mould, salt), `spall`, `sound`. "Sound" means no defect visible in the photo. It is never a statement that a building is safe.

## How candidates were found

- `words`: chosen by title, tags and description, then seeded sampling. No model was involved. 182 of the 228 surface regions in the test.
- `country`: Gulf photos, ranked by a CLIP text search inside each country, then viewed. 46 of the 228 surface regions in the test, every Gulf one.
  The app uses CLIP features too, so these photos are not independent of the model. They compare old with new. They state no accuracy for Gulf sites. `TEST.md` shows them apart.
- `clip`: found by a CLIP text search in 28,493 photos. Surface photos of this kind only train.
  Guard classes (corrosion, asphalt, broken tile, burn, ceiling, glass, pond) come from this search, so their scores are flattering for old and new weights alike. They serve to catch a loss, not to state an accuracy.

## What is missing, in numbers

- **Honeycombing: 0 licensed real photos.** 18,749 Gulf photos and 28,493 photos tagged concrete, wall or construction were searched. No candidate was a casting defect. The honeycomb row of the head is therefore not trained and not evaluated.
- **Gulf peeling paint: 2 agreed regions from 2 places** (1 train, 1 test). That is not a sample.
- Gulf cracks: 9 regions from 3 places. Gulf spalling: 8 from 4. Gulf damp: 8 from 6.
- Later runs looked further. The newest count is in `../README.md`: one licensed honeycombing photo, 34 Gulf peeling regions that have been read, and 31 of the first list that cannot be opened here.
- The 63 Wikimedia Commons photos of the first split cannot be opened from this machine (`upload.wikimedia.org` is not allowed), so their locked test was not read here either.

## Run it again

```
python3 -m pip install numpy scipy pillow        # Node 22 and Playwright with Chromium are also needed
python3 fetch.py /tmp/photos                     # 757 photos, about 100 MB, SHA-1 checked
python3 check_split.py /tmp/photos
python3 lists.py /tmp/photos /tmp/work
PHOTOS=/tmp/photos node app.cjs answers  ../../../public /tmp/work/train.json /tmp/work/train.jsonl      # 2 minutes
PHOTOS=/tmp/photos node app.cjs features ../../../public /tmp/work/views.json /tmp/work/views.f32        # 7 minutes
python3 train.py /tmp/work                       # 3 minutes, writes experiment.log, cv.json, field10-run1.json
```

The test side has been read for this candidate. A changed candidate needs new test photos.
