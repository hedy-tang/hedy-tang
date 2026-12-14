# Hedy Tang’s research portfolio

## k-Anonymity demonstration

The reference uses the first 5,000 student records in file order from the [NCES HSLS:09 public-use CSV release](https://catalog.data.gov/dataset/high-school-longitudinal-study-of-2009). It retains the 4,081 records with valid values for the 2012 follow-up fields `X2CONTROL` (school sector), `S2MCOMPETE` (math competitions), and `S2SPORTS` (organized sports outside school). Public and private use codes 1 and 2. Activity responses use codes 0 and 1. The site ships eight [unweighted joint counts](assets/hsls-counts.mjs). It contains no survey rows or identifiers. The percentages describe this historical file-order sample.

The [model](assets/anonymity-model.mjs) adds one portfolio record and computes categories consistently. Full detail compares all three fields. Broader suppresses school sector. Broadest combines the activity fields into a single “at least one” category. The matching count includes the portfolio record and dataset-wide `k` is the smallest class size. The separate survey percentages exclude the portfolio record. Research, awards, exact school, and name changes use [authored wording](assets/anonymity-copy.mjs) outside the comparison.

To reproduce the counts, download [the official CSV ZIP](https://nces.ed.gov/EDAT/Data/Zip/HSLS_2016_v1_0_CSV_Datasets.zip) and run `python3 scripts/build-hsls-counts.py /path/to/HSLS_2016_v1_0_CSV_Datasets.zip`. The script prints the generated module. The separate differential privacy demo uses synthetic numerical measurements. [Survey codebook](https://nces.ed.gov/pubs2015/2015036_student.pdf#page=416) · [Sweeney on generalization and suppression](https://dataprivacylab.org/dataprivacy/projects/kanonymity/kanonymity2.html)
