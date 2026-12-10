#!/bin/sh
# Build the deSypher website (Expo web export) for Cloudflare Pages direct upload.
set -e
cd "$(dirname "$0")/mobile"
EXPO_PUBLIC_API=https://desypher-api.onrender.com npx expo export --platform web --output-dir dist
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
