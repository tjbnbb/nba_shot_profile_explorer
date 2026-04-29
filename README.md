# NBA Shot Profile Explorer

This project is an interactive local web application for exploring NBA shot
profiles. It supports spatial shot maps, player comparison, season filtering,
team comparison, comparison-season filtering, and regional summaries.

The project uses real NBA regular-season shot-location data for five seasons:
2020-21 through 2024-25. The processed dataset contains 1,061,029 shot records
derived from the public `DomSamangy/NBA_Shots_04_25` dataset, whose README lists
NBA.com as the original data source.

## Run

```powershell
python server.py
```

Then open:

```text
http://127.0.0.1:8000
```

## Project Structure

- `server.py`: local Python web server and API routes.
- `data_provider.py`: real shot-data loading, filtering, and summary logic.
- `scripts/build_real_dataset.py`: downloads and normalizes the five-season
  real shot-location dataset.
- `data/raw`: downloaded zip files for each season.
- `data/processed`: normalized CSV and dataset manifest used by the app.
- `static/index.html`: application layout.
- `static/styles.css`: visual design and responsive layout.
- `static/app.js`: interactive court rendering and linked charts.

## Rebuild Data

```powershell
python scripts/build_real_dataset.py
```

This will create `data/processed/nba_shots_2021_2025.csv` from the downloaded
season zip files.
