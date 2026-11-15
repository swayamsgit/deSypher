// util.js - formatting, DOM helpers, shared state.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const state = { cat: null, run: null, notes: [] };

// python-style {:.3g}
export function g3(v) {
  if (v == null || !Number.isFinite(v)) return 'n/a';
  if (v === 0) return '0';
  const e = Math.floor(Math.log10(Math.abs(v)));
  if (e < -4 || e >= 3) { let s = v.toExponential(2).replace(/\.?0+e/, 'e'); return s.replace('e+', 'e+'); }
  return String(parseFloat(v.toPrecision(3)));
}
export const sg3 = (v) => (v >= 0 ? '+' : '') + g3(v);
export const fmtP = (p) => (p < 0.001 ? '< 0.001' : p.toFixed(3));
export function prettyUnits(u) {
  if (!u) return '';
  return String(u).replace(/^C$/, '°C').replace(/\^2/g, '²').replace('kW-hr', 'kWh').replace('(see API)', '').trim();
}
export function latlon(lat, lon) { return `${Math.abs(lat).toFixed(1)}°${lat >= 0 ? 'N' : 'S'} ${Math.abs(lon).toFixed(1)}°${lon >= 0 ? 'E' : 'W'}`; }

export function h(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }

export function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2600);
}

// Backend address: same origin in the browser; a saved server URL when running inside a native app shell.
export const apiBase = () => (localStorage.getItem('desypher.server') || '').replace(/\/+$/, '');
export async function api(path, params) {
  const q = params ? '?' + new URLSearchParams(params) : '';
  let r;
  try { r = await fetch(apiBase() + '/api/' + path + q); } catch (e) { throw new Error('Could not reach the deSypher server. Is `python server.py` still running?'); }
  if (!r.ok) { let d = r.statusText; try { d = (await r.json()).detail || d; } catch (e) { /* */ } throw new Error(typeof d === 'string' ? d : JSON.stringify(d)); }
  return r.json();
}

// spotlight on cards + scroll reveal
export function enhance(root = document) {
  $$('.card', root).forEach((c) => { if (c._sp) return; c._sp = 1; c.addEventListener('pointermove', (e) => { const r = c.getBoundingClientRect(); c.style.setProperty('--mx', e.clientX - r.left + 'px'); c.style.setProperty('--my', e.clientY - r.top + 'px'); }); });
  const io = new IntersectionObserver((en) => en.forEach((x) => { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }), { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  $$('.reveal', root).forEach((el, i) => { if (!el.style.getPropertyValue('--i')) el.style.setProperty('--i', i % 6); io.observe(el); });
}

export function countUp(el, to, { dur = 1100, fmt = g3, signed = false } = {}) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = (signed ? sg3 : fmt)(to); return; }
  const t0 = performance.now();
  (function f(now) { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 4); el.textContent = (signed ? sg3 : fmt)(to * e); if (k < 1) requestAnimationFrame(f); })(t0);
}

// warm/cool ramp used for stripes and maps (same palette as the original app)
const RAMP = ['#2a6aa5', '#6a9cc6', '#b5cfe2', '#eef1f3', '#efc7b5', '#d9876a', '#b4412b'];
export const RAMP_SCALE = RAMP.map((c, i) => [i / (RAMP.length - 1), c]);
function hex(c) { return [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); }
export function ramp(v) { // v in [-1, 1]
  const x = (Math.max(-1, Math.min(1, v)) + 1) / 2 * (RAMP.length - 1), i = Math.min(Math.floor(x), RAMP.length - 2), f = x - i;
  const a = hex(RAMP[i]), b = hex(RAMP[i + 1]);
  return `rgb(${a.map((v0, k) => Math.round(v0 + (b[k] - v0) * f)).join(',')})`;
}

export function download(name, text, mime = 'text/plain') {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: mime })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export const hashParams = () => { const i = location.hash.indexOf('?'); return new URLSearchParams(i < 0 ? '' : location.hash.slice(i + 1)); };

// notebook persists in this browser
const KEY = 'desypher.notebook.v1';
export function loadNotes() { try { state.notes = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { state.notes = []; } }
export function saveNotes() { try { localStorage.setItem(KEY, JSON.stringify(state.notes)); } catch (e) { /* storage blocked */ } }

// Confidence wording: the backend label counts how many of 3 tests are significant, so show it as agreement.
export const confLabel = (c) => ({ Strong: 'Strong agreement', Moderate: 'Moderate agreement', Weak: 'Weak agreement', None: 'No significant trend' }[c] || c);

// Inline stroke icons (no emoji fonts needed)
const P = {
  flame: 'M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-6 1-9z',
  rain: 'M7 15a4 4 0 1 1 1-7.9A5 5 0 0 1 18 9a3.5 3.5 0 0 1-1 6H7zM8 18l-1 3M12 18l-1 3M16 18l-1 3',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
  drop: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.500 6-11 6-11z',
  wind: 'M3 9h11a3 3 0 1 0-3-3M3 14h15a3 3 0 1 1-3 3M3 19h7',
  ice: 'M12 2v20M3.500 7l17 10M3.500 17l17-10M9 4l3 2 3-2M9 20l3-2 3 2',
  dune: 'M2 18c4-8 7-8 10-2 2-4 5-5 10 2M2 21h20',
  palm: 'M12 21V11M12 11c-3-4-6-3-8-1 3-1 5 0 8 1zm0 0c3-4 6-3 8-1-3-1-5 0-8 1zm0 0c-1-4 0-6 2-8-1 3 0 5-2 8zm0 0c1-4 0-6-2-8 1 3 0 5 2 8z',
  mount: 'M2 20l7-12 4 6 3-4 6 10H2z',
  wheat: 'M12 21V8M12 8c-2-1-3-3-3-5 2 1 3 3 3 5zm0 0c2-1 3-3 3-5-2 1-3 3-3 5zm0 5c-2-1-3-3-3-5 2 1 3 3 3 5zm0 0c2-1 3-3 3-5-2 1-3 3-3 5z',
  city: 'M3 21V9h6v12M9 21V3h7v18M16 21v-9h5v9M12 7h1M12 11h1M12 15h1',
  wave: 'M2 9c3-3 5 3 8 0s5 3 8 0 3 0 4 0M2 15c3-3 5 3 8 0s5 3 8 0 3 0 4 0',
  shore: 'M2 17c3-3 5 3 8 0s5 3 8 0 3 0 4 0M3 21h18M16 12a4 4 0 1 0-4-4',
  tide: 'M2 12c3-3 5 3 8 0s5 3 8 0M12 3v7M9 7l3-4 3 4M2 19h20',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  signal: 'M5 19a10 10 0 0 1 0-14M8 16a6 6 0 0 1 0-8M12 12h.01M19 5a10 10 0 0 1 0 14M16 8a6 6 0 0 1 0 8',
  flask: 'M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M8 15h8',
  book: 'M4 4h7a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-7a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h7z',
  dice: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8 8h.01M16 8h.01M12 12h.01M8 16h.01M16 16h.01',
  play: 'M7 4l13 8-13 8z', pause: 'M7 4h3v16H7zM14 4h3v16h-3z',
};
export const ico = (n, s = 18) => `<svg class="svgi" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n] || P.globe}"/></svg>`;

export const tidy = (s, u) => (u === 'C' && s ? String(s).replace(/(\d) C\b/g, '$1 \u00b0C') : s);
