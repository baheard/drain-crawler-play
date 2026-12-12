'use strict';
// ===== Sound: every effect is made in code with Web Audio, no files. =====
// Used by battles (js/gamesound.js, when the 'sound' feature is on) and by the Sounds tab of the Test Lab (js/soundlab.js).
// const snd = new SoundEngine(new AudioContext());
// snd.play('bumper', { power: 0..1, pan: -1..1 })   power = how hard the hit was
// snd.roll(ballId, { speed, surface: 'wood' | 'wire', air, pan })   call every frame; snd.rollStop(ballId) when the ball is gone
// Tuning: each sound has six knobs (SOUND_KNOBS), all multipliers where 1 = as designed. Changes from the Sounds tab live in localStorage 'dc-sounds'.
const SOUND_KNOBS = {
  vol:    { name: 'Volume',     min: 0,   max: 2, tip: 'How loud' },
  pitch:  { name: 'Pitch',      min: 0.5, max: 2, tip: 'Deeper or higher' },
  len:    { name: 'Length',     min: 0.3, max: 3, tip: 'Short and dry, or long and ringing' },
  bright: { name: 'Brightness', min: 0.3, max: 3, tip: 'Dull or sharp' },
  body:   { name: 'Thump',      min: 0,   max: 2, tip: 'How much low punch is under it' },
  vary:   { name: 'Variation',  min: 0,   max: 3, tip: 'How different each hit is from the last' },
};
const SOUND_KEY = 'dc-sounds', BALL_TOP_SPEED = 2800; // same cap as table.js

