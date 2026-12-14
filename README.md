# Hedy Tang’s research portfolio

A static personal research and résumé site built with HTML, CSS, and JavaScript.

## Preview locally

From the repository root, run:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [http://127.0.0.1:8000/](http://127.0.0.1:8000/). Styles, scripts, and icons use relative paths, so the same files work under the GitHub Pages project path.

## k-Anonymity demonstration

The reference uses the first 5,000 student records in file order from the [NCES HSLS:09 public-use CSV release](https://catalog.data.gov/dataset/high-school-longitudinal-study-of-2009). It retains the 4,081 records with valid values for the 2012 follow-up fields `X2CONTROL` (school sector), `S2MCOMPETE` (math competitions), and `S2SPORTS` (organized sports outside school). Public and private use codes 1 and 2. Activity responses use codes 0 and 1. The site ships eight [unweighted joint counts](assets/hsls-counts.mjs). It contains no survey rows or identifiers. The percentages describe this historical file-order sample.

The [model](assets/anonymity-model.mjs) adds one portfolio record and computes categories consistently. Full detail compares all three fields. Broader suppresses school sector. Broadest combines the activity fields into a single “at least one” category. The matching count includes the portfolio record and dataset-wide `k` is the smallest class size. The separate survey percentages exclude the portfolio record. Research, awards, exact school, and name changes use [authored wording](assets/anonymity-copy.mjs) outside the comparison.

To reproduce the counts, download [the official CSV ZIP](https://nces.ed.gov/EDAT/Data/Zip/HSLS_2016_v1_0_CSV_Datasets.zip) and run `python3 scripts/build-hsls-counts.py /path/to/HSLS_2016_v1_0_CSV_Datasets.zip`. The script prints the generated module. The separate differential privacy demo uses synthetic numerical measurements. [Survey codebook](https://nces.ed.gov/pubs2015/2015036_student.pdf#page=416) · [Sweeney on generalization and suppression](https://dataprivacylab.org/dataprivacy/projects/kanonymity/kanonymity2.html)

## Deploy to GitHub Pages

1. When you’re ready to publish, add these files to the repository’s `main` branch on GitHub.
2. Open the repository’s **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**.
3. In **Actions → Deploy to GitHub Pages**, run the workflow on `main` if it hasn’t already succeeded. Future changes to the site files on `main` deploy automatically.
4. Open [https://hedy-tang.github.io/hedy-tang/](https://hedy-tang.github.io/hedy-tang/) after the workflow succeeds.

The workflow publishes `index.html` and `assets/`.
