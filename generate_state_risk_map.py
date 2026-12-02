"""
Isolated preprocessing script for the Historical LendingClub US State Risk Map.

Reads the original accepted-loan CSV (`../ps.csv`) directly and outputs a
lightweight static JSON (`frontend/assets/us_state_risk_map.json`) with:
- State-wise historical repayment aggregates across all 50 US states
- Pre-projected AlbersUSA SVG paths (from us-atlas states-albers-10m.json)
- Documented formula, status groupings, thresholds, and limitations

Completely separate from preprocessing.py, ML models, and MySQL.
"""

import json
import os
import urllib.request
import pandas as pd

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DEFAULT_CSV_PATH = os.path.abspath(os.path.join(BASE_DIR, "..", "ps.csv"))
OUTPUT_JSON_PATH = os.path.join(BASE_DIR, "frontend", "assets", "us_state_risk_map.json")
TOPO_URL = "https://cdn.jsdelivr.net/npm/us-atlas@3/states-albers-10m.json"

MIN_RESOLVED_SAMPLE = 100

US_50_STATES = {
    "AL": "Alabama", "AK": "Alaska", "AZ": "Arizona", "AR": "Arkansas", "CA": "California",
    "CO": "Colorado", "CT": "Connecticut", "DE": "Delaware", "FL": "Florida", "GA": "Georgia",
    "HI": "Hawaii", "ID": "Idaho", "IL": "Illinois", "IN": "Indiana", "IA": "Iowa",
    "KS": "Kansas", "KY": "Kentucky", "LA": "Louisiana", "ME": "Maine", "MD": "Maryland",
    "MA": "Massachusetts", "MI": "Michigan", "MN": "Minnesota", "MS": "Mississippi", "MO": "Missouri",
    "MT": "Montana", "NE": "Nebraska", "NV": "Nevada", "NH": "New Hampshire", "NJ": "New Jersey",
    "NM": "New Mexico", "NY": "New York", "NC": "North Carolina", "ND": "North Dakota", "OH": "Ohio",
    "OK": "Oklahoma", "OR": "Oregon", "PA": "Pennsylvania", "RI": "Rhode Island", "SC": "South Carolina",
    "SD": "South Dakota", "TN": "Tennessee", "TX": "Texas", "UT": "Utah", "VT": "Vermont",
    "VA": "Virginia", "WA": "Washington", "WV": "West Virginia", "WI": "Wisconsin", "WY": "Wyoming",
}
NAME_TO_CODE = {name: code for code, name in US_50_STATES.items()}


def _decode_topo_arcs(topo: dict) -> list:
    """Decode quantized TopoJSON delta-encoded arcs into [x, y] coordinate lists."""
    transform = topo.get("transform") or {}
    scale = transform.get("scale", [1.0, 1.0])
    translate = transform.get("translate", [0.0, 0.0])
    decoded = []
    for arc in topo["arcs"]:
        pts = []
        x, y = 0, 0
        for dx, dy in arc:
            x += dx
            y += dy
            pts.append([round(x * scale[0] + translate[0], 1), round(y * scale[1] + translate[1], 1)])
        decoded.append(pts)
    return decoded


def _ring_to_points(arc_indices: list, decoded_arcs: list) -> list:
    pts = []
    for idx in arc_indices:
        if idx >= 0:
            seg = decoded_arcs[idx]
        else:
            seg = list(reversed(decoded_arcs[~idx]))
        if pts and seg and pts[-1] == seg[0]:
            pts.extend(seg[1:])
        else:
            pts.extend(seg)
    return pts


