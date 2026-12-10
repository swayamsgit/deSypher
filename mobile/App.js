import React, { useEffect, useState, useCallback, useRef } from 'react';
import { View, Text, Image, Pressable, Platform, BackHandler, useWindowDimensions } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFonts } from 'expo-font';
import { Barlow_400Regular, Barlow_500Medium, Barlow_600SemiBold } from '@expo-google-fonts/barlow';
import { Newsreader_500Medium, Newsreader_500Medium_Italic } from '@expo-google-fonts/newsreader';
import { IBMPlexMono_400Regular } from '@expo-google-fonts/ibm-plex-mono';
import { C, F } from './src/theme';
import { api, getServer, HOSTED } from './src/api';
import { Home, Cases, Mission, Run, Earth, Notebook } from './src/screens';
import { tap, Logo, Eyebrow, Btn } from './src/ui';
import { MusicLayer, Play, Loader } from './src/extras';
import { EXAMPLES, EXAMPLE_VERIFIED } from './src/examples';
import { Screen } from './src/screens';

import Svg, { Path } from 'react-native-svg';
const PATHS = { home: 'M3 11l9-8 9 8v10H3zM9 21v-7h6v7', cases: 'M4 5h16v14H4zM4 10h16M9 10v9', mission: 'M12 3l2.4 6.2L21 10l-5 4.300L17.500 21 12 17.500 6.500 21 8 14.300 3 10l6.600-.8z', play: 'M12 3l1.8 5.4L19 10l-5.200 1.600L12 17l-1.800-5.400L5 10l5.200-1.600z M18 16l.8 2.200L21 19l-2.200.8L18 22l-.8-2.200L15 19l2.200-.8z', earth: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18', notebook: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h4' };
const Icon = ({ k, color }) => <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round"><Path d={PATHS[k]} /></Svg>;
const TABS = [['home', 'Home'], ['cases', 'Cases'], ['mission', 'Mission'], ['earth', 'Earth'], ['play', 'Play'], ['notebook', 'Notebook']];
const NK = 'desypher.notebook.v1';
const CK = 'desypher.catalog.v1';
if (Platform.OS === 'web' && typeof document !== 'undefined') { document.documentElement.style.background = '#000'; document.body.style.background = '#000'; }

