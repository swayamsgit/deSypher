"""
nasa_data.py - download real NASA Earth-science time series.

Source: NASA POWER (Prediction Of Worldwide Energy Resources), monthly point API.
No account or API key needed. Most POWER meteorology comes from the MERRA-2 global
model (NASA GMAO); surface solar fluxes combine CERES satellite data with MERRA-2.
Coverage: 0.5 deg grid, 1981 -> present, monthly.

Run `python nasa_data.py` for a 10-second smoke test of the connection.
"""
from __future__ import annotations

import time
from concurrent.futures import ThreadPoolExecutor

import numpy as np
import pandas as pd
import requests

BASE = "https://power.larc.nasa.gov/api/temporal/monthly/point"
FILL = -999.0

# code -> (short name, fallback units, plain-language definition, family)
VARIABLES: dict[str, dict] = {
    "T2M": dict(name="Air temperature (2 m)", units="°C", family="Temperature",
                about="Average air temperature measured 2 metres above the ground, the height of a weather station."),
    "T2M_MAX": dict(name="Daily maximum temperature", units="°C", family="Temperature",
                    about="The average of each day's hottest temperature. Rises in this show hotter afternoons."),
    "T2M_MIN": dict(name="Daily minimum temperature", units="°C", family="Temperature",
                    about="The average of each day's coolest temperature, usually just before dawn. Rises show warmer nights."),
    "TS": dict(name="Land/ocean surface temperature", units="°C", family="Temperature",
               about="Temperature of the ground or sea surface itself (what a satellite thermal sensor sees), not the air above it."),
    "PRECTOTCORR": dict(name="Precipitation", units="mm/day", family="Water",
                        about="Average daily rain plus snow (water equivalent). Model rainfall corrected using observations."),
    "RH2M": dict(name="Relative humidity (2 m)", units="%", family="Water",
                 about="How full of water vapour the air is compared with how much it could hold at that temperature."),
    "QV2M": dict(name="Specific humidity (2 m)", units="g/kg", family="Water",
                 about="Grams of water vapour in each kilogram of air. Unlike relative humidity, it rises directly as the air warms and moistens."),
    "GWETROOT": dict(name="Root-zone soil wetness", units="0-1", family="Water",
                     about="How saturated the soil is in the top ~1 m where plant roots live (0 = bone dry, 1 = saturated)."),
    "EVLAND": dict(name="Evaporation over land", units="(see API)", family="Water",
                   about="Water returning to the air from soil, plants and surfaces. A key link between land, water and climate."),
    "CLOUD_AMT": dict(name="Cloud amount", units="%", family="Sun & clouds",
                      about="The fraction of the sky covered by cloud."),
    "ALLSKY_SFC_SW_DWN": dict(name="Sunlight reaching the ground", units="kWh/m²/day", family="Sun & clouds",
                              about="Solar energy arriving at the surface under real conditions (clouds and haze included)."),
    "WS10M": dict(name="Wind speed (10 m)", units="m/s", family="Wind & pressure",
                  about="Average wind speed 10 metres above the ground."),
    "PS": dict(name="Surface pressure", units="kPa", family="Wind & pressure",
               about="Weight of the air column above the surface. Mostly changes with weather systems and elevation."),
}

class PowerError(RuntimeError):
    pass


def _get(params: dict, retries: int = 4) -> dict:
    last = None
    for attempt in range(retries):
        try:
            r = requests.get(BASE, params=params, timeout=90)
        except requests.RequestException as e:  # network blip
            last = str(e)
            time.sleep(2 ** attempt)
            continue
        if r.status_code == 200:
            return r.json()
        last = f"HTTP {r.status_code}: {r.text[:300]}"
        if r.status_code in (429, 500, 502, 503, 504):
            time.sleep(2 ** attempt)
            continue
        break
    raise PowerError(last or "unknown error")


def _parse(js: dict) -> tuple[pd.DataFrame, dict]:
    """POWER JSON -> monthly DataFrame (one column per parameter) and {param: units}."""
    par = js["properties"]["parameter"]
    meta = {k: v.get("units") for k, v in js.get("parameters", {}).items()}
    cols = {}
    for code, series in par.items():
        keys = [k for k in series if 1 <= int(k[4:]) <= 12]  # month 13 is the annual mean: skip
        s = pd.Series([series[k] for k in keys], index=pd.to_datetime(keys, format="%Y%m"), dtype=float)
        cols[code] = s.replace(FILL, np.nan)
    return pd.DataFrame(cols).sort_index(), meta


def fetch_point(lat: float, lon: float, params: list[str], start: int, end: int) -> tuple[pd.DataFrame, dict]:
    """Monthly series for one 0.5-degree grid cell. Falls back to one-by-one if a parameter is rejected."""
    q = dict(parameters=",".join(params), community="AG", longitude=round(lon, 4),
             latitude=round(lat, 4), start=start, end=end, format="JSON")
    try:
        return _parse(_get(q))
    except PowerError as e:
        if len(params) == 1 or "422" not in str(e):
            raise
    frames, meta = [], {}
    for p in params:  # isolate the bad parameter
        try:
            df, m = _parse(_get({**q, "parameters": p}))
            frames.append(df)
            meta.update(m)
        except PowerError:
            continue
    if not frames:
        raise PowerError("None of the requested parameters were accepted by the API.")
    return pd.concat(frames, axis=1), meta


def fetch_grid(lats, lons, param: str, start: int, end: int, workers: int = 4) -> tuple[dict, int]:
    """Series for every point of a lat/lon grid. Returns ({(lat, lon): Series}, n_failed)."""
    pts = [(float(a), float(o)) for a in lats for o in lons]

    def job(pt):
        try:
            df, _ = fetch_point(pt[0], pt[1], [param], start, end)
            return pt, df[param]
        except Exception:
            return pt, None

    with ThreadPoolExecutor(workers) as ex:
        res = list(ex.map(job, pts))
    ok = {pt: s for pt, s in res if s is not None}
    return ok, len(pts) - len(ok)


if __name__ == "__main__":
    df, units = fetch_point(28.5, 77.0, ["T2M", "PRECTOTCORR"], 1981, 2025)
    print(df.tail())
    print("units:", units)
    print("rows:", len(df), "| first:", df.index.min().date(), "| last valid:", df.dropna().index.max().date())
