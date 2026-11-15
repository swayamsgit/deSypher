# deSypher

### Earth system trend detective

Pick a place, choose an Earth measurement, and investigate whether the record is changing. deSypher makes Earth data easier to use in projects and research, with statistical evidence, maps and downloadable results in one workflow.

**[Open the website](https://desypher.pages.dev)**

Built for the NASA Space Apps Challenge. An independent student project, not affiliated with or endorsed by NASA.

## What's inside

- A globe-led place picker, guided investigations and example case files.
- NASA POWER time series with Mann-Kendall, Sen's slope, seasonal Mann-Kendall and autocorrelation-aware regression.
- Trend windows, multiple-variable screening, comparisons and uncertainty explanations.
- Satellite imagery and a MODIS vegetation greenness check through Microsoft Planetary Computer.
- A notebook with saved investigations, export/import, shareable results and an evidence card.
- An Earth lounge, space sounds and trend sonification.

## Repository map

| Path | Purpose |
| --- | --- |
| `mobile/` | React Native / Expo application, also exported as the hosted website |
| `mobile/src/` | Screens, charts, API client, notebook and investigation components |
| `server.py` | FastAPI endpoints and web renderer |
| `trend_stats.py` | Statistical tests and trend calculations |
| `nasa_data.py` | NASA POWER retrieval and parsing |
| `pc_data.py` | MODIS vegetation retrieval through Planetary Computer |
| `web/` | Browser globe, imagery, Earth lounge and supporting assets |
| `app.py` | Earlier Streamlit interface, retained alongside the newer app |
| `test_*.py` | Scientific and API checks |

## Run locally

Python 3.11 and a Node.js version supported by Expo SDK 54 are recommended. Internet access is needed for live data and map tiles. No application API key is required.

### 1. Start the API

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements-web.txt
python server.py
```

The API and browser renderer run at `http://localhost:8000`. API documentation is at `http://localhost:8000/api/docs`.

### 2. Start the Expo web app

```bash
cd mobile
npm ci
EXPO_PUBLIC_API=http://localhost:8000 npx expo start --web
```

The app also has an API address setting in Notebook. For a physical phone, use a reachable API address rather than `localhost`. Native iOS and Android source is included, but this repository is not an App Store or Play Store release. See [`mobile/README.md`](mobile/README.md).

### 3. Build the website

```bash
cd mobile
EXPO_PUBLIC_API=https://desypher-api.onrender.com npx expo export --platform web --output-dir dist --clear
```

`./build-web.sh` runs a production export and adds social metadata. See [`DEPLOY.md`](DEPLOY.md) for the existing split hosting setup. Build output and dependencies are intentionally excluded from this repository.

## Tests

```bash
pip install pymannkendall httpx
python test_stats.py
python test_api.py
```

`test_api.py` starts the app in-process and needs live NASA access. Other checks are included for the earlier Streamlit interface and require its dependencies from `requirements.txt`.

## Data and interpretation

- NASA POWER values are gridded reanalysis estimates, not street-level station readings.
- Regional summaries use equal-weight sampled grid cells, not area-weighted regional estimates.
- A statistical trend is not an explanation of its cause. Correlation does not establish causation.
- Greenness measures vegetation NDVI, a different quantity from POWER weather measurements. Its record starts in 2001; clouds and unequal seasonal coverage can influence the trend.
- Uncertainty and data-quality caveats belong with every result. Use the source datasets and methods when citing findings.
- The free API service can sleep while idle, so the first request may take about a minute.

## Source and deployment

This source snapshot reproduces the hosted frontend JavaScript bundle as verified on 15 November 2026. The backend source matches the deployed GitLab backend snapshot. Publishing this repository does not modify either live service.

No secrets, personal notebook contents, dependency folders or generated build caches are included. Third-party libraries, fonts, imagery and audio remain subject to their original terms. No new license grant is added by this upload.
