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
| `run4/` | training with and without those Gulf walls, compared on photographers the head never saw | no gain, no test, not for the app |
| `own/` | how an engineer adds own site photos, and the rule for them | no photos yet |

"Sound" means no defect visible at this resolution. It is never a statement that a building is safe.

## What is still missing, in numbers (23 December 2026)

| needed for a decision about the app | asked for | found |
| --- | --- | --- |
| honeycombing, real and licensed | 20 regions from 8 places | **1 photo**, from Melbourne (Flickr 64879117, CC BY-SA 2.0). None from the Gulf |
| peeling paint from the Gulf that no weight file has answered on | 20 regions from 8 places | **31 regions from 12 villages, but they cannot be opened here.** They are in the first list above. The 34 regions that could be opened are all read: 9 in runs 1 and 2, 25 in `walls/` |

**The unread Gulf peeling.** The first list was marked and locked on 22 December, before any training: Qatar 12 regions, Kuwait 5, Oman 5, Bahrain 3, United Arab Emirates 3, Saudi Arabia 3. Its photos are on `upload.wikimedia.org`, which the training machine may not open, and the owner ruled out wider permissions for this batch. Runs 1 to 4 trained on other photos of Al Jazirah Al Hamra and old Jeddah. Without those two places 25 regions from 10 villages stay, 12 of them in Qatar, and none of their photographers is in the training of any run. That is enough for the rule. Before use, the whole list needs a fresh lock as a test, and a blind second reader, because one reader marked it twice.

Where honeycombing was looked for, all with an open licence:

- 18,749 Gulf photos and 40,715 photos of concrete, walls, bunkers and bridges from Flickr (YFCC100M), whole photos ranked by CLIP, the best ones viewed.
- 144,107 crops of the more likely photos of Flickr and iNaturalist, ranked by likeness to a real honeycombed column, the best ones viewed.
- 54 photos with a word for honeycombing in their text, and 261 Open Images titles.

What was found instead: lime blocks, exposed aggregate, shell holes, worn sea walls and broken concrete. None of them is a casting defect, so none was marked as one. The honeycomb row is untouched in every candidate. How often the app misses honeycombing cannot be said. How often it says it wrongly can: on 74 of 1,226 places that both readers gave another name (`run4/`).

For honeycombing the shortest way is an engineer's own photos: `own/`. For Gulf peeling it is the first list, once its photos can be opened, or `own/`.
