"""pc_data.py - Microsoft Planetary Computer client (MODIS Terra vegetation index, NDVI).

Planetary Computer is a catalog of many datasets. deSypher uses ONE collection from it, `modis-13Q1-061`
(MOD13Q1 v6.1, 16-day NDVI at 250 m, Terra, 2000-present), read through the public STAC API and the public
Data API point endpoint. No account, key or card: "The data hosted by the Planetary Computer is free for anyone to use"
(https://planetarycomputer.microsoft.com/docs/concepts/sas/). Anonymous access is rate limited, so this client
makes a bounded number of requests, uses few threads and caches results on the server.
"""
from __future__ import annotations

import datetime as dt
from concurrent.futures import ThreadPoolExecutor

import pandas as pd
import requests

STAC = "https://planetarycomputer.microsoft.com/api/stac/v1"
DATA = "https://planetarycomputer.microsoft.com/api/data/v1"
COLLECTION = "modis-13Q1-061"
UA = {"User-Agent": "desypher-nasa-space-apps/1.0 (non-commercial, open source)"}
SCALE = 0.0001
FIRST_YEAR = 2001  # first full Terra year


class PCError(Exception):
    pass


def _get(url, params=None, json=None, tries=3):
    last = None
    for i in range(tries):
        try:
            r = requests.post(url, json=json, headers=UA, timeout=40) if json is not None else requests.get(url, params=params, headers=UA, timeout=40)
            if r.status_code == 200:
                return r.json()
            last = f"HTTP {r.status_code}"
            if r.status_code not in (429, 500, 502, 503, 504):
                break
        except requests.RequestException as e:
            last = str(e)
        import time
        time.sleep(1.5 * (i + 1))
    raise PCError(last or "unknown error")


def _doy_date(item_id: str) -> dt.date:
    tag = item_id.split(".")[1]  # A2024057
    return dt.datetime.strptime(tag[1:], "%Y%j").date()


def _items_for_year(lon, lat, year):
    js = _get(f"{STAC}/search", json={
        "collections": [COLLECTION], "limit": 60, "datetime": f"{year}-01-01/{year}-12-31",
        "intersects": {"type": "Point", "coordinates": [lon, lat]}})
    items = {}
    for f in js.get("features", []):
        if f["id"].startswith("MOD13Q1"):  # Terra only, one consistent sensor
            d = _doy_date(f["id"])
            if d.year == year:  # a composite filed late in the previous year belongs to that year's search
                items[f["id"]] = d
    return items


def _pick_monthly(items: dict):
    """One 16-day composite per month: the one whose start date is closest to the 15th."""
    best = {}
    for iid, d in items.items():
        key = (d.year, d.month)
        dist = abs(d.day - 15)
        if key not in best or dist < best[key][0]:
            best[key] = (dist, iid, d)
    return [(k, v[1]) for k, v in sorted(best.items())]


def _sample(args):
    lon, lat, key, item = args
    try:
        js = _get(f"{DATA}/item/point/{lon},{lat}", params=[("collection", COLLECTION), ("item", item),
                  ("assets", "250m_16_days_NDVI"), ("assets", "250m_16_days_pixel_reliability")])
        ndvi, rel = js["values"][0], js["values"][1]
    except (PCError, KeyError, IndexError, TypeError):
        return key, None, "error"
    if ndvi is None or ndvi < -2000 or ndvi > 10000:
        return key, None, "fill"
    if rel is None or int(rel) not in (0, 1):  # 0 good, 1 marginal; 2 snow/ice and 3 cloudy are dropped
        return key, None, "unreliable"
    return key, ndvi * SCALE, "ok"


def fetch_ndvi_monthly(lat: float, lon: float, y0: int, y1: int):
    """Returns (monthly Series indexed by month start, info dict). One sample per month; no values are filled in."""
    lat, lon = round(lat, 4), round(lon, 4)
    years = list(range(max(y0, FIRST_YEAR), y1 + 1))
    with ThreadPoolExecutor(max_workers=4) as ex:
        per_year = list(ex.map(lambda y: _items_for_year(lon, lat, y), years))
    jobs = []
    for items in per_year:
        for key, iid in _pick_monthly(items):
            jobs.append((lon, lat, key, iid))
    if not jobs:
        raise PCError("No MODIS scenes cover this point.")
    with ThreadPoolExecutor(max_workers=8) as ex:
        res = list(ex.map(_sample, jobs))
    idx, vals, dropped = [], [], {"fill": 0, "unreliable": 0, "error": 0}
    for key, v, st in res:
        if st == "ok":
            idx.append(pd.Timestamp(key[0], key[1], 1)); vals.append(v)
        else:
            dropped[st] += 1
    if len(vals) < 24:
        raise PCError("Too few usable vegetation readings at this point (water, ice or persistent cloud).")
    s = pd.Series(vals, index=pd.DatetimeIndex(idx)).sort_index()
    return s, dict(n_samples=len(jobs), n_used=len(vals), dropped=dropped)
