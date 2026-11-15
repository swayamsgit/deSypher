// demo.js - Demo theater: two playable walkthroughs over a real-imagery globe. Instructional, no measured results.
import { ico, confLabel, $, $$, esc } from './util.js';
import { createGlobe } from './globe.js';
import { runUrl } from './landing.js';

const TOUR_CASE = { 'Arctic warming': 'Svalbard, Arctic', 'Rainforest rainfall': 'Southern Amazon' };
const DUR = 8000;

export function mount(view, state) {
  const cat = state.cat, names = Object.keys(cat.tours);
  let tour = names[0], i = 0, timer = null, playing = false, globe = null;
  view.innerHTML = `<div class="wrap page">
    <div class="page-head"><div class="eyebrow">Demo theater</div><h1 class="serif">A flight simulator for your <em style="color:var(--mint)">first investigation</em>.</h1>
    <p>Two playable walkthroughs. No download needed, and no invented results: these explain the workflow, then you can run the real thing on NASA data.</p></div>
    <div class="toolbar" id="tabs">${names.map((n) => `<button class="chip" data-n="${esc(n)}">${esc(n)}</button>`).join('')}</div>
    <div class="theater"><div id="tg" style="position:absolute;inset:0"></div><div class="slide" id="slide"></div></div></div>`;
  const place = () => { const c = cat.cases[TOUR_CASE[tour]]; return c; };
  function mk() { globe?.destroy(); const c = place(); globe = createGlobe($('#tg'), { pins: [{ lat: c.lat, lon: c.lon, color: 0x58efd5 }], interactive: false, startLat: c.lat, startLon: c.lon - 60, dist: 3, autoRotate: false, offsetX: innerWidth > 760 ? 0.2 : 0 }); globe.focus(c.lat, c.lon, 2.6); }
  function draw(animate = true) {
    const slides = cat.tours[tour], s = slides[i], el = $('#slide');
    el.innerHTML = `<div class="prog ${playing ? '' : 'paused'}">${slides.map((_, k) => `<i class="${k < i ? 'done' : k === i ? 'cur' : ''}" style="--dur:${DUR}ms"></i>`).join('')}</div>
      <div class="${animate ? 'anim' : ''}"><div class="n">${esc(s[0])}</div><h2>${esc(s[1])}</h2><p>${esc(s[2])}</p><div class="meta">${esc(s[3])}</div></div>
      <div class="controls"><button class="btn sm primary" id="play">${playing ? ico('pause', 14) + ' Pause' : ico('play', 14) + ' Play tour'}</button><button class="btn sm" id="prev" ${i === 0 ? 'disabled' : ''}>← Back</button><button class="btn sm" id="next" ${i === slides.length - 1 ? 'disabled' : ''}>Next →</button><button class="btn sm ghost" id="rs">↺ Restart</button>
      <a class="btn sm" style="margin-left:auto" href="${runUrl({ lat: place().lat, lon: place().lon, var: place().var })}">Run this example with NASA data ↗</a></div>`;
    $('#play').onclick = toggle; $('#prev').onclick = () => go(i - 1); $('#next').onclick = () => go(i + 1); $('#rs').onclick = () => { go(0); };
    $$('#tabs .chip').forEach((b) => b.classList.toggle('on', b.dataset.n === tour));
  }
  function schedule() { clearTimeout(timer); if (!playing) return; timer = setTimeout(() => { if (i < cat.tours[tour].length - 1) go(i + 1); else { playing = false; draw(false); } }, DUR); }
  function go(n) { i = Math.max(0, Math.min(cat.tours[tour].length - 1, n)); const c = place(); if ([1, 2].includes(i)) globe.focus(c.lat, c.lon, 2.0 + i * 0.2); else globe.focus(c.lat, c.lon, 2.6); draw(); schedule(); }
  function toggle() { playing = !playing; if (playing && i === cat.tours[tour].length - 1) i = 0; draw(false); schedule(); }
  $$('#tabs .chip').forEach((b) => b.onclick = () => { tour = b.dataset.n; i = 0; playing = false; clearTimeout(timer); mk(); draw(); });
  mk(); draw();
  return () => { clearTimeout(timer); globe?.destroy(); };
}
