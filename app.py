"""deSypher - Earth System Observatory.   Run: streamlit run app.py"""
from __future__ import annotations

import base64
import datetime as dt
import html as _html
import pathlib
import random

import numpy as np
import pandas as pd
import plotly.graph_objects as go
import streamlit as st

from cases import CASES, INTERESTS, LANDSCAPES, THEMES
from mission_control import render_finder, render_tours, render_notebook
from experience import logo_html, cinematic_landing, arrival_animation, loading_html, earth_lounge, leave
from nasa_data import VARIABLES, PowerError, fetch_grid, fetch_point
from trend_stats import (ALPHA, analyze_series, annual_means, anomaly_correlations, first_stable_significance,
                         grid_trends, mann_kendall, pettitt_test, screen_variables, then_vs_now, verdict_body,
                         verdict_headline, window_grid)

st.set_page_config(page_title="deSypher · Earth Observatory", page_icon="🛰️", layout="wide")

LAST_FULL_YEAR = dt.date.today().year - 1
ALL_CODES = tuple(VARIABLES)

INK, PAPER, RULE, MUTED = "#e5edff", "#070c18", "#2a3952", "#9aaec9"
TEAL, WARM, COOL = "#9ce8d5", "#ffab89", "#7dbbff"
RAMP = ["#2a6aa5", "#6a9cc6", "#b5cfe2", "#eef1f3", "#efc7b5", "#d9876a", "#b4412b"]  # cool -> warm
RAMP_SCALE = [[i / (len(RAMP) - 1), c] for i, c in enumerate(RAMP)]
FONT_BODY = "Inter, system-ui, sans-serif"
FONT_HEAD = "Inter, system-ui, sans-serif"
MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


# ----------------------------------- styling ------------------------------------ #
def _contours_uri() -> str:
    f = pathlib.Path(__file__).parent / "assets" / "contours.svg"
    if not f.exists():
        return "none"
    return f'url("data:image/svg+xml;base64,{base64.b64encode(f.read_bytes()).decode()}")'


def inject_css() -> None:
    st.markdown(f"""<style>
.block-container {{ max-width: 1180px; padding: 1.2rem 2rem 4rem; }}
#MainMenu, footer {{ visibility: hidden; }}
header[data-testid="stHeader"] {{ background: transparent; }}
h1, h2, h3, h4 {{ font-family: {FONT_HEAD}; letter-spacing: -0.02em; color: {INK}; }}
h3 {{ margin-top: 2.2rem; }}
.hero {{ position: relative; margin: 0 -2rem 1.4rem; padding: 3.2rem 2.4rem 3rem; border-bottom: 2px solid {INK};
  background: linear-gradient(90deg, {PAPER} 0%, {PAPER} 34%, rgba(234,239,242,0) 78%), {_contours_uri()} center/cover no-repeat; }}
.hero h1 {{ font-size: clamp(2.5rem, 6vw, 4.6rem); line-height: .96; font-weight: 800; margin: 0 0 1.1rem; max-width: 11em; padding: 0; }}
.hero p {{ font-size: 1.2rem; line-height: 1.5; max-width: 34em; color: {INK}; margin: 0; }}
.sec-lede {{ color: {MUTED}; max-width: 46em; line-height: 1.55; margin: -.2rem 0 1rem; }}
.rule-top {{ border-top: 2px solid {INK}; padding-top: .7rem; margin-top: .6rem; }}
.rule-top h3 {{ font-size: 1.3rem; margin: 0 0 .15rem; padding: 0; }}
.case-meta {{ color: {TEAL}; font-size: .9rem; font-weight: 700; margin-bottom: .4rem; }}
.rule-top p {{ margin: 0 0 .5rem; line-height: 1.45; min-height: 7.4em; }}
.lesson {{ font-size: .92rem; color: {MUTED}; line-height: 1.4; margin: 0 0 .7rem; min-height: 4.4em; }}
.lesson b {{ color: {INK}; }}
.finder {{ border-left: 4px solid {TEAL}; background: rgba(11,92,99,.07); padding: .8rem 1.1rem; margin: .8rem 0; line-height: 1.55; }}
.tool {{ border-top: 1px solid {RULE}; padding: .75rem 0 .8rem; }}
.tool b {{ font-family: {FONT_HEAD}; font-size: 1.12rem; display: block; }}
.tool span {{ color: {MUTED}; line-height: 1.45; }}
.method {{ border-top: 2px solid {INK}; padding-top: .6rem; }}
.method h4 {{ font-size: 1.15rem; margin: 0 0 .3rem; padding: 0; }}
.method p {{ margin: 0 0 .5rem; line-height: 1.5; }}
.method .best {{ color: {MUTED}; font-size: .93rem; }}
.where {{ color: {MUTED}; font-size: 1rem; margin: .3rem 0 .2rem; }}
.headline {{ font-family: {FONT_HEAD}; font-weight: 800; font-size: clamp(1.9rem, 4vw, 3rem); line-height: 1.03;
  letter-spacing: -0.03em; margin: 0 0 .7rem; max-width: 20em; }}
.lede {{ font-size: 1.1rem; line-height: 1.55; max-width: 46em; margin: 0 0 1.4rem; }}
.stripes {{ display: flex; height: 132px; border-radius: 2px; overflow: hidden; clip-path: inset(0 0 0 0);
  animation: reveal 1.1s cubic-bezier(.2,.7,.2,1) both; }}
.stripes i {{ flex: 1 1 0; display: block; }}
@keyframes reveal {{ from {{ clip-path: inset(0 100% 0 0); }} to {{ clip-path: inset(0 0 0 0); }} }}
@media (prefers-reduced-motion: reduce) {{ .stripes {{ animation: none; }} }}
.stripe-meta {{ display: flex; justify-content: space-between; gap: 1rem; color: {MUTED}; font-size: .92rem; margin: .4rem 0 1.6rem; }}
.stats {{ display: grid; grid-template-columns: repeat(3, 1fr); border-top: 2px solid {INK}; border-bottom: 1px solid {RULE}; margin-bottom: 1.6rem; }}
.stat {{ padding: 1rem 1.2rem 1.1rem 0; }}
.stat + .stat {{ padding-left: 1.2rem; border-left: 1px solid {RULE}; }}
.stat .v {{ font-family: {FONT_HEAD}; font-weight: 800; font-size: clamp(2rem, 4vw, 3.1rem); letter-spacing: -0.03em; line-height: 1; }}
.stat .v small {{ font-size: .38em; font-weight: 500; letter-spacing: 0; color: {MUTED}; margin-left: .35em; }}
.stat .l {{ margin-top: .45rem; color: {INK}; font-weight: 700; }}
.stat .s {{ color: {MUTED}; font-size: .92rem; line-height: 1.4; }}
.pips {{ display: flex; gap: .5rem; margin: .2rem 0 .1rem; }}
.pip {{ width: 1.55rem; height: 1.55rem; border-radius: 50%; border: 2px solid {INK}; box-sizing: border-box; }}
.pip.on {{ background: {TEAL}; border-color: {TEAL}; }}
.take {{ border-left: 4px solid {INK}; padding: .2rem 0 .2rem 1rem; margin: .4rem 0 1rem; line-height: 1.55; max-width: 52em; }}
@media (max-width: 760px) {{ .stats {{ grid-template-columns: 1fr; }} .stat + .stat {{ border-left: 0; padding-left: 0; border-top: 1px solid {RULE}; }}
  .hero {{ padding: 2rem 1.2rem; }} .rule-top p, .lesson {{ min-height: 0; }} }}
button[data-baseweb="tab"] {{ font-family: {FONT_HEAD}; font-weight: 700; font-size: 1.02rem; }}
.sidebrand {{ font-family: {FONT_HEAD}; font-weight: 800; font-size: 1.45rem; letter-spacing: -0.02em; line-height: 1.05; margin: .2rem 0 .1rem; }}
.sidesub {{ color: #9fb3c4; font-size: .9rem; margin-bottom: .6rem; }}
.sideh {{ font-family: {FONT_HEAD}; font-weight: 700; font-size: 1.05rem; margin: 1.1rem 0 .1rem; color: #7fd1c7; }}
section[data-testid="stSidebar"] [data-testid="stBaseButton-primary"] {{ color: #0b2230; font-weight: 700; }}
:focus-visible {{ outline: 3px solid {TEAL}; outline-offset: 2px; }}
</style>""", unsafe_allow_html=True)


