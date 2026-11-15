// pick.js - globe picker page used by the native app (and the web Home). Tap = choose a place; pins are the 20 case files.
import { createGlobe } from './globe.js';
const nl = (l) => ((l + 540) % 360) - 180;
const send = (m) => {
  const j = JSON.stringify(m);
  if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(j);
  else if (window.parent !== window) window.parent.postMessage(j, '*');
};
let cases = {};
const globe = createGlobe(document.getElementById('g'), {
  interactive: true, tiles: true, autoRotate: true, startLat: 20, startLon: 80, dist: 3.9,
  onReady: () => send({ type: 'ready' }),
  onPick: (g) => { send({ type: 'pick', lat: +g.lat.toFixed(3), lon: +nl(g.lon).toFixed(3) }); globe.setAuto(false); },
  onPin: (p) => { globe.setMarker(p.lat, p.lon); globe.setAuto(false); send({ type: 'pin', name: p.name, lat: p.lat, lon: p.lon, code: p.code }); },
});

fetch('api/catalog').then((r) => r.json()).then((c) => {
  cases = c.cases || {};
  globe.setPins(Object.entries(cases).map(([name, v]) => ({ name, lat: v.lat, lon: v.lon, code: v.var, color: 0xffc46b })));
}).catch(() => {});
// commands from the app
window.pickApi = {
  info: () => globe.tileInfo(),
  area: (lat, lon, half) => { globe.setMarker(lat, lon); globe.setArea(lat, lon, half); },
  focus: (lat, lon) => globe.focus(lat, lon, 2.4),
};
const msg = (e) => { try { const m = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; if (m && m.cmd === 'area') window.pickApi.area(m.lat, m.lon, m.half); if (m && m.cmd === 'focus') window.pickApi.focus(m.lat, m.lon); } catch (x) {} };
window.addEventListener('message', msg); document.addEventListener('message', msg);
document.getElementById('zi').onclick = () => globe.zoom && globe.zoom(-0.5);
document.getElementById('zo').onclick = () => globe.zoom && globe.zoom(0.5);
