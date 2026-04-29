import csv
from collections import defaultdict
from pathlib import Path


PROJECT_DIR = Path(__file__).resolve().parent
DATA_FILE = PROJECT_DIR / "data" / "processed" / "nba_shots_2021_2025.csv"

ZONE_ORDER = [
    "Restricted Area",
    "Paint",
    "Mid-Range",
    "Corner 3",
    "Above the Break 3",
]

ZONE_EXPECTED_POINTS = {
    "Restricted Area": 1.30,
    "Paint": 0.94,
    "Mid-Range": 0.86,
    "Corner 3": 1.14,
    "Above the Break 3": 1.08,
}


def load_shots():
    if not DATA_FILE.exists():
        raise FileNotFoundError(
            "Real shot data is missing. Run "
            "`python scripts/build_real_dataset.py` from the project folder first."
        )

    shots = []
    with DATA_FILE.open(newline="", encoding="utf-8") as csv_file:
        reader = csv.DictReader(csv_file)
        for row in reader:
            shots.append(
                {
                    "id": int(row["id"]),
                    "season": row["season"],
                    "playerId": row["player_id"],
                    "player": row["player"],
                    "teamId": row["team_id"],
                    "team": row["team"],
                    "gameDate": row["game_date"],
                    "gameId": row["game_id"],
                    "eventType": row["event_type"],
                    "actionType": row["action_type"],
                    "shotType": row["shot_type"],
                    "zone": row["zone"],
                    "zoneArea": row["zone_area"],
                    "zoneRange": row["zone_range"],
                    "x": float(row["x"]),
                    "y": float(row["y"]),
                    "shotDistance": float(row["shot_distance"]),
                    "made": row["made"] == "1",
                    "points": int(row["points"]),
                }
            )
    return shots


SHOTS = load_shots()
SEASONS = sorted({shot["season"] for shot in SHOTS})
PLAYER_INDEX = defaultdict(list)
TEAM_INDEX = defaultdict(list)

for shot in SHOTS:
    PLAYER_INDEX[shot["player"]].append(shot)
    TEAM_INDEX[shot["team"]].append(shot)


def get_meta():
    player_lookup = {}
    team_lookup = {}

    for shot in SHOTS:
        player_lookup[shot["player"]] = {
            "name": shot["player"],
            "id": shot["playerId"],
        }
        team_lookup[shot["team"]] = {
            "name": shot["team"],
            "id": shot["teamId"],
        }

    return {
        "players": sorted(player_lookup.values(), key=lambda item: item["name"]),
        "teams": sorted(team_lookup),
        "teamDetails": sorted(team_lookup.values(), key=lambda item: item["name"]),
        "seasons": SEASONS,
        "zones": ZONE_ORDER,
        "dataSource": {
            "name": "NBA.com regular-season shot locations",
            "repository": "DomSamangy/NBA_Shots_04_25",
            "seasons": SEASONS,
        },
    }


def filter_shots(player=None, team=None, season=None):
    if player and player != "All":
        filtered = PLAYER_INDEX.get(player, [])
    elif team and team != "All":
        filtered = TEAM_INDEX.get(team, [])
    else:
        filtered = SHOTS

    if season and season != "All":
        filtered = [shot for shot in filtered if shot["season"] == season]
    return filtered


def summarize(shots):
    zone_totals = defaultdict(lambda: {"attempts": 0, "made": 0, "points": 0})

    for shot in shots:
        zone_name = shot["zone"]
        if zone_name not in ZONE_ORDER:
            continue

        zone = zone_totals[zone_name]
        zone["attempts"] += 1
        zone["made"] += 1 if shot["made"] else 0
        zone["points"] += shot["points"] if shot["made"] else 0

    zone_summary = []
    for zone_name in ZONE_ORDER:
        item = zone_totals[zone_name]
        attempts = item["attempts"]
        made = item["made"]
        points = item["points"]
        expected = ZONE_EXPECTED_POINTS[zone_name]
        zone_summary.append(
            {
                "zone": zone_name,
                "attempts": attempts,
                "made": made,
                "fgPct": round(made / attempts, 3) if attempts else 0,
                "pointsPerShot": round(points / attempts, 3) if attempts else 0,
                "expectedPoints": expected,
            }
        )

    total_attempts = len(shots)
    made_shots = sum(1 for shot in shots if shot["made"])
    total_points = sum(shot["points"] for shot in shots if shot["made"])
    return {
        "totalAttempts": total_attempts,
        "fgPct": round(made_shots / total_attempts, 3) if total_attempts else 0,
        "pointsPerShot": round(total_points / total_attempts, 3)
        if total_attempts
        else 0,
        "zoneSummary": zone_summary,
    }


def payload_for(filters):
    shots = filter_shots(
        player=filters.get("player"),
        team=filters.get("team"),
        season=filters.get("season"),
    )
    return {"shots": shots, "summary": summarize(shots)}
