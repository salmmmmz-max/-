# Run 1: retraining the whole-image head (D10) on licensed photos

Status: **trained, one candidate frozen, locked test not run yet.** The app's weights in `public/vision` are unchanged.

| file | what it is |
| --- | --- |
| `regions.jsonl` | every marked region: page, author, licence, date, country and how it is known, box, both labels, whether it is used and why not, SHA-1 of the photo |
| `joins.json` | photos that must stay on one side: near-duplicates, same place, same scene |
| `split.json` | the locked split with its SHA-256, seed and counts |
| `rule.json` | how settings are chosen, how the test is scored and when weights may change. Written before training |
| `split.py`, `check_split.py` | rebuild the split, and test the separation of authors, places, photos and near-duplicates |
| `fetch.py`, `gldv2_offsets.json` | fetch the photos again from the two public buckets and check each SHA-1 |
| `lists.py`, `app.cjs` | input lists, and the app's own worker and decision chain in Chromium without a network |
| `train.py`, `replay.cjs` | the training run and its cross-validation. The app's own decision files judge every setting |
| `experiment.log`, `cv.json` | the real log of the run with all fingerprints, and every cross-validation answer |
| `field10-run1.json` | the frozen candidate, SHA-256 `ffa1b1f3c2c142211e58dc301874752a3cafaa06558f2da4930526658dd8de1b`. The app does not load it |
| `report.py` | the strict comparison of old and new |
| `offline.cjs` | the real notebook page reads photos with the server switched off |

## Where the photos come from

- Flickr photos in the YFCC100M set (AWS Open Data, bucket `multimedia-commons`), only CC BY 2.0 and CC BY-SA 2.0.
- Wikimedia Commons photos in Google Landmarks v2 (bucket `google-landmark`), only CC BY and CC BY-SA.
- The photos are not in this repository. `regions.jsonl` has the page and the file address of each one.

A Gulf photo counts as Gulf only with camera coordinates inside the border (YFCC100M) or a Commons category of a named building there. A title or the author's country is not used as evidence.
Published coordinates are rounded to 0.01 degree.

## How the labels were made

1. First look by eye at every region, before any model answer.
2. Second look by a separate reader who saw only a numbered crop: no first label, caption, place or author.
3. A region is used only when both looks name the same family. 613 of 763 stayed. So the set holds the clearer cases and is easier than the field.

Families: `peel`, `crack`, `damp` (stain, mould, salt), `spall`, `sound`. "Sound" means no defect visible in the photo. It is never a statement that a building is safe.

## How candidates were found

- `words`: chosen by title, tags and description, then seeded sampling. No model was involved. Only these surface photos may be in the test.
- `country`: Gulf photos, ranked by a CLIP text search inside each country, then viewed.
- `clip`: found by a CLIP text search in 28,493 photos. Surface photos of this kind only train.
  Guard classes (corrosion, asphalt, broken tile, burn, ceiling, glass, pond) come from this search, so their scores are flattering for old and new weights alike. They serve to catch a loss, not to state an accuracy.

## What is missing, in numbers

- **Honeycombing: 0 licensed real photos.** 18,749 Gulf photos and 28,493 photos tagged concrete, wall or construction were searched. No candidate was a casting defect. The honeycomb row of the head is therefore not trained and not evaluated.
- **Gulf peeling paint: 2 agreed regions from 2 places** (1 train, 1 test). That is not a sample.
- Gulf cracks: 9 regions from 3 places. Gulf spalling: 8 from 4. Gulf damp: 8 from 6.
- The 63 Wikimedia Commons photos of the first split cannot be opened from this machine (`upload.wikimedia.org` is not allowed), so their locked test was not read here either.
