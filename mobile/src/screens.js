import React, { useEffect, useRef, useState, useCallback } from 'react';
import { View, Text, Image, ScrollView, Animated, Easing, Platform, ActivityIndicator, Share, Pressable, TextInput, useWindowDimensions } from 'react-native';
import { WebView } from 'react-native-webview';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Ellipse, Line, Defs, RadialGradient, Stop, Text as SvgText } from 'react-native-svg';
import { C, F, g3, sg3, fmtP, units, confLabel, confColor, ramp, tidy } from './theme';
import { api, server, setServer } from './api';
import { Eyebrow, H1, H2, P, Mono, Card, Btn, Chip, Field, Stat, Note, Logo, Led, tap } from './ui';
import { AnnualChart, Stripes, Seasonal, WindowHeat, ScreenBars, CorrHeat } from './charts';
import { CONTENT } from './content';
import { Look, Check, Greenness, Meaning, ShareButton as ShareCard, ShareLink, Sonify } from './extras';
import { EXAMPLES, EXAMPLE_VERIFIED } from './examples';

const pad = { paddingHorizontal: 20 };
export const Screen = ({ children, scroll = true }) => <ScrollView contentContainerStyle={{ paddingBottom: 28, paddingTop: 10 }} style={{ flex: 1 }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets showsVerticalScrollIndicator={false}>{children}</ScrollView>;

/* ---------- Home ---------- */
const DAY = require('../assets/earth-day.jpg');
const GLOBE = require('../assets/earth-globe.png');
// Real NASA Blue Marble imagery (bundled, offline), cropped around a coordinate. Equirectangular: 2048x1024 = 360x180 deg.
export function GeoImage({ lat, lon, h = 120, span = 84, width: widthProp, label, half }) {
  const vw = useWindowDimensions().width;
  const width = widthProp || Math.max(260, Math.min(vw - 40, 860));
  const ppd = width / span, left = -((lon + 180) * ppd) + width / 2, rawTop = -((90 - lat) * ppd) + h / 2, top = Math.min(0, Math.max(h - 180 * ppd, rawTop)), ry = top + (90 - lat) * ppd;
  return (<View style={{ height: h, overflow: 'hidden', borderRadius: 14, borderWidth: 1, borderColor: C.line, backgroundColor: '#04060c' }}>
    {[-1, 0, 1].map((k) => <Image key={k} source={DAY} resizeMode="stretch" style={{ position: 'absolute', width: 360 * ppd, height: 180 * ppd, left: left + k * 360 * ppd, top }} />)}
    <LinearGradient colors={['rgba(0,0,0,.05)', 'rgba(0,0,0,.8)']} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
    {half ? <View style={{ position: 'absolute', left: width / 2 - half * ppd, top: ry - half * ppd, width: 2 * half * ppd, height: 2 * half * ppd, borderWidth: 1.5, borderColor: C.red, backgroundColor: 'rgba(255,154,77,.16)' }} /> : null}
    <View style={{ position: 'absolute', left: width / 2 - 16, top: ry - 16, width: 32, height: 32, borderRadius: 16, borderWidth: 1.5, borderColor: C.red, alignItems: 'center', justifyContent: 'center' }}><View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: C.red }} /></View>
    <Text style={{ position: 'absolute', left: 10, bottom: 7, color: C.mute, fontFamily: F.mono, fontSize: 10, letterSpacing: 1 }}>{Math.abs(lat).toFixed(2)}{lat >= 0 ? 'N' : 'S'} {Math.abs(lon).toFixed(2)}{lon >= 0 ? 'E' : 'W'}</Text>
    <Text style={{ position: 'absolute', right: 10, bottom: 7, color: C.dim, fontFamily: F.mono, fontSize: 9, letterSpacing: 1 }}>{label || 'NASA BLUE MARBLE'}</Text>
  </View>);
}
const HALF = { 0: ['One grid cell', null, null], 1: ['2° box', 1, 0.5], 2: ['4° box', 2, 1], 3: ['6° box', 3, 1], 5: ['10° box', 5, 2] };
const cellsFor = (half, step) => { const n = Math.round((2 * half) / step) + 1; return n * n; };
// Panels that wait on the data server (globe, map, Earth views) say what they are waiting for
// once the wait is long enough to notice, so a slow frame never reads as a hole in the page.
function useSlow(ms = 700) {
  const [slow, setSlow] = useState(false);
  useEffect(() => { const t = setTimeout(() => setSlow(true), ms); return () => clearTimeout(t); }, [ms]);
  return slow;
}
function FrameWait({ label, show }) {
  if (!show) return null;
  return (<View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', padding: 16, pointerEvents: 'none' }}>
    <Mono style={{ textTransform: 'uppercase', letterSpacing: 1.6, textAlign: 'center' }}>{label}</Mono></View>);
}
// Globe picker: the server's pick.html (three.js globe with NASA Blue/Black Marble). Native = WebView, web preview = iframe.
function GlobePicker({ height, onEvent, area }) {
  const ref = useRef(null);
  const [ready, setReady] = useState(false);
  const slow = useSlow();
  const url = `${server()}/pick.html`;
  useEffect(() => {
    if (!area) return;
    const m = { cmd: 'area', lat: area.lat, lon: area.lon, half: area.half };
    if (Platform.OS === 'web') ref.current && ref.current.contentWindow && ref.current.contentWindow.postMessage(JSON.stringify(m), '*');
    else ref.current && ref.current.injectJavaScript(`window.pickApi&&window.pickApi.area(${m.lat},${m.lon},${m.half == null ? 'null' : m.half});true;`);
  }, [area && area.lat, area && area.lon, area && area.half]);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const h = (e) => { try { const m = JSON.parse(e.data); if (m && m.type) onEvent(m); } catch (x) {} };
    window.addEventListener('message', h); return () => window.removeEventListener('message', h);
  }, [onEvent]);
  if (!server()) return <View style={{ height, justifyContent: 'center', padding: 20 }}><Note tone="warn">Set your server address in Notebook → Settings to use the globe.</Note></View>;
  return (<View style={{ height, backgroundColor: 'transparent' }}>
    <FrameWait show={!ready && slow} label="Loading the globe" />
    {Platform.OS === 'web' ? <iframe ref={ref} src={url} onLoad={() => setReady(true)} style={{ width: '100%', height: '100%', border: 0, background: 'transparent' }} />
      : <WebView ref={ref} source={{ uri: url }} style={{ backgroundColor: 'transparent' }} originWhitelist={['*']} javaScriptEnabled domStorageEnabled onLoad={() => setReady(true)}
          onMessage={(e) => { try { const m = JSON.parse(e.nativeEvent.data); if (m && m.type) onEvent(m); } catch (x) {} }} />}
  </View>);
}

