"""
Converts a fastf1 example lap DataFrame into a JSON-serializable track geometry dict.
Intentionally does NOT import src.ui_components (which pulls in arcade at module level).
"""

import numpy as np


def _plot_drs_zones(example_lap) -> list:
    x_val = example_lap["X"]
    y_val = example_lap["Y"]
    drs_zones = []
    drs_start = None

    for i, val in enumerate(example_lap["DRS"]):
        if val in [10, 12, 14]:
            if drs_start is None:
                drs_start = i
        else:
            if drs_start is not None:
                drs_zones.append({
                    "start": {"x": float(x_val.iloc[drs_start]), "y": float(y_val.iloc[drs_start])},
                    "end":   {"x": float(x_val.iloc[i - 1]),    "y": float(y_val.iloc[i - 1])},
                })
                drs_start = None

    if drs_start is not None:
        drs_zones.append({
            "start": {"x": float(x_val.iloc[drs_start]),      "y": float(y_val.iloc[drs_start])},
            "end":   {"x": float(x_val.iloc[len(x_val) - 1]), "y": float(y_val.iloc[len(y_val) - 1])},
        })

    return drs_zones


def _build_track(example_lap, track_width: float = 200):
    """Pure numpy version of ui_components.build_track_from_example_lap."""
    drs_zones = _plot_drs_zones(example_lap) if "DRS" in example_lap.columns else []

    plot_x_ref = example_lap["X"].to_numpy(dtype=float)
    plot_y_ref = example_lap["Y"].to_numpy(dtype=float)

    dx = np.gradient(plot_x_ref)
    dy = np.gradient(plot_y_ref)
    norm = np.sqrt(dx ** 2 + dy ** 2)
    norm[norm == 0] = 1.0
    dx /= norm
    dy /= norm

    nx = -dy
    ny = dx

    x_outer = plot_x_ref + nx * (track_width / 2)
    y_outer = plot_y_ref + ny * (track_width / 2)
    x_inner = plot_x_ref - nx * (track_width / 2)
    y_inner = plot_y_ref - ny * (track_width / 2)

    x_min = float(min(plot_x_ref.min(), x_inner.min(), x_outer.min()))
    x_max = float(max(plot_x_ref.max(), x_inner.max(), x_outer.max()))
    y_min = float(min(plot_y_ref.min(), y_inner.min(), y_outer.min()))
    y_max = float(max(plot_y_ref.max(), y_inner.max(), y_outer.max()))

    return plot_x_ref, plot_y_ref, x_inner, y_inner, x_outer, y_outer, x_min, x_max, y_min, y_max, drs_zones


def build_track_geometry(example_lap, circuit_rotation: float = 0.0) -> dict:
    plot_x_ref, plot_y_ref, x_inner, y_inner, x_outer, y_outer, \
        x_min, x_max, y_min, y_max, drs_zones = _build_track(example_lap)

    def interp(xs, ys, n):
        t_old = np.linspace(0, 1, len(xs))
        t_new = np.linspace(0, 1, n)
        return np.interp(t_new, t_old, xs).tolist(), np.interp(t_new, t_old, ys).tolist()

    inner_x, inner_y = interp(x_inner, y_inner, 2000)
    outer_x, outer_y = interp(x_outer, y_outer, 2000)
    ref_x,   ref_y   = interp(plot_x_ref, plot_y_ref, 4000)

    # DRS zone fractions along the reference centerline
    ref_xs = np.array(ref_x)
    ref_ys = np.array(ref_y)
    diffs = np.sqrt(np.diff(ref_xs) ** 2 + np.diff(ref_ys) ** 2)
    cumdist = np.concatenate(([0.0], np.cumsum(diffs)))
    total_length = float(cumdist[-1]) if len(cumdist) > 1 else 1.0

    def _nearest_fraction(wx, wy):
        dists = np.sqrt((ref_xs - wx) ** 2 + (ref_ys - wy) ** 2)
        return float(cumdist[int(np.argmin(dists))] / total_length)

    drs_zone_fractions = [
        {
            "start_fraction": _nearest_fraction(z["start"]["x"], z["start"]["y"]),
            "end_fraction":   _nearest_fraction(z["end"]["x"],   z["end"]["y"]),
        }
        for z in drs_zones
    ]

    return {
        "inner_x": inner_x, "inner_y": inner_y,
        "outer_x": outer_x, "outer_y": outer_y,
        "ref_x":   ref_x,   "ref_y":   ref_y,
        "x_min": x_min, "x_max": x_max,
        "y_min": y_min, "y_max": y_max,
        "circuit_rotation": float(circuit_rotation),
        "drs_zones": drs_zone_fractions,
    }