// make(k, p): k = the building blocks for this one hit, p = power 0..1.
// level = balances the sounds against each other at knob 1 (measured, see .tome/sound.md).
// minor = plain contact (walls, posts, balls). These are the clutter, so at most one plays every MINOR_GAP seconds, all kinds together,
// and never right on top of a real hit. Soft ones are skipped in play (MINOR_MIN).
// gap = shortest time between two of the same sound; duck = quiets everything else for a moment and is never skipped.
const MINOR_GAP = 0.3, MINOR_MIN = 0.18;
const SOUNDS = {
  wall: { name: 'Wall', desc: 'Steel ball clacks off wood and rail', level: 0.45, gap: 0.12, minor: true, make(k, p) {
    k.noise({ filter: 'bandpass', f: 1900 + 1500 * p, q: 1.2, dur: 0.035, gain: 0.8 });
    k.ring([[620, 0.07, 0.4], [1490, 0.04, 0.25], [2730, 0.025, 0.15]]);
    k.thump({ f: 190, to: 110, dur: 0.06, gain: 0.45 });
  } },
  flipper: { name: 'Flipper', desc: 'Coil fires, bat snaps up', level: 0.12, gap: 0.06, make(k, p) {
    k.noise({ filter: 'bandpass', f: 1150, q: 0.8, dur: 0.045, gain: 0.9 });
    k.thump({ f: 150, to: 58, dur: 0.1, gain: 0.95 });
    k.noise({ filter: 'highpass', f: 2600, q: 0.7, dur: 0.02, gain: 0.35, at: 0.028 }); // the bat hitting its stop
    k.ring([[340, 0.05, 0.2]], { at: 0.028 });
  } },
  bumper: { name: 'Bumper', desc: 'The pop: a kick and a bright bell', level: 0.7, gap: 0.06, make(k, p) {
    k.noise({ filter: 'bandpass', f: 1500, q: 0.7, dur: 0.04, gain: 0.6 });
    k.thump({ f: 230, to: 62, dur: 0.14, gain: 1 });
    k.ring([[784, 0.24, 0.3], [1568, 0.16, 0.16], [2360, 0.09, 0.1]]);
  } },
  sling: { name: 'Slingshot', desc: 'Rubber twang and a kick', level: 0.75, gap: 0.08, make(k, p) {
    k.tone({ type: 'triangle', f: 420, to: 170, dur: 0.11, gain: 0.6 });
    k.tone({ type: 'sawtooth', f: 210, to: 120, dur: 0.07, gain: 0.22, cut: 1600 });
    k.noise({ filter: 'bandpass', f: 2100, q: 0.9, dur: 0.03, gain: 0.7 });
    k.thump({ f: 170, to: 70, dur: 0.09, gain: 0.7 });
  } },
  target: { name: 'Drop target', desc: 'Plastic smack, then it drops and clicks', level: 0.75, gap: 0.06, make(k, p) {
    k.noise({ filter: 'bandpass', f: 2500, q: 1.4, dur: 0.03, gain: 0.9 });
    k.ring([[930, 0.06, 0.4], [1870, 0.035, 0.2]]);
    k.thump({ f: 210, to: 120, dur: 0.05, gain: 0.5 });
    k.noise({ filter: 'bandpass', f: 1300, q: 2, dur: 0.03, gain: 0.5, at: 0.075 });
    k.ring([[460, 0.06, 0.3]], { at: 0.075 });
  } },
  spinner: { name: 'Spinner', desc: 'A run of ticks that slows down', level: 1.1, gap: 0.03, make(k, p) {
    const n = 3 + Math.round(11 * p); let t = 0;
    for (let i = 0; i < n; i++) {
      const left = 1 - i / n;
      k.noise({ filter: 'bandpass', f: 3300, q: 3, dur: 0.014, gain: 0.35 + 0.45 * left, at: t });
      k.ring([[i % 2 ? 1180 : 1320, 0.035, 0.3 * (0.4 + 0.6 * left)]], { at: t });
      t += (0.035 + 0.09 * (1 - left) ** 2) * k.v.len; // each turn takes longer than the last
    }
  } },
  ramp: { name: 'Ramp', desc: 'Whoosh up, then a rising chime', level: 0.8, gap: 0.15, make(k, p) {
    k.noise({ filter: 'bandpass', f: 500, to: 2600, q: 1.3, dur: 0.32, gain: 0.5, attack: 0.1 });
    [587, 740, 880, 1175].forEach((f, i) => k.ring([[f, 0.26, 0.28], [f * 2, 0.12, 0.1]], { at: 0.12 + i * 0.06 * k.v.len }));
    k.thump({ f: 140, to: 80, dur: 0.1, gain: 0.35 });
  } },
  drain: { name: 'Drain', desc: 'The ball is gone: a sinking groan', level: 0.36, gap: 0.3, duck: 0.9, make(k, p) {
    k.tone({ type: 'sawtooth', f: 220, to: 52, dur: 0.85, gain: 0.4, cut: 900 });
    k.tone({ type: 'sawtooth', f: 233, to: 49, dur: 0.85, gain: 0.3, cut: 700 });
    k.noise({ filter: 'lowpass', f: 900, to: 120, q: 0.8, dur: 0.6, gain: 0.35 });
    k.thump({ f: 95, to: 34, dur: 0.5, gain: 0.9, at: 0.3 * k.v.len });
  } },
  monster: { name: 'Monster hit', desc: 'A meaty smack and a grunt', level: 0.9, gap: 0.05, duck: 0.2, make(k, p) {
    k.noise({ filter: 'lowpass', f: 1500, to: 300, q: 1, dur: 0.1, gain: 0.95 });
    k.thump({ f: 170, to: 45, dur: 0.16, gain: 1 });
    k.tone({ type: 'sawtooth', f: 165, to: 82, dur: 0.2, gain: 0.45, cut: 750, q: 5, at: 0.025, attack: 0.015 });
    k.tone({ type: 'square', f: 112, to: 64, dur: 0.17, gain: 0.2, cut: 500, at: 0.03, attack: 0.015 });
  } },
  click: { name: 'Ball click', desc: 'Steel on steel: a tiny bright tick', level: 0.5, gap: 0.15, minor: true, make(k, p) {
    k.noise({ filter: 'highpass', f: 4200, q: 0.7, dur: 0.008, gain: 0.5 });
    k.ring([[2850, 0.045, 0.5], [4630, 0.035, 0.35], [7180, 0.02, 0.2]]);
  } },
  thud: { name: 'Rubber thud', desc: 'Ball lands soft on flipper rubber', level: 0.5, gap: 0.2, minor: true, make(k, p) {
    k.noise({ filter: 'lowpass', f: 520, to: 220, q: 0.7, dur: 0.05, gain: 0.7 });
    k.tone({ type: 'triangle', f: 260, to: 170, dur: 0.06, gain: 0.35 });
    k.thump({ f: 135, to: 80, dur: 0.08, gain: 0.6 });
  } },
  knock: { name: 'Hollow knock', desc: 'Ball raps a wooden post', level: 0.4, gap: 0.15, minor: true, make(k, p) {
    k.noise({ filter: 'bandpass', f: 900, q: 1.5, dur: 0.015, gain: 0.6 });
    k.ring([[415, 0.09, 0.6], [690, 0.06, 0.4], [1130, 0.03, 0.2]]);
    k.thump({ f: 160, to: 120, dur: 0.05, gain: 0.3 });
  } },
};
// The rolling sound is a loop, not a hit, so it has its own code in roll(). It shares the knobs (Length does nothing to it).
const ROLL_INFO = { name: 'Rolling', desc: 'Steel ball rumbling over wood, faster knocks as it speeds up' };
const SOUND_IDS = ['roll', ...Object.keys(SOUNDS)];

