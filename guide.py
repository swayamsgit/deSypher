"""guide.py - mission-builder logic and tour copy for the web app (no Streamlit needed).

Carried over unchanged from mission_control.py so the browser app and the original Streamlit app agree.
"""
from __future__ import annotations

from cases import INTERESTS, LANDSCAPES
from nasa_data import VARIABLES

REGION_VARIABLES = {
    'Polar and ice': ['T2M', 'T2M_MIN', 'TS'],
    'Desert and dry land': ['T2M_MAX', 'QV2M', 'ALLSKY_SFC_SW_DWN'],
    'Rainforest': ['PRECTOTCORR', 'GWETROOT', 'EVLAND', 'QV2M'],
    'Mountains': ['T2M', 'PRECTOTCORR', 'PS'],
    'Farmland and plains': ['GWETROOT', 'PRECTOTCORR', 'T2M_MAX'],
    'City region': ['T2M_MIN', 'T2M_MAX', 'ALLSKY_SFC_SW_DWN', 'CLOUD_AMT'],
    'Open ocean': ['TS', 'WS10M', 'QV2M'],
    'Coast and delta': ['PRECTOTCORR', 'TS', 'QV2M', 'WS10M'],
    'Tidal estuary': ['PRECTOTCORR', 'WS10M', 'TS', 'QV2M'],
}
LANDSCAPES = dict(LANDSCAPES)
LANDSCAPES['Tidal estuary'] = dict(lat=20.0, lon=86.5, where='the Mahanadi delta, Odisha',
    note='These are regional weather proxies. POWER does not measure tides, salinity, streamflow or estuary water quality.')
GOALS = ['Find a long-term trend', 'Explore seasonal change', 'Look for an abrupt shift']
GOAL_ROUTE = {'Find a long-term trend': 'verdict', 'Explore seasonal change': 'evidence', 'Look for an abrupt shift': 'windows'}

TOURS = {
    'Arctic warming': [('01 / SET A QUESTION','Is the Arctic getting warmer?','Start with Svalbard and air temperature. A case file supplies coordinates and a measurement, never a prewritten verdict.','78.25° N · 15.50° E'),
        ('02 / ACQUIRE','Follow the data to its source.','Launch a real investigation to request monthly NASA POWER values. Missing values remain missing; failed requests display an error.','NASA POWER → monthly observations / reanalysis'),
        ('03 / TEST','Separate signal from seasons.','Compare annual means, test within calendar months, and regress monthly anomalies. Inspect the rate per decade and its 95% confidence range.','Mann–Kendall · Seasonal MK · Regression'),
        ('04 / INTERPRET','A verdict needs context.','Read the actual result, inspect the seasonal chart, then vary the time window. Agreement between tests is useful, but they share the same data.','Next: run the Svalbard case below')],
    'Rainforest rainfall': [('01 / SET A QUESTION','Is the dry season changing?','Choose rain and drought, then rainforest. The finder connects rainfall with soil wetness, evaporation and humidity.','Southern Amazon · 10.50° S · 55.00° W'),
        ('02 / ACQUIRE','Ask for a long record.','Fetch monthly precipitation. The variable is mean daily precipitation in each month, not the total rainfall for that month.','PRECTOTCORR · mm/day'),
        ('03 / EXPLORE','Annual averages can hide a story.','Open Evidence to see month-by-month slopes. Then use Time windows to check whether the conclusion depends on your chosen start year.','Evidence → seasons → time windows'),
        ('04 / INTERPRET','Follow up without assuming cause.','Screen related water variables and inspect adjusted p-values. Correlations suggest follow-up questions; they do not prove deforestation caused a trend.','Next: run the Southern Amazon case below')],
}


def recommend(interest, landscape):
    """Rank a closed catalog, never infer evidence or statistical significance."""
    requested = INTERESTS[interest]['vars']
    local = REGION_VARIABLES[landscape]
    candidates = set(requested + local)
    if landscape == 'Open ocean':
        candidates -= {'GWETROOT', 'EVLAND'}
    result = []
    for code in candidates:
        score = (4 if code in requested else 0) + (3 if code in local else 0)
        if code == requested[0]:
            score += 1
        reasons = []
        if code in requested:
            reasons.append('matches your investigation topic')
        if code in local:
            reasons.append('relevant to this landscape')
        result.append(dict(code=code, name=VARIABLES[code]['name'], score=score, reason='; '.join(reasons)))
    return sorted(result, key=lambda r: (-r['score'], r['code']))
