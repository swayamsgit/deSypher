// landing.js - the front door: a real NASA Blue Marble / Black Marble globe you can spin, click and investigate.
import { ico, confLabel, $, esc, h, latlon } from './util.js';
import { createGlobe } from './globe.js';
import { CONTENT } from './content.js';

export const THEME_COLOR = { 'Heat and cold': 0xff9d6c, 'Rain and drought': 0x6cb8ff, 'Sunlight and air': 0xffbf5e, Oceans: 0x5fd0ff, Wind: 0x9b8cff };
export const THEME_CLASS = { 'Heat and cold': 'heat', 'Rain and drought': 'rain', 'Sunlight and air': 'sun', Oceans: 'ocean', Wind: 'wind' };
export const runUrl = (p) => '#/run?' + new URLSearchParams(p).toString();

export function mount(view, state) {
  const cat = state.cat, cases = Object.entries(cat.cases), vars = cat.variables;
  const span = cat.last_full_year - cat.first_year + 1;
  view.innerHTML = `
  <section class="hero" id="hero">
    <div class="globe" id="globe"></div>
    <div class="hero-copy">
      <div class="eyebrow">NASA Space Apps Challenge · Earth System Trend Detective</div>
      <h1>de<em>Sypher</em></h1>
      <p class="lede">Pick a place on Earth and a measurement NASA has been tracking since ${cat.first_year}. Three statistical tests weigh the evidence for a trend there against chance variation.</p>
      <div class="cta">
        <a class="btn primary" href="#/guide">Start a mission <span class="arr">↗</span></a>
        <a class="btn" href="#/demo">Watch a demo</a>
        <a class="btn ghost" href="#/cases">Browse ${cases.length} case files</a>
      </div>
    </div>
    <div class="hero-ticker"><div><b>${cases.length}</b>case files</div><div><b>${Object.keys(vars).length}</b>NASA variables</div><div><b>${span}</b>years of data</div><div><b>3</b>complementary tests</div></div>
    <div class="hero-hint"><i></i><span>Drag to spin · scroll to zoom · click anywhere to investigate</span></div>
    <div class="pickcard" id="pick"></div>
  </section>
  <div class="marquee"><div>${[...cases, ...cases].map(([n]) => `<span><b>✦</b> ${esc(n.split(':')[0])}</span>`).join('')}</div></div>

  <section class="section"><div class="wrap">
    <div class="eyebrow reveal">How a mission works</div>
    <h2 class="reveal">From curiosity to <em class="serif">evidence</em> in four moves.</h2>
    <p class="sub reveal">No coding, no downloads, no login. Everything is fetched live from NASA when you press go.</p>
    <div class="steps">
      ${[['globe', 'Pick', 'A place by coordinates, a case file, a click on the globe, or the guided mission builder. One grid cell or a whole region.'],
        ['signal', 'Fetch', `Monthly NASA data from ${cat.first_year} to ${cat.last_full_year}, 13 variables at once, straight from NASA POWER.`],
        ['flask', 'Test', 'The seasonal cycle is removed, then three complementary tests run, plus window and abrupt-shift checks.'],
        ['book', 'Read', 'A plain-English verdict with a confidence range, warming stripes, and a link you can share.']]
        .map(([i, t, d]) => `<div class="card step reveal"><div class="ico">${ico(i, 26)}</div><h3>${t}</h3><p>${d}</p></div>`).join('')}
    </div>
  </div></section>

  <section class="section" style="padding-top:20px"><div class="wrap">
    <div class="eyebrow reveal">Why you can trust a verdict</div>
    <h2 class="reveal">Three tests. <em class="serif">One honest label.</em></h2>
    <p class="sub reveal">Each method makes different assumptions, so a "significant" label never rests on a single test. They share the same data, so agreement is reassurance, not proof.</p>
    <div class="tests">
      ${[['Mann-Kendall + Sen\'s slope', 'Compares every pair of years and asks how often later years are higher. The rate is the median of all pairwise slopes, so one odd year barely moves it.', 'BEST AT · IGNORING OUTLIERS'],
        ['Seasonal Mann-Kendall', 'The same comparison within each calendar month (Januaries against Januaries), added up. Variance is widened for month-to-month memory.', 'BEST AT · USING ALL 12 MONTHS'],
        ['Regression on anomalies', 'A straight line through monthly values after removing the seasonal cycle, with the sample size shrunk where neighbouring months resemble each other.', 'BEST AT · A FAMILIAR T-TEST']]
        .map(([t, d, b]) => `<div class="card hover reveal"><h3 class="serif" style="font-size:30px">${t}</h3><p>${d}</p><div class="best">${b}</div></div>`).join('')}
    </div>
  </div></section>

  <section class="section" style="padding-top:20px"><div class="wrap">
    <div class="eyebrow reveal">The toolkit</div>
    <h2 class="reveal">Everything runs on <em class="serif">every</em> investigation.</h2>
    <div class="grid g4" style="margin-top:42px">${CONTENT.tools.map(([t, d]) => `<div class="card hover reveal"><h3 style="font-size:19px;margin-bottom:10px">${esc(t)}</h3><p class="muted" style="font-size:14px">${esc(d)}</p></div>`).join('')}</div>
    <div style="margin-top:50px;display:flex;gap:12px;flex-wrap:wrap" class="reveal"><a class="btn primary" href="#/guide">Build my first mission <span class="arr">↗</span></a><a class="btn" href="#/field">Read the field guide</a></div>
  </div></section>

  <footer class="footer"><div class="wrap">
    <p>Data: NASA POWER monthly point API (MERRA-2 reanalysis and CERES satellite fluxes), ${cat.first_year} to present. Reanalysis trends can include artefacts when the observing system changes, a linear trend is not a forecast, and statistical significance is not causation. Only linear trends and single abrupt shifts are tested. Imagery: NASA Blue Marble and Black Marble via NASA GIBS.</p>
    <p>Built for the NASA Space Apps Challenge · Earth System Trend Detective</p>
  </div></footer>`;

  const tip = h('<div class="tip"></div>'); document.body.appendChild(tip);
  const pick = $('#pick');
  const pins = cases.map(([name, c]) => ({ lat: c.lat, lon: c.lon, name, c, color: THEME_COLOR[c.theme] }));
  const globe = createGlobe($('#globe'), {
    pins, startLat: 22, startLon: 78, dist: 3.7, offsetX: innerWidth > 760 ? 0.2 : 0,
    onHover: (p, e) => { if (!p) return tip.classList.remove('on'); tip.innerHTML = `<b>${esc(p.name)}</b><span>${esc(vars[p.c.var].name)} · ${latlon(p.lat, p.lon)}</span>`; tip.style.left = e.clientX + 'px'; tip.style.top = e.clientY + 'px'; tip.classList.add('on'); },
    onPin: (p) => { globe.focus(p.lat, p.lon, 2.3); pick.innerHTML = `<div class="eyebrow">${esc(p.c.theme)}</div><h3>${esc(p.name)}</h3><p class="muted" style="font-size:14px;margin-bottom:14px">${esc(p.c.ask)}</p><div class="row"><a class="btn primary" href="${runUrl({ lat: p.lat, lon: p.lon, var: p.c.var })}">Investigate this case <span class="arr">↗</span></a><button class="btn sm ghost" id="pk-x">Close</button></div>`; pick.classList.add('on'); $('#pk-x').onclick = () => pick.classList.remove('on'); },
    onPick: (g) => {
      const lat = Math.round(g.lat * 2) / 2, lon = Math.round(((g.lon + 540) % 360 - 180) * 2) / 2;
      pick.innerHTML = `<div class="eyebrow">Selected location</div><h3>${latlon(lat, lon)}</h3><div class="row"><label class="field"><span>What to investigate</span><select class="input" id="pk-var">${Object.entries(vars).map(([k, v]) => `<option value="${k}">${esc(v.name)}</option>`).join('')}</select></label><a class="btn primary" id="pk-go" href="#">Investigate here <span class="arr">↗</span></a><button class="btn sm ghost" id="pk-x">Close</button></div>`;
      const go = () => { $('#pk-go').href = runUrl({ lat, lon, var: $('#pk-var').value }); }; go(); $('#pk-var').onchange = go; $('#pk-x').onclick = () => pick.classList.remove('on'); pick.classList.add('on'); globe.focus(g.lat, g.lon, 2.4);
    },
  });
  return () => { globe.destroy(); tip.remove(); };
}
