# Gulf walls: a locked test of real surfaces from all six Gulf countries

Runs 1 and 2 had 43 Gulf test regions. That was too few to say how the app does on plain Gulf walls. This list answers two questions, in counts:

1. How often does the app call a sound Gulf wall a defect, with the shipped weights and with the candidates?
2. Does it name real peeling, cracks, damp and spalling from the Gulf?

The answers are in `TEST.md`. This test alone cannot change the app's weights. `rule.json` says why, and it was written before the test.

## Source

The [iNaturalist open data](https://github.com/inaturalist/inaturalist-open-data) bucket. People photograph geckos, insects, birds and plants, often on a wall. Each photo has a licence, an observer and coordinates.

| | photos | observers |
| --- | --- | --- |
| open licence (CC0, CC BY, CC BY-SA), inside the six countries | 55,070 | 275 |
| read by CLIP for the search | 54,988 | 275 |
| cut into tiles, the most wall-like ones | 4,883 | 203 |

Photos with a NonCommercial licence were not used. They are the largest part: 282,562 CC BY-NC photos of these countries.
The photos are not in this repository. `fetch_walls.py` downloads them and checks SHA-1.

## How a region got into the list

- **Draw** (75 regions): two random draws of walls. This is the fair sample for false alarms.
- **Census** (27): Qatar, Kuwait and Bahrain have few photos, so their walls were looked through one by one.
- **Search** (58): defects found by eye among photos that a CLIP text search ranked. Easier than a blind sample, because the app uses CLIP features too.

Then, before any model answered:

- **Place**: the coordinates are inside the country, and their accuracy is better than the distance to the next country. Distances use the Natural Earth 1:10m borders.
- **Independence**: no observer is an author of runs 1 or 2, and no photo is within 300 m of theirs. One observer = one group. Blurred coordinates (rare species) cannot show the distance, only the country.
- **Labels**: two AI readers saw numbered crops only. A region stays when both name the same class. 23 regions were read again by two later readers. 20 got the same class, and the 3 others were left out. No engineer has checked the labels.
- **Privacy**: no recognisable face, no large writing, coordinates rounded to 0.1 degree.

`regions.jsonl` has every candidate with page, author, licence, country, box and both labels, and the reason for each one left out: 211 candidates, 160 used.

| left out because | regions |
| --- | --- |
| two readers differ | 22 |
| within 300 m of a photo of run 1 or run 2 | 13 |
| not a building surface | 10 |
| two later readers named it differently | 3 |
| country not proved | 2 |
| the same class of the same observation is already in the list | 1 |

## Run it again

```
python3 lock_walls.py --check
python3 fetch_walls.py <photos> <list.json>
PHOTOS=<photos> node ../run1/app.cjs answers ../../../public <list.json> <old.jsonl>
PHOTOS=<photos> node ../run1/app.cjs answers ../../../public <list.json> <new.jsonl> <weights.json>     # {"field10.json": "<absolute path of the candidate>"}
python3 report_walls.py --check
```