# ------------------------------- cached data access ----------------------------- #
@st.cache_data(ttl=86400, show_spinner=False)
def cached_point(lat, lon, codes, start, end):
    df, meta = fetch_point(lat, lon, list(codes), start, end)
    df.attrs["retrieved"] = dt.datetime.now(dt.timezone.utc).isoformat()
    return df, meta


@st.cache_data(ttl=86400, show_spinner=False)
def cached_grid(lats, lons, code, start, end):
    return fetch_grid(lats, lons, code, start, end)


@st.cache_data(show_spinner=False)
def cached_windows(years, values):
    return window_grid(pd.Series(values, index=pd.Index(years, name="year")))


# ----------------------------------- helpers ------------------------------------ #
def units_for(code, meta):
    return meta.get(code) or VARIABLES[code]["units"]


def fmt_p(p):
    return "< 0.001" if p < 0.001 else f"{p:.3f}"


def esc(s):
    return _html.escape(str(s), quote=True)


def _hex(c):
    return np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], float)


def ramp(v: float) -> str:
    v = min(max(v, -1.0), 1.0)
    pos = (v + 1) / 2 * (len(RAMP) - 1)
    i = min(int(pos), len(RAMP) - 2)
    c = _hex(RAMP[i]) * (1 - (pos - i)) + _hex(RAMP[i + 1]) * (pos - i)
    return "#%02x%02x%02x" % tuple(int(round(x)) for x in c)


def stripes_html(annual: pd.Series, units: str, name: str) -> str:
    a = annual
    mean, sd = a.mean(), a.std()
    cells = []
    for yr, val in a.items():
        if np.isnan(val):
            cells.append(f'<i style="background:{RULE}" title="{yr}: no complete data"></i>')
            continue
        d = val - mean
        v = d / (2.0 * sd) if sd > 0 else 0.0
        cells.append(f'<i style="background:{ramp(v)}" title="{yr}: {val:.3g} {esc(units)} ({d:+.2g} vs average)"></i>')
    label = esc(f"{name}: one stripe per year from {a.index.min()} to {a.index.max()}, warm colours above the period average, cool below")
    return f'<div class="stripes" role="img" aria-label="{label}">{"".join(cells)}</div>'


def stat_block(value, unit, label, sub, color=INK):
    return (f'<div class="stat"><div class="v" style="color:{color}">{esc(value)}<small>{esc(unit)}</small></div>'
            f'<div class="l">{esc(label)}</div><div class="s">{esc(sub)}</div></div>')


def pips_block(res):
    flags = [res["annual_mk"]["p"] < res["alpha"], res["seasonal_mk"]["p"] < res["alpha"], res["ols"]["p"] < res["alpha"]]
    names = ["Annual Mann-Kendall", "Seasonal Mann-Kendall", "Regression"]
    pips = "".join(f'<span class="pip{" on" if f else ""}" title="{n}: {"significant" if f else "not significant"}"></span>'
                   for f, n in zip(flags, names))
    return (f'<div class="stat"><div class="pips" role="img" aria-label="{sum(flags)} of 3 tests significant">{pips}</div>'
            f'<div class="v" style="margin-top:.5rem">{res["confidence"]}</div>'
            f'<div class="l">{sum(flags)} of 3 tests significant</div>'
            f'<div class="s">Filled circles: annual Mann-Kendall, seasonal Mann-Kendall, regression.</div></div>')


def take(text):
    st.markdown(f'<div class="take">{text}</div>', unsafe_allow_html=True)


# -------------------------------------- charts ---------------------------------- #
def style(fig, h=380):
    fig.update_layout(height=h, margin=dict(t=56, b=10, l=10, r=10), paper_bgcolor="rgba(0,0,0,0)",
                      plot_bgcolor="rgba(0,0,0,0)", font=dict(family=FONT_BODY, color=INK, size=13),
                      title=dict(x=0, xanchor="left", font=dict(family=FONT_HEAD, size=18, color=INK)),
                      hoverlabel=dict(font=dict(family=FONT_BODY), bgcolor="#15223a"),
                      legend=dict(orientation="h", y=-0.14, x=0))
    fig.update_xaxes(gridcolor="#23334b", linecolor=RULE, zeroline=False)
    fig.update_yaxes(gridcolor="#23334b", linecolor=RULE, zerolinecolor=RULE)
    return fig


def trend_figure(res, name, units):
    ann = res["annual"].dropna()
    mk = res["annual_mk"]
    tm, xm = float(np.median(ann.index.values)), float(np.median(ann.values))
    t = np.array([ann.index.min(), ann.index.max()], float)
    line = lambda s: xm + s * (t - tm)  # noqa: E731
    col = WARM if mk["slope"] > 0 else COOL
    fill = "rgba(180,65,43,0.16)" if mk["slope"] > 0 else "rgba(42,106,165,0.16)"
    fig = go.Figure()
    fig.add_trace(go.Scatter(x=res["monthly"].index, y=res["monthly"].values, mode="lines", name="Monthly values",
                             line=dict(color="#aebdc8", width=1)))
    fig.add_trace(go.Scatter(x=pd.to_datetime(ann.index.astype(str) + "-07-01"), y=ann.values, mode="lines+markers",
                             name="Annual mean", line=dict(color=INK, width=1.6), marker=dict(size=6, color=INK)))
    tx = pd.to_datetime([f"{int(t[0])}-07-01", f"{int(t[1])}-07-01"])
    fig.add_trace(go.Scatter(x=tx, y=line(mk["slope_hi"]), mode="lines", line=dict(width=0), showlegend=False, hoverinfo="skip"))
    fig.add_trace(go.Scatter(x=tx, y=line(mk["slope_lo"]), mode="lines", line=dict(width=0), fill="tonexty",
                             fillcolor=fill, name="95% range of the trend", hoverinfo="skip"))
    fig.add_trace(go.Scatter(x=tx, y=line(mk["slope"]), mode="lines", line=dict(color=col, width=3.5),
                             name=f"Trend: {res['per_decade']:+.3g} {units} per decade"))
    fig.update_layout(title_text=f"{name}, month by month and year by year", yaxis_title=units)
    return style(fig, 420)


