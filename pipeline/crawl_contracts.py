"""Crawl contract award notices from Contracts Finder (cf, 2015 on) and Find a Tender (fts, 2021 on)
into raw/contracts/<src>_<year>.jsonl, one compact record per awarded contract.

  python3 pipeline/crawl_contracts.py cf 2019      # one year
  python3 pipeline/crawl_contracts.py fts 2024

Both services publish OCDS release packages, 100 per page with a `links.next` cursor. A year is fetched in
weekly windows (Contracts Finder by publication date, Find a Tender by last-updated date) and resumed from the
last finished week if the output already exists. build_contracts.py merges, de-duplicates and filters them."""
import json, os, sys, time, datetime, urllib.request, urllib.parse, re

UA = {"User-Agent": "uk-policy-atlas/0.2 (open data research)"}
SRC, YEAR = sys.argv[1], int(sys.argv[2])
TODAY = datetime.date.today()
OUT = f"raw/contracts/{SRC}_{YEAR}.jsonl"
os.makedirs("raw/contracts", exist_ok=True)

def get(url):
    for attempt in range(8):
        try:
            return json.loads(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120).read().decode("utf-8", "replace"))  # some pages carry stray non-UTF-8 bytes
        except Exception as e:
            print(SRC, YEAR, "retry", attempt, str(e)[:120], flush=True); time.sleep(min(300, 10 * 2 ** attempt))
    return None

d10 = lambda s: (s or "")[:10] or None
def num(v):
    try: return float(v)
    except Exception: return None

def party_map(r):
    return {p.get("id"): p for p in r.get("parties") or []}

def buyer_info(r, parties):
    b = r.get("buyer") or {}
    p = parties.get(b.get("id")) or next((p for p in parties.values() if "buyer" in (p.get("roles") or [])), {}) or {}
    addr = p.get("address") or {}
    cls = next((c.get("description") for c in (p.get("details") or {}).get("classifications") or [] if c.get("scheme") in ("TED_CA_TYPE", "UK_CA_TYPE")), None)
    return {"name": b.get("name") or p.get("name") or "?", "pc": addr.get("postalCode"), "region": addr.get("region"), "type": cls}

def is_framework(t, title):
    tech = t.get("techniques") or {}
    if tech.get("hasFrameworkAgreement"): return True
    s = f"{title} {t.get('procurementMethodDetails') or ''}"
    return bool(re.search(r"framework", s, re.I)) and not re.search(r"call[- ]?off|mini[- ]?comp", s, re.I)

def records(r):
    t = r.get("tender") or {}
    parties = party_map(r)
    by = buyer_info(r, parties)
    cpv = t.get("classification") or {}
    items = t.get("items") or []
    if not cpv and items: cpv = (items[0].get("classification") or {})
    deliv = next((x for it in items for x in it.get("deliveryAddresses") or [] if x.get("postalCode") or x.get("region")), {})
    contracts = {c.get("awardID"): c for c in r.get("contracts") or []}
    base = {"src": SRC, "ocid": r.get("ocid"), "rid": r.get("id"), "pub": d10(r.get("date")),
            "title": (t.get("title") or "").strip(), "desc": re.sub(r"\s+", " ", t.get("description") or "")[:400],
            "buyer": by["name"], "buyer_pc": by["pc"], "buyer_region": by["region"], "buyer_type": by["type"],
            "cpv": cpv.get("id"), "cpv_desc": cpv.get("description"), "cat": t.get("mainProcurementCategory"),
            "method": t.get("procurementMethodDetails") or t.get("procurementMethod"),
            "sme": (t.get("suitability") or {}).get("sme"),
            "pc": deliv.get("postalCode") or by["pc"], "region": deliv.get("region") or by["region"]}
    out = []
    for a in r.get("awards") or []:
        if a.get("status") in ("cancelled", "unsuccessful"): continue
        c = contracts.get(a.get("id")) or {}
        if c.get("status") in ("cancelled", "terminated") and not c.get("value"): continue
        v = num(((c.get("value") or a.get("value") or {}).get("amount")))
        per = c.get("period") or a.get("contractPeriod") or {}
        if not per.get("endDate"):
            lot = next((l for l in t.get("lots") or [] if l.get("id") in (a.get("relatedLots") or [])), None)
            per = (lot or {}).get("contractPeriod") or t.get("contractPeriod") or per
        sups = []
        for s in a.get("suppliers") or []:
            p = parties.get(s.get("id")) or {}
            ident = p.get("identifier") or {}
            sups.append({"n": (s.get("name") or p.get("name") or "").strip(), "id": ident.get("id") if ident.get("scheme") == "GB-COH" else None,
                         "sme": ((p.get("details") or {}).get("scale") == "sme") or None})
        out.append({**base, "aid": a.get("id"), "atitle": (a.get("title") or "").strip() or None, "value": v,
                    "date": d10(c.get("dateSigned") or a.get("date")) or base["pub"],
                    "start": d10(per.get("startDate")), "end": d10(per.get("endDate")),
                    "status": c.get("status") or a.get("status"), "fw": is_framework(t, base["title"]), "sups": sups})
    return out

def endpoint(a, b):
    if SRC == "cf":
        return "https://www.contractsfinder.service.gov.uk/Published/Notices/OCDS/Search?" + urllib.parse.urlencode(
            {"publishedFrom": f"{a}T00:00:00", "publishedTo": f"{b}T00:00:00", "stages": "award", "limit": 100})
    return "https://www.find-tender.service.gov.uk/api/1.0/ocdsReleasePackages?" + urllib.parse.urlencode(
        {"updatedFrom": f"{a}T00:00:00", "updatedTo": f"{b}T00:00:00", "stages": "award", "limit": 100})

try: os.close(os.open(OUT + ".lock", os.O_CREAT | os.O_EXCL))
except FileExistsError: print(SRC, YEAR, "already running (delete the .lock file if not)"); sys.exit(0)
import atexit; atexit.register(lambda: os.path.exists(OUT + ".lock") and os.remove(OUT + ".lock"))
done_file = OUT + ".done"
done = set(open(done_file).read().split()) if os.path.exists(done_file) else set()
day, end = datetime.date(YEAR, 1, 1), min(datetime.date(YEAR + 1, 1, 1), TODAY + datetime.timedelta(days=1))
n = 0
with open(OUT, "a") as f:
    while day < end:
        nxt = min(day + datetime.timedelta(days=7), end)
        if str(day) not in done:
            url, rows = endpoint(day, nxt), []
            while url:
                d = get(url)
                if d is None: print(SRC, YEAR, "GAVE UP", url, flush=True); sys.exit(1)
                for r in d.get("releases") or []:
                    rows += records(r)
                url = (d.get("links") or {}).get("next")
                time.sleep(0.25)
            for x in rows: f.write(json.dumps(x, separators=(",", ":")) + "\n")
            f.flush(); open(done_file, "a").write(f"{day}\n"); n += len(rows)
            print(SRC, YEAR, day, len(rows), n, flush=True)
        day = nxt
print(SRC, YEAR, "finished", n, flush=True)
