# Run 1: the locked test, read once on 23 December 2026

Old = the shipped `public/vision/field10.json`. New = the frozen candidate `field10-run1.json`, pushed in e12ef79 before this test.
Both were read at the same time in Chromium through `Vision.inspect` of the app. The answers are in `answers.jsonl`. `python3 report.py` prints this page from them, without photos or a model.
Percentages appear only for 20 or more regions from 8 or more independent groups.

Corrected after QA's review of f222aec: the first version of this page did not count an abstention on a sound region as right, although `rule.json` does. No answer, label, split or weight changed. The candidate fails before and after the correction.
Also corrected after QA's review: the time table counted regions and called them photos. It is one timing per region: 284 regions of 283 photos.
