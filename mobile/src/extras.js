// extras.js - before/after satellite slider, second-source check, plain-language meaning card, evidence card export, space arcade, ambient music.
import React, { useEffect, useRef, useState, useCallback } from 'react';
import { View, Text, Image, Platform, Pressable, PanResponder, Share, useWindowDimensions } from 'react-native';
import Svg, { Circle, Rect, Polygon, Line, Text as SvgText } from 'react-native-svg';
import { C, F, g3, sg3, units, confLabel, tidy } from './theme';
import { api } from './api';
import { Eyebrow, H2, P, Mono, Card, Btn, Chip, Note } from './ui';
import { AnnualChart } from './charts';

const pad = { paddingHorizontal: 0 };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/* ---------- before / after satellite slider (NASA GIBS MODIS Terra true colour, public WMTS) ---------- */
const Z = 8;
function tileFor(lat, lon) {
  const n = Math.pow(2, Z), la = Math.max(-85, Math.min(85, lat)) * Math.PI / 180;
  const fx = ((lon + 180) / 360) * n, fy = ((1 - Math.log(Math.tan(la) + 1 / Math.cos(la)) / Math.PI) / 2) * n;
  const x = Math.floor(fx), y = Math.floor(fy);
  return { x: ((x % n) + n) % n, y, px: fx - x, py: fy - y };
}
const iso = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const daysIn = (y, m) => new Date(y, m, 0).getDate();
const gibsUrl = (date, t) => `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/${date}/GoogleMapsCompatible_Level9/${Z}/${t.y}/${t.x}.jpg`;

