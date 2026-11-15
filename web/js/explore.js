// explore.js - 20 searchable case files, plus an investigation of your own.
import { ico, confLabel, $, $$, esc, latlon } from './util.js';
import { investigationForm } from './form.js';
import { THEME_CLASS, runUrl } from './landing.js';

export function mount(view, state) {
  const cat = state.cat, entries = Object.entries(cat.cases);
  let theme = 'All', q = '';
  view.innerHTML = `<div class="wrap page">
    <div class="page-head"><div class="eyebrow">Mission control</div><h1 class="serif">Choose a <em>question</em> worth asking.</h1>
      <p>Every case file is a question, never a conclusion. The verdict always comes from the data you download a moment later.</p></div>
    <div class="toolbar">
      <div class="search"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input class="input" id="q" placeholder="Search ${entries.length} case files: Arctic, rain, India, wind…" aria-label="Search case files"></div>
      ${['All', ...cat.themes].map((t) => `<button class="chip ${t === 'All' ? 'on' : ''}" data-t="${esc(t)}">${esc(t)}</button>`).join('')}
      <button class="btn sm" id="surprise">${ico('dice', 16)} Surprise me</button>
    </div>
    <div class="grid g3" id="cases"></div>
    <div class="card" style="margin-top:44px" id="custom-card"><div class="eyebrow">Your own question</div><h2 class="serif" style="font-size:42px;margin:10px 0 22px">Investigate <em style="color:var(--mint)">anywhere</em>.</h2><div id="cform"></div></div>
  </div>`;
  const list = $('#cases');
  const draw = () => {
    const items = entries.filter(([n, c]) => (theme === 'All' || c.theme === theme) && (!q || (n + ' ' + c.ask + ' ' + c.learn + ' ' + cat.variables[c.var].name + ' ' + c.theme).toLowerCase().includes(q)));
    list.innerHTML = items.length ? items.map(([n, c], i) => `
      <article class="card hover case" tabindex="0" role="link" data-n="${esc(n)}" style="animation:rise .5s var(--ease) both;animation-delay:${Math.min(i, 9) * 40}ms">
        <div class="top"><span class="tag ${THEME_CLASS[c.theme] || ''}">${esc(c.theme)}</span><span class="mono dim" style="font-size:12px">${latlon(c.lat, c.lon)}</span></div>
        <h3>${esc(n)}</h3><div class="mono dim" style="font-size:12px">MEASURES · ${esc(cat.variables[c.var].name.toUpperCase())}</div>
        <p class="ask">${esc(c.ask)}</p><div class="learn"><b>You will learn:</b> ${esc(c.learn)}</div>
        <div class="go"><span>INVESTIGATE</span><span class="arr">↗</span></div></article>`).join('') : '<p class="muted">No case file matches. Try a broader search, or investigate your own coordinates below.</p>';
    $$('.case', list).forEach((el) => { const go = () => { const c = cat.cases[el.dataset.n]; location.hash = runUrl({ lat: c.lat, lon: c.lon, var: c.var }); }; el.onclick = go; el.onkeydown = (e) => { if (e.key === 'Enter') go(); }; });
    import('./util.js').then((u) => u.enhance(list));
  };
  $('#q').oninput = (e) => { q = e.target.value.trim().toLowerCase(); draw(); };
  $$('[data-t]').forEach((b) => b.onclick = () => { theme = b.dataset.t; $$('[data-t]').forEach((x) => x.classList.toggle('on', x === b)); draw(); });
  $('#surprise').onclick = () => { const [, c] = entries[Math.floor(Math.random() * entries.length)]; location.hash = runUrl({ lat: c.lat, lon: c.lon, var: c.var }); };
  investigationForm($('#cform'), cat, {}, (p) => { location.hash = runUrl(p); });
  draw();
}
