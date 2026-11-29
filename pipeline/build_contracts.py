"""Public contracts from Contracts Finder (2015 on) and Find a Tender (2021 on).

Reads the award records crawled by crawl_contracts.py (raw/contracts/*.jsonl) and writes:
  public/data/contracts.json       awards in the last 12 months: totals, top buyers and suppliers, £1m+ awards
                                   (same shape as before, now including Find a Tender)
  public/data/contracts_live.json  every contract still in force today worth LIVE_MIN or more, as compact rows,
                                   plus breakdowns by buyer type, sector, region and year of award

"In force" means the published contract end date is today or later. Find a Tender award notices rarely carry an
end date, so a contract with no end date counts as in force if it was awarded in the last ASSUME_YEARS years;
those rows are flagged. Framework agreements are flagged: their value is a ceiling on call-offs, not spending,
and they are left out of spending totals (call-offs from them are separate notices and are counted)."""
import json, glob, re, datetime, os
from collections import defaultdict, Counter

TODAY = datetime.date.today()
YEAR_AGO = TODAY - datetime.timedelta(days=365)
ASSUME_YEARS = 3
LIVE_MIN = 100_000
BIG_MIN = 1_000_000  # rows at or above this go in contracts_live.json; smaller ones in contracts_live_small.json (loaded on request)
CEILING = 5e9  # single awards above this are almost always framework or DPS ceilings mislabelled as awards

CPV = {"03": "Agriculture and food", "09": "Fuel and energy", "14": "Mining and materials", "15": "Food and drink", "16": "Agricultural machinery",
  "18": "Clothing and uniforms", "19": "Leather and textiles", "22": "Printed matter", "24": "Chemicals", "30": "Office and computing equipment",
  "31": "Electrical equipment", "32": "Telecoms equipment", "33": "Medical equipment and pharmaceuticals", "34": "Vehicles and transport equipment",
  "35": "Security, defence and emergency equipment", "37": "Sports and leisure goods", "38": "Laboratory and precision equipment", "39": "Furniture and household",
  "41": "Water", "42": "Industrial machinery", "43": "Construction machinery", "44": "Construction materials", "45": "Construction works",
  "48": "Software", "50": "Repair and maintenance", "51": "Installation services", "55": "Hotels, catering and accommodation", "60": "Transport services",
  "63": "Logistics and travel", "64": "Postal and telecoms services", "65": "Utilities", "66": "Financial and insurance services", "70": "Property services",
  "71": "Architecture and engineering", "72": "IT services", "73": "Research and development", "75": "Public administration and defence services",
  "76": "Oil and gas services", "77": "Agricultural and forestry services", "79": "Business services and consultancy", "80": "Education and training",
  "85": "Health and social care services", "90": "Waste, sewage and environmental services", "92": "Recreation and culture", "98": "Other community services"}
NUTS = {"UKC": "North East", "UKD": "North West", "UKE": "Yorkshire and The Humber", "UKF": "East Midlands", "UKG": "West Midlands", "UKH": "East of England",
  "UKI": "London", "UKJ": "South East", "UKK": "South West", "UKL": "Wales", "UKM": "Scotland", "UKN": "Northern Ireland"}
REGIONS = set(NUTS.values()) | {"East of England"}
def region(r):
    s = (r or "").strip()
    if s[:3] in NUTS: return NUTS[s[:3]]
    s = s.replace("Yorkshire and the Humber", "Yorkshire and The Humber").replace("East Of England", "East of England").replace("Eastern", "East of England")
    return s if s in REGIONS else None

def buyer_type(b, t):
    s = f"{b} {t or ''}"
    if re.search(r"\bNHS\b|Foundation Trust|Hospital|Integrated Care|\bICB\b|Health Board|Clinical Commissioning|Ambulance|Health and Social Care|Primary Care", s, re.I): return "NHS and health"
    if re.search(r"Police|Fire and Rescue|Fire Authority|Crime Commissioner", s, re.I): return "Police and fire"
    if re.search(r"University|College|School|Academy|Academies|Education Trust|Learning Trust|Multi Academy", s, re.I): return "Education"
    if re.search(r"Housing|Homes\b|Living\b", s, re.I) and not re.search(r"Council", s, re.I): return "Housing associations"
    if re.search(r"Council|Borough|County|Combined Authority|District|Metropolitan|Unitary|Mayor|Greater London Authority|Transport for|Parish|REGIONAL_AUTHORITY", s, re.I): return "Councils and local bodies"
    if re.search(r"Department|Ministry|Ministry of Defence|Home Office|Cabinet Office|HM |Her Majesty|His Majesty|Treasury|Crown Commercial|Government|Agency|Office for|Foreign|DVLA|HMRC|Revenue|Defence|Court|Prison|Probation|Highways|Network Rail|Environment Agency|Executive|Scottish|Welsh|Northern Ireland|Commission|Authority|Ofgem|Ofwat|UK Research|Innovation|MINISTRY|NATIONAL_AGENCY|MINISTRY", s, re.I): return "Central government and agencies"
    return "Other public bodies"

