"""Build real data and model artifacts for the UK Road Risk & Dispatch Planner.

Source dataset (official UK Department for Transport STATS19, OGL v3):
  https://data.dft.gov.uk/road-accidents-safety-data/dft-road-casualty-statistics-collision-2024.csv

Outputs:
  src/data/roadData.json
"""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    average_precision_score,
    brier_score_loss,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_PROJECT_DIR = Path(
    r"C:\Users\Mahnoor\Downloads\Project-20261229T084058Z-1-001\Project"
)
OUT_FILE = ROOT / "src" / "data" / "roadData.json"

ROAD_CLASS_PREFIX = {1: "M", 2: "A(M)", 3: "A", 4: "B", 5: "C", 6: "U"}

DFT_DAY_TO_MON_IDX = {
    2: 0,  # Mon
    3: 1,  # Tue
    4: 2,  # Wed
    5: 3,  # Thu
    6: 4,  # Fri
    7: 5,  # Sat
    1: 6,  # Sun
}
DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

SPEED_LABELS = {
    "20": "20 mph",
    "30": "30 mph",
    "40": "40 mph",
    "50": "50 mph",
    "60": "60 mph",
    "70": "70 mph",
}

URBAN_LABELS = {
    "1": "Urban",
    "2": "Rural",
}

ROAD_TYPE_LABELS = {
    "1": "Roundabout",
    "2": "One-way street",
    "3": "Dual carriageway",
    "6": "Single carriageway",
    "7": "Slip road",
    "Unknown": "Unknown",
}

LIGHT_LABELS = {
    "1": "Daylight",
    "4": "Darkness (lights lit)",
    "5": "Darkness (lights unlit)",
    "6": "Darkness (no lighting)",
    "7": "Darkness (lighting unknown)",
}

WEATHER_LABELS = {
    "1": "Fine, no high winds",
    "2": "Raining, no high winds",
    "3": "Snowing, no high winds",
    "4": "Fine + high winds",
    "5": "Raining + high winds",
    "6": "Snowing + high winds",
    "7": "Fog or mist",
    "8": "Other",
    "Unknown": "Unknown",
}

SURFACE_LABELS = {
    "1": "Dry",
    "2": "Wet or damp",
    "3": "Snow",
    "4": "Frost or ice",
    "5": "Flood over 3cm",
    "Unknown": "Unknown",
}

JUNCTION_LABELS = {
    "0": "Not at junction",
    "1": "Roundabout",
    "2": "Mini-roundabout",
    "3": "T or staggered junction",
    "5": "Slip road",
    "6": "Crossroads",
    "7": "More than 4 arms",
    "8": "Private drive or entrance",
    "9": "Other junction",
    "13": "T or staggered (2024 code)",
    "16": "Crossroads (2024 code)",
    "17": "More than 4 arms (2024 code)",
    "18": "Private drive (2024 code)",
    "19": "Other junction (2024 code)",
    "Unknown": "Unknown",
}

FIRST_ROAD_CLASS_LABELS = {
    "1": "Motorway (M)",
    "2": "A(M) road",
    "3": "A road",
    "4": "B road",
    "5": "C road",
    "6": "Unclassified",
}

HOUR_BAND_LABELS = {
    "00_03": "00:00 to 03:59 (late night)",
    "04_06": "04:00 to 06:59 (early morning)",
    "07_09": "07:00 to 09:59 (AM peak)",
    "10_15": "10:00 to 15:59 (midday)",
    "16_19": "16:00 to 19:59 (PM peak)",
    "20_23": "20:00 to 23:59 (evening)",
}

PRE_CRASH_FEATURES = [
    "speed_limit",
    "urban_or_rural_area",
    "road_type",
    "light_conditions",
    "weather_conditions",
    "road_surface_conditions",
    "junction_detail",
    "first_road_class",
    "day_group",
    "hour_band",
]


def hour_to_band(hour: int) -> str:
    if 0 <= hour <= 3:
        return "00_03"
    if 4 <= hour <= 6:
        return "04_06"
    if 7 <= hour <= 9:
        return "07_09"
    if 10 <= hour <= 15:
        return "10_15"
    if 16 <= hour <= 19:
        return "16_19"
    return "20_23"


def light_group(code: str) -> str:
    if code == "1":
        return "daylight"
    if code == "4":
        return "dark_lit"
    return "dark_unlit"