def anomaly_figure(res, units):
    a, o = res["anomalies"], res["ols"]
    t = np.asarray(a.index.year, float) + (np.asarray(a.index.month) - 0.5) / 12
    fig = go.Figure()
    fig.add_trace(go.Bar(x=a.index, y=a.values, marker_color=np.where(a.values >= 0, "#d9876a", "#6a9cc6"), name="Anomaly"))
    fig.add_trace(go.Scatter(x=a.index, y=o["intercept"] + o["slope"] * t, mode="lines", name="Linear trend",
                             line=dict(color=INK, width=2.5)))
    fig.update_layout(title_text="With the seasons removed: each month against its own average",
                      yaxis_title=f"{units} (anomaly)", showlegend=False, bargap=0)
    return style(fig, 330)


def month_figure(res, units):
    pm = res["per_month"]
    sig = (pm["p"] < res["alpha"]).values
    fig = go.Figure(go.Bar(
        x=[MONTHS[m - 1] for m in pm["month"]], y=pm["slope_per_decade"],
        marker=dict(color=np.where(pm["slope_per_decade"] >= 0, WARM, COOL), opacity=np.where(sig, 1.0, 0.3)),
        text=np.where(sig, "significant", ""), textposition="outside"))
    fig.update_layout(title_text="Which seasons drive the trend (faded bars are not significant)",
                      yaxis_title=f"{units} per decade")
    return style(fig, 330)


def tests_table(res, units):
    mk, sm, ols = res["annual_mk"], res["seasonal_mk"], res["ols"]
    rows = [("Mann-Kendall + Sen's slope", f"{res['n_years']} annual means", mk),
            ("Seasonal Mann-Kendall", "every month, each compared with the same month in other years", sm),
            ("Linear regression, AR(1)-corrected", f"{ols['n']} monthly anomalies (effective n = {ols['n_eff']:.0f})", ols)]
    return pd.DataFrame([{"Test": n, "Data used": d, f"Trend ({units}/decade)": f"{r['slope'] * 10:+.3g}",
                          "95% confidence range": f"{r['slope_lo'] * 10:+.3g} to {r['slope_hi'] * 10:+.3g}",
                          "p-value": fmt_p(r["p"]), "Significant?": "Yes" if r["p"] < res["alpha"] else "No"}
                         for n, d, r in rows])


def window_heatmap(grid, units, alpha):
    starts, ends = sorted(grid["start"].unique()), sorted(grid["end"].unique())
    z = grid.pivot(index="start", columns="end", values="per_decade").reindex(index=starts, columns=ends)
    lim = max(float(np.nanmax(np.abs(z.values))), 1e-9)
    fig = go.Figure(go.Heatmap(x=ends, y=starts, z=z.values, zmin=-lim, zmax=lim, colorscale=RAMP_SCALE,
                               colorbar=dict(title=f"{units}<br>per decade", thickness=12),
                               hovertemplate="from %{y} to %{x}<br>%{z:+.3g} per decade<extra></extra>"))
    sig = grid[grid["p"] < alpha]
    fig.add_trace(go.Scatter(x=sig["end"], y=sig["start"], mode="markers", marker=dict(size=4, color=INK),
                             name="Significant window", hoverinfo="skip"))
    fig.update_layout(title_text="Trend for every window of 12+ years (dots mark significant windows)")
    fig.update_xaxes(title="End year")
    fig.update_yaxes(title="Start year", autorange="reversed")
    return style(fig, 460)


def growing_figure(grid, alpha):
    g = grid[grid["start"] == grid["start"].min()].sort_values("end")
    fig = go.Figure(go.Scatter(x=g["end"], y=g["p"], mode="lines+markers", line=dict(color=INK, width=2),
                               marker=dict(size=6, color=np.where(g["p"] < alpha, TEAL, "#aebdc8")), name="p-value"))
    fig.add_hline(y=alpha, line_dash="dash", line_color=WARM, annotation_text="p = 0.05", annotation_position="top left")
    fig.update_layout(title_text=f"Does a longer record help? Trend certainty as years are added from {g['start'].iloc[0]}",
                      yaxis=dict(type="log", title="p-value (lower = more certain)"), xaxis_title="Record ends in", showlegend=False)
    return style(fig, 340)


def shift_figure(annual, pet, units):
    a = annual.dropna()
    fig = go.Figure(go.Scatter(x=a.index, y=a.values, mode="lines+markers", line=dict(color=INK, width=1.6),
                               marker=dict(size=6), name="Annual mean"))
    cy = pet["change_year"]
    fig.add_trace(go.Scatter(x=[a.index.min(), cy - 1], y=[pet["before"]] * 2, mode="lines", line=dict(color=COOL, width=4),
                             name=f"Mean before ({pet['before']:.3g})"))
    fig.add_trace(go.Scatter(x=[cy, a.index.max()], y=[pet["after"]] * 2, mode="lines", line=dict(color=WARM, width=4),
                             name=f"Mean after ({pet['after']:.3g})"))
    fig.add_vline(x=cy - 0.5, line_dash="dot", line_color=MUTED)
    fig.update_layout(title_text="Most likely abrupt shift in the annual mean", yaxis_title=units)
    return style(fig, 340)


def then_now_figure(tn, early, late, units):
    fig = go.Figure()
    fig.add_trace(go.Scatter(x=MONTHS, y=tn["early"].values, mode="lines+markers", name=f"{early[0]} to {early[1]}",
                             line=dict(color=COOL, width=3)))
    fig.add_trace(go.Scatter(x=MONTHS, y=tn["late"].values, mode="lines+markers", name=f"{late[0]} to {late[1]}",
                             line=dict(color=WARM, width=3)))
    fig.update_layout(title_text="The seasonal cycle, then and now", yaxis_title=units)
    return style(fig, 340)


def corr_figure(corr):
    codes = list(corr.columns)
    fig = go.Figure(go.Heatmap(z=corr.values, x=codes, y=codes, zmin=-1, zmax=1, colorscale=RAMP_SCALE,
                               texttemplate="%{z:.2f}", textfont=dict(size=10),
                               colorbar=dict(title="Correlation", thickness=12),
                               hovertemplate="%{y} and %{x}: %{z:.2f}<extra></extra>"))
    fig.update_layout(title_text="Which variables move together, month to month (seasons removed)")
    fig.update_yaxes(autorange="reversed")
    return style(fig, 560)


def compare_figure(a, b, la, lb, units, name):
    fig = go.Figure()
    for s, lab, col in ((a, la, INK), (b, lb, TEAL)):
        s = s.dropna()
        fig.add_trace(go.Scatter(x=s.index, y=s.values - s.mean(), mode="lines+markers", name=lab,
                                 line=dict(color=col, width=2), marker=dict(size=5)))
        mk = mann_kendall(s.index.values, s.values)
        tm, xm = np.median(s.index.values), np.median(s.values) - s.mean()
        xs = np.array([s.index.min(), s.index.max()], float)
        fig.add_trace(go.Scatter(x=xs, y=xm + mk["slope"] * (xs - tm), mode="lines", showlegend=False,
                                 line=dict(color=col, width=2, dash="dash"), hoverinfo="skip"))
    fig.update_layout(title_text=f"{name}: each place against its own average (dashed = trend)", yaxis_title=f"{units} (anomaly)")
    return style(fig, 400)


