// notebook.js - mission notebook: findings saved in this browser, exportable and importable (same format as the original app).
import { ico, confLabel, $, $$, esc, state, saveNotes, toast, download, g3, sg3, prettyUnits } from './util.js';
import { runUrl } from './landing.js';

const FIELDS = ['place', 'variable', 'years', 'trend_per_decade', 'units', 'confidence', 'note'];

export function validate(data) {
  if (!Array.isArray(data) || data.length > 100 || data.some((r) => !r || typeof r !== 'object' || !FIELDS.every((k) => k in r))) throw new Error('Expected up to 100 exported mission records.');
  if (data.some((r) => FIELDS.some((k) => !['string', 'number'].includes(typeof r[k])))) throw new Error('Invalid record values.');
  return data;
}

export function noteList(host, onChange) {
  const draw = () => {
    host.innerHTML = state.notes.length ? state.notes.map((n, i) => `<div class="note"><div><h4>${esc(n.place)}</h4><div class="mono dim" style="font-size:12px;margin-bottom:6px">${esc(n.variable)} · ${esc(n.years)} · ${sg3(+n.trend_per_decade)} ${esc(prettyUnits(n.units))}/decade · ${esc(confLabel(n.confidence))}</div><p>${n.note ? esc(n.note) : '<span class="dim">No note.</span>'}</p>
      ${n.latitude != null ? `<a style="font-size:13px" href="${runUrl({ lat: n.latitude, lon: n.longitude, var: n.variable })}">Re-open this investigation ↗</a>` : ''}</div><button class="rm" data-i="${i}" aria-label="Delete note">Delete</button></div>`).join('')
      : '<p class="muted">Nothing saved yet. Run an investigation, add a note in its Notebook tab, and your findings collect here.</p>';
    $$('.rm', host).forEach((b) => b.onclick = () => { state.notes.splice(+b.dataset.i, 1); saveNotes(); draw(); onChange?.(); });
  };
  draw(); return draw;
}

export function mount(view) {
  view.innerHTML = `<div class="wrap page"><div class="page-head"><div class="eyebrow">Mission notebook</div><h1 class="serif">Keep what you <em style="color:var(--mint)">found</em>.</h1>
    <p>Findings are saved in this browser and survive a refresh. Export them before switching browsers or computers, and import them to continue later.</p></div>
    <div class="notes" id="notes"></div>
    <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:24px"><button class="btn primary" id="exp">Export notebook · JSON</button><label class="btn" style="cursor:pointer">Import notebook<input type="file" id="imp" accept="application/json,.json" hidden></label></div>
    <p id="msg" class="dim" style="margin-top:12px;font-size:14px"></p></div>`;
  noteList($('#notes'));
  $('#exp').onclick = () => state.notes.length ? download('mission-notebook.json', JSON.stringify(state.notes, null, 2), 'application/json') : toast('Nothing to export yet.');
  $('#imp').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { if (f.size > 1e6) throw new Error('Notebook must be smaller than 1 MB.'); state.notes = validate(JSON.parse(await f.text())); saveNotes(); noteList($('#notes')); $('#msg').textContent = `Imported ${state.notes.length} records.`; }
    catch (err) { $('#msg').textContent = 'Could not import: ' + err.message; $('#msg').style.color = 'var(--rose)'; }
    e.target.value = '';
  };
}
