# Run 2: the locked test, read once on 23 December 2026

Old = the shipped `public/vision/field10.json`. New = the frozen candidate `field10-run2.json`, pushed before this test.
Both were read at the same time in Chromium through `Vision.inspect` of the app. The answers are in `answers.jsonl`. `python3 report2.py` prints this page from them, without photos or a model.
Percentages appear only for 20 or more regions from 8 or more independent groups.
Three test regions show a site that the train side also names (`same_site.json`). They are counted here, because the split was locked with them. `python3 same_site.py` scores the test without them: same verdict.

