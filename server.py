"""server.py - web server for the deSypher Earth Observatory.

The science is unchanged: every number comes from the original `nasa_data.py` (NASA POWER client) and
`trend_stats.py` (Mann-Kendall / Sen, seasonal Mann-Kendall, AR(1) regression, Pettitt, window grid,
Benjamini-Hochberg screening). This file only exposes them as a small JSON API and serves the `web/` front end.

Run:  python server.py        then open  http://localhost:8000
"""
from __future__ import annotations

import datetime as dt
import math
import os
import pathlib
import threading
import time

import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles

import guide
from cases import CASES, INTERESTS, LANDSCAPES as BASE_LANDSCAPES, THEMES
import pc_data
from nasa_data import VARIABLES, PowerError, fetch_grid, fetch_point
from trend_stats import (ALPHA, analyze_series, anomaly_correlations, first_stable_significance, grid_trends,
                         mann_kendall, seasonal_mann_kendall, deseasonalise, pettitt_test, screen_variables, then_vs_now, verdict_body, verdict_headline,
                         window_grid)

ROOT = pathlib.Path(__file__).parent
LAST_FULL_YEAR = dt.date.today().year - 1
FIRST_YEAR = 1981
ALL_CODES = tuple(VARIABLES)
MAX_GRID_POINTS = 49

app = FastAPI(title="deSypher", docs_url="/api/docs", redoc_url=None, openapi_url="/api/openapi.json")
# Native app shells (Capacitor) load from capacitor:// or http://localhost origins and call this server.
# Optional per-client rate limit for the endpoints that call NASA (off by default; set RATE_LIMIT_PER_MIN when hosting publicly).
_RATE = int(os.environ.get("RATE_LIMIT_PER_MIN", "0"))
_GLOBAL = int(os.environ.get("RATE_GLOBAL_PER_MIN", "0"))  # overall cap on NASA-calling requests, independent of client address
_all_hits: list = []
_hits: dict = {}
_hits_lock = threading.Lock()


@app.middleware("http")
async def _rate_limit(request, call_next):
    if _RATE > 0 and request.url.path in ("/api/investigate", "/api/compare", "/api/series.csv", "/api/pc/ndvi"):
        # Behind a proxy the LAST x-forwarded-for entry is the one the proxy itself added (earlier entries can be forged by the caller).
        xff = [p.strip() for p in request.headers.get("x-forwarded-for", "").split(",") if p.strip()]
        ip = xff[-1] if xff else (request.client.host if request.client else "?")
        now = time.time()
        with _hits_lock:
            q = [t for t in _hits.get(ip, []) if now - t < 60]
            _all_hits[:] = [t for t in _all_hits if now - t < 60]
            limited = len(q) >= _RATE or (_GLOBAL > 0 and len(_all_hits) >= _GLOBAL)
            if not limited:
                q.append(now)
                _all_hits.append(now)
            _hits[ip] = q
            if len(_hits) > 5000:
                _hits.clear()
        if limited:
            return JSONResponse({"detail": "Too many requests. Please wait a minute and try again."}, status_code=429, headers={"Retry-After": "60"})
    return await call_next(request)


app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["GET"], allow_headers=["*"])


# --------------------------------------------------------------------------- #
# helpers
# --------------------------------------------------------------------------- #
def clean(o):
    """Make numpy / pandas objects JSON-safe (NaN -> null)."""
    if isinstance(o, dict):
        return {str(k): clean(v) for k, v in o.items()}
    if isinstance(o, (list, tuple)):
        return [clean(v) for v in o]
    if isinstance(o, (np.floating, float)):
        f = float(o)
        return f if math.isfinite(f) else None
    if isinstance(o, (np.integer,)):
        return int(o)
    if isinstance(o, (np.bool_, bool)):
        return bool(o)
    if isinstance(o, pd.Series):
        return clean(o.tolist())
    if isinstance(o, pd.DataFrame):
        return clean(o.to_dict(orient="records"))
    if isinstance(o, (pd.Timestamp, dt.datetime, dt.date)):
        return o.isoformat()
    return o


