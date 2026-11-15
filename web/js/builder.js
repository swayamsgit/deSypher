// builder.js - the guided mission builder: three questions turn curiosity into a ranked data search.
import { ico, confLabel, $, $$, esc, api, latlon } from './util.js';
import { runUrl } from './landing.js';

const ROUTE = { verdict: 'the Verdict tab', evidence: 'Evidence → Which seasons drive the trend', windows: 'Time windows → Did something change abruptly?' };
const ICON = { 'Heat and cold': 'flame', 'Rain and drought': 'rain', 'Sunshine and clouds': 'sun', 'Moist air': 'drop', 'Wind and pressure': 'wind', 'Polar and ice': 'ice', 'Desert and dry land': 'dune', Rainforest: 'palm', Mountains: 'mount', 'Farmland and plains': 'wheat', 'City region': 'city', 'Open ocean': 'wave', 'Coast and delta': 'shore', 'Tidal estuary': 'tide' };

export function mount(view, state) {
  const cat = state.cat, S = { interest: 'Rain and drought', land: 'Tidal estuary', goal: cat.goals[0], pick: null, custom: false, lat: null, lon: null };
  const opts = (key, list) => list.map((o) => `<button class="opt ${S[key] === o ? 'on' : ''}" data-k="${key}" data-v="${esc(o)}">${ico(ICON[o] || 'globe')} ${esc(o)}</button>`).join('');
  view.innerHTML = `<div class="wrap page">
    <div class="page-head"><div class="eyebrow">Guided mission</div><h1 class="serif">Three questions. <em style="color:var(--mint)">One data search.</em></h1>
    <p>Tell deSypher what you are curious about and what kind of place. It ranks the NASA measurements most worth checking, and says why.</p></div>
    <div class="builder"><div>
      <div class="q"><div class="eyebrow">01</div><h3>What are you <em>curious</em> about?</h3><div class="opts" id="o-interest">${opts('interest', Object.keys(cat.interests))}</div></div>
      <div class="q"><div class="eyebrow">02</div><h3>What kind of <em>place</em>?</h3><div class="opts" id="o-land">${opts('land', Object.keys(cat.landscapes))}</div></div>
      <div class="q"><div class="eyebrow">03</div><h3>What would you like to <em>find</em>?</h3><div class="opts" id="o-goal">${opts('goal', cat.goals)}</div></div>
    </div>
    <aside class="card brief" id="brief"></aside></div></div>`;

  async function render() {
    const L = cat.landscapes[S.land], I = cat.interests[S.interest];
    const sug = await api('recommend', { interest: S.interest, landscape: S.land });
    if (!S.pick || !sug.find((s) => s.code === S.pick)) S.pick = sug[0].code;
    const lat = S.custom && S.lat != null ? S.lat : L.lat, lon = S.custom && S.lon != null ? S.lon : L.lon;
    const route = ROUTE[cat.goal_route[S.goal]];
    $('#brief').innerHTML = `<div class="eyebrow">Mission brief</div><h3>${esc(S.interest)} · ${esc(L.where)}</h3>
      <p class="muted" style="font-size:15px">${esc(I.tip)} ${esc(L.note)}</p>
      <div class="sugg">${sug.slice(0, 4).map((s, i) => `<div class="sg ${s.code === S.pick ? 'on' : ''}" data-c="${s.code}"><div class="rk">${i + 1}</div><div><b>${esc(s.name)}</b><span>${esc(s.reason)}</span></div></div>`).join('')}</div>
      <p class="dim" style="font-size:12.5px">Explainable catalog matching: ranked by topic and landscape relevance, not by predicted trend strength. No AI and no live literature search is used.</p>
      <label style="display:flex;gap:10px;align-items:center;margin:16px 0 8px;font-size:14px;cursor:pointer"><input type="checkbox" id="cu" ${S.custom ? 'checked' : ''} style="accent-color:var(--mint)"> Choose my own coordinates</label>
      <div class="two" id="cc" style="${S.custom ? '' : 'display:none'}"><label class="field"><span>Latitude</span><input class="input" id="la" type="number" step="0.5" min="-90" max="90" value="${lat}"></label><label class="field"><span>Longitude</span><input class="input" id="lo" type="number" step="0.5" min="-180" max="180" value="${lon}"></label></div>
      <div class="route">Your reading route: <b>${esc(route)}</b>. All three tests run on every mission.</div>
      <div style="display:flex;flex-wrap:wrap;gap:10px"><a class="btn primary" id="launch" href="#">Launch mission <span class="arr">↗</span></a>
      <a class="btn ghost" target="_blank" rel="noopener" href="https://ntrs.nasa.gov/search?q=${encodeURIComponent(L.where + ' ' + cat.variables[S.pick].name + ' climate trend')}">NASA research on this ↗</a></div>
      <p class="dim" style="font-size:12.5px;margin-top:10px">${latlon(lat, lon)}. The research link opens an external NASA search for context; papers are not evidence of a trend at your grid cell.</p>`;
    const go = () => { const la = S.custom ? +$('#la').value : L.lat, lo = S.custom ? +$('#lo').value : L.lon; $('#launch').href = (la >= -90 && la <= 90 && lo >= -180 && lo <= 180) ? runUrl({ lat: la, lon: lo, var: S.pick, tab: cat.goal_route[S.goal] }) : '#'; };
    go();
    $$('.sg', $('#brief')).forEach((el) => el.onclick = () => { S.pick = el.dataset.c; render(); });
    $('#cu').onchange = (e) => { S.custom = e.target.checked; render(); };
    $('#cc')?.addEventListener('input', () => { S.lat = +$('#la').value; S.lon = +$('#lo').value; go(); });
  }
  view.addEventListener('click', (e) => { const b = e.target.closest('.opt'); if (!b) return; S[b.dataset.k] = b.dataset.v; $$('.opt', b.parentElement).forEach((x) => x.classList.toggle('on', x === b)); if (b.dataset.k !== 'goal') S.pick = null; S.lat = S.lon = null; render(); });
  render();
}
