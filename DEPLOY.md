# Hosting Desypher (free tier)

Live setup (as deployed):
- Website: Cloudflare Pages project `desypher` (Expo web build), https://desypher.pages.dev
- API + science: Render free web service `desypher-api`, https://desypher-api.onrender.com
- Backend source: public GitLab repo desypher-earth1/desypher-backend (one file, 1-bundle.zip: backend .py files, web/, requirements-web.txt)

Backend (Render): Python 3, free plan. Build: `unzip -oq *bundle.zip && pip install -r requirements-web.txt`.
Start: `python server.py`. Env: HOST=0.0.0.0, PYTHON_VERSION=3.11.9, RATE_LIMIT_PER_MIN=20, RATE_GLOBAL_PER_MIN=90.
Render deploys from a public repo URL are manual: after replacing the zip in GitLab, click Manual Deploy.
Free instances sleep after 15 minutes idle; the first request after that can take about a minute.

Website (Cloudflare Pages): from `mobile/`, run
  EXPO_PUBLIC_API=https://desypher-api.onrender.com npx expo export --platform web --output-dir dist
then upload the contents of `dist` (or a zip of it) with Pages > Create > Direct Upload.
The API address can also be changed in the app under Notebook > Settings.

No logins or keys are stored in this project.
