"""
trend_stats.py - trend statistics for monthly Earth-science time series.

Three complementary tests are run on every series so a "significant" label is
never resting on a single method:

  1. Mann-Kendall + Sen's slope on ANNUAL means        (non-parametric, robust)
  2. Seasonal Mann-Kendall (Hirsch et al. 1982)        (uses all 12 months, no seasonal cycle)
  3. OLS on deseasonalised monthly anomalies           (t-test, AR(1)-corrected for autocorrelation)

Across many variables, p-values are adjusted with Benjamini-Hochberg FDR.
"""
from __future__ import annotations

import numpy as np
import pandas as pd
from scipy import stats

ALPHA = 0.05


# --------------------------------------------------------------------------- #
# Mann-Kendall building blocks
# --------------------------------------------------------------------------- #
def _mk_core(x: np.ndarray) -> tuple[float, float]:
    """Kendall S statistic and its tie-corrected variance."""
    n = len(x)
    s = np.sign(x[None, :] - x[:, None])
    S = float(np.triu(s, 1).sum())
    _, c = np.unique(x, return_counts=True)
    var = (n * (n - 1) * (2 * n + 5) - np.sum(c * (c - 1) * (2 * c + 5))) / 18.0
    return S, float(var)


def _z_p(S: float, var: float) -> tuple[float, float]:
    if var <= 0:
        return 0.0, 1.0
    z = 0.0 if S == 0 else (S - np.sign(S)) / np.sqrt(var)
    return float(z), float(2 * (1 - stats.norm.cdf(abs(z))))


def _sen_ci(slopes: np.ndarray, var: float, alpha: float) -> tuple[float, float, float]:
    """Median slope and its Gilbert (1987) confidence interval."""
    sl = np.sort(slopes)
    N = len(sl)
    med = float(np.median(sl))
    c = stats.norm.ppf(1 - alpha / 2) * np.sqrt(max(var, 0.0))
    lo = int(np.floor((N - c) / 2)) - 1
    hi = int(np.ceil((N + c) / 2))
    lo = min(max(lo, 0), N - 1)
    hi = min(max(hi, 0), N - 1)
    return med, float(sl[lo]), float(sl[hi])


def mann_kendall(t, x, alpha: float = ALPHA, min_n: int = 8) -> dict:
    """Mann-Kendall test + Sen's slope. t = time (years), x = values; NaNs dropped."""
    t = np.asarray(t, float)
    x = np.asarray(x, float)
    ok = ~np.isnan(x)
    t, x = t[ok], x[ok]
    n = len(x)
    if n < min_n:
        raise ValueError(f"Need at least {min_n} valid points, got {n}")
    S, var = _mk_core(x)
    z, p = _z_p(S, var)
    i, j = np.triu_indices(n, 1)
    dt = t[j] - t[i]
    good = dt != 0
    slopes = (x[j][good] - x[i][good]) / dt[good]
    med, lo, hi = _sen_ci(slopes, var, alpha)
    intercept = float(np.median(x) - med * np.median(t))
    return dict(n=n, S=S, var=var, z=z, p=p, tau=S / (n * (n - 1) / 2),
                slope=med, slope_lo=lo, slope_hi=hi, intercept=intercept)


def seasonal_mann_kendall(monthly: pd.Series, alpha: float = ALPHA, var_inflation: float = 1.0) -> dict:
    """Hirsch seasonal Mann-Kendall: Kendall S computed within each calendar month, then summed.
    var_inflation (>= 1) widens the variance to account for serial correlation between neighbouring months,
    which the plain test ignores (it is badly over-confident on autocorrelated climate data without this)."""
    d = monthly.dropna()
    yrs = np.asarray(d.index.year, float)
    mon = np.asarray(d.index.month)
    vals = d.values
    S_tot, var_tot, slopes = 0.0, 0.0, []
    for m in range(1, 13):
        sel = mon == m
        if sel.sum() < 3:
            continue
        x, y = vals[sel], yrs[sel]
        S, v = _mk_core(x)
        S_tot += S
        var_tot += v
        i, j = np.triu_indices(len(x), 1)
        slopes.append((x[j] - x[i]) / (y[j] - y[i]))
    if not slopes:
        raise ValueError("Not enough monthly data")
    var_tot *= max(var_inflation, 1.0)
    z, p = _z_p(S_tot, var_tot)
    med, lo, hi = _sen_ci(np.concatenate(slopes), var_tot, alpha)
    return dict(S=S_tot, var=var_tot, z=z, p=p, slope=med, slope_lo=lo, slope_hi=hi, var_inflation=max(var_inflation, 1.0))