def parse(d):
    try: return datetime.date.fromisoformat(d) if d else None
    except Exception: return None

PLACEHOLDER = re.compile(r"list of|refer to|see (the )?(contracts finder|notice|attach)|attachment|not applicable|awarded to \d+ suppliers|^various|^n/?a$|multiple suppliers|^tbc|^see |framework suppliers", re.I)
norm = lambda s: re.sub(r"[^a-z0-9]", "", (s or "").lower())
recs = {}
for f in sorted(glob.glob("raw/contracts/*.jsonl")):
    for line in open(f):
        try: x = json.loads(line)
        except Exception: continue
        if (x.get("value") or 0) < 0: x["value"] = None  # a few notices carry negative or reversal values
        k = (x["src"], x.get("aid") or x.get("rid"))
        if k not in recs or (x.get("pub") or "") >= (recs[k].get("pub") or ""): recs[k] = x
print("records", len(recs))
# Cross-source duplicates: before 2025 above-threshold contracts were published on both services.
seen, rows = {}, []
for x in sorted(recs.values(), key=lambda x: (x["src"] != "fts", x.get("pub") or "")):
    v = x.get("value") or 0
    dk = (norm(x["title"])[:50], norm(x["buyer"])[:30], round(v, -3), (x.get("date") or "")[:7])
    if v and dk in seen: continue
    seen[dk] = 1; rows.append(x)
print("after cross-source dedupe", len(rows))

def url(x):
    if x["src"] == "cf": return "cf:" + x["ocid"].replace("ocds-b5fd17-", "")
    return "fts:" + (x.get("rid") or "")
def years(x):
    s, e = parse(x.get("start")) or parse(x.get("date")), parse(x.get("end"))
    if s and e and e > s: return max(1.0, (e - s).days / 365.25)
    return None

# ---------- last 12 months, same shape as before ----------
big, buyers, suppliers, n = [], defaultdict(lambda: [0, 0.0]), defaultdict(lambda: [0, 0.0]), 0
for x in rows:
    d = parse(x.get("date")) or parse(x.get("pub"))
    if not d or d < YEAR_AGO or d > TODAY: continue
    v = x.get("value") or 0; n += 1
    sups = [s["n"] for s in x["sups"] if s.get("n") and not PLACEHOLDER.search(s["n"])] or (["Suppliers not named in the notice"] if x["sups"] else [])
    buyers[x["buyer"]][0] += 1; buyers[x["buyer"]][1] += v
    for s in sups: suppliers[s][0] += 1; suppliers[s][1] += v / max(len(sups), 1)
    if v >= 1e6:
        big.append({"id": x["ocid"] if x["src"] == "cf" else x.get("rid"), "src": x["src"], "url": url(x), "title": x["title"], "buyer": x["buyer"], "suppliers": sups, "value": v,
                    "date": str(d), "cpv": x.get("cpv_desc"), "category": x.get("cat"), "method": x.get("method"), "sme": x.get("sme"), "postcode": x.get("pc"),
                    "start": x.get("start") or "", "end": x.get("end") or "", "framework": x.get("fw")})
top = lambda dd: sorted(([k, c, round(v)] for k, (c, v) in dd.items()), key=lambda x: -x[2])
json.dump({"source": {"name": f"Contracts Finder and Find a Tender (OCDS APIs), contract awards dated {YEAR_AGO} to {TODAY}", "url": "https://www.find-tender.service.gov.uk/",
                      "note": "Both services, de-duplicated. Values are as published and can include framework ceilings."},
           "n_awards": n, "large_awards": sorted(big, key=lambda x: -x["value"]),
           "buyers": top(buyers)[:1500], "suppliers": top(suppliers)[:3000]},
          open("public/data/contracts.json", "w"), separators=(",", ":"))
print("last 12 months", n, len(big))

