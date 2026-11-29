"""NISTA UK Infrastructure Pipeline (March 2026): every project/programme and fund/regulatory settlement,
with ten-year capital cost, whole-life cost, annual cost profile 2025-26 to 2034-35, region, sector,
status, financing and procurement stage.

The portal (pipeline.nista.grid.civilservice.gov.uk) only offers the file as a browser download, so the
spreadsheet is saved by hand to raw/invest/pipeline_2026_03.xlsx ("Downloads & Links" > "March 2026")."""
import json, re, openpyxl
F = "raw/invest/pipeline_2026_03.xlsx"
wb = openpyxl.load_workbook(F, read_only=True)
def num(v):
    try: return None if v in (None, "", "-") else float(v)
    except Exception: return None
def d(v):
    s = str(v or "")[:10]; return s if re.match(r"\d{4}-\d\d-\d\d", s) else None
def txt(v): return None if v in (None, "-", "None") else str(v).strip()
FY = [f"{y}-{str(y+1)[2:]}" for y in range(2025, 2035)]
out = []
for sheet, kind in (("Projects", "project"), ("Funds and Reg Settlements", "fund")):
    rows = list(wb[sheet].iter_rows(values_only=True)); H = [str(h or "").strip() for h in rows[0]]
    col = lambda r, start: r[next(i for i, h in enumerate(H) if h.lower().startswith(start.lower()))] if any(h.lower().startswith(start.lower()) for h in H) else None
    for r in rows[1:]:
        if not r[0]: continue
        prof = [num(next((r[i] for i, h in enumerate(H) if h.startswith(f"{y}/") and "Cost profile" in h), None)) for y in range(2025, 2035)]
        m = lambda v: round(v / 1e6, 2) if v is not None else None
        parents = txt(col(r, "Parent Ids"))
        out.append({"id": r[0], "kind": kind, "provider": txt(col(r, "Data Provider")), "name": txt(col(r, "Project name")),
            "description": txt(col(r, "Project description")), "client": txt(col(r, "Key Client")),
            "sector": txt(col(r, "Sector")), "subsector": txt(col(r, "Sub-sector")),
            "cost10_m": m(num(col(r, "10 years forward"))), "wlc_m": m(num(col(r, "Whole life cost"))),
            "region": txt(col(r, "ONS Region")), "la": txt(col(r, "Local Authority")),
            "start": d(col(r, "Start of Works")), "in_service": d(col(r, "Date in Service")),
            "profile_m": [m(x) for x in prof], "notes": txt(col(r, "Public Notes")),
            "parents": re.findall(r"[0-9a-f-]{36}", parents or ""),
            "funding": txt(col(r, "Funding Status")), "financing": txt(col(r, "Source of financing")),
            "procurement": txt(col(r, "Procurement stage")), "status": txt(col(r, "Scheme Status")),
            "in_parent": txt(col(r, "Costs accounted for in parent")), "revenue_model": txt(col(r, "revenue model")),
            "pfi_support": txt(col(r, "support from public finance")), "private_m": m(num(col(r, "Amount of private")))})
json.dump({"source": {"name": "NISTA UK Infrastructure Pipeline, March 2026 (projects, programmes, funds and regulatory settlements; costs in £m, nominal)",
                      "url": "https://www.gov.uk/government/publications/uk-infrastructure-pipeline", "file": "https://pipeline.nista.grid.civilservice.gov.uk/ (Downloads & Links > March 2026)"},
           "years": FY, "items": out}, open("public/data/infra_pipeline.json", "w"), separators=(",", ":"))
from collections import Counter
P = [x for x in out if x["kind"] == "project" and x["in_parent"] != "Yes"]
print(len(out), Counter(x["kind"] for x in out), Counter(x["sector"] for x in out).most_common(12))
print("10y cost £bn (projects, not in parent):", round(sum(x["cost10_m"] or 0 for x in P) / 1000, 1), "funds:", round(sum(x["cost10_m"] or 0 for x in out if x["kind"] == "fund") / 1000, 1))
print(Counter(x["status"] for x in out).most_common(), Counter(x["financing"] for x in out).most_common())
