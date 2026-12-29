import json
import math
from pathlib import Path

DATA_PATH = Path(__file__).resolve().parent.parent / "src" / "data" / "roadData.json"

LEAKAGE_COLS = {
    "number_of_casualties",
    "did_police_officer_attend_scene_of_accident",
    "enhanced_severity_collision",
    "collision_injury_based",
    "collision_adjusted_severity_serious",
    "collision_adjusted_severity_slight",
    "special_conditions_at_site",
}


def load_data() -> dict:
    return json.loads(DATA_PATH.read_text(encoding="utf-8"))


def predict_prob(data: dict, inputs: dict[str, str]) -> float:
    z = data["model"]["intercept"]
    weights = data["model"]["weights"]
    for feat, val in inputs.items():
        z += weights.get(f"{feat}={val}", 0.0)
    return 1.0 / (1.0 + math.exp(-z))


def test_summary_counts():
    data = load_data()
    s = data["summary"]
    assert s["totalCollisions"] == 100927
    assert s["trainRows"] + s["testRows"] == s["totalCollisions"]
    assert s["fatalCount"] + s["seriousCount"] + s["slightCount"] == s["totalCollisions"]
    assert 0.24 < s["baseSevereRate"] < 0.26


def test_no_leakage_or_proxy_in_model_weights():
    data = load_data()
    for key in data["model"]["weights"]:
        feat = key.split("=", 1)[0]
        assert feat not in LEAKAGE_COLS, f"Leakage/proxy feature leaked into weights: {feat}"


def test_high_risk_scores_above_low_risk():
    data = load_data()
    low = predict_prob(
        data,
        {
            "speed_limit": "20",
            "urban_or_rural_area": "1",
            "road_type": "1",
            "light_conditions": "1",
            "weather_conditions": "1",
            "road_surface_conditions": "1",
            "junction_detail": "1",
            "first_road_class": "6",
            "day_group": "weekday",
            "hour_band": "10_15",
        },
    )
    high = predict_prob(
        data,
        {
            "speed_limit": "60",
            "urban_or_rural_area": "2",
            "road_type": "6",
            "light_conditions": "6",
            "weather_conditions": "2",
            "road_surface_conditions": "2",
            "junction_detail": "0",
            "first_road_class": "3",
            "day_group": "weekend",
            "hour_band": "00_03",
        },
    )
    assert 0.0 < low < 1.0
    assert 0.0 < high < 1.0
    assert high > low


def test_geodata_and_heatmap_populated():
    data = load_data()
    assert len(data["hotspots"]) >= 100
    assert len(data["corridors"]) >= 15
    assert len(data["heatmap"]) == 168
    for c in data["corridors"]:
        assert 49.0 <= c["lat"] <= 61.0
        assert -9.0 <= c["lon"] <= 2.5
        assert c["road"] != "Unclassified"