def trend_map(gt, name, units):
    lim = max(abs(gt["per_decade"]).max(), 1e-9)
    fig = go.Figure()
    for sig, label, line in [(False, "Not significant", 0), (True, "Significant (p < 0.05)", 3)]:
        d = gt[gt["significant"] == sig]
        if d.empty:
            continue
        fig.add_trace(go.Scattergeo(
            lat=d["lat"], lon=d["lon"], mode="markers", name=label,
            marker=dict(size=24, symbol="square", color=d["per_decade"], cmin=-lim, cmax=lim,
                        colorscale=[[0, COOL], [.5, "#f2f4f5"], [1, WARM]], opacity=1.0 if sig else 0.55,
                        line=dict(width=line, color=INK),
                        colorbar=dict(title=f"{units}<br>per decade", thickness=12) if (sig or not gt["significant"].any()) else None),
            text=[f"{r.lat:.1f}, {r.lon:.1f}<br>{r.per_decade:+.3g} {units} per decade<br>p = {fmt_p(r.p)}" for r in d.itertuples()],
            hoverinfo="text"))
    fig.update_geos(fitbounds="locations", showland=True, landcolor="#182b42", showocean=True, oceancolor="#091322",
                    showcountries=True, countrycolor="#3e5870", coastlinecolor="#60839c", bgcolor="#091322", resolution=50)
    fig.update_layout(title_text=f"Trend in {name}: warm = rising, cool = falling, outlined = significant")
    return style(fig, 520)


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


# ------------------------------------ state ------------------------------------- #
st.session_state.setdefault("lat", 20.3)
st.session_state.setdefault("lon", 85.8)
st.session_state.setdefault("code", "T2M")
st.session_state.setdefault("years", (1981, LAST_FULL_YEAR))
st.session_state.setdefault("mode", "Single point")
st.session_state.setdefault("half", 2.0)
st.session_state.setdefault("step", 1.0)


def load_from_url() -> None:
    """Open a shared investigation from ?lat=&lon=&var=&from=&to= on first page load."""
    if st.session_state.get("_url_loaded"):
        return
    st.session_state["_url_loaded"] = True
    q = st.query_params
    try:
        if {"lat", "lon", "var"} <= set(q.keys()) and q["var"] in VARIABLES:
            la, lo = float(q["lat"]), float(q["lon"])
            if not (-90 <= la <= 90 and -180 <= lo <= 180):
                return
            y0 = max(1981, min(int(q.get("from", 1981)), LAST_FULL_YEAR - 8))
            y1 = min(max(int(q.get("to", LAST_FULL_YEAR)), y0 + 8), LAST_FULL_YEAR)
            st.session_state.update(lat=la, lon=lo, code=q["var"], years=(y0, y1), autorun=True)
            if q.get("scope") == "region":
                half, step = float(q.get("half", 2.0)), float(q.get("step", 1.0))
                if 1.0 <= half <= 5.0 and step in (0.5, 1.0, 2.0):
                    st.session_state.update(mode="Region (map of trends)", half=half, step=step)
    except (ValueError, TypeError):
        pass


def open_case(case_name: str):
    c = CASES[case_name]
    st.session_state.update(lat=c["lat"], lon=c["lon"], code=c["var"], years=(1981, LAST_FULL_YEAR),
                            mode="Single point", autorun=True)
    st.session_state.pop("cmp", None)


def open_custom(lat, lon, var):
    st.session_state.update(lat=lat, lon=lon, code=var, years=(1981, LAST_FULL_YEAR), mode="Single point", autorun=True)
    st.session_state.pop("cmp", None)


def surprise():
    open_case(random.choice(list(CASES)))


def close_case():
    st.session_state.pop("run", None)
    st.session_state.pop("cmp", None)
    st.query_params.clear()


load_from_url()
inject_css()
st.markdown('<style>' + (pathlib.Path(__file__).parent / 'assets' / 'space.css').read_text() + '</style>', unsafe_allow_html=True)
if not st.session_state.get('entered') and not st.session_state.get('autorun'):
    cinematic_landing()
st.session_state['entered']=True
arrival_animation()
st.markdown('<div class="masthead">'+logo_html(176)+'<span class="eyebrow">EARTH SYSTEM OBSERVATORY</span><span class="badge">NASA POWER · DATA SOURCE</span></div>',unsafe_allow_html=True)

# ------------------------------------ sidebar ----------------------------------- #
with st.sidebar:
    st.markdown(logo_html(180)+'<div class="sidesub">Your coordinates. Our changing planet.</div>',
                unsafe_allow_html=True)
    st.button("↖ Back to landing",key="back_landing",on_click=leave)
    st.markdown('<div class="sideh">1 Where</div>', unsafe_allow_html=True)
    lat = st.number_input("Latitude", -90.0, 90.0, step=0.5, key="lat")
    lon = st.number_input("Longitude", -180.0, 180.0, step=0.5, key="lon")
    mode = st.radio("Scope", ["Single point", "Region (map of trends)"], key="mode", horizontal=True)
    is_reg = mode.startswith("Region")
    half = st.slider("Half-width of region (degrees)", 1.0, 5.0, step=0.5, key="half", disabled=not is_reg)
    step = st.select_slider("Grid spacing (degrees)", [0.5, 1.0, 2.0], key="step", disabled=not is_reg)
    st.markdown('<div class="sideh">2 What</div>', unsafe_allow_html=True)
    code = st.selectbox("Variable", list(VARIABLES), key="code", format_func=lambda c: f"{VARIABLES[c]['name']} ({c})")
    st.caption(VARIABLES[code]["about"])
    st.markdown('<div class="sideh">3 When</div>', unsafe_allow_html=True)
    y0, y1 = st.slider("Years", 1981, LAST_FULL_YEAR, key="years")
    go_btn = st.button("Investigate", type="primary", width="stretch", key="go")

# ------------------------------------- run -------------------------------------- #
auto = st.session_state.pop("autorun", False)
if go_btn or auto:
    launch = st.empty()
    launch.markdown(loading_html(), unsafe_allow_html=True)
    try:
        if y1 - y0 < 11:
            raise ValueError("Choose at least 12 years for trend and time-window analysis.")
        if is_reg and (int(round(2 * half / step)) + 1) ** 2 > 49:
            raise ValueError("This region has more than 49 grid points. Increase grid spacing or shrink the region.")
        with st.spinner(f"Asking NASA for {y1 - y0 + 1} years of monthly data..."):
            df, meta = cached_point(lat, lon, ALL_CODES, y0, y1)
            grid_pts, failed, series = None, 0, df[code]
            if is_reg:
                n = int(round(2 * half / step)) + 1
                if n * n > 49:
                    raise ValueError(f"{n * n} grid points is too many. Increase the spacing or shrink the region (max 49).")
                lats = tuple(np.round(np.linspace(lat - half, lat + half, n).clip(-90, 90), 3))
                lons = tuple(np.round((np.linspace(lon - half, lon + half, n) + 180) % 360 - 180, 3))
                grid_pts, failed = cached_grid(lats, lons, code, y0, y1)
                if not grid_pts:
                    raise ValueError("No regional grid cells could be downloaded. Please retry or choose a single point.")
                if grid_pts:
                    series = pd.concat(grid_pts.values(), axis=1).mean(axis=1)
        case = next((k for k, c in CASES.items() if c["lat"] == lat and c["lon"] == lon and c["var"] == code), None)
        st.session_state["run"] = dict(df=df, meta=meta, series=series, grid=grid_pts, failed=failed, lat=lat, lon=lon,
                                       code=code, y0=y0, y1=y1, mode=mode, case=case, retrieved=df.attrs.get("retrieved", "Not recorded"))
        st.session_state.pop("cmp", None)
        qp = {"lat": lat, "lon": lon, "var": code, "from": y0, "to": y1}
        if is_reg:
            qp.update(scope="region", half=half, step=step)
        st.query_params.clear()
        st.query_params.update({k: str(v) for k, v in qp.items()})
    except (PowerError, KeyError, ValueError) as e:
        st.session_state.pop("run", None)
        st.error(f"Could not get the data. {e}")
    finally:
        launch.empty()