class TTLCache:
    """Small thread-safe cache so re-opening a case does not hit NASA again (24 h, like the original)."""

    def __init__(self, ttl=86400, maxsize=64):
        self.ttl, self.maxsize, self.d, self.lock = ttl, maxsize, {}, threading.Lock()

    def get(self, key, make):
        with self.lock:
            hit = self.d.get(key)
            if hit and time.time() - hit[0] < self.ttl:
                return hit[1]
        val = make()
        with self.lock:
            if len(self.d) >= self.maxsize:
                self.d.pop(min(self.d, key=lambda k: self.d[k][0]))
            self.d[key] = (time.time(), val)
        return val


_cache = TTLCache()


def cached_point(lat, lon, start, end):
    def make():
        df, meta = fetch_point(lat, lon, list(ALL_CODES), start, end)
        return df, meta, dt.datetime.now(dt.timezone.utc).isoformat()
    return _cache.get(("pt", lat, lon, start, end), make)


def cached_grid(lats, lons, code, start, end):
    return _cache.get(("grid", lats, lons, code, start, end), lambda: fetch_grid(lats, lons, code, start, end))


def fmt_p(p):
    return "< 0.001" if p < 0.001 else f"{p:.3f}"


def check_years(y0, y1):
    if not (FIRST_YEAR <= y0 <= y1 <= LAST_FULL_YEAR):
        raise HTTPException(400, f"Years must be between {FIRST_YEAR} and {LAST_FULL_YEAR}.")
    if y1 - y0 < 11:
        raise HTTPException(400, "Choose at least 12 years for trend and time-window analysis.")


def check_point(lat, lon, code=None):
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        raise HTTPException(400, "Latitude must be -90 to 90 and longitude -180 to 180.")
    if code is not None and code not in VARIABLES:
        raise HTTPException(400, f"Unknown variable {code!r}.")


def monthly_payload(s: pd.Series, y0: int, y1: int):
    idx = pd.date_range(f"{y0}-01-01", f"{y1}-12-01", freq="MS")
    s = s.reindex(idx)
    return dict(start=f"{y0}-01", values=s.tolist())


def build_report(place, code, name, units, y0, y1, res, region_note, extra=""):
    mk, sm, ols = res["annual_mk"], res["seasonal_mk"], res["ols"]
    return f"""# deSypher: Earth investigation report

**Place:** {place}{region_note}
**Variable:** {name} (`{code}`), units: {units}
**Period:** {y0}-{y1} ({res['n_years']} usable years (at least 10 months each))
**Data:** NASA POWER monthly API (MERRA-2 / CERES-based), retrieved {dt.date.today().isoformat()}

## Verdict
{verdict_headline(res, name)} {verdict_body(res, units)}

## Evidence
| Test | Trend per decade | 95% range | p-value |
|---|---|---|---|
| Mann-Kendall + Sen's slope (annual) | {mk['slope'] * 10:+.3g} | {mk['slope_lo'] * 10:+.3g} to {mk['slope_hi'] * 10:+.3g} | {fmt_p(mk['p'])} |
| Seasonal Mann-Kendall (monthly) | {sm['slope'] * 10:+.3g} | {sm['slope_lo'] * 10:+.3g} to {sm['slope_hi'] * 10:+.3g} | {fmt_p(sm['p'])} |
| OLS on anomalies, AR(1)-corrected | {ols['slope'] * 10:+.3g} | {ols['slope_lo'] * 10:+.3g} to {ols['slope_hi'] * 10:+.3g} | {fmt_p(ols['p'])} |

Confidence label: **{res['confidence']}** ({res['n_significant']} of 3 tests significant at alpha = {res['alpha']}).
{extra}
## Caveats
Reanalysis-based data can contain artefacts from changes in the observing system. A linear trend is a summary, not a
forecast; natural cycles (El Nino, monsoon variability) can produce apparent trends over short records.
"""


# --------------------------------------------------------------------------- #
# API
# --------------------------------------------------------------------------- #
@app.exception_handler(PowerError)
async def power_error(_, exc):
    return JSONResponse(status_code=502, content={"detail": f"Could not get the data from NASA POWER. {exc}"})


