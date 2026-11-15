// charts.js - Plotly figures for an investigation result (all numbers come from the Python backend).
import { MONTHS, g3, sg3, fmtP, RAMP_SCALE, prettyUnits } from './util.js';

const C = { ink: '#f6f1e7', mute: '#b4b0a7', dim: '#7c7971', grid: 'rgba(180,200,255,.09)', mint: '#f6f1e7', warm: '#ff9d6c', cool: '#6cb8ff', amber: '#ffbf5e' };
const base = (extra = {}) => ({
  paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)', font: { family: 'Space Grotesk, system-ui, sans-serif', color: C.mute, size: 13 },
  margin: { l: 56, r: 22, t: 22, b: 46 }, hoverlabel: { bgcolor: '#0b0b0e', bordercolor: '#f6f1e7', font: { family: 'Space Grotesk', color: '#f6f1e7' } },
  xaxis: { gridcolor: C.grid, zeroline: false, linecolor: C.grid, tickfont: { color: C.dim } },
  yaxis: { gridcolor: C.grid, zeroline: false, linecolor: C.grid, tickfont: { color: C.dim } },
  legend: { orientation: 'h', y: 1.12, font: { color: C.mute } }, ...extra,
});
const cfg = { displaylogo: false, responsive: true, displayModeBar: 'hover', modeBarButtonsToRemove: ['lasso2d', 'select2d', 'autoScale2d'] };

export function draw(el, data, layout, height = 380) {
  el.style.height = height + 'px';
  Plotly.react(el, data, { ...layout, height, autosize: true }, cfg);
}

const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
export function monthlyDates(m) { const [y0, mo0] = m.start.split('-').map(Number); return m.values.map((_, i) => { const t = (mo0 - 1) + i; return `${y0 + Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}-15`; }); }

export function trendFigure(R) {
  const { years, values } = R.annual, ok = years.map((y, i) => [y, values[i]]).filter((p) => p[1] != null);
  const mk = R.res.annual_mk, ys = ok.map((p) => p[0]), vs = ok.map((p) => p[1]);
  const line = (s, ic) => ys.map((y) => ic + s * y);
  const mid = (ys[0] + ys[ys.length - 1]) / 2, vmid = mk.intercept + mk.slope * mid;
  const band = (s) => ys.map((y) => vmid + s * (y - mid));
  const col = mk.slope >= 0 ? C.warm : C.cool;
  const data = [
    { x: monthlyDates(R.monthly), y: R.monthly.values, type: 'scatter', mode: 'lines', name: 'Monthly', line: { width: 1, color: 'rgba(160,185,255,.28)' }, hovertemplate: '%{x|%b %Y}: %{y:.3g}<extra>monthly</extra>' },
    { x: ys, y: band(mk.slope_hi), mode: 'lines', line: { width: 0 }, showlegend: false, hoverinfo: 'skip' },
    { x: ys, y: band(mk.slope_lo), mode: 'lines', line: { width: 0 }, fill: 'tonexty', fillcolor: 'rgba(246,241,231,.13)', name: '95% slope range', hoverinfo: 'skip' },
    { x: ys, y: vs, mode: 'lines+markers', name: 'Annual mean', line: { color: C.ink, width: 2.2, shape: 'spline', smoothing: .4 }, marker: { size: 7, color: vs.map((v) => (v >= mean(vs) ? C.warm : C.cool)), line: { color: '#04070f', width: 1.5 } }, hovertemplate: '%{x}: %{y:.3g}<extra>annual mean</extra>' },
    { x: [ys[0], ys[ys.length - 1]], y: [line(mk.slope, mk.intercept)[0], line(mk.slope, mk.intercept)[ys.length - 1]], mode: 'lines', name: `Sen's slope ${sg3(R.res.per_decade)} per decade`, line: { color: C.mint, width: 3, dash: 'solid' } },
  ];
  return [data, base({ yaxis: { ...base().yaxis, title: { text: prettyUnits(R.units), font: { size: 12 } } }, xaxis: { ...base().xaxis, range: [ys[0] - 1, ys[ys.length - 1] + 1] } })];
}