run = st.session_state.get("run")

# ------------------------------------ landing ----------------------------------- #
if not run:
    page = st.radio("Explore the observatory", ["Mission control", "Guided investigation", "Demo theater", "Earth lounge", "Mission notebook", "Field guide"], horizontal=True, label_visibility="collapsed", key="home_page")
    if page == "Earth lounge":
        earth_lounge(open_custom)
        st.stop()
    if page == "Guided investigation":
        render_finder(open_custom)
        st.stop()
    if page == "Demo theater":
        render_tours(open_case)
        st.stop()
    if page == "Mission notebook":
        render_notebook()
        st.stop()
    if page == "Mission control":
        st.markdown("""<div class="hero"><div class="planet" aria-hidden="true"></div><div class="orbit" aria-hidden="true"></div>
<span class="eyebrow">YOUR NEXT DISCOVERY STARTS ON EARTH</span>
<h1>A changing planet.<br><em>A signal to uncover.</em></h1>
<p>Follow the evidence from orbit to Earth. Explore decades of NASA data, find hidden trends, and discover what is changing in the places you care about.</p><span class="orbital-label">EARTH / SOL SYSTEM · ILLUSTRATIVE GLOBE</span></div>""", unsafe_allow_html=True)
        st.markdown(f'<div class="metrics-row"><div><strong>1981 →</strong><span>HISTORICAL RECORDS*</span></div><div><strong>{len(VARIABLES):02}</strong><span>EARTH VARIABLES</span></div><div><strong>03</strong><span>TREND TESTS</span></div><div><strong>{len(CASES):02}</strong><span>MISSIONS TO EXPLORE</span></div></div>', unsafe_allow_html=True)
        st.caption('*Availability varies by variable and location. No connection is assumed until a request succeeds.')
        c1,c2,c3=st.columns(3)
        def navigate(value):
            st.session_state['home_page']=value
        c1.button('Build my investigation ↗',type='primary',width='stretch',on_click=navigate,args=('Guided investigation',))
        c2.button('▶ Watch a demonstration',width='stretch',on_click=navigate,args=('Demo theater',))
        c3.button('Open mission notebook',width='stretch',on_click=navigate,args=('Mission notebook',))
    if page == "Mission control":
        b1, b2 = st.columns([1, 3], vertical_alignment="center")
        b1.button("Surprise me", type="primary", on_click=surprise, key="surprise")
        b2.caption(f"Opens a random one of the {len(CASES)} case files below and runs it.")
    
        # --- case files
        st.markdown("### Open a case file")
        st.markdown(f'<div class="sec-lede">{len(CASES)} places, each with a question worth asking of the data. These are questions, not conclusions: '
                    'the verdict always comes from the data downloaded when you open the case.</div>', unsafe_allow_html=True)
        theme = st.pills("Filter by theme", ["All"] + THEMES, default="All", key="theme_filter", label_visibility="collapsed") or "All"
        search = st.text_input("Search missions", placeholder="Try Amazon, Odisha, sunlight, drought…", key="case_search")
        names = [n for n, c in CASES.items() if (theme == "All" or c["theme"] == theme) and search.casefold() in (n + " " + c["ask"] + " " + c["theme"]).casefold()]
        if not names:
            st.info("No missions match. Try another topic or clear your search.")
        for r in range(0, len(names), 3):
            cols = st.columns(3)
            for col, n in zip(cols, names[r:r + 3]):
                c = CASES[n]
                with col:
                    st.markdown(
                        f'<div class="rule-top"><h3>{esc(n)}</h3>'
                        f'<div class="case-meta">{esc(c["theme"])}. Measures {esc(VARIABLES[c["var"]]["name"].lower())}.</div>'
                        f'<p>{esc(c["ask"])}</p><div class="lesson"><b>You will learn:</b> {esc(c["learn"])}</div></div>',
                        unsafe_allow_html=True)
                    st.button("Investigate this case", key=f"case_{list(CASES).index(n)}", on_click=open_case, args=(n,))
    
        st.stop()

    # --- toolkit
    st.markdown("### What is in the toolkit")
    st.markdown('<div class="sec-lede">Everything below runs on every investigation, on real NASA data.</div>', unsafe_allow_html=True)
    tools = [
        ("Three complementary tests", "Mann-Kendall, seasonal Mann-Kendall and autocorrelation-corrected regression. The agreement label summarizes tests on the same data, not independent evidence."),
        ("Warming stripes", "One colour stripe per year, drawn from your data, so a trend is visible before you read a number."),
        ("Variable screening", "Every one of 13 variables at your place, ranked by how strong and how certain its trend is."),
        ("Time-window explorer", "Does the answer change with the years you pick? A heatmap of every window, plus how certainty grew as the record lengthened."),
        ("Change-point finder", "Detects an abrupt shift that a straight line would miss, and compares the seasonal cycle then and now."),
        ("Regional trend map", "A grid of trends that shows where a variable rises and where it falls inside the same region."),
        ("Compare two places", "Put any two places side by side and test whether one is trending faster than the other."),
        ("Variable relationships", "A map of which measurements move together, a first step toward the process behind a trend."),
    ]
    tl, tr = st.columns(2)
    for i, (t, d) in enumerate(tools):
        (tl if i % 2 == 0 else tr).markdown(f'<div class="tool"><b>{esc(t)}</b><span>{esc(d)}</span></div>', unsafe_allow_html=True)

    # --- how it works
    st.markdown("### How a case works")
    s1, s2, s3, s4 = st.columns(4)
    for col, (n, t, d) in zip((s1, s2, s3, s4), [
            ("1", "Pick", "A place by coordinates, a case file, or the guided mission builder. One grid cell or a whole region."),
            ("2", "Fetch", "Monthly NASA data from 1981 to last year, 13 variables at once, on a parameter-dependent grid."),
            ("3", "Test", "The seasonal cycle is removed, then three complementary tests run, plus window and shift checks."),
            ("4", "Read", "A plain-English verdict with a confidence range, and a link you can share.")]):
        col.markdown(f'<div class="rule-top"><h3>{n}. {esc(t)}</h3><p style="min-height:0">{esc(d)}</p></div>', unsafe_allow_html=True)

    st.markdown("### The three tests in plain language")
    st.markdown('<div class="sec-lede">The methods use different assumptions but share the same data. Agreement does not eliminate bias or prove causation.</div>', unsafe_allow_html=True)
    m1, m2, m3 = st.columns(3)
    for col, (t, d, b) in zip((m1, m2, m3), [
            ("Mann-Kendall + Sen's slope", "Compares every pair of years and asks how often later years are higher. The rate is the median of all pairwise slopes.",
             "Best at: ignoring outliers and not assuming a bell curve. Works on the annual means."),
            ("Seasonal Mann-Kendall", "Does the same comparison within each calendar month (Januaries against Januaries) and adds up the evidence.",
             "Best at: using all 12 months of every year. Variance is widened for month-to-month memory."),
            ("Regression on anomalies", "Fits a straight line to monthly values after removing the seasonal cycle. Effective sample size shrinks where neighbouring months resemble each other.",
             "Best at: giving a conventional t-test and confidence interval that students recognise.")]):
        col.markdown(f'<div class="method"><h4>{esc(t)}</h4><p>{esc(d)}</p><p class="best">{esc(b)}</p></div>', unsafe_allow_html=True)

    # --- field guide
    st.markdown("### Data detective's field guide")
    guide = [
        ("What counts as a trend?", "A change that keeps moving in one direction over time: rising, falling, thickening, thinning. A single warm year is not a trend. Forty years that mostly go one way is."),
        ("What does 'significant' mean?", "If nothing were really changing, how often would random wobbles produce a trend this strong? Under 5% (p < 0.05) is the usual bar. It is a statement about evidence, not about importance: a tiny trend can be significant, and a big one may not be."),
        ("Why remove the seasons?", "Summer is hotter than winter by far more than any climate trend. Subtracting each month's own average (an anomaly) lets a slow drift show through the seasonal swing."),
        ("Why can a trend be real but not significant?", "Natural variability can be large compared with a slow change. A longer record often settles it, which the Time windows tab shows directly."),
        ("Why can the same variable rise in one place and fall in another?", "One process, such as a shifting rain belt or a change in air pollution, can help some regions and hurt others. Use the Map tab and Compare to see it."),
        ("What is an autocorrelation correction?", "Neighbouring months resemble each other, so 540 months of data hold less independent information than 540 coin flips. Ignoring this makes tests over-confident. We measured it: a plain seasonal test gave false alarms on 18% of trendless series, and 5% after correction."),
        ("How far can I trust model-based data?", "MERRA-2 blends a weather model with satellite and surface observations. It is excellent for exploring, but trends can pick up artefacts when the observing system changes. Confirm important findings against direct satellite products."),
    ]
    for q, a in guide:
        with st.expander(q):
            st.markdown(a)

    # --- data
    st.markdown("### Where the data comes from")
    st.markdown("""
| Source | What it gives | Link |
|---|---|---|
| NASA POWER | The monthly point data this tool downloads, parameter-dependent grid, 1981 to present | [power.larc.nasa.gov](https://power.larc.nasa.gov) |
| MERRA-2 | NASA's global atmospheric reanalysis behind most of the meteorology | [gmao.gsfc.nasa.gov/reanalysis/MERRA-2](https://gmao.gsfc.nasa.gov/reanalysis/MERRA-2/) |
| CERES | Satellite measurements of sunlight and heat at the surface | [ceres.larc.nasa.gov](https://ceres.larc.nasa.gov) |
| Giovanni and GES DISC | Where to cross-check with AIRS, GPM IMERG, MODIS, OMI and GLDAS | [giovanni.gsfc.nasa.gov](https://giovanni.gsfc.nasa.gov/giovanni/) · [disc.gsfc.nasa.gov](https://disc.gsfc.nasa.gov) |
""")
    with st.expander("Variable library: all 13 measurements"):
        st.dataframe(pd.DataFrame([{"Code": k, "Name": v["name"], "Family": v["family"], "Units": v["units"], "What it measures": v["about"]}
                                   for k, v in VARIABLES.items()]), hide_index=True, width="stretch")
    st.caption("Built for the 2026 NASA Space Apps Challenge. Only linear trends and single abrupt shifts are tested. Everything is computed live from the data you download.")
    st.stop()

