# UK Policy Atlas

One place to see what the UK state spends, runs and builds, and where it is going wrong or working. Every number in the app comes from an official file that is cited on the card that shows it.

Live site: https://1me234.github.io/uk-policy-atlas/ (deployed from `main` by GitHub Actions)

## Sections

| Area | What it shows | Main source |
|---|---|---|
| Overview, Findings & plan | Headline numbers; findings computed from the data; IfG service ratings; a strategy workbench you can export as Markdown | All of the below |
| Policy history | 20 landmark policies: context, what changed, effects, and charts of the cost and outcome data that track them | Curated, with citations; charts from the datasets below |
| Spending & fiscal | Spending by department, function and economic category; 1900+ debt and deficit series | HMT PESA 2025, OBR databank |
| Contracts & suppliers | Every contract in force today (about 100,000), searchable and filterable by buyer type, sector, region, value and end date, with CSV download; biggest suppliers and buyers; last 12 months of awards | Find a Tender (all awards since 2021) and Contracts Finder (OCDS APIs) |
| Departments & civil service | Staff, grades, pay, location, budgets and arm's-length bodies per department | Civil Service Statistics 2025, PESA, GOV.UK |
| Projects & investment | 189 major projects with delivery-confidence ratings; the 734-line NISTA ten-year infrastructure pipeline with yearly cost profiles; 41 headline investment commitments (Spending Review 2025, National Wealth Fund, GB Energy) | NISTA Annual Report 2025-26, NISTA Infrastructure Pipeline (March 2026), SR2025, NWF accounts |
| Foreign affairs & defence | UK aid by department, country, sector and project (2017-2024); defence and intelligence spending and projects | FCDO Statistics on International Development, PESA, NISTA |
| UK map | Every nation, English region and local authority (zoom or click to drill down): public spending per head by function, council finances, demographics, benefits, schools and contract awards. Make changes for an area (council grant, care, special needs, schools, housing, NHS, infrastructure, a new project placed on the map), see the local and national effects and ways to pay, and put them into a sandbox game; a game's national budget is shared back out to places | HMT Country and Regional Analysis (PESA 2025 ch. 9), MHCLG Revenue Outturn, DWP, DfE, Contracts Finder with the ONS Postcode Directory |
| Infrastructure map | 2,583 rail stations with passenger numbers 1997-2026; ~26,000 assets (roads, rail, reservoirs, power, ports, hospitals...) with build dates, cost and parent scheme where known | ORR station usage, Wikidata |
| Councils | Choropleth of 2025-26 outturn per head, reserves, SEND (DSG) deficits, EHC plans and their timeliness, exceptional financial support, benefit spending per resident, debt costs | MHCLG Revenue Outturn, DfE EHC plans, ONS population and boundaries |
| NHS | Waiting lists since 2007, waits by specialty, cancer, diagnostics, ambulance; funding, ICB map, hospitals, projects | NHS England statistical press notices, PESA, NISTA |
| Education | Every open school: capacity, free school meals, GCSE results, Ofsted outcome; academy trusts | DfE GIAS, KS4 performance (EES API), Ofsted management information |
| Borders, asylum & removals | Small boat arrivals by month and nationality, asylum claims, decisions and backlog, support and hotels, detention, returns since 2004, inadmissibility, settlement and citizenship; costs, Rwanda and the Illegal Migration Act, legal constraints, and the 'remigration' debate with the party plans and their arithmetic | Home Office immigration system statistics (year ending June 2026), NAO, Migration Observatory |
| Eugenics & sterilisation | History of the British eugenics movement, the Mental Deficiency Act 1913, the failed sterilisation bills, programmes in the US, Germany, Sweden, Japan and elsewhere, why they ended, and the law that forbids them. History only | Curated, with citations |
| Social security | Benefit spending 1948 to forecast, caseloads, spending by council area | DWP benefit expenditure tables |
| Charities & NGOs | 172,000 charities, income, government funding dependence | Charity Commission register |
| Policy simulator | Change taxes, budgets, civil service size, NHS productivity, gilt yields, asylum and returns capacity, immigration law (ECHR, settlement, citizenship deprivation, entry by descent or nationality) chemical suppression for sex offenders, sentence lengths by offence group (with fraud and white-collar crime set separately), community orders and unpaid work, or penal labour (compulsory work, outdoor crews, restrained crews, lifelong labour, sent to regions by need) with its legal hurdles and the laws that clear them, and trace the effects through borrowing, debt, GDP, unemployment, the NHS waiting list, council reserves and the fiscal rules, 2026-27 to 2030-31. Every parameter is sourced and editable; scenarios save and share by link | OBR databank (baseline), HMRC tax ready reckoner, OBR multipliers |
| Model lab | Mini-simulations. First model: a state-orchestrated bubble, seizure, relocation and reintegration cycle, run 400 times and compared with laissez-faire and directed consolidation, with a sensitivity chart | Stylised; legal routes and historical parallels cited |
| Sources & catalogue | Every dataset, 54 outside organisations that publish related research, and the backlog of data not yet ingested | |

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # static site in dist/
```

## Rebuild the data

```bash
pip install pandas openpyxl pyproj requests   # plus poppler-utils (pdftotext) and LibreOffice
./pipeline/run_all.sh
```

Each `pipeline/build_*.py` script downloads its source into `raw/` and writes one `public/data/*.json` file with a `source` block (`name`, `url`, `file`). Hand-curated files (organisations catalogue, policy history, independent ratings, data backlog) live in `pipeline/curated/`.

## Known gaps

NHS England's statistics pages and NHS Digital block automated access, so NHS figures come from the press-notice PDFs those pages link to (national level). Trust-level waiting lists, workforce and trust finance are not yet ingested. Progress 8 is not published for 2025-26. See the backlog on the Sources page for the full list.
