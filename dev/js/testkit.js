// Test kit: precise control of a battle from the browser console (window.DC). Inert until called.
// Rules for using it live in .tome/testing.md. Quick tour:
//   DC.battle('arcade', 'classic')        start a quiet test battle (no enemies), paused
//   DC.place(130, 520, 0, -1200)          put a ball at x,y with velocity vx,vy (table units, px/s)
//   DC.shoot(130, 520, 1200, -90)         same, by speed and angle (degrees, -90 = straight up)
//   DC.run(r => r.drained || r.t > 3)     step until a condition; returns { t, end, events, trace }
//   DC.step(10)                           advance 10 frames of 1/60 s, returns ball states
//   DC.balls()                            positions, velocities, speeds, ramp state
//   DC.flip('right', true)                hold a flipper (false to release)
//   DC.speed(0.25)                        slow the live game to quarter speed (1 = normal)
//   DC.overlay(true)                      draw the last trace, ball velocity arrows and a coordinate grid
//   DC.seed(42)                           make Math.random repeatable (DC.unseed() to undo)
(function () {
  'use strict';
  const r1 = v => Math.round(v * 10) / 10;
  const DC = window.DC = {
    t: null, scale: 1, quiet: false, showOverlay: false, lastTrace: [], log: [], logging: false,

    // ---- the table ----
    battle(zone = 'arcade', layout = 'classic', o = {}) {
      if (location.hostname === 'localhost') console.warn('[DC] localhost shares saves with your real play. Test on 127.0.0.1 instead.');
      if (typeof RUN === 'undefined' || !RUN || !RUN.stats) startRun(o.hero || 'bruiser');
      playTable(Object.assign({ type: 'table', zone, layout, floor: 1, act: 1, target: 20000, skill: 'power',
        chapters: [{ kind: 'enemy', n: 99, label: 'test', icon: '🧪' }] }, o.node || {}));
      this.t.noWin = !o.win; /* the win screen would freeze a test: ask for it with { win: true } */ this.quiet = o.enemies !== true; if (this.quiet) this.t.enemies.length = 0;
      this.t.balls.length = 0; this.pause(); return this.t;
    },
    pause() { this.t.paused = true; return this; },
    resume() { this.t.paused = false; return this; },
    speed(x) { this.scale = x; return this; },

    // ---- balls ----
    balls() { return this.t.balls.map((b, i) => ({ i, x: r1(b.x), y: r1(b.y), vx: r1(b.vx), vy: r1(b.vy), speed: r1(Math.hypot(b.vx, b.vy)),
      ramp: b.ramp ? { s: r1(b.ramp.s), v: r1(b.ramp.v) } : null, stuck: !!b.stuck, mud: b.mud || 0 })); },
    clearBalls() { this.t.balls.length = 0; return this; },
    place(x, y, vx = 0, vy = 0, keep = false) { if (!keep) this.t.balls.length = 0; const b = new Ball(x, y); b.vx = vx; b.vy = vy; b.auto = -1; this.t.balls.push(b); return b; },
    shoot(x, y, speed, deg, keep) { const a = deg * Math.PI / 180; return this.place(x, y, Math.cos(a) * speed, Math.sin(a) * speed, keep); },
    flip(side, down = true) { this.t.press(side, down); return this; },
    flippers(a) { for (const f of this.t.flippers) { f.a = f.prev = a === undefined ? 0.52 : a; f.pressed = false; } return this; },

    // ---- time ----
    step(frames = 1, dt = 1 / 60) { const t = this.t, was = t.paused; t.paused = false;
      for (let i = 0; i < frames; i++) { this.update0.call(t, dt); this.record(); } t.paused = was; return this.balls(); },
    // run(until, { dt, max, onFrame }): steps until until(r) is true or max seconds pass. r = { t, b (first ball), balls, drained, events, frame }
    run(until = r => r.drained, o = {}) {
      const t = this.t, dt = o.dt || 1 / 60, max = o.max || 10, was = t.paused; t.paused = false;
      const b0 = t.balls[0], ev0 = this.log.length; this.lastTrace = []; this.logging = true; let r;
      for (let f = 0, time = 0; time <= max; f++, time += dt) {
        if (o.onFrame) o.onFrame({ t: time, b: b0, frame: f, table: t });
        this.update0.call(t, dt); this.record();
        if (b0) this.lastTrace.push([b0.x, b0.y, !!b0.ramp]);
        r = { t: r1(time), b: b0, balls: this.balls(), drained: b0 ? !t.balls.includes(b0) : true, events: this.log.slice(ev0), frame: f };
        if (until(r)) break;
      }
      t.paused = was; this.logging = false;
      return { t: r.t, end: r.balls[0] || null, drained: r.drained, events: r.events, trace: this.lastTrace.filter((_, i) => i % 6 === 0).map(([x, y, on]) => [Math.round(x), Math.round(y), on]) };
    },
    record() {},

    // ---- randomness ----
    seed(n = 1) { if (!this.realRandom) this.realRandom = Math.random; let s = n >>> 0;
      Math.random = () => { s += 0x6D2B79F5; let z = s; z = Math.imul(z ^ z >>> 15, z | 1); z ^= z + Math.imul(z ^ z >>> 7, z | 61); return ((z ^ z >>> 14) >>> 0) / 4294967296; }; return this; },
    unseed() { if (this.realRandom) Math.random = this.realRandom; return this; },

    // ---- vet a table ---- DC.vet('gauntlet') plays it with nobody at the controls and reports what a person would complain about:
    //   shots: the ball rolls down each inlane and is flipped at 22 moments, 1/120 s apart, a side; what each flip reached
    //   play:  a clumsy bot plays `secs` seconds; ball time, where balls drain, what never gets hit, and balls that came to rest (stuck)
    vet(layout, { zone = 'arcade', secs = 240, seed = 7 } = {}) {
      const was = typeof RUN !== 'undefined' && RUN; if (typeof RUN !== 'undefined' && (!RUN || !RUN.lab)) labRun('bruiser');
      this.seed(seed); const t = this.battle(zone, layout, { node: { lab: true, allRamps: true } }), self = this; t.hazards.length = 0; t.run.hp = t.run.maxHp = 1e6;
      const tally = (o, k) => { o[k] = (o[k] || 0) + 1; }, shots = { left: {}, right: {} }, ride = t.rideRamp; let onRide = null;
      t.rideRamp = function (b, dt) { const rp = b.ramp.rp, i = t.ramps.indexOf(rp); ride.call(t, b, dt); if (!b.ramp && onRide) onRide(i, rp.flash === 0.8); };
      const prog = t.progress; let onHit = null; t.progress = function (k, n) { if (k !== 'score' && onHit) onHit(k); return prog.call(t, k, n); };
      for (const side of ['left', 'right']) for (let n = 0; n < 22; n++) {
        t.balls.length = 0; t.banks.forEach(b => { b.reset = 0; b.targets.forEach(x => x.alive = true); }); t.locks = 0; this.flippers(); const x = side === 'left' ? 76 : 369, got = new Set(); let top = 999;
        const b = this.place(x, 630 + t.low, 0, 40), f = t.flippers[side === 'left' ? 0 : 1]; let on = -1, done = false, at = 0;
        onRide = (i, made) => got.add((made ? 'ramp' : 'ramp-short') + i); onHit = k => { if (k !== 'ramp' && k !== 'sling') got.add(k); };
        t.paused = false; for (let i = 0; i < 1000; i++) { const along = (b.x - f.px) * f.side; if (on < 0 && along > 8 && b.y > f.py - 30) on = 0;
          if (on >= 0 && !done) { if (on++ >= n) { this.flip(side, true); done = true; at = i; } }
          this.update0.call(t, 1 / 120); if (!b.ramp) top = Math.min(top, b.y); if (done && i > at + 40 && b.vy > 0 && b.y > 620 + t.low || !t.balls.includes(b)) break; }
        this.flip(side, false); tally(shots[side], top < 150 ? 'reaches top' : top < 400 ? 'reaches middle' : 'stays low'); got.forEach(k => tally(shots[side], k)); (shots.sweep = shots.sweep || []).push(side[0] + n + ':' + (done ? [...got].join('+') || Math.round(top) : 'missed')); }
      // the bot
      t.balls.length = 0; this.flippers(); const hits = {}, drains = { left: 0, middle: 0, right: 0 }, stuck = [], rides = {}; let live = 0, balls = 0;
      onHit = k => tally(hits, k); onRide = (i, made) => tally(rides, (made ? 'made ' : 'short ') + i); const dr = t.drain; t.drain = function (b) { drains[b.x < 100 ? 'left' : b.x > 345 ? 'right' : 'middle']++; balls++; return dr.call(t, b); };
      t.addBallToLane(true); const hold = { left: 0, right: 0 }, rest = new Map();
      for (let i = 0; i < secs * 60; i++) { t.paused = false; t.locks = 0; t.run.hp = 1e6; if (!t.balls.length) t.addBallToLane(true);
        for (const side of ['left', 'right']) { const f = t.flippers[side === 'left' ? 0 : 1]; if (hold[side] > 0 && --hold[side] === 0) this.flip(side, false);
          if (!hold[side]) for (const b of t.balls) { const al = (b.x - f.px) * f.side; if (!b.ramp && al > 14 + Math.random() * 46 && al < 66 && b.y > f.py - 26 && b.y < f.py + 50 && b.vy > -50) { this.flip(side, true); hold[side] = 14; break; } } }
        for (const b of t.balls) if (!b.inLane()) { if (t.balls.length) live += 1 / 60 / t.balls.length; if (b.ramp || b.captured > 0 || b.frozen > 0 || b.y > 640 + t.low) { rest.delete(b); continue; }
          const r = rest.get(b); if (!r || Math.hypot(b.x - r.x, b.y - r.y) > 12) rest.set(b, { x: b.x, y: b.y, n: 0 }); else if (++r.n === 90) stuck.push([Math.round(b.x), Math.round(b.y)]); }
        this.update0.call(t, 1 / 60); }
      t.paused = true; this.unseed(); const r = { layout, shots, play: { 'seconds per ball': r1(live / Math.max(1, balls)), balls, drains, hits, rides, stuck }, over: t.over };
      t.stop(); return r;
    },

    // ---- picture ----
    overlay(on = true) { this.showOverlay = on; if (this.t) { this.t.resize(); } return this; },
    drawOverlay(t) {
      if (!this.showOverlay || t.lean) return; const c = t.ctx; c.save(); c.setTransform(t.sc, 0, 0, t.sc, 0, 0);
      c.font = '9px monospace'; c.fillStyle = 'rgba(255,255,255,0.45)'; c.strokeStyle = 'rgba(255,255,255,0.12)'; c.lineWidth = 1;
      for (let x = 0; x <= TW; x += 50) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, TH); c.stroke(); c.fillText(x, x + 2, 10); }
      for (let y = 0; y <= TH; y += 50) { c.beginPath(); c.moveTo(0, y); c.lineTo(TW, y); c.stroke(); c.fillText(y, 2, y - 2); }
      const tr = this.lastTrace; if (tr.length > 1) { c.lineWidth = 2;
        for (let i = 1; i < tr.length; i++) { c.strokeStyle = tr[i][2] ? '#ffd86a' : '#4cf'; c.beginPath(); c.moveTo(tr[i - 1][0], tr[i - 1][1]); c.lineTo(tr[i][0], tr[i][1]); c.stroke(); } }
      for (const b of t.balls) { c.strokeStyle = '#f4c'; c.lineWidth = 2; c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(b.x + b.vx * 0.05, b.y + b.vy * 0.05); c.stroke();
        c.fillStyle = '#fff'; c.fillText(`${Math.round(b.x)},${Math.round(b.y)} v${Math.round(Math.hypot(b.vx, b.vy))}`, b.x + 12, b.y - 10); }
      for (const ev of this.log.slice(-6)) { c.fillStyle = '#ffd86a'; c.fillText(ev.kind + ' +' + ev.pts, ev.x + 6, ev.y); }
      c.restore();
    },
  };

  // ---- hooks into the game (wrap, never edit, so the game runs the same with or without the kit) ----
  const P = PinTable.prototype, start = P.start, update = P.update, render = P.render, hit = P.hit, drain = P.drain, spawn = P.spawnEnemy, resize = P.resize;
  DC.update0 = update;
  P.start = function (c, h) { const r = start.call(this, c, h); if (h !== null) DC.t = this; return r; };
  P.update = function (rdt) { return update.call(this, rdt * (this === DC.t ? DC.scale : 1)); };
  P.render = function () { const r = render.call(this); if (this === DC.t) DC.drawOverlay(this); return r; };
  P.hit = function (kind, base, x, y, ball, amount) { const before = this.score, r = hit.apply(this, arguments);
    if (this === DC.t) { DC.log.push({ time: Math.round(this.time * 100) / 100, kind, pts: this.score - before, x: Math.round(x), y: Math.round(y) }); if (DC.log.length > 500) DC.log.shift(); } return r; };
  P.drain = function (b) { if (this === DC.t) DC.log.push({ time: Math.round(this.time * 100) / 100, kind: 'drain', pts: 0, x: Math.round(b.x), y: Math.round(b.y) }); return drain.call(this, b); };
  P.spawnEnemy = function () { if (this === DC.t && DC.quiet) return; return spawn.apply(this, arguments); };
  P.resize = function () { resize.call(this); if (this === DC.t && DC.showOverlay) this.lean = false; };
})();
