#!/usr/bin/env bash
# Rebuild every dataset in public/data from the official sources.
# Downloads go to raw/ (gitignored). Needs Python 3.11+, pandas, openpyxl, pyproj, requests,
# and LibreOffice (soffice) for .ods files. Wikidata is rate-limited, so infrastructure runs last and is slow.
set -euo pipefail
cd "$(dirname "$0")/.."
# Contracts: crawl first (slow, resumable): for y in $(seq 2015 2026); do python3 pipeline/crawl_contracts.py cf $y; done; for y in $(seq 2021 2026); do python3 pipeline/crawl_contracts.py fts $y; done
# Infrastructure pipeline: save the March 2026 spreadsheet by hand to raw/invest/pipeline_2026_03.xlsx (see build_pipeline.py)
for s in spending orgs civil_service projects pipeline boundaries lookup councils population schools ks4 ofsted welfare welfare_la charities contracts places fiscal nhs_performance oda migration visas send efs stations sim_params legislation infrastructure; do
  echo "== $s"; python3 pipeline/build_$s.py
done
cp pipeline/curated/*.json public/data/
python3 pipeline/build_spend_items.py
python3 pipeline/build_politics.py
python3 pipeline/build_hub.py
echo "Done."
