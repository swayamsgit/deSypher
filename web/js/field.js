// field.js - the data detective's field guide: method, jargon, variable library, data sources and limits.
import { $, esc } from './util.js';
import { CONTENT } from './content.js';

export function mount(view, state) {
  const cat = state.cat, v = Object.entries(cat.variables);
  view.innerHTML = `<div class="wrap page prose">
    <div class="page-head"><div class="eyebrow">Field guide</div><h1 class="serif">How to read the <em style="color:var(--mint)">signal</em>.</h1><p>Plain language for trends, significance, and the limits of the data. Read it once and every verdict makes more sense.</p></div>
    <div class="grid g2" style="margin-bottom:40px">${CONTENT.guide.map(([q, a]) => `<details class="card" style="padding:0"><summary style="cursor:pointer;padding:22px 26px;font-size:18px;list-style:none">${esc(q)}</summary><p style="padding:0 26px 24px;color:var(--mute)">${esc(a)}</p></details>`).join('')}</div>
    <h4>The three tests in one line each</h4>
    <ul><li><b>Mann-Kendall + Sen's slope</b> compares every pair of annual means; the rate is the median pairwise slope.</li><li><b>Seasonal Mann-Kendall</b> does it within each calendar month and adds up the evidence, widening variance for month-to-month memory.</li><li><b>Regression on anomalies</b> fits a line after removing the seasonal cycle, with an AR(1) correction to the effective sample size.</li></ul>
    <p>They are complementary methods on the same data, not independent evidence. Screening across variables uses Benjamini-Hochberg adjusted p-values. The abrupt-shift check is a Pettitt test.</p>
    <h4>Where the data comes from</h4>
    <div class="scroll"><table class="table"><thead><tr><th>Source</th><th>What it gives</th><th>Link</th></tr></thead><tbody>
      <tr><td>NASA POWER</td><td>The monthly point data this tool downloads, parameter-dependent grid, 1981 to present</td><td><a href="https://power.larc.nasa.gov" target="_blank" rel="noopener">power.larc.nasa.gov</a></td></tr>
      <tr><td>MERRA-2</td><td>NASA's global atmospheric reanalysis behind most of the meteorology</td><td><a href="https://gmao.gsfc.nasa.gov/reanalysis/MERRA-2/" target="_blank" rel="noopener">gmao.gsfc.nasa.gov</a></td></tr>
      <tr><td>CERES</td><td>Satellite measurements of sunlight and heat at the surface</td><td><a href="https://ceres.larc.nasa.gov" target="_blank" rel="noopener">ceres.larc.nasa.gov</a></td></tr>
      <tr><td>Giovanni and GES DISC</td><td>Where to cross-check with AIRS, GPM IMERG, MODIS, OMI and GLDAS</td><td><a href="https://giovanni.gsfc.nasa.gov/giovanni/" target="_blank" rel="noopener">giovanni.gsfc.nasa.gov</a></td></tr>
      <tr><td>NASA GIBS</td><td>The Blue Marble, Black Marble and MODIS true-colour imagery in the globe and Earth lounge</td><td><a href="https://earthdata.nasa.gov/gibs" target="_blank" rel="noopener">earthdata.nasa.gov/gibs</a></td></tr></tbody></table></div>
    <h4>Variable library: all ${v.length} measurements</h4>
    <div class="scroll"><table class="table"><thead><tr><th>Code</th><th>Name</th><th>Family</th><th>Units</th><th>What it measures</th></tr></thead><tbody>${v.map(([k, x]) => `<tr><td class="mono">${k}</td><td>${esc(x.name)}</td><td>${esc(x.family)}</td><td class="mono">${esc(x.units)}</td><td class="muted">${esc(x.about)}</td></tr>`).join('')}</tbody></table></div>
    <h4>What it cannot tell you</h4>
    <ul><li>Reanalysis trends can include artefacts when the mix of observing instruments changes. Confirm important findings with AIRS, GPM IMERG, MODIS or OMI through NASA Giovanni or GES DISC.</li><li>It tests linear trends and one abrupt shift. Cycles that rise and fall repeatedly are not modelled.</li><li>Natural cycles such as El Niño, the monsoon and decadal swings can create apparent trends over a few decades.</li><li>POWER's regional meteorology cannot measure street-level urban heat islands, tides, salinity, water quality or upper-atmosphere profiles.</li><li>A trend that is not yet significant can become significant with a longer record, so it is still worth reporting.</li></ul>
  </div>`;
}
