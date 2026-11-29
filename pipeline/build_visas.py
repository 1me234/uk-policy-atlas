"""Visas, work routes, students, family, net migration, and who migrants are: public/data/visas.json.

Sources:
- Home Office, Immigration system statistics data tables, year ending September 2026 (published 26 November 2026):
  entry clearance visas summary tables (Vis_01, Vis_03a to Vis_05), the entry clearance outcomes detailed dataset
  (Data_Vis_D02: nationality, world region, route, main applicant or dependant), sponsored work visas by occupation
  and industry (Data_Occ_D02, SOC 2020) and sponsored study visas by course level (Data_Edu_D02), and extensions (Exe_01).
- ONS, Long-term international migration, provisional, year ending June 2026 (published 26 November 2026):
  immigration, emigration and net migration by nationality group, by reason, and by age and sex.
- ONS, Mid-2025 population estimates, MYE3 components of change: international migration in and out of every area.
"""
import json, os, re, subprocess, sys
from collections import defaultdict
import openpyxl
import pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
from govuk import attachments, download, get

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "raw", "visas")
PAGE = "/government/statistical-data-sets/immigration-system-statistics-data-tables"
WANT = {
    "summary": "Entry clearance visas summary tables",
    "outcomes": "Entry clearance visa applications and outcomes detailed datasets",
    "occupation": "Sponsored work entry clearance visas by occupation and industry (SOC 2020)",
    "study": "Sponsored study entry clearance visas by course level",
    "extensions": "Extensions summary tables",
}
LTIM_PAGE = "https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/internationalmigration/datasets/longterminternationalimmigrationemigrationandnetmigrationflowsprovisional"
MYE_URL = "https://www.ons.gov.uk/file?uri=/peoplepopulationandcommunity/populationandmigration/populationestimates/datasets/populationestimatesforukenglandandwalesscotlandandnorthernireland/mid2025/mye25tablesuk.xlsx"


def fetch():
    c, att = attachments(PAGE)
    files, urls = {}, {}
    for k, title in WANT.items():
        a = next(x for x in att if x["title"] and x["title"].startswith(title) and x["url"].endswith((".ods", ".xlsx")))
        f = download(a["url"], RAW)
        if f.endswith(".ods"):
            x = f[:-4] + ".xlsx"
            if not os.path.exists(x):
                subprocess.run(["soffice", "--headless", "--convert-to", "xlsx", "--outdir", RAW, f], check=True, capture_output=True)
            f = x
        files[k], urls[k] = f, a["url"]
    return files, urls


def ltim_file():
    meta = json.loads(get(LTIM_PAGE + "/data"))
    latest = meta["datasets"][0]["uri"]
    d = json.loads(get("https://www.ons.gov.uk" + latest + "/data"))
    url = "https://www.ons.gov.uk/file?uri=" + latest + "/" + d["downloads"][0]["file"]
    dest = os.path.join(ROOT, "raw", "ons_ltim", "ltim_" + d["downloads"][0]["file"])
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    if not os.path.exists(dest):
        open(dest, "wb").write(get(url))
    return dest, url, meta["description"]["title"]


def num(x):
    if isinstance(x, (int, float)):
        return x
    if isinstance(x, str):  # some older cells are stored as text
        try:
            return float(x.replace(",", "")) if "." in x else int(x.replace(",", ""))
        except ValueError:
            return None
    return None


def rows(wb, sheet):
    return list(wb[sheet].iter_rows(values_only=True))


def header_at(rs, first):
    return next(i for i, r in enumerate(rs) if r and isinstance(r[0], str) and r[0].strip().startswith(first))


def data_sheet(path, sheet, header_first="Year"):
    """Read a Home Office detailed dataset sheet into a DataFrame (header row found by its first cell)."""
    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    it = wb[sheet].iter_rows(values_only=True)
    head = None
    for r in it:
        if r and r[0] == header_first:
            head = [str(h).strip() for h in r if h is not None]
            break
    data = [r[:len(head)] for r in it if r and r[0] is not None]
    df = pd.DataFrame(data, columns=head)
    df["Year"] = df["Year"].astype(str).str[:4]
    return df