export function Home({ go, vars, status }) {
  const wideH = useWindowDimensions().width >= 1000;
  const [lat, setLat] = useState(''), [lon, setLon] = useState(''), [name, setName] = useState(''), [code, setCode] = useState('T2M'), [half, setHalf] = useState(0), [bad, setBad] = useState('');
  const [y0, setY0] = useState(''), [y1, setY1] = useState('');
  const cs = Object.entries(vars || {});
  const [live, setLive] = useState(!!status.ok);
  useEffect(() => { let on = true; const ping = () => api('health').then(() => on && setLive(true)).catch(() => on && setLive(false)); ping(); const t = setInterval(ping, 15000); return () => { on = false; clearInterval(t); }; }, []);
  const la = parseFloat(lat), lo = parseFloat(lon), ok = !isNaN(la) && !isNaN(lo) && Math.abs(la) <= 90 && Math.abs(lo) <= 180;
  const onEvent = useCallback((m) => {
    if (m.type === 'pick') { setLat(String(m.lat)); setLon(String(m.lon)); setName(''); setBad(''); }
    if (m.type === 'pin') { setLat(String(m.lat)); setLon(String(m.lon)); setName(m.name); if (m.code) setCode(m.code); setBad(''); }
  }, []);
  const hh = half ? HALF[half][1] : null;
  const area = ok ? { lat: la, lon: lo, half: hh } : null;
  const submit = () => {
    if (!ok) return setBad('Tap the globe, or enter latitude -90 to 90 and longitude -180 to 180.');
    const p = { lat: la, lon: lo, code };
    if (name) p.name = name;
    if (half) { p.scope = 'region'; p.half = HALF[half][1]; p.step = HALF[half][2]; p.name = `${name || 'Area'} · ${HALF[half][0]}`; }
    if (y0) p.y0 = parseInt(y0, 10); if (y1) p.y1 = parseInt(y1, 10);
    if ((y0 && isNaN(p.y0)) || (y1 && isNaN(p.y1))) return setBad('Years must be numbers, for example 1990 and 2024.');
    setBad(''); go('run', p);
  };
  const chipRow = { flexDirection: 'row', flexWrap: 'wrap' };
  return (
    <Screen>
      <View style={{ height: 250 }}>
        <Image source={require('../assets/horizon.jpg')} resizeMode="cover" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, width: '100%', height: 250, opacity: 0.9 }} />
        <View style={{ ...pad, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Logo size={22} />{live ? null : <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Led on color={C.amber} /><Mono>NO LINK</Mono></View>}</View>
        <View style={{ ...pad, alignItems: 'center', marginTop: 26 }}>
          <Eyebrow style={{ color: C.ink }}>Earth system trend detective</Eyebrow>
          <H1 style={{ fontSize: 38, lineHeight: 40, marginTop: 12, textAlign: 'center' }}>Is it really <Text style={{ fontFamily: F.serifI }}>changing</Text>{'\n'}where you are?</H1>
        </View>
      </View>
      <View style={wideH ? { flexDirection: 'row', alignItems: 'flex-start', marginTop: 4, gap: 18, paddingHorizontal: 8 } : null}>
      <View style={wideH ? { flex: 1.15, minWidth: 0 } : { marginTop: -26 }}><GlobePicker height={wideH ? 560 : 380} onEvent={onEvent} area={area} /></View>
      <View style={wideH ? { ...pad, flex: 1, minWidth: 0, marginTop: 30 } : pad}>
        <Card style={{ marginTop: 4 }}>
          <Eyebrow>Selected location</Eyebrow>
          <Text style={{ color: C.ink, fontFamily: F.serif, fontSize: 28, lineHeight: 31, marginTop: 8 }}>{name || (ok ? 'Chosen point' : 'Tap the globe')}</Text>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
            <Field label="Latitude" value={lat} onChangeText={(v) => { setLat(v); setName(''); }} placeholder="20.30" keyboardType="numbers-and-punctuation" />
            <Field label="Longitude" value={lon} onChangeText={(v) => { setLon(v); setName(''); }} placeholder="85.82" keyboardType="numbers-and-punctuation" />
          </View>
          <Mono style={{ marginBottom: 8 }}>AREA</Mono>
          <View style={chipRow}>{Object.entries(HALF).map(([k, v]) => <Chip key={k} on={half === +k} onPress={() => setHalf(+k)}>{v[0]}</Chip>)}</View>
          {half ? <Note>Averages {cellsFor(HALF[half][1], HALF[half][2])} NASA grid cells ({HALF[half][2]}° spacing) with equal weight, so high-latitude boxes over-count their cells. The marked square is where the cells are sampled.</Note> : <Mono style={{ marginBottom: 6 }}>One grid cell: NASA POWER MERRA-2, about 0.5° x 0.625° native, so nearby points can share a cell.</Mono>}
          <Mono style={{ marginTop: 6, marginBottom: 8 }}>MEASUREMENT</Mono>
          <View style={chipRow}>{cs.map(([k, v]) => <Chip key={k} on={code === k} onPress={() => setCode(k)}>{v.name}</Chip>)}</View>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
            <Field label={`From (${status.first || 1981})`} value={y0} onChangeText={setY0} placeholder={String(status.first || 1981)} keyboardType="number-pad" />
            <Field label={`To (${status.last || 2025})`} value={y1} onChangeText={setY1} placeholder={String(status.last || 2025)} keyboardType="number-pad" />
          </View>
          {bad ? <Note tone="warn">{bad}</Note> : null}
          <Btn style={{ marginTop: 6 }} onPress={submit}>Show the trend</Btn>
        </Card>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}><Btn ghost style={{ flex: 1 }} onPress={() => go('mission')}>Guided mission</Btn><Btn ghost style={{ flex: 1 }} onPress={() => go('cases')}>20 case files</Btn></View>
        <Note tone={status.ok ? undefined : 'warn'}>{status.ok ? `Server: ${server() || 'same origin'}. Data: NASA POWER monthly, ${status.first}-${status.last}. Globe imagery: NASA Blue Marble and Black Marble.` : 'Not connected to a deSypher server yet. Open Notebook → Settings and enter your computer address.'}</Note>
      </View>
      </View>
    </Screen>
  );
}