def ols_ar1(anom: pd.Series, alpha: float = ALPHA) -> dict:
    """OLS trend on monthly anomalies, with effective sample size reduced for lag-1 autocorrelation
    (Santer et al. 2000) so the t-test is not over-confident."""
    a = anom.dropna()
    t = np.asarray(a.index.year, float) + (np.asarray(a.index.month) - 0.5) / 12
    res = stats.linregress(t, a.values)
    resid = a.values - (res.intercept + res.slope * t)
    r1 = float(np.corrcoef(resid[:-1], resid[1:])[0, 1])
    n = len(a)
    n_eff = max(n * (1 - r1) / (1 + r1), 4.0) if r1 > 0 else float(n)
    se = res.stderr * np.sqrt(n / n_eff)
    tstat = res.slope / se
    p = float(2 * stats.t.sf(abs(tstat), n_eff - 2))
    tcrit = stats.t.ppf(1 - alpha / 2, n_eff - 2)
    return dict(slope=float(res.slope), slope_lo=float(res.slope - tcrit * se),
                slope_hi=float(res.slope + tcrit * se), p=p, r1=r1, n=n, n_eff=float(n_eff),
                intercept=float(res.intercept), r2=float(res.rvalue ** 2))


# --------------------------------------------------------------------------- #
# Series-level helpers
# --------------------------------------------------------------------------- #
def annual_means(monthly: pd.Series, min_months: int = 10) -> pd.Series:
    g = monthly.groupby(monthly.index.year)
    out = g.apply(lambda s: s.mean() if s.count() >= min_months else np.nan)
    out.index.name = "year"
    return out


def deseasonalise(monthly: pd.Series) -> tuple[pd.Series, pd.Series]:
    """Remove the mean seasonal cycle. Returns (anomalies, climatology by month 1-12)."""
    clim = monthly.groupby(monthly.index.month).mean()
    anom = monthly - monthly.index.month.map(clim).values
    return anom, clim


def _per_month(monthly: pd.Series, alpha: float) -> pd.DataFrame:
    rows = []
    for m in range(1, 13):
        s = monthly[monthly.index.month == m].dropna()
        if len(s) < 8:
            continue
        r = mann_kendall(s.index.year, s.values, alpha)
        rows.append(dict(month=m, slope_per_decade=r["slope"] * 10, p=r["p"]))
    return pd.DataFrame(rows)


def analyze_series(monthly: pd.Series, alpha: float = ALPHA) -> dict:
    monthly = monthly.dropna().copy()
    monthly.index = pd.DatetimeIndex(monthly.index)
    ann = annual_means(monthly)
    ann_ok = ann.dropna()
    if len(ann_ok) < 8:
        raise ValueError("Need at least 8 complete years of data for a trend test.")
    anom, clim = deseasonalise(monthly)

    mk = mann_kendall(ann_ok.index.values, ann_ok.values, alpha)
    ols = ols_ar1(anom, alpha)
    smk = seasonal_mann_kendall(monthly, alpha, var_inflation=ols["n"] / ols["n_eff"])

    sig = [mk["p"] < alpha, smk["p"] < alpha, ols["p"] < alpha]
    signs = np.sign([mk["slope"], smk["slope"], ols["slope"]])
    same_sign = len(set(signs)) == 1
    n_sig = int(sum(sig))
    if n_sig == 3 and same_sign:
        confidence = "Strong"
    elif n_sig == 2:
        confidence = "Moderate"
    elif n_sig == 1:
        confidence = "Weak"
    else:
        confidence = "None"

    span = float(ann_ok.index.max() - ann_ok.index.min())
    return dict(
        monthly=monthly, annual=ann, anomalies=anom, climatology=clim,
        annual_mk=mk, seasonal_mk=smk, ols=ols, per_month=_per_month(monthly, alpha),
        n_years=len(ann_ok), span_years=span, mean=float(ann_ok.mean()), sd=float(ann_ok.std()),
        per_decade=mk["slope"] * 10, per_decade_lo=mk["slope_lo"] * 10, per_decade_hi=mk["slope_hi"] * 10,
        total_change=mk["slope"] * span, n_significant=n_sig, same_sign=same_sign,
        confidence=confidence, direction="increasing" if mk["slope"] > 0 else "decreasing" if mk["slope"] < 0 else "flat",
        alpha=alpha,
    )