export function anomalyFigure(R) {
  const d = monthlyDates(R.anomalies), v = R.anomalies.values;
  const roll = v.map((_, i) => { const s = v.slice(Math.max(0, i - 11), i + 1).filter((x) => x != null); return i < 11 || s.length < 9 ? null : mean(s); });
  return [[
    { x: d, y: v, type: 'bar', name: 'Monthly anomaly', marker: { color: v.map((x) => (x >= 0 ? C.warm : C.cool)), opacity: .75 }, hovertemplate: '%{x|%b %Y}: %{y:+.3g}<extra></extra>' },
    { x: d, y: roll, mode: 'lines', name: '12-month average', line: { color: '#fff', width: 2 }, connectgaps: false },
  ], base({ bargap: 0, yaxis: { ...base().yaxis, title: { text: `Anomaly (${prettyUnits(R.units)})`, font: { size: 12 } } } })];
}

export function monthFigure(R) {
  const rows = R.per_month;
  return [[{ x: rows.map((r) => MONTHS[r.month - 1]), y: rows.map((r) => r.slope_per_decade), type: 'bar', marker: { color: rows.map((r) => (r.slope_per_decade >= 0 ? C.warm : C.cool)), opacity: rows.map((r) => (r.p < R.res.alpha ? 1 : .35)), line: { color: rows.map((r) => (r.p < R.res.alpha ? '#fff' : 'rgba(0,0,0,0)')), width: 1.5 } },
    customdata: rows.map((r) => fmtP(r.p)), hovertemplate: '%{x}: %{y:+.3g} per decade<br>p = %{customdata}<extra></extra>' }],
  base({ yaxis: { ...base().yaxis, title: { text: `${prettyUnits(R.units)} per decade`, font: { size: 12 } } } })];
}

export function windowHeatmap(R) {
  const rows = R.windows.rows, starts = [...new Set(rows.map((r) => r.start))].sort((a, b) => a - b), ends = [...new Set(rows.map((r) => r.end))].sort((a, b) => a - b);
  const z = starts.map(() => ends.map(() => null)), text = starts.map(() => ends.map(() => ''));
  const sx = [], sy = [];
  rows.forEach((r) => { const i = starts.indexOf(r.start), j = ends.indexOf(r.end); z[i][j] = r.per_decade; text[i][j] = `${r.start}–${r.end} (${r.n} yrs)<br>${sg3(r.per_decade)} per decade<br>p = ${fmtP(r.p)}`; if (r.p < R.res.alpha) { sx.push(r.end); sy.push(r.start); } });
  const m = Math.max(...rows.map((r) => Math.abs(r.per_decade)));
  return [[
    { type: 'heatmap', x: ends, y: starts, z, text, hoverinfo: 'text', colorscale: RAMP_SCALE, zmin: -m, zmax: m, xgap: 1, ygap: 1, colorbar: { title: { text: `per decade`, font: { size: 11 } }, thickness: 10, outlinewidth: 0, tickfont: { color: C.dim } } },
    { type: 'scatter', mode: 'markers', x: sx, y: sy, marker: { size: 4, color: '#04070f', symbol: 'circle' }, name: 'p < 0.05', hoverinfo: 'skip' },
  ], base({ xaxis: { ...base().xaxis, title: { text: 'Window ends', font: { size: 12 } } }, yaxis: { ...base().yaxis, title: { text: 'Window starts', font: { size: 12 } }, autorange: 'reversed' }, legend: { orientation: 'h', y: 1.1 } })];
}

export function growingFigure(R) {
  const s0 = Math.min(...R.windows.rows.map((r) => r.start)), g = R.windows.rows.filter((r) => r.start === s0).sort((a, b) => a.end - b.end);
  return [[
    { x: g.map((r) => r.end), y: g.map((r) => r.per_decade), mode: 'lines+markers', line: { color: C.mint, width: 2.5 }, marker: { size: 10, color: g.map((r) => (r.p < R.res.alpha ? C.mint : '#04070f')), line: { color: C.mint, width: 2 } }, customdata: g.map((r) => fmtP(r.p)), hovertemplate: `${s0}–%{x}: %{y:+.3g} per decade<br>p = %{customdata}<extra></extra>` },
  ], base({ showlegend: false, xaxis: { ...base().xaxis, title: { text: `Record ends (always starting ${s0}); filled = significant`, font: { size: 12 } } }, yaxis: { ...base().yaxis, title: { text: `${prettyUnits(R.units)} per decade`, font: { size: 12 } } } })];
}