/* ---------- Cases ---------- */
const FEATURED = 'Odisha coast: changing rainfall';
export function Cases({ go, cases, vars }) {
  const [q, setQ] = useState(''), [theme, setTheme] = useState('All');
  const list = Object.entries(cases || {});
  const themes = ['All', ...new Set(list.map(([, c]) => c.theme))];
  const shown = list.filter(([n, c]) => (theme === 'All' || c.theme === theme) && (n + c.ask + c.theme).toLowerCase().includes(q.toLowerCase()));
  const feat = cases && cases[FEATURED];
  const featVars = feat && vars && vars[feat.var];
  return (
    <Screen><View style={pad}>
      <Eyebrow>Case files</Eyebrow><H1 style={{ marginTop: 8 }}>Pick a mystery.</H1>
      {feat && featVars && !q && theme === 'All' ? (
        <Card style={{ marginTop: 14, borderColor: C.lineHi }}>
          <Eyebrow style={{ color: C.red }}>FEATURED · ONE LOCAL STORY</Eyebrow>
          <H2 style={{ marginTop: 8 }}>{FEATURED}</H2>
          <P style={{ marginTop: 8, fontSize: 14.5, lineHeight: 22 }}>Life on this coast runs on the monsoon, so the question is a personal one: is rainfall around Bhubaneswar actually changing? The monthly NASA POWER record since 1981 can answer that at annual and seasonal scale, and the investigation compares monsoon months with the yearly average. What this data cannot do is count individual hot days, date the monsoon's onset, or measure street-level flooding, and the app says so rather than pretending.</P>
          <Mono style={{ marginTop: 10 }}>{featVars.name} · {feat.lat.toFixed(2)}°, {feat.lon.toFixed(2)}°</Mono>
          <Btn style={{ marginTop: 12 }} onPress={() => go('run', { lat: feat.lat, lon: feat.lon, code: feat.var, name: FEATURED, ask: feat.ask, learn: feat.learn })}>Start this investigation</Btn>
        </Card>) : null}
      <TextInput value={q} onChangeText={setQ} placeholder="Search places or themes" placeholderTextColor={C.dim} style={{ backgroundColor: C.card2, borderRadius: 14, borderWidth: 1, borderColor: C.line, color: C.ink, fontFamily: F.sans, fontSize: 16, padding: 13, marginVertical: 14 }} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 6 }}>{themes.map((t) => <Chip key={t} on={theme === t} onPress={() => setTheme(t)}>{t}</Chip>)}</ScrollView>
      {shown.map(([n, c]) => (
        <Card key={n} style={{ marginTop: 12 }} onPress={() => go('run', { lat: c.lat, lon: c.lon, code: c.var, name: n, ask: c.ask, learn: c.learn })}>
          <Eyebrow style={{ color: C.red }}>{c.theme}</Eyebrow>
          <H2 style={{ marginTop: 8 }}>{n}</H2>
          <P style={{ marginTop: 6, fontSize: 14.5 }}>{c.ask}</P>
          <Mono style={{ marginTop: 10 }}>{(vars[c.var] || {}).name} · {c.lat.toFixed(2)}°, {c.lon.toFixed(2)}°</Mono>
        </Card>))}
      {!shown.length && <P style={{ marginTop: 20 }}>No case files match.</P>}
    </View></Screen>
  );
}

/* ---------- Mission builder ---------- */
export function Mission({ go, cat }) {
  const [interest, setI] = useState(null), [land, setL] = useState(null), [goal, setG] = useState(null), [recs, setR] = useState(null), [err, setE] = useState('');
  useEffect(() => { if (interest && land) { setE(''); api('recommend', { interest, landscape: land }).then(setR).catch((e) => setE(e.message)); } }, [interest, land]);
  const L = cat.landscapes || {};
  const ln = L[land]; // {lat, lon, ...} per backend
  const pickPlace = () => { const p = (ln && (ln.lat != null ? ln : ln.place)) || null; return p; };
  const start = (code) => { const p = pickPlace(); if (!p) return; go('run', { lat: p.lat, lon: p.lon, code, name: `${land}: ${interest}` }); };
  return (
    <Screen><View style={pad}>
      <Eyebrow>Guided mission</Eyebrow><H1 style={{ marginTop: 8 }}>Three questions. <Text style={{ fontFamily: F.serifI, color: C.acc }}>One search.</Text></H1>
      <Mono style={{ marginTop: 20 }}>01 · WHAT ARE YOU CURIOUS ABOUT?</Mono>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 }}>{Object.keys(cat.interests || {}).map((k) => <Chip key={k} on={interest === k} onPress={() => setI(k)}>{k}</Chip>)}</View>
      <Mono style={{ marginTop: 14 }}>02 · WHAT KIND OF PLACE?</Mono>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 }}>{Object.keys(L).map((k) => <Chip key={k} on={land === k} onPress={() => setL(k)}>{k}</Chip>)}</View>
      <Mono style={{ marginTop: 14 }}>03 · WHAT WOULD YOU LIKE TO FIND?</Mono>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 }}>{(cat.goals || []).map((k) => <Chip key={k} on={goal === k} onPress={() => setG(k)}>{k}</Chip>)}</View>
      {err ? <Note tone="warn">{err}</Note> : null}
      {recs && (<View style={{ marginTop: 18 }}>
        <Eyebrow>Mission brief</Eyebrow>
        <H2 style={{ marginTop: 6 }}>{interest} · {land}</H2>
        {goal && cat.goal_route && <Note>Your reading route: {String(cat.goal_route[goal])}</Note>}
        {recs.map((r, i) => (<Card key={r.code} style={{ marginTop: 10 }} onPress={() => start(r.code)}>
          <View style={{ flexDirection: 'row', gap: 14 }}><Text style={{ color: C.acc, fontFamily: F.serif, fontSize: 30 }}>{i + 1}</Text>
            <View style={{ flex: 1 }}><Text style={{ color: C.ink, fontFamily: F.sansM, fontSize: 17 }}>{r.name}</Text><P style={{ fontSize: 13.5, marginTop: 2 }}>{r.reason}</P></View></View></Card>))}
        <P dim style={{ marginTop: 10, fontSize: 13 }}>Explainable catalog matching: ranked by topic and landscape relevance, not by pre-run trend results. Tap a measurement to investigate.</P>
      </View>)}
    </View></Screen>
  );
}

