# deSypher app

The React Native / Expo SDK 54 source powers the hosted website through react-native-web. It also includes native iOS and Android targets, but no store build or physical-device validation is claimed.

The app calls the Python API in the repository root. Statistical calculations are performed by the Python backend, not reimplemented in JavaScript.

## Development

Start the API from the repository root:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements-web.txt
HOST=0.0.0.0 python server.py
```

Then start the web app:

```bash
cd mobile
npm ci
EXPO_PUBLIC_API=http://localhost:8000 npx expo start --web
```

For native development, use `npx expo start` and a development client compatible with the pinned SDK. Check the current Expo documentation for supported clients and builds. A physical device must be able to reach the API: use a reachable host address rather than `localhost`. The API address can also be changed in Notebook settings. Local HTTP, file pickers, sharing, haptics and embedded WebViews need testing on the intended device.

## Production web export

```bash
EXPO_PUBLIC_API=https://desypher-api.onrender.com npx expo export --platform web --output-dir dist --clear
```

This export was rebuilt on 15 November 2026 and its JavaScript bundle matched the hosted site byte-for-byte. The root `build-web.sh` adds the website's social metadata. Generated `dist`, `.expo` caches and `node_modules` are not committed.

## Interface

The app includes investigations, charts, comparisons, greenness checks and a notebook. Globe, imagery and Earth lounge views use the backend's web renderer where needed. Native source availability is not a claim that every flow has been tested on a physical iPhone or Android device.

## Imagery

Bundled Earth textures use NASA Earth Observatory / Blue Marble imagery. Live NASA GIBS imagery and other map sources require internet access. Follow the providers' attribution and usage terms when reusing assets.
