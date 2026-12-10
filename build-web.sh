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
# Performance: let the browser open its connection to the API and the globe frames early.
python3 - <<'PY3'
p = 'dist/index.html'
s = open(p).read()
hints = ('    <link rel="preconnect" href="https://desypher-api.onrender.com" crossorigin />\n'
         '    <link rel="dns-prefetch" href="https://desypher-api.onrender.com" />\n')
anchor = '    <meta charset="utf-8" />\n'
if 'preconnect' not in s and anchor in s:
    open(p, 'w').write(s.replace(anchor, anchor + hints, 1))
    print('preconnect hints added')
PY3

# Performance: the JS bundle and the font/image assets are content-hashed, so cache them for good.
cat > dist/_headers <<'HEADERS'
/_expo/static/*
  Cache-Control: public, max-age=31536000, immutable
/assets/*
  Cache-Control: public, max-age=31536000, immutable
/index.html
  Cache-Control: public, max-age=0, must-revalidate
HEADERS

# Cloudflare's uploader skips any path containing node_modules, and Expo puts the web fonts
# under assets/node_modules/. Move them to assets/fonts/ so they ship, rewrite the bundle's
# references, and give the changed bundle a fresh content hash.
python3 - <<'PY4'
import hashlib, os, glob, re, shutil
src = 'dist/assets/node_modules'
if os.path.isdir(src):
    shutil.move(src, 'dist/assets/fonts')
    for p in glob.glob('dist/_expo/static/js/web/*.js'):
        s = open(p).read()
        open(p, 'w').write(s.replace('assets/node_modules/', 'assets/fonts/'))
    p = glob.glob('dist/_expo/static/js/web/index-*.js')[0]
    h = hashlib.sha256(open(p, 'rb').read()).hexdigest()[:32]
    new = os.path.join(os.path.dirname(p), 'index-%s.js' % h)
    os.rename(p, new)
    idx = 'dist/index.html'
    s = open(idx).read()
    open(idx, 'w').write(re.sub(r'/_expo/static/js/web/index-[a-f0-9]+\.js', '/_expo/static/js/web/' + os.path.basename(new), s))
    print('fonts moved to assets/fonts, bundle ->', os.path.basename(new))
PY4

echo BUILD OK
