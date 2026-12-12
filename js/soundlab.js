'use strict';
// ===== The Sounds tab of the Test Lab: hear every sound, tune it, and choose which game events play it. =====
// soundLab(el) fills el. Loaded after sound.js and before lab.js. Everything it changes goes in SOUND_TUNING (localStorage 'dc-sounds').
const SL = { snd: null, sel: 'bumper', power: 0.6, rolling: false, surface: 'wood', speed: 900, repeat: null, timers: [], tick: null, again: 0, el: null };
const slInfo = id => id === 'roll' ? ROLL_INFO : SOUNDS[id];
const slQ = s => SL.el && SL.el.isConnected ? SL.el.querySelector(s) : null;
function slEngine() { return SL.snd = soundEngine(); }
function slHit(id, o = {}) { if (!slEngine().play(id, { power: SL.power, all: !SL.tick, ...o })) return; const b = slQ(`.sl-card[data-id=${id}]`); if (b) { b.classList.add('hit'); clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('hit'), 90); } }
function slRoll(on) {
  SL.rolling = on; if (on) slEngine().roll('board', { speed: SL.speed, surface: SL.surface }); else if (SL.snd) SL.snd.rollStop('board');
  const c = slQ('.sl-card[data-id=roll]'), b = slQ('#sl-rollbtn'); if (c) c.classList.toggle('on', on); if (b) { b.textContent = on ? 'Stop rolling' : 'Start rolling'; b.classList.toggle('on', on); }
}
function slRepeat(on) { clearInterval(SL.repeat); SL.repeat = on ? setInterval(() => slHit(SL.sel), SL.sel === 'drain' || SL.sel === 'spinner' ? 1400 : 500) : null; const b = slQ('#sl-rep'); if (b) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } }
function slStopScene() { SL.timers.forEach(clearTimeout); SL.timers = []; clearInterval(SL.tick); SL.tick = null; if (SL.snd) for (const k of [...SL.snd.rolls.keys()]) if (k !== 'board') SL.snd.rollStop(k); if (SL.el) SL.el.querySelectorAll('[data-scene]').forEach(b => b.classList.remove('on')); }
function slStop() { slStopScene(); slRoll(false); slRepeat(false); }
function slPress(id) { slPick(id); if (id === 'roll') slRoll(!SL.rolling); else slHit(id); }
function slPick(id) { if (id !== SL.sel) slRepeat(false); SL.sel = id; SL.el.querySelectorAll('.sl-card').forEach(p => p.classList.toggle('sel', p.dataset.id === id)); slTune(); }
const slTrig = id => SOUND_EVENTS.filter(e => soundFor(e.id) === id);
const slTip = id => { const t = slTrig(id); return t.length ? 'Plays when:\n' + t.map(e => '• ' + e.name).join('\n') : 'Nothing plays this yet.'; };