def verdict_headline(res: dict, name: str) -> str:
    d = res["direction"]
    return {
        "Strong": f"{name} is clearly {d}.",
        "Moderate": f"{name} appears to be {d}.",
        "Weak": f"Only a weak hint that {name} is {d}.",
        "None": f"No significant trend in {name}.",
    }[res["confidence"]]


def verdict_body(res: dict, units: str) -> str:
    ci = f"{res['per_decade_lo']:+.3g} to {res['per_decade_hi']:+.3g}"
    body = (f"Best estimate: {res['per_decade']:+.3g} {units} per decade (95% confidence range {ci}), "
            f"about {res['total_change']:+.3g} {units} over {res['span_years']:.0f} years. "
            f"{res['n_significant']} of 3 complementary tests reached p < {res['alpha']}.")
    if res["confidence"] == "None":
        body += (" That does not prove nothing is changing: a real trend can hide behind year-to-year "
                 "variability, and a longer record sometimes makes it significant.")
    elif res["confidence"] == "Moderate":
        body += " The evidence is not unanimous, so treat the result as a strong lead rather than a conclusion."
    if res["confidence"] != "None" and not res["same_sign"]:
        body += " The tests disagree on the direction of change, so treat this with caution."
    return body


def plain_english(res: dict, name: str, units: str) -> str:
    return f"**{verdict_headline(res, name)}** {verdict_body(res, units)}"


# --------------------------------------------------------------------------- #
# Non-linear behaviour: change points, time windows, then-vs-now
# --------------------------------------------------------------------------- #
def pettitt_test(t, x, alpha: float = ALPHA, min_n: int = 8) -> dict:
    """Pettitt (1979) test for a single abrupt shift in the mean. Rank-based, so outliers matter little.
    change_year is the first year of the new regime."""
    t = np.asarray(t, float)
    x = np.asarray(x, float)
    ok = ~np.isnan(x)
    t, x = t[ok], x[ok]
    n = len(x)
    if n < min_n:
        raise ValueError(f"Need at least {min_n} valid points, got {n}")
    s = np.sign(x[:, None] - x[None, :])
    U = np.array([s[: k + 1, k + 1:].sum() for k in range(n - 1)])
    k = int(np.argmax(np.abs(U)))
    K = float(abs(U[k]))
    p = float(min(1.0, 2 * np.exp(-6 * K ** 2 / (n ** 3 + n ** 2))))
    return dict(change_year=int(t[k + 1]), K=K, p=p, significant=p < alpha, n_before=k + 1, n_after=n - k - 1,
                before=float(x[: k + 1].mean()), after=float(x[k + 1:].mean()))