/* ---------- Result ---------- */
const TABS = ['Verdict', 'Evidence', 'Look', 'Check', 'Greenness', 'Windows', 'Screening', 'Compare', 'Map', 'Learn', 'Health'];
function Loader({ line }) {
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.loop(Animated.timing(spin, { toValue: 1, duration: 1800, easing: Easing.linear, useNativeDriver: true })).start(); }, []);
  const rot = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  return (<View style={{ alignItems: 'center', paddingTop: 90 }}>
    <Animated.View style={{ width: 120, height: 120, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: rot }] }}>
      <View style={{ width: 120, height: 120, borderRadius: 60, borderWidth: 1.5, borderColor: 'rgba(255,255,255,.35)', position: 'absolute' }} />
      <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: C.red, position: 'absolute', top: -8 }} />
      <View style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: C.acc }} />
    </Animated.View>
    <Mono style={{ marginTop: 34, color: C.acc, letterSpacing: 2 }}>{line.toUpperCase()}</Mono></View>);
}
const LINES = ['Locating the grid cell', 'Fetching 13 NASA variables', 'Removing the seasons', 'Running three tests', 'Scanning every time window'];

function NeedsLive({ what, retry }) {
  return (<View><H2>{what}</H2><Note>This view runs live on the data server, so it is not part of the saved example. <Text style={{ color: C.acc, textDecorationLine: 'underline' }} onPress={retry}>Try the live server again</Text>.</Note></View>);
}

export function Run({ params, back, cat, save, top = 0 }) {
  const [R, setR] = useState(null), [err, setErr] = useState(''), [tab, setTab] = useState('Verdict'), [li, setLi] = useState(0), [saved, setSaved] = useState(false);
  const [stage, setStage] = useState(''), [elapsed, setElapsed] = useState(0);
  const code = params.code;
  const load = useCallback(() => {
    setR(null); setErr(''); setStage(''); setElapsed(0);
    if (params.__example) { setR({ ...params.__example.payload, __example: params.__example }); return; }
    api('investigate', { lat: params.lat, lon: params.lon, code, y0: params.y0, y1: params.y1, scope: params.scope, half: params.scope === 'region' ? (params.half || 2) : undefined, step: params.scope === 'region' ? (params.step || 1) : undefined }, { onStage: (s) => setStage(s) }).then(setR).catch((e) => setErr(e.message));
  }, [params]);
  useEffect(load, [load]);
  useEffect(() => { if (R || err) return; const t0 = Date.now(); const t = setInterval(() => { setLi((i) => (i + 1) % LINES.length); setElapsed((Date.now() - t0) / 1000); }, 1500); return () => clearInterval(t); }, [R, err]);
  const example = R && R.__example;
  const p2 = example ? example.params : params;
  const openExample = (ex) => { setErr(''); setTab('Verdict'); setR({ ...ex.payload, __example: ex }); };
  // Leave the saved example and attempt the same investigation live.
  const tryLive = useCallback(() => {
    setR(null); setErr(''); setStage(''); setElapsed(0);
    api('investigate', { lat: p2.lat, lon: p2.lon, code: p2.code, y0: p2.y0, y1: p2.y1, scope: p2.scope, half: p2.scope === 'region' ? (p2.half || 2) : undefined, step: p2.scope === 'region' ? (p2.step || 1) : undefined }, { onStage: (s) => setStage(s) }).then(setR).catch((e) => setErr(e.message));
  }, [p2]);
  const loadLine = stage === 'retry' ? 'Reconnecting to the data server' : elapsed > 30 ? 'Still fetching the NASA record - first load after idle can take about a minute' : elapsed > 8 ? 'Waking the data server - the free host sleeps when idle' : LINES[li];
  const res = R && R.res;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ paddingTop: Math.max(top, 14) + 6, paddingHorizontal: 20, paddingBottom: 10 }}>
        <Pressable onPress={() => { tap(); back(); }} hitSlop={12}><Text style={{ color: C.acc, fontFamily: F.sansM, fontSize: 15 }}>← Back</Text></Pressable>
        <H2 style={{ fontSize: 30, marginTop: 10 }}>{p2.name || (R && R.name) || (((cat && cat.variables) || {})[code] || {}).name}</H2>
        <Mono style={{ marginTop: 4 }}>{(R && R.name) || (((cat && cat.variables) || {})[code] || {}).name} · {p2.lat.toFixed(2)}°, {p2.lon.toFixed(2)}° · {cat ? `${cat.first_year}–${cat.last_full_year}` : (R ? `${R.query.y0}–${R.query.y1}` : '')}{example ? ' · SAVED EXAMPLE' : ''}</Mono>
      </View>
      {!R && !err && <Loader line={loadLine} />}
      {err ? <View style={pad}>
        <Note tone="warn">{err}</Note>
        <Btn onPress={load}>Try again</Btn>
        <Card style={{ marginTop: 14 }}>
          <Eyebrow style={{ color: C.dim, fontSize: 10 }}>While the server is unreachable</Eyebrow>
          <P style={{ marginTop: 6, fontSize: 13.5, lineHeight: 20 }}>You can open a saved example result instead: a real NASA POWER analysis verified on {EXAMPLE_VERIFIED} and stored with the app, so a first visit never hits a dead end.</P>
          {EXAMPLES.map((ex) => <Btn key={ex.id} ghost style={{ marginTop: 8 }} onPress={() => openExample(ex)}>{ex.label} · {ex.sub}</Btn>)}
        </Card>
      </View> : null}
      {R && (<>
        <View><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16 }} style={{ flexGrow: 0, marginBottom: 6 }}>{TABS.map((t) => <Chip key={t} on={tab === t} onPress={() => setTab(t)}>{t}</Chip>)}</ScrollView></View>
        <Screen><View style={pad}>
          {example ? <Note tone="warn">Saved example, verified {EXAMPLE_VERIFIED}. The live data server was unreachable, so this is a stored copy of a real NASA POWER result, not a fresh run. <Text style={{ color: C.acc, textDecorationLine: 'underline' }} onPress={tryLive}>Try the live server again</Text>.</Note> : null}
          {tab === 'Verdict' && <Verdict R={R} res={res} params={p2} save={() => { save({ place: p2.name || R.where, variable: R.query.code || code, years: `${R.query.y0}–${R.query.y1}`, trend_per_decade: res.per_decade, units: R.units || '', confidence: res.confidence, note: '', lat: p2.lat, lon: p2.lon, y0: R.query.y0 }); setSaved(true); }} saved={saved} />}
          {tab === 'Evidence' && <Evidence R={R} res={res} />}
          {tab === 'Look' && <Look params={p2} R={R} />}
          {tab === 'Greenness' && (example ? <NeedsLive what="Vegetation greenness" retry={tryLive} /> : <Greenness params={p2} R={R} />)}
          {tab === 'Check' && (example ? <NeedsLive what="Second-source check" retry={tryLive} /> : <Check params={p2} R={R} />)}
          {tab === 'Windows' && <Windows R={R} />}
          {tab === 'Screening' && <Screening R={R} go={(c) => example ? null : back({ lat: p2.lat, lon: p2.lon, code: c })} />}
          {tab === 'Compare' && (example ? <NeedsLive what="Compare two places" retry={tryLive} /> : <Compare R={R} params={p2} cat={cat} />)}
          {tab === 'Map' && (example ? <NeedsLive what="Regional map" retry={tryLive} /> : <MapTab params={p2} />)}
          {tab === 'Learn' && <Learn />}
          {tab === 'Health' && <Health R={R} params={p2} />}
        </View></Screen></>)}
    </View>
  );
}

