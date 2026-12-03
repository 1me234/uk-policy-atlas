"""Build public/data/politics.json: the 2024 general election by area (English counties, Scotland, Wales),
the House of Commons today, and the latest national poll. Used by the politics model (src/politics/).

Election results come from Wikipedia's tables of the 2024 general election in England (by ceremonial county),
Scotland and Wales, which cite the House of Commons Library and BBC results. Polls and seats are entered by hand
below from the sources named, because neither has a machine-readable feed reachable from the pipeline.
"""
import json, re, os, sys, time, urllib.request

RAW = os.path.join(os.path.dirname(__file__), "..", "raw", "elections")
OUT = os.path.join(os.path.dirname(__file__), "..", "public", "data", "politics.json")
UA = "uk-policy-atlas-pipeline/0.1 (research tool)"
PAGES = {"England": "2024_United_Kingdom_general_election_in_England", "Scotland": "2024_United_Kingdom_general_election_in_Scotland", "Wales": "2024_United_Kingdom_general_election_in_Wales"}

PARTY = [("Labour", "lab"), ("Conservative", "con"), ("Reform", "ref"), ("Liberal Democrat", "ld"), ("Green", "grn"),
         ("Scottish National", "snp"), ("Plaid", "pc")]

def fetch(n):
    os.makedirs(RAW, exist_ok=True)
    f = os.path.join(RAW, n + ".wiki")
    if not os.path.exists(f) or os.path.getsize(f) < 5000:
        url = f"https://en.wikipedia.org/w/index.php?title={PAGES[n]}&action=raw"
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        open(f, "wb").write(urllib.request.urlopen(req, timeout=60).read()); time.sleep(2)
    return open(f, encoding="utf-8").read()

def num(s):
    s = re.sub(r"\{\{[^}]*\}\}|'''|<[^>]+>", "", s).replace(",", "").strip()
    try: return float(s)
    except ValueError: return None

def table(txt):
    """Rows of a results table: party key, seats won, votes."""
    out = {}
    for row in txt.split("|-")[1:]:
        m = re.search(r"Party name with colour\|([^}|]+)", row)
        key = None
        if m:
            name = m.group(1)
            key = next((k for p, k in PARTY if p in name), "oth")
        elif re.search(r"\|\s*(align=left\|)?\s*Others", row): key = "oth"
        if not key: continue
        cells = [c for c in re.split(r"\|\||\n\|", row) if c.strip() and "Party name" not in c and "background" not in c]
        nums = [num(c) for c in cells]
        nums = [x for x in nums]
        seats = nums[0] if nums and nums[0] is not None else 0
        votes = next((x for x in nums if x is not None and x > 300), None)
        if votes is None: continue
        o = out.setdefault(key, [0, 0]); o[0] += seats; o[1] += votes
    return out

def sections(txt, start, level="==="):
    i = txt.find(start); body = txt[i:]
    parts = re.split(r"\n=== *(.+?) *===\n", body)
    for k in range(1, len(parts), 2):
        name = re.sub(r"\[\[[^|\]]*\|([^\]]+)\]\]|\[\[([^\]]+)\]\]", lambda m: m.group(1) or m.group(2), parts[k]).strip()
        t = parts[k + 1]; j = t.find("{|")
        if j < 0: continue
        yield name, t[j:t.find("|}", j)]

def area(name, nation, rows):
    seats = int(sum(v[0] for v in rows.values())); votes = sum(v[1] for v in rows.values())
    return {"name": name, "nation": nation, "seats": seats, "votes": int(votes),
            "share": {k: round(v[1] / votes * 100, 2) for k, v in rows.items()},
            "won": {k: int(v[0]) for k, v in rows.items() if v[0]}}

def main():
    areas = []
    E = fetch("England")
    for name, t in sections(E, "== By county =="):
        rows = table(t)
        if rows: areas.append(area(name, "England", rows))
    for n in ("Scotland", "Wales"):
        T = fetch(n); i = T.rfind("By affiliation"); j = T.find("{|", i)
        areas.append(area(n, n, table(T[j:T.find("|}", j)])))
    seats = sum(a["seats"] for a in areas)
    tot = {}
    for a in areas:
        for k, v in a["won"].items(): tot[k] = tot.get(k, 0) + v
    print(len(areas), "areas", seats, "seats", tot, file=sys.stderr)
    if not 625 <= seats <= 632: raise SystemExit(f"expected 632 GB seats, got {seats}")
    curated = json.load(open(os.path.join(os.path.dirname(__file__), "curated", "politics.json")))
    json.dump({"source": {"name": "2024 general election results by county, Scotland and Wales (House of Commons Library, via Wikipedia)", "url": "https://en.wikipedia.org/wiki/2024_United_Kingdom_general_election_in_England"},
               "areas": areas, **curated}, open(OUT, "w"), indent=0)

if __name__ == "__main__": main()
