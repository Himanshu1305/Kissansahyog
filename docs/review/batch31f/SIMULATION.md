# Batch 31F - 34 posts, 2026-12-29 to 2027-01-31

Made by `node scripts/morning/simulate.mjs --save before|after`, fully offline. **Weather, mandi prices and listings are invented test inputs**
(the six rain fixtures plus "about 1 mm" and "about 6 mm", one per day in turn; a thin mandi day every 6th day, a missing one every 9th).
Schemes, money facts, fairs, crop lines and advice are the real data files. BEFORE is the code on main when Batch 31F started (number 8 did
not exist then). AFTER includes the 31F-2 follow-up: number 6 now means fewer than max(5, half the crop's usual mandis) on that crop's own day.

| number | BEFORE | AFTER |
|---|---|---|
| 1. Posts with a filler sentence | 17 | 0 |
| 2. Posts with a rain or irrigation warning for under 5 mm | 4 | 0 |
| 3. Posts where the same crop price is printed twice | 2 | 0 |
| 4a. Highest repeats of one line in any 7 posts | 3 | 2 |
| 4b. Consecutive pairs sharing 2 or more lines | 8 | 0 |
| 5a. Posts under 600 characters | 0 | 0 |
| 5b. Posts over 1,100 characters | 1 | 1 |
| 5c. Posts over 1,400 characters | 0 | 0 |
| 6. Posts with a mandi line from too few mandis | 3 | 0 |
| 7. Posts with a mandi date older than yesterday | 7 | 7 |
| 8. Posts whose price line carries a per-crop date (and prices so dated) | - | 3 (7) |
