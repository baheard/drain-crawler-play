'use strict';
// ===== Table editor (editor.html): a page of its own, so players never load it. =====
// It runs the real game table (2D view) and edits LAYOUTS[key] in place: drag any part, add parts from the palette,
// change numbers in the panel, then Save (this browser; the game and lab use it) or Copy JSON (to paste to Claude
// for data.js). Edit mode freezes the table; Play mode plays it for real (flippers, plunger, ball).
const TE = { key: null, zone: 'arcade', mode: 'edit', sel: null, drag: null, add: null, dirty: false, hover: null };
const TE_EXT_STD = 120; // the owner, 2026-12-11: the longer table (840 + 120) is the standard height
const deepTE = o => JSON.parse(JSON.stringify(o));
const teEdits = () => { try { return JSON.parse(localStorage.getItem('dc-table-edits')) || {}; } catch (e) { return {}; } };

// ---- every kind of part: where its points live in the layout, its numbers, and what a new one looks like ----
const TE_KINDS = {
  bumpers:  { name: 'Bumper', icon: '🔴', pts: o => [o], props: [['r', 2, 'Radius', 6, 40]], make: (x, y) => [x, y, 20] },
  saucers:  { name: 'Saucer', icon: '🕳', pts: o => [o], props: [], make: (x, y) => [x, y] },
  spinners: { name: 'Spinner', icon: '🌀', pts: o => [o], props: [['len', 2, 'Length', 16, 80]], make: (x, y) => [x, y, 36] },
  hazards:  { name: 'Hazard spot', icon: '🟤', pts: o => [o], props: [['r', 2, 'Radius', 15, 90]], make: (x, y) => [x, y, 45] },
  lamps:    { name: 'Event lamp', icon: '💡', pts: o => [o], props: [['color', 2, 'Colour', 'text'], ['event', 3, 'Lights for (event)', 'text']], make: (x, y) => [x, y, '#fd4', 'ramp1'] },
  upper:    { name: 'Upper flipper', icon: '🏓', pts: o => [o], props: [['side', 2, 'Side (1 left, -1 right)', -1, 1]], make: (x, y) => [x, y, -1] },
  lanes:    { name: 'Top lane', icon: '⬇', lane: true, pts: () => [], props: [], make: x => Math.round(x) },
  drops:    { name: 'Drop bank', icon: '▮', pts: o => [o.a, o.b], props: [['n', 'n', 'Targets', 1, 8]], make: (x, y) => ({ a: [x, y - 50], b: [x, y + 50], n: 3 }) },
  standups: { name: 'Standup', icon: '▯', pts: o => [o[0], o[1]], props: [], make: (x, y) => [[x, y - 35], [x, y + 35]] },
  walls:    { name: 'Wall', icon: '▬', multi: true, pts: o => o, props: [], make: (x, y) => [[x - 40, y], [x + 40, y]] },
  ramps:    { name: 'Ramp / lane', icon: '🛤', multi: true, pts: o => o.ctrl || o.path, props: [['h', 'h', 'Height', 1, 80], ['up', 'up', 'Speed to climb', 200, 2000], ['flat', 'flat', 'Floor lane', 'bool'], ['block', 'block', 'Hallway block', 'bool'], ['width', 'width', 'Lane width', 8, 40], ['endZ', 'endZ', 'End height (0-1)', 0, 1]],
    make: (x, y) => ({ flat: true, width: 15, up: 400, ctrl: [[x - 30, y + 120], [x - 40, y + 40], [x - 20, y - 40], [x + 30, y - 100]] }) },
};
const TE_PLATEAU = { name: 'Plateau corner', icon: '⛰' };

function teL() { return LAYOUTS[TE.key]; }
// all draggable points: { kind, i, j, p (the [x,y] array), lane }
function teHandles() {
  const L = teL(), out = [];
  for (const [k, K] of Object.entries(TE_KINDS)) (L[k] || []).forEach((o, i) => {
    if (K.lane) return out.push({ kind: k, i, j: 0, lane: true, x: o, y: 100 });
    K.pts(o).forEach((p, j) => p && out.push({ kind: k, i, j, p, x: p[0], y: p[1] }));
  });
  (L.plateau || []).forEach((p, j) => out.push({ kind: 'plateau', i: 0, j, p, x: p[0], y: p[1] }));
  return out;
}
const teT = () => window.DC && DC.t && !DC.t.stopped ? DC.t : null;

