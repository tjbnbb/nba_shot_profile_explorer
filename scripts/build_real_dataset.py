import csv
import json
import shutil
import urllib.request
import zipfile
from pathlib import Path


PROJECT_DIR = Path(__file__).resolve().parents[1]
RAW_DIR = PROJECT_DIR / "data" / "raw"
PROCESSED_DIR = PROJECT_DIR / "data" / "processed"
OUTPUT_CSV = PROCESSED_DIR / "nba_shots_2021_2025.csv"
MANIFEST_JSON = PROCESSED_DIR / "dataset_manifest.json"

SEASONS = [2021, 2022, 2023, 2024, 2025]
SOURCE_BASE_URL = (
    "https://raw.githubusercontent.com/"
    "DomSamangy/NBA_Shots_04_23/main/NBA_{season}_Shots.csv.zip"
)

OUTPUT_COLUMNS = [
    "id",
    "season",
    "season_end_year",
    "player_id",
    "player",
    "team_id",
    "team",
    "game_date",
    "game_id",
    "event_type",
    "action_type",
    "shot_type",
    "zone",
    "zone_area",
    "zone_range",
    "x",
    "y",
    "shot_distance",
    "made",
    "points",
]


def download_file(url, target):
    request = urllib.request.Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0",
            "Accept": "application/octet-stream,*/*",
        },
    )
    with urllib.request.urlopen(request, timeout=90) as response:
        with target.open("wb") as file_obj:
            shutil.copyfileobj(response, file_obj)


def find_csv_member(zip_file):
    for name in zip_file.namelist():
        if name.lower().endswith(".csv") and not name.startswith("__MACOSX"):
            return name
    raise ValueError("No CSV file found in zip archive.")


def normalize_zone(raw_zone):
    zone = (raw_zone or "").strip()
    if zone in {"Left Corner 3", "Right Corner 3"}:
        return "Corner 3"
    if zone == "In The Paint (Non-RA)" or zone == "In the Paint (Non-RA)":
        return "Paint"
    if zone == "Midrange":
        return "Mid-Range"
    return zone


def to_float(value):
    if value in ("", None):
        return 0.0
    return float(value)


def convert_coordinates(row):
    raw_x = to_float(row["LOC_X"])
    raw_y = to_float(row["LOC_Y"])
    season_end_year = int(row["SEASON_1"])

    # The public files use two coordinate encodings. Earlier seasons store a
    # compact court coordinate, while later seasons store feet from the court
    # origin. Both are converted to NBA-style tenths of a foot centered on the
    # rim.
    if season_end_year <= 2022:
        x_value = raw_x * 100.0
        y_value = (raw_y - 5.775) * 100.0
    else:
        x_value = raw_x * 10.0
        y_value = (raw_y - 5.25) * 10.0

    return round(x_value, 2), round(y_value, 2)


def normalize_row(row, row_id):
    x_value, y_value = convert_coordinates(row)
    shot_type = row["SHOT_TYPE"]
    made = row["SHOT_MADE"].strip().upper() == "TRUE"
    points = 3 if "3PT" in shot_type else 2

    return {
        "id": row_id,
        "season": row["SEASON_2"],
        "season_end_year": row["SEASON_1"],
        "player_id": row["PLAYER_ID"],
        "player": row["PLAYER_NAME"],
        "team_id": row["TEAM_ID"],
        "team": row["TEAM_NAME"],
        "game_date": row["GAME_DATE"],
        "game_id": row["GAME_ID"],
        "event_type": row["EVENT_TYPE"],
        "action_type": row["ACTION_TYPE"],
        "shot_type": shot_type,
        "zone": normalize_zone(row["BASIC_ZONE"]),
        "zone_area": row["ZONE_NAME"],
        "zone_range": row["ZONE_RANGE"],
        "x": x_value,
        "y": y_value,
        "shot_distance": row["SHOT_DISTANCE"],
        "made": "1" if made else "0",
        "points": points,
    }


def should_keep(row):
    zone = normalize_zone(row["BASIC_ZONE"])
    if zone == "Backcourt":
        return False

    x_value, y_value = convert_coordinates(row)
    return -250.0 <= x_value <= 250.0 and -52.5 <= y_value <= 417.5


def build_dataset():
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)

    rows_written = 0
    season_counts = {}

    with OUTPUT_CSV.open("w", newline="", encoding="utf-8") as output_file:
        writer = csv.DictWriter(output_file, fieldnames=OUTPUT_COLUMNS)
        writer.writeheader()

        for season in SEASONS:
            zip_path = RAW_DIR / f"NBA_{season}_Shots.csv.zip"
            url = SOURCE_BASE_URL.format(season=season)

            if not zip_path.exists():
                print(f"Downloading {season}: {url}")
                download_file(url, zip_path)

            print(f"Processing {zip_path.name}")
            with zipfile.ZipFile(zip_path) as zipped:
                csv_member = find_csv_member(zipped)
                with zipped.open(csv_member) as csv_file:
                    text_stream = (line.decode("utf-8-sig") for line in csv_file)
                    reader = csv.DictReader(text_stream)

                    for row in reader:
                        if not should_keep(row):
                            continue

                        rows_written += 1
                        normalized = normalize_row(row, rows_written)
                        writer.writerow(normalized)
                        season_counts[normalized["season"]] = (
                            season_counts.get(normalized["season"], 0) + 1
                        )

    manifest = {
        "source": "DomSamangy/NBA_Shots_04_23",
        "source_url": "https://github.com/DomSamangy/NBA_Shots_04_25",
        "original_source": "NBA.com",
        "seasons": sorted(season_counts),
        "rows": rows_written,
        "season_counts": season_counts,
        "output": str(OUTPUT_CSV.relative_to(PROJECT_DIR)),
    }
    MANIFEST_JSON.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"Wrote {rows_written:,} real shot records to {OUTPUT_CSV}")


if __name__ == "__main__":
    build_dataset()