function Verdict({ R, res, params, save, saved }) {
  const col = confColor(res.confidence), u = units(R.units);
  return (<View>
    <GeoImage lat={params.lat} lon={params.lon} h={104} span={params.scope === 'region' ? Math.max(24, params.half * 8) : 84} half={params.scope === 'region' ? params.half : null} />
    <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
      <View style={{ flex: 1, backgroundColor: C.card, borderColor: C.line, borderWidth: 1, borderRadius: 14, padding: 12 }}><Mono style={{ fontSize: 9, textTransform: 'uppercase' }}>Rate / decade</Mono><Text style={{ color: C.acc, fontSize: 28, fontFamily: F.serif, marginTop: 2 }}>{sg3(res.per_decade)}</Text><Mono style={{ fontSize: 9.5 }}>{u}</Mono></View>
      <View style={{ flex: 1, backgroundColor: C.card, borderColor: C.line, borderWidth: 1, borderRadius: 14, padding: 12 }}><Mono style={{ fontSize: 9, textTransform: 'uppercase' }}>Test agreement</Mono><Text style={{ color: col, fontSize: 28, fontFamily: F.serif, marginTop: 2 }}>{res.n_significant} / 3</Text><Mono style={{ fontSize: 9.5 }}>{confLabel(res.confidence)}</Mono></View>
    </View>
    <Text style={{ color: ['None', 'Weak'].includes(res.confidence) ? C.amber : C.ink, fontFamily: F.serif, fontSize: 34, lineHeight: 36, letterSpacing: -0.5, marginTop: 16 }}>{tidy(R.headline, R.units)}</Text>
    <P style={{ marginTop: 8, fontSize: 15, lineHeight: 22 }}>{tidy(R.body, R.units)}</P>
    <Card style={{ marginTop: 10 }}><Eyebrow style={{ color: C.dim, fontSize: 10 }}>95% confidence range</Eyebrow><Text style={{ color: C.ink, fontFamily: F.mono, fontSize: 17, marginTop: 8 }}>{sg3(res.per_decade_lo)} to {sg3(res.per_decade_hi)} {u}/decade</Text><Mono style={{ marginTop: 6 }}>If the range includes zero, the trend is not significant at the 5% level.</Mono></Card>
    <Mono style={{ marginTop: 20, marginBottom: 8 }}>WARMING STRIPES · YEAR BY YEAR</Mono>
    <Stripes values={R.annual.values} />
    <Note>Three complementary tests (Mann-Kendall + Sen's slope, seasonal Mann-Kendall, AR(1)-corrected regression) are run on seasonally adjusted data. Agreement counts how many reach p &lt; {res.alpha}. The tests use the same data, so agreement is a robustness check, not independent confirmation. {R.region_note || ''}</Note>
    {params.scope === 'region' ? <Card style={{ marginTop: 10 }}><Eyebrow style={{ color: C.dim, fontSize: 10 }}>How the area is measured</Eyebrow><P style={{ marginTop: 6, fontSize: 13, lineHeight: 19 }}>This is a plain average of the NASA grid cells inside the {params.half * 2}° box ({params.step ? 'every ' + params.step + '° sample' : 'sampled cells'}), each counted equally. It is not an area-weighted mean, and the source grid is coarse (0.5°, and some measurements are coarser), so it cannot show change at street or field scale. Boxes at high latitude over-count their cells.</P></Card> : null}
    <Meaning R={R} res={res} params={params} />
    <Sonify R={R} />
    <ShareCard R={R} res={res} params={params} />
    <ShareLink R={R} params={params} />
    <Btn style={{ marginTop: 10 }} onPress={save} disabled={saved}>{saved ? 'Saved to notebook ✓' : 'Save to notebook'}</Btn>
  </View>);
}

function Evidence({ R, res }) {
  const A = R.annual, u = units(R.units);
  const t = R.then_now;
  return (<View>
    <H2>Annual means</H2><P dim style={{ marginTop: 4, marginBottom: 10, fontSize: 13.5 }}>Dashed amber line: Sen's slope ({sg3(res.per_decade)} {u}/decade).</P>
    <Card style={{ padding: 10 }}><AnnualChart years={A.years} values={A.values} perDecade={res.per_decade} /></Card>
    <H2 style={{ marginTop: 26 }}>Three tests, side by side</H2>
    {[['Annual Mann-Kendall + Sen', res.annual_mk], ['Seasonal Mann-Kendall', res.seasonal_mk], ['Regression on anomalies (AR(1))', res.ols]].map(([n, m]) => (
      <Card key={n} style={{ marginTop: 10 }}><Text style={{ color: C.ink, fontFamily: F.sansM, fontSize: 16 }}>{n}</Text>
        <Mono style={{ marginTop: 6 }}>p {fmtP(m && (m.p != null ? m.p : m.p_adj))}   ·   {m && m.p < 0.05 ? 'significant' : 'not significant'}</Mono></Card>))}
    {t && t.rows && (<><H2 style={{ marginTop: 26 }}>Then versus now</H2><P dim style={{ marginTop: 4, marginBottom: 10, fontSize: 13.5 }}>Monthly averages: {t.early[0]}–{t.early[1]} (blue) against {t.late[0]}–{t.late[1]} (orange).</P>
      <Card style={{ padding: 10 }}><Seasonal rows={t.rows} early={t.early} late={t.late} /></Card></>)}
    {R.pettitt && <Card style={{ marginTop: 14 }}><Eyebrow>Abrupt shift (Pettitt)</Eyebrow><P style={{ marginTop: 8 }}>Most likely change year: {R.pettitt.change_year} (p {fmtP(R.pettitt.p)}, {R.pettitt.significant ? 'significant' : 'not significant'}). Mean {g3(R.pettitt.before)} before and {g3(R.pettitt.after)} after.</P></Card>}
  </View>);
}

function Windows({ R }) {
  const W = R.windows;
  return (<View><H2>Does the answer depend on the years you pick?</H2>
    <P style={{ marginTop: 8, marginBottom: 12 }}>Every start and end year of 12+ years. Colour is the rate per decade; faded cells are not significant.{W.stable ? ` The trend first settled as significant in the ${W.stable.start}-${W.stable.end} window (${W.stable.n} years) and stayed that way.` : ' No stable significant window was found.'}</P>
    <Card style={{ padding: 10 }}><WindowHeat rows={W.rows} /></Card>
    <Mono style={{ marginTop: 8 }}>ROWS: START YEAR · COLUMNS: END YEAR · {W.rows.length} WINDOWS</Mono></View>);
}

function Screening({ R, go }) {
  const S = R.screening;
  return (<View><H2>Every variable here</H2>
    <P style={{ marginTop: 8, marginBottom: 12 }}>Ranked by strength against normal swing. Bars follow the list order below (orange rising, blue falling, faded = not significant). p-values corrected for many tests (Benjamini-Hochberg).</P>
    <Card style={{ padding: 10 }}><ScreenBars rows={S} /></Card>
    {S.map((r) => (<Card key={r.variable} style={{ marginTop: 10 }} onPress={() => go(r.variable)}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ color: C.ink, fontFamily: F.sansM, fontSize: 16, flex: 1 }}>{r.name}</Text><Text style={{ color: r.significant ? C.acc : C.dim, fontFamily: F.mono, fontSize: 12 }}>{r.significant ? '● significant' : '○ not significant'}</Text></View>
      <Mono style={{ marginTop: 6 }}>{sg3(r.per_decade)} {units(r.units)}/decade · adj. p {fmtP(r.q_fdr)}</Mono></Card>))}
    {R.correlations && R.correlations.names && <><H2 style={{ marginTop: 22 }}>What moves with what?</H2><P dim style={{ marginTop: 4, marginBottom: 10, fontSize: 13.5 }}>Correlation of seasonally adjusted monthly values (rows and columns follow the order below). Correlation is not causation.</P>
      <Card style={{ padding: 10 }}><CorrHeat names={R.correlations.names} z={R.correlations.z} /></Card>
      <Mono style={{ marginTop: 8, lineHeight: 17 }}>{R.correlations.names.map((n, i) => `${i + 1} ${n}`).join('\n')}</Mono></>}
    <Note>Related variables move together, so rows are leads to investigate, not independent discoveries. Tap one to run the full investigation.</Note></View>);
}

