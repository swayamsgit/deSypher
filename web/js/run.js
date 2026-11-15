// run.js - an investigation: loading sequence, verdict, and the nine result tabs. All statistics come from the Python backend.
import { tidy, apiBase, ico, confLabel, $, $$, esc, h, api, state, hashParams, g3, sg3, fmtP, prettyUnits, latlon, ramp, countUp, enhance, toast, download, saveNotes, MONTHS } from './util.js';
import { createGlobe } from './globe.js';
import { investigationForm } from './form.js';
import * as CH from './charts.js';
import { noteList } from './notebook.js';
import { runUrl, THEME_CLASS } from './landing.js';

const TABS = [['verdict', 'Verdict'], ['evidence', 'Evidence'], ['windows', 'Time windows'], ['screen', 'What else is changing'], ['compare', 'Compare'], ['map', 'Map'], ['learn', 'Learn'], ['health', 'Data health'], ['notebook', 'Notebook']];
const takeBox = (html, cls = '') => `<div class="take ${cls}">${html}</div>`;
const chartBox = (id, title, sub = '', clip = true) => `<div class="chart ${clip ? 'reveal-clip' : ''}">${title ? `<div class="ct">${title}${sub ? `<small>${sub}</small>` : ''}</div>` : ''}<div id="${id}"></div></div>`;
const plot = (id, [d, l], hgt = 380) => { const el = $('#' + id); if (el) CH.draw(el, d, l, hgt); };