// ---- the table ----
function teRun() { // a lab-style run: never saved, never earns anything
  const c = CHARACTERS.bruiser, stats = BASE_STATS(); stats.hp = 75; c.setup(stats);
  RUN = { lab: true, char: 'bruiser', charIcon: c.icon, act: 1, hp: stats.hp, maxHp: stats.hp, gold: 0, stats, relics: [], potions: [], gadget: c.gadget, paddleType: null, map: genMap(1), row: 0, col: 0, seenEvents: [], kills: 0, tables: 0 };
  delete stats.hp; stats.balls = 99;
}
function teBuild() {
  const old = teT(); if (old) old.stop();
  if (!RUN || !RUN.lab) teRun(); RUN.hp = RUN.maxHp;
  try { localStorage.removeItem('dc-ramps:' + TE.key); } catch (e) { } // the old ramp editor's overrides would hide edits
  window.PIXEL_ON = TE.mode === 'edit' ? false : localStorage.getItem('dc-look') !== '2d'; // edit on the flat 2D table; play in your usual look (G switches)
  playTable({ lab: true, type: 'table', zone: TE.zone, layout: TE.key, floor: 1, act: 1, allRamps: true, target: 999999, skill: 'power', chapters: [{ kind: 'enemy', n: 999, label: 'Edit', icon: '✏' }] });
  const t = DC.t = teT() || window.__lastT; DC.quiet = true;
  if (t) { t.enemies.length = 0; if (TE.mode === 'edit') t.balls.length = 0; t.onEnd = () => teBuild(); }
  teHook(); tePanel();
}
// PinTable has no global for the live table except the test kit's DC.t; catch it as it starts
(function () { const st = PinTable.prototype.start; PinTable.prototype.start = function (...a) { window.DC = window.DC || {}; DC.t = this; window.__lastT = this; return st.apply(this, a); };
  const up = PinTable.prototype.update; PinTable.prototype.update = function (dt) { if (TE.mode === 'edit' && this === teT()) { this.enemies.length = 0; return; } return up.call(this, dt); };
  const rd = PinTable.prototype.render; PinTable.prototype.render = function () { const r = rd.call(this); if (this === teT() && TE.mode === 'edit') teDraw(this); return r; }; })();

// ---- drawing the handles over the frame ----
function teDraw(t) {
  const c = t.ctx; c.save(); c.setTransform(t.sc, 0, 0, t.sc, 0, 0); c.font = 'bold 10px monospace';
  const L = teL();
  // floor lanes and hallways have no 2D art: draw their bed so they can be seen and grabbed
  (t.ramps || []).forEach(rp => { const d = rp.def || {}; if (!d.flat || !rp.pts) return; c.strokeStyle = d.block ? 'rgba(150,110,60,.6)' : 'rgba(120,200,255,.3)'; c.lineWidth = (d.width || 15) * 2; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); rp.pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); c.lineCap = 'butt'; });
  // outlines that show what a part is even where the table art hides it
  (L.walls || []).forEach(w => { c.strokeStyle = 'rgba(120,220,255,.5)'; c.lineWidth = 2; c.beginPath(); w.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); });
  (L.ramps || []).forEach(r => { const P = r.ctrl || r.path; c.strokeStyle = 'rgba(255,216,106,.6)'; c.setLineDash([4, 4]); c.lineWidth = 2; c.beginPath(); P.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); c.setLineDash([]); });
  if (L.plateau) { c.strokeStyle = 'rgba(200,160,255,.7)'; c.lineWidth = 2; c.beginPath(); L.plateau.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.stroke(); }
  (L.hazards || []).forEach(([x, y, r]) => { c.strokeStyle = 'rgba(255,140,60,.6)'; c.setLineDash([3, 3]); c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.setLineDash([]); });
  (L.lanes || []).forEach(x => { c.strokeStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.moveTo(x, 70); c.lineTo(x, 130); c.stroke(); });
  for (const h of teHandles()) {
    const sel = TE.sel && TE.sel.kind === h.kind && TE.sel.i === h.i, me = sel && TE.sel.j === h.j, hov = TE.hover && TE.hover.kind === h.kind && TE.hover.i === h.i && TE.hover.j === h.j;
    c.fillStyle = me ? '#fff' : sel ? '#5fffc0' : hov ? '#ffe08a' : 'rgba(255,216,106,.85)'; c.strokeStyle = '#14081f'; c.lineWidth = 2;
    c.beginPath(); h.lane ? c.rect(h.x - 5, h.y - 5, 10, 10) : c.arc(h.x, h.y, me ? 7 : 5, 0, 7); c.fill(); c.stroke();
  }
  if (TE.add) { c.fillStyle = '#fff'; c.fillText('Click the table to add: ' + (TE_KINDS[TE.add] || TE_PLATEAU).name, 8, 16); }
  // the standard height line: where 960 would end
  if ((L.extend || 0) < TE_EXT_STD) { c.fillStyle = 'rgba(255,120,120,.9)'; c.fillText('Shorter than the standard 960', 8, TH - 8); }
  c.restore();
}

