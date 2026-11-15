"""Validate trend_stats against the reference pymannkendall package, and the POWER parser against a mock payload."""
import numpy as np, pandas as pd, pymannkendall as pmk
from trend_stats import mann_kendall, seasonal_mann_kendall, analyze_series, bh_fdr, screen_variables, grid_trends
from nasa_data import _parse

rng = np.random.default_rng(42)

def synth(trend_per_decade=0.0, years=45, noise=0.6, amp=8, ar=0.4):
    idx = pd.date_range("1981-01-01", periods=years * 12, freq="MS")
    t = np.arange(len(idx)) / 12
    e = np.zeros(len(idx))
    for i in range(1, len(e)):
        e[i] = ar * e[i - 1] + rng.normal(0, noise)
    return pd.Series(20 + amp * np.sin(2 * np.pi * (idx.month - 4) / 12) + trend_per_decade / 10 * t + e, index=idx)

def test_mk_vs_reference():
    for tr in (0.0, 0.3, -0.5):
        s = synth(tr)
        ann = s.groupby(s.index.year).mean()
        mine = mann_kendall(ann.index.values, ann.values)
        ref = pmk.original_test(ann.values)
        assert abs(mine["z"] - ref.z) < 1e-9, (mine["z"], ref.z)
        assert abs(mine["p"] - ref.p) < 1e-9
        assert abs(mine["slope"] - ref.slope) < 1e-9
        assert abs(mine["tau"] - ref.Tau) < 1e-9
        print(f"MK   trend={tr:+.1f}: z={mine['z']:.3f} p={mine['p']:.4g} slope={mine['slope']:.4f} == reference")

def test_ties():
    x = np.array([1, 2, 2, 3, 3, 3, 4, 5, 5, 6, 7, 7.0])
    mine = mann_kendall(np.arange(len(x)), x)
    ref = pmk.original_test(x)
    assert abs(mine["z"] - ref.z) < 1e-9
    print("MK with ties == reference")

def test_seasonal_vs_reference():
    for tr in (0.0, 0.4):
        s = synth(tr)
        mine = seasonal_mann_kendall(s)  # no inflation -> must equal textbook test
        ref = pmk.seasonal_test(s.values, period=12)
        assert abs(mine["z"] - ref.z) < 1e-9, (mine["z"], ref.z)
        assert abs(mine["slope"] - ref.slope) < 1e-9, (mine["slope"], ref.slope)
        print(f"SMK  trend={tr:+.1f}: z={mine['z']:.3f} slope/yr={mine['slope']:.4f} == reference")

def test_detection_power_and_false_positives():
    hits_true = sum(analyze_series(synth(0.4))["confidence"] in ("Strong", "Moderate") for _ in range(40))
    false = sum(analyze_series(synth(0.0))["confidence"] in ("Strong", "Moderate") for _ in range(300))
    print(f"detected real +0.4/decade trend in {hits_true}/40 runs; false Strong/Moderate on trendless AR(1) data: {false}/300 ({false/3:.1f}%)")
    assert hits_true >= 38 and false / 300 < 0.09

def test_recovered_slope():
    r = analyze_series(synth(0.35, noise=0.4))
    assert abs(r["per_decade"] - 0.35) < 0.12 and r["confidence"] == "Strong"
    assert r["per_decade_lo"] < 0.35 < r["per_decade_hi"] or abs(r["per_decade"] - 0.35) < 0.1
    print(f"recovered slope {r['per_decade']:+.3f} (true +0.350), CI {r['per_decade_lo']:+.3f}..{r['per_decade_hi']:+.3f}")

def test_fdr_and_screen():
    q = bh_fdr(np.array([0.001, 0.01, 0.03, 0.04, 0.5]))
    assert np.all(q >= np.array([0.001, 0.01, 0.03, 0.04, 0.5]) - 1e-12) and np.all(np.diff(q) >= -1e-12)
    df = pd.DataFrame({"up": synth(0.5), "flat": synth(0.0), "down": synth(-0.5)})
    sc = screen_variables(df).set_index("variable")
    assert sc.loc["up", "significant"] and sc.loc["down", "significant"] and sc.loc["up", "per_decade"] > 0 > sc.loc["down", "per_decade"]
    print("FDR + screening OK:", dict(zip(sc.index, sc.significant)))

def test_grid_opposite_trends():
    g = grid_trends({(0.0, 0.0): synth(0.5), (0.0, 1.0): synth(-0.5)})
    assert g.per_decade.iloc[0] > 0 > g.per_decade.iloc[1]
    print("grid detects opposite trends OK")

def test_parser():
    js = {"properties": {"parameter": {"T2M": {"198101": 10.5, "198102": 11.0, "198113": 10.7, "198201": -999, "198202": 12.0, "198213": 11.0}}},
          "parameters": {"T2M": {"units": "C", "longname": "Temperature at 2 Meters"}}}
    df, meta = _parse(js)
    assert list(df.index.strftime("%Y%m")) == ["198101", "198102", "198201", "198202"]
    assert np.isnan(df.loc["1982-01-01", "T2M"]) and meta["T2M"] == "C"
    print("POWER JSON parser OK (annual month-13 dropped, -999 -> NaN)")

def test_pettitt():
    from trend_stats import pettitt_test
    yrs = np.arange(1981, 2026)
    hits = 0
    for _ in range(100):
        x = np.r_[rng.normal(0, 1, 20), rng.normal(2.0, 1, 25)]
        r = pettitt_test(yrs, x); hits += abs(r["change_year"] - 2001) <= 2 and r["significant"]
    fp = sum(pettitt_test(yrs, rng.normal(0, 1, 45))["significant"] for _ in range(1000))
    # brute-force check of the statistic on one case
    x = rng.normal(0, 1, 30); n = len(x)
    K = max(abs(sum(np.sign(x[i] - x[j]) for i in range(k + 1) for j in range(k + 1, n))) for k in range(n - 1))
    assert abs(pettitt_test(np.arange(n), x)["K"] - K) < 1e-9
    print(f"Pettitt: located a +2 sd step within 2 yrs in {hits}/100 runs; false alarms on trendless data {fp / 10:.1f}% (nominal 5%)")
    assert hits >= 85 and fp / 1000 < 0.07


def test_windows():
    from trend_stats import annual_means, window_grid, first_stable_significance
    g = window_grid(annual_means(synth(0.4)))
    assert len(g) == 595 and (g.per_decade > 0).mean() > 0.9
    stable = first_stable_significance(g)
    assert stable is not None and stable[1] >= 12
    none_stable = sum(first_stable_significance(window_grid(annual_means(synth(0.0)))) is not None for _ in range(30))
    print(f"Window grid: 595 windows; trend settled as significant after {stable[1]} years; trendless data 'settled' in {none_stable}/30 runs")


if __name__ == "__main__":
    for n, f in list(globals().items()):
        if n.startswith("test_"):
            f()
    print("\nALL TESTS PASSED")
