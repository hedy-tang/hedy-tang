"""Print aggregate HSLS:09 follow-up counts from the NCES public-use CSV ZIP."""

import csv
import io
import json
import sys
import zipfile
from collections import Counter
from itertools import islice


REFERENCE_LIMIT = 5000


def count_cells(archive_path):
    sectors = {"1": "Public school", "2": "Private school"}
    counts = Counter()

    with zipfile.ZipFile(archive_path) as archive:
        with archive.open("hsls_16_student_v1_0.csv") as raw:
            rows = csv.reader(io.TextIOWrapper(raw, encoding="utf-8-sig", newline=""))
            header = next(rows)
            sector_col, math_col, summer_col, sport_col = [
                header.index(column)
                for column in ("X2CONTROL", "S2MCOMPETE", "S2MSUMMERPRG", "S2SPORTS")
            ]
            records_read = 0
            for records_read, row in enumerate(islice(rows, REFERENCE_LIMIT), start=1):
                sector = row[sector_col].strip()
                math = row[math_col].strip()
                summer = row[summer_col].strip()
                sports = row[sport_col].strip()
                if sector in sectors and all(value in {"0", "1"} for value in (math, summer, sports)):
                    counts[sectors[sector], math == "1", summer == "1", sports == "1"] += 1
            if records_read != REFERENCE_LIMIT:
                raise ValueError(f"Expected {REFERENCE_LIMIT} source rows, got {records_read}")

    return [
        {"sector": sector, "math": math, "summer": summer, "sports": sports, "count": count}
        for (sector, math, summer, sports), count in sorted(counts.items())
    ]


if __name__ == "__main__":
    print("// NCES HSLS:09 public-use CSV, 2012 follow-up. See README for provenance.")
    print(f"// Unweighted joint counts for complete cases among the first {REFERENCE_LIMIT:,} rows.")
    print(f"export const sourceRows = {REFERENCE_LIMIT};")
    print("export const surveyCells = [")
    for cell in count_cells(sys.argv[1]):
        print(f"  {json.dumps(cell)},")
    print("];")