const SOUND_TUNING = (() => { try { const o = JSON.parse(localStorage.getItem(SOUND_KEY)); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } })(); // { soundId: { knob: n }, events: { eventId: soundId or '' } }
function saveSoundTuning() { localStorage.setItem(SOUND_KEY, JSON.stringify(SOUND_TUNING)); }

// Every game event that can make a sound, and the one it plays ('' = silent for now). The lab's ? tips read this list, so it is the single
// source of truth. Ids match the kinds in PinTable.hit() where there is one; the others (marked +) have their own sfx() call in table.js.
const SOUND_EVENTS = [
  { id: 'rollWood', name: 'Ball rolls on the floor', sound: 'roll', fixed: true }, { id: 'rollWire', name: 'Ball rolls on a wire ramp', sound: 'roll', fixed: true }, // +
  { id: 'wall', name: 'Ball hits a wall or rail', sound: 'wall' }, { id: 'ballBall', name: 'Two balls hit each other', sound: 'click' }, { id: 'flipTouch', name: 'Ball lands on a flipper', sound: 'thud' }, // +
  { id: 'stand', name: 'Ball hits a ramp stand', sound: 'knock' },
  { id: 'flip', name: 'You press a flipper', sound: 'flipper' }, { id: 'launch', name: 'You launch the ball', sound: 'flipper' }, // +
  { id: 'bumper', name: 'Ball hits a bumper', sound: 'bumper' }, { id: 'sling', name: 'Ball hits a slingshot', sound: 'sling' }, { id: 'kickback', name: 'A kickback saves the ball', sound: 'sling' },
  { id: 'drop', name: 'Drop target knocked down', sound: 'target' }, { id: 'standup', name: 'Standup target hit', sound: 'target' }, { id: 'dropBank', name: 'Whole target bank cleared', sound: '' },
  { id: 'spinner', name: 'Ball flicks a spinner', sound: 'spinner' }, { id: 'ramp', name: 'Ramp shot made', sound: 'ramp' }, { id: 'orbit', name: 'Orbit shot made', sound: '' },
  { id: 'lane', name: 'Ball rolls through a lane', sound: '' }, { id: 'laneSet', name: 'All lanes lit', sound: '' }, { id: 'saucer', name: 'Ball drops in a saucer', sound: '' },
  { id: 'monsterHit', name: 'Ball hits a monster', sound: 'monster' }, { id: 'glutton', name: 'Ball pounds The Glutton', sound: 'monster' }, { id: 'piece', name: 'Ball hits a nest, cage, wall or vault', sound: 'wall' }, { id: 'enemy', name: 'Monster defeated', sound: '' },
  { id: 'drain', name: 'Ball lost down the drain', sound: 'drain' }, { id: 'hurt', name: 'You lose health', sound: '' }, { id: 'nudge', name: 'You nudge the table', sound: '' }, { id: 'tilt', name: 'The table tilts', sound: '' }, // +
  { id: 'multiball', name: 'Multiball starts', sound: '' }, { id: 'perfect', name: 'Perfect Start', sound: '' }, { id: 'win', name: 'Battle won', sound: '' }, { id: 'lose', name: 'Run lost', sound: '' },
];
function soundFor(ev) { const e = SOUND_EVENTS.find(x => x.id === ev), o = (SOUND_TUNING.events || {})[ev]; return !e ? '' : !e.fixed && (o === '' || SOUNDS[o]) ? o : e.sound; }
function setSoundFor(ev, id) { const m = SOUND_TUNING.events = SOUND_TUNING.events || {}; if (id === SOUND_EVENTS.find(x => x.id === ev).sound) delete m[ev]; else m[ev] = id; if (!Object.keys(m).length) delete SOUND_TUNING.events; saveSoundTuning(); }