export function Look({ params, R }) {
  const lastY = (R && R.query && R.query.y1) || new Date().getFullYear() - 1;
  const [mo, setMo] = useState((params && params.lat < 0) ? 1 : 7), [yA, setYA] = useState(2002), [yB, setYB] = useState(lastY), [dA, setDA] = useState(15), [dB, setDB] = useState(15);
  const [w, setW] = useState(320), [pos, setPos] = useState(0.5), [errs, setErrs] = useState({});
  const years = []; for (let y = 2001; y <= lastY; y += 1) years.push(y);
  const t = tileFor(params.lat, params.lon), H = Math.round(w * 0.9);
  const dateA = iso(yA, mo, Math.min(dA, daysIn(yA, mo))), dateB = iso(yB, mo, Math.min(dB, daysIn(yB, mo)));
  const posRef = useRef(0.5); const wRef = useRef(320); wRef.current = w;
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => { const p = Math.max(0, Math.min(1, e.nativeEvent.locationX / wRef.current)); posRef.current = p; setPos(p); },
    onPanResponderMove: (e) => { const p = Math.max(0, Math.min(1, e.nativeEvent.locationX / wRef.current)); posRef.current = p; setPos(p); },
  })).current;
  const stepper = (d, set, y) => (<View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
    <Pressable onPress={() => set(Math.max(1, d - 1))} style={{ padding: 6 }}><Text style={{ color: C.ink, fontSize: 18 }}>◀</Text></Pressable>
    <Mono>day {Math.min(d, daysIn(y, mo))}</Mono>
    <Pressable onPress={() => set(Math.min(daysIn(y, mo), d + 1))} style={{ padding: 6 }}><Text style={{ color: C.ink, fontSize: 18 }}>▶</Text></Pressable></View>);
  const dot = { position: 'absolute', left: t.px * w - 7, top: t.py * H - 7, width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: C.amber, backgroundColor: 'rgba(255,196,107,.25)' };
  return (<View onLayout={(e) => setW(Math.max(200, Math.round(e.nativeEvent.layout.width)))}>
    <H2>Before and after</H2>
    <P dim style={{ marginTop: 4, marginBottom: 10, fontSize: 13.5 }}>Drag across the picture. Left is {dateA}, right is {dateB}. Daily NASA satellite photos from MODIS (Terra), about 156 km wide here. The dot marks your point.</P>
    <View {...pan.panHandlers} style={{ width: w, height: H, backgroundColor: '#000', borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: C.line }}>
      <Image source={{ uri: gibsUrl(dateB, t) }} style={{ position: 'absolute', width: w, height: H }} resizeMode="cover" onError={() => setErrs((e) => ({ ...e, B: 1 }))} onLoad={() => setErrs((e) => ({ ...e, B: 0 }))} pointerEvents="none" />
      <View style={{ position: 'absolute', left: 0, top: 0, width: w * pos, height: H, overflow: 'hidden' }} pointerEvents="none">
        <Image source={{ uri: gibsUrl(dateA, t) }} style={{ width: w, height: H }} resizeMode="cover" onError={() => setErrs((e) => ({ ...e, A: 1 }))} onLoad={() => setErrs((e) => ({ ...e, A: 0 }))} />
      </View>
      <View pointerEvents="none" style={dot} />
      <View pointerEvents="none" style={{ position: 'absolute', left: w * pos - 1, top: 0, width: 2, height: H, backgroundColor: C.ink }} />
      <View pointerEvents="none" style={{ position: 'absolute', left: w * pos - 15, top: H / 2 - 15, width: 30, height: 30, borderRadius: 15, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#000', fontSize: 14 }}>↔</Text></View>
      <View pointerEvents="none" style={{ position: 'absolute', left: 8, top: 8, backgroundColor: 'rgba(0,0,0,.6)', borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 }}><Mono style={{ color: C.ink }}>{dateA}</Mono></View>
      <View pointerEvents="none" style={{ position: 'absolute', right: 8, top: 8, backgroundColor: 'rgba(0,0,0,.6)', borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 }}><Mono style={{ color: C.ink }}>{dateB}</Mono></View>
    </View>
    {(errs.A || errs.B) ? <Note tone="warn">One of the two pictures did not load. Try another day with the arrows or another year.</Note> : null}
    <Mono style={{ marginTop: 12, marginBottom: 6 }}>MONTH (SAME FOR BOTH PICTURES)</Mono>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{MONTHS.map((m, i) => <Chip key={m} on={mo === i + 1} onPress={() => setMo(i + 1)}>{m}</Chip>)}</View>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
      <View><Mono style={{ marginBottom: 4 }}>LEFT YEAR</Mono>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Pressable onPress={() => setYA(Math.max(2001, yA - 1))} style={{ padding: 6 }}><Text style={{ color: C.ink, fontSize: 18 }}>◀</Text></Pressable><Text style={{ color: C.ink, fontFamily: F.mono, fontSize: 15 }}>{yA}</Text><Pressable onPress={() => setYA(Math.min(lastY, yA + 1))} style={{ padding: 6 }}><Text style={{ color: C.ink, fontSize: 18 }}>▶</Text></Pressable></View>{stepper(dA, setDA, yA)}</View>
      <View><Mono style={{ marginBottom: 4 }}>RIGHT YEAR</Mono>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Pressable onPress={() => setYB(Math.max(2001, yB - 1))} style={{ padding: 6 }}><Text style={{ color: C.ink, fontSize: 18 }}>◀</Text></Pressable><Text style={{ color: C.ink, fontFamily: F.mono, fontSize: 15 }}>{yB}</Text><Pressable onPress={() => setYB(Math.min(lastY, yB + 1))} style={{ padding: 6 }}><Text style={{ color: C.ink, fontSize: 18 }}>▶</Text></Pressable></View>{stepper(dB, setDB, yB)}</View>
    </View>
    <Note>These are single-day photos, so clouds, haze, smoke and the season can change how a place looks from one day to the next. They are a picture to look at next to the trend, not proof of it. The trend numbers come from NASA POWER, not from these images. Imagery: NASA GIBS / MODIS (Terra). If a day shows a gap or stripe, step to another day.</Note>
  </View>);
}

/* ---------- second-source check ---------- */
export function Check({ params, R }) {
  const [d, setD] = useState(null), [err, setErr] = useState('');
  useEffect(() => {
    setD(null); setErr('');
    api('crosscheck', { lat: params.lat, lon: params.lon, code: params.code, y0: R.query.y0, y1: R.query.y1, scope: params.scope, half: params.scope === 'region' ? (params.half || 2) : undefined }).then(setD).catch((e) => setErr(e.message));
  }, [params, R]);
  const u = units(R.units);
  if (err) return <View><H2>Second-source check</H2><Note tone="warn">{err}</Note></View>;
  if (!d) return <View><H2>Second-source check</H2><P dim style={{ marginTop: 8 }}>Running the same tests on a second dataset (ECMWF ERA5). This can take 10 to 30 seconds…</P></View>;
  if (!d.available) return <View><H2>Second-source check</H2><Note>{d.reason}</Note></View>;
  const v = d.verdict; const sameDir = d.nasa && d.second && Math.sign(d.nasa.per_decade) === Math.sign(d.second.per_decade); const dirWord = d.nasa && d.nasa.per_decade > 0 ? 'upward' : 'downward';
  return (<View>
    <H2>Second-source check</H2>
    <P dim style={{ marginTop: 4, marginBottom: 10, fontSize: 13.5 }}>Same trend tests, different data: ECMWF ERA5 reanalysis (via Open-Meteo) instead of NASA POWER.</P>
    {d.nasa ? (<Card style={{ borderColor: v === 'consistent' ? C.ok : C.amber }}>
      <Eyebrow style={{ color: C.dim, fontSize: 10 }}>Result</Eyebrow>
      <Text style={{ color: v === 'consistent' ? C.ok : C.amber, fontFamily: F.serif, fontSize: 28, marginTop: 6 }}>{v === 'consistent' ? 'The two sources agree' : v === 'differs' ? (sameDir ? 'Same direction, different size' : 'The two sources disagree') : 'Mixed'}</Text>
      <P style={{ marginTop: 6, fontSize: 14, lineHeight: 21 }}>{v === 'consistent' ? 'Both give the same direction and their 95% ranges overlap.' : v === 'differs' ? (sameDir ? `Both datasets show an ${dirWord} trend, but the 95% ranges do not overlap. The direction agrees; the size of the trend depends on which dataset you use, so treat it as uncertain.` : 'The datasets point in opposite directions and the 95% ranges do not overlap. Treat the trend as unresolved.') : 'The ranges overlap but the signs differ, so the direction is not settled.'}</P></Card>) : null}
    <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
      {d.nasa ? <Card style={{ flex: 1 }}><Mono style={{ fontSize: 9 }}>NASA POWER</Mono><Text style={{ color: C.acc, fontFamily: F.serif, fontSize: 26, marginTop: 4 }}>{sg3(d.nasa.per_decade)}</Text><Mono>{u}/decade</Mono><Mono style={{ marginTop: 4 }}>{sg3(d.nasa.lo)} to {sg3(d.nasa.hi)}</Mono></Card> : null}
      <Card style={{ flex: 1 }}><Mono style={{ fontSize: 9 }}>ERA5</Mono><Text style={{ color: C.acc, fontFamily: F.serif, fontSize: 26, marginTop: 4 }}>{sg3(d.second.per_decade)}</Text><Mono>{u}/decade</Mono><Mono style={{ marginTop: 4 }}>{sg3(d.second.lo)} to {sg3(d.second.hi)}</Mono><Mono style={{ marginTop: 4 }}>{d.second.n_significant}/3 tests</Mono></Card>
    </View>
    {d.nasa ? <Card style={{ marginTop: 10, padding: 10 }}><Mono style={{ marginBottom: 6 }}>ANNUAL MEANS · NASA POWER</Mono><AnnualChart years={d.nasa.years} values={d.nasa.values} perDecade={d.nasa.per_decade} /></Card> : null}
    <Card style={{ marginTop: 10, padding: 10 }}><Mono style={{ marginBottom: 6 }}>ANNUAL MEANS · ERA5</Mono><AnnualChart years={d.second.years} values={d.second.values} perDecade={d.second.per_decade} /></Card>
    <Note>{d.independence} {d.note} Different grids and models can differ in level, so compare the trend (the slope), not the raw values. Data: {d.source}. Open-Meteo asks for attribution (https://open-meteo.com).</Note>
  </View>);
}


/* ---------- additional dataset: Microsoft Planetary Computer, MODIS NDVI (vegetation greenness) ---------- */
export function Greenness({ params, R }) {
  const [d, setD] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [go, setGo] = useState(false);
  useEffect(() => { setD(null); setErr(''); setGo(false); setBusy(false); }, [params, R]);
  const run = () => {
    setGo(true); setBusy(true); setErr('');
    api('pc/ndvi', { lat: params.lat, lon: params.lon, y0: Math.max(2001, R.query.y0), y1: R.query.y1 }).then((x) => { setD(x); setBusy(false); }).catch((e) => { setErr(e.message); setBusy(false); });
  };
  return (<View>
    <H2>Vegetation greenness</H2>
    <P dim style={{ marginTop: 4, marginBottom: 10, fontSize: 13.5 }}>An additional dataset, separate from NASA POWER: MODIS satellite NDVI from the Microsoft Planetary Computer. It measures how green the land is. It is not a replacement for the climate measurement you chose and is not directly comparable with it.</P>
    {!go ? (<View><Btn onPress={run}>Load greenness for this place</Btn><Mono style={{ marginTop: 8 }}>Takes 20 to 40 seconds. Reads one 250 m pixel per month, 2001 to {R.query.y1}.</Mono></View>) : null}
    {busy ? <P dim style={{ marginTop: 8 }}>Reading monthly satellite composites from the Planetary Computer…</P> : null}
    {err ? <Note tone="warn">{err}</Note> : null}
    {d ? (<View>
      <Card style={{ borderColor: d.significant ? C.ok : C.amber }}>
        <Eyebrow style={{ color: C.dim, fontSize: 10 }}>Result · MODIS Terra NDVI, {d.y0}-{d.y1}</Eyebrow>
        <Text style={{ color: d.significant ? C.ok : C.amber, fontFamily: F.serif, fontSize: 26, marginTop: 6 }}>{sg3(d.per_decade)} NDVI / decade</Text>
        <Mono style={{ marginTop: 4 }}>95% range {sg3(d.lo)} to {sg3(d.hi)} · {d.n_years} usable years</Mono>
        <P style={{ marginTop: 8, fontSize: 14, lineHeight: 21 }}>{d.verdict}</P>
      </Card>
      <Card style={{ marginTop: 10, padding: 10 }}><Mono style={{ marginBottom: 6 }}>ANNUAL NDVI ANOMALY (vs. each month's average) · MODIS via Planetary Computer</Mono><AnnualChart years={d.annual.years} values={d.annual.values} perDecade={d.per_decade} /></Card>
      <Note>Source: {d.dataset.name}. {d.dataset.provider}. {d.dataset.access} {d.dataset.source_url}</Note>
      <Note>How it was made: {d.method} Used {d.n_used} of {d.n_samples} monthly readings; {d.dropped.unreliable} were dropped as cloudy or snow/ice{d.dropped.error ? ` and ${d.dropped.error} failed to load` : ''}. Second check (seasonal Mann-Kendall): {sg3(d.seasonal.per_decade)} per decade, 95% range {sg3(d.seasonal.lo)} to {sg3(d.seasonal.hi)}.</Note>
      <Note tone="warn">{d.caveats.join(' ')}</Note>
    </View>) : null}
  </View>);
}

/* ---------- plain-language meaning card ---------- */
export function Meaning({ R, res, params }) {
  const u = units(R.units), lo = res.per_decade_lo, hi = res.per_decade_hi, crosses = lo <= 0 && hi >= 0;
  const dir = res.per_decade > 0 ? 'upward' : res.per_decade < 0 ? 'downward' : 'flat';
  const lines = [];
  lines.push(`The best estimate is ${sg3(res.per_decade)} ${u} per decade, which adds up to about ${sg3(res.total_change)} ${u} over ${Math.round(res.span_years)} years.`);
  lines.push(crosses ? `The 95% range runs from ${sg3(lo)} to ${sg3(hi)} and includes zero, so the data cannot rule out "no change".` : `The 95% range runs from ${sg3(lo)} to ${sg3(hi)} and stays on one side of zero, so the ${dir} direction is fairly clear.`);
  lines.push(`${res.n_significant} of 3 tests found a trend that is unlikely to be chance alone. They use the same data, so this is a robustness check, not three separate confirmations.`);
  return (<Card style={{ marginTop: 10 }}>
    <Eyebrow style={{ color: C.dim, fontSize: 10 }}>What this means</Eyebrow>
    {lines.map((l, i) => <P key={i} style={{ marginTop: 6, fontSize: 14, lineHeight: 21 }}>{l}</P>)}
    <Eyebrow style={{ color: C.dim, fontSize: 10, marginTop: 12 }}>What it does not tell you</Eyebrow>
    <P style={{ marginTop: 6, fontSize: 13.5, lineHeight: 20 }}>It does not say why the change happened, and a trend in a coarse 0.5° NASA grid cell is not the same as what you would measure at one street or farm. {params.scope === 'region' ? 'The area result is a plain average of grid cells, which gives high-latitude cells extra weight.' : ''}</P>
  </Card>);
}

/* ---------- evidence card export ---------- */
function cardText(R, res, params) {
  const u = units(R.units);
  return `DESYPHER evidence card\n${params.name || R.where || ''} (${params.lat.toFixed(2)}, ${params.lon.toFixed(2)})\n${R.name}, ${R.query.y0}-${R.query.y1}\nRate: ${sg3(res.per_decade)} ${u}/decade (95% range ${sg3(res.per_decade_lo)} to ${sg3(res.per_decade_hi)})\nTest agreement: ${res.n_significant}/3 (${confLabel(res.confidence)})\nData: NASA POWER, monthly, seasonally adjusted. Tests: Mann-Kendall + Sen, seasonal Mann-Kendall, AR(1) regression. Agreement is a robustness check, not independent proof; correlation is not causation.`;
}
function drawCard(R, res, params) {
  const W = 1080, Hh = 1350, c = document.createElement('canvas'); c.width = W; c.height = Hh; const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, W, Hh);
  const grad = g.createLinearGradient(0, 0, W, 0); grad.addColorStop(0, '#3a5bff'); grad.addColorStop(0.7, '#b04aff'); grad.addColorStop(1, '#ff9a4d'); g.fillStyle = grad; g.fillRect(0, 0, W, 6);
  const u = units(R.units);
  g.fillStyle = '#f6f1e7'; g.font = '600 30px sans-serif'; g.fillText('D E S Y P H E R', 60, 90);
  g.fillStyle = '#7c7971'; g.font = '24px monospace'; g.fillText('EARTH SYSTEM TREND DETECTIVE · EVIDENCE CARD', 60, 130);
  g.fillStyle = '#f6f1e7'; g.font = '500 64px serif'; const title = (params.name || R.where || 'Selected place'); g.fillText(title.slice(0, 30), 60, 230);
  g.fillStyle = '#b4b0a7'; g.font = '30px sans-serif'; g.fillText(`${R.name} · ${params.lat.toFixed(2)}°, ${params.lon.toFixed(2)}° · ${R.query.y0}-${R.query.y1}`, 60, 285);
  g.fillStyle = '#ffc46b'; g.font = '500 120px serif'; g.fillText(`${sg3(res.per_decade)}`, 60, 440);
  g.fillStyle = '#b4b0a7'; g.font = '30px monospace'; g.fillText(`${u} per decade · 95% range ${sg3(res.per_decade_lo)} to ${sg3(res.per_decade_hi)}`, 60, 490);
  g.fillStyle = '#f6f1e7'; g.font = '500 44px serif'; g.fillText(`Test agreement ${res.n_significant} / 3 · ${confLabel(res.confidence)}`, 60, 570);
  // annual chart
  const A = R.annual, ys = A.years, vs = A.values, ok = vs.map((v, i) => [ys[i], v]).filter((p) => p[1] != null);
  const x0 = 60, y0 = 650, cw = 960, ch = 360; g.strokeStyle = 'rgba(255,255,255,.15)'; g.strokeRect(x0, y0, cw, ch);
  const mn = Math.min(...ok.map((p) => p[1])), mx = Math.max(...ok.map((p) => p[1])), ymin = ys[0], ymax = ys[ys.length - 1];
  const X = (y) => x0 + ((y - ymin) / Math.max(1, ymax - ymin)) * cw, Y = (v) => y0 + ch - 20 - ((v - mn) / Math.max(1e-9, mx - mn)) * (ch - 40);
  g.strokeStyle = '#f6f1e7'; g.lineWidth = 3; g.beginPath(); ok.forEach((p, i) => (i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1])))); g.stroke();
  const mean = ok.reduce((a, p) => a + p[1], 0) / ok.length, mid = (ymin + ymax) / 2; g.strokeStyle = '#ffc46b'; g.setLineDash([12, 8]); g.beginPath(); g.moveTo(X(ymin), Y(mean + (res.per_decade / 10) * (ymin - mid))); g.lineTo(X(ymax), Y(mean + (res.per_decade / 10) * (ymax - mid))); g.stroke(); g.setLineDash([]);
  g.fillStyle = '#7c7971'; g.font = '22px monospace'; g.fillText(`${ymin}`, x0, y0 + ch + 30); g.fillText(`${ymax}`, x0 + cw - 60, y0 + ch + 30); g.fillText('Annual means (solid) and Sen slope (dashed)', x0 + 260, y0 + ch + 30);
  g.fillStyle = '#b4b0a7'; g.font = '26px sans-serif';
  const notes = ['Data: NASA POWER, monthly, seasonally adjusted. Coarse 0.5° grid.', 'Tests: Mann-Kendall + Sen slope, seasonal Mann-Kendall, AR(1) regression.', 'Agreement is a robustness check on one dataset, not independent proof.', 'A trend is not an explanation: correlation is not causation.'];
  notes.forEach((t, i) => g.fillText(t, 60, 1110 + i * 40));
  g.fillStyle = '#7c7971'; g.font = '22px monospace'; g.fillText('desypher.pages.dev · independent project, not affiliated with NASA', 60, 1300);
  return c;
}
export function ShareButton({ R, res, params }) {
  const [msg, setMsg] = useState('');
  const go = async () => {
    try {
      if (Platform.OS === 'web') {
        const c = drawCard(R, res, params); const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = `desypher-evidence-${(params.name || 'place').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`; document.body.appendChild(a); a.click(); a.remove(); setMsg('Saved as an image to your downloads.');
      } else { await Share.share({ message: cardText(R, res, params) }); }
    } catch (e) { setMsg('Could not export: ' + (e.message || e)); }
  };
  return (<View style={{ marginTop: 10 }}><Btn ghost onPress={go}>{Platform.OS === 'web' ? 'Download evidence card (PNG)' : 'Share evidence card'}</Btn>{msg ? <Mono style={{ marginTop: 6 }}>{msg}</Mono> : null}</View>);
}

