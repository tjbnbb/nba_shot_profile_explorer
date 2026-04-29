# NBA Shot Profile Explorer

This project is an interactive local web application for exploring NBA shot
profiles. It supports spatial shot maps, player comparison, season filtering,
team comparison, comparison-season filtering, and regional summaries.

The project uses real NBA regular-season shot-location data for five seasons:
2020-21 through 2024-25. The processed dataset contains 1,061,029 shot records
derived from the public `DomSamangy/NBA_Shots_04_25` dataset, whose README lists
NBA.com as the original data source.

## First-Time Setup

The processed CSV file is not committed to GitHub because it is larger than
GitHub's 100 MB single-file limit. If you have just cloned this repository,
build the processed dataset before starting the web app:

```powershell
python scripts/build_real_dataset.py
```

This script uses the season zip files in `data/raw` and creates:

```text
data/processed/nba_shots_2021_2025.csv
```

## Run the App

After the processed dataset exists, start the local server:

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
- `scripts/build_real_dataset.py`: builds the five-season processed shot
  dataset.
- `data/raw`: downloaded zip files for each season.
- `data/processed`: generated dataset manifest and local processed CSV.
- `static/index.html`: application layout.
- `static/styles.css`: visual design and responsive layout.
- `static/app.js`: interactive court rendering and linked charts.
