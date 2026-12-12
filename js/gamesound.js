'use strict';
// ===== Sound in battles. Off unless the 'sound' feature is on (js/features.js). =====
// table.js calls this.sfx(event, power, x) for one-off sounds and gameRoll() every frame for the rolling. Which sound an event plays: SOUND_EVENTS in sound.js.
const gamePan = x => x === undefined ? 0 : (x - 222) / 222;
window.gameSfx = (ev, power, x) => {
  if (!feat('sound')) return; const id = soundFor(ev); if (!SOUNDS[id]) return;
  const s = soundEngine(); if (s.ctx.state === 'running') s.play(id, { power, pan: gamePan(x) }); // while suspended, sounds would pile up and all go off at once
};
// Speed is measured from how far the ball really moved, so a ball at rest is silent, and slow motion and level changes just work.
let rollAcc = 0;
window.gameRoll = (t, dt) => {
  rollAcc += dt; if (rollAcc < 0.03) return; const el = rollAcc; rollAcc = 0;
  if (!feat('sound')) { if (window.SOUND && SOUND.rolls.size) gameRollStop(); return; }
  const s = soundEngine(); if (s.ctx.state !== 'running') return;
  for (const k of [...s.rolls.keys()]) if (!t.balls.includes(k)) s.rollStop(k);
  for (const b of t.balls) { const d = b.rollX === undefined || t.over ? 0 : Math.hypot(b.x - b.rollX, b.y - b.rollY); b.rollX = b.x; b.rollY = b.y;
    if (d / el > BALL_TOP_SPEED * 1.2) continue; // it was moved, not rolled (kickback, level change)
    s.roll(b, { speed: d / el, surface: b.ramp && b.ramp.rp.def.wire ? 'wire' : 'wood', pan: gamePan(b.x) }); }
};
window.gameRollStop = () => { if (window.SOUND) for (const k of [...SOUND.rolls.keys()]) if (typeof k === 'object') SOUND.rollStop(k); };
document.addEventListener('visibilitychange', () => { if (document.hidden) gameRollStop(); }); // a hidden tab stops drawing, which would leave the last roll droning
