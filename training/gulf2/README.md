# gulf2: training and test record

Openly licensed photos of buildings in Qatar and the Gulf, from Wikimedia Commons. The photos are not in this repository.
`sources.jsonl` has the page, author, licence, place, place evidence and marked regions of each one.
Each photo was read at screen size (at most 1280x813) through a browser, not from the original file.

Order of work
1. Regions marked by eye, then a second look at each one (`labels.py`), before any model saw them. Unconfirmed regions are left out.
2. `split.py` puts whole villages on one side. `split.json` is committed before the first training run.
3. Training and tuning use the train side only. The test side is run once per frozen candidate.

`places.json` is a second record of the place of each photo (Commons categories and coordinates). Photos 24 and 27 have a country only.
The files above are the first list. Its photos cannot be opened from the training machine, so nothing was trained or tested on them. The real trainings are in these folders. **None of them changed the app's weights.**

| folder | what it is | result |
| --- | --- | --- |
| `run1/` | first training and its locked test | candidate failed |
| `run2/` | twice the photos, new locked test from other authors | peeling better, one class worse, candidate failed |
| `run3/` | training on everything runs 1 and 2 had read | candidate failed on Gulf walls |
| `walls/` | locked test on Gulf walls from iNaturalist, six countries, 25 peeling regions | fewer false alarms, but peeling 11 → 9 of 25 |
| `own/` | how an engineer adds own site photos, and the rule for them | no photos yet |

"Sound" means no defect visible at this resolution. It is never a statement that a building is safe.