def window_grid(annual: pd.Series, min_len: int = 12, alpha: float = ALPHA) -> pd.DataFrame:
    """Mann-Kendall/Sen trend for EVERY window of at least min_len consecutive years.
    Shows how much a conclusion depends on the start and end year you happened to pick."""
    a = annual.dropna()
    yrs, vals, n = a.index.values.astype(float), a.values, len(a)
    rows = []
    for i in range(n - min_len + 1):
        for j in range(i + min_len - 1, n):
            r = mann_kendall(yrs[i:j + 1], vals[i:j + 1], alpha)
            rows.append(dict(start=int(yrs[i]), end=int(yrs[j]), n=j - i + 1, per_decade=r["slope"] * 10, p=r["p"]))
    return pd.DataFrame(rows)


def first_stable_significance(grid: pd.DataFrame, alpha: float = ALPHA):
    """Using windows that all start at the first year: the shortest record after which the trend is
    significant and stays significant as more years are added. None if it never settles."""
    g = grid[grid["start"] == grid["start"].min()].sort_values("end").reset_index(drop=True)
    sig = (g["p"] < alpha).values
    for i in range(len(g)):
        if sig[i:].all():
            return int(g.loc[i, "end"]), int(g.loc[i, "n"])
    return None


def then_vs_now(monthly: pd.Series, n_years: int = 10):
    """Mean seasonal cycle of the first n_years versus the last n_years."""
    yrs = sorted(set(monthly.index.year))
    early, late = yrs[:n_years], yrs[-n_years:]
    e = monthly[monthly.index.year.isin(early)].groupby(monthly[monthly.index.year.isin(early)].index.month).mean()
    l_ = monthly[monthly.index.year.isin(late)].groupby(monthly[monthly.index.year.isin(late)].index.month).mean()
    return pd.DataFrame({"early": e, "late": l_, "change": l_ - e}), (early[0], early[-1]), (late[0], late[-1])


def anomaly_correlations(df: pd.DataFrame) -> pd.DataFrame:
    """Correlation between the seasonally-adjusted monthly anomalies of every variable pair."""
    an = pd.DataFrame({c: deseasonalise(df[c].dropna())[0] for c in df.columns})
    return an.corr()


# --------------------------------------------------------------------------- #
# Many variables / many places
# --------------------------------------------------------------------------- #
def bh_fdr(p: np.ndarray) -> np.ndarray:
    """Benjamini-Hochberg adjusted p-values (q-values)."""
    p = np.asarray(p, float)
    n = len(p)
    order = np.argsort(p)
    ranked = p[order] * n / (np.arange(n) + 1)
    q = np.minimum.accumulate(ranked[::-1])[::-1]
    out = np.empty(n)
    out[order] = np.minimum(q, 1.0)
    return out


def screen_variables(df: pd.DataFrame, alpha: float = ALPHA) -> pd.DataFrame:
    """Rank every column by trend strength. Uses annual Mann-Kendall with FDR correction."""
    rows = []
    for col in df.columns:
        try:
            ann = annual_means(df[col].dropna()).dropna()
            mk = mann_kendall(ann.index.values, ann.values, alpha)
        except ValueError:
            continue
        span = ann.index.max() - ann.index.min()
        sd = ann.std()
        rows.append(dict(variable=col, per_decade=mk["slope"] * 10, tau=mk["tau"], p=mk["p"],
                         signal_to_noise=(mk["slope"] * span / sd) if sd > 0 else np.nan))
    out = pd.DataFrame(rows)
    if out.empty:
        return out
    out["q_fdr"] = bh_fdr(out["p"].values)
    out["significant"] = out["q_fdr"] < alpha
    return out.sort_values("p").reset_index(drop=True)


def grid_trends(series_by_point: dict, alpha: float = ALPHA) -> pd.DataFrame:
    """Trend at every grid point: shows where a variable rises and where it falls."""
    rows = []
    for (lat, lon), s in series_by_point.items():
        try:
            ann = annual_means(s.dropna()).dropna()
            mk = mann_kendall(ann.index.values, ann.values, alpha)
        except ValueError:
            continue
        rows.append(dict(lat=lat, lon=lon, per_decade=mk["slope"] * 10, p=mk["p"], tau=mk["tau"]))
    out = pd.DataFrame(rows)
    if not out.empty:
        out["significant"] = out["p"] < alpha
    return out