# ------------------------------------ verdict ----------------------------------- #
code, meta, df = run["code"], run["meta"], run["df"]
name, units = VARIABLES[code]["name"], units_for(code, meta)
try:
    with st.spinner("Analysing the signal: computing three trend tests…"):
        res = analyze_series(run["series"], ALPHA)
except ValueError as e:
    st.error(f"{e} Try a longer period or a different variable.")
    st.button("All case files", on_click=close_case)
    st.stop()

is_region = run["mode"].startswith("Region") and bool(run["grid"])
ns, ew = ("N" if run["lat"] >= 0 else "S"), ("E" if run["lon"] >= 0 else "W")
where = f"{abs(run['lat']):.1f}°{ns} {abs(run['lon']):.1f}°{ew}"
scope = f"average of {len(run['grid'])} grid cells around" if is_region else "centred on"
region_note = f" (mean of {len(run['grid'])} grid points)" if is_region else " (single parameter-dependent grid cell)"
if run["failed"]:
    st.warning(f"{run['failed']} grid point(s) could not be downloaded and were left out.")

st.button("All case files", on_click=close_case, key="back")
if run["case"]:
    st.markdown(f'<div class="where"><b>{esc(run["case"])}.</b> {esc(CASES[run["case"]]["ask"])}</div>', unsafe_allow_html=True)
    st.caption("You will learn: " + CASES[run["case"]]["learn"])

ann_ok = res["annual"].dropna()
with st.spinner("Mapping time windows and checking trend stability…"):
    grid_w = cached_windows(tuple(int(y) for y in ann_ok.index), tuple(float(v) for v in ann_ok.values))
pet = pettitt_test(ann_ok.index.values, ann_ok.values)
stable = first_stable_significance(grid_w) if not grid_w.empty else None

tab1, tab2, tab3, tab4, tab5, tab6, tab7, tab8, tab9 = st.tabs(
    ["Verdict", "Evidence", "Time windows", "What else is changing", "Compare", "Map", "Learn", "Data health", "Notebook"])

with tab1:
    st.markdown(f'<div class="where">{esc(name)}, {scope} {esc(where)}, {run["y0"]} to {run["y1"]}</div>', unsafe_allow_html=True)
    st.markdown(f'<div class="headline">{esc(verdict_headline(res, name))}</div>'
                f'<div class="lede">{esc(verdict_body(res, units))}</div>', unsafe_allow_html=True)
    st.markdown(stripes_html(res["annual"], units, name), unsafe_allow_html=True)
    st.markdown(f'<div class="stripe-meta"><span>{res["annual"].index.min()}</span>'
                f'<span>One stripe per year. Warm = above the period average, cool = below.</span>'
                f'<span>{res["annual"].index.max()}</span></div>', unsafe_allow_html=True)
    tcol = WARM if res["per_decade"] > 0 else COOL
    st.markdown('<div class="stats">'
                + stat_block(f"{res['per_decade']:+.3g}", units + " per decade", "Rate of change",
                             f"95% range {res['per_decade_lo']:+.3g} to {res['per_decade_hi']:+.3g}", tcol)
                + stat_block(f"{res['total_change']:+.3g}", units, f"Total change in {res['span_years']:.0f} years",
                             f"Typical year-to-year swing is {res['sd']:.2g} {units}.", tcol)
                + pips_block(res) + '</div>', unsafe_allow_html=True)
    st.plotly_chart(trend_figure(res, name, units), width="stretch")
    st.caption("Share this exact investigation by copying the page address.")
    shift_line = (f"\n## Abrupt shift\nPettitt test: most likely change in {pet['change_year']} "
                  f"(mean {pet['before']:.3g} to {pet['after']:.3g} {units}), p = {fmt_p(pet['p'])}.\n")
    d1, d2, _ = st.columns([1, 1, 2])
    d1.download_button("Download monthly data (CSV)", res["monthly"].rename(name).to_csv().encode(),
                       f"{code}_{where.replace(' ', '_')}.csv", "text/csv")
    d2.download_button("Download case report",
                       build_report(where, code, name, units, run["y0"], run["y1"], res, region_note, shift_line).encode(),
                       f"case_report_{code}.md")