export function shiftFigure(R) {
  const { years, values } = R.annual, ok = years.map((y, i) => [y, values[i]]).filter((p) => p[1] != null), p = R.pettitt, ys = ok.map((q) => q[0]);
  const y0 = ys[0], y1 = ys[ys.length - 1];
  return [[
    { x: ys, y: ok.map((q) => q[1]), mode: 'lines+markers', line: { color: C.ink, width: 1.8 }, marker: { size: 6, color: C.ink }, name: 'Annual mean' },
    { x: [y0, p.change_year - 0.5], y: [p.before, p.before], mode: 'lines', line: { color: C.cool, width: 4 }, name: `Before: ${g3(p.before)}` },
    { x: [p.change_year - 0.5, y1], y: [p.after, p.after], mode: 'lines', line: { color: C.warm, width: 4 }, name: `After: ${g3(p.after)}` },
  ], base({ shapes: [{ type: 'line', x0: p.change_year - 0.5, x1: p.change_year - 0.5, yref: 'paper', y0: 0, y1: 1, line: { color: p.significant ? C.mint : C.dim, width: 1.5, dash: 'dot' } }],
    annotations: [{ x: p.change_year - 0.5, yref: 'paper', y: 1, text: `${p.significant ? 'Shift' : 'Candidate'}: ${p.change_year}`, showarrow: false, font: { color: p.significant ? C.mint : C.mute, size: 12 }, yanchor: 'bottom' }], yaxis: { ...base().yaxis, title: { text: prettyUnits(R.units), font: { size: 12 } } } })];
}

export function thenNowFigure(R) {
  const t = R.then_now, rows = t.rows, [e0, e1] = t.early.length ? [t.early[0], t.early[t.early.length - 1]] : [0, 0], [l0, l1] = [t.late[0], t.late[t.late.length - 1]];
  return [[
    { x: rows.map((r) => MONTHS[r.month - 1]), y: rows.map((r) => r.early), mode: 'lines+markers', name: `${e0}–${e1}`, line: { color: C.cool, width: 2.5, shape: 'spline' } },
    { x: rows.map((r) => MONTHS[r.month - 1]), y: rows.map((r) => r.late), mode: 'lines+markers', name: `${l0}–${l1}`, line: { color: C.warm, width: 2.5, shape: 'spline' }, fill: 'tonexty', fillcolor: 'rgba(255,157,108,.07)' },
  ], base({ yaxis: { ...base().yaxis, title: { text: prettyUnits(R.units), font: { size: 12 } } } })];
}

export function screeningFigure(R) {
  const s = R.screening;
  return [[{ type: 'bar', orientation: 'h', x: s.map((r) => r.signal_to_noise), y: s.map((r) => r.name), marker: { color: s.map((r) => (r.signal_to_noise >= 0 ? C.warm : C.cool)), opacity: s.map((r) => (r.significant ? 1 : .3)) },
    hovertemplate: '%{y}<br>%{x:+.2f} × normal swing<extra></extra>' }],
  base({ margin: { l: 210, r: 22, t: 12, b: 46 }, yaxis: { ...base().yaxis, autorange: 'reversed' }, xaxis: { ...base().xaxis, title: { text: 'Total change in units of normal year-to-year swing (faded = not significant)', font: { size: 12 } } } })];
}

export function corrFigure(R) {
  const c = R.correlations;
  return [[{ type: 'heatmap', x: c.names, y: c.names, z: c.z, zmin: -1, zmax: 1, colorscale: RAMP_SCALE, xgap: 2, ygap: 2, hovertemplate: '%{y} × %{x}<br>r = %{z:.2f}<extra></extra>', colorbar: { thickness: 10, outlinewidth: 0, tickfont: { color: C.dim } } }],
  base({ margin: { l: 190, r: 20, t: 10, b: 170 }, xaxis: { ...base().xaxis, tickangle: -45, showgrid: false }, yaxis: { ...base().yaxis, autorange: 'reversed', showgrid: false } })];
}

export function compareFigure(X, labA, labB, name) {
  const mk = (r, col, lab) => {
    const ok = r.annual.years.map((y, i) => [y, r.annual.values[i]]).filter((p) => p[1] != null), ys = ok.map((p) => p[0]);
    return [{ x: ys, y: ok.map((p) => p[1]), mode: 'lines+markers', name: lab, line: { color: col, width: 2.2 }, marker: { size: 6 } },
      { x: [ys[0], ys[ys.length - 1]], y: [r.intercept + r.slope * ys[0], r.intercept + r.slope * ys[ys.length - 1]], mode: 'lines', name: `${lab} trend`, line: { color: col, width: 2, dash: 'dash' }, showlegend: false }];
  };
  return [[...mk(X.a, C.mint, labA), ...mk(X.b, C.amber, labB)], base({ yaxis: { ...base().yaxis, title: { text: `${name} (${prettyUnits(X.units)})`, font: { size: 12 } } } })];
}