function soundLab(el) {
  SL.el = el; 
  el.innerHTML = `<style>
    .sl .sl-cols { display: grid; grid-template-columns: 1fr 360px; gap: 12px; align-items: start; }
    .sl-pads { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 8px; }
    .sl-card { position: relative; border: 3px solid var(--ink); border-radius: 12px; background: #3a2a4a; }
    .sl-card.sel { border-color: #ffd24a; } .sl-card.on { background: #7a4ad0; } .sl-card.hit { background: #b98a2a; }
    .sl-card .sl-play { display: block; width: 100%; height: 100%; min-height: 84px; padding: 8px 34px 8px 10px; border: 0; background: none; color: #fff; font: inherit; text-align: left; cursor: pointer; touch-action: manipulation; }
    .sl-play b { display: block; font-size: 16px; } .sl-play small { opacity: .8; font-size: 12px; }
    .sl-card .lab-q { position: absolute; right: 6px; top: 6px; width: 24px; height: 24px; border: 0; color: #fff; font-family: inherit; cursor: pointer; }
    .sl-tune { border: 3px solid var(--ink); border-radius: 12px; background: rgba(255,255,255,.06); padding: 10px 12px; } .sl-tune h3 { margin: 0; font-size: 18px; } .sl-tune h4 { margin: 12px 0 2px; font-size: 14px; }
    .sl-tune ul { margin: 0; padding-left: 18px; font-size: 13px; }
    .sl-k { display: grid; grid-template-columns: 80px 1fr 40px; gap: 8px; align-items: center; margin: 5px 0; font-size: 14px; } .sl-k output { text-align: right; } .sl-k.off { opacity: .35; }
    .sl input[type=range] { width: 100%; min-width: 0; accent-color: #ffd24a; } .sl-bar { display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: center; margin: 10px 0; } .sl-bar .sl-k { flex: 1 1 260px; grid-template-columns: 100px 1fr 44px; }
    .sl button.sl-b { font: inherit; font-size: 13px; padding: 5px 10px; border: 2px solid var(--ink); border-radius: 8px; background: #3a2a4a; color: #fff; cursor: pointer; } .sl button.sl-b.on { background: #7a4ad0; }
    .sl :focus-visible { outline: 3px solid #9cf; }
    .sl-evs { display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 2px 20px; } .sl-ev { display: flex; align-items: center; gap: 8px; font-size: 14px; padding: 3px 0; } .sl-ev span { flex: 1; } .sl-ev select { font: inherit; font-size: 13px; width: 120px; } .sl-ev.none span { opacity: .6; }
    @media (max-width: 800px) { .sl .sl-cols { grid-template-columns: 1fr; } }
  </style><div class="sl">
    <p class="small">Click a sound to hear it (or press 1 to 0), then tune it on the right. <b>?</b> shows what plays it in the game. Battles use the same settings whenever the Sound feature is on (Features tab).</p>
    <div class="sl-bar" id="sl-top"></div>
    <div class="sl-bar"><button class="sl-b" data-scene="ball">▶ Sample ball</button><button class="sl-b" data-scene="multi">▶ Multiball chaos</button><button class="sl-b" id="sl-stop">■ Stop</button><button class="sl-b" id="sl-mute" aria-pressed="false">Mute</button><span class="small" id="sl-stats"></span></div>
    <div class="sl-cols"><div class="sl-pads">${SOUND_IDS.map((id, i) => `<div class="sl-card" data-id="${id}"><button class="sl-play"><b>${i + 1 <= 10 ? (i + 1) % 10 + ' · ' : ''}${slInfo(id).name}</b><small>${slInfo(id).desc}</small></button><button class="lab-q" aria-label="What plays ${slInfo(id).name}?">?</button></div>`).join('')}</div><section class="sl-tune"></section></div>
    <details id="sl-evd"${SL.evOpen ? ' open' : ''}><summary>What plays when <small id="sl-evn"></small></summary><p class="small">Every game event that can make a sound. Pick a different sound for any of them.</p><div class="sl-evs"></div></details>
  </div>`;
  slQ('#sl-top').append(
    slSlider('Hit strength', { min: 0, max: 1, step: 0.01 }, SL.power, x => Math.round(x * 100) + '%', x => SL.power = x, 'How hard the ball hits. Harder is louder and sharper.'),
    slSlider('Master volume', { min: 0, max: 1, step: 0.01 }, soundOut.vol, x => Math.round(x * 100) + '%', x => setSoundOut({ vol: x })));
  el.querySelectorAll('.sl-card').forEach(c => { const id = c.dataset.id; c.children[0].onclick = () => slPress(id); c.children[1].onclick = () => { slPick(id); slQ('#sl-trig').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }; });
  el.querySelectorAll('[data-scene]').forEach(b => b.onclick = () => slScene(b.dataset.scene));
  slQ('#sl-stop').onclick = slStop; slQ('#sl-evd').ontoggle = e => SL.evOpen = e.target.open;
  const mute = slQ('#sl-mute'), showMute = () => { const m = soundOut.muted; mute.classList.toggle('on', m); mute.textContent = m ? 'Muted' : 'Mute'; mute.setAttribute('aria-pressed', m); }; mute.onclick = () => { setSoundOut({ muted: !soundOut.muted }); showMute(); }; showMute();
  slEvents(); slPick(SL.sel);
}
function slEvents() { // the event list, and the ? tips that read from it
  const box = slQ('.sl-evs'); box.innerHTML = SOUND_EVENTS.filter(e => !e.fixed).map(e => { const cur = soundFor(e.id); return `<label class="sl-ev${cur ? '' : ' none'}"><span>${e.name}</span><select data-ev="${e.id}"><option value="">(silent)</option>${Object.keys(SOUNDS).map(id => `<option value="${id}"${cur === id ? ' selected' : ''}>${SOUNDS[id].name}</option>`).join('')}</select></label>`; }).join('');
  const tips = () => { SL.el.querySelectorAll('.sl-card').forEach(c => c.children[1].dataset.tip = slTip(c.dataset.id)); slQ('#sl-evn').textContent = `(${SOUND_EVENTS.filter(e => soundFor(e.id)).length} of ${SOUND_EVENTS.length} have a sound)`; };
  box.querySelectorAll('select').forEach(s => s.onchange = () => { setSoundFor(s.dataset.ev, s.value); s.parentNode.classList.toggle('none', !s.value); tips(); slTune(); if (s.value) slHit(s.value); }); tips();
}
function slSlider(label, o, val, fmt, fn, tip = '') {
  const l = document.createElement('label'); l.className = 'sl-k'; if (tip) l.dataset.tip = tip; l.innerHTML = `<span>${label}</span><input type="range" min="${o.min}" max="${o.max}" step="${o.step || 0.05}" value="${val}"><output>${fmt(+val)}</output>`;
  l.children[1].oninput = e => { l.children[2].textContent = fmt(+e.target.value); fn(+e.target.value); }; return l;
}
function slTune() {
  const t = slQ('.sl-tune'), id = SL.sel, trig = slTrig(id), redo = () => { if (SL.rolling) SL.snd.roll('board', { speed: SL.speed, surface: SL.surface }); else slRoll(true); };
  const row = html => { const r = document.createElement('div'); r.className = 'sl-bar'; r.innerHTML = html; t.append(r); return r; };
  t.innerHTML = `<h3>${slInfo(id).name}</h3><h4 id="sl-trig">Plays when</h4>${trig.length ? `<ul>${trig.map(e => `<li>${e.name}</li>`).join('')}</ul>` : '<p class="small">Nothing plays this yet. Pick it for an event under "What plays when".</p>'}<h4>Tune it <small>(1.00 is the original)</small></h4>`;
  if (id === 'roll') {
    t.append(slSlider('Ball speed', { min: 0, max: BALL_TOP_SPEED, step: 10 }, SL.speed, x => x, x => { SL.speed = x; redo(); }));
    const r = row('<button class="sl-b" id="sl-rollbtn"></button>' + [['wood', 'Wood floor'], ['wire', 'Wire ramp']].map(([s, n]) => `<button class="sl-b${s === SL.surface ? ' on' : ''}" data-s="${s}">${n}</button>`).join(''));
    r.querySelector('#sl-rollbtn').onclick = () => slRoll(!SL.rolling); r.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { SL.surface = b.dataset.s; r.querySelectorAll('[data-s]').forEach(x => x.classList.toggle('on', x === b)); redo(); });
  }
  for (const k in SOUND_KNOBS) {
    const o = SOUND_KNOBS[k], el = slSlider(o.name, o, (SOUND_TUNING[id] || {})[k] ?? 1, x => x.toFixed(2), x => {
      const s = SOUND_TUNING[id] = SOUND_TUNING[id] || {}; if (x === 1) delete s[k]; else s[k] = x; if (!Object.keys(s).length) delete SOUND_TUNING[id]; saveSoundTuning();
      if (id === 'roll') redo(); else if (!SL.repeat && performance.now() - SL.again > 140) { SL.again = performance.now(); slHit(id); }
    }, o.tip);
    if (id === 'roll' && k === 'len') { el.classList.add('off'); el.children[1].disabled = true; }
    t.append(el);
  }
  const r = row((id === 'roll' ? '' : '<button class="sl-b" id="sl-rep" aria-pressed="false">Repeat</button>') + '<button class="sl-b" id="sl-reset">Reset</button><button class="sl-b" id="sl-copy" data-tip="Copies every change you made, to paste to Claude">Copy all settings</button>');
  if (id !== 'roll') r.querySelector('#sl-rep').onclick = () => { const on = !SL.repeat; slRepeat(on); if (on) slHit(id); };
  r.querySelector('#sl-reset').onclick = () => { delete SOUND_TUNING[id]; saveSoundTuning(); slTune(); if (id === 'roll') { if (SL.rolling) redo(); } else slHit(id); };
  r.querySelector('#sl-copy').onclick = async () => { const s = JSON.stringify(SOUND_TUNING); if (s === '{}') return toast('Nothing is changed yet'); try { await navigator.clipboard.writeText(s); toast('Copied. Paste it to Claude to make it the default.'); } catch (e) { prompt('Copy these settings:', s); } };
  if (id === 'roll') slRoll(SL.rolling); else if (SL.repeat) slRepeat(true);
}