class SoundEngine {
  constructor(ctx, tuning = SOUND_TUNING) {
    this.ctx = ctx; this.tuning = tuning; this.master = 0.7; this.muted = false;
    this.maxVoices = 14; this.ends = []; this.last = {}; this.rolls = new Map(); this.skipped = 0; this.played = 0;
    this.out = ctx.createGain(); this.out.gain.value = this.master;
    const limit = ctx.createDynamicsCompressor(); // keeps a busy multiball from clipping
    limit.threshold.value = -12; limit.ratio.value = 8; limit.attack.value = 0.002; limit.release.value = 0.12; limit.knee.value = 8;
    this.soft = ctx.createGain(); this.loud = ctx.createGain(); // soft gets quieter while a 'duck' sound plays
    this.soft.connect(limit); this.loud.connect(limit); limit.connect(this.out); this.out.connect(ctx.destination);
    const n = ctx.sampleRate * 2; this.white = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = this.white.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  }
  knobs(id) { const t = this.tuning[id] || {}, v = {}; for (const k in SOUND_KNOBS) v[k] = Number.isFinite(t[k]) ? t[k] : 1; return v; }
  setMaster(x) { this.master = x; this.out.gain.setTargetAtTime(this.muted ? 0 : x, this.ctx.currentTime, 0.02); }
  setMuted(m) { this.muted = m; this.setMaster(this.master); }

  // returns true if it played, false if it was skipped (too soon after the last one, or too many at once)
  play(id, { power = 0.6, pan = 0, at, all = false } = {}) {
    const s = SOUNDS[id]; if (!s) return false;
    const now = at ?? this.ctx.currentTime;
    this.ends = this.ends.filter(e => e > now);
    if (now - (this.last[id] ?? -9) < s.gap || (!s.duck && this.ends.length >= this.maxVoices)) { this.skipped++; return false; }
    if (s.minor && !all && (power < MINOR_MIN || now - (this.lastMinor ?? -9) < MINOR_GAP || now - (this.lastMain ?? -9) < 0.1)) { this.skipped++; return false; }
    if (s.minor) this.lastMinor = now; else this.lastMain = now;
    this.recent = (this.recent || []).filter(x => now - x < 0.6); const crowd = s.duck ? 1 : 1 / (1 + 0.2 * this.recent.length); this.recent.push(now); // a flurry of hits gets quieter as it goes on
    this.last[id] = now; this.played++;
    const p = Math.max(0, Math.min(1, power)), v = this.knobs(id), jit = a => 1 + (Math.random() * 2 - 1) * a * v.vary;
    const bus = this.ctx.createGain(), pn = this.ctx.createStereoPanner(); pn.pan.value = Math.max(-1, Math.min(1, pan)) * 0.6;
    bus.gain.value = crowd * (0.06 + 0.94 * p ** 1.7) * s.level * v.vol * Math.max(0.2, jit(0.1));
    bus.connect(pn); pn.connect(s.duck ? this.loud : this.soft);
    // a harder hit is also a little higher, not just louder and sharper
    const k = this.blocks(bus, now, v, Math.max(0.5, jit(0.05)) * (0.88 + 0.24 * p), (0.55 + 0.6 * p) * v.bright * Math.max(0.4, jit(0.12)));
    s.make(k, p); this.ends.push(k.end);
    if (s.duck) { const g = this.soft.gain; g.cancelScheduledValues(now); g.setTargetAtTime(0.4, now, 0.01); g.setTargetAtTime(1, now + s.duck, 0.12); }
    return true;
  }