export async function mount(view) {
  const P = hashParams(), cat = state.cat;
  const lat = parseFloat(P.get('lat')), lon = parseFloat(P.get('lon')), code = P.get('var');
  if (!(lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) || !cat.variables[code]) { location.hash = '#/cases'; return; }
  const y0 = Math.max(cat.first_year, Math.min(+(P.get('from') || cat.first_year), cat.last_full_year - 11)), y1 = Math.min(cat.last_full_year, Math.max(+(P.get('to') || cat.last_full_year), y0 + 11));
  const q = { lat, lon, code, y0, y1 }; if (P.get('scope') === 'region') Object.assign(q, { scope: 'region', half: P.get('half') || 2, step: P.get('step') || 1 });
  const wantTab = { verdict: 'verdict', evidence: 'evidence', windows: 'windows' }[P.get('tab')] || 'verdict';
  let alive = true, globes = [];
  const cleanup = () => { alive = false; globes.forEach((g) => g.destroy()); $('.running')?.remove(); };

  // ---------- loading sequence ----------
  const ov = h(`<div class="running"><div class="globe" id="rg"></div><div class="txt"><div class="eyebrow">deSypher · mission sequence</div><h2>Pointing the satellite at <em class="serif" style="color:var(--mint)">${latlon(lat, lon)}</em></h2>
    <div class="log" id="rlog"><div class="on"><i></i>Asking NASA POWER for ${y1 - y0 + 1} years of monthly ${esc(cat.variables[code].name.toLowerCase())} and 12 other variables</div><div><i></i>Removing the seasonal cycle</div><div><i></i>Running three complementary trend tests</div><div><i></i>Checking time windows, abrupt shifts and related variables</div></div>
    <div id="rerr"></div></div></div>`);
  document.body.appendChild(ov);
  const rg = createGlobe($('#rg', ov), { pins: [{ lat, lon, color: 0x58efd5 }], interactive: false, startLat: lat * 0.3, startLon: lon - 140, dist: 3.4, autoRotate: false }); globes.push(rg);
  setTimeout(() => rg.focus(lat, lon, 2.2), 250);
  let R;
  try { R = await api('investigate', q); }
  catch (e) {
    if (!alive) return cleanup;
    $('#rerr', ov).innerHTML = `<div class="err"><b>Could not get the data.</b><br>${esc(e.message)}<div style="margin-top:14px;display:flex;gap:10px"><button class="btn sm primary" id="retry">Try again</button><a class="btn sm" href="#/cases">Back to case files</a></div></div>`;
    $('#retry').onclick = () => { ov.remove(); globes.forEach((g) => g.destroy()); mount(view); };
    return cleanup;
  }
  if (!alive) return cleanup;
  const steps = $$('#rlog div', ov); for (let i = 0; i < steps.length; i++) { steps[i].className = 'done'; if (steps[i + 1]) steps[i + 1].className = 'on'; await new Promise((r) => setTimeout(r, 260)); }
  ov.style.transition = 'opacity .6s'; ov.style.opacity = 0; setTimeout(() => { ov.remove(); rg.destroy(); globes = globes.filter((g) => g !== rg); }, 650);
  state.run = R;

  // ---------- header ----------
  const U = prettyUnits(R.units), isReg = R.query.scope === 'region' && R.n_grid > 0;
  const caseObj = R.case ? cat.cases[R.case] : null;
  const shareUrl = location.href;
  view.innerHTML = `
  <section class="run-head"><div class="glow" id="hg"></div><div class="wrap" style="position:relative">
    <div class="crumb"><a class="btn sm ghost" href="#/cases">← All case files</a>${caseObj ? `<span class="tag ${THEME_CLASS[caseObj.theme] || ''}">${esc(caseObj.theme)}</span>` : ''}<span class="tag">${isReg ? `Region · ${R.n_grid} grid cells` : 'One grid cell'}</span></div>
    <h1>${esc(R.case || R.name)}</h1>
    <div class="coord">${esc(R.name)} · ${R.where} · ${R.query.y0}–${R.query.y1} · ${U || 'units n/a'}</div>
    ${caseObj ? `<div class="ask-box">${esc(caseObj.ask)}<small><b style="color:var(--mint)">You will learn:</b> ${esc(caseObj.learn)}</small></div>` : ''}
    ${R.failed ? `<div class="take warn" style="margin-top:16px">${R.failed} grid point(s) could not be downloaded and were left out.</div>` : ''}
    <details class="adjust"><summary><span>Adjust this investigation</span><span>⚙</span></summary><div class="in" id="adj"></div></details>
  </div></section>
  <div class="tabs-wrap"><div class="wrap"><div class="tabs" role="tablist">${TABS.map(([k, l]) => `<button class="tab" role="tab" data-k="${k}">${l}</button>`).join('')}</div></div></div>
  <div class="wrap" id="panel" style="min-height:60vh"></div>`;
  const hg = createGlobe($('#hg'), { pins: [{ lat, lon, color: 0x58efd5 }], interactive: false, startLat: lat, startLon: lon, dist: 3.0, autoRotate: false }); globes.push(hg); hg.focus(lat, lon, 2.7);
  investigationForm($('#adj'), cat, { lat: R.query.lat, lon: R.query.lon, var: code, from: R.query.y0, to: R.query.y1, scope: R.query.scope, half: R.query.half, step: R.query.step }, (p) => { location.hash = runUrl(p); }, 'Re-run');

  // ---------- panels ----------
  const res = R.res, mk = res.annual_mk, tcol = res.per_decade > 0 ? 'var(--warm)' : 'var(--cool)';
  const panel = $('#panel');
  const PANELS = {
    verdict() {
      const ann = R.annual.years.map((y, i) => [y, R.annual.values[i]]).filter((p) => p[1] != null), m = ann.reduce((s, p) => s + p[1], 0) / ann.length, dev = Math.max(...ann.map((p) => Math.abs(p[1] - m))) || 1;
      const word = res.direction, hl = esc(R.headline).replace(word, `<em>${word}</em>`).replace('No significant trend', '<em>No significant trend</em>').replace('weak hint', '<em>weak hint</em>');
      panel.innerHTML = `<div class="panel">
        <div class="verdict-head ${res.confidence}">${tidy(hl, R.units)}</div>
        <p class="lede">${esc(tidy(R.body, R.units))}</p>
        <div><div class="stripes" role="img" aria-label="Warming stripes: one colour stripe per year, warm above the period average, cool below">${ann.map((p, k) => `<i style="--k:${k};background:${ramp((p[1] - m) / dev)}" title="${p[0]}: ${g3(p[1])} ${esc(U)}"></i>`).join('')}</div>
        <div class="stripe-meta"><span>${ann[0][0]}</span><span>One stripe per year. Warm = above the period average, cool = below.</span><span>${ann[ann.length - 1][0]}</span></div></div>
        <div class="stats">
          <div class="card stat"><div class="eyebrow">Rate of change</div><div class="big" style="color:${tcol}" id="cu1">0</div><div class="u">${esc(U)} per decade</div><div class="sub">95% range ${sg3(res.per_decade_lo)} to ${sg3(res.per_decade_hi)}</div></div>
          <div class="card stat"><div class="eyebrow">Total change in ${Math.round(res.span_years)} years</div><div class="big" style="color:${tcol}" id="cu2">0</div><div class="u">${esc(U)}</div><div class="sub">Typical year-to-year swing is ${g3(res.sd)} ${esc(U)}.</div></div>
          <div class="card stat"><div class="eyebrow">Agreement</div><div class="pips">${[0, 1, 2].map((i) => `<i class="${i < res.n_significant ? 'y' : ''}">${i < res.n_significant ? '✓' : '·'}</i>`).join('')}</div><span class="conf ${res.confidence}">${confLabel(res.confidence)}</span><div class="sub">${res.n_significant} of 3 tests significant at p &lt; ${res.alpha}${res.same_sign ? '' : '. Tests disagree on direction.'}</div></div>
        </div>
        ${chartBox('c-trend', 'Annual means, with the trend and its 95% slope range', 'Pale line: every month. White line: annual means. Mint: Sen\'s slope.')}
        <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn primary" id="share">🔗 Copy share link</button><a class="btn" href="${apiBase()}/api/series.csv?lat=${R.query.lat}&lon=${R.query.lon}&y0=${R.query.y0}&y1=${R.query.y1}">Download all variables (CSV)</a><button class="btn" id="rep">Download case report</button><button class="btn" id="tonb">📓 Save to notebook</button></div>
      </div>`;
      countUp($('#cu1'), res.per_decade, { signed: true }); countUp($('#cu2'), res.total_change, { signed: true });
      plot('c-trend', CH.trendFigure(R), 420);
      $('#share').onclick = async () => { try { await navigator.clipboard.writeText(shareUrl); toast('Link copied. Anyone with deSypher running can open this exact investigation.'); } catch (e) { toast('Copy the address bar to share this investigation.'); } };
      $('#rep').onclick = () => download(`desypher-report-${(R.case || R.where).replace(/[^\w]+/g, '-')}.md`, R.report, 'text/markdown');
      $('#tonb').onclick = () => show('notebook');
    },
    evidence() {
      const rows = [['Mann-Kendall + Sen\'s slope (annual)', res.annual_mk, 10], ['Seasonal Mann-Kendall (monthly)', res.seasonal_mk, 10], ['OLS on anomalies, AR(1)-corrected', res.ols, 10]];
      panel.innerHTML = `<div class="panel"><p class="lede">Three tests, three sets of assumptions, one dataset. If they agree, the signal is probably robust to the method. If they split, read the result as a lead.</p>
        <div class="scroll"><table class="table"><thead><tr><th>Test</th><th class="n">Trend per decade</th><th class="n">95% range</th><th class="n">p-value</th><th></th></tr></thead><tbody>${rows.map(([n, r]) => `<tr><td>${n}</td><td class="n ${r.slope >= 0 ? 'pos' : 'neg'}">${sg3(r.slope * 10)} ${esc(U)}</td><td class="n">${sg3(r.slope_lo * 10)} to ${sg3(r.slope_hi * 10)}</td><td class="n">${fmtP(r.p)}</td><td class="n ${r.p < res.alpha ? 'sig' : 'dim'}">${r.p < res.alpha ? '● significant' : '○ not significant'}</td></tr>`).join('')}</tbody></table></div>
        ${takeBox(`Result: <b>${confLabel(res.confidence)}</b> (${res.n_significant} of 3 tests significant at α = ${res.alpha}). The three tests use the same data, so agreement is a robustness check, not independent confirmation. Seasonal variance was widened by ×${g3(res.seasonal_mk.var_inflation)} for month-to-month memory.`)}
        <h3 class="serif" style="font-size:36px">What the months look like</h3>${chartBox('c-anom', 'Monthly anomalies', 'Each month minus the average for that calendar month. White line: 12-month running average.')}
        <h3 class="serif" style="font-size:36px">Which seasons drive the trend?</h3>${chartBox('c-month', 'Trend by calendar month', 'Solid bars with a white outline are significant on their own (p < 0.05).')}
        ${takeBox(`Neighbouring months resemble each other (lag-1 autocorrelation ${res.ols.r1.toFixed(2)}), so the regression test treats its ${res.ols.n} months as about ${Math.round(res.ols.n_eff)} independent ones.`)}</div>`;
      plot('c-anom', CH.anomalyFigure(R), 360); plot('c-month', CH.monthFigure(R), 340);
    },
    windows() {
      const rows = R.windows.rows;
      if (!rows.length) { panel.innerHTML = '<div class="panel">' + takeBox('Time-window exploration needs at least 12 annual values with 10 or more valid months each. Try a longer period.', 'warn') + '</div>'; return; }
      const up = 100 * rows.filter((r) => r.per_decade > 0 && r.p < res.alpha).length / rows.length, dn = 100 * rows.filter((r) => r.per_decade < 0 && r.p < res.alpha).length / rows.length;
      const vw = up > 0 && dn > 0 ? 'The sign flips depending on the window, so this trend is <b>not stable</b>: be careful which years you quote.' : Math.max(up, dn) >= 90 ? 'Nearly every window agrees, so the trend is <b>robust to the choice of years</b>.' : 'Windows mostly agree on direction, but many are too short or too noisy to be significant on their own.';
      const st = R.windows.stable, p = R.pettitt, t = R.then_now, big = t.rows.reduce((a, r) => (Math.abs(r.change) > Math.abs(a.change) ? r : a));
      panel.innerHTML = `<div class="panel"><p class="lede">A straight line is a summary. These tools test whether the summary is fair: does the answer depend on the years you pick, and did something change abruptly?</p>
        ${chartBox('c-heat', 'Every window of 12+ years', 'Colour = trend per decade for that start and end year. Dots mark windows that are significant on their own.')}
        ${takeBox(`Of <b>${rows.length}</b> windows of 12 or more years, <b>${up.toFixed(0)}%</b> show a significant rise, <b>${dn.toFixed(0)}%</b> a significant fall, and <b>${(100 - up - dn).toFixed(0)}%</b> no significant trend. ${vw}`)}
        ${chartBox('c-grow', 'How certainty grew as the record lengthened')}
        ${takeBox(st ? `Starting from ${st.start}, the trend became significant, and stayed significant as years were added, with a record ending in <b>${st.end}</b> (${st.n} years). This is a description of this record, not a formal test.` : 'Starting from the first year, the trend never settled into lasting significance. More years of data might change that, which is why a trend that is not yet significant is still worth reporting.')}
        <h3 class="serif" style="font-size:36px">Did something change abruptly?</h3>${chartBox('c-shift', 'Pettitt change-point test')}
        ${takeBox(p.significant ? `The Pettitt test finds a significant shift: the average moved from <b>${g3(p.before)}</b> to <b>${g3(p.after)}</b> ${esc(U)} starting in <b>${p.change_year}</b> (p = ${fmtP(p.p)}). If this fits better than a straight line, the trend is really a step.` : `No significant abrupt shift. The strongest candidate is ${p.change_year} (p = ${fmtP(p.p)}), which is within what chance produces.`)}
        ${chartBox('c-then', 'Then versus now: the seasonal cycle', `First ${t.n} years against the last ${t.n}.`)}
        ${takeBox(`Comparing the first and last ${t.n} years, the biggest change is in <b>${MONTHS[big.month - 1]}</b> (${sg3(big.change)} ${esc(U)}).`)}</div>`;
      plot('c-heat', CH.windowHeatmap(R), 480); plot('c-grow', CH.growingFigure(R), 340); plot('c-shift', CH.shiftFigure(R), 360); plot('c-then', CH.thenNowFigure(R), 340);
    },
    screen() {
      const s = R.screening;
      if (!s || !s.length) { panel.innerHTML = '<div class="panel">' + takeBox('Not enough data to screen variables.', 'warn') + '</div>'; return; }
      panel.innerHTML = `<div class="panel"><p class="lede">Every variable at <b>${R.where}</b>, ranked by how strong and how certain its trend is. p-values are corrected for testing many variables at once (Benjamini-Hochberg).</p>
        <div class="scroll"><table class="table"><thead><tr><th>Variable</th><th>Units</th><th class="n">Trend / decade</th><th class="n">Change vs. normal swing</th><th class="n">p-value</th><th class="n">Adjusted p</th><th class="n">Significant</th></tr></thead><tbody>${s.map((r) => `<tr><td><a href="${runUrl({ lat: R.query.lat, lon: R.query.lon, var: r.variable, from: R.query.y0, to: R.query.y1 })}">${esc(r.name)}</a></td><td class="mono dim">${esc(prettyUnits(r.units))}</td><td class="n ${r.per_decade >= 0 ? 'pos' : 'neg'}">${sg3(r.per_decade)}</td><td class="n">${r.signal_to_noise == null ? '—' : sg3(r.signal_to_noise)}</td><td class="n">${fmtP(r.p)}</td><td class="n">${fmtP(r.q_fdr)}</td><td class="n ${r.significant ? 'sig' : 'dim'}">${r.significant ? '● yes' : '○ no'}</td></tr>`).join('')}</tbody></table></div>
        ${chartBox('c-scr', 'Total change in units of normal swing')}
        ${takeBox('Related variables move together, so they are not independent discoveries. Treat each row as a lead to investigate. Click a variable to run the full investigation on it.', 'warn')}
        ${R.correlations ? `<h3 class="serif" style="font-size:36px">What moves with what?</h3><p class="muted">Correlations between the seasonally-adjusted monthly values. Strong links hint at the process behind a trend (for example, warmer air holding more water vapour). Correlation is not causation.</p>${chartBox('c-corr', '')}` : ''}</div>`;
      plot('c-scr', CH.screeningFigure(R), Math.max(340, s.length * 34 + 90)); if (R.correlations) plot('c-corr', CH.corrFigure(R), 620);
    },
    compare() {
      const opts = Object.entries(cat.cases).filter(([, c]) => !(c.lat === R.query.lat && c.lon === R.query.lon));
      panel.innerHTML = `<div class="panel"><p class="lede">Compare <b>${esc(R.name.toLowerCase())}</b> at ${R.where} with a second place over the same years. Trends can differ between places, even when one process drives both.</p>
        <div class="card"><div class="custom"><label class="field wide"><span>Second place</span><select class="input" id="cp"><option value="custom">Enter coordinates</option>${opts.map(([n]) => `<option value="${esc(n)}">${esc(n)}</option>`).join('')}</select></label>
        <label class="field"><span>Latitude</span><input class="input" id="cla" type="number" step="0.5" min="-90" max="90" value="51"></label><label class="field"><span>Longitude</span><input class="input" id="clo" type="number" step="0.5" min="-180" max="180" value="10"></label>
        <div class="field wide"><button class="btn primary" id="cgo">Compare ↗</button></div></div><p id="cerr" class="dim" style="margin-top:10px;font-size:14px"></p></div><div id="cout"></div></div>`;
      const syncC = () => { const v = $('#cp').value; const c = cat.cases[v]; if (c) { $('#cla').value = c.lat; $('#clo').value = c.lon; } $('#cla').disabled = $('#clo').disabled = v !== 'custom'; };
      $('#cp').onchange = syncC; syncC();
      $('#cgo').onclick = async () => {
        const la = +$('#cla').value, lo = +$('#clo').value; if (!(la >= -90 && la <= 90 && lo >= -180 && lo <= 180) || $('#cla').value === '' || $('#clo').value === '') { $('#cerr').textContent = 'Enter a valid latitude and longitude.'; return; }
        const label = $('#cp').value === 'custom' ? latlon(la, lo) : $('#cp').value; $('#cerr').textContent = ''; $('#cgo').disabled = true; $('#cgo').textContent = 'Fetching the second place…';
        try {
          const X = await api('compare', { lat: R.query.lat, lon: R.query.lon, lat2: la, lon2: lo, code, y0: R.query.y0, y1: R.query.y1 });
          const d = X.diff;
          $('#cout').innerHTML = `<div class="panel" style="padding-top:20px">${chartBox('c-cmp', 'Annual means at both places', 'Dashed lines: Sen\'s slope for each place.')}
            <div class="scroll"><table class="table"><thead><tr><th>Place</th><th class="n">Trend (${esc(prettyUnits(X.units))}/decade)</th><th class="n">95% range</th><th class="n">p-value</th><th>Test agreement</th></tr></thead><tbody>${[[R.where, X.a], [label, X.b]].map(([n, r]) => `<tr><td>${esc(n)}</td><td class="n">${sg3(r.per_decade)}</td><td class="n">${sg3(r.lo)} to ${sg3(r.hi)}</td><td class="n">${fmtP(r.p)}</td><td>${confLabel(r.confidence)}</td></tr>`).join('')}</tbody></table></div>
            ${takeBox(d.p < res.alpha ? `The gap between the two places is <b>${d.slope_per_decade > 0 ? 'widening' : 'narrowing'}</b> by ${g3(Math.abs(d.slope_per_decade))} ${esc(prettyUnits(X.units))} per decade (p = ${fmtP(d.p)}): ${esc(R.where)} is trending ${d.slope_per_decade > 0 ? 'up' : 'down'} relative to ${esc(label)}.` : `No significant difference in trend between the two places (p = ${fmtP(d.p)}).`)}
            ${X.opposite ? takeBox('Opposite significant trends in two places: the pattern this challenge asks you to look for.', 'ok') : ''}</div>`;
          plot('c-cmp', CH.compareFigure(X, R.where, label, R.name), 400);
        } catch (e) { $('#cerr').textContent = 'Could not get the data. ' + e.message; $('#cerr').style.color = 'var(--rose)'; }
        $('#cgo').disabled = false; $('#cgo').textContent = 'Compare ↗';
      };
    },
    map() {
      if (!isReg) { panel.innerHTML = `<div class="panel"><div class="card" style="padding:34px"><div class="eyebrow">Region map</div><h3 class="serif" style="font-size:38px;margin:10px 0">See where it rises and where it falls.</h3><p class="muted" style="max-width:560px">Switch the scope to <b>Region map</b> and re-run. deSypher fetches a grid of cells around this place and draws the trend at every one.</p><button class="btn primary" style="margin-top:18px" id="mr">Re-run as a region ↗</button></div></div>`; $('#mr').onclick = () => { location.hash = runUrl({ lat: R.query.lat, lon: R.query.lon, var: code, from: R.query.y0, to: R.query.y1, scope: 'region', half: 2, step: 1 }); }; return; }
      const gt = R.grid || [];
      if (!gt.length) { panel.innerHTML = '<div class="panel">' + takeBox('No grid point had enough data.', 'warn') + '</div>'; return; }
      const up = gt.filter((r) => r.per_decade > 0), dn = gt.filter((r) => r.per_decade < 0), su = up.filter((r) => r.significant).length, sd = dn.filter((r) => r.significant).length, m = Math.max(...gt.map((r) => Math.abs(r.per_decade))) || 1;
      panel.innerHTML = `<div class="panel"><div class="map-box" id="tm"></div><div class="legend"><span>${sg3(-m)}</span><div class="bar"></div><span>${sg3(m)} ${esc(U)} per decade · outlined = significant</span></div>
        ${takeBox(`<b>${up.length}</b> cells rising (${su} significant) and <b>${dn.length}</b> falling (${sd} significant), out of ${gt.length}.`)}${up.length && dn.length ? takeBox('Opposite trends inside one region: the pattern this challenge asks you to look for.', 'ok') : ''}
        <p class="dim" style="font-size:13px">Cells are sampled grid points on NASA POWER's grid, not polygons. The headline verdict uses the unweighted mean of the sampled points. Screening and correlations stay at the central point.</p></div>`;
      const map = L.map('tm', { zoomControl: true, minZoom: 2 });
      L.tileLayer('https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_ShadedRelief_Bathymetry/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg', { maxNativeZoom: 8, maxZoom: 10, attribution: 'NASA Blue Marble · NASA POWER' }).addTo(map);
      const step = R.query.step, grp = L.featureGroup();
      gt.forEach((r) => { L.rectangle([[r.lat - step / 2, r.lon - step / 2], [r.lat + step / 2, r.lon + step / 2]], { color: r.significant ? '#fff' : 'rgba(0,0,0,0)', weight: r.significant ? 2 : 0, fillColor: ramp(r.per_decade / m), fillOpacity: .82 }).bindTooltip(`${r.lat.toFixed(1)}, ${r.lon.toFixed(1)}<br>${sg3(r.per_decade)} ${U} per decade<br>p = ${fmtP(r.p)}`).addTo(grp); });
      grp.addTo(map); map.fitBounds(grp.getBounds().pad(0.2)); setTimeout(() => map.invalidateSize(), 100); cleanups.push(() => map.remove());
    },
    learn() {
      panel.innerHTML = `<div class="panel prose"><h4 style="margin-top:0">What is ${esc(R.name.toLowerCase())}?</h4><p>${esc(R.about)}</p>
      <h4>How to read the result</h4><ul><li><b>Rate of change</b> is Sen's slope: the median of every pairwise slope in the data, so one odd year barely moves it.</li><li><b>95% confidence range:</b> if it excludes zero, the trend is significant at the 5% level.</li><li><b>p-value:</b> the chance of seeing a trend this strong if nothing were really changing. Smaller means stronger evidence.</li><li><b>Anomaly:</b> a month's value minus the average for that calendar month. Removing the seasons stops summer-versus-winter swings from hiding a slow trend.</li><li><b>Strong, Moderate, Weak agreement, or No significant trend:</b> how many of the three complementary tests find a significant trend (3, 2, 1, 0). Strong also needs all three to agree on direction.</li><li><b>Time windows:</b> every start and end year of 12+ years. If the colour flips across the map, the conclusion depends on the years you choose.</li><li><b>Abrupt shift (Pettitt):</b> tests for one sudden change in the average. It can fit better than a straight line after events such as a drought or a change in air pollution.</li></ul>
      <h4>Where the data comes from</h4><p>NASA POWER monthly data on a parameter-dependent grid, 1981 to present. Meteorology comes from the <b>MERRA-2</b> global model (NASA GMAO), which assimilates satellite and surface observations. Solar fluxes use <b>CERES</b> satellite data. Precipitation is model output corrected against observations.</p>
      <h4>What it cannot tell you</h4><ul><li>Reanalysis trends can include artefacts when the mix of observing instruments changes. Confirm important findings with AIRS, GPM IMERG, MODIS or OMI through NASA Giovanni or GES DISC.</li><li>It tests linear trends and one abrupt shift. Cycles that rise and fall repeatedly are not modelled.</li><li>Natural cycles such as El Niño, the monsoon and decadal swings can create apparent trends over a few decades.</li><li>A trend that is not yet significant can become significant with a longer record, so it is still worth reporting.</li></ul>
      ${caseObj ? '' : ''}<p><a href="#/field">Open the full field guide →</a></p></div>`;
    },
    health() {
      const H = R.health, years = Object.entries(H.by_year);
      panel.innerHTML = `<div class="panel"><h3 class="serif" style="font-size:36px">Inspect the evidence before the verdict</h3>
        <div class="metrics"><div class="card"><div class="eyebrow">Monthly coverage</div><div class="big">${(100 * H.available / H.expected).toFixed(1)}%</div></div><div class="card"><div class="eyebrow">Missing months</div><div class="big">${H.missing}</div></div><div class="card"><div class="eyebrow">Usable years (10+ months)</div><div class="big">${res.n_years}</div></div></div>
        <p class="muted">Coverage describes returned records, not their accuracy. Regional averages may use different numbers of cells when records are missing.</p>
        <div class="card"><div class="eyebrow" style="margin-bottom:12px">Months returned per year</div><div class="cov">${years.map(([y, c]) => `<div class="${c < 12 ? 'part' : ''}"><b>${y}</b>${c}/12<i style="width:${c / 12 * 100}%"></i></div>`).join('')}</div></div>
        <div class="card mono" style="font-size:13px;line-height:2;color:var(--mute)">Point data fetched (UTC): ${esc(R.retrieved)}<br>Source: NASA POWER monthly point API<br>Requested coordinates: ${R.where}<br>Parameter: ${code} · Returned units: ${esc(R.units || 'n/a')}</div>
        ${H.unavailable.length ? takeBox('Unavailable variables: ' + H.unavailable.join(', '), 'warn') : ''}
        <a class="btn" href="/api/series.csv?lat=${R.query.lat}&lon=${R.query.lon}&y0=${R.query.y0}&y1=${R.query.y1}">Download all returned variables · CSV</a>
        <p class="dim" style="font-size:13px">Requested coordinates are not the product's native resolution. Grid spacing and temporal coverage differ by parameter; nearby requests may sample the same native cell.</p></div>`;
    },
    notebook() {
      panel.innerHTML = `<div class="panel"><div class="card"><div class="eyebrow">Your observation or follow-up question</div><textarea class="input" id="nt" maxlength="2000" style="margin:14px 0" placeholder="What stood out? What would you check next?"></textarea><button class="btn primary" id="ns">Save this finding to notebook</button></div><div class="notes" id="nl"></div></div>`;
      noteList($('#nl'));
      $('#ns').onclick = () => {
        if (state.notes.length >= 100) return toast('Notebook limit reached (100 records). Export your notes first.');
        state.notes.push({ place: R.case || R.where, variable: code, years: `${R.query.y0}–${R.query.y1}`, trend_per_decade: res.per_decade, units: R.units || '', confidence: res.confidence, note: $('#nt').value, latitude: R.query.lat, longitude: R.query.lon, source: 'NASA POWER', retrieved: R.retrieved });
        saveNotes(); noteList($('#nl')); $('#nt').value = ''; toast('Finding saved in this browser. Export your notebook to keep a copy.');
      };
    },
  };
  const cleanups = [];
  function show(k) {
    cleanups.splice(0).forEach((f) => f());
    $$('.tab').forEach((t) => t.classList.toggle('on', t.dataset.k === k));
    history.replaceState(null, '', location.hash.replace(/&?tab=\w+/, '') + (location.hash.includes('?') ? '&' : '?') + 'tab=' + (['verdict', 'evidence', 'windows'].includes(k) ? k : 'verdict'));
    PANELS[k](); enhance(panel);
    const tb = $('.tabs-wrap'); if (scrollY > tb.offsetTop) scrollTo({ top: tb.offsetTop - 60, behavior: 'smooth' });
  }
  $$('.tab').forEach((t) => t.onclick = () => show(t.dataset.k));
  show(wantTab);
  return () => { cleanups.forEach((f) => f()); cleanup(); };
}
