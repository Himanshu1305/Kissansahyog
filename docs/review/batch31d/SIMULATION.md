# Batch 31D - second block, 27 Dec 2026 to 31 Jan 2027

Made by `node docs/review/batch31d/simulate.mjs --write`, fully offline. **Weather, mandi prices, listings, the warning, the manual lead and the extra
deadline are invented test inputs** (tests/fixtures/sim-31.json). Money facts, schemes and fairs are the real data files.
The 31C fixture has no listings, so two cases are shown: none, and the three synthetic listings of the 31C test.

```
After the new facts, 3 synthetic listings: 36 days: fair 2, nearby 10, money 24, crop-stage 0, NONE 0; worst 14 days: 0 NONE; longest same-kind run (not crop-stage): money 4; lint failures: 0
After the new facts, NO listings:          36 days: fair 2, nearby 0, money 34, crop-stage 0, NONE 0; worst 14 days: 0 NONE; longest same-kind run (not crop-stage): money 24; lint failures: 0
Before the new facts, 3 synthetic listings: 36 days: fair 2, nearby 10, money 22, crop-stage 0, NONE 2; worst 14 days: 1 NONE; longest same-kind run (not crop-stage): money 4; lint failures: 0
Before the new facts, NO listings:          36 days: fair 2, nearby 0, money 26, crop-stage 0, NONE 8; worst 14 days: 5 NONE; longest same-kind run (not crop-stage): money 5; lint failures: 0
```

Daily table (after the new facts, 3 synthetic listings):

| date | day | second block | item | fair reminder block | chars |
|---|---|---|---|---|---|
| 2026-12-27 | रविवार | money | m04 |  | 1070 |
| 2026-12-28 | सोमवार | money | m05 |  | 829 |
| 2026-12-29 | मंगलवार | nearby | a, b |  | 882 |
| 2026-12-30 | बुधवार | money | m06 |  | 1060 |
| 2026-12-31 | गुरुवार | nearby | c |  | 986 |
| 2027-01-01 | शुक्रवार | money | m03 |  | 914 |
| 2027-01-02 | शनिवार | money | m07 | fair-bharat-agri-tech | 1066 |
| 2027-01-03 | रविवार | money | m08 |  | 992 |
| 2027-01-04 | सोमवार | money | m09 |  | 899 |
| 2027-01-05 | मंगलवार | nearby | a, b |  | 766 |
| 2027-01-06 | बुधवार | fair | fair-bharat-agri-tech |  | 873 |
| 2027-01-07 | गुरुवार | nearby | c |  | 704 |
| 2027-01-08 | शुक्रवार | money | soil-card | fair-bharat-agri-tech | 981 |
| 2027-01-09 | शनिवार | money | m02 |  | 1140 |
| 2027-01-10 | रविवार | money | m04 |  | 975 |
| 2027-01-11 | सोमवार | money | m05 |  | 830 |
| 2027-01-12 | मंगलवार | nearby | a, b |  | 824 |
| 2027-01-13 | बुधवार | money | m06 |  | 1246 |
| 2027-01-14 | गुरुवार | nearby | c |  | 692 |
| 2027-01-15 | शुक्रवार | money | m03 |  | 884 |
| 2027-01-16 | शनिवार | money | m07 |  | 1085 |
| 2027-01-17 | रविवार | money | m08 |  | 868 |
| 2027-01-18 | सोमवार | money | m09 |  | 776 |
| 2027-01-19 | मंगलवार | nearby | a, b |  | 881 |
| 2027-01-20 | बुधवार | money | soil-card |  | 861 |
| 2027-01-21 | गुरुवार | nearby | c |  | 689 |
| 2027-01-22 | शुक्रवार | money | m02 |  | 757 |
| 2027-01-23 | शनिवार | money | m04 |  | 873 |
| 2027-01-24 | रविवार | money | m05 |  | 846 |
| 2027-01-25 | सोमवार | money | m06 |  | 833 |
| 2027-01-26 | मंगलवार | nearby | a, b |  | 812 |
| 2027-01-27 | बुधवार | money | m03 |  | 874 |
| 2027-01-28 | गुरुवार | nearby | c |  | 900 |
| 2027-01-29 | शुक्रवार | money | m07 |  | 802 |
| 2027-01-30 | शनिवार | money | m08 |  | 808 |
| 2027-01-31 | रविवार | fair | fair-farmtech-bhopal |  | 962 |