def _geom_to_svg_path(geom: dict, decoded_arcs: list) -> str:
    """Convert TopoJSON Polygon / MultiPolygon geometry to an SVG path `d` string."""
    polygons = geom["arcs"] if geom["type"] == "MultiPolygon" else [geom["arcs"]]
    parts = []
    for poly in polygons:
        for ring in poly:
            pts = _ring_to_points(ring, decoded_arcs)
            if len(pts) < 3:
                continue
            # Light decimation on ultra-dense coastline points while keeping crisp borders
            if len(pts) > 60:
                step = max(1, len(pts) // 55)
                pts = pts[::step] + ([pts[-1]] if pts[-1] != pts[::step][-1] else [])
            cmd = f"M{pts[0][0]},{pts[0][1]}" + "".join(f"L{p[0]},{p[1]}" for p in pts[1:]) + "Z"
            parts.append(cmd)
    return "".join(parts)


def _classify_band(resolved_count: int, default_rate_pct):
    if resolved_count < MIN_RESOLVED_SAMPLE or default_rate_pct is None:
        return "insufficient", "Insufficient Data"
    if default_rate_pct < 18.0:
        return "low", "Lower Historical Risk (< 18.0%)"
    if default_rate_pct < 21.0:
        return "moderate", "Moderate Historical Risk (18.0% - 20.99%)"
    if default_rate_pct < 24.0:
        return "elevated", "Elevated Historical Risk (21.0% - 23.99%)"
    return "high", "Higher Historical Risk (>= 24.0%)"


def build_state_risk_json(csv_path: str = DEFAULT_CSV_PATH, output_path: str = OUTPUT_JSON_PATH):
    print(f"Reading historical LendingClub CSV: {csv_path}")
    df = pd.read_csv(csv_path, usecols=["addr_state", "loan_status", "loan_amnt"], low_memory=False)
    total_csv_rows = int(len(df))
    df_valid = df.dropna(subset=["addr_state", "loan_status"]).copy()

    # Load AlbersUSA state geometry
    with urllib.request.urlopen(TOPO_URL, timeout=20) as resp:
        topo = json.loads(resp.read())
    decoded_arcs = _decode_topo_arcs(topo)

    svg_paths = {}
    for geom in topo["objects"]["states"]["geometries"]:
        st_name = geom["properties"]["name"]
        if st_name in NAME_TO_CODE:
            svg_paths[NAME_TO_CODE[st_name]] = _geom_to_svg_path(geom, decoded_arcs)

    grouped = {}
    for st_code, grp in df_valid.groupby("addr_state"):
        vc = grp["loan_status"].value_counts()
        fully_paid = int(vc.get("Fully Paid", 0))
        charged_off = int(vc.get("Charged Off", 0))
        default_cnt = int(vc.get("Default", 0))
        charged_off_or_default = charged_off + default_cnt

        late_31_120 = int(vc.get("Late (31-120 days)", 0))
        late_16_30 = int(vc.get("Late (16-30 days)", 0))
        late_total = late_31_120 + late_16_30

        current_cnt = int(vc.get("Current", 0))
        grace_cnt = int(vc.get("In Grace Period", 0))
        ongoing_unresolved = current_cnt + grace_cnt

        total_loans = int(len(grp))
        resolved_outcomes = fully_paid + charged_off_or_default
        avg_loan_amnt = round(float(grp["loan_amnt"].mean()), 2) if total_loans > 0 else None

        grouped[st_code] = {
            "total_loans": total_loans,
            "resolved_outcomes": resolved_outcomes,
            "fully_paid_count": fully_paid,
            "charged_off_default_count": charged_off_or_default,
            "late_count": late_total,
            "current_grace_count": ongoing_unresolved,
            "avg_loan_amnt": avg_loan_amnt,
        }

    states_out = []
    for code, name in sorted(US_50_STATES.items()):
        s = grouped.get(
            code,
            {
                "total_loans": 0,
                "resolved_outcomes": 0,
                "fully_paid_count": 0,
                "charged_off_default_count": 0,
                "late_count": 0,
                "current_grace_count": 0,
                "avg_loan_amnt": None,
            },
        )
        res_cnt = s["resolved_outcomes"]
        tot_cnt = s["total_loans"]
        if res_cnt > 0:
            default_rate = round((s["charged_off_default_count"] / res_cnt) * 100.0, 2)
            fully_paid_pct = round((s["fully_paid_count"] / res_cnt) * 100.0, 2)
        else:
            default_rate = None
            fully_paid_pct = None

        late_pct_total = round((s["late_count"] / tot_cnt) * 100.0, 2) if tot_cnt > 0 else None
        band_key, band_label = _classify_band(res_cnt, default_rate)

        states_out.append({
            "code": code,
            "name": name,
            "svg_path": svg_paths.get(code, ""),
            "total_loans": tot_cnt,
            "resolved_outcomes": res_cnt,
            "fully_paid_count": s["fully_paid_count"],
            "fully_paid_pct": fully_paid_pct,
            "charged_off_default_count": s["charged_off_default_count"],
            "historical_default_rate_pct": default_rate,
            "late_count": s["late_count"],
            "late_pct_of_total": late_pct_total,
            "current_grace_count": s["current_grace_count"],
            "avg_loan_amnt": s["avg_loan_amnt"],
            "risk_band": band_key,
            "risk_band_label": band_label,
            "insufficient_data": res_cnt < MIN_RESOLVED_SAMPLE,
        })

    # Overall 50-state resolved baseline
    fp_all = sum(x["fully_paid_count"] for x in states_out)
    co_all = sum(x["charged_off_default_count"] for x in states_out)
    res_all = fp_all + co_all
    overall_rate = round((co_all / res_all) * 100.0, 2) if res_all > 0 else 0.0

    payload = {
        "title": "Historical LendingClub Portfolio Risk Analysis",
        "disclaimer": (
            "These figures represent the historical LendingClub personal/consumer dataset used in the project "
            "(ps.csv) and are NOT current nationwide US lending statistics."
        ),
        "metadata": {
            "source_csv_filename": "ps.csv",
            "source_csv_path": csv_path,
            "total_csv_rows": total_csv_rows,
            "columns_used": ["addr_state", "loan_status", "loan_amnt"],
            "status_grouping": {
                "fully_paid": ["Fully Paid"],
                "charged_off_default": ["Charged Off", "Default"],
                "late_excluded_from_resolved": ["Late (31-120 days)", "Late (16-30 days)"],
                "ongoing_excluded_from_resolved": ["Current", "In Grace Period"],
            },
            "risk_formula": "Historical Default Rate (%) = (Charged Off + Default) / (Fully Paid + Charged Off + Default) * 100",
            "denominator_note": "Excludes Current, In Grace Period, and Late loans from the resolved-outcome denominator.",
            "minimum_resolved_sample_size": MIN_RESOLVED_SAMPLE,
            "thresholds": [
                {"band": "low", "color": "#10b981", "label": "Lower Risk (< 18.0%)", "rationale": "More than 3 pts below the ~21.1% resolved portfolio average."},
                {"band": "moderate", "color": "#eab308", "label": "Moderate Risk (18.0% - 20.99%)", "rationale": "Below the ~21.1% resolved portfolio average."},
                {"band": "elevated", "color": "#f97316", "label": "Elevated Risk (21.0% - 23.99%)", "rationale": "At or moderately above the resolved portfolio average."},
                {"band": "high", "color": "#ef4444", "label": "Higher Risk (>= 24.0%)", "rationale": "At least ~3 pts above the resolved portfolio average."},
                {"band": "insufficient", "color": "#4b5563", "label": "Insufficient Data (< 100 resolved)", "rationale": "States below minimum sample size (e.g., IA with 0 loans in ps.csv)."},
            ],
            "limitations": (
                "Represents historical LendingClub personal/consumer loans only (2015-2018 resolved outcomes); "
                "Iowa (IA) has 0 records in ps.csv; Washington, D.C. (DC: 2,320 loans) is excluded from the 50-state map view."
            ),
            "overall_50_state_resolved_default_rate_pct": overall_rate,
            "overall_50_state_resolved_count": res_all,
            "overall_50_state_total_loans": sum(x["total_loans"] for x in states_out),
            "dc_summary": grouped.get("DC"),
        },
        "viewBox": "0 0 975 610",
        "states": states_out,
    }

    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(payload, f, separators=(",", ":"))
    print(f"Generated {output_path} ({os.path.getsize(output_path)} bytes) with {len(states_out)} US states.")


if __name__ == "__main__":
    build_state_risk_json()
