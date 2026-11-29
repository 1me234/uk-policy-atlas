"""Data for the UK map (#/places).

1. Public spending by nation and English region: HM Treasury Country and Regional Analysis (PESA 2025 chapter 9),
   identifiable spending on services per head by function, 2019-20 to 2023-24, and totals in £m.
2. Locations for contract awards: the postcodes in contracts.json geocoded with the ONS Postcode Directory
   (ArcGIS feature service, OGL), giving a point and the local authority district for each.
Run after build_contracts.py.
"""
import json, sys, time, urllib.parse, urllib.request
sys.path.insert(0, "pipeline")
import openpyxl
from govuk import download

PESA = "https://www.gov.uk/government/statistics/public-expenditure-statistical-analyses-2025"
CH9 = "https://assets.publishing.service.gov.uk/media/6874fe89730a1bf28e2f932e/PESA_2025_CP_Chapter_9_tables.xlsx"
CODES = {
    "North East": "E12000001", "North West": "E12000002", "Yorkshire and The Humber": "E12000003", "East Midlands": "E12000004",
    "West Midlands": "E12000005", "East": "E12000006", "London": "E12000007", "South East": "E12000008", "South West": "E12000009",
    "England": "E92000001", "Total England": "E92000001", "Scotland": "S92000003", "Wales": "W92000004", "Northern Ireland": "N92000002",
    "UK identifiable expenditure": "K02000001",
}

wb = openpyxl.load_workbook(download(CH9), read_only=True, data_only=True)

# Table 9.15: £ per head by function, one block per year.
rows = list(wb["9.15"].iter_rows(values_only=True))
head = [str(c).strip() if c else None for c in rows[2]]
funcs = [h for h in head[1:] if h]
per_head, year = {}, None
for r in rows:
    a = str(r[0]).strip() if r[0] is not None else ""
    if len(a) == 7 and a[4] == "-" and a[:4].isdigit():
        year = a; continue
    if year and a in CODES:
        vals = [r[i + 1] for i in range(len(funcs))]
        row = {f: (v if isinstance(v, (int, float)) else 0) for f, v in zip(funcs, vals)}
        # The total sits one column further right than its header.
        tot = next((x for x in r[len(funcs):len(funcs) + 3] if isinstance(x, (int, float))), None)
        row[funcs[-1]] = tot
        per_head.setdefault(CODES[a], {})[year] = row
years = sorted({y for v in per_head.values() for y in v})

# Table 9.1a: total identifiable spending, £m.
rows = list(wb["9.1a"].iter_rows(values_only=True))
total_m = {}
for r in rows[:22]:
    a = str(r[0]).strip() if r[0] is not None else ""
    if a in CODES and isinstance(r[1], (int, float)):
        total_m[CODES[a]] = dict(zip(years, [r[i] for i in range(1, 1 + len(years))]))
print("regional:", len(per_head), "areas,", years, len(funcs), "functions")

# Contract postcodes.
contracts = json.load(open("public/data/contracts.json"))
pcs = sorted({a["postcode"].strip().upper() for a in contracts["large_awards"] if a.get("postcode")})
SVC = "https://services1.arcgis.com/ESMARspQHYMw9BZ9/arcgis/rest/services/ONSPD_Online_latest_Postcode_Centroids/FeatureServer/0/query"
norm = lambda p: " ".join([p.replace(" ", "")[:-3], p.replace(" ", "")[-3:]]) if len(p.replace(" ", "")) >= 5 else p
# 2026 district codes that differ from the December 2024 boundaries the map draws.
RECODE = {"E08000038": "E08000016", "E08000039": "E08000019"}
loc = {}
want = sorted({norm(p) for p in pcs})
for i in range(0, len(want), 100):
    chunk = want[i:i + 100]
    where = "PCDS IN (" + ",".join("'" + p.replace("'", "") + "'" for p in chunk) + ")"
    q = urllib.parse.urlencode({"where": where, "outFields": "PCDS,LAD26CD,LAT,LONG", "returnGeometry": "false", "f": "json"})
    for attempt in range(4):
        try:
            d = json.loads(urllib.request.urlopen(SVC + "?" + q, timeout=120).read()); break
        except Exception as e:
            print("retry", e); time.sleep(2 * (attempt + 1))
    for f in d.get("features", []):
        a = f["attributes"]
        if a.get("LAT") and a["LAT"] < 90:
            loc[a["PCDS"]] = [round(a["LAT"], 4), round(a["LONG"], 4), RECODE.get(a["LAD26CD"], a["LAD26CD"])]
pc_out = {p: loc[norm(p)] for p in pcs if norm(p) in loc}
print("postcodes:", len(pcs), "found", len(pc_out))

out = {
    "source": {"name": "HM Treasury, Country and Regional Analysis (PESA 2025, chapter 9)", "url": PESA, "file": CH9,
               "note": "Identifiable spending on services: spending that can be attributed to the people of a nation or region. About a sixth of spending (defence, debt interest, most international) is not identifiable and is left out. Outturn, nominal £."},
    "regional": {"years": years, "functions": funcs, "per_head": per_head, "total_m": total_m},
    "source_postcodes": {"name": "ONS Postcode Directory (latest), via the ONS Open Geography Portal", "url": "https://geoportal.statistics.gov.uk/", "note": "Postcode centroids; a buyer's postcode is usually its head office, which is not always where the work happens."},
    "postcodes": pc_out,
}
json.dump(out, open("public/data/places.json", "w"), separators=(",", ":"))
print("wrote public/data/places.json")