  // the four building blocks: noise (smack), tone (sweep), thump (low punch), ring (struck metal or bell)
  blocks(bus, now, v, pitch, bright) {
    const ctx = this.ctx, white = this.white, top = ctx.sampleRate * 0.45, hz = f => Math.max(20, Math.min(top, f));
    const env = (at, dur, gain, attack = 0.001) => {
      const g = ctx.createGain(), t = now + at; g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(Math.max(0.0001, gain), t + attack); g.gain.exponentialRampToValueAtTime(Math.max(0.0001, gain * 0.01), t + attack + dur); g.gain.linearRampToValueAtTime(0, t + attack + dur + 0.02);
      g.connect(bus); k.end = Math.max(k.end, t + attack + dur); return g;
    };
    const k = { v, end: now,
      noise({ filter, f, to, q = 1, dur, gain, at = 0, attack }) {
        dur *= v.len; const src = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), t = now + at;
        src.buffer = white; src.loop = true; fl.type = filter; fl.Q.value = q;
        fl.frequency.setValueAtTime(hz(f * pitch * v.pitch * bright), t); if (to) fl.frequency.exponentialRampToValueAtTime(hz(to * pitch * v.pitch * bright), t + dur);
        src.connect(fl); fl.connect(env(at, dur, gain, attack)); src.start(t, Math.random() * 1.9); src.stop(t + dur + 0.15);
      },
      tone({ type = 'sine', f, to, dur, gain, at = 0, cut, q = 1, attack }) {
        dur *= v.len; const o = ctx.createOscillator(), t = now + at; o.type = type;
        o.frequency.setValueAtTime(hz(f * pitch * v.pitch), t); if (to) o.frequency.exponentialRampToValueAtTime(hz(to * pitch * v.pitch), t + dur);
        let end = o; if (cut) { const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.Q.value = q; fl.frequency.value = hz(cut * bright); o.connect(fl); end = fl; }
        end.connect(env(at, dur, gain, attack)); o.start(t); o.stop(t + dur + 0.15);
      },
      thump(o) { if (v.body > 0) k.tone({ ...o, gain: o.gain * v.body }); },
      ring(parts, { at = 0 } = {}) { parts.forEach(([f, dur, gain], i) => k.tone({ f, dur, gain: gain * (i ? Math.min(2, bright) : 1), at })); },
    };
    return k;
  }

  // Rolling is hundreds of tiny random knocks a second, each ringing the surface it is on. Do NOT make it from filtered hiss, or sweep a filter
  // with speed: that is the recipe for wind, and it sounded like flying. The surface keeps its own tone; speed packs the knocks closer.
  knocks(rate, modes, smack) { // a 4 second loop. modes: [Hz, seconds to die away, gain]
    const sr = this.ctx.sampleRate, n = sr * 4, hits = new Float32Array(n), buf = this.ctx.createBuffer(1, n, sr), d = buf.getChannelData(0);
    for (let i = 0; i < rate * 4; i++) hits[Math.random() * n | 0] += (Math.random() < 0.5 ? -1 : 1) * Math.random() ** 3; // mostly faint, now and then a real knock
    for (const [f, t, g] of modes) { const q = Math.exp(-1 / (t * sr)), c = 2 * q * Math.cos(2 * Math.PI * f / sr), q2 = q * q, k = g * Math.sin(2 * Math.PI * f / sr); let y1 = 0, y2 = 0;
      for (let i = -sr / 4 | 0; i < n; i++) { const y = k * hits[(i + n) % n] + c * y1 - q2 * y2; y2 = y1; y1 = y; if (i >= 0) d[i] += y; } } // starts early so the loop has no seam
    for (let i = 0; i < n; i++) d[i] += hits[i] * smack;
    let e = 0; for (let i = 0; i < n; i++) e += d[i] * d[i]; const m = 0.1 / Math.sqrt(e / n); for (let i = 0; i < n; i++) d[i] *= m; return buf;
  }
  roll(id, { speed = 0, surface = 'wood', air = false, pan = 0 } = {}) {
    const ctx = this.ctx, t = ctx.currentTime, v = this.knobs('roll'); let r = this.rolls.get(id);
    if (!r) {
      this.woodBuf = this.woodBuf || this.knocks(170, [[92, 0.03, 1], [168, 0.022, 0.8], [287, 0.014, 0.8], [455, 0.009, 0.65], [810, 0.005, 0.45]], 0.02);
      this.wireBuf = this.wireBuf || this.knocks(90, [[210, 0.02, 0.4], [1240, 0.03, 0.3], [2150, 0.025, 0.25], [3480, 0.018, 0.15]], 0.03);
      r = { wood: ctx.createBufferSource(), wire: ctx.createBufferSource(), woodG: ctx.createGain(), wireG: ctx.createGain(), thump: ctx.createBiquadFilter(), cut: ctx.createBiquadFilter(),
        turn: ctx.createOscillator(), turnG: ctx.createGain(), amp: ctx.createGain(), g: ctx.createGain(), pan: ctx.createStereoPanner() };
      r.wood.buffer = this.woodBuf; r.wire.buffer = this.wireBuf; r.wood.loop = r.wire.loop = true; r.woodG.gain.value = surface === 'wire' ? 0 : 1; r.wireG.gain.value = surface === 'wire' ? 1 : 0; r.g.gain.value = 0;
      r.thump.type = 'lowshelf'; r.thump.frequency.value = 200; r.cut.type = 'lowpass'; r.cut.Q.value = 0.5;
      r.wood.connect(r.woodG); r.wire.connect(r.wireG); r.woodG.connect(r.thump); r.wireG.connect(r.thump); r.thump.connect(r.cut); r.cut.connect(r.amp);
      r.turn.connect(r.turnG); r.turnG.connect(r.amp.gain); r.amp.connect(r.g); r.g.connect(r.pan); r.pan.connect(this.soft); // turn: a faint throb, once per turn of the ball
      r.wood.start(t, Math.random() * 3.9); r.wire.start(t, Math.random() * 3.9); r.turn.start(t); this.rolls.set(id, r);
    }
    const s = Math.max(0, Math.min(1, speed / BALL_TOP_SPEED)), wire = surface === 'wire', set = (p, x, c = 0.04) => p.setTargetAtTime(x, t, c);
    set(r.g.gain, air || speed < 25 ? 0 : s ** 0.6 * (wire ? 0.16 : 0.22) * v.vol, air ? 0.015 : 0.05);
    const rate = (0.75 + 0.6 * s ** 0.7) * v.pitch; set(r.wood.playbackRate, rate); set(r.wire.playbackRate, rate); // small range on purpose
    set(r.woodG.gain, wire ? 0 : 1); set(r.wireG.gain, wire ? 1 : 0); set(r.thump.gain, v.body > 0 ? Math.max(-30, 20 * Math.log10(v.body)) : -30);
    set(r.cut.frequency, Math.min(ctx.sampleRate * 0.45, (wire ? 5200 : 1500) * v.bright)); set(r.turn.frequency, 2 + 14 * s); set(r.turnG.gain, Math.min(0.8, 0.22 * v.vary)); set(r.pan.pan, Math.max(-1, Math.min(1, pan)) * 0.6);
  }
  rollStop(id) { const r = this.rolls.get(id); if (!r) return; const t = this.ctx.currentTime; this.rolls.delete(id); r.g.gain.cancelScheduledValues(t); r.g.gain.setTargetAtTime(0, t, 0.03); for (const x of [r.wood, r.wire, r.turn]) x.stop(t + 0.3); }
}

// One engine for the whole page. Volume and mute are remembered on this device, apart from the tuning.
window.soundOut = (() => { const d = { vol: 0.7, muted: false }; try { return { ...d, ...JSON.parse(localStorage.getItem('dc-sound-out')) }; } catch (e) { return d; } })();
function soundEngine() { // browsers keep it suspended until a click or a key press; resume() is harmless before that
  if (!window.SOUND) { const s = window.SOUND = new SoundEngine(new AudioContext({ latencyHint: 'interactive' })); s.muted = soundOut.muted; s.setMaster(soundOut.vol); }
  if (SOUND.ctx.state === 'suspended') SOUND.ctx.resume(); return SOUND;
}
function setSoundOut(o) { Object.assign(soundOut, o); localStorage.setItem('dc-sound-out', JSON.stringify(soundOut)); if (window.SOUND) { SOUND.muted = soundOut.muted; SOUND.setMaster(soundOut.vol); } }