// ---- mouse: select, drag, add ----
function tePos(e) { const t = teT(), r = t.cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * TW, (e.clientY - r.top) / r.height * TH]; }
function teNear(x, y) { let best = null, bd = 12; for (const h of teHandles()) { const d = Math.hypot(h.x - x, h.y - y); if (d < bd) { bd = d; best = h; } } return best; }
function teHook() {
  const t = teT(); if (!t || t.cv.dataset.te) return; t.cv.dataset.te = 1; const wrap = t.cv.parentElement;
  const grab = (type, fn) => wrap.addEventListener(type, e => { if (TE.mode !== 'edit') return; e.stopPropagation(); e.preventDefault(); fn(e); }, true);
  grab('pointerdown', e => { const [x, y] = tePos(e), L = teL();
    if (TE.add) { teAdd(TE.add, Math.round(x), Math.round(y)); TE.add = null; return; }
    const h = teNear(x, y); TE.sel = h ? { kind: h.kind, i: h.i, j: h.j } : null; TE.drag = h ? { h, x0: x, y0: y, moved: false } : null; tePanel(); });
  grab('pointermove', e => { const [x, y] = tePos(e);
    if (!TE.drag) { const h = teNear(x, y); TE.hover = h; t.cv.style.cursor = TE.add ? 'crosshair' : h ? 'grab' : 'default'; return; }
    const h = TE.drag.h, nx = Math.round(Math.max(4, Math.min(TW - 4, x))), ny = Math.round(Math.max(4, Math.min(TH - 4, y)));
    if (h.lane) teL().lanes[h.i] = nx; else if (e.shiftKey && TE_KINDS[h.kind] && !TE_KINDS[h.kind].multi && h.kind !== 'drops' && h.kind !== 'standups') { h.p[0] = nx; h.p[1] = ny; }
    else if (h.p && (h.kind === 'drops' || h.kind === 'standups') && !e.altKey) { // move the whole bank unless Alt (then just this end)
      const o = h.kind === 'drops' ? teL().drops[h.i] : teL().standups[h.i], P = h.kind === 'drops' ? [o.a, o.b] : [o[0], o[1]], dx = nx - h.p[0], dy = ny - h.p[1]; P.forEach(p => { p[0] += dx; p[1] += dy; }); }
    else if (h.p) { h.p[0] = nx; h.p[1] = ny; }
    h.x = nx; h.y = ny; TE.drag.moved = true; });
  grab('pointerup', () => { if (TE.drag && TE.drag.moved) teChanged(); TE.drag = null; });
  grab('contextmenu', () => { });
}
window.addEventListener('keydown', e => { if (TE.mode !== 'edit' || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
  if ((e.key === 'Delete' || e.key === 'Backspace') && TE.sel) { e.preventDefault(); teDelete(false); }
  if (e.key === 'Escape') { TE.add = null; TE.sel = null; tePanel(); } }, true);

function teAdd(kind, x, y) {
  const L = teL();
  if (kind === 'plateau') { L.plateau = L.plateau || []; L.plateau.push([x, y]); L.plateauH = L.plateauH || 26; TE.sel = { kind, i: 0, j: L.plateau.length - 1 }; }
  else { L[kind] = L[kind] || []; L[kind].push(TE_KINDS[kind].make(x, y)); TE.sel = { kind, i: L[kind].length - 1, j: 0 }; }
  teChanged();
}
function teDelete(pointOnly) {
  const L = teL(), s = TE.sel; if (!s) return;
  if (s.kind === 'plateau') { L.plateau.splice(s.j, 1); if (L.plateau.length < 3) { delete L.plateau; delete L.plateauH; } }
  else if (pointOnly && TE_KINDS[s.kind].multi) { const P = TE_KINDS[s.kind].pts(L[s.kind][s.i]); if (P.length > 2) P.splice(s.j, 1); }
  else { L[s.kind].splice(s.i, 1); if (!L[s.kind].length) delete L[s.kind]; }
  TE.sel = null; teChanged();
}
function teAddPoint() { const L = teL(), s = TE.sel; if (!s) return; const P = s.kind === 'plateau' ? L.plateau : TE_KINDS[s.kind].pts(L[s.kind][s.i]);
  const a = P[s.j], b = P[s.j + 1] || P[s.j - 1]; P.splice(s.j + 1, 0, [Math.round((a[0] + b[0]) / 2) + (P[s.j + 1] ? 0 : 20), Math.round((a[1] + b[1]) / 2)]); TE.sel.j++; teChanged(); }
function teChanged() { TE.dirty = true; const r = teL().ramps; if (r) r.forEach(d => { if (d.path && !d.ctrl) { d.ctrl = d.path; delete d.path; delete d.apex; } }); teBuild(); }

// ---- checks: what every table needs (.tome/table-components.md, section 5) ----
function teChecks() {
  const L = teL(), w = [];
  if (!(L.lanes || []).length) w.push('No top lanes (the lane set is a Mult source).');
  if (!(L.drops || []).length && !(L.standups || []).length) w.push('No target bank (drops or standups) for counting quests.');
  if (!(L.bumpers || []).length) w.push('No bumpers.');
  if (!(L.ramps || []).length) w.push('No ramp or lane shot.');
  if (!(L.hazards || []).length) w.push('No hazard spots: mud, lava and sand lands will have no hazard here.');
  if ((L.ramps || []).length && !(L.lamps || []).length) w.push('No event lamps at shot entrances.');
  if ((L.extend || 0) < TE_EXT_STD) w.push('Shorter than the standard height (extend ' + TE_EXT_STD + ', 960 tall).');
  return w;
}

// ---- the side panel ----
function tePanel() {
  const el = document.getElementById('te-panel'), L = teL(), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const edits = teEdits(), saved = !!edits[TE.key], isNew = !LAYOUTS_ORIG[TE.key];
  let prop = '<p class="te-hint">Click a dot to select it. Drag to move (a target bank moves as one; hold Alt to move just one end). Delete removes the part. Pick something in Add, then click the table.</p>';
  const s = TE.sel;
  if (s) {
    const K = s.kind === 'plateau' ? TE_PLATEAU : TE_KINDS[s.kind], o = s.kind === 'plateau' ? null : L[s.kind][s.i], multi = s.kind === 'plateau' || K.multi;
    const field = ([id, at, label, min, max]) => { const v = Array.isArray(o) ? o[at] : o[at];
      if (min === 'bool') return `<label class="te-f"><span>${label}</span><input type="checkbox" data-p="${at}"${v ? ' checked' : ''}></label>`;
      if (min === 'text') return `<label class="te-f"><span>${label}</span><input type="text" data-p="${at}" value="${esc(v ?? '')}"></label>`;
      return `<label class="te-f"><span>${label}</span><input type="number" data-p="${at}" min="${min}" max="${max}" step="${max <= 1 ? 0.05 : 1}" value="${v ?? ''}"></label>`; };
    const h = teHandles().find(h => h.kind === s.kind && h.i === s.i && h.j === s.j);
    prop = `<h3>${K.icon} ${K.name} ${s.kind === 'plateau' ? '' : '#' + (s.i + 1)}${multi ? ' · point ' + (s.j + 1) : ''}</h3>
      ${h ? `<div class="te-xy"><label class="te-f"><span>x</span><input type="number" data-xy="0" value="${Math.round(h.x)}"></label>${h.lane ? '' : `<label class="te-f"><span>y</span><input type="number" data-xy="1" value="${Math.round(h.y)}"></label>`}</div>` : ''}
      ${(K.props || []).map(field).join('')}
      <div class="te-row">${multi ? '<button id="te-addpt">+ Point after</button><button id="te-delpt">− This point</button>' : ''}<button id="te-del" class="danger">Delete ${K.name.toLowerCase()}</button></div>`;
  }
  const warns = teChecks();
  el.innerHTML = `
    <div class="te-sec"><div class="te-row"><select id="te-table">${Object.entries(LAYOUTS).map(([k, l]) => `<option value="${k}"${k === TE.key ? ' selected' : ''}>${esc(l.name)}${edits[k] ? ' ✎' : ''}</option>`).join('')}</select>
      <select id="te-zone">${Object.entries(ZONES).map(([k, z]) => `<option value="${k}"${k === TE.zone ? ' selected' : ''}>${z.name}</option>`).join('')}</select></div>
      <div class="te-row te-mode"><button data-mode="edit"${TE.mode === 'edit' ? ' class="on"' : ''}>✏ Edit</button><button data-mode="play"${TE.mode === 'play' ? ' class="on"' : ''}>▶ Play</button></div>
      ${TE.mode === 'play' ? '<p class="te-hint">Playing: Z and / for flippers, hold Space to plunge. G switches pixel and 2D. Switch back to Edit to change things.</p>' : '<p class="te-hint">Editing uses the flat 2D table. Press ▶ Play to see it in pixel art (G switches).</p>'}</div>
    <div class="te-sec"><h3>Add</h3><div class="te-pal">${[...Object.entries(TE_KINDS), ['plateau', TE_PLATEAU]].map(([k, K]) => `<button data-add="${k}"${TE.add === k ? ' class="on"' : ''} data-tip="${K.name}">${K.icon} ${K.name}</button>`).join('')}</div></div>
    <div class="te-sec">${prop}</div>
    <div class="te-sec"><h3>Table</h3>
      <label class="te-f"><span>Name</span><input type="text" id="te-name" value="${esc(L.name)}"></label>
      <label class="te-f"><span>Extra height (standard ${TE_EXT_STD})</span><input type="number" id="te-extend" min="0" max="300" step="10" value="${L.extend || 0}"></label>
      <label class="te-f"><span>Raise lower walls (low)</span><input type="number" id="te-low" min="0" max="80" value="${L.low || 0}"></label>
      <label class="te-f"><span>Plateau height</span><input type="number" id="te-plath" min="0" max="60" value="${L.plateauH || 0}"></label>
      <label class="te-f"><span>Foe name (empty = none)</span><input type="text" id="te-foe" value="${esc(L.foe ? L.foe.name : '')}"></label>
      <label class="te-f"><span>Foe score goal</span><input type="number" id="te-goal" step="1000" value="${L.foe ? L.foe.goal : 40000}"></label></div>
    <div class="te-sec"><h3>Checks ${warns.length ? '' : '✔'}</h3>${warns.length ? '<ul class="te-warn">' + warns.map(w => `<li>${w}</li>`).join('') + '</ul>' : '<p class="te-hint">Has everything a table needs.</p>'}</div>
    <div class="te-sec"><h3>Save ${TE.dirty ? '<small class="te-dirty">● unsaved changes</small>' : saved ? '<small>saved on this browser</small>' : ''}</h3>
      <div class="te-row"><button id="te-save" class="go">💾 Save</button><button id="te-copy">📋 Copy JSON</button><button id="te-dup">⧉ Duplicate as new table</button></div>
      <div class="te-row"><button id="te-test">▶ Play it in the game</button>${saved || TE.dirty ? `<button id="te-revert" class="danger">${isNew ? 'Delete table' : 'Revert to shipped'}</button>` : ''}</div>
      <p class="te-hint">Save keeps it on this browser: the game and the Test Lab use it. Copy JSON and paste it to Claude to make it permanent for everyone.</p></div>`;

  const $ = s => el.querySelector(s), $$ = s => el.querySelectorAll(s);
  $('#te-table').onchange = e => { if (TE.dirty && !confirm('Leave without saving your changes?')) { e.target.value = TE.key; return; } teOpen(e.target.value); };
  $('#te-zone').onchange = e => { TE.zone = e.target.value; teBuild(); };
  $$('[data-mode]').forEach(b => b.onclick = () => { TE.mode = b.dataset.mode; TE.add = null; teBuild(); });
  $$('[data-add]').forEach(b => b.onclick = () => { TE.mode = 'edit'; TE.add = TE.add === b.dataset.add ? null : b.dataset.add; TE.sel = null; tePanel(); });
  if (s) {
    const o = s.kind === 'plateau' ? null : L[s.kind][s.i];
    $$('[data-p]').forEach(i => i.onchange = () => { const at = isNaN(+i.dataset.p) ? i.dataset.p : +i.dataset.p, v = i.type === 'checkbox' ? i.checked : i.type === 'number' ? +i.value : i.value;
      if (i.type === 'checkbox' && !v && !Array.isArray(o)) delete o[at]; else o[at] = v; teChanged(); });
    $$('[data-xy]').forEach(i => i.onchange = () => { const h = teHandles().find(h => h.kind === s.kind && h.i === s.i && h.j === s.j); if (!h) return;
      if (h.lane) L.lanes[s.i] = +i.value; else h.p[+i.dataset.xy] = +i.value; teChanged(); });
    if ($('#te-del')) $('#te-del').onclick = () => teDelete(false);
    if ($('#te-delpt')) $('#te-delpt').onclick = () => teDelete(true);
    if ($('#te-addpt')) $('#te-addpt').onclick = teAddPoint;
  }
  const num = (id, key, keepZero) => $(id).onchange = e => { const v = +e.target.value; if (v || keepZero) L[key] = v; else delete L[key]; teChanged(); };
  $('#te-name').onchange = e => { L.name = e.target.value || TE.key; teChanged(); };
  num('#te-extend', 'extend'); num('#te-low', 'low'); num('#te-plath', 'plateauH');
  $('#te-foe').onchange = $('#te-goal').onchange = () => { const n = $('#te-foe').value.trim(); if (n) L.foe = { name: n, goal: +$('#te-goal').value || 40000 }; else delete L.foe; teChanged(); };
  $('#te-save').onclick = () => { const ed = teEdits(); ed[TE.key] = L; localStorage.setItem('dc-table-edits', JSON.stringify(ed)); TE.dirty = false; teToast('Saved: ' + L.name); tePanel(); };
  $('#te-copy').onclick = () => { const txt = `${TE.key}: ${JSON.stringify(L)},`; navigator.clipboard.writeText(txt).then(() => teToast('Copied ' + L.name + ' as JSON'), () => prompt('Copy this:', txt)); };
  $('#te-dup').onclick = () => { const n = (prompt('Key for the new table (letters only, e.g. hollow):', TE.key + '2') || '').trim().replace(/[^a-zA-Z0-9_]/g, ''); if (!n) return;
    if (LAYOUTS[n] && !confirm('A table called "' + n + '" exists. Replace it?')) return;
    LAYOUTS[n] = deepTE(L); LAYOUTS[n].name = L.name + ' (copy)'; const ed = teEdits(); ed[n] = LAYOUTS[n]; localStorage.setItem('dc-table-edits', JSON.stringify(ed)); teOpen(n); teToast('New table: ' + n); };
  $('#te-test').onclick = () => { if (TE.dirty) $('#te-save').onclick(); window.open('index.html?lab=' + encodeURIComponent(TE.key) + '&zone=' + TE.zone, 'dc-game'); };
  if ($('#te-revert')) $('#te-revert').onclick = () => { if (!confirm(isNew ? 'Delete this table for good?' : 'Throw away your edits and go back to the shipped table?')) return;
    const ed = teEdits(); delete ed[TE.key]; localStorage.setItem('dc-table-edits', JSON.stringify(ed));
    if (isNew) { delete LAYOUTS[TE.key]; TE.dirty = false; teOpen('groveHall'); } else { LAYOUTS[TE.key] = deepTE(LAYOUTS_ORIG[TE.key]); TE.dirty = false; teOpen(TE.key); } };
  if (window.wireTips) wireTips(el);
}
function teToast(m) { if (window.toast) toast(m); }
function teOpen(key) { TE.key = LAYOUTS[key] ? key : 'groveHall'; TE.sel = null; TE.add = null; TE.dirty = false; history.replaceState(null, '', '?t=' + TE.key + '&zone=' + TE.zone); teBuild(); }
window.addEventListener('beforeunload', e => { if (TE.dirty) { e.preventDefault(); e.returnValue = ''; } });

(function () { const q = new URLSearchParams(location.search); TE.zone = ZONES[q.get('zone')] ? q.get('zone') : 'arcade'; teOpen(q.get('t') || 'groveHall'); })();
// G while editing: go to Play in pixel art (editing needs the 2D table)
window.addEventListener('keydown', e => { if (e.code !== 'KeyG' || TE.mode !== 'edit' || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
  e.stopImmediatePropagation(); localStorage.setItem('dc-look', 'pixel'); TE.mode = 'play'; TE.add = null; teBuild(); }, true);