with tab2:
    st.markdown("Three complementary methods using the same data. Their agreement is not independent confirmation.")
    st.dataframe(tests_table(res, units), hide_index=True, width="stretch")
    st.plotly_chart(anomaly_figure(res, units), width="stretch")
    st.plotly_chart(month_figure(res, units), width="stretch")
    st.caption(f"Neighbouring months resemble each other (lag-1 autocorrelation {res['ols']['r1']:.2f}), so the regression test "
               f"treats its {res['ols']['n']} months as about {res['ols']['n_eff']:.0f} independent ones.")

with tab3:
    st.markdown("A straight line is a summary. These tools test whether the summary is fair: does the answer depend on the years you pick, and did something change abruptly?")
    if grid_w.empty:
        st.info("Time-window exploration needs at least 12 annual values with 10 or more valid months each. Try a longer period.")
    else:
        st.plotly_chart(window_heatmap(grid_w, units, ALPHA), width="stretch")
        n_w = len(grid_w)
        up = 100 * ((grid_w.per_decade > 0) & (grid_w.p < ALPHA)).mean()
        dn = 100 * ((grid_w.per_decade < 0) & (grid_w.p < ALPHA)).mean()
        verdict_w = ("The sign flips depending on the window, so this trend is <b>not stable</b>: be careful which years you quote." if up > 0 and dn > 0
                     else "Nearly every window agrees, so the trend is <b>robust to the choice of years</b>." if max(up, dn) >= 90
                     else "Windows mostly agree on direction, but many are too short or too noisy to be significant on their own.")
        take(f"Of <b>{n_w}</b> windows of 12 or more years, <b>{up:.0f}%</b> show a significant rise, <b>{dn:.0f}%</b> a significant fall, "
             f"and <b>{100 - up - dn:.0f}%</b> no significant trend. {verdict_w}")
        st.plotly_chart(growing_figure(grid_w, ALPHA), width="stretch")
        take((f"Starting from {grid_w['start'].min()}, the trend became significant, and stayed significant as years were added, with a record ending in "
              f"<b>{stable[0]}</b> ({stable[1]} years). This is a description of this record, not a formal test." if stable else
              "Starting from the first year, the trend never settled into lasting significance. More years of data might change that, "
              "which is why a trend that is not yet significant is still worth reporting."))
    st.markdown("#### Did something change abruptly?")
    st.plotly_chart(shift_figure(res["annual"], pet, units), width="stretch")
    if pet["significant"]:
        take(f"The Pettitt test finds a significant shift: the average moved from <b>{pet['before']:.3g}</b> to <b>{pet['after']:.3g}</b> {esc(units)} "
             f"starting in <b>{pet['change_year']}</b> (p = {fmt_p(pet['p'])}). If this fits better than a straight line, the trend is really a step.")
    else:
        take(f"No significant abrupt shift. The strongest candidate is {pet['change_year']} (p = {fmt_p(pet['p'])}), which is within what chance produces.")
    n_cmp = max(5, min(10, res["n_years"] // 4))
    tn, early, late = then_vs_now(res["monthly"], n_cmp)
    st.plotly_chart(then_now_figure(tn, early, late, units), width="stretch")
    big = int(tn["change"].abs().idxmax())
    take(f"Comparing the first and last {n_cmp} years, the biggest change is in <b>{MONTHS[big - 1]}</b> ({tn.loc[big, 'change']:+.3g} {esc(units)}).")

with tab4:
    st.markdown(f"Every variable at **{where}**, ranked by how strong and how certain its trend is. "
                "p-values are corrected for testing many variables at once.")
    sc = screen_variables(df)
    if sc.empty:
        st.info("Not enough data to screen variables.")
    else:
        sc["Variable"] = sc["variable"].map(lambda c: VARIABLES[c]["name"])
        sc["Units"] = sc["variable"].map(lambda c: units_for(c, meta))
        show = sc[["Variable", "Units", "per_decade", "signal_to_noise", "p", "q_fdr", "significant"]].rename(
            columns={"per_decade": "Trend / decade", "signal_to_noise": "Change vs. normal swing",
                     "p": "p-value", "q_fdr": "Adjusted p", "significant": "Significant"})
        st.dataframe(show.round(4), hide_index=True, width="stretch")
        fig = go.Figure(go.Bar(x=sc["signal_to_noise"], y=sc["Variable"], orientation="h",
                               marker=dict(color=np.where(sc["signal_to_noise"] >= 0, WARM, COOL),
                                           opacity=np.where(sc["significant"], 1.0, 0.3))))
        fig.update_layout(title_text="Total change in units of normal year-to-year swing (faded = not significant)",
                          yaxis=dict(autorange="reversed"))
        st.plotly_chart(style(fig, 440), width="stretch")
        st.caption("Related variables move together, so they are not independent discoveries. Treat each row as a lead to investigate.")
        st.markdown("#### What moves with what?")
        st.markdown("Correlations between the seasonally-adjusted monthly values. Strong links hint at the process behind a trend "
                    "(for example, warmer air holding more water vapour). Correlation is not causation.")
        st.plotly_chart(corr_figure(anomaly_correlations(df)), width="stretch")

with tab5:
    st.markdown(f"Compare **{name.lower()}** at {where} with a second place over the same years. Trends can differ between places, even when one process drives both.")
    opts = ["Enter coordinates"] + [n for n in CASES if not (CASES[n]["lat"] == run["lat"] and CASES[n]["lon"] == run["lon"])]
    pick = st.selectbox("Second place", opts, key="cmp_pick")
    if pick == "Enter coordinates":
        c1, c2 = st.columns(2)
        lat2 = c1.number_input("Latitude", -90.0, 90.0, 51.0, 0.5, key="cmp_lat")
        lon2 = c2.number_input("Longitude", -180.0, 180.0, 10.0, 0.5, key="cmp_lon")
        label2 = f"{abs(lat2):.1f}°{'N' if lat2 >= 0 else 'S'} {abs(lon2):.1f}°{'E' if lon2 >= 0 else 'W'}"
    else:
        lat2, lon2, label2 = CASES[pick]["lat"], CASES[pick]["lon"], pick
        st.caption(f"Uses {label2} at {lat2}, {lon2}, measuring {name.lower()}.")
    if st.button("Compare", key="cmp_go", type="primary"):
        try:
            with st.spinner("Fetching the second place..."):
                df2, _ = cached_point(lat2, lon2, ALL_CODES, run["y0"], run["y1"])
            st.session_state["cmp"] = dict(series=df2[code], label=label2, code=code, y0=run["y0"], y1=run["y1"])
        except (PowerError, KeyError, ValueError) as e:
            st.error(f"Could not get the data. {e}")
    cmp_ = st.session_state.get("cmp")
    if cmp_ and (cmp_["code"], cmp_["y0"], cmp_["y1"]) == (code, run["y0"], run["y1"]):
        try:
            resB = analyze_series(cmp_["series"], ALPHA)
            labA = f"{where}"
            st.plotly_chart(compare_figure(res["annual"], resB["annual"], labA, cmp_["label"], units, name), width="stretch")
            rows = []
            for lab, r in ((labA, res), (cmp_["label"], resB)):
                rows.append({"Place": lab, f"Trend ({units}/decade)": f"{r['per_decade']:+.3g}",
                             "95% range": f"{r['per_decade_lo']:+.3g} to {r['per_decade_hi']:+.3g}",
                             "p-value": fmt_p(r["annual_mk"]["p"]), "Confidence": r["confidence"]})
            st.dataframe(pd.DataFrame(rows), hide_index=True, width="stretch")
            diff = (res["annual"] - resB["annual"]).dropna()
            dmk = mann_kendall(diff.index.values, diff.values)
            if dmk["p"] < ALPHA:
                take(f"The gap between the two places is <b>{'widening' if dmk['slope'] > 0 else 'narrowing'}</b> by "
                     f"{abs(dmk['slope'] * 10):.3g} {esc(units)} per decade (p = {fmt_p(dmk['p'])}): {esc(labA)} is trending "
                     f"{'up' if dmk['slope'] > 0 else 'down'} relative to {esc(cmp_['label'])}.")
            else:
                take(f"No significant difference in trend between the two places (p = {fmt_p(dmk['p'])}).")
            if res["confidence"] in ("Strong", "Moderate") and resB["confidence"] in ("Strong", "Moderate") and res["direction"] != resB["direction"]:
                st.success("Opposite significant trends in two places: the pattern this challenge asks you to look for.")
        except ValueError as e:
            st.warning(str(e))
    elif cmp_:
        st.info("The variable or years changed since this comparison. Press Compare again.")

with tab6:
    if not is_region:
        st.info("Set **Scope** to *Region (map of trends)* in the sidebar, then press Investigate, to see where the variable rises and where it falls.")
    else:
        gt = grid_trends(run["grid"])
        if gt.empty:
            st.warning("No grid point had enough data.")
        else:
            st.plotly_chart(trend_map(gt, name, units), width="stretch")
            up_n, dn_n = int((gt.per_decade > 0).sum()), int((gt.per_decade < 0).sum())
            su, sd_ = int(((gt.per_decade > 0) & gt.significant).sum()), int(((gt.per_decade < 0) & gt.significant).sum())
            st.markdown(f"**{up_n}** cells rising ({su} significant) and **{dn_n}** falling ({sd_} significant), out of {len(gt)}.")
            if up_n and dn_n:
                st.success("Opposite trends inside one region: the pattern this challenge asks you to look for.")

with tab7:
    st.markdown(f"""
#### What is {name.lower()}?
{VARIABLES[code]['about']}

#### How to read the result
- **Rate of change** is Sen's slope: the median of every pairwise slope in the data, so one odd year barely moves it.
- **95% confidence range:** if it excludes zero, the trend is significant at the 5% level.
- **p-value:** the chance of seeing a trend this strong if nothing were really changing. Smaller means stronger evidence.
- **Anomaly:** a month's value minus the average for that calendar month. Removing the seasons stops summer-versus-winter swings from hiding a slow trend.
- **Strong, Moderate, Weak, None:** how many of the three complementary tests find a significant trend (3, 2, 1, 0). Strong also needs all three to agree on direction.
- **Time windows:** every start and end year of 12+ years. If the colour flips across the map, the conclusion depends on the years you choose.
- **Abrupt shift (Pettitt):** tests for one sudden change in the average. It can fit better than a straight line after events such as a drought or a change in air pollution.

#### Where the data comes from
NASA POWER monthly data on a parameter-dependent grid, 1981 to present. Meteorology comes from the **MERRA-2** global model (NASA GMAO), which assimilates satellite and surface observations. Solar fluxes use **CERES** satellite data. Precipitation is model output corrected against observations.

#### What it cannot tell you
- Reanalysis trends can include artefacts when the mix of observing instruments changes. Confirm important findings with AIRS, GPM IMERG, MODIS or OMI through NASA Giovanni or GES DISC.
- It tests linear trends and one abrupt shift. Cycles that rise and fall repeatedly are not modelled.
- Natural cycles such as El Niño, the monsoon and decadal swings can create apparent trends over a few decades.
- A trend that is not yet significant can become significant with a longer record, so it is still worth reporting.
""")

with tab8:
    st.markdown("### Inspect the evidence before the verdict")
    expected = pd.date_range(f"{run['y0']}-01-01", f"{run['y1']}-12-01", freq="MS")
    series = run['series'].reindex(expected)
    available = int(series.notna().sum())
    h1,h2,h3 = st.columns(3)
    h1.metric("Monthly coverage", f"{available / len(expected):.1%}")
    h2.metric("Missing months", int(series.isna().sum()))
    h3.metric("Usable years (10+ months)", res['n_years'])
    st.caption("Coverage describes returned records, not their accuracy. Regional averages may use different numbers of cells when records are missing.")
    st.markdown(f"**Point data fetched (UTC):** {run.get('retrieved', 'Not recorded')}  \n**Source:** NASA POWER monthly point API  \n**Requested coordinates:** {where}  \n**Parameter:** `{code}` · **Returned units:** {units}")
    missing_codes = sorted(set(ALL_CODES) - set(df.columns))
    if missing_codes: st.warning("Unavailable variables: " + ", ".join(missing_codes))
    st.dataframe(pd.DataFrame({'Year':series.index.year,'Available':series.notna().astype(int)}).groupby('Year').sum().assign(Expected=12), width='stretch')
    st.download_button("Download all returned variables · CSV",df.to_csv().encode(),"mission-all-variables.csv","text/csv",key="all_csv")
    st.caption("Requested coordinates are not the product's native resolution. Grid spacing and temporal coverage differ by parameter; nearby requests may sample the same native cell.")

with tab9:
    note=st.text_area("Your observation or follow-up question",max_chars=2000,key="mission_note")
    if st.button("Save this finding to notebook",key="save_note",type="primary"):
        records=st.session_state.setdefault('mission_notes',[])
        if len(records)>=100:
            st.warning("Notebook limit reached (100 records). Export your notes first.")
        else:
            records.append(dict(place=run['case'] or where,variable=code,years=f"{run['y0']}–{run['y1']}",
                trend_per_decade=float(res['per_decade']),units=units,confidence=res['confidence'],note=note,
                latitude=run['lat'],longitude=run['lon'],source='NASA POWER',retrieved=run.get('retrieved','')))
            st.success("Finding saved for this session. Export your notebook to keep it.")
    render_notebook()