def ye_label(q):
    return "Year ending " + {"Q1": "March", "Q2": "June", "Q3": "September", "Q4": "December"}[q[-2:]] + " " + q[:4]


def last4(quarters):
    qs = sorted(set(quarters))
    return qs[-4:], qs[-8:-4]


def main():
    F, U = fetch()
    out = {"sources": []}

    # ---------- Vis_01: grants by route since 2014 ----------
    S = openpyxl.load_workbook(F["summary"], read_only=True, data_only=True)
    rs = rows(S, "Vis_01"); i = header_at(rs, "Visa type")
    head = [str(h).strip() if h is not None else "" for h in rs[i]]
    cols = [j for j, h in enumerate(head) if j > 0 and h and not h.lower().startswith(("change", "percentage"))]
    series = {}
    for r in rs[i + 1:]:
        if not r or r[0] is None:
            break
        series[str(r[0]).strip()] = [num(r[j]) for j in cols]
    out["grants"] = {"years": [head[j].replace(" [p]", "").strip() for j in cols], "series": series}

    def top(sheet):
        rs = rows(S, sheet); i = header_at(rs, "Rank")
        hd = [str(h).strip() if h else "" for h in rs[i]]
        g, n = hd.index("Applications granted"), hd.index("Nationality")
        res = []
        for r in rs[i + 1:]:
            if not r or r[0] is None:
                break
            if isinstance(r[g], (int, float)):
                res.append([r[n], r[g], r[hd.index("Grant rate")]])
        return res
    out["top_nationalities"] = {"work": top("Vis_03a"), "worker": top("Vis_03b"), "study": top("Vis_04"), "family": top("Vis_05")}

    # ---------- Detailed outcomes: route x region x nationality x main/dependant ----------
    D = data_sheet(F["outcomes"], "Data_Vis_D02")
    D = D[D["Case outcome"] == "Issued"].copy()
    D["Decisions"] = pd.to_numeric(D["Decisions"], errors="coerce").fillna(0)
    cur, prev = last4(D["Quarter"])
    ye, ye_prev = ye_label(cur[-1]), ye_label(prev[-1])
    D["period"] = D["Quarter"].map(lambda q: ye if q in cur else ye_prev if q in prev else None)
    LONG = ["Work", "Study", "Family", "Other"]  # groups that bring people to live here (visitors and transit excluded)
    grp = D[D["Visa type group"].isin(["Work", "Study", "Family"])]
    yrs = [str(y) for y in range(2014, 2026)]

    def pivot(df, by):
        a = df[df["Year"].isin(yrs)].groupby([by, "Year"])["Decisions"].sum()
        b = df[df["period"] == ye].groupby(by)["Decisions"].sum()
        keys = sorted(set(df[by]))
        return {"years": yrs + [ye], "series": {k: [int(a.get((k, y), 0)) for y in yrs] + [int(b.get(k, 0))] for k in keys}}
    out["by_region"] = {g: pivot(grp[grp["Visa type group"] == g], "Region") for g in ["Work", "Study", "Family"]}
    # Main applicants and dependants by route (dependants are a lever in their own right)
    sub = D[D["Visa type group"].isin(["Work", "Study"])]
    sub = sub.assign(route=sub["Visa type subgroup"].where(sub["Visa type"].isin(["Worker", "Sponsored study"]), sub["Visa type"]))
    dep = {}
    for r, df in sub.groupby("route"):
        a = df[df["Year"].isin(yrs)].groupby(["Applicant type", "Year"])["Decisions"].sum()
        b = df[df["period"] == ye].groupby("Applicant type")["Decisions"].sum()
        tot = sum(int(v) for v in b.values)
        if tot < 500:
            continue
        dep[r] = {t: [int(a.get((t, y), 0)) for y in yrs] + [int(b.get(t, 0))] for t in sorted(set(df["Applicant type"]))}
    out["applicant_type"] = {"years": yrs + [ye], "routes": dep}
    # Nationality, latest year, by group
    nat = grp[grp["period"].isin([ye, ye_prev])].groupby(["Nationality", "Region", "Visa type group", "period"])["Decisions"].sum().reset_index()
    tab = defaultdict(lambda: {"region": "", "Work": [0, 0], "Study": [0, 0], "Family": [0, 0]})
    for _, r in nat.iterrows():
        t = tab[r["Nationality"]]; t["region"] = r["Region"]; t[r["Visa type group"]][0 if r["period"] == ye else 1] += int(r["Decisions"])
    natl = sorted(([k, v["region"], *v["Work"], *v["Study"], *v["Family"]] for k, v in tab.items()), key=lambda x: -(x[2] + x[4] + x[6]))
    out["nationalities"] = {"cols": ["Nationality", "Region", "Work", "Work prev", "Study", "Study prev", "Family", "Family prev"], "rows": natl[:60], "period": ye, "prev": ye_prev}
    out["period"], out["period_prev"] = ye, ye_prev

    # ---------- Occupation and industry (sponsored work, main applicants) ----------
    O = data_sheet(F["occupation"], "Data_Occ_D02")
    O["Grants"] = pd.to_numeric(O["Grants"], errors="coerce").fillna(0)
    oc, op = last4(O["Quarter"])
    O["period"] = O["Quarter"].map(lambda q: ye if q in oc else ye_prev if q in op else None)
    oyrs = sorted(y for y in set(O["Year"]) if y < cur[-1][:4] or cur[-1].endswith("Q4"))
    def opiv(by, df=O):
        a = df[df["Year"].isin(oyrs)].groupby([by, "Year"])["Grants"].sum()
        b = df[df["period"] == ye].groupby(by)["Grants"].sum(); c = df[df["period"] == ye_prev].groupby(by)["Grants"].sum()
        keys = sorted(set(df[by]), key=lambda k: -b.get(k, 0))
        return {"years": oyrs + [ye_prev, ye], "series": {k: [int(a.get((k, y), 0)) for y in oyrs] + [int(c.get(k, 0)), int(b.get(k, 0))] for k in keys}}
    out["occupation"] = {
        "industry": opiv("Industry"), "major": opiv("Occ. major group"), "subgroup": opiv("Visa type subgroup"),
        "industry_by_route": {r: opiv("Industry", O[O["Visa type subgroup"] == r]) for r in ["Skilled Worker", "Health and Care Worker", "Senior or Specialist Worker"] if r in set(O["Visa type subgroup"])},
    }
    unit = O[O["period"].isin([ye, ye_prev]) & (O["Occ. unit group"] != "*")].groupby(["Occ. unit group", "Visa type subgroup", "period"])["Grants"].sum().reset_index()
    ut = defaultdict(lambda: [0, 0, defaultdict(int)])
    for _, r in unit.iterrows():
        t = ut[r["Occ. unit group"]]; t[0 if r["period"] == ye else 1] += int(r["Grants"])
        if r["period"] == ye: t[2][r["Visa type subgroup"]] += int(r["Grants"])
    out["occupation"]["top_units"] = sorted(([k, v[0], v[1], max(v[2], key=v[2].get) if v[2] else ""] for k, v in ut.items()), key=lambda x: -x[1])[:40]

    # ---------- Study by course level ----------
    E = data_sheet(F["study"], "Data_Edu_D02")
    E["Grants"] = pd.to_numeric(E["Grants"], errors="coerce").fillna(0)
    ec, ep = last4(E["Quarter"])
    E["period"] = E["Quarter"].map(lambda q: ye if q in ec else ye_prev if q in ep else None)
    eyrs = [y for y in sorted(set(E["Year"])) if int(y) < int(cur[-1][:4])]
    a = E[E["Year"].isin(eyrs)].groupby(["Course level", "Year"])["Grants"].sum(); b = E[E["period"] == ye].groupby("Course level")["Grants"].sum()
    out["study_level"] = {"years": eyrs + [ye], "series": {k: [int(a.get((k, y), 0)) for y in eyrs] + [int(b.get(k, 0))] for k in sorted(set(E["Course level"]))}}
    en = E[E["period"] == ye].groupby(["Nationality", "Course level"])["Grants"].sum().reset_index()
    et = defaultdict(dict)
    for _, r in en.iterrows():
        et[r["Nationality"]][r["Course level"]] = int(r["Grants"])
    out["study_nationality"] = sorted(([k, sum(v.values()), v] for k, v in et.items()), key=lambda x: -x[1])[:15]

    # ---------- Extensions ----------
    X = openpyxl.load_workbook(F["extensions"], read_only=True, data_only=True)
    rs = rows(X, "Exe_01"); i = header_at(rs, "Year")
    hd = [str(h).strip() if h is not None else "" for h in rs[i]]
    cols = [j for j, h in enumerate(hd) if j > 0 and h and not h.lower().startswith(("change", "percentage"))]
    ser = {}
    for r in rs[i + 1:]:
        if not r or r[0] is None:
            break
        ser[str(r[0]).strip()] = [num(r[j]) for j in cols]
    out["extensions"] = {"years": [hd[j].replace(" [p]", "").strip() for j in cols], "series": ser}

    # ---------- ONS long-term international migration ----------
    lf, lurl, ltitle = ltim_file()
    W = openpyxl.load_workbook(lf, read_only=True, data_only=True)
    def ons_table(sheet, key_cols=2):
        rs = rows(W, sheet); i = header_at(rs, "Flow") if sheet[0] in "1248" or sheet.startswith(("4", "7")) else header_at(rs, "Nationality")
        hd = [re.sub(r"\s+", " ", re.sub(r"\[.*?\]", "", str(h))).strip() if h is not None else "" for h in rs[i]]
        while hd and not hd[-1]: hd.pop()
        body = []
        for r in rs[i + 1:]:
            if not r or r[0] is None:
                break
            body.append([str(x).strip() if j < key_cols else num(x) for j, x in enumerate(r[:len(hd)])])
        return {"cols": hd, "rows": body}
    out["ltim"] = {"title": ltitle, "by_nationality": ons_table("1"), "non_eu_reason": ons_table("4b"), "eu_reason": ons_table("4a"),
                   "top_non_eu": ons_table("3e", 3), "age_sex": {k: ons_table(s) for k, s in [("British", "7a"), ("EU+ visa", "7b"), ("EU settled status", "7c"), ("Non-EU+", "7d")]}}

    # ---------- Where migrants arrive: international migration by area, mid-2024 to mid-2025 ----------
    mf = os.path.join(ROOT, "raw", "mye25tablesuk.xlsx")
    if not os.path.exists(mf):
        open(mf, "wb").write(get(MYE_URL))
    M = openpyxl.load_workbook(mf, read_only=True, data_only=True)
    rs = rows(M, "MYE3"); i = header_at(rs, "Code")
    hd = [str(h) for h in rs[i]]
    ci = {k: hd.index(k) for k in ["Code", "Name", "Geography", "Estimated Population mid-2025", "International Migration Inflow", "International Migration Outflow", "International Migration Net"]}
    areas = []
    for r in rs[i + 1:]:
        if not r or r[0] is None:
            continue
        areas.append([r[ci["Code"]], r[ci["Name"]], r[ci["Geography"]], num(r[ci["Estimated Population mid-2025"]]), num(r[ci["International Migration Inflow"]]), num(r[ci["International Migration Outflow"]]), num(r[ci["International Migration Net"]])])
    out["areas"] = {"cols": ["code", "name", "geography", "pop", "in", "out", "net"], "rows": areas, "period": "mid-2024 to mid-2025"}

    out["sources"] = [
        {"name": f"Home Office, Immigration system statistics, {ye.lower()}", "url": "https://www.gov.uk" + PAGE, "files": U},
        {"name": f"ONS, {ltitle}, year ending June 2026", "url": LTIM_PAGE, "file": lurl},
        {"name": "ONS, Population estimates for the UK, mid-2025 (MYE3 components of change)", "url": "https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/populationestimates/datasets/populationestimatesforukenglandandwalesscotlandandnorthernireland", "file": MYE_URL},
    ]
    out["source"] = out["sources"][0]
    path = os.path.join(ROOT, "public", "data", "visas.json")
    json.dump(out, open(path, "w"), separators=(",", ":"), default=str)
    print("wrote", path, os.path.getsize(path) // 1024, "KB")


if __name__ == "__main__":
    main()