@app.get("/api/catalog")
def catalog():
    return clean(dict(
        variables=VARIABLES, cases=CASES, themes=THEMES, interests=INTERESTS, landscapes=guide.LANDSCAPES,
        goals=guide.GOALS, goal_route=guide.GOAL_ROUTE, tours=guide.TOURS, last_full_year=LAST_FULL_YEAR,
        first_year=FIRST_YEAR, alpha=ALPHA, max_grid_points=MAX_GRID_POINTS))


@app.get("/api/recommend")
def recommend(interest: str, landscape: str):
    if interest not in INTERESTS or landscape not in guide.LANDSCAPES:
        raise HTTPException(400, "Unknown interest or landscape.")
    return clean(guide.recommend(interest, landscape))


@app.get("/api/investigate")
def investigate(lat: float, lon: float, code: str, y0: int = FIRST_YEAR, y1: int = LAST_FULL_YEAR,
                scope: str = "point", half: float = 2.0, step: float = 1.0):
    check_point(lat, lon, code)
    check_years(y0, y1)
    is_reg = scope == "region"
    if is_reg:
        if not (1.0 <= half <= 5.0) or step not in (0.5, 1.0, 2.0):
            raise HTTPException(400, "Region half-width must be 1 to 5 degrees and spacing 0.5, 1 or 2.")
        n = int(round(2 * half / step)) + 1
        if n * n > MAX_GRID_POINTS:
            raise HTTPException(400, f"{n * n} grid points is too many. Increase the spacing or shrink the region (max {MAX_GRID_POINTS}).")
    df, meta, retrieved = cached_point(round(lat, 4), round(lon, 4), y0, y1)
    if code not in df.columns:
        raise HTTPException(502, f"NASA POWER returned no data for {code} at this location.")
    series, grid_pts, failed = df[code], None, 0
    if is_reg:
        lats = tuple(np.round(np.linspace(lat - half, lat + half, n).clip(-90, 90), 3).tolist())
        lons = tuple(np.round((np.linspace(lon - half, lon + half, n) + 180) % 360 - 180, 3).tolist())
        grid_pts, failed = cached_grid(lats, lons, code, y0, y1)
        if not grid_pts:
            raise HTTPException(502, "No regional grid cells could be downloaded. Please retry or choose a single point.")
        series = pd.concat(grid_pts.values(), axis=1).mean(axis=1)
    try:
        res = analyze_series(series, ALPHA)
    except ValueError as e:
        raise HTTPException(422, f"{e} Try a longer period or a different variable.")

    units = meta.get(code) or VARIABLES[code]["units"]
    name = VARIABLES[code]["name"]
    ann = res["annual"]
    ann_ok = ann.dropna()
    grid_w = window_grid(ann_ok)
    pet = pettitt_test(ann_ok.index.values, ann_ok.values)
    stable = first_stable_significance(grid_w) if not grid_w.empty else None
    n_cmp = max(5, min(10, res["n_years"] // 4))
    tn, early, late = then_vs_now(res["monthly"], n_cmp)

    sc = screen_variables(df)
    if not sc.empty:
        sc["name"] = sc["variable"].map(lambda c: VARIABLES[c]["name"])
        sc["units"] = sc["variable"].map(lambda c: meta.get(c) or VARIABLES[c]["units"])
    corr = anomaly_correlations(df) if df.shape[1] > 1 else pd.DataFrame()

    expected = pd.date_range(f"{y0}-01-01", f"{y1}-12-01", freq="MS")
    reindexed = series.reindex(expected)
    by_year = reindexed.notna().groupby(reindexed.index.year).sum()

    case = next((k for k, c in CASES.items() if c["lat"] == lat and c["lon"] == lon and c["var"] == code), None)
    ns, ew = ("N" if lat >= 0 else "S"), ("E" if lon >= 0 else "W")
    where = f"{abs(lat):.1f}°{ns} {abs(lon):.1f}°{ew}"
    region_note = f" (mean of {len(grid_pts)} grid points)" if is_reg and grid_pts else " (single parameter-dependent grid cell)"
    shift_line = (f"\n## Abrupt shift\nPettitt test: most likely change in {pet['change_year']} "
                  f"(mean {pet['before']:.3g} to {pet['after']:.3g} {units}), p = {fmt_p(pet['p'])}.\n")
    report = build_report(case or where, code, name, units, y0, y1, res, region_note, shift_line)
    csv_all = df.to_csv()

    out = dict(
        query=dict(lat=lat, lon=lon, code=code, y0=y0, y1=y1, scope="region" if is_reg else "point", half=half, step=step),
        where=where, case=case, name=name, units=units, about=VARIABLES[code]["about"], family=VARIABLES[code]["family"],
        retrieved=retrieved, region_note=region_note, n_grid=len(grid_pts) if grid_pts else 0, failed=failed,
        headline=verdict_headline(res, name), body=verdict_body(res, units),
        monthly=monthly_payload(series, y0, y1),
        annual=dict(years=ann.index.tolist(), values=ann.tolist()),
        anomalies=monthly_payload(res["anomalies"], y0, y1),
        climatology=res["climatology"].to_dict(),
        res={k: res[k] for k in ("annual_mk", "seasonal_mk", "ols", "n_years", "span_years", "mean", "sd", "per_decade",
                                  "per_decade_lo", "per_decade_hi", "total_change", "n_significant", "same_sign",
                                  "confidence", "direction", "alpha")},
        per_month=res["per_month"],
        windows=dict(rows=grid_w, stable=({"end": stable[0], "n": stable[1], "start": int(grid_w["start"].min())} if stable else None)),
        pettitt=pet,
        then_now=dict(rows=tn.reset_index().rename(columns={"index": "month"}), early=list(early), late=list(late), n=n_cmp),
        screening=sc,
        correlations=dict(labels=list(corr.columns), names=[VARIABLES[c]["name"] for c in corr.columns], z=corr.values.tolist()) if not corr.empty else None,
        health=dict(expected=len(expected), available=int(reindexed.notna().sum()), missing=int(reindexed.isna().sum()),
                    by_year={int(k): int(v) for k, v in by_year.items()},
                    unavailable=sorted(set(ALL_CODES) - set(df.columns))),
        report=report, csv_name=f"deSypher-all-variables-{lat}-{lon}-{y0}-{y1}.csv",
    )
    if is_reg and grid_pts:
        gt = grid_trends(grid_pts)
        out["grid"] = gt
    return JSONResponse(clean(out))


@app.get("/api/series.csv")
def series_csv(lat: float, lon: float, y0: int = FIRST_YEAR, y1: int = LAST_FULL_YEAR):
    check_point(lat, lon)
    check_years(y0, y1)
    df, _, _ = cached_point(round(lat, 4), round(lon, 4), y0, y1)
    return PlainTextResponse(df.to_csv(), media_type="text/csv",
                             headers={"Content-Disposition": f'attachment; filename="deSypher-all-variables-{lat}-{lon}-{y0}-{y1}.csv"'})


@app.get("/api/compare")
def compare(lat: float, lon: float, lat2: float, lon2: float, code: str, y0: int, y1: int):
    check_point(lat, lon, code)
    check_point(lat2, lon2)
    check_years(y0, y1)
    dfa, meta, _ = cached_point(round(lat, 4), round(lon, 4), y0, y1)
    dfb, _, _ = cached_point(round(lat2, 4), round(lon2, 4), y0, y1)
    try:
        ra, rb = analyze_series(dfa[code], ALPHA), analyze_series(dfb[code], ALPHA)
    except (ValueError, KeyError) as e:
        raise HTTPException(422, f"{e}")
    diff = (ra["annual"] - rb["annual"]).dropna()
    dmk = mann_kendall(diff.index.values, diff.values)
    units = meta.get(code) or VARIABLES[code]["units"]

    def brief(r):
        return dict(annual=dict(years=r["annual"].index.tolist(), values=r["annual"].tolist()), per_decade=r["per_decade"],
                    lo=r["per_decade_lo"], hi=r["per_decade_hi"], p=r["annual_mk"]["p"], confidence=r["confidence"],
                    direction=r["direction"], slope=r["annual_mk"]["slope"], intercept=r["annual_mk"]["intercept"])
    return clean(dict(a=brief(ra), b=brief(rb), units=units, diff=dict(slope_per_decade=dmk["slope"] * 10, p=dmk["p"]),
                      opposite=(ra["confidence"] in ("Strong", "Moderate") and rb["confidence"] in ("Strong", "Moderate")
                                and ra["direction"] != rb["direction"])))



# ---- second-source cross-check: the same trend tests on ECMWF ERA5 reanalysis via Open-Meteo (free, non-commercial, CC BY 4.0) ----
ERA5_MAP = {  # NASA POWER code -> (Open-Meteo daily variable, same-unit note)
    "T2M": "temperature_2m_mean", "T2M_MAX": "temperature_2m_max", "T2M_MIN": "temperature_2m_min",
    "PRECTOTCORR": "precipitation_sum", "RH2M": "relative_humidity_2m_mean", "WS10M": "wind_speed_10m_mean",
}


def _era5_monthly(lats, lons, var, y0, y1):
    import requests
    end = min(dt.date(y1, 12, 31), dt.date.today() - dt.timedelta(days=7))
    params = dict(latitude=",".join(str(x) for x in lats), longitude=",".join(str(x) for x in lons),
                  start_date=f"{y0}-01-01", end_date=end.isoformat(), daily=var, timezone="UTC", wind_speed_unit="ms")
    r = requests.get("https://archive-api.open-meteo.com/v1/archive", params=params, timeout=60,
                     headers={"User-Agent": "desypher-nasa-space-apps/1.0 (non-commercial, open source)"})
    if r.status_code != 200:
        raise HTTPException(502, f"The second data source (Open-Meteo ERA5) answered {r.status_code}. Try again in a minute.")
    js = r.json()
    js = js if isinstance(js, list) else [js]
    cols = []
    for loc in js:
        d = loc["daily"]
        sr = pd.Series(d[var], index=pd.to_datetime(d["time"]), dtype="float64")
        cols.append(sr.resample("MS").mean())
    m = pd.concat(cols, axis=1).mean(axis=1)
    m.index = pd.DatetimeIndex(m.index)
    return m


@app.get("/api/crosscheck")
def crosscheck(lat: float, lon: float, code: str, y0: int = FIRST_YEAR, y1: int = LAST_FULL_YEAR,
               scope: str = "point", half: float = 2.0):
    check_point(lat, lon, code)
    check_years(y0, y1)
    if code not in ERA5_MAP:
        return dict(available=False, reason="No like-for-like variable in the second source for this measurement, so there is no fair comparison to show.")
    # NASA POWER side: same routine as /api/investigate for the point (region: centre cell average is not reproduced here)
    if scope == "region":
        n = 3
        lats = np.round(np.linspace(lat - half, lat + half, n).clip(-90, 90), 3).tolist()
        lons = np.round((np.linspace(lon - half, lon + half, n) + 180) % 360 - 180, 3).tolist()
        pts = [(a, b) for a in lats for b in lons]
        la_l, lo_l = [a for a, _ in pts], [b for _, b in pts]
    else:
        la_l, lo_l = [round(lat, 3)], [round(lon, 3)]
    key = ("era5", tuple(la_l), tuple(lo_l), code, y0, y1)
    era = _cache.get(key, lambda: _era5_monthly(la_l, lo_l, ERA5_MAP[code], y0, y1))
    try:
        res = analyze_series(era, ALPHA)
    except ValueError as e:
        raise HTTPException(422, f"{e}")
    df, meta, retrieved = cached_point(round(lat, 4), round(lon, 4), y0, y1)
    if scope == "region":
        raise_note = "Second source was sampled at 9 points across the box and averaged; NASA POWER used its own grid cells, so the two areas are not identical."
        nasa = None
    else:
        raise_note = "Both sources were read at the same point."
        nasa = analyze_series(df[code], ALPHA)
    out = dict(available=True, source="ECMWF ERA5 reanalysis via Open-Meteo (CC BY 4.0, non-commercial free API)",
               variable=ERA5_MAP[code], note=raise_note,
               second=dict(per_decade=res["per_decade"], lo=res["per_decade_lo"], hi=res["per_decade_hi"],
                           n_significant=res["n_significant"], confidence=res["confidence"], n_years=res["n_years"],
                           years=[int(x) for x in res["annual"].dropna().index], values=[float(x) for x in res["annual"].dropna().values]),
               independence="Different modelling centre, but reanalyses share many of the same input observations, so agreement is supportive evidence, not independent proof.")
    if nasa:
        a_lo, a_hi = nasa["per_decade_lo"], nasa["per_decade_hi"]
        out["nasa"] = dict(per_decade=nasa["per_decade"], lo=a_lo, hi=a_hi, n_significant=nasa["n_significant"],
                           years=[int(x) for x in nasa["annual"].dropna().index], values=[float(x) for x in nasa["annual"].dropna().values])
        same = np.sign(nasa["per_decade"]) == np.sign(res["per_decade"])
        overlap = max(a_lo, res["per_decade_lo"]) <= min(a_hi, res["per_decade_hi"])
        out["verdict"] = "consistent" if (same and overlap) else ("ranges overlap but signs differ" if overlap else "differs")
    return clean(out)


@app.get("/api/pc/ndvi")
def pc_ndvi(lat: float, lon: float, y0: int = pc_data.FIRST_YEAR, y1: int = LAST_FULL_YEAR):
    """Additional dataset: Microsoft Planetary Computer, MODIS Terra NDVI (vegetation greenness), 250 m.
    Separate from NASA POWER: different quantity, resolution and period. Not interchangeable with any POWER variable."""
    check_point(lat, lon)
    y0 = max(y0, pc_data.FIRST_YEAR)
    if not (y0 <= y1 <= LAST_FULL_YEAR) or y1 - y0 < 11:
        raise HTTPException(400, f"Choose at least 12 years between {pc_data.FIRST_YEAR} and {LAST_FULL_YEAR}.")
    la, lo = round(lat, 3), round(lon, 3)
    try:
        s, info = _cache.get(("pc", la, lo, y0, y1), lambda: pc_data.fetch_ndvi_monthly(la, lo, y0, y1))
    except pc_data.PCError as e:
        raise HTTPException(422 if str(e).startswith(("Too few", "No MODIS")) else 502,
                            f"Could not get vegetation data from Microsoft Planetary Computer. {e}")
    anom, clim = deseasonalise(s)
    g = anom.groupby(anom.index.year)
    cnt = g.count()
    ann = g.mean()[cnt >= 6]
    if len(ann) < 8:
        raise HTTPException(422, "Too few years with enough usable vegetation readings at this point for a trend test.")
    mk = mann_kendall(ann.index.values, ann.values, ALPHA)
    smk = seasonal_mann_kendall(s, ALPHA)
    used = cnt.loc[ann.index]
    cov = mann_kendall(used.index.values, used.values.astype(float), ALPHA, min_n=8)
    cov_note = ""
    if cov["p"] < ALPHA:
        cov_note = (f" Warning: the number of usable months per year itself changes over time ({cov['slope'] * 10:+.1f} months per decade, p = {fmt_p(cov['p'])}),"
                    " so the greenness trend may partly reflect which months were usable.")
    lo_d, hi_d, per = mk["slope_lo"] * 10, mk["slope_hi"] * 10, mk["slope"] * 10
    sig = mk["p"] < ALPHA
    if sig and lo_d * hi_d > 0:
        verdict = ("Greenness has been rising here" if per > 0 else "Greenness has been falling here") + f" ({per:+.3f} NDVI per decade, 95% range {lo_d:+.3f} to {hi_d:+.3f})."
    else:
        verdict = f"No clear change in greenness: {per:+.3f} NDVI per decade, 95% range {lo_d:+.3f} to {hi_d:+.3f} includes zero or is not significant."
    return JSONResponse(clean(dict(
        available=True, lat=lat, lon=lon, y0=int(ann.index.min()), y1=int(ann.index.max()),
        dataset=dict(name="MODIS Terra Vegetation Indices 16-day 250 m (MOD13Q1 v6.1), NDVI", provider="Microsoft Planetary Computer (STAC collection modis-13Q1-061)",
                     source_url="https://planetarycomputer.microsoft.com/dataset/modis-13Q1-061",
                     access="Free for anyone to use; rate limited; no account or card used by deSypher.",
                     license_note="NASA LP DAAC / MODIS data; see the dataset page for terms."),
        quantity="NDVI (vegetation greenness index, unitless, about -0.2 to 1)", units="NDVI",
        method=("One 16-day composite per month (the one starting closest to the 15th), read at the single 250 m pixel under the point. "
                "Pixels flagged as snow/ice or cloudy by the product's own reliability layer are dropped, never filled. "
                "Each month is turned into an anomaly against that calendar month's average, then averaged per year (years need at least 6 usable months). "
                "Trend = Mann-Kendall + Sen's slope on the annual anomalies; seasonal Mann-Kendall on the monthly readings as a second check."),
        coverage=dict(months_min=int(used.min()), months_median=float(used.median()), months_max=int(used.max()),
                      trend_per_decade=float(cov["slope"] * 10), p=float(cov["p"]), changes_over_time=bool(cov["p"] < ALPHA),
                      note="Months with no usable reading are left out, not filled. Each month is compared with that calendar month's own average, which removes most of the seasonal cycle, but a year with mostly dry-season months can still sit differently from a year with mostly monsoon months."),
        n_samples=info["n_samples"], n_used=info["n_used"], dropped=info["dropped"], n_years=int(len(ann)),
        annual=dict(years=[int(x) for x in ann.index], values=[float(x) for x in ann.values]),
        per_decade=per, lo=lo_d, hi=hi_d, p=mk["p"], seasonal=dict(per_decade=smk["slope"] * 10, lo=smk["slope_lo"] * 10, hi=smk["slope_hi"] * 10, p=smk["p"]),
        significant=bool(sig), verdict=verdict,
        caveats=[f"Cloudy months, mostly in the wet season, are dropped. Which months are usable can differ between years (here {int(used.min())} to {int(used.max())} usable months per year, median {used.median():.0f}), so cloud and seasonal sampling can influence the trend as well as real change.{cov_note}",
                 "A rising or falling NDVI does not show why: crops and irrigation, land-use or land-cover change, burning, rainfall and cloud-screening all move it, and one 250 m pixel is not a whole area.",
                 "Vegetation greenness is a different quantity from the NASA POWER climate variables and is not a substitute for them.",
                 "One 250 m pixel is not a field, a city or a forest; crops, clouds, burning and land-cover change all move NDVI.",
                 
                 "Coverage is 2001 to last full year (Terra MODIS), shorter than NASA POWER from 1981; it is not directly comparable year-for-year."])))


@app.get("/api/health")
def health():
    return dict(ok=True, last_full_year=LAST_FULL_YEAR)


# static front end (must be mounted last)
app.mount("/", StaticFiles(directory=ROOT / "web", html=True), name="web")

if __name__ == "__main__":
    import uvicorn
    port = int(os.environ.get("PORT", "8000"))
    print(f"\n  deSypher is starting. Open  http://localhost:{port}  in your browser.")
    if os.environ.get("HOST", "127.0.0.1") in ("0.0.0.0", "::"):
        import socket
        try:
            s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); s.connect(("10.255.255.255", 1)); ip = s.getsockname()[0]; s.close()
            print(f"  On your phone (same Wi-Fi), enter this server address in the app:  http://{ip}:{port}")
        except OSError:
            print("  Could not detect your LAN address; find it in System Settings > Network.")
        print("  Note: this server has no login. Anyone on your Wi-Fi can use it while it runs. Stop it with Ctrl+C.")
    print()
    uvicorn.run(app, host=os.environ.get("HOST", "127.0.0.1"), port=port, log_level="warning")
