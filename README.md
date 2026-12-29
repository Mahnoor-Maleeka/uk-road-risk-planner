# UK Road Risk & Dispatch Planner

A live decision-support web app built on **100,927 real UK road collisions (2024 DfT STATS19)** that turns an honest data-leakage audit into something a fleet, safety, or planning team can actually use.

**Live demo:** https://mahnoor-maleeka.github.io/uk-road-risk-planner/

## What it does

- **Risk Scorer:** Pick speed limit, area type (urban/rural), lighting, weather, road surface, road type, road class, junction, day type, and hour. Returns a calibrated serious/fatal risk probability vs the 24.8% UK baseline, relative multiplier, factor-by-factor log-odds shift, matching real 2024 collision counts, and plain dispatch notes.
- **UK Hotspot Map:** Interactive Leaflet map plotting 180 real UK collision clusters (3 km grid, minimum 35 crashes each) with severity, rural/speed, and darkness filters, plus a clickable list of the top 25 UK road corridors.
- **Time & Factors:** 7-day by 24-hour severity heatmap and factor breakdowns by speed limit, lighting, road type, and weather.
- **Model & Leakage Lab:** Interactive alert-threshold slider comparing Precision, Recall, F1-macro, and alert volume on the 25,232-row held-out test set, plus a toggle comparing the honest pre-crash models against a leaky model that leaves post-event columns in.

## Why the F1-macro is around 0.58

After auditing all 44 raw columns, 6 post-event leakage columns (such as `collision_adjusted_severity_serious`, `did_police_officer_attend_scene_of_accident`, and `number_of_casualties`) were removed, along with hidden proxy `special_conditions_at_site` (Cramer's V = 0.9463 against post-event flag `collision_injury_based`). Pre-crash road, weather, and time conditions alone do not include impact speed, vehicle type, or pedestrian details, so honest models stay around 0.55 to 0.58 F1-macro and 0.59 to 0.63 ROC-AUC.

## Run locally

```bash
# Optional: regenerate src/data/roadData.json from the official UK DfT 2024 CSV
python ml/build_artifacts.py
python -m pytest -v

# Start frontend
npm install
npm run dev
```

## Data source

UK Department for Transport, STATS19 Road Safety Open Data (2024 collisions, Open Government Licence v3):
https://data.dft.gov.uk/road-accidents-safety-data/dft-road-casualty-statistics-collision-2024.csv