/* ---------- shareable verdict link: carries the investigation parameters in the URL hash ---------- */
export function shareUrl(params, R) {
  const q = new URLSearchParams();
  q.set('lat', params.lat); q.set('lon', params.lon); q.set('code', params.code);
  const y0 = (R && R.query && R.query.y0) || params.y0, y1 = (R && R.query && R.query.y1) || params.y1;
  if (y0) q.set('y0', y0); if (y1) q.set('y1', y1);
  if (params.name) q.set('name', params.name);
  if (params.scope === 'region') { q.set('scope', 'region'); q.set('half', params.half || 2); q.set('step', params.step || 1); }
  const base = (typeof window !== 'undefined' && window.location) ? `${window.location.origin}${window.location.pathname}` : 'https://desypher.pages.dev/';
  return `${base}#/r?${q.toString()}`;
}
export function ShareLink({ params, R }) {
  const [msg, setMsg] = useState('');
  const go = async () => {
    const url = shareUrl(params, R);
    try {
      if (Platform.OS === 'web') {
        let ok = false;
        try { await navigator.clipboard.writeText(url); ok = true; } catch (e) {
          try { const ta = document.createElement('textarea'); ta.value = url; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); ok = true; } catch (e2) {}
        }
        setMsg(ok ? 'Link copied. It opens this exact investigation.' : 'Copy failed - long-press the address bar after opening the link: ' + url);
      } else { await Share.share({ message: url }); }
    } catch (e) { setMsg('Could not share: ' + (e.message || e)); }
  };
  return (<View style={{ marginTop: 10 }}>
    <Btn ghost onPress={go}>{Platform.OS === 'web' ? 'Copy share link' : 'Share link'}</Btn>
    {msg ? <Mono style={{ marginTop: 6 }}>{msg}</Mono> : null}
    <Mono style={{ marginTop: 6 }}>The link carries the place, measurement and years, not a saved copy, so it opens a fresh run on current data.</Mono>
  </View>);
}

/* ---------- sonification: hear the trend line you just generated (web, Web Audio) ---------- */
let sonCtx = null, sonNodes = [], sonTimer = null;
function stopSonify(setters) {
  if (sonTimer) { clearInterval(sonTimer); sonTimer = null; }
  sonNodes.forEach((n) => { try { n.stop(); } catch (e) {} try { n.disconnect(); } catch (e) {} });
  sonNodes = [];
  if (setters) { setters.setPlaying(false); setters.setProg(0); setters.setYear(null); }
}
export function Sonify({ R }) {
  const [playing, setPlaying] = useState(false), [prog, setProg] = useState(0), [year, setYear] = useState(null);
  const A = R && R.annual;
  useEffect(() => () => stopSonify(), []);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const h = () => stopSonify({ setPlaying, setProg, setYear });
    window.addEventListener('desypher-ambient-start', h); window.addEventListener('desypher-jukebox-start', h);
    return () => { window.removeEventListener('desypher-ambient-start', h); window.removeEventListener('desypher-jukebox-start', h); };
  }, []);
  if (!A || !A.years || !A.values) return null;
  if (Platform.OS !== 'web') return (<Card style={{ marginTop: 10 }}><Eyebrow style={{ color: C.dim, fontSize: 10 }}>Hear this trend</Eyebrow><P style={{ marginTop: 6, fontSize: 13.5 }}>Sonification plays in the web version of deSypher.</P></Card>);
  const pairs = A.years.map((y, i) => [y, A.values[i]]);
  const vals = pairs.filter((p) => p[1] != null).map((p) => p[1]);
  if (!vals.length) return null;
  const mn = Math.min(...vals), mx = Math.max(...vals);
  const STEP = 0.16;
  const play = () => {
    stopSonify({ setPlaying, setProg, setYear });
    try { window.dispatchEvent(new Event('desypher-jukebox-start')); } catch (e) {}
    const ACtor = window.AudioContext || window.webkitAudioContext; if (!ACtor) return;
    sonCtx = sonCtx || new ACtor(); sonCtx.resume && sonCtx.resume();
    const ctx = sonCtx, t0 = ctx.currentTime + 0.08;
    const master = ctx.createGain(); master.gain.value = 0.5;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
    master.connect(lp); lp.connect(ctx.destination);
    pairs.forEach(([y, v], i) => {
      if (v == null) return; // a gap in the record stays silent
      const t = mx > mn ? (v - mn) / (mx - mn) : 0.5;
      const f = 220 * Math.pow(2, 2 * t); // two octaves, lowest to highest year value
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
      const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = f; o2.detune.value = 4;
      const g = ctx.createGain(); const a = t0 + i * STEP;
      g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(0.5, a + 0.02); g.gain.setValueAtTime(0.5, a + STEP - 0.05); g.gain.linearRampToValueAtTime(0, a + STEP + 0.06);
      const g2 = ctx.createGain(); g2.gain.value = 0.25;
      o.connect(g); o2.connect(g2); g2.connect(g); g.connect(master);
      o.start(a); o.stop(a + STEP + 0.1); o2.start(a); o2.stop(a + STEP + 0.1);
      sonNodes.push(o, o2, g, g2);
    });
    const total = pairs.length * STEP;
    sonNodes.push(master, lp);
    setPlaying(true); setProg(0); setYear(pairs[0][0]);
    sonTimer = setInterval(() => {
      const el = ctx.currentTime - t0, k = el / total;
      if (k >= 1) { stopSonify({ setPlaying, setProg, setYear }); return; }
      setProg(k); setYear(pairs[Math.min(pairs.length - 1, Math.floor(el / STEP))][0]);
    }, 80);
  };
  const u = units(R.units);
  return (<Card style={{ marginTop: 10 }}>
    <Eyebrow style={{ color: C.dim, fontSize: 10 }}>Hear this trend</Eyebrow>
    <P style={{ marginTop: 6, fontSize: 13.5, lineHeight: 20 }}>One note per year, {A.years[0]} to {A.years[A.years.length - 1]}. Pitch follows the annual mean {R.name ? `(${R.name.toLowerCase()})` : 'value'}: the lowest year of the record sounds lowest, the highest sounds highest. A rising melody is an upward trend; a flat or wandering one is not. Missing years stay silent. It is the same data as the chart above, for ears instead of eyes.</P>
    <View style={{ height: 4, backgroundColor: C.line, borderRadius: 2, marginTop: 12, overflow: 'hidden' }}><View style={{ height: 4, width: `${Math.min(100, prog * 100)}%`, backgroundColor: C.acc }} /></View>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 5 }}><Mono>{playing && year ? String(year) : ''}</Mono><Mono>{g3(mn)} to {g3(mx)} {u}</Mono></View>
    <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
      <Btn ghost small onPress={play} accessibilityLabel="Play the trend as sound">{playing ? 'Replay' : 'Play the trend'}</Btn>
      {playing ? <Btn ghost small onPress={() => stopSonify({ setPlaying, setProg, setYear })}>Stop</Btn> : null}
    </View>
  </Card>);
}

