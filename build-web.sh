#!/bin/sh
# Build the deSypher website (Expo web export) for Cloudflare Pages direct upload.
set -e
cd "$(dirname "$0")/mobile"
EXPO_PUBLIC_API=https://desypher-api.onrender.com npx expo export --platform web --output-dir dist
python3 - <<'PY'
import re
p = 'dist/index.html'
s = open(p).read()
meta = '''    <meta name="description" content="deSypher turns NASA Earth data into trend investigations: pick a place and a measurement, and three statistical tests weigh the evidence for a trend against chance variation." />
    <meta name="theme-color" content="#000000" />
    <meta property="og:title" content="deSypher - Earth system trend detective" />
    <meta property="og:description" content="Pick any place on Earth and a NASA measurement; three statistical tests show whether the record really changes there, in plain language." />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="https://desypher.pages.dev/" />
    <meta property="og:image" content="https://desypher.pages.dev/og-image.jpg" />
    <meta name="twitter:card" content="summary_large_image" />
'''
s = s.replace('<title>deSypher</title>', '<title>deSypher · Earth system trend detective</title>')
s = s.replace('</head>', meta + '  </head>')
open(p, 'w').write(s)
print('meta injected into', p)
PY
echo BUILD OK