// ---- scenes: a scripted ball, to hear the sounds together ----
// [seconds, sound, power, pan] or [seconds, 'go', speed, pan, 'wood' | 'wire' | 'air']: the ball's speed eases toward each 'go'
const SL_BALL = [[0, 'go', 2300, .8], [.5, 'wall', .7, .7], [.55, 'go', 1500, 0], [.9, 'bumper', .8, -.2], [1.12, 'bumper', .6, .2], [1.28, 'bumper', .9, 0], [1.4, 'go', 900, -.4], [1.6, 'wall', .3, -.8], [1.9, 'go', 1400, -.3], [2.15, 'sling', .7, -.4], [2.4, 'wall', .4, .5], [2.5, 'go', 1100, .2],
  [3, 'flipper', .8, .2], [3.03, 'go', 2600, 0], [3.35, 'target', .8, .5], [3.45, 'go', 1200, .3], [3.9, 'flipper', .8, -.2], [3.93, 'go', 2500, -.4], [4.2, 'ramp', .8, -.5], [4.25, 'go', 1700, -.5, 'wire'], [5.2, 'go', 900, .5, 'wire'], [5.6, 'go', 900, .4, 'air'], [5.8, 'wall', .5, .4], [5.82, 'go', 1000, .2],
  [6.3, 'flipper', .8, .2], [6.33, 'go', 2500, .3], [6.6, 'spinner', .9, .6], [6.65, 'go', 1600, .6], [7.4, 'go', 1300, 0], [7.8, 'monster', .9, 0], [7.85, 'go', 1500, .2], [8.3, 'flipper', .8, -.2], [8.33, 'go', 2600, 0], [8.6, 'monster', 1, 0], [8.65, 'go', 1200, 0], [9.5, 'go', 1700, 0], [9.9, 'flipper', .7, .2], [10.2, 'go', 0, 0, 'air'], [10.25, 'drain', .9, 0]];