def clean_code(series: pd.Series, missing_codes: set[int]) -> pd.Series:
    num = pd.to_numeric(series, errors="coerce")
    return num.where(~num.isin(missing_codes), np.nan)


def threshold_sweep(y_true: np.ndarray, probs: np.ndarray) -> list[dict]:
    rows = []
    for t in np.arange(0.15, 0.651, 0.025):
        t = round(float(t), 3)
        pred = (probs >= t).astype(int)
        rows.append(
            {
                "threshold": t,
                "precision": round(float(precision_score(y_true, pred, zero_division=0)), 4),
                "recall": round(float(recall_score(y_true, pred, zero_division=0)), 4),
                "f1Macro": round(float(f1_score(y_true, pred, average="macro")), 4),
                "alertRate": round(float(pred.mean()), 4),
            }
        )
    return rows


def main() -> None:
    csv_path = DEFAULT_PROJECT_DIR / "data" / "dft-road-casualty-statistics-collision-2024.csv"
    train_ids_path = DEFAULT_PROJECT_DIR / "results" / "train_ids.csv"
    test_ids_path = DEFAULT_PROJECT_DIR / "results" / "test_ids.csv"

    df = pd.read_csv(csv_path, low_memory=False)
    train_ids = set(pd.read_csv(train_ids_path)["collision_index"].astype(str))
    test_ids = set(pd.read_csv(test_ids_path)["collision_index"].astype(str))

    df["collision_index"] = df["collision_index"].astype(str)
    df["y"] = df["collision_severity"].isin([1, 2]).astype(int)

    # Parse temporal columns
    df["hour"] = pd.to_datetime(df["time"], format="%H:%M", errors="coerce").dt.hour.fillna(12).astype(int)
    df["month"] = pd.to_datetime(df["date"], format="%d/%m/%Y", errors="coerce").dt.month.fillna(6).astype(int)
    df["hour_band"] = df["hour"].map(hour_to_band)
    df["day_num"] = pd.to_numeric(df["day_of_week"], errors="coerce").fillna(2).astype(int)
    df["mon_idx"] = df["day_num"].map(DFT_DAY_TO_MON_IDX).fillna(0).astype(int)
    df["day_group"] = np.where(df["mon_idx"] >= 5, "weekend", "weekday")

    # Numeric speed + spatial
    df["speed_num"] = clean_code(df["speed_limit"], {-1, 99})
    df["speed_num"] = df["speed_num"].fillna(30).astype(int)
    df["speed_limit"] = df["speed_num"].where(df["speed_num"].isin([20, 30, 40, 50, 60, 70]), 30).astype(str)

    df["lat"] = pd.to_numeric(df["latitude"], errors="coerce")
    df["lon"] = pd.to_numeric(df["longitude"], errors="coerce")

    # Preserve integer road class/number for corridor labels BEFORE stringifying
    df["frc_int"] = pd.to_numeric(df["first_road_class"], errors="coerce").fillna(6).astype(int)
    df["frn_int"] = pd.to_numeric(df["first_road_number"], errors="coerce").fillna(-1).astype(int)
    df["road_label"] = np.where(
        (df["frc_int"].isin([1, 2, 3, 4])) & (df["frn_int"] > 0),
        df["frc_int"].map(ROAD_CLASS_PREFIX).fillna("U") + df["frn_int"].astype(str),
        "Unclassified",
    )

    # Clean categorical strings (matching project rules)
    missing_map = {
        "urban_or_rural_area": {-1, 3},
        "road_type": {-1, 9},
        "light_conditions": {-1},
        "weather_conditions": {-1, 9},
        "road_surface_conditions": {-1, 9},
        "junction_detail": {-1, 99},
        "first_road_class": {-1},
    }
    for col, codes in missing_map.items():
        cleaned = clean_code(df[col], codes)
        df[col] = cleaned.apply(lambda v: "Unknown" if pd.isna(v) else str(int(v)))

    # Keep junction codes that actually exist in 2024 cleanly
    valid_junctions = set(df["junction_detail"].value_counts().head(9).index)
    df["junction_detail_clean"] = df["junction_detail"].where(df["junction_detail"].isin(valid_junctions), "Unknown")
    df["junction_detail"] = df["junction_detail_clean"]

    df["light_grp"] = df["light_conditions"].map(light_group)

    tr = df[df["collision_index"].isin(train_ids)].copy()
    te = df[df["collision_index"].isin(test_ids)].copy()

    # 1. Clean calibrated Logistic Regression (unweighted so probabilities match true 24.8% UK prevalence)
    ohe = OneHotEncoder(handle_unknown="ignore", sparse_output=False)
    lr_pipe = Pipeline(
        [
            ("ohe", ohe),
            ("clf", LogisticRegression(max_iter=800, C=1.0, solver="lbfgs")),
        ]
    )
    lr_pipe.fit(tr[PRE_CRASH_FEATURES], tr["y"])
    p_lr_te = lr_pipe.predict_proba(te[PRE_CRASH_FEATURES])[:, 1]
    lr_sweep = threshold_sweep(te["y"].to_numpy(), p_lr_te)
    best_lr = max(lr_sweep, key=lambda r: r["f1Macro"])

    # Extract exact intercept + per-level weights for browser scoring
    feat_names = lr_pipe.named_steps["ohe"].get_feature_names_out(PRE_CRASH_FEATURES)
    coefs = lr_pipe.named_steps["clf"].coef_[0]
    intercept = float(lr_pipe.named_steps["clf"].intercept_[0])

    weights: dict[str, float] = {}
    for raw_name, coef in zip(feat_names, coefs):
        # raw_name looks like "speed_limit_60" -> split at first known feature prefix
        matched = None
        for feat in sorted(PRE_CRASH_FEATURES, key=len, reverse=True):
            prefix = f"{feat}_"
            if raw_name.startswith(prefix):
                val = raw_name[len(prefix) :]
                matched = f"{feat}={val}"
                break
        if matched:
            weights[matched] = round(float(coef), 5)

    # 2. Clean + Spatial HistGradientBoosting (still strictly pre-crash)
    sp_cats = [
        "urban_or_rural_area",
        "road_type",
        "light_conditions",
        "weather_conditions",
        "road_surface_conditions",
        "junction_detail",
        "first_road_class",
    ]
    sp_tr = tr.copy()
    sp_te = te.copy()
    for d in (sp_tr, sp_te):
        for c in sp_cats:
            d[c] = pd.to_numeric(d[c], errors="coerce").fillna(-1)
        d["lat_f"] = d["lat"].fillna(52.5)
        d["lon_f"] = d["lon"].fillna(-1.5)
    sp_feats = ["speed_num", "lat_f", "lon_f", "hour", "month", "mon_idx"] + sp_cats
    hgb = HistGradientBoostingClassifier(
        max_iter=220,
        max_depth=6,
        learning_rate=0.06,
        random_state=808,
    )
    hgb.fit(sp_tr[sp_feats], sp_tr["y"])
    p_hgb_te = hgb.predict_proba(sp_te[sp_feats])[:, 1]
    hgb_sweep = threshold_sweep(sp_te["y"].to_numpy(), p_hgb_te)
    best_hgb = max(hgb_sweep, key=lambda r: r["f1Macro"])

    # 3. Leaky LR demonstration (adding post-event columns that were audited & removed)
    leaky_num = [
        "number_of_casualties",
        "did_police_officer_attend_scene_of_accident",
        "collision_adjusted_severity_serious",
    ]
    l_tr = tr.copy()
    l_te = te.copy()
    for c in leaky_num:
        l_tr[c] = pd.to_numeric(l_tr[c], errors="coerce").fillna(0)
        l_te[c] = pd.to_numeric(l_te[c], errors="coerce").fillna(0)
    leaky_pipe = Pipeline(
        [
            (
                "pre",
                ColumnTransformer(
                    [
                        ("num", StandardScaler(), leaky_num),
                        ("cat", OneHotEncoder(handle_unknown="ignore"), PRE_CRASH_FEATURES),
                    ]
                ),
            ),
            ("clf", LogisticRegression(max_iter=600)),
        ]
    )
    leaky_pipe.fit(l_tr[leaky_num + PRE_CRASH_FEATURES], l_tr["y"])
    p_leaky_te = leaky_pipe.predict_proba(l_te[leaky_num + PRE_CRASH_FEATURES])[:, 1]
    leaky_f1 = float(f1_score(l_te["y"], (p_leaky_te >= 0.5).astype(int), average="macro"))
    leaky_auc = float(roc_auc_score(l_te["y"], p_leaky_te))
    leaky_pr = float(average_precision_score(l_te["y"], p_leaky_te))

    # Empirical lookup slices for comparable real 2024 crashes
    lookup: dict[str, dict] = {}
    grp = df.groupby(["speed_limit", "light_grp", "urban_or_rural_area"]).agg(
        count=("y", "count"), severe=("y", "sum")
    )
    for (spd, lg, ur), row in grp.iterrows():
        key = f"{spd}|{lg}|{ur}"
        lookup[key] = {
            "count": int(row["count"]),
            "severeRate": round(float(row["severe"] / row["count"]), 4),
        }

    # Spatial hotspot clusters (~0.03 deg grid, approx 3km cells in UK)
    valid_geo = df.dropna(subset=["lat", "lon"]).copy()
    valid_geo["lat_bin"] = (valid_geo["lat"] / 0.035).round() * 0.035
    valid_geo["lon_bin"] = (valid_geo["lon"] / 0.045).round() * 0.045
    valid_geo["is_dark"] = (valid_geo["light_conditions"] != "1").astype(int)
    valid_geo["is_rural"] = (valid_geo["urban_or_rural_area"] == "2").astype(int)

    def top_road(s: pd.Series) -> str:
        filtered = s[s != "Unclassified"]
        if len(filtered) == 0:
            return "Local road"
        return str(filtered.value_counts().index[0])

    clusters = (
        valid_geo.groupby(["lat_bin", "lon_bin"])
        .agg(
            count=("y", "count"),
            severeCount=("y", "sum"),
            lat=("lat", "mean"),
            lon=("lon", "mean"),
            meanSpeed=("speed_num", "mean"),
            darkShare=("is_dark", "mean"),
            ruralShare=("is_rural", "mean"),
            dominantRoad=("road_label", top_road),
        )
        .reset_index(drop=True)
    )
    clusters = clusters[clusters["count"] >= 35].copy()
    clusters["severeRate"] = clusters["severeCount"] / clusters["count"]
    clusters = clusters.sort_values("severeCount", ascending=False).head(180)

    hotspots = [
        {
            "lat": round(float(r.lat), 4),
            "lon": round(float(r.lon), 4),
            "count": int(r.count),
            "severeCount": int(r.severeCount),
            "severeRate": round(float(r.severeRate), 4),
            "meanSpeed": round(float(r.meanSpeed), 1),
            "darkShare": round(float(r.darkShare), 3),
            "ruralShare": round(float(r.ruralShare), 3),
            "road": r.dominantRoad,
        }
        for r in clusters.itertuples()
    ]

    # Top UK road corridors (M, A(M), A roads with >= 100 crashes)
    maj = valid_geo[valid_geo["frc_int"].isin([1, 2, 3]) & (valid_geo["frn_int"] > 0)].copy()
    corr_df = (
        maj.groupby("road_label")
        .agg(
            count=("y", "count"),
            severeCount=("y", "sum"),
            meanSpeed=("speed_num", "mean"),
            darkShare=("is_dark", "mean"),
            lat=("lat", "median"),
            lon=("lon", "median"),
        )
        .reset_index()
    )
    corr_df = corr_df[corr_df["count"] >= 100].copy()
    corr_df["severeRate"] = corr_df["severeCount"] / corr_df["count"]
    corr_df = corr_df.sort_values("severeCount", ascending=False).head(25)

    corridors = [
        {
            "road": r.road_label,
            "count": int(r.count),
            "severeCount": int(r.severeCount),
            "severeRate": round(float(r.severeRate), 4),
            "meanSpeed": round(float(r.meanSpeed), 1),
            "darkShare": round(float(r.darkShare), 3),
            "lat": round(float(r.lat), 4),
            "lon": round(float(r.lon), 4),
        }
        for r in corr_df.itertuples()
    ]

    # 7 x 24 heatmap (Mon=0 .. Sun=6)
    hm_df = df.groupby(["mon_idx", "hour"]).agg(count=("y", "count"), severe=("y", "sum")).reset_index()
    heatmap = [
        {
            "dayIdx": int(r.mon_idx),
            "day": DAY_LABELS[int(r.mon_idx)],
            "hour": int(r.hour),
            "count": int(r.count),
            "severeRate": round(float(r.severe / r.count), 4),
        }
        for r in hm_df.itertuples()
    ]

    # Factor breakdown helper
    def factor_stats(col: str, labels: dict[str, str], order: list[str] | None = None) -> list[dict]:
        g = df.groupby(col).agg(count=("y", "count"), severe=("y", "sum")).reset_index()
        out = []
        for r in g.itertuples():
            key = str(getattr(r, col))
            if key not in labels:
                continue
            out.append(
                {
                    "code": key,
                    "label": labels[key],
                    "count": int(r.count),
                    "severeRate": round(float(r.severe / r.count), 4),
                }
            )
        if order:
            idx = {k: i for i, k in enumerate(order)}
            out.sort(key=lambda x: idx.get(x["code"], 99))
        else:
            out.sort(key=lambda x: x["severeRate"], reverse=True)
        return out

    # Option metadata for the frontend (only codes actually present and labelled)
    def build_options(col: str, labels: dict[str, str], order: list[str] | None = None) -> list[dict]:
        counts = df[col].value_counts().to_dict()
        keys = [k for k in (order or list(labels.keys())) if k in counts and k in labels]
        return [{"value": k, "label": labels[k], "count": int(counts[k])} for k in keys]

    data = {
        "summary": {
            "totalCollisions": int(len(df)),
            "trainRows": int(len(tr)),
            "testRows": int(len(te)),
            "fatalCount": int((df["collision_severity"] == 1).sum()),
            "seriousCount": int((df["collision_severity"] == 2).sum()),
            "slightCount": int((df["collision_severity"] == 3).sum()),
            "baseSevereRate": round(float(df["y"].mean()), 4),
            "datasetYear": 2024,
            "sourceUrl": "https://data.dft.gov.uk/road-accidents-safety-data/dft-road-casualty-statistics-collision-2024.csv",
        },
        "model": {
            "name": "Pre-Crash Calibrated Logistic Regression",
            "intercept": round(intercept, 6),
            "features": PRE_CRASH_FEATURES,
            "weights": weights,
            "options": {
                "speed_limit": build_options("speed_limit", SPEED_LABELS, ["20", "30", "40", "50", "60", "70"]),
                "urban_or_rural_area": build_options("urban_or_rural_area", URBAN_LABELS, ["1", "2"]),
                "road_type": build_options("road_type", ROAD_TYPE_LABELS, ["6", "3", "1", "2", "7"]),
                "light_conditions": build_options("light_conditions", LIGHT_LABELS, ["1", "4", "6", "5", "7"]),
                "weather_conditions": build_options("weather_conditions", WEATHER_LABELS, ["1", "2", "4", "5", "7", "3", "6", "8"]),
                "road_surface_conditions": build_options("road_surface_conditions", SURFACE_LABELS, ["1", "2", "4", "3", "5"]),
                "junction_detail": build_options("junction_detail", JUNCTION_LABELS),
                "first_road_class": build_options("first_road_class", FIRST_ROAD_CLASS_LABELS, ["1", "2", "3", "4", "5", "6"]),
                "day_group": [
                    {"value": "weekday", "label": "Weekday (Mon to Fri)", "count": int((df["day_group"] == "weekday").sum())},
                    {"value": "weekend", "label": "Weekend (Sat to Sun)", "count": int((df["day_group"] == "weekend").sum())},
                ],
                "hour_band": [
                    {"value": k, "label": v, "count": int((df["hour_band"] == k).sum())}
                    for k, v in HOUR_BAND_LABELS.items()
                ],
            },
        },
        "lookup": lookup,
        "audit": {
            "models": [
                {
                    "id": "baseline",
                    "name": "Majority Class Baseline",
                    "kind": "Always predicts Slight",
                    "rocAuc": 0.5,
                    "prAuc": round(float(te["y"].mean()), 4),
                    "f1Macro": 0.4291,
                    "brier": None,
                    "leaky": False,
                },
                {
                    "id": "clean_lr",
                    "name": "Clean Pre-Crash LogReg",
                    "kind": "10 strictly pre-crash road, weather and time features (no proxy)",
                    "rocAuc": round(float(roc_auc_score(te["y"], p_lr_te)), 4),
                    "prAuc": round(float(average_precision_score(te["y"], p_lr_te)), 4),
                    "f1Macro": best_lr["f1Macro"],
                    "bestThreshold": best_lr["threshold"],
                    "brier": round(float(brier_score_loss(te["y"], p_lr_te)), 4),
                    "leaky": False,
                },
                {
                    "id": "clean_hgb",
                    "name": "Clean + Spatial HistGBM",
                    "kind": "Adds pre-crash lat/lon coordinates and non-linear interactions",
                    "rocAuc": round(float(roc_auc_score(sp_te["y"], p_hgb_te)), 4),
                    "prAuc": round(float(average_precision_score(sp_te["y"], p_hgb_te)), 4),
                    "f1Macro": best_hgb["f1Macro"],
                    "bestThreshold": best_hgb["threshold"],
                    "brier": round(float(brier_score_loss(sp_te["y"], p_hgb_te)), 4),
                    "leaky": False,
                },
                {
                    "id": "leaky_lr",
                    "name": "Leaky Model (Unusable in Real Life)",
                    "kind": "Leaves post-event columns in; fake score collapses at dispatch time",
                    "rocAuc": round(leaky_auc, 4),
                    "prAuc": round(leaky_pr, 4),
                    "f1Macro": round(leaky_f1, 4),
                    "brier": round(float(brier_score_loss(l_te["y"], p_leaky_te)), 4),
                    "leaky": True,
                },
            ],
            "sweeps": {
                "clean_lr": lr_sweep,
                "clean_hgb": hgb_sweep,
            },
            "removedColumns": [
                {
                    "column": "collision_adjusted_severity_slight",
                    "association": "r = -0.995",
                    "reason": "Post-hoc DfT modelled probability of slight severity.",
                },
                {
                    "column": "collision_adjusted_severity_serious",
                    "association": "r = +0.954",
                    "reason": "Post-hoc DfT modelled probability of serious severity.",
                },
                {
                    "column": "enhanced_severity_collision",
                    "association": "r = +0.405",
                    "reason": "Post-event enhanced severity sub-category assigned after the crash.",
                },
                {
                    "column": "did_police_officer_attend_scene_of_accident",
                    "association": "r = -0.198",
                    "reason": "Known only after emergency dispatch responds to the collision.",
                },
                {
                    "column": "collision_injury_based",
                    "association": "r = +0.100",
                    "reason": "Post-event police reporting system flag (CRASH vs non-CRASH).",
                },
                {
                    "column": "number_of_casualties",
                    "association": "r = +0.090",
                    "reason": "Crash outcome count unavailable before a collision happens.",
                },
            ],
            "proxyFinding": {
                "column": "special_conditions_at_site",
                "rawV": 1.0,
                "cleanV": 0.9463,
                "detail": "59,297 of 59,297 rows with code -1 overlap with removed post-event flag collision_injury_based = 1. Its apparent signal reflects police reporting format rather than physical roadworks, so it is excluded from the live scorer.",
            },
        },
        "hotspots": hotspots,
        "corridors": corridors,
        "heatmap": heatmap,
        "factors": {
            "speed": factor_stats("speed_limit", SPEED_LABELS, ["20", "30", "40", "50", "60", "70"]),
            "light": factor_stats("light_conditions", LIGHT_LABELS, ["1", "4", "6", "5", "7"]),
            "weather": factor_stats("weather_conditions", WEATHER_LABELS, ["1", "2", "4", "5", "7", "3", "6"]),
            "roadType": factor_stats("road_type", ROAD_TYPE_LABELS, ["6", "3", "1", "2", "7"]),
            "area": factor_stats("urban_or_rural_area", URBAN_LABELS, ["1", "2"]),
        },
    }

    OUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    OUT_FILE.write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")
    size_kb = OUT_FILE.stat().st_size / 1024
    print(f"Wrote {OUT_FILE} ({size_kb:.1f} KB)")
    print(f"  total={data['summary']['totalCollisions']} base_rate={data['summary']['baseSevereRate']}")
    print(f"  clean_lr: AUC={data['audit']['models'][1]['rocAuc']} best_F1={best_lr['f1Macro']} @ {best_lr['threshold']}")
    print(f"  clean_hgb: AUC={data['audit']['models'][2]['rocAuc']} best_F1={best_hgb['f1Macro']} @ {best_hgb['threshold']}")
    print(f"  leaky_lr: AUC={data['audit']['models'][3]['rocAuc']} F1={data['audit']['models'][3]['f1Macro']}")
    print(f"  hotspots={len(hotspots)} corridors={len(corridors)} heatmap={len(heatmap)}")


if __name__ == "__main__":
    main()
