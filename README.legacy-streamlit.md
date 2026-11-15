# Earlier Streamlit interface

`app.py` is the earlier Python / Streamlit interface. The hosted website uses the newer Expo web app in `mobile/`, while `server.py` provides the shared API and web renderer.

## Run locally

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python -m streamlit run app.py
```

Open the local URL printed by Streamlit. On Windows use `.venv\Scripts\activate` to activate the environment.

The interface includes a guided mission builder, case files, statistical results, maps and a session notebook. Export notebook entries before ending a session. Its design and available views differ from the current hosted Expo app.

## Tests

```bash
pip install pymannkendall
python test_stats.py
python smoke_app.py
python test_missions.py
python test_experience.py
```

The Streamlit tests need its dependencies and some flows need live NASA access. `test_stats.py` checks reference agreement, synthetic trend recovery, false-positive behavior, screening, change points and time windows.

`Dockerfile.streamlit` and `vercel.streamlit.json` are retained historical deployment configurations, not the current hosted deployment. See `DEPLOY.md` for the current architecture. Do not treat older hosting configuration as a verified supported deployment path.

See the root README for data interpretation limits and attribution notes.
