// earth.js - the Earth lounge: wander NASA satellite imagery, jump into Google Earth, or turn a place into an investigation.
import { $, $$, esc, latlon } from './util.js';
import { runUrl } from './landing.js';

const PLACES = {
  'Bhubaneswar, Odisha': [20.2961, 85.8245, 11], 'Chilika Lake, Odisha': [19.72, 85.32, 10], 'Mount Everest': [27.9881, 86.925, 12], 'Grand Canyon': [36.1069, -112.1129, 11],
  'Amazon rainforest': [-3.4653, -62.2159, 7], 'Sahara desert': [23.4162, 25.6628, 6], 'Great Barrier Reef': [-18.2871, 147.6992, 8], 'Svalbard, Arctic': [78.2232, 15.6469, 9],
};
const GIBS = 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best';

export function mount(view, state) {
  const cat = state.cat;
  const d = new Date(Date.now() - 2 * 864e5), iso = (x) => x.toISOString().slice(0, 10);
  let date = iso(d), cur = { name: 'Bhubaneswar, Odisha', lat: 20.2961, lon: 85.8245 }, layerKey = 'modis';
  view.innerHTML = `<div class="wrap page">
    <div class="page-head"><div class="eyebrow">The Earth lounge · no hypothesis required</div><h1 class="serif">Get a little lost. <em style="color:var(--mint)">On a remarkable planet.</em></h1>
    <p>A detour for the curious. Wander through NASA satellite views, jump into Google Earth, or turn any place into your next investigation.</p></div>
    <div class="take warn" style="margin-bottom:18px">Satellite imagery is not live video. Each tile is collected at a different time and can be days, months or years old. NASA layers show the date you choose; Esri and Google Earth imagery varies by place.</div>
    <div class="earth"><div class="side">
      <div class="card" style="padding:18px"><div class="eyebrow" style="margin-bottom:10px">Destination</div><div style="display:grid;gap:8px" id="places">${Object.entries(PLACES).map(([n, p]) => `<div class="place" data-n="${esc(n)}">${esc(n)}<small>${latlon(p[0], p[1])}</small></div>`).join('')}</div></div>
      <div class="card" style="padding:18px"><div class="eyebrow" style="margin-bottom:10px">Custom coordinates</div><div class="two"><label class="field"><span>Lat</span><input class="input" id="elat" type="number" step="0.01" min="-90" max="90" value="${cur.lat}"></label><label class="field"><span>Lon</span><input class="input" id="elon" type="number" step="0.01" min="-180" max="180" value="${cur.lon}"></label></div><button class="btn sm" style="margin-top:10px" id="fly">Fly there</button></div>
      <div class="card" style="padding:18px"><div class="eyebrow" style="margin-bottom:10px">Map layer</div><div class="layers" id="layers">
        <button class="chip on" data-l="modis">NASA true colour</button><button class="chip" data-l="blue">Blue Marble</button><button class="chip" data-l="night">Night lights</button><button class="chip" data-l="esri">High-res (Esri)</button></div>
        <label class="field" style="margin-top:12px" id="dwrap"><span>Date (NASA true colour)</span><input class="input" id="date" type="date" min="2000-02-24" max="${iso(d)}" value="${date}"></label></div>
      <div class="card" style="padding:18px"><div class="eyebrow" style="margin-bottom:10px">Take it further</div><div style="display:grid;gap:8px"><a class="btn primary" id="ge" target="_blank" rel="noopener" href="#">Open in Google Earth ↗</a><a class="btn" id="gm" target="_blank" rel="noopener" href="#">Satellite in Google Maps ↗</a>
        <select class="input" id="ev">${Object.entries(cat.variables).map(([k, v]) => `<option value="${k}">${esc(v.name)}</option>`).join('')}</select><a class="btn" id="inv" href="#">Investigate this place ↗</a></div></div>
    </div><div class="map" id="map"></div></div></div>`;
  const map = L.map('map', { zoomControl: true, worldCopyJump: true, minZoom: 2 }).setView([cur.lat, cur.lon], 7);
  const layers = {
    modis: () => L.tileLayer(`${GIBS}/MODIS_Terra_CorrectedReflectance_TrueColor/default/${date}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`, { maxNativeZoom: 9, maxZoom: 12, attribution: 'NASA GIBS · MODIS Terra' }),
    blue: () => L.tileLayer(`${GIBS}/BlueMarble_ShadedRelief_Bathymetry/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg`, { maxNativeZoom: 8, maxZoom: 12, attribution: 'NASA Blue Marble' }),
    night: () => L.tileLayer(`${GIBS}/VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png`, { maxNativeZoom: 8, maxZoom: 12, attribution: 'NASA Black Marble · VIIRS (2016)' }),
    esri: () => L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 18, attribution: 'Esri, Maxar, Earthstar Geographics' }),
  };
  let layer = null, marker = null;
  const setLayer = () => { layer && map.removeLayer(layer); layer = layers[layerKey](); layer.addTo(map); $('#dwrap').style.opacity = layerKey === 'modis' ? 1 : .35; $('#date').disabled = layerKey !== 'modis'; };
  const links = () => {
    const q = `${cur.lat},${cur.lon}`;
    $('#ge').href = 'https://earth.google.com/web/search/' + encodeURIComponent(q);
    $('#gm').href = `https://www.google.com/maps/@${cur.lat},${cur.lon},${Math.max(map.getZoom(), 8)}z/data=!3m1!1e3`;
    const sel = $('#ev'); $('#inv').href = runUrl({ lat: Math.round(cur.lat * 2) / 2, lon: Math.round(cur.lon * 2) / 2, var: sel.value });
    $$('.place').forEach((p) => p.classList.toggle('on', p.dataset.n === cur.name));
  };
  const fly = (lat, lon, z, name = 'Custom') => { cur = { name, lat, lon }; map.flyTo([lat, lon], z, { duration: 1.6 }); marker?.remove(); marker = L.circleMarker([lat, lon], { radius: 9, color: '#5cc8ff', fillColor: '#5cc8ff', fillOpacity: .25, weight: 2 }).addTo(map); links(); };
  $$('.place').forEach((el) => el.onclick = () => { const p = PLACES[el.dataset.n]; fly(p[0], p[1], p[2], el.dataset.n); $('#elat').value = p[0]; $('#elon').value = p[1]; });
  $('#fly').onclick = () => { const la = +$('#elat').value, lo = +$('#elon').value; if ($('#elat').value === '' || $('#elon').value === '' || !(la >= -90 && la <= 90 && lo >= -180 && lo <= 180)) return $('#elat').focus(); fly(la, lo, 10); };
  $$('#layers .chip').forEach((b) => b.onclick = () => { layerKey = b.dataset.l; $$('#layers .chip').forEach((x) => x.classList.toggle('on', x === b)); setLayer(); });
  $('#date').onchange = (e) => { if (e.target.value && e.target.value <= iso(d)) { date = e.target.value; setLayer(); } };
  $('#ev').onchange = links; map.on('moveend', () => { if (!map._flying) links(); });
  map.on('click', (e) => { cur = { name: 'Custom', lat: +e.latlng.lat.toFixed(4), lon: +e.latlng.lng.toFixed(4) }; marker?.remove(); marker = L.circleMarker(e.latlng, { radius: 9, color: '#5cc8ff', fillOpacity: .25, weight: 2 }).addTo(map); $('#elat').value = cur.lat; $('#elon').value = cur.lon; links(); });
  setLayer(); fly(cur.lat, cur.lon, 8, cur.name);
  setTimeout(() => map.invalidateSize(), 200);
  return () => map.remove();
}
