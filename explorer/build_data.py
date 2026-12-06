"""Turn the model's tract predictions into small per-state files for the explorer.

Run from the repository root:  python explorer/build_data.py
Reads:  GeoMap Visualization/map_data_CDC_places_model.csv
Writes: explorer/data/states.json and explorer/data/state-XX.json
"""
import csv, json
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "GeoMap Visualization" / "map_data_CDC_places_model.csv"
OUT = Path(__file__).resolve().parent / "data"
CLS = {"Low": 0, "Medium": 1, "High": 2}

states = defaultdict(lambda: defaultdict(list))
for r in csv.DictReader(open(SRC, encoding="utf-8")):
    fips = r["TractFIPS"].zfill(11)
    county = r["CountyFIPS"].zfill(5)
    states[r["StateAbbr"]][county].append([
        fips[5:],                                   # tract code within the county
        CLS.get(r["Chronic_Risk_Class"], -1),       # observed class
        CLS.get(r["I_Chronic_Risk_Class"], -1),     # predicted class
        round(float(r["P_Chronic_Risk_ClassLow"] or 0), 3),
        round(float(r["P_Chronic_Risk_ClassMedium"] or 0), 3),
        round(float(r["P_Chronic_Risk_ClassHigh"] or 0), 3),
        int(float(r["TotalPopulation"] or 0)),
    ])

OUT.mkdir(exist_ok=True)
summary, county_share = {}, {}
for st, counties in states.items():
    n = sum(len(t) for t in counties.values())
    high = sum(1 for t in counties.values() for x in t if x[2] == 2)
    hot = sum(1 for t in counties.values() for x in t if x[1] == 0 and x[2] >= 1)
    summary[st] = {"fips": next(iter(counties))[:2], "tracts": n, "high": high, "hot": hot}
    for c, t in counties.items():
        county_share[c] = [len(t), round(sum(1 for x in t if x[2] == 2) / len(t), 3), sum(1 for x in t if x[1] == 0 and x[2] >= 1)]
    (OUT / f"state-{st}.json").write_text(json.dumps(
        {"fields": ["tract", "observed", "predicted", "p_low", "p_medium", "p_high", "population"],
         "counties": counties}, separators=(",", ":")))
(OUT / "states.json").write_text(json.dumps(summary, separators=(",", ":")))
(OUT / "counties.json").write_text(json.dumps(county_share, separators=(",", ":")))
print(f"{len(summary)} states, {sum(s['tracts'] for s in summary.values())} tracts")