/* ---------- ambient music: original, generated in the browser (Web Audio). Not an Interstellar track. ---------- */
let AC = null, master = null, started = false, timers = [];
function startDrone() {
  if (Platform.OS !== 'web' || started) return; const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  AC = AC || new A(); started = true; AC.resume && AC.resume(); AC.onstatechange = () => { if (AC && AC.state === 'suspended' && started) AC.resume().catch(() => {}); };
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
  const comp = AC.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4; comp.connect(AC.destination);
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let out = comp;
  if (ios && AC.createMediaStreamDestination) { try { const md = AC.createMediaStreamDestination(); comp.disconnect(); comp.connect(md); const el = document.createElement('audio'); el.setAttribute('playsinline', ''); el.srcObject = md.stream; el.style.display = 'none'; document.body.appendChild(el); el.play().catch(() => {}); AC._el = el; } catch (e) { comp.connect(AC.destination); } }
  master = AC.createGain(); master.gain.value = 0; master.connect(out);
  try { window.dispatchEvent(new Event('desypher-ambient-start')); } catch (e) {} master.gain.linearRampToValueAtTime(1.0, AC.currentTime + 4);
  const len = AC.sampleRate * 3.5, imp = AC.createBuffer(2, len, AC.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = imp.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
  const rev = AC.createConvolver(); rev.buffer = imp; const wet = AC.createGain(); wet.gain.value = 0.55; rev.connect(wet); wet.connect(master);
  const dry = AC.createGain(); dry.gain.value = 0.6; dry.connect(master);
  const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1600; lp.Q.value = 0.6; lp.connect(dry); lp.connect(rev);
  const lfo = AC.createOscillator(); lfo.frequency.value = 0.045; const lg = AC.createGain(); lg.gain.value = 500; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
  [[73.42, 0.16], [110, 0.12], [146.83, 0.1], [174.61, 0.07], [220, 0.06]].forEach(([f, v], i) => {
    [-5, 4].forEach((det) => { const o = AC.createOscillator(); o.type = i % 2 ? 'sawtooth' : 'triangle'; o.frequency.value = f; o.detune.value = det; const g = AC.createGain(); g.gain.value = v * 0.5; o.connect(g); g.connect(lp); o.start(); });
  });
  const notes = [293.66, 349.23, 440, 523.25, 587.33, 698.46, 880];
  const pluck = () => { if (!AC || !started) return; const f = notes[Math.floor(Math.random() * notes.length)], o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.value = f; const t = AC.currentTime; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.2, t + 0.6); g.gain.exponentialRampToValueAtTime(0.0008, t + 7); o.connect(g); g.connect(rev); g.connect(dry); o.start(t); o.stop(t + 7.5); timers.push(setTimeout(pluck, 2600 + Math.random() * 3800)); };
  timers.push(setTimeout(pluck, 2500));
}
function stopDrone() { timers.forEach(clearTimeout); timers = []; if (AC) { try { master.gain.cancelScheduledValues(AC.currentTime); master.gain.linearRampToValueAtTime(0, AC.currentTime + 0.4); const c = AC; try { if (c._el) { c._el.pause(); c._el.remove(); } } catch (e) {} setTimeout(() => { try { c.close(); } catch (e) {} }, 600); } catch (e) {} } AC = null; started = false; }

export function MusicLayer() {
  const [splash, setSplash] = useState(false), [on, setOn] = useState(false);
  useEffect(() => { if (Platform.OS !== 'web') return; const h = () => { stopDrone(); setOn(false); }; window.addEventListener('desypher-jukebox-start', h); return () => window.removeEventListener('desypher-jukebox-start', h); }, []);
  if (Platform.OS !== 'web') return null;
  const enter = (sound) => { setSplash(false); if (sound) { startDrone(); setOn(true); } };
  const toggle = () => { if (on) { stopDrone(); setOn(false); } else { startDrone(); setOn(true); } };
  return (<>
    {splash ? (<View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 50, backgroundColor: 'rgba(0,0,0,.88)', alignItems: 'center', justifyContent: 'center', padding: 28 }}>
      <Text style={{ color: C.ink, fontFamily: F.serif, fontSize: 40, textAlign: 'center', lineHeight: 44 }}>Enter with sound?</Text>
      <P style={{ textAlign: 'center', marginTop: 12 }}>An original ambient space soundtrack, made live in your browser. You can stop it any time with the button in the corner.</P>
      <View style={{ marginTop: 22, width: 260 }}><Btn onPress={() => enter(true)}>Tap to enter with sound</Btn><View style={{ height: 10 }} /><Btn ghost onPress={() => enter(false)}>Enter silently</Btn></View>
    </View>) : null}
    {!splash ? (<Pressable onPress={toggle} accessibilityLabel={on ? 'Stop music' : 'Play music'} style={{ position: 'absolute', right: 12, top: 12, zIndex: 40, backgroundColor: 'rgba(0,0,0,.6)', borderColor: C.lineHi, borderWidth: 1, borderRadius: 99, paddingVertical: 7, paddingHorizontal: 12 }}><Text style={{ color: C.ink, fontFamily: F.mono, fontSize: 11, letterSpacing: 1 }}>{on ? '■ STOP MUSIC' : '♪ PLAY MUSIC'}</Text></Pressable>) : null}
  </>);
}

/* ---------- space arcade: Comet Courier ---------- */
function PlayNative() {
  const W = 320, H = 440;
  const [, force] = useState(0); const S = useRef({ x: W / 2, items: [], score: 0, lives: 3, t: 0, over: true, best: 0, keys: 0 }).current;
  const loop = useRef(null);
  const reset = () => { Object.assign(S, { x: W / 2, items: [], score: 0, lives: 3, t: 0, over: false, keys: 0 }); if (loop.current) clearInterval(loop.current); loop.current = setInterval(tick, 33); force((n) => n + 1); };
  const tick = () => {
    S.t += 1; S.x = Math.max(18, Math.min(W - 18, S.x + S.keys * 6));
    if (S.t % Math.max(10, 34 - Math.floor(S.t / 120)) === 0) S.items.push({ x: 14 + Math.random() * (W - 28), y: -12, v: 2.4 + Math.random() * 1.6 + S.t / 900, kind: Math.random() < 0.38 ? 'star' : 'rock', r: 9 + Math.random() * 6 });
    S.items.forEach((i) => { i.y += i.v; });
    S.items = S.items.filter((i) => {
      if (Math.abs(i.x - S.x) < i.r + 14 && Math.abs(i.y - (H - 46)) < i.r + 14) { if (i.kind === 'star') S.score += 10; else S.lives -= 1; return false; }
      return i.y < H + 20;
    });
    if (S.lives <= 0) { S.over = true; S.best = Math.max(S.best, S.score); clearInterval(loop.current); loop.current = null; }
    force((n) => n + 1);
  };
  useEffect(() => () => loop.current && clearInterval(loop.current), []);
  const stars = useRef(Array.from({ length: 40 }, () => [Math.random() * W, Math.random() * H, Math.random() * 1.4 + 0.3])).current;
  return (<View style={{ alignItems: 'center', paddingTop: 34 }}>
    <H2>Comet Courier</H2>
    <P dim style={{ marginTop: 4, marginBottom: 10, fontSize: 13.5, textAlign: 'center' }}>A little arcade break, just for fun and not part of the science. Catch the glowing data stars, dodge the rocks. Hold the left or right buttons to steer.</P>
    <View style={{ width: W, height: H, backgroundColor: '#02030a', borderRadius: 14, borderWidth: 1, borderColor: C.line, overflow: 'hidden' }}>
      <Svg width={W} height={H}>
        {stars.map((s, i) => <Circle key={i} cx={s[0]} cy={(s[1] + S.t * s[2]) % H} r={s[2] * 0.8} fill="#f6f1e7" opacity={0.6} />)}
        {S.items.map((i, k) => i.kind === 'star' ? <Circle key={k} cx={i.x} cy={i.y} r={i.r * 0.7} fill="#ffc46b" /> : <Circle key={k} cx={i.x} cy={i.y} r={i.r} fill="#5a5560" stroke="#8d8795" strokeWidth={2} />)}
        <Polygon points={`${S.x},${H - 66} ${S.x - 15},${H - 30} ${S.x},${H - 38} ${S.x + 15},${H - 30}`} fill="#f6f1e7" />
        <SvgText x={10} y={22} fill="#f6f1e7" fontSize={14} fontFamily="monospace">{`SCORE ${S.score}`}</SvgText>
        <SvgText x={W - 10} y={22} fill="#ff9a4d" fontSize={14} fontFamily="monospace" textAnchor="end">{'♥'.repeat(Math.max(0, S.lives))}</SvgText>
        {S.over ? <SvgText x={W / 2} y={H / 2 - 30} fill="#f6f1e7" fontSize={20} fontFamily="monospace" textAnchor="middle">{S.t ? `GAME OVER · ${S.score}` : 'READY?'}</SvgText> : null}
        {S.over && S.best ? <SvgText x={W / 2} y={H / 2} fill="#7c7971" fontSize={13} fontFamily="monospace" textAnchor="middle">{`best ${S.best}`}</SvgText> : null}
      </Svg>
    </View>
    <View style={{ flexDirection: 'row', gap: 10, marginTop: 12, width: W }}>
      <Pressable onPressIn={() => { S.keys = -1; }} onPressOut={() => { S.keys = 0; }} style={{ flex: 1, backgroundColor: C.card2, borderRadius: 14, borderWidth: 1, borderColor: C.line, paddingVertical: 18, alignItems: 'center' }}><Text style={{ color: C.ink, fontSize: 22 }}>◀</Text></Pressable>
      <Pressable onPressIn={() => { S.keys = 1; }} onPressOut={() => { S.keys = 0; }} style={{ flex: 1, backgroundColor: C.card2, borderRadius: 14, borderWidth: 1, borderColor: C.line, paddingVertical: 18, alignItems: 'center' }}><Text style={{ color: C.ink, fontSize: 22 }}>▶</Text></Pressable>
    </View>
    <View style={{ marginTop: 12, width: W }}><Btn onPress={reset}>{S.over ? (S.t ? 'Play again' : 'Start') : 'Restart'}</Btn></View>
    <HearTheSpace />
  </View>);
}


