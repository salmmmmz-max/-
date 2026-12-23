# Run 4: do Gulf photos in training help on other Gulf walls?

**Status: a real training without a test of its own. Not for the app.** The app keeps `public/vision/field10.json`, byte for byte.

The walls test of run 3 has been read, so its 160 photos can never test again. They can train. Run 4 trains the same seven rows with the setting that run 3 chose, once without these walls and once with them, and compares the two on walls of photographers that the head never saw. `plan.json` was pushed before the first fit (commit 878257d). There is no grid, and nothing was chosen from the result.

## Result: no gain that this sample can show

Out-of-fold answers of the whole app chain, mean of 5 fold seeds. The full table with every seed is `RESULT.md`.

| the 160 Gulf walls | regions / photographers | shipped | trained without walls | trained with walls | reachable |
| --- | --- | --- | --- | --- | --- |
| peeling paint, right | 25 / 16 | 11 | 11.0 | 11.2 | 17 |
| crack, right | 26 / 18 | 3 | 7.0 | 6.6 | 13 |
| damp, right | 8 / 6 | 2 | 2.0 | 2.0 | 2 |
| spalling, right | 5 / 4 | 0 | 0.0 | 0.0 | 1 |
| sound, no defect named | 88 / 47 | 37 | 49.4 | 50.0 | 59 |
| wrong defect names | 160 / 57 | 93 | 72.4 | 71.2 | 47 |

- On these walls no class changes by more than one region. On the 1,066 other regions the largest change is a loss: sound without a defect name goes from 204.6 to 201.4 of 267. Every 95 % interval holds zero.
- 25 peeling regions are too few to show a small gain. This does not prove that Gulf photos never help.

## Where the limit is

"Reachable" (`reach.py`) counts the regions where some answer of the trained head makes the whole app right. In the others an earlier step has already decided, and no training of this head can change that. This was added after the first fit and decided nothing.

- On the Gulf walls 8 of 25 peeling, 13 of 26 cracked, 6 of 8 damp and 4 of 5 spalled regions are out of reach.
- Two names cause most of it. "Burn" blocks 25 sound walls and 3 cracked ones. 24 of the 25 sound ones have an insect, a gecko or an object in the area. "Honeycomb" blocks 4 spalled, 3 damp, 3 peeling and 1 cracked region.
- The shipped app says "honeycomb" on 74 of these 1,226 regions: 18 of 160 on Gulf walls, 56 of 1,066 elsewhere. Both readers gave every one of these regions another name. This counts false names only. How often the app misses real honeycombing stays unknown, because there is no sample.

So the next gain on Gulf walls is more likely in the steps before the head than in more training of the head. Those steps are app code and are not touched here.

## Files

- Shipped weights: `2faaae2071f7c1d345d6e3fbbefd692cc4c95eb5ee7dc61ace1c801f63348c70`, 320,772 bytes
- Candidate `field10-run4.json`: `116bf2aed4b7af07d82211eb1c07a4e6d2898c6e4df86f1a4ed54ce50f277f37`, 320,446 bytes, fitted on all 1,226 regions. Honeycombing and the guard rows keep their exact text
- `experiment.log`: three real runs with the same candidate, byte for byte. The first ran as planned. The second ran after QA asked for a check of the inputs. The third ran after the "reachable" count moved into its own script
- `cv.json`: every out-of-fold answer. `reach.json`: the answers that the app can end with, per region

## Run it again

```
python3 training/gulf2/walls/fetch_walls.py <photos> <work4>/walls.json   # 160 photos, SHA-1 checked
python3 training/gulf2/run4/lists4.py <photos> <work4>
PHOTOS=<photos> node training/gulf2/run1/app.cjs features public <work4>/views.json <work4>/views.f32      # 4 minutes
PHOTOS=<photos> node training/gulf2/run1/app.cjs answers public <work4>/walls.json <work4>/walls.jsonl     # 3 minutes
python3 training/gulf2/run4/train4.py <work3> <work4>                     # 2 minutes. <work3> is the work folder of run 3
python3 training/gulf2/run4/reach.py <work4>/train.jsonl
python3 training/gulf2/run4/report4.py
```

`train4.py` refuses its inputs unless every region has one answer and its 8 planned views. `tests/gulf2-run4.test.cjs` checks this and the table with the Python standard library only.