function Compare({ R, params, cat }) {
  const places = Object.entries(cat.cases);
  const [sel, setSel] = useState(places[0][0]), [X, setX] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const run = () => { const c = cat.cases[sel]; setBusy(true); setErr(''); api('compare', { lat: params.lat, lon: params.lon, lat2: c.lat, lon2: c.lon, code: params.code, y0: R.query.y0, y1: R.query.y1 }).then(setX).catch((e) => setErr(e.message)).finally(() => setBusy(false)); };
  return (<View><H2>Compare with a second place</H2>
    <P style={{ marginTop: 8 }}>Trends can differ between places, even when one process drives both.</P>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 12 }}>{places.map(([n]) => <Chip key={n} on={sel === n} onPress={() => setSel(n)}>{n}</Chip>)}</ScrollView>
    <Btn onPress={run} disabled={busy}>{busy ? 'Comparing…' : 'Compare'}</Btn>
    {err ? <Note tone="warn">{err}</Note> : null}
    {X && (<View style={{ marginTop: 16 }}>
      {[[params.name || R.where, X.a, C.acc], [sel, X.b, C.warm]].map(([n, r, c]) => (<Card key={n} style={{ marginTop: 10 }}><Text style={{ color: c, fontFamily: F.sansM, fontSize: 16 }}>{n}</Text>
        <Mono style={{ marginTop: 6 }}>{sg3(r.per_decade)} {units(X.units)}/decade · 95% {sg3(r.lo)} to {sg3(r.hi)} · p {fmtP(r.p)} · {confLabel(r.confidence)}</Mono></Card>))}
      <Note>Gap trend (first minus second): {sg3(X.diff.slope_per_decade)} {units(X.units)} per decade (p {fmtP(X.diff.p)}). {X.opposite ? 'The two places trend in opposite directions.' : ''}</Note></View>)}
  </View>);
}