const fmt = (t) => { t = Math.max(0, Math.floor(t || 0)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
/* ---------- Hear the Space: genuine space audio hosted with the site. Each card states how the sound was captured. ---------- */
const SPACE_SOUNDS = [
  { id: 'earth-chorus', place: 'Earth', title: 'Chorus in the radiation belts', kind: 'CONVERTED PLASMA WAVES', src: '/space-sounds/earth-chorus.mp3',
    about: "Plasma waves emitted by electrons spiraling along Earth's magnetic field in the Van Allen belts, picked up by a space instrument and shifted into our hearing range.",
    by: 'University of Iowa Space Audio (NASA data) · CC BY 4.0', page: 'https://space.physics.uiowa.edu/plasma-wave/space-audio/sounds/EarthChorus/EarthChorus.html' },
  { id: 'mars-wind', place: 'Mars', title: 'Wind on another world', kind: 'MICROPHONE RECORDING', src: '/space-sounds/mars-wind.mp3',
    about: 'The real thing: an actual microphone on NASA\u2019s Perseverance rover (SuperCam), recorded Feb 19, 2021, about 18 hours after landing. Muffled, with faint Martian wind.',
    by: 'NASA/JPL-Caltech/LANL/CNES/CNRS/ISAE-Supaero', page: 'https://science.nasa.gov/resource/first-audio-recording-of-sounds-on-mars/' },
  { id: 'jupiter-magnetosphere', place: 'Jupiter', title: 'Inside the magnetosphere', kind: 'CONVERTED PLASMA WAVES', src: '/space-sounds/jupiter-magnetosphere.mp3',
    about: 'Plasma wave signals recorded by Voyager 1 around its closest approach to Jupiter on March 5, 1979, shifted into audio. A 90-second excerpt from a day-long pass.',
    by: 'NASA Voyager 1 PWS · University of Iowa · CC BY 4.0', page: 'https://space.physics.uiowa.edu/plasma-wave/voyager/v1pws_jupiter_flyby.html' },
  { id: 'jupiter-lightning', place: 'Jupiter', title: 'Lightning whistlers', kind: 'CONVERTED PLASMA WAVES', src: '/space-sounds/jupiter-lightning.mp3',
    about: "Whistlers from lightning in Jupiter's atmosphere, traveling along the planet's magnetic field lines. High frequencies arrive first, so each strike falls in pitch.",
    by: 'University of Iowa Space Audio (NASA data) · CC BY 4.0', page: 'https://space.physics.uiowa.edu/plasma-wave/space-audio/sounds/JupiterWhistlers/JovianWhistlers.html' },
  { id: 'saturn-radio', place: 'Saturn', title: 'Kilometric radio emissions', kind: 'CONVERTED RADIO WAVES', src: '/space-sounds/saturn-radio.mp3',
    about: "Intense radio emission from Saturn's auroral regions, detected by the Cassini spacecraft in April 2002 while still 2.5 astronomical units away. 73 seconds here spans 27 minutes.",
    by: 'NASA/JPL Cassini RPWS · University of Iowa · CC BY 4.0', page: 'https://space-audio.org/cassini/SKR1/' },
  { id: 'black-hole-perseus', place: 'Black hole', title: 'The Perseus cluster giant', kind: 'DATA SONIFICATION', src: '/space-sounds/black-hole-perseus.mp3',
    about: 'Real pressure waves sent out by the supermassive black hole at the center of the Perseus galaxy cluster, observed by Chandra in X-rays and resynthesized 57-58 octaves up into hearing range.',
    by: 'NASA/CXC/SAO/K. Arcand · SYSTEM Sounds (M. Russo, A. Santaguida)', page: 'https://chandra.si.edu/sound/perseus.html' },
];
export function HearTheSpace() {
  const { width: vw } = useWindowDimensions();
  const wide = vw >= 760;
  const [cur, setCur] = useState(''), [playing, setPlaying] = useState(false), [pos, setPos] = useState(0), [dur, setDur] = useState(0), [err, setErr] = useState('');
  const au = useRef(null), curRef = useRef('');
  if (Platform.OS !== 'web') return (<View style={{ marginTop: 30, width: '100%', maxWidth: 880, alignSelf: 'center' }}><H2>Hear the Space</H2><Note>Hear the Space plays in the web version.</Note></View>);
  const ensure = () => {
    if (au.current) return au.current;
    const a = new window.Audio(); a.preload = 'none';
    a.ontimeupdate = () => setPos(a.currentTime); a.onloadedmetadata = () => setDur(a.duration);
    a.onplay = () => setPlaying(true); a.onpause = () => setPlaying(false);
    a.onerror = () => { setErr('This sound could not be loaded. Check your connection and try again.'); setPlaying(false); };
    a.onended = () => setPlaying(false);
    au.current = a; return a;
  };
  useEffect(() => {
    const h = () => { au.current && au.current.pause(); };
    window.addEventListener('desypher-ambient-start', h);
    return () => { window.removeEventListener('desypher-ambient-start', h); if (au.current) { au.current.pause(); au.current = null; } };
  }, []);
  const tap2 = (id) => {
    const a = ensure();
    if (curRef.current === id) {
      if (a.paused) { try { window.dispatchEvent(new Event('desypher-jukebox-start')); } catch (e) {} a.play().catch((e) => { if (!e || e.name !== 'AbortError') setErr('Playback was blocked. Tap play again.'); }); } else a.pause();
      return;
    }
    const s = SPACE_SOUNDS.find((x) => x.id === id); if (!s) return;
    curRef.current = id; setCur(id); setErr(''); setPos(0); setDur(0); a.src = s.src;
    try { window.dispatchEvent(new Event('desypher-jukebox-start')); } catch (e) {}
    a.play().catch((e) => { if (!e || e.name !== 'AbortError') setErr('Playback was blocked. Tap play again.'); });
  };
  return (<View style={{ marginTop: 34, width: '100%', maxWidth: 880, alignSelf: 'center' }}>
    <H2>Hear the Space</H2>
    <P dim style={{ marginTop: 4, marginBottom: 14, fontSize: 13.5, maxWidth: 640 }}>Space is almost silent, so these were mostly never sound until someone converted them. The exception is Mars: a real microphone recording. The rest are radio and plasma waves shifted down into hearing range, or telescope data turned into sound. Every card says which. Playing one stops the ambient music, and the other way round.</P>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
      {SPACE_SOUNDS.map((s) => {
        const active = cur === s.id, on = active && playing;
        return (<View key={s.id} style={{ width: wide ? '48.6%' : '100%', flexGrow: 1, backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: active ? C.lineHi : C.line, padding: 16 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Mono style={{ color: C.acc, letterSpacing: 1.6 }}>{s.place.toUpperCase()}</Mono>
            <Text style={{ color: C.dim, fontFamily: F.mono, fontSize: 10, letterSpacing: 1 }}>{s.kind}</Text>
          </View>
          <Text style={{ color: C.ink, fontFamily: F.serif, fontSize: 22, marginTop: 6 }}>{s.title}</Text>
          <P dim style={{ marginTop: 6, fontSize: 13, lineHeight: 19 }}>{s.about}</P>
          <View style={{ height: 4, backgroundColor: C.line, borderRadius: 2, marginTop: 12, overflow: 'hidden' }}><View style={{ height: 4, width: active && dur ? `${Math.min(100, (pos / dur) * 100)}%` : '0%', backgroundColor: C.acc }} /></View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 5 }}><Mono>{active ? fmt(pos) : '0:00'}</Mono><Mono>{active ? fmt(dur) : ''}</Mono></View>
          <View style={{ marginTop: 8 }}><Btn ghost onPress={() => tap2(s.id)}>{on ? 'Pause' : active ? 'Resume' : 'Listen'}</Btn></View>
          <Text style={{ color: C.mute, fontFamily: F.mono, fontSize: 10.5, lineHeight: 16, marginTop: 10 }}>{s.by}{' '}<Text style={{ color: C.acc, textDecorationLine: 'underline' }} onPress={() => window.open(s.page, '_blank')}>source</Text></Text>
        </View>);
      })}
    </View>
    {err ? <Note tone="warn">{err}</Note> : null}
    <Note>Every file is hosted with this site and free to reuse with credit: University of Iowa Space Audio files are CC BY 4.0; NASA and Chandra material carries no copyright assertion and is used with acknowledgement under NASA media guidelines. Files are trimmed and volume-matched for this site.</Note>
  </View>);
}

/* ---------- Comet Courier 2: desktop-sized canvas arcade (web). Not part of the science. ---------- */
function CometWeb() {
  const { width: vw } = useWindowDimensions();
  const land = vw >= 700;
  const W = land ? 880 : 360, H = land ? 500 : 540;
  const cvs = useRef(null), apiRef = useRef({}), sfxRef = useRef(true);
  const [ui, setUi] = useState('ready'), [sfx, setSfx] = useState(true);
  useEffect(() => {
    const c = cvs.current; if (!c) return undefined;
    const DPR = 2; c.width = W * DPR; c.height = H * DPR;
    const ctx = c.getContext('2d'); const R = Math.random;
    let best = 0; try { best = +localStorage.getItem('desypher-comet-best') || 0; } catch (e) { /* storage blocked */ }
    const SERIF = 'Georgia, "Times New Roman", serif', MONO = `${F.mono}, monospace`;
    let ac = null;
    const beep = (f, d, type = 'sine', v = 0.035, slide = 0) => {
      if (!sfxRef.current) return;
      try {
        ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
        const o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime;
        o.type = type; o.frequency.setValueAtTime(f, n); if (slide) o.frequency.linearRampToValueAtTime(Math.max(40, f + slide), n + d);
        g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(0.0001, n + d);
        o.connect(g); g.connect(ac.destination); o.start(n); o.stop(n + d);
      } catch (e) { /* audio unavailable */ }
    };
    const bg = [0, 1, 2].map((l) => Array.from({ length: 34 + l * 8 }, () => ({ x: R() * W, y: R() * H, r: 0.5 + l * 0.45, v: 14 + l * 26 })));
    let S, keys = {}, ptr = null, last = performance.now(), raf = 0;
    const mkRock = (size, x, y, vx) => {
      const r = size === 3 ? 30 : size === 2 ? 19 : 11, n = 9;
      return { size, r, x, y, vx: vx ?? (R() - 0.5) * 50, vy: 0, hp: size, rot: R() * 6, vr: (R() - 0.5) * 2, pts: Array.from({ length: n }, (_, i) => [Math.cos((i / n) * 6.283), Math.sin((i / n) * 6.283), 0.78 + R() * 0.3]), base: 70 + R() * 50, hit: 0 };
    };
    const fresh = (state) => ({ state, t: 0, score: 0, lives: 3, level: 1, combo: 0, comboT: 0, stars: 0, rocksHit: 0, bestCombo: 0,
      x: W / 2, y: H - 70, vx: 0, vy: 0, cd: 0, inv: 0, shield: 0, slow: 0, magnet: 0, rapid: 0, shake: 0, banner: 0, rockT: 1, starT: 0.6,
      bul: [], rocks: [], items: [], pu: [], fx: [], newBest: false });
    S = fresh('ready');
    const setState = (s) => { S.state = s; setUi(s); };
    const boom = (x, y, n, col) => { for (let i = 0; i < n; i++) { const a = R() * 6.283, v = 40 + R() * 160; S.fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 0.4 + R() * 0.5, m: 0.9, col }); } };
    const start = () => { const b = S.newBest; S = fresh('play'); S.newBest = false; setUi('play'); beep(520, 0.15, 'triangle', 0.04, 260); void b; };
    const over = () => { S.state = 'over'; if (S.score > best) { best = S.score; S.newBest = true; try { localStorage.setItem('desypher-comet-best', String(best)); } catch (e) { /* ignore */ } } setUi('over'); beep(200, 0.6, 'sawtooth', 0.04, -140); };
    const pause = () => { if (S.state === 'play') setState('pause'); else if (S.state === 'pause') { last = performance.now(); setState('play'); } };
    const startOrPause = () => { if (S.state === 'ready' || S.state === 'over') start(); else pause(); };
    apiRef.current = { startOrPause };
    const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const dropPU = (x, y) => { const k = R(); const kind = k < 0.3 ? 'S' : k < 0.55 ? 'T' : k < 0.78 ? 'M' : k < 0.92 ? 'R' : 'L'; S.pu.push({ x, y, kind, r: 13, vy: 60 }); };
    const step = (dt) => {
      S.t += dt; S.level = 1 + Math.floor(S.t / 25); if (Math.floor((S.t - dt) / 25) !== Math.floor(S.t / 25)) { S.banner = 2; beep(660, 0.25, 'triangle', 0.035, 200); }
      const sf = S.slow > 0 ? 0.45 : 1;
      const L = keys.ArrowLeft || keys.a, Rt = keys.ArrowRight || keys.d, U = keys.ArrowUp || keys.w, D = keys.ArrowDown || keys.s;
      const sp = 300; let tx = ((Rt ? 1 : 0) - (L ? 1 : 0)) * sp, ty = ((D ? 1 : 0) - (U ? 1 : 0)) * sp;
      if (ptr) { tx = Math.max(-420, Math.min(420, (ptr.x - S.x) * 9)); ty = Math.max(-420, Math.min(420, (ptr.y - 46 - S.y) * 9)); }
      const k = Math.min(1, dt * 12); S.vx += (tx - S.vx) * k; S.vy += (ty - S.vy) * k;
      S.x = Math.max(18, Math.min(W - 18, S.x + S.vx * dt)); S.y = Math.max(30, Math.min(H - 26, S.y + S.vy * dt));
      ['inv', 'shield', 'slow', 'magnet', 'rapid', 'shake', 'banner', 'cd', 'comboT'].forEach((q) => { S[q] = Math.max(0, S[q] - dt); });
      if (S.comboT <= 0 && S.combo) S.combo = 0;
      if ((keys[' '] || ptr) && S.cd <= 0) {
        S.cd = S.rapid > 0 ? 0.11 : 0.24;
        if (S.rapid > 0) { S.bul.push({ x: S.x - 9, y: S.y - 14 }, { x: S.x + 9, y: S.y - 14 }); } else S.bul.push({ x: S.x, y: S.y - 16 });
        beep(880, 0.06, 'square', 0.012, -300);
      }
      const wf = W / 360;
      S.rockT -= dt; if (S.rockT <= 0) { S.rockT = Math.max(0.22, 1.15 - S.level * 0.085) / Math.sqrt(wf) * (0.7 + R() * 0.6); const rk = mkRock(R() < 0.45 ? 3 : R() < 0.6 ? 2 : 1, 20 + R() * (W - 40), -34); rk.vy = rk.base + S.level * 11; S.rocks.push(rk); }
      S.starT -= dt; if (S.starT <= 0) { S.starT = 1.1 / Math.sqrt(wf) * (0.7 + R() * 0.7); const gold = R() < 0.1; S.items.push({ x: 24 + R() * (W - 48), y: -14, r: gold ? 11 : 8, vy: gold ? 150 : 95, gold, ph: R() * 6 }); }
      S.bul.forEach((b) => { b.y -= 640 * dt; }); S.bul = S.bul.filter((b) => b.y > -20);
      S.rocks.forEach((r) => { r.y += r.vy * sf * dt; r.x += r.vx * sf * dt; r.rot += r.vr * dt; r.hit = Math.max(0, r.hit - dt); if (r.x < r.r) r.vx = Math.abs(r.vx); if (r.x > W - r.r) r.vx = -Math.abs(r.vx); });
      S.items.forEach((s) => { s.y += s.vy * sf * dt; s.ph += dt * 5; if (S.magnet > 0 && dist(s, S) < 190) { const a = Math.atan2(S.y - s.y, S.x - s.x); s.x += Math.cos(a) * 320 * dt; s.y += Math.sin(a) * 320 * dt; } });
      S.pu.forEach((p) => { p.y += p.vy * sf * dt; });
      S.fx.forEach((f) => { f.x += f.vx * dt; f.y += f.vy * dt; f.l -= dt; }); S.fx = S.fx.filter((f) => f.l > 0);
      // bullets vs rocks
      S.bul = S.bul.filter((b) => {
        const rk = S.rocks.find((r) => Math.hypot(r.x - b.x, r.y - b.y) < r.r + 3); if (!rk) return true;
        rk.hp -= 1; rk.hit = 0.1; boom(b.x, b.y, 3, '#f6f1e7');
        if (rk.hp <= 0) {
          rk.dead = true; S.rocksHit += 1; S.score += rk.size === 3 ? 20 : rk.size === 2 ? 10 : 5; boom(rk.x, rk.y, 8 + rk.size * 4, '#ff9a4d'); beep(160 + rk.size * 20, 0.16, 'sawtooth', 0.03, -80);
          if (rk.size > 1) { for (const sg of [-1, 1]) { const ch = mkRock(rk.size - 1, rk.x + sg * 10, rk.y, sg * (50 + R() * 40)); ch.vy = rk.vy * 0.9; S.rocks.push(ch); } }
          if (R() < 0.1) dropPU(rk.x, rk.y);
        }
        return false;
      });
      S.rocks = S.rocks.filter((r) => !r.dead && r.y < H + 50);
      // ship vs rocks
      for (const r of S.rocks) {
        if (S.inv <= 0 && Math.hypot(r.x - S.x, r.y - S.y) < r.r * 0.85 + 11) {
          r.dead = true; boom(r.x, r.y, 14, '#ff9a4d');
          if (S.shield > 0) { S.shield = 0; S.inv = 0.6; beep(300, 0.25, 'triangle', 0.04, 200); } else {
            S.lives -= 1; S.inv = 1.8; S.combo = 0; S.shake = 0.45; boom(S.x, S.y, 22, '#f6f1e7'); beep(120, 0.35, 'sawtooth', 0.05, -60);
            if (S.lives <= 0) { over(); return; }
          }
        }
      }
      S.rocks = S.rocks.filter((r) => !r.dead);
      S.items = S.items.filter((s) => {
        if (dist(s, S) < s.r + 16) { S.combo += 1; S.comboT = 3.2; S.bestCombo = Math.max(S.bestCombo, S.combo); S.stars += 1; const m = Math.min(8, 1 + Math.floor(S.combo / 5)); S.score += (s.gold ? 50 : 10) * m; boom(s.x, s.y, 6, '#ffc46b'); beep(700 + Math.min(S.combo, 12) * 40, 0.1, 'triangle', 0.03, 120); return false; }
        return s.y < H + 20;
      });
      S.pu = S.pu.filter((p) => {
        if (dist(p, S) < p.r + 16) {
          if (p.kind === 'S') S.shield = 10; if (p.kind === 'T') S.slow = 6; if (p.kind === 'M') S.magnet = 9; if (p.kind === 'R') S.rapid = 8; if (p.kind === 'L') S.lives = Math.min(5, S.lives + 1);
          S.score += 25; boom(p.x, p.y, 10, '#8fe8ff'); beep(520, 0.2, 'triangle', 0.04, 300); return false;
        }
        return p.y < H + 20;
      });
    };
    const txt = (s, x, y, size, col, align = 'center', fam = SERIF) => { ctx.font = `${size}px ${fam}`; ctx.fillStyle = col; ctx.textAlign = align; ctx.fillText(s, x, y); };
    const draw = (now) => {
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      const sh = S.shake > 0 ? S.shake * 14 : 0; ctx.translate((R() - 0.5) * sh, (R() - 0.5) * sh);
      const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#02030a'); g.addColorStop(1, '#0a0d1c'); ctx.fillStyle = g; ctx.fillRect(-10, -10, W + 20, H + 20);
      const drift = S.state === 'play' ? 1 : 0.25;
      bg.forEach((layer) => layer.forEach((s) => { s.y += s.v * drift * 0.016 * (S.slow > 0 ? 0.5 : 1); if (s.y > H) { s.y = 0; s.x = R() * W; } ctx.globalAlpha = 0.35 + s.r * 0.25; ctx.fillStyle = '#f6f1e7'; ctx.fillRect(s.x, s.y, s.r * 1.6, s.r * 1.6); }));
      ctx.globalAlpha = 1;
      const hg = ctx.createRadialGradient(W / 2, H + 120, 40, W / 2, H + 120, W * 0.7); hg.addColorStop(0, 'rgba(255,154,77,.38)'); hg.addColorStop(0.35, 'rgba(120,90,200,.16)'); hg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = hg; ctx.fillRect(0, H - 220, W, 240);
      ctx.strokeStyle = 'rgba(246,241,231,.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(W / 2, H + 300, W * 0.8, 318, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      S.items.forEach((s) => { const pulse = 1 + Math.sin(s.ph) * 0.15; ctx.fillStyle = s.gold ? 'rgba(255,196,107,.22)' : 'rgba(255,196,107,.14)'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 2 * pulse, 0, 6.283); ctx.fill(); ctx.fillStyle = s.gold ? '#fff2c2' : '#ffc46b'; ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283, rr = i % 2 ? s.r * 0.45 : s.r * pulse; ctx.lineTo(s.x + Math.cos(a) * rr, s.y + Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); });
      S.pu.forEach((p) => { ctx.strokeStyle = '#8fe8ff'; ctx.lineWidth = 2; ctx.fillStyle = 'rgba(143,232,255,.14)'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill(); ctx.stroke(); txt(p.kind, p.x, p.y + 5, 14, '#8fe8ff', 'center', MONO); });
      S.rocks.forEach((r) => { ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.rot); ctx.beginPath(); r.pts.forEach((p, i) => { const x = p[0] * r.r * p[2], y = p[1] * r.r * p[2]; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.closePath(); ctx.fillStyle = r.hit > 0 ? '#9a94a6' : '#4b4756'; ctx.fill(); ctx.strokeStyle = '#8d8795'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore(); });
      ctx.fillStyle = '#fff6df'; S.bul.forEach((b) => ctx.fillRect(b.x - 1.5, b.y - 8, 3, 12));
      if (S.state !== 'over' && (S.inv <= 0 || Math.floor(now / 90) % 2)) {
        ctx.save(); ctx.translate(S.x, S.y); ctx.rotate(Math.max(-0.35, Math.min(0.35, S.vx / 900)));
        const fl = 10 + R() * 8; ctx.fillStyle = '#ff9a4d'; ctx.beginPath(); ctx.moveTo(-6, 10); ctx.lineTo(0, 10 + fl); ctx.lineTo(6, 10); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#f6f1e7'; ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(14, 14); ctx.lineTo(0, 7); ctx.lineTo(-14, 14); ctx.closePath(); ctx.fill();
        if (S.shield > 0) { ctx.strokeStyle = `rgba(143,232,255,${S.shield < 2 && Math.floor(now / 120) % 2 ? 0.25 : 0.8})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 25, 0, 6.283); ctx.stroke(); }
        ctx.restore();
      }
      S.fx.forEach((f) => { ctx.globalAlpha = Math.max(0, f.l / f.m); ctx.fillStyle = f.col; ctx.fillRect(f.x, f.y, 3, 3); }); ctx.globalAlpha = 1;
      // HUD
      txt(`SCORE ${S.score}`, 14, 24, 14, '#f6f1e7', 'left', MONO); txt(`BEST ${Math.max(best, S.score)}`, 14, 44, 11, '#7c7971', 'left', MONO);
      txt(`LEVEL ${S.level}`, W / 2, 24, 13, '#cdc7b8', 'center', MONO);
      txt('♥'.repeat(S.lives), W - 14, 26, 18, '#ff9a4d', 'right', MONO);
      if (S.combo >= 2) txt(`COMBO x${Math.min(8, 1 + Math.floor(S.combo / 5))}  (${S.combo})`, W / 2, 44, 12, '#ffc46b', 'center', MONO);
      let py = 62; [['SHIELD', S.shield, 10], ['SLOW', S.slow, 6], ['MAGNET', S.magnet, 9], ['RAPID', S.rapid, 8]].forEach(([n, v, m]) => { if (v > 0) { txt(n, 14, py, 10, '#8fe8ff', 'left', MONO); ctx.fillStyle = 'rgba(143,232,255,.25)'; ctx.fillRect(70, py - 8, 60, 6); ctx.fillStyle = '#8fe8ff'; ctx.fillRect(70, py - 8, 60 * (v / m), 6); py += 16; } });
      if (S.banner > 0 && S.state === 'play') { ctx.globalAlpha = Math.min(1, S.banner); txt(`Level ${S.level}`, W / 2, H / 2 - 20, 36, '#f6f1e7'); ctx.globalAlpha = 1; }
      if (S.state !== 'play') {
        ctx.fillStyle = 'rgba(2,3,10,.72)'; ctx.fillRect(0, 0, W, H);
        if (S.state === 'ready') { txt('Comet Courier', W / 2, H / 2 - 70, land ? 46 : 38); txt(land ? 'Catch the glowing data stars, shoot or dodge the rocks.' : 'Catch data stars,', W / 2, H / 2 - 30, land ? 15 : 14, '#cdc7b8', 'center', MONO); if (!land) txt('shoot or dodge the rocks.', W / 2, H / 2 - 10, 14, '#cdc7b8', 'center', MONO); txt(land ? 'WASD / arrows move   SPACE fire   P pause' : 'Drag to steer. Auto-fires on touch.', W / 2, H / 2 + (land ? 2 : 18), 13, '#7c7971', 'center', MONO); txt(land ? 'Press ENTER or click to start' : 'Tap to start', W / 2, H / 2 + 48, 17, '#ffc46b', 'center', MONO); }
        if (S.state === 'pause') { txt('Paused', W / 2, H / 2 - 10, 42); txt('P / Esc or the button to resume', W / 2, H / 2 + 28, 13, '#cdc7b8', 'center', MONO); }
        if (S.state === 'over') { txt('Game over', W / 2, H / 2 - 74, 42); txt(`Score ${S.score}${S.newBest ? '  ·  new best!' : `  ·  best ${best}`}`, W / 2, H / 2 - 36, 17, '#ffc46b', 'center', MONO); txt(`Level ${S.level}  ·  ${S.stars} stars  ·  ${S.rocksHit} rocks  ·  best combo ${S.bestCombo}`, W / 2, H / 2 - 8, 13, '#cdc7b8', 'center', MONO); txt(land ? 'Press ENTER or click to play again' : 'Tap to play again', W / 2, H / 2 + 38, 16, '#f6f1e7', 'center', MONO); }
      }
    };
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (S.state === 'play') step(dt); else { S.fx.forEach((f) => { f.l -= dt; }); }
      draw(now); raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const name = (e) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
    const kd = (e) => {
      if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      const k = name(e); const arrows = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '];
      if (S.state === 'play' || S.state === 'pause') { if (arrows.includes(k)) e.preventDefault(); }
      if ((k === 'Enter' || k === ' ') && (S.state === 'ready' || S.state === 'over')) { e.preventDefault(); start(); return; }
      if (k === 'p' || k === 'Escape') { pause(); return; }
      keys[k] = true;
    };
    const ku = (e) => { delete keys[name(e)]; };
    const auto = () => { keys = {}; ptr = null; if (S.state === 'play') setState('pause'); };
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku); window.addEventListener('blur', auto);
    const vis = () => { if (document.hidden) auto(); }; document.addEventListener('visibilitychange', vis);
    const pos = (e) => { const b = c.getBoundingClientRect(); return { x: ((e.clientX - b.left) / b.width) * W, y: ((e.clientY - b.top) / b.height) * H }; };
    const pd = (e) => { if (S.state === 'ready' || S.state === 'over') { start(); return; } if (S.state === 'pause') { pause(); return; } ptr = pos(e); try { c.setPointerCapture(e.pointerId); } catch (x) { /* ok */ } };
    const pm = (e) => { if (ptr) ptr = pos(e); }; const pu = () => { ptr = null; };
    c.addEventListener('pointerdown', pd); c.addEventListener('pointermove', pm); c.addEventListener('pointerup', pu); c.addEventListener('pointercancel', pu);
    window.__comet = () => ({ state: S.state, score: S.score, lives: S.lives, level: S.level, x: Math.round(S.x), y: Math.round(S.y), rocks: S.rocks.length, bullets: S.bul.length, stars: S.stars, shield: S.shield, W, H });
    return () => { cancelAnimationFrame(raf); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('blur', auto); document.removeEventListener('visibilitychange', vis); c.removeEventListener('pointerdown', pd); c.removeEventListener('pointermove', pm); c.removeEventListener('pointerup', pu); c.removeEventListener('pointercancel', pu); };
  }, [W, H, land]);
  const label = ui === 'ready' ? 'Start' : ui === 'over' ? 'Play again' : ui === 'pause' ? 'Resume' : 'Pause';
  return (<View style={{ alignItems: 'center', paddingTop: 34, width: '100%' }}>
    <H2>Comet Courier</H2>
    <P dim style={{ marginTop: 4, marginBottom: 12, fontSize: 13.5, textAlign: 'center', maxWidth: 560 }}>A little arcade break, just for fun and not part of the science. Catch glowing data stars for combos, break up the rocks, and grab power-ups: shield, slow time, magnet, rapid fire, extra life. Your best score is saved on this device.</P>
    <View style={{ width: '100%', maxWidth: land ? 880 : 360, aspectRatio: W / H, borderRadius: 14, borderWidth: 1, borderColor: C.line, overflow: 'hidden', backgroundColor: '#02030a' }}>
      {React.createElement('canvas', { ref: cvs, style: { width: '100%', height: '100%', display: 'block', touchAction: 'none', cursor: 'crosshair' } })}
    </View>
    <View style={{ flexDirection: 'row', gap: 10, marginTop: 12, width: '100%', maxWidth: land ? 880 : 360 }}>
      <View style={{ flex: 1 }}><Btn onPress={() => apiRef.current.startOrPause && apiRef.current.startOrPause()}>{label}</Btn></View>
      <View style={{ flex: 1 }}><Btn ghost onPress={() => { sfxRef.current = !sfxRef.current; setSfx(sfxRef.current); }}>{sfx ? 'Sound effects: on' : 'Sound effects: off'}</Btn></View>
    </View>
    <Mono style={{ marginTop: 12, textAlign: 'center', color: C.dim }}>{land ? 'MOVE  WASD / ARROWS   ·   FIRE  SPACE   ·   PAUSE  P / ESC' : 'DRAG TO STEER  ·  AUTO-FIRES WHILE YOU TOUCH'}</Mono>
    <HearTheSpace />
  </View>);
}
export function Play() { return Platform.OS === 'web' ? <CometWeb /> : <PlayNative />; }

/* ---------- entrance / transition loader (web). Real wait for fonts + horizon image, with a short minimum so the animation reads. ---------- */
const LOADER_CSS = `
.dsy-loader{position:fixed;left:0;top:0;right:0;bottom:0;z-index:90;background:radial-gradient(ellipse at 50% 62%,#1a120e 0%,#050505 55%,#000 100%);display:flex;flex-direction:column;align-items:center;justify-content:center;animation:dsyIn .28s ease both}
.dsy-loader.out{animation:dsyOut .5s ease both;pointer-events:none}
.dsy-glow{position:absolute;width:96px;height:96px;border-radius:50%;box-shadow:0 0 70px 14px rgba(255,154,77,.28);animation:dsyPulse 1.8s ease-in-out infinite}
.dsy-mark{position:relative;width:96px;height:96px}
.dsy-ring{stroke-dasharray:289;stroke-dashoffset:289;animation:dsyDraw 1.1s cubic-bezier(.6,.1,.2,1) .1s forwards}
.dsy-hz{animation:dsyRise 1.2s cubic-bezier(.2,.7,.2,1) .35s both}
.dsy-orb{transform-origin:48px 48px;animation:dsySpin 1.9s linear infinite}
.dsy-word{margin-top:30px;color:#f6f1e7;font-size:17px;letter-spacing:.42em;padding-left:.42em;animation:dsyWord 1.3s ease .2s both}
.dsy-label{margin-top:12px;color:#7c7971;font-size:11px;letter-spacing:.2em;text-transform:uppercase}
.dsy-bar{margin-top:18px;width:120px;height:2px;background:rgba(246,241,231,.12);border-radius:2px;overflow:hidden;position:relative}
.dsy-bar:after{content:"";position:absolute;top:0;bottom:0;width:40%;background:linear-gradient(90deg,transparent,#ff9a4d,transparent);animation:dsySlide 1.2s ease-in-out infinite}
@keyframes dsyIn{from{opacity:0}to{opacity:1}}
@keyframes dsyOut{from{opacity:1}to{opacity:0}}
@keyframes dsyDraw{to{stroke-dashoffset:0}}
@keyframes dsyRise{from{transform:translateY(34px);opacity:0}to{transform:translateY(0);opacity:1}}
@keyframes dsySpin{to{transform:rotate(360deg)}}
@keyframes dsyPulse{0%,100%{opacity:.55;transform:scale(.96)}50%{opacity:1;transform:scale(1.06)}}
@keyframes dsyWord{from{opacity:0;letter-spacing:.9em}to{opacity:1;letter-spacing:.42em}}
@keyframes dsySlide{from{left:-40%}to{left:100%}}
@media (prefers-reduced-motion:reduce){.dsy-loader,.dsy-loader *,.dsy-loader:after,.dsy-bar:after{animation:none!important}.dsy-ring{stroke-dashoffset:0}.dsy-bar:after{left:30%}}
`;
export function Loader({ label, out }) {
  useEffect(() => {
    if (Platform.OS !== 'web' || document.getElementById('dsy-loader-css')) return;
    const s = document.createElement('style'); s.id = 'dsy-loader-css'; s.textContent = LOADER_CSS; document.head.appendChild(s);
  }, []);
  if (Platform.OS !== 'web') return null;
  if (typeof document !== 'undefined' && !document.getElementById('dsy-loader-css')) { const s = document.createElement('style'); s.id = 'dsy-loader-css'; s.textContent = LOADER_CSS; document.head.appendChild(s); }
  return (
    <div className={`dsy-loader${out ? ' out' : ''}`} role="status" aria-live="polite" aria-label={label}>
      <div className="dsy-mark">
        <div className="dsy-glow" />
        <svg width="96" height="96" viewBox="0 0 96 96" style={{ position: 'relative' }}>
          <defs><clipPath id="dsyclip"><circle cx="48" cy="48" r="43" /></clipPath></defs>
          <g clipPath="url(#dsyclip)"><ellipse className="dsy-hz" cx="48" cy="106" rx="62" ry="54" fill="#ff9a4d" /></g>
          <circle className="dsy-ring" cx="48" cy="48" r="46" fill="none" stroke="#f6f1e7" strokeWidth="3" strokeLinecap="round" transform="rotate(-90 48 48)" />
          <g className="dsy-orb"><circle cx="48" cy="-2" r="3.2" fill="#f6f1e7" /></g>
        </svg>
      </div>
      <div className="dsy-word" style={{ fontFamily: `${F.sansB}, sans-serif` }}>DESYPHER</div>
      <div className="dsy-label" style={{ fontFamily: `${F.mono}, monospace` }}>{label}</div>
      <div className="dsy-bar" />
    </div>
  );
}
