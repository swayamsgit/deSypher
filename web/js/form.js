// form.js - the "where / what / when" investigation form, used on Case files and inside a result.
import { $, esc } from './util.js';

export function investigationForm(root, cat, init, onGo, label = 'Investigate') {
  const v = { lat: 20.3, lon: 85.8, var: 'T2M', from: cat.first_year, to: cat.last_full_year, scope: 'point', half: 2, step: 1, ...init };
  root.innerHTML = `
  <form class="custom" novalidate>
    <label class="field"><span>Latitude</span><input class="input" name="lat" type="number" step="0.5" min="-90" max="90" value="${v.lat}" inputmode="decimal"></label>
    <label class="field"><span>Longitude</span><input class="input" name="lon" type="number" step="0.5" min="-180" max="180" value="${v.lon}" inputmode="decimal"></label>
    <label class="field wide"><span>Measurement</span><select class="input" name="var">${Object.entries(cat.variables).map(([k, x]) => `<option value="${k}" ${k === v.var ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
    <div class="field wide"><span>Years · <b class="yrs" style="color:var(--mint)"></b></span>
      <div class="dual"><div class="track"></div><div class="fill"></div><input type="range" name="from" min="${cat.first_year}" max="${cat.last_full_year}" value="${v.from}"><input type="range" name="to" min="${cat.first_year}" max="${cat.last_full_year}" value="${v.to}"></div></div>
    <div class="field wide"><span>Scope</span><div style="display:flex;gap:8px"><button type="button" class="chip ${v.scope === 'point' ? 'on' : ''}" data-s="point">One grid cell</button><button type="button" class="chip ${v.scope === 'region' ? 'on' : ''}" data-s="region">Region map</button></div></div>
    <label class="field reg"><span>Half-width (°)</span><input class="input" name="half" type="number" min="1" max="5" step="0.5" value="${v.half}"></label>
    <label class="field reg"><span>Grid spacing (°)</span><select class="input" name="step">${[0.5, 1, 2].map((s) => `<option ${s === +v.step ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
    <div class="field wide" style="align-self:end"><button class="btn primary" type="submit">${label} <span class="arr">↗</span></button></div>
  </form>
  <p class="dim" id="vabout" style="font-size:13px;margin-top:12px"></p><p class="dim" id="verr" style="font-size:13px;margin-top:6px;color:var(--rose)"></p>`;
  const f = $('form', root), q = (n) => f.elements[n];
  let scope = v.scope;
  const sync = () => {
    let a = +q('from').value, b = +q('to').value; if (a > b) { [a, b] = [b, a]; }
    const span = cat.last_full_year - cat.first_year;
    $('.fill', f).style.left = ((a - cat.first_year) / span * 100) + '%'; $('.fill', f).style.width = ((b - a) / span * 100) + '%';
    $('.yrs', f).textContent = `${a} – ${b}`;
    $$reg().forEach((e) => { e.style.opacity = scope === 'region' ? 1 : .35; e.querySelector('input,select').disabled = scope !== 'region'; });
    $('#vabout', root).textContent = cat.variables[q('var').value].about;
    const n = Math.round(2 * +q('half').value / +q('step').value) + 1;
    $('#verr', root).textContent = scope === 'region' && n * n > cat.max_grid_points ? `That region has ${n * n} grid points. Use wider spacing or a smaller half-width (max ${cat.max_grid_points}).` : (b - a < 11 ? 'Choose at least 12 years for trend and time-window analysis.' : '');
  };
  const $$reg = () => [...f.querySelectorAll('.reg')];
  f.addEventListener('input', sync); f.addEventListener('change', sync);
  f.querySelectorAll('[data-s]').forEach((b) => b.onclick = () => { scope = b.dataset.s; f.querySelectorAll('[data-s]').forEach((x) => x.classList.toggle('on', x === b)); sync(); });
  f.onsubmit = (e) => {
    e.preventDefault(); sync();
    const lat = +q('lat').value, lon = +q('lon').value; let a = +q('from').value, b = +q('to').value; if (a > b) [a, b] = [b, a];
    if (!(lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) || q('lat').value === '' || q('lon').value === '') { $('#verr', root).textContent = 'Enter a latitude from -90 to 90 and a longitude from -180 to 180.'; return; }
    if ($('#verr', root).textContent) return;
    const p = { lat, lon, var: q('var').value, from: a, to: b }; if (scope === 'region') Object.assign(p, { scope: 'region', half: q('half').value, step: q('step').value });
    onGo(p);
  };
  sync();
  return { set(p) { Object.entries(p).forEach(([k, val]) => { if (q(k)) q(k).value = val; }); sync(); } };
}