function MapTab({ params }) {
  const [ready, setReady] = useState(false);
  const slow = useSlow();
  const url = `${server()}/#/run?lat=${params.lat}&lon=${params.lon}&var=${params.code}${params.scope === 'region' ? `&scope=region&half=${params.half || 2}&step=${params.step || 1}` : ''}&tab=map`;
  return (<View><H2>Regional map</H2><P style={{ marginTop: 8, marginBottom: 12 }}>The 5x5 grid of NASA cells around the point, drawn over satellite imagery. This view uses the deSypher web renderer inside the app.</P>
    <View style={{ height: 520, borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: C.line }}>
      <FrameWait show={!ready && slow} label="Loading the regional map" />
      {Platform.OS === 'web' ? <iframe src={url} onLoad={() => setReady(true)} style={{ width: '100%', height: '100%', border: 0 }} /> : <WebView source={{ uri: url }} onLoad={() => setReady(true)} style={{ backgroundColor: C.bg }} />}</View></View>);
}

function Learn() {
  const [open, setOpen] = useState(0);
  return (<View><H2>How to read the signal</H2>
    {CONTENT.guide.map(([q, a], i) => (<Card key={q} style={{ marginTop: 10 }} onPress={() => setOpen(open === i ? -1 : i)}><Text style={{ color: C.ink, fontFamily: F.sansM, fontSize: 16 }}>{q}</Text>{open === i && <P style={{ marginTop: 8 }}>{a}</P>}</Card>))}
    <Note>Reanalysis (MERRA-2 based) values are modelled, not station readings. Regional means are unweighted grid-cell means. Correlation is not causation.</Note></View>);
}

function Health({ R, params }) {
  const H = R.health; const cov = H.expected ? (100 * H.available) / H.expected : 0;
  return (<View><H2>Inspect the evidence before the verdict</H2>
    <View style={{ flexDirection: 'row', gap: 10, marginTop: 14, flexWrap: 'wrap' }}><Stat label="Monthly coverage" value={`${cov.toFixed(1)}%`} /><Stat label="Missing months" value={`${H.missing}`} /></View>
    <Note>Coverage describes returned records, not their accuracy. Requested coordinates are not the product's native resolution; nearby requests may sample the same cell.</Note>
    <Mono style={{ marginTop: 6 }}>SOURCE · NASA POWER monthly · retrieved {String(R.retrieved).slice(0, 19)} UTC</Mono>
    <Btn ghost style={{ marginTop: 14 }} onPress={() => Share.share({ message: `${server()}/api/series.csv?lat=${params.lat}&lon=${params.lon}&y0=${R.query.y0}&y1=${R.query.y1}` })}>Share CSV link</Btn></View>);
}

/* ---------- Earth / web pages ---------- */
export function Earth() {
  const { width: ew } = useWindowDimensions();
  const pages = [['Earth lounge', '#/earth'], ['Demo theater', '#/demo'], ['Field guide', '#/field']];
  const [p, setP] = useState(pages[0]);
  const [ready, setReady] = useState(false);
  const slow = useSlow();
  const url = `${server()}/${p[1]}`;
  useEffect(() => { setReady(false); }, [url]);
  return (<View style={{ flex: 1 }}>
    <View style={{ paddingTop: Platform.OS === 'web' ? 14 : 54, paddingHorizontal: 20 }}><Eyebrow>Earth</Eyebrow>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 }}>{pages.map((x) => <Chip key={x[0]} on={p[0] === x[0]} onPress={() => setP(x)}>{x[0]}</Chip>)}</View></View>
    <View style={{ flex: 1, marginHorizontal: 12, marginBottom: ew >= 1000 ? 14 : 96, borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: C.line }}>
      <FrameWait show={!!server() && !ready && slow} label="Loading the Earth view" />
      {!server() ? <View style={pad}><Note tone="warn">Set your server address in Notebook → Settings to open the 3D Earth views.</Note></View>
        : Platform.OS === 'web' ? <iframe key={url} src={url} onLoad={() => setReady(true)} style={{ width: '100%', height: '100%', border: 0 }} /> : <WebView key={url} source={{ uri: url }} onLoad={() => setReady(true)} style={{ backgroundColor: C.bg }} allowsInlineMediaPlayback />}</View></View>);
}