export default function Root() { return <SafeAreaProvider><App /></SafeAreaProvider>; }
function App() {
  const insets = useSafeAreaInsets();
  const { width: vw } = useWindowDimensions(); const wide = vw >= 1000, tablet = vw >= 640 && !wide;
  const [fonts] = useFonts({ Barlow_400Regular, Barlow_500Medium, Barlow_600SemiBold, Newsreader_500Medium, Newsreader_500Medium_Italic, IBMPlexMono_400Regular });
  const [tab, setTab] = useState('home'), [run, setRun] = useState(null), [cat, setCat] = useState(null), [status, setStatus] = useState({ ok: false }), [notes, setNotesState] = useState([]), [boot, setBoot] = useState(true), [live, setLive] = useState(false), [entered, setEntered] = useState(false), [rail, setRail] = useState(true), [intro, setIntro] = useState(Platform.OS === 'web' ? 'on' : 'off'), [trans, setTrans] = useState(null);
  const t0 = useRef(Date.now());
  const reduce = Platform.OS === 'web' && typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // The catalog barely changes between visits, so keep the last copy on the device: a returning
  // visitor gets the full app immediately and the live copy replaces it in the background.
  const connect = useCallback(async () => {
    await getServer();
    try { const c = await api('catalog'); setCat(c); setStatus({ ok: true, first: c.first_year, last: c.last_full_year }); setLive(true); AsyncStorage.setItem(CK, JSON.stringify(c)).catch(() => {}); } catch (e) { setStatus((s) => (s.ok ? s : { ok: false, err: e.message })); }
    setBoot(false);
  }, []);
  useEffect(() => {
    connect();
    AsyncStorage.getItem(CK).then((v) => { try { const c = v && JSON.parse(v); if (!c || !c.variables) return; setCat((cur) => cur || c); setStatus((s) => (s.ok ? s : { ok: true, first: c.first_year, last: c.last_full_year })); setBoot(false); } catch (e) {} });
    AsyncStorage.getItem(NK).then((v) => { try { v && setNotesState(JSON.parse(v)); } catch (e) {} });
  }, []);
  // Shareable verdict links: #/r?lat=..&lon=..&code=..&y0=..&y1=..&name=.. opens that investigation directly.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const apply = () => {
      const m = (window.location.hash || '').match(/^#\/r\?(.+)$/);
      if (!m) return;
      try {
        const q = new URLSearchParams(m[1]);
        const p = { lat: parseFloat(q.get('lat')), lon: parseFloat(q.get('lon')), code: q.get('code') || 'T2M' };
        if (q.get('name')) p.name = q.get('name');
        if (q.get('y0')) p.y0 = parseInt(q.get('y0'), 10);
        if (q.get('y1')) p.y1 = parseInt(q.get('y1'), 10);
        if (q.get('scope') === 'region') { p.scope = 'region'; p.half = parseFloat(q.get('half') || '2'); p.step = parseFloat(q.get('step') || '1'); }
        if (!isNaN(p.lat) && !isNaN(p.lon)) { setEntered(true); setTab('home'); setRun(p); }
      } catch (e) {}
    };
    apply();
    window.addEventListener('hashchange', apply);
    return () => window.removeEventListener('hashchange', apply);
  }, []);
  // Hosted mode: the free backend sleeps when idle. Retry with backoff while this screen is
  // visible, and give up after about two minutes so we never hammer the host.
  useEffect(() => {
    if (live || boot || !HOSTED) return undefined;
    let dead = false, n = 0, timer = null;
    const tick = () => {
      if (dead) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') { timer = setTimeout(tick, 15000); return; }
      n += 1; connect();
      if (n < 8) timer = setTimeout(tick, Math.min(60000, 5000 * Math.pow(1.7, n)));
    };
    timer = setTimeout(tick, 6000);
    return () => { dead = true; if (timer) clearTimeout(timer); };
  }, [live, boot]);
  const setNotes = (n) => { setNotesState(n); AsyncStorage.setItem(NK, JSON.stringify(n)); };
  useEffect(() => { const h = BackHandler.addEventListener('hardwareBackPress', () => { if (run) { setRun(null); return true; } if (tab !== 'home') { setTab('home'); return true; } return false; }); return () => h.remove(); }, [run, tab]);
  useEffect(() => {
    if (!fonts || intro !== 'on') return undefined;
    let dead = false; const timers = [];
    const done = () => { if (dead) return; const wait = Math.max(0, (reduce ? 250 : 1300) - (Date.now() - t0.current)); timers.push(setTimeout(() => { setIntro('out'); timers.push(setTimeout(() => setIntro('off'), reduce ? 50 : 550)); }, wait)); };
    try { const asset = Image.resolveAssetSource(require('./assets/horizon.jpg')); if (Image.prefetch && asset && asset.uri) Image.prefetch(asset.uri).then(done, done); else done(); } catch (e) { done(); }
    return () => { dead = true; timers.forEach(clearTimeout); };
  }, [fonts]);
  const enter = (to) => {
    if (trans) return; tap();
    if (Platform.OS !== 'web') { setTab(to); setRun(null); setEntered(true); return; }
    setTrans({ phase: 'in', label: to === 'earth' ? 'Opening Earth' : 'Opening the observatory' });
    setTimeout(() => { setTab(to); setRun(null); setEntered(true); setTrans((t) => (t ? { ...t, phase: 'out' } : t)); }, reduce ? 150 : 950);
    setTimeout(() => setTrans(null), reduce ? 300 : 1500);
  };
  const overlay = intro !== 'off' ? <Loader label="Aligning satellites" out={intro === 'out'} /> : trans ? <Loader label={trans.label} out={trans.phase === 'out'} /> : null;
  const go = (to, p) => { if (to === 'run') setRun(p); else setTab(to); };
  if (!fonts) return <View style={{ flex: 1, backgroundColor: C.bg }}>{overlay}</View>;
  const offline = !cat;
  if (!entered) {
    const big = vw >= 1000 ? 84 : vw >= 640 ? 64 : 44;
    return (
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        <StatusBar style="light" />
        <MusicLayer />
        {overlay}
        <Image source={require('./assets/horizon.jpg')} resizeMode="cover" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, width: '100%', height: '100%', opacity: 0.95 }} />
        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,.38)' }} />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 }}>
          <Logo size={vw >= 1000 ? 30 : 24} />
          <Eyebrow style={{ color: C.ink, marginTop: 34 }}>Earth system trend detective</Eyebrow>
          <Text style={{ color: C.ink, fontFamily: F.serif, fontSize: big, lineHeight: big * 1.06, letterSpacing: -big * 0.03, textAlign: 'center', marginTop: 16, maxWidth: 900 }}>Is it really <Text style={{ fontFamily: F.serifI }}>changing</Text>{'\n'}where you are?</Text>
          <View style={{ flexDirection: vw >= 640 ? 'row' : 'column', marginTop: 40, width: vw >= 640 ? undefined : '100%', maxWidth: 520 }}>
            <View style={{ minWidth: 220, marginBottom: vw >= 640 ? 0 : 12, marginRight: vw >= 640 ? 12 : 0 }}><Btn onPress={() => enter('home')}>Enter the observatory</Btn></View>
            <View style={{ minWidth: 220 }}><Btn ghost onPress={() => enter('earth')}>Explore Earth</Btn></View>
          </View>
        </View>
      </View>
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, maxWidth: wide ? 1440 : tablet ? 820 : 560, width: '100%', alignSelf: 'center', flexDirection: wide ? 'row' : 'column' }}>
      <StatusBar style="light" />
      <MusicLayer />
      {overlay}
      {wide && rail ? (<View style={{ width: 220, borderRightWidth: 1, borderRightColor: C.line, paddingTop: 28, paddingHorizontal: 14 }}>
        <View style={{ paddingHorizontal: 8, marginBottom: 26 }}><Logo size={24} /></View>
        {TABS.map(([k, n]) => (
          <Pressable key={k} onPress={() => { tap(); setRun(null); setTab(k); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 12, borderRadius: 12, marginBottom: 4, backgroundColor: tab === k && !run ? 'rgba(255,255,255,.09)' : 'transparent' }}>
            <Icon k={k} color={tab === k && !run ? C.acc : C.dim} />
            <Text style={{ color: tab === k && !run ? C.acc : C.dim, fontFamily: F.mono, fontSize: 12, letterSpacing: 1.2, textTransform: 'uppercase' }}>{n}</Text></Pressable>))}
        <View style={{ flex: 1 }} />
        <Pressable accessibilityLabel="Hide sidebar" onPress={() => { tap(); setRail(false); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 12, marginBottom: 20 }}>
          <Text style={{ color: C.dim, fontFamily: F.mono, fontSize: 14 }}>{'\u2039'}</Text>
          <Text style={{ color: C.dim, fontFamily: F.mono, fontSize: 12, letterSpacing: 1.2, textTransform: 'uppercase' }}>Hide sidebar</Text></Pressable>
      </View>) : null}
      <View style={wide ? { flex: 1, minWidth: 0, alignSelf: 'stretch', alignItems: 'center' } : { flex: 1, width: '100%' }}>
      {Platform.OS === 'web' ? <View style={{ height: 48, width: '100%' }} /> : null}
      {wide && !rail ? (<Pressable accessibilityLabel="Show sidebar" onPress={() => { tap(); setRail(true); }} style={{ position: 'absolute', left: 16, top: 10, zIndex: 40, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 99, borderWidth: 1, borderColor: C.line, backgroundColor: 'rgba(0,0,0,.6)' }}>
        <Text style={{ color: C.ink, fontFamily: F.mono, fontSize: 13 }}>{'\u203a'}</Text>
        <Text style={{ color: C.ink, fontFamily: F.mono, fontSize: 11, letterSpacing: 1.2, textTransform: 'uppercase' }}>Show sidebar</Text></Pressable>) : null}
      <View style={{ flex: 1, width: '100%', maxWidth: wide ? 1100 : undefined, paddingTop: run ? 0 : Math.max(insets.top, 14) + (tab === 'earth' ? 0 : 6) }}>
        {run && (cat || run.__example) ? <Run params={run} cat={cat} top={insets.top} back={(next) => setRun(next || null)} save={(n) => setNotes([n, ...notes])} />
          : offline && tab !== 'notebook' ? <Offline status={status} boot={boot} retry={connect} go={setTab} openExample={(ex) => setRun({ ...ex.params, __example: ex })} />
          : tab === 'home' ? <Home go={go} vars={(cat || {}).variables} status={status} />
          : tab === 'cases' ? <Cases go={go} cases={(cat || {}).cases} vars={(cat || {}).variables} />
          : tab === 'mission' ? <Mission go={go} cat={cat} />
          : tab === 'earth' ? <Earth />
          : tab === 'play' ? <Screen><View style={{ paddingHorizontal: 20 }}><Play /></View></Screen>
          : <Notebook notes={notes} setNotes={setNotes} go={go} reconnect={connect} />}
      </View>
      </View>
      {!run && !wide && (
        <View style={{ flexDirection: 'row', backgroundColor: '#000', borderTopWidth: 1, borderTopColor: C.line, paddingTop: 4, paddingHorizontal: 2, paddingBottom: Math.max(insets.bottom, 6) }}>
          {TABS.map(([k, n]) => (
            <Pressable key={k} onPress={() => { tap(); setTab(k); }} style={{ flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 12, backgroundColor: tab === k ? 'rgba(255,255,255,.09)' : 'transparent' }}>
              <Icon k={k} color={tab === k ? C.acc : C.dim} />
              <Text numberOfLines={1} style={{ color: tab === k ? C.acc : C.dim, fontFamily: F.mono, fontSize: 9, letterSpacing: 0.5, marginTop: 3, textTransform: 'uppercase' }}>{n}</Text></Pressable>))}
        </View>)}
    </View>
  );
}
function Offline({ status, boot, retry, go, openExample }) {
  return (<View style={{ flex: 1, justifyContent: 'center', padding: 24 }}><Logo size={28} />
    <Text style={{ color: C.ink, fontFamily: F.serif, fontSize: 42, marginTop: 28, lineHeight: 44, letterSpacing: -0.4 }}>{boot ? (HOSTED ? 'Waking up deSypher…' : 'Connecting to your deSypher server…') : (HOSTED ? 'The data server is unreachable' : 'Connect to your server')}</Text>
    {!boot && <Text style={{ color: C.mute, fontFamily: F.sans, fontSize: 15.5, lineHeight: 23, marginTop: 12 }}>{status.err}{'\n\n'}{HOSTED ? 'deSypher\u2019s public data server runs on free hosting, which sleeps when it has been quiet and can take about a minute to wake. This page retries on its own every few seconds.' : 'Start the Python backend on your computer ("python server.py"), then open Notebook → Settings and enter its address.'}</Text>}
    {!boot && <View style={{ flexDirection: 'row', gap: 10, marginTop: 22 }}>
      <Pressable onPress={retry} style={{ backgroundColor: C.ink, borderRadius: 99, paddingVertical: 14, paddingHorizontal: 22 }}><Text style={{ fontFamily: F.sansM, color: '#000', fontSize: 16 }}>Retry now</Text></Pressable>
      {!HOSTED && <Pressable onPress={() => go('notebook')} style={{ borderColor: C.line, borderWidth: 1, borderRadius: 99, paddingVertical: 14, paddingHorizontal: 22 }}><Text style={{ fontFamily: F.sansM, color: C.ink, fontSize: 16 }}>Settings</Text></Pressable>}</View>}
    {!boot && openExample && <View style={{ marginTop: 30, maxWidth: 460 }}>
      <Text style={{ color: C.dim, fontFamily: F.mono, fontSize: 10.5, letterSpacing: 2, textTransform: 'uppercase' }}>While the server is unreachable</Text>
      <Text style={{ color: C.mute, fontFamily: F.sans, fontSize: 14, lineHeight: 21, marginTop: 8 }}>Open a saved example result: a real NASA POWER analysis verified on {EXAMPLE_VERIFIED}, stored with the app.</Text>
      {EXAMPLES.map((ex) => (
        <Pressable key={ex.id} onPress={() => { tap(); openExample(ex); }} style={{ borderColor: C.line, borderWidth: 1, borderRadius: 99, paddingVertical: 12, paddingHorizontal: 20, marginTop: 10 }}>
          <Text style={{ fontFamily: F.sansM, color: C.ink, fontSize: 15 }}>{ex.label} · {ex.sub}</Text></Pressable>))}
    </View>}
  </View>);
  }
