"""Lines of current spending the simulator and sandbox let you cut, scale or cancel, beyond the Major Projects
Portfolio (which the engine reads from major_projects.json): publicly financed infrastructure pipeline projects,
headline investment commitments, and contracts in force. Writes public/data/spend_items.json.
Run after build_pipeline.py and build_contracts.py; reads pipeline/curated/investments.json."""
import json, re
norm = lambda s: re.sub(r"[^a-z0-9 ]", "", (s or "").lower()).strip()
gm = json.load(open("public/data/major_projects.json"))["projects"]
gnames = {norm(p["name"])[:25] for p in gm}
items = []
pl = json.load(open("public/data/infra_pipeline.json"))
for x in pl["items"]:
    fy = (x["profile_m"] or [None, None])[1]  # 2026-27
    if not fy or fy < 5 or x["in_parent"] == "Yes" or x["financing"] == "Private": continue
    if norm(x["name"])[:25] in gnames: continue
    items.append({"id": "pl:" + x["id"][:8], "name": x["name"], "dept": x["provider"] or "", "fy": round(fy / 1000, 4), "end": (x["in_service"] or "")[:4] or None,
                  "cap": True, "src": "pipeline", "sector": x["sector"], "note": f'{x["kind"].title()} in the NISTA pipeline; {x["financing"] or "financing not stated"}; {x["status"] or ""}'.strip("; ")})
inv = json.load(open("pipeline/curated/investments.json"))["investments"]
for x in inv:
    if x["gmpp"] or x["id"].startswith("nwf-sizewell"): continue
    items.append({"id": "inv:" + x["id"], "name": x["name"], "dept": x["body"], "fy": x["annual_bn"], "end": x["to"][:4], "cap": not re.search(r"^Resource", x["type"]),
                  "src": "invest", "sector": x["sector"], "note": x["note"]})
cl = json.load(open("public/data/contracts_live.json")); F = cl["fields"]
for r in cl["rows"]:
    c = dict(zip(F, r))
    if c["fw"] or c["ceiling"] or c["annual"] < 10e6: continue
    items.append({"id": "ct:" + c["url"].split(":", 1)[1][:24], "name": c["title"], "dept": c["buyer"], "fy": round(c["annual"] / 1e9, 4), "end": c["end"][:4] or None,
                  "cap": c["cat"] == "works", "src": "contract", "sector": c["sector"], "note": f'Supplier: {c["suppliers"][:120]}. £{c["value"]/1e6:,.0f}m over the term{" (end date not published)" if c["assumed"] else ""}.'})
seen, out = set(), []
for x in items:
    if x["id"] in seen: continue
    seen.add(x["id"]); out.append(x)
json.dump({"source": {"name": "NISTA Infrastructure Pipeline (March 2026), curated investment commitments, and contracts in force worth £10m+ a year",
                      "note": "Annual amounts: pipeline 2026-27 cost profile; investments averaged over their period; contracts spread over their term."}, "items": out},
          open("public/data/spend_items.json", "w"), separators=(",", ":"))
from collections import Counter
print(len(out), Counter(x["src"] for x in out), {k: round(sum(x["fy"] for x in out if x["src"] == k), 1) for k in ("pipeline", "invest", "contract")})
