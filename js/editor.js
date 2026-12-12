'use strict';
// ===== Table Editor: ✏ button during any battle. One mode on the live table:                                       =====
// =====  Ball - click empty space to place and hold it; drag and let go to fire; F fires, R replays. Drains are free.  =====
// =====  Ramp - drag spline dots and stands; right-click empty space adds a dot, right-click a dot removes it.        =====
// =====         Save keeps it on this browser; Copy puts the layout JSON on the clipboard to paste to Claude.         =====
const ED = { on: false, drag: null, hold: false, aim: null, last: null, trail: [], slow: 1 };

(function () {
  const P = PinTable.prototype, render = P.render, update = P.update;
  const T = () => window.DC && DC.t && !DC.t.stopped && document.querySelector('.tablescreen') ? DC.t : null;
  const deep = o => JSON.parse(JSON.stringify(o));
  const toTable = e => { const t = T(), r = t.cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * TW, (e.clientY - r.top) / r.height * TH]; };
  const ball = () => { const t = T(); if (!t.balls.length) t.balls.push(new Ball(240, 400)); return t.balls[0]; };
  // the definitions being edited: a copy of the table's ramps, paths turned into spline control points
  const defs = () => { const t = T(); if (!ED.defs || ED.defsFor !== t) { ED.defsFor = t;
    ED.defs = deep(t.rampDefs || []).map(d => { if (!d.ctrl) { d.ctrl = d.path; delete d.path; delete d.apex; } return d; });
    if (!ED.defs.length) ED.defs.push({ ctrl: [[60, 520], [50, 300], [110, 120], [240, 80], [370, 130], [395, 330], [380, 540]], h: 38, up: 1100 }); }
    return ED.defs; };
  const rebuild = () => { T().buildRamps(deep(defs())); ED.dirty = true; ED.defsVer = (ED.defsVer || 0) + 1; panel(); };

  // ---- drawing (on top of the normal frame, in table units) ----
  P.render = function () {
    const r = render.call(this); if (!ED.on || this !== T()) return r;
    const c = this.ctx; c.save(); c.setTransform(this.sc, 0, 0, this.sc, 0, 0); c.font = 'bold 10px monospace'; c.lineWidth = 2;
    defs().forEach((d, ri) => {
      c.strokeStyle = 'rgba(255,216,106,0.6)'; c.setLineDash([4, 4]); c.beginPath(); d.ctrl.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); c.setLineDash([]);
      d.ctrl.forEach(([x, y], i) => { c.fillStyle = i === 0 ? '#5fffc0' : i === d.ctrl.length - 1 ? '#ff8a5a' : '#ffd86a'; c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill(); c.strokeStyle = '#14081f'; c.stroke();
        c.fillStyle = '#fff'; c.fillText(i === 0 ? 'IN' : i === d.ctrl.length - 1 ? 'OUT' : i, x + 9, y - 6); });
      const rp = this.ramps[ri]; if (rp) { const a = this.rampPoint(rp, rp.apexS); c.fillStyle = '#8cf'; c.fillText('▲ top', a.x + 8, a.y + 14);
        rp.stands.forEach(s => { c.strokeStyle = '#fff'; c.beginPath(); c.arc(s.x, s.y, 10, 0, 7); c.stroke(); }); }
    });
    {
      const gh = ED.cradle ? ghostFor(this) : ED.ghostShown; // dotted ghost: where a held flip from the cradle goes
      if (gh) { c.save(); c.setLineDash([3, 5]); c.lineWidth = 2.5; c.strokeStyle = gh.end === 'ramp' ? '#5fffc0' : gh.end === 'drain' ? '#ff6a6a' : '#fff'; c.globalAlpha = ED.cradle ? 0.9 : 0.4;
        c.beginPath(); let jump = true; for (const p of gh.pts) { if (!p) { jump = true; continue; } if (jump) c.moveTo(p[0], p[1]); else c.lineTo(p[0], p[1]); jump = false; } c.stroke(); c.restore();
        if (ED.cradle) { const [ex, ey] = gh.pts.filter(Boolean).pop(), [bx, by] = cradlePos(this, ED.cradle); c.fillStyle = '#fff';
          c.fillText(gh.end === 'ramp' ? 'RAMP ✓' : gh.end === 'drain' ? 'drains' : '', ex + 8, ey); c.fillText(`flip at ${Math.round(ED.cradle.t * 100)}%` + (ED.cradle.v ? `, rolling ${ED.cradle.v} px/s` : ', still') + ' (wheel = speed)', bx + 12, by + 14); } }
      if (ED.trail.length > 1) { c.strokeStyle = 'rgba(76,204,255,0.8)'; c.beginPath(); ED.trail.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); }
      const a = ED.aim; if (a) { c.strokeStyle = '#f4c'; c.lineWidth = 3; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(a.x + Math.cos(a.ang) * a.sp * 0.1, a.y + Math.sin(a.ang) * a.sp * 0.1); c.stroke();
        c.fillStyle = '#fff'; c.fillText(`${Math.round(a.sp)} px/s  ${Math.round(a.ang * 180 / Math.PI)}°`, a.x + 12, a.y + 16); }
      for (const b of this.balls) { c.fillStyle = '#fff'; c.fillText(`${Math.round(b.x)},${Math.round(b.y)} v${Math.round(Math.hypot(b.vx, b.vy))}`, b.x + 12, b.y - 10); }
    }
    c.restore(); return r;
  };
  // hold the ball still while aiming; record its path after a shot; slow motion
  P.update = function (rdt) {
    if (!ED.on || this !== T()) return update.call(this, rdt);
    const cr = ED.cradle;
    if (cr && this.flippers[cr.fi].pressed) { ED.last = { cradle: { ...cr } }; ED.cradle = null; ED.trail = []; ED.ghostShown = ED.ghost; ED.acc = 0; // the flip lets go
      const b = this.balls[0]; if (b) { const [vx, vy] = cradleVel(this, cr); b.vx = vx; b.vy = vy; } }
    ED.acc = Math.min(0.1, (ED.acc || 0) + rdt * ED.slow); let r;
    while (ED.acc >= STEP) { ED.acc -= STEP; r = update.call(this, STEP); }
    const b = this.balls[0];
    if (ED.cradle) { const f = this.flippers[ED.cradle.fi]; f.a = f.prev = 0.52; } // the cradle flipper sits fully down, as the ghost assumes
    if (ED.cradle && b) { const [x, y] = cradlePos(this, ED.cradle); b.x = x; b.y = y; b.vx = b.vy = 0; b.ramp = null; b.z = 0; b.stuck = null; }
    else if (ED.hold && ED.aim && b) { b.x = ED.aim.x; b.y = ED.aim.y; b.vx = b.vy = 0; b.ramp = null; b.z = 0; }
    else if (b) { ED.trail.push([b.x, b.y]); if (ED.trail.length > 600) ED.trail.shift(); }
    return r;
  };

  const drain = P.drain;
  P.drain = function (b) {
    if (!ED.on || this !== T()) return drain.call(this, b);
    const i = this.balls.indexOf(b); if (i >= 0) this.balls.splice(i, 1);
    if (!this.balls.length && ED.last && ED.last.cradle) { this.balls.push(new Ball(240, 600)); ED.cradle = { ...ED.last.cradle }; ED.hold = false; return; }
    if (!this.balls.length) { const a = ED.last || ED.aim, nb = new Ball(a ? a.x : 442, a ? a.y : 785); this.balls.push(nb);
      if (a) { ED.aim = { ...a }; ED.hold = true; } }
  };
  const STEP = 1 / 240, SUB = STEP / 8; // must match PinTable.update's 8 sub-steps
  // ---- cradle: the ball sits still on a resting flipper at fraction t of its length ----
  function cradlePos(t, cr) { const f = t.flippers[cr.fi], a = 0.52, c = Math.cos(a), s = Math.sin(a), r = cr.t * t.flipLen, rr = BR + 8 - 2 * cr.t + 0.3;
    return [f.px + f.side * c * r + f.side * s * rr, f.py + s * r - c * rr]; }
  // the ball's speed at the moment of the flip: rolling down the flipper toward its tip (mouse wheel sets it)
  function cradleVel(t, cr) { const f = t.flippers[cr.fi], v = cr.v || 0; return [f.side * Math.cos(0.52) * v, Math.sin(0.52) * v]; }
  function pickFlipper(t, x, y) { const L = t.flipLen;
    for (let fi = 0; fi < t.flippers.length; fi++) { const f = t.flippers[fi], c = Math.cos(0.52), s = Math.sin(0.52);
      const [cx, cy, k] = segClosest(x, y, f.px, f.py, f.px + f.side * c * L, f.py + s * L);
      if (Math.hypot(x - cx, y - cy) < BR + 16) return { fi, t: Math.max(0.05, Math.min(0.97, k)) }; }
    return null; }
  // ghost: replay a held flip from the cradle with the table's own wall and flipper physics, touching nothing real
  function ghost(t, cr) {
    const g = Object.create(t), L = t.flipLen; g.walls = t.walls.map(w => ({ ...w }));
    g.flippers = t.flippers.map((f, i) => ({ ...f, a: 0.52, prev: 0.52, pressed: i === cr.fi }));
    g.hit = g.float = g.addGold = g.unmud = g.banner = () => {};
    const b = new Ball(...cradlePos(t, cr)); [b.vx, b.vy] = cradleVel(t, cr); const pts = [[b.x, b.y]], dt = SUB, cool = new Map();
    g.wallHit = (w, b, imp, nx, ny) => { if (w.kind === 'drop') w.alive = false;
      else if (w.kind === 'sling' && imp > 60 && !(cool.get(w) > tm)) { cool.set(w, tm + 0.1); b.vx += nx * 700; b.vy += ny * 700; } };
    const foes = (t.enemies || []).filter(e => !e.dead).map(e => ({ x: e.x, y: e.y, r: e.r }));
    let end = 'time', rampI = -1, tm = 0, kc = t.tilted ? 0 : t.kickCharges;
    for (let i = 0; i < 1.2 / SUB; i++, tm += dt) {
      for (const f of g.flippers) { f.prev = f.a; const want = f.pressed ? -0.42 : 0.52; if (f.a > want) f.a = Math.max(want, f.a - 24 * dt); else f.a = Math.min(want, f.a + 14 * dt); }
      b.vy += t.gravity * dt; const ox = b.x, oy = b.y; b.x += b.vx * dt; b.y += b.vy * dt;
      g.collideWalls(b);
      for (const c of t.circles) { const dx = b.x - c.x, dy = b.y - c.y, rr = BR + c.r, d2 = dx * dx + dy * dy; if (d2 >= rr * rr || !d2) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d; b.x = c.x + nx * rr; b.y = c.y + ny * rr; const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) { b.vx -= 1.5 * vn * nx; b.vy -= 1.5 * vn * ny; }
        const k = c.kind === 'bumper' ? 480 : c.kind === 'stand' ? 260 : 0; if (k && !(cool.get(c) > tm)) { cool.set(c, tm + (c.kind === 'bumper' ? 0.05 : 0.08)); b.vx += nx * k; b.vy += ny * k; } }
      for (const e of foes) { const dx = b.x - e.x, dy = b.y - e.y, rr = BR + e.r, d2 = dx * dx + dy * dy; if (d2 >= rr * rr || !d2) continue; // monsters where they stand now
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d; b.x = e.x + nx * rr; b.y = e.y + ny * rr; const vn = b.vx * nx + b.vy * ny; if (vn < 0) { b.vx -= 1.6 * vn * nx; b.vy -= 1.6 * vn * ny; } }
      g.collideFlippers(b, dt);
      const sp = Math.hypot(b.vx, b.vy); if (sp > 2800) { b.vx *= 2800 / sp; b.vy *= 2800 / sp; }
      if (i % 16 === 0) pts.push([b.x, b.y]);
      let hitRamp = false; for (const rp of t.ramps || []) { const [x0, y0] = rp.pts[0], sN = (b.x - x0) * rp.dx + (b.y - y0) * rp.dy, sO = (ox - x0) * rp.dx + (oy - y0) * rp.dy;
        if (sO < 0 && sN >= 0 && Math.abs((b.x - x0) * rp.dy - (b.y - y0) * rp.dx) < 22 && b.vx * rp.dx + b.vy * rp.dy > 0) hitRamp = 1 + t.ramps.indexOf(rp); }
      if (hitRamp) { end = 'ramp'; rampI = hitRamp - 1; pts.push([b.x, b.y]); break; }
      if (b.y > 740 && b.y < 800 && b.vy > 0 && kc > 0) { // kickbacks, as PinTable.sensors does them (centre one without its random wobble)
        const side = b.x > 20 && b.x < 60 && t.kickL.enabled ? 'L' : b.x > 385 && b.x < 425 && t.kickR.enabled ? 'R' : b.x > 180 && b.x < 265 && t.kickC.enabled ? 'C' : null;
        if (side) { kc--; if (side === 'C') { b.x = 222.5; b.y = 700; b.vx = 0; } else { b.x = side === 'L' ? 40 : 405; b.y = 770; b.vx = 0; } b.vy = -t.kickPower; pts.push(null); } }
      if (b.y > TH + 15) { end = 'drain'; break; }
    }
    return { pts, end, rampI, speed: Math.round(Math.hypot(b.vx, b.vy)) };
  }
  window.edGhost = ghost; // console/test access: edGhost(DC.t, {fi, t, v})
  const ghostFor = t => { const k = ED.cradle && (ED.cradle.fi + ':' + ED.cradle.t.toFixed(3) + ':' + (ED.cradle.v || 0) + ':' + t.flipPower + ':' + (t.ramps || []).length + ':' + (ED.defsVer || 0) + ':' + t.walls.filter(w => w.alive === false).length + ':' + Math.floor(t.time * 4) + ':' + t.kickCharges);
    if (!k) return null; if (ED.ghostKey !== k) { ED.ghostKey = k; ED.ghost = ghost(t, ED.cradle); } return ED.ghost; };

  // ---- mouse on the table (captured before the table's own flipper controls) ----
  const near = (x, y, px, py, r = 12) => Math.hypot(x - px, y - py) < r;
  const onTable = e => ED.on && T() && e.target === T().cv;
  window.addEventListener('pointerdown', e => {
    if (!onTable(e)) return; e.stopPropagation(); e.preventDefault(); const [x, y] = toTable(e), t = T();
    const rmb = e.button === 2 || e.altKey;
    for (const [ri, d] of defs().entries()) { // a ramp dot or stand under the mouse wins
      const i = d.ctrl.findIndex(([px, py]) => near(x, y, px, py));
      if (i >= 0) { if (rmb) { if (d.ctrl.length > 3) { d.ctrl.splice(i, 1); rebuild(); } return; } ED.drag = { ri, i }; return; }
      const si = (t.ramps[ri] ? t.ramps[ri].stands : []).findIndex(s => near(x, y, s.x, s.y, 11)); if (si >= 0 && !rmb) { ED.drag = { ri, stand: si }; return; }
    }
    if (rmb) { // right-click ON the ramp: add a dot there, in order along the ramp; anywhere else does nothing
      const rp = t.ramps && t.ramps[0]; if (!rp || !rp.pts.some(([px, py]) => Math.hypot(x - px, y - py) < 22)) return;
      const d = defs()[0], n = d.ctrl.length;
      const seg = ([ax, ay], [bx, by]) => { const vx = bx - ax, vy = by - ay, k = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy || 1))); return [Math.hypot(x - ax - vx * k, y - ay - vy * k), k]; };
      let bi = 1, bd = 1e9, bk = 0.5; for (let i = 1; i < n; i++) { const [m, k] = seg(d.ctrl[i - 1], d.ctrl[i]); if (m < bd) { bd = m; bi = i; bk = k; } }
      if (bi === 1 && bk === 0) bi = 0; else if (bi === n - 1 && bk === 1) bi = n; // beyond IN or OUT: extend the ramp
      d.ctrl.splice(bi, 0, [Math.round(x), Math.round(y)]); rebuild(); return;
    }
    const fp = pickFlipper(t, x, y); // left-click on a flipper: cradle the ball there; drag along to slide it
    if (fp) { ball(); ED.hold = false; ED.aim = null; ED.cradle = fp; ED.trail = []; ED.ghostShown = null; ED.drag = { cradle: true }; panel(); return; }
    ED.cradle = null;
    // left-click empty space: place the ball, drag to aim, let go to fire
    const b = ball(); ED.hold = true; ED.trail = []; ED.aim = { x, y, ang: ED.aim ? ED.aim.ang : -Math.PI / 2, sp: ED.aim ? ED.aim.sp : 1200 }; b.x = x; b.y = y; ED.drag = { aim: true, moved: false }; panel();
  }, true);
  window.addEventListener('pointermove', e => {
    if (!ED.drag || !T()) return; const [x, y] = toTable(e), d = ED.drag;
    if (d.cradle) { const fp = ED.cradle && pickFlipper(T(), x, y); if (fp && fp.fi === ED.cradle.fi) ED.cradle.t = fp.t; return; }
    if (d.aim) { const a = ED.aim, dx = x - a.x, dy = y - a.y; if (Math.hypot(dx, dy) > 6) { d.moved = true; a.ang = Math.atan2(dy, dx); a.sp = Math.min(3000, Math.hypot(dx, dy) * 10); } panel(); return; }
    const def = defs()[d.ri];
    if (d.stand != null) { const rp = T().ramps[d.ri]; let bs = 0, bd = 1e9; for (let s = 0; s <= rp.len; s += 4) { const q = T().rampPoint(rp, s), m = Math.hypot(q.x - x, q.y - y); if (m < bd) { bd = m; bs = s; } }
      def.stands = (def.stands || [0.2, 0.55, 0.82]).slice(); def.stands[d.stand] = Math.round(bs / rp.len * 100) / 100; rebuild(); return; }
    def.ctrl[d.i] = [Math.round(Math.max(20, Math.min(458, x))), Math.round(Math.max(20, Math.min(TH, y)))]; rebuild();
  }, true);
  window.addEventListener('pointerup', e => { const d = ED.drag; if (!d) return; ED.drag = null; e.stopPropagation();
    if (d.aim && d.moved) fire(); }, true); // drag-release fires; a plain click just places and holds
  window.addEventListener('keydown', e => { if (!ED.on || !T() || e.target.tagName === 'INPUT') return;
    if (e.key === 'r' || e.key === 'R') { if (ED.last && ED.last.cradle) { ball(); ED.cradle = { ...ED.last.cradle }; ED.hold = false; } else if (ED.last) { ED.aim = { ...ED.last }; fire(); } e.preventDefault(); e.stopImmediatePropagation(); }
    if (e.key === 'f' || e.key === 'F') { fire(); e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  window.addEventListener('mousedown', e => { if (onTable(e)) e.stopPropagation(); }, true); // keep the flippers still while editing
  window.addEventListener('wheel', e => { if (!onTable(e) || !ED.cradle) return; e.preventDefault(); e.stopPropagation();
    ED.cradle.v = Math.max(0, Math.min(1500, (ED.cradle.v || 0) + (e.deltaY < 0 ? 50 : -50))); }, { capture: true, passive: false });
  window.addEventListener('contextmenu', e => { if (onTable(e)) e.preventDefault(); }, true);

  // ---- the panel ----
  function fire() { const t = T(); if (!t || !ED.aim) return; ED.cradle = null; const b = ball(), a = ED.aim; ED.last = { ...a }; ED.hold = false; ED.trail = [];
    b.x = a.x; b.y = a.y; b.ramp = null; b.z = 0; b.vx = Math.cos(a.ang) * a.sp; b.vy = Math.sin(a.ang) * a.sp; t.paused = false; panel(); }
  function panel() {
    let el = document.getElementById('ed-panel'); if (!ED.on || !T()) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'ed-panel'; document.body.appendChild(el);
      el.addEventListener('click', onClick); el.addEventListener('input', onInput);
      // drag by the title bar; position survives re-renders and reloads
      try { ED.pos = ED.pos || JSON.parse(localStorage.getItem('dc-ed-pos')); } catch (e) {}
      if (ED.min == null) ED.min = !!localStorage.getItem('dc-ed-min');
      el.addEventListener('pointerdown', e => {
        if (!e.target.closest('.ed-drag') || e.target.closest('button')) return;
        e.preventDefault(); const r = el.getBoundingClientRect(), ox = e.clientX - r.left, oy = e.clientY - r.top;
        const mv = ev => { ED.pos = { x: Math.max(0, Math.min(innerWidth - 60, ev.clientX - ox)), y: Math.max(0, Math.min(innerHeight - 30, ev.clientY - oy)) };
          el.style.left = ED.pos.x + 'px'; el.style.top = ED.pos.y + 'px'; el.style.bottom = 'auto'; };
        const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); localStorage.setItem('dc-ed-pos', JSON.stringify(ED.pos)); };
        addEventListener('pointermove', mv); addEventListener('pointerup', up);
      }); }
    if (ED.pos) { el.style.left = ED.pos.x + 'px'; el.style.top = ED.pos.y + 'px'; el.style.bottom = 'auto'; }
    const d = defs()[0] || {}, a = ED.aim;
    el.innerHTML = `<style>#ed-panel{position:fixed;left:10px;bottom:10px;z-index:55;width:290px;background:#2a1a3e;color:#fff;border:3px solid #14081f;border-radius:12px;padding:8px 10px;font:13px system-ui;box-shadow:0 3px 0 #14081f}
      #ed-panel button{font:inherit;padding:3px 8px;margin:2px;border:2px solid #14081f;border-radius:7px;background:#3a2a5a;color:#fff;cursor:pointer}#ed-panel button.on{background:#7a4ad0}
      #ed-panel label{display:flex;gap:6px;align-items:center;margin:3px 0}#ed-panel input[type=range]{flex:1}#ed-panel p{margin:4px 0;opacity:.8;font-size:12px}</style>
      <div class="ed-drag" style="cursor:move;user-select:none;margin:-8px -10px 0;padding:8px 10px 4px" title="Drag to move"><b>⠿ ✏ Table Editor</b><button data-a="close" style="float:right">✕</button><button data-a="min" style="float:right" title="${ED.min ? 'Expand' : 'Minimize'}">${ED.min ? '▢' : '—'}</button></div>
      <div style="display:${ED.min ? 'none' : 'block'}"><br>
      <p><b>Ball:</b> click to place · drag and let go to fire (longer = faster) · <b>F</b> fire · <b>R</b> replay last. Draining is free here: the ball comes back.</p>
      <p><b>Flipper:</b> click a resting flipper to sit the ball on it, drag along to slide it. The dotted line shows where a held flip sends it (<b style="color:#5fffc0">green</b> = makes the ramp, <b style="color:#ff6a6a">red</b> = drains). <b>Mouse wheel</b> over the table sets how fast it's rolling down the flipper when you flip. Flip with your normal keys; <b>R</b> puts it back.</p>
      <p><b>Ramp:</b> drag dots (<b style="color:#5fffc0">IN</b>, <b style="color:#ff8a5a">OUT</b>) and white rings (stands) · <b>right-click</b> on the ramp to add a dot, on a dot to remove it.</p>
      <label>Speed <input type="number" min="0" max="3000" step="50" data-k="sp" value="${a ? Math.round(a.sp) : 1200}" style="width:62px"> Angle <input type="number" min="-180" max="180" data-k="ang" value="${a ? Math.round(a.ang * 180 / Math.PI) : -90}" style="width:52px">°</label>
      <button data-a="fire">▶ Fire</button><button data-a="replay"${ED.last ? '' : ' disabled'}>↻ Replay</button><button data-a="hold">${ED.hold ? '✋ Holding' : '✋ Hold'}</button>
      <label>Slow motion <input type="range" min="0.05" max="1" step="0.05" data-k="slow" value="${ED.slow}"> ×${ED.slow}</label>
      <label>Ramp height <input type="range" min="15" max="70" data-k="h" value="${d.h || 38}"> ${d.h || 38}</label>
      <label>Climb cost <input type="range" min="400" max="2200" step="50" data-k="up" value="${d.up || 1500}"> ${d.up || 1500}</label>
      <button data-a="save">💾 Save</button><button data-a="copy">📋 Copy for Claude</button><button data-a="reset">↺ Default</button>
      <p>${ED.dirty ? 'Changed. ' : ''}${localStorage.getItem('dc-ramps:' + T().node.layout) ? 'A saved ramp is in use on this table.' : 'Using the built-in ramp.'}</p></div>`;
    el.style.width = ED.min ? 'auto' : '';
  }
  function onClick(e) { const a = e.target.dataset.a; if (!a) return; const t = T();
    if (a === 'close') return edToggle(false);
    if (a === 'min') { ED.min = !ED.min; localStorage.setItem('dc-ed-min', ED.min ? '1' : ''); }
    if (a === 'save') { localStorage.setItem('dc-ramps:' + t.node.layout, JSON.stringify(defs())); ED.dirty = false; toast('Ramp saved on this browser for ' + t.L.name); }
    if (a === 'reset') { localStorage.removeItem('dc-ramps:' + t.node.layout); ED.defs = null; t.buildRamps(); ED.defs = null; ED.dirty = false; }
    if (a === 'copy') { const txt = `${t.node.layout} ramps: ` + JSON.stringify(defs()); navigator.clipboard.writeText(txt).then(() => toast('Copied. Paste it to Claude.'), () => prompt('Copy this:', txt)); }
    if (a === 'fire') fire();
    if (a === 'replay' && ED.last) { if (ED.last.cradle) { ball(); ED.cradle = { ...ED.last.cradle }; ED.hold = false; } else { ED.aim = { ...ED.last }; fire(); } }
    if (a === 'hold') { if (!ED.aim) { const b = ball(); ED.aim = { x: b.x, y: b.y, ang: -Math.PI / 2, sp: 1200 }; } ED.hold = !ED.hold; }
    panel(); }
  function onInput(e) { const k = e.target.dataset.k, v = +e.target.value; if (!k) return;
    if (k === 'h' || k === 'up') { defs()[0][k] = v; rebuild(); return; }
    if (k === 'slow') { ED.slow = v; e.target.nextSibling.textContent = ' ×' + v; return; }
    if (!ED.aim) { const b = ball(); ED.aim = { x: b.x, y: b.y, ang: -Math.PI / 2, sp: 1200 }; }
    if (k === 'sp') ED.aim.sp = v; if (k === 'ang') ED.aim.ang = v * Math.PI / 180; }

  window.edToggle = on => { ED.on = on == null ? !ED.on : on; ED.hold = false; ED.drag = null; if (!ED.on) { ED.defs = null; ED.slow = 1; ED.cradle = null; ED.ghostShown = null; } const t = T();
    if (ED.on && t) { ED.wasPixel = !!(window.PIXEL_ON && window.toggleLook); if (ED.wasPixel) toggleLook(); t.paused = false; } else if (!ED.on && ED.wasPixel) { ED.wasPixel = false; if (!window.PIXEL_ON && window.toggleLook) toggleLook(); } panel(); edBtn(); };
  // ✏ button beside the 🧪 Lab button, shown only in battles
  function edBtn() { let b = document.getElementById('ed-fab');
    if (!b) { b = document.createElement('button'); b.id = 'ed-fab'; b.title = 'Table Editor: move the ramp, practise shots';
      b.style.cssText = 'position:fixed;right:84px;bottom:10px;z-index:50;font:700 14px "Fredoka",system-ui;padding:6px 10px;border:3px solid #14081f;border-radius:10px;background:#3a7ad0;color:#fff;box-shadow:0 3px 0 #14081f;cursor:pointer;opacity:.85';
      b.onclick = e => { e.stopPropagation(); edToggle(); b.blur(); }; document.body.appendChild(b); }
    b.textContent = ED.on ? '✏ Editing' : '✏ Edit'; b.style.display = document.querySelector('.tablescreen') ? '' : 'none'; if (!document.querySelector('.tablescreen') && ED.on) { ED.on = false; ED.defs = null; panel(); } }
  new MutationObserver(edBtn).observe(document.getElementById('app'), { childList: true }); edBtn();
})();
