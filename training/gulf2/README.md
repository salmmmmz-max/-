# gulf2: training and test record

Openly licensed photos of buildings in Qatar and the Gulf, from Wikimedia Commons. The photos are not in this repository.
`sources.jsonl` has the page, author, licence, place, place evidence and marked regions of each one.
Each photo was read at screen size (at most 1280x813) through a browser, not from the original file.

Order of work
1. Regions marked by eye, then a second look at each one (`labels.py`), before any model saw them. Unconfirmed regions are left out.
2. `split.py` puts whole villages on one side. `split.json` is committed before the first training run.
3. Training and tuning use the train side only. The test side is run once per frozen candidate.

`places.json` is a second record of the place of each photo (Commons categories and coordinates). Photos 24 and 27 have a country only.
`run1/` is the first real training run, on other licensed photos, with its own locked split and rule. Its candidate did not pass, so the app's weights are unchanged.

"Sound" means no defect visible at this resolution. It is never a statement that a building is safe.