/* ---------- Notebook + settings ---------- */
const FIELDS = ['place', 'variable', 'years', 'trend_per_decade', 'units', 'confidence', 'note'];
export const validateNotes = (d) => { if (!Array.isArray(d) || d.length > 100 || d.some((r) => !r || typeof r !== 'object' || !FIELDS.every((k) => k in r))) throw new Error('Expected up to 100 exported mission records.'); return d; };
const CHECK_CAP = 8;
export function Notebook({ notes, setNotes, go, reconnect }) {
  const [msg, setMsg] = useState(''), [addr, setAddr] = useState(server());
  const [checking, setChecking] = useState(0);
  const checkUpdates = async () => {
    const targets = notes.filter((n) => n.lat != null).slice(0, CHECK_CAP);
    if (!targets.length) return setMsg('Save a finding with a place first, then check it here.');
    setChecking(1); setMsg('');
    try {
      const h = await api('health');
      const lastYear = h.last_full_year;
      const next = [...notes];
      for (let i = 0; i < targets.length; i++) {
        setChecking(i + 1);
        const n = targets[i]; const idx = notes.indexOf(n);
        const m = /^(\d{4})\D+(\d{4})$/.exec(n.years || '');
        const y0 = n.y0 || (m ? +m[1] : 1981), yEnd = m ? +m[2] : null;
        const at = new Date().toISOString();
        try {
          if (yEnd && lastYear <= yEnd) { next[idx] = { ...n, check: { at, status: 'uptodate', detail: `already runs through ${yEnd}` } }; continue; }
          const d = await api('investigate', { lat: n.lat, lon: n.lon, code: n.variable, y0, y1: lastYear });
          const nr = d.res;
          const sameDir = Math.sign(nr.per_decade) === Math.sign(+n.trend_per_decade);
          const changed = nr.confidence !== n.confidence || !sameDir;
          next[idx] = { ...n, check: { at, through: lastYear, status: changed ? 'changed' : 'same', detail: changed
            ? `with data through ${lastYear}: ${sg3(nr.per_decade)} ${units(d.units)}/decade, ${nr.n_significant}/3 tests (${confLabel(nr.confidence)}) - saved was ${sg3(+n.trend_per_decade)} (${confLabel(n.confidence)})`
            : `still holds with data through ${lastYear} (${sg3(nr.per_decade)} ${units(d.units)}/decade, ${nr.n_significant}/3)` } };
        } catch (e) { next[idx] = { ...n, check: { at, status: 'error', detail: e.message } }; }
        await new Promise((r) => setTimeout(r, 1200)); // stays well under the server's rate limit
      }
      setNotes(next);
      setMsg(`Checked ${targets.length} saved place(s) against data through ${lastYear}.${notes.filter((n) => n.lat != null).length > CHECK_CAP ? ` Only the first ${CHECK_CAP} were checked, to stay under the server's rate limit.` : ''}`);
    } catch (e) { setMsg('Check failed: ' + e.message); }
    setChecking(0);
  };
  const exp = async () => {
    if (!notes.length) return setMsg('Nothing to export yet.');
    const json = JSON.stringify(notes, null, 2);
    try {
      if (Platform.OS === 'web') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' })); a.download = 'mission-notebook.json'; a.click(); return; }
      const f = FileSystem.cacheDirectory + 'mission-notebook.json'; await FileSystem.writeAsStringAsync(f, json);
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(f, { mimeType: 'application/json' }); else setMsg('Sharing is not available on this device.');
    } catch (e) { setMsg('Export failed: ' + e.message); }
  };
  const imp = async () => {
    try {
      const r = await DocumentPicker.getDocumentAsync({ type: 'application/json', copyToCacheDirectory: true }); if (r.canceled) return;
      const a = r.assets[0]; const txt = Platform.OS === 'web' ? await (await fetch(a.uri)).text() : await FileSystem.readAsStringAsync(a.uri);
      const d = validateNotes(JSON.parse(txt)); setNotes(d); setMsg(`Imported ${d.length} record(s).`);
    } catch (e) { setMsg('Could not import: ' + e.message); }
  };
  return (<Screen><View style={pad}>
    <Eyebrow>Mission notebook</Eyebrow><H1 style={{ marginTop: 8 }}>Keep what you <Text style={{ fontFamily: F.serifI, color: C.acc }}>found</Text>.</H1>
    <P style={{ marginTop: 8 }}>Findings are saved on this device. Export them before switching phones, and import to continue later.</P>
    {notes.map((n, i) => (<Card key={i} style={{ marginTop: 12 }}>
      <H2 style={{ fontSize: 22 }}>{n.place}</H2><Mono style={{ marginTop: 6 }}>{n.variable} · {n.years} · {sg3(+n.trend_per_decade)} {units(n.units)}/decade · {confLabel(n.confidence)}</Mono>
      {n.check && n.check.status === 'changed' ? <Note tone="warn">Verdict watch: changed. {n.check.detail}</Note>
        : n.check ? <Mono style={{ marginTop: 8, color: n.check.status === 'same' ? C.ok : C.dim }}>Verdict watch: {n.check.detail}</Mono> : null}
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
        {n.lat != null && <Btn small ghost onPress={() => go('run', { lat: n.lat, lon: n.lon, code: n.variable, name: n.place })}>Re-open</Btn>}
        <Btn small ghost onPress={() => setNotes(notes.filter((_, j) => j !== i))}>Delete</Btn></View></Card>))}
    {!notes.length && <Note>No findings yet. Run an investigation and tap "Save to notebook".</Note>}
    <View style={{ marginTop: 16 }}>
      <Btn ghost disabled={!!checking} onPress={checkUpdates}>{checking ? `Checking saved place ${checking} of ${Math.min(notes.filter((n) => n.lat != null).length, CHECK_CAP)}…` : 'Check saved places for new data'}</Btn>
      <Mono style={{ marginTop: 6 }}>Re-runs your saved places on this device when a new year of NASA data exists, and flags any whose verdict changes. Long-run trends move slowly, so this runs only when you ask it to. Nothing is sent anywhere, and no notifications go to anyone.</Mono>
    </View>
    <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}><Btn onPress={exp}>Export · JSON</Btn><Btn ghost onPress={imp}>Import</Btn></View>
    {msg ? <Note>{msg}</Note> : null}
    <Card style={{ marginTop: 28 }}><Eyebrow>Settings · server address</Eyebrow>
      <P style={{ marginTop: 8, fontSize: 14 }}>The statistics run in Python on your computer. Start it with "python server.py", then enter its address, for example http://192.168.1.20:8000 (same Wi-Fi as this phone).</P>
      <TextInput value={addr} onChangeText={setAddr} autoCapitalize="none" autoCorrect={false} placeholder="http://192.168.x.x:8000" placeholderTextColor={C.dim} style={{ backgroundColor: C.card2, borderRadius: 14, borderWidth: 1, borderColor: C.line, color: C.ink, fontFamily: F.mono, fontSize: 15, padding: 13, marginVertical: 12 }} />
      <Btn onPress={async () => { const v = await setServer(addr); setAddr(v); try { const h = await api('health'); setMsg(`Connected. Server is up (data through ${h.last_full_year}).`); reconnect(); } catch (e) { setMsg(e.message); } }}>Save and test connection</Btn></Card>
  </View></Screen>);
}