# ---------- in force today ----------
F = ["url", "title", "buyer", "btype", "suppliers", "value", "annual", "date", "start", "end", "assumed", "sector", "cat", "method", "region", "pc", "fw", "ceiling", "sme", "desc"]
live, agg = [], {k: defaultdict(lambda: [0, 0.0, 0.0]) for k in ("btype", "sector", "region", "year", "buyer", "supplier", "src")}
nlive = 0
for x in rows:
    d = parse(x.get("date")) or parse(x.get("pub")); e = parse(x.get("end"))
    if not d or d > TODAY: continue
    if e: ok, assumed = e >= TODAY, False
    else: ok, assumed = d >= TODAY - datetime.timedelta(days=365 * ASSUME_YEARS), True
    if not ok: continue
    v = x.get("value") or 0
    if x.get("status") in ("cancelled", "terminated"): continue
    nlive += 1
    fw = bool(x.get("fw")); ceiling = v >= CEILING
    y = years(x); annual = v / y if y else v / ASSUME_YEARS
    spend = 0 if (fw or ceiling) else v
    sec = CPV.get((x.get("cpv") or "")[:2], "Other"); bt = buyer_type(x["buyer"], x.get("buyer_type")); reg = region(x.get("region")) or region(x.get("buyer_region"))
    sups = [s["n"] for s in x["sups"] if s.get("n") and not PLACEHOLDER.search(s["n"])] or (["Suppliers not named in the notice"] if x["sups"] else [])
    for k, key in (("btype", bt), ("sector", sec), ("region", reg or "Not stated"), ("year", str(d.year)), ("buyer", x["buyer"]), ("src", x["src"])):
        a = agg[k][key]; a[0] += 1; a[1] += spend; a[2] += 0 if (fw or ceiling) else annual
    for s in sups:
        a = agg["supplier"][s]; a[0] += 1; a[1] += spend / max(1, len(sups)); a[2] += (0 if (fw or ceiling) else annual) / max(1, len(sups))
    if v >= LIVE_MIN:
        live.append([url(x), x["title"][:200], x["buyer"], bt, "; ".join(sups)[:300], round(v), round(annual), str(d), x.get("start") or "", x.get("end") or "", 1 if assumed else 0,
                     sec, x.get("cat") or "", (x.get("method") or "")[:60], reg or "", (x.get("pc") or "").upper().replace(" ", "")[:4] if x.get("pc") else "",
                     1 if fw else 0, 1 if ceiling else 0, 1 if x.get("sme") or any(s.get("sme") for s in x["sups"]) else 0, (x.get("desc") or "")[:160] if v >= BIG_MIN else ""])
live.sort(key=lambda r: -r[5])
tab = lambda k, lim=None: sorted(([key, c, round(v), round(a)] for key, (c, v, a) in agg[k].items()), key=lambda r: -r[2])[:lim]
out = {"source": {"name": f"Contracts Finder (award notices since 2015) and Find a Tender (since 2021), contracts in force on {TODAY}",
                  "url": "https://www.contractsfinder.service.gov.uk/",
                  "note": f"In force = published end date on or after {TODAY}; where no end date is published (most Find a Tender notices), awarded in the last {ASSUME_YEARS} years (flagged 'assumed'). "
                          f"Rows listed individually are those worth £{LIVE_MIN:,} or more; breakdowns count every contract. Framework agreements and single awards over £{CEILING/1e9:.0f}bn are ceilings, not spending, and are left out of value totals. "
                          "Annual value spreads the published value evenly over the contract term (or over three years when no term is published)."},
       "as_of": str(TODAY), "n_live": nlive, "n_rows": len([r for r in live if r[5] >= BIG_MIN]), "n_small": len([r for r in live if r[5] < BIG_MIN]), "big_min": BIG_MIN, "fields": F, "rows": [r for r in live if r[5] >= BIG_MIN],
       "by_btype": tab("btype"), "by_sector": tab("sector"), "by_region": tab("region"), "by_year": sorted(tab("year"), key=lambda r: r[0]), "by_src": tab("src"),
       "top_buyers": tab("buyer", 400), "top_suppliers": tab("supplier", 1000)}
json.dump(out, open("public/data/contracts_live.json", "w"), separators=(",", ":"))
json.dump({"source": out["source"], "fields": F, "rows": [r[:-1] + [""] for r in live if r[5] < BIG_MIN]}, open("public/data/contracts_live_small.json", "w"), separators=(",", ":"))
print("live", nlive, "rows", len(live), "MB", round(os.path.getsize("public/data/contracts_live.json") / 1e6, 1))
print("small MB", round(os.path.getsize("public/data/contracts_live_small.json") / 1e6, 1), "spend £bn", round(sum(r[2] for r in out["by_btype"]) / 1e9, 1), "annual £bn", round(sum(r[3] for r in out["by_btype"]) / 1e9, 1))
print(out["by_btype"]); print(out["by_year"])