function slScene(name) {
  slStop(); const e = slEngine(); e.played = e.skipped = 0; slQ(`[data-scene=${name}]`).classList.add('on');
  const n = name === 'ball' ? 1 : 5, balls = Array.from({ length: n }, () => ({ s: 0, to: 0, pan: 0, surf: 'wood' })), at = (t, f) => SL.timers.push(setTimeout(f, t * 1000));
  if (name === 'ball') for (const [t, what, x, pan, surf] of SL_BALL) at(t, () => { if (what === 'go') Object.assign(balls[0], { to: x, pan, surf: surf || 'wood' }); else slHit(what, { power: x, pan }); });
  else { const bag = ['bumper', 'bumper', 'bumper', 'bumper', 'wall', 'wall', 'sling', 'target', 'spinner', 'flipper', 'flipper', 'monster'];
    for (let t = 0; t < 7.2; t += 0.02 + Math.random() * 0.05) at(t, () => { const pan = Math.random() * 2 - 1, b = balls[Math.random() * n | 0]; b.to = 500 + Math.random() * 2000; b.pan = pan; slHit(bag[Math.random() * bag.length | 0], { power: .3 + Math.random() * .7, pan }); });
    at(7.3, () => { balls.forEach(b => b.to = 0); slHit('drain', { power: 1 }); }); }
  SL.tick = setInterval(() => { balls.forEach((b, i) => { b.s += (b.to - b.s) * 0.18; e.roll('s' + i, { speed: b.s, surface: b.surf, air: b.surf === 'air', pan: b.pan }); }); const s = slQ('#sl-stats'); if (s) s.textContent = `${e.played} played, ${e.skipped} skipped to avoid clutter`; }, 33);
  at(name === 'ball' ? 11.4 : 8, slStopScene);
}
// leaving the tab (any screen change) stops everything that is still going
new MutationObserver(() => { if (SL.el && !SL.el.isConnected) { slStop(); SL.el = null; } }).observe(document.getElementById('app'), { childList: true, subtree: true });
addEventListener('keydown', e => { if (!SL.el || !SL.el.isConnected || e.repeat || e.ctrlKey || e.metaKey || e.altKey || document.activeElement.tagName === 'SELECT') return; const i = '1234567890'.indexOf(e.key); if (i >= 0 && SOUND_IDS[i]) slPress(SOUND_IDS[i]); });
