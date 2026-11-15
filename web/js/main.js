// main.js - boot sequence, router, navigation.
import { $, $$, state, api, enhance, loadNotes, h } from './util.js';

const routes = {
  '': () => import('./landing.js'),
  cases: () => import('./explore.js'),
  guide: () => import('./builder.js'),
  demo: () => import('./demo.js'),
  earth: () => import('./earth.js'),
  notebook: () => import('./notebook.js'),
  field: () => import('./field.js'),
  run: () => import('./run.js'),
};
const NAV = [['cases', 'Case files'], ['guide', 'Guided mission'], ['demo', 'Demo theater'], ['earth', 'Earth lounge'], ['notebook', 'Notebook'], ['field', 'Field guide']];
let cleanup = null, navEl = null;

function buildShell() {
  $('#app').innerHTML = `
  <header class="nav" id="nav">
    <a class="brand" href="#/" aria-label="deSypher home"><img src="assets/desypher-logo.svg" alt="deSypher"></a>
    <button class="burger" id="burger" aria-label="Menu" aria-expanded="false"><svg width="20" height="14" viewBox="0 0 20 14" stroke="#eef2ff" stroke-width="2" stroke-linecap="round"><path d="M1 1h18M1 7h18M1 13h18"/></svg></button>
    <nav class="nav-links" id="nav-links">${NAV.map(([k, l]) => `<a href="#/${k}" data-k="${k}">${l}</a>`).join('')}<a class="btn primary sm nav-cta" href="#/cases">Investigate <span class="arr">↗</span></a></nav>
  </header>
  <main id="view"></main>`;
  navEl = $('#nav');
  $('#burger').onclick = () => { const o = $('#nav-links').classList.toggle('open'); $('#burger').setAttribute('aria-expanded', o); };
  addEventListener('scroll', () => navEl.classList.toggle('solid', scrollY > 30), { passive: true });
  addEventListener('pointermove', (e) => { document.body.classList.add('has-pointer'); const g = $('.cursor-glow'); g.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; }, { passive: true });
}

async function route() {
  const [path] = location.hash.replace(/^#\/?/, '').split('?');
  const key = path.split('/')[0];
  const loader = routes[key] || routes[''];
  cleanup?.(); cleanup = null;
  $$('#nav-links a').forEach((a) => a.classList.toggle('on', a.dataset.k === key));
  $('#nav-links').classList.remove('open');
  const view = $('#view'); view.replaceWith(h('<main id="view"></main>'));
  const v = $('#view'); scrollTo(0, 0);
  navEl.classList.toggle('solid', false);
  try {
    const mod = await loader();
    cleanup = (await mod.mount(v, state)) || null;
  } catch (e) {
    console.error(e);
    v.innerHTML = `<div class="wrap page"><div class="eyebrow">Something went wrong</div><h1 class="serif" style="font-size:48px;margin:14px 0">That page did not load.</h1><p class="muted">${String(e.message || e)}</p><p style="margin-top:20px"><a class="btn" href="#/">Back to the globe</a></p></div>`;
  }
  enhance(v);
}

// ---------------- opening sequence ----------------
function loaderStars() {
  const c = $('#loader-stars'), x = c.getContext('2d'); let w, hh, stars = [], raf;
  const fit = () => { w = c.width = innerWidth; hh = c.height = innerHeight; stars = Array.from({ length: 220 }, () => ({ x: Math.random() * w - w / 2, y: Math.random() * hh - hh / 2, z: Math.random() * w })); }; fit(); addEventListener('resize', fit);
  let speed = 2; const draw = () => { x.fillStyle = 'rgba(2,4,10,.35)'; x.fillRect(0, 0, w, hh); for (const s of stars) { s.z -= speed; if (s.z < 1) { s.z = w; s.x = Math.random() * w - w / 2; s.y = Math.random() * hh - hh / 2; } const k = 128 / s.z, px = s.x * k + w / 2, py = s.y * k + hh / 2, r = Math.max(0.2, (1 - s.z / w) * 2.2); x.fillStyle = `rgba(190,225,255,${Math.min(1, 1.2 - s.z / w)})`; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); } raf = requestAnimationFrame(draw); }; draw();
  return { boost: (v) => { speed = v; }, stop: () => cancelAnimationFrame(raf) };
}

async function boot() {
  loadNotes();
  const seen = sessionStorage.getItem('ds-seen');
  const L = $('#loader'), stars = loaderStars();
  const lines = ['Calibrating the observatory', 'Linking to NASA POWER', 'Loading MERRA-2 reanalysis', 'Aligning CERES sunlight records', 'Rendering Blue Marble'];
  const bar = $('#loader-bar'), pct = $('#loader-pct'), line = $('#loader-line');
  let p = 0; const tick = setInterval(() => { p = Math.min(92, p + 1 + Math.random() * 3); bar.style.width = p + '%'; pct.textContent = Math.floor(p); line.textContent = lines[Math.min(lines.length - 1, Math.floor(p / 20))]; }, 90);
  const t0 = performance.now();
  const cat = api('catalog').then((c) => { state.cat = c; });
  const fonts = document.fonts?.ready || Promise.resolve();
  buildShell();
  try { await Promise.all([cat, fonts]); } catch (e) {
    clearInterval(tick); line.textContent = 'Could not reach the deSypher server'; line.style.color = '#ff6b8b';
    $('#loader-pct').parentElement.textContent = 'Start it with:  python server.py'; return;
  }
  const min = seen ? 150 : 2800, wait = Math.max(0, min - (performance.now() - t0));
  await new Promise((r) => setTimeout(r, wait));
  clearInterval(tick); bar.style.width = '100%'; pct.textContent = '100'; line.textContent = 'Signal acquired'; stars.boost(40);
  await route();
  addEventListener('hashchange', route);
  setTimeout(() => { L.classList.add('done'); sessionStorage.setItem('ds-seen', '1'); setTimeout(() => { stars.stop(); L.remove(); }, 1200); }, seen ? 0 : 450);
}
boot();
