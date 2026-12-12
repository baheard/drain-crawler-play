'use strict';
// ===== Features: big pieces of the game that can be switched on and off, each with a state. =====
// Real runs use only Stable features. The Test Lab lets you switch any of them on or off (saved in localStorage 'dc-lab-feats').
// Game code asks feat('id'). Each feature has a matching entry in .tome/features.md (same heading as `name`).
// States: stable (approved, in real runs), current (being worked on now), experimental (off until you try it), needs (needs work, parked).
const FEATURE_STATES = {
  stable:       { name: 'Stable',       desc: 'Approved. On in real runs.', color: '#2a6a3a' },
  current:      { name: 'Current',      desc: 'What we are working on now. On in the lab, off in real runs.', color: '#2a5a8a' },
  experimental: { name: 'Experimental', desc: 'Off by default. Switch it on to try it.', color: '#8a5a1a' },
  needs:        { name: 'Needs work',   desc: 'Parked: off, and flagged so it does not get lost.', color: '#7a2a2a' },
};
const FEATURES = {
  pixelView:   { name: 'Pixel view', state: 'stable', icon: '🖼',
    desc: 'The tilted pixel-art table. Off shows the flat 2D table (G also switches during a battle).',
    more: 'Drawn by js/pixel.js at low resolution over the hidden 2D game. Your choice is remembered on this device.' },
  questTracker:{ name: 'Main quest tracker', state: 'stable', icon: '🏁',
    desc: 'The objective, bar and percentage at the top of the pixel table.',
    more: 'The tracker: constant text, a bar that fills as the main quest gets closer. The side panel list stays either way.' },
  winScreen:   { name: 'Win screen', state: 'stable', icon: '⭐',
    desc: 'Finishing the main quest freezes the table and shows what you finished, your score, a 1 to 5 star rating with notes, and Leave or Keep playing.',
    more: 'js/winscreen.js. Off = the old way: play goes on, and you have 2 seconds to press C for the Quick Escape.' },
  rampGating:  { name: 'Ramp gating', state: 'stable', icon: '🚧', lab: false,
    desc: 'Early floors have fewer ramps: none on floors 0 to 2, one from floor 3, all from floor 6.',
    more: 'The rule (RAMPS_FROM in data.js). Off by default in the lab so every ramp shows; switch it on to see a table as an early floor would (the lab battle is floor 1, 5 or 9 by act).' },
  bumperJitter:{ name: 'Bumper jitter', state: 'current', icon: '🎲',
    desc: 'Bumpers add a little random sideways kick, so a ball cannot bounce straight up and down forever.',
    more: 'Added after a ball landing dead on top of a plateau bumper bounced in place for ever. Off = the pure physics kick.' },
  foe:         { name: 'Foe at the top', state: 'current', icon: '👹',
    desc: 'A baddie behind the far edge (Bramble Ogre on the Grove tables). Your score is the beating; he gloats when you get hurt.',
    more: 'Needs a table with foe: { name, goal }. Bar drains as score climbs toward the goal, he reels every tenth and looks worse in stages, falls at 100%. Brainstorm of next steps in ideas.md ("Foe at the top").' },
  sound:       { name: 'Sound', state: 'current', icon: '🔊',
    desc: 'Sounds in battle: hits, flippers, the ball rolling. Off = silent.',
    more: 'Made in code (js/sound.js), tuned in the Sounds tab. Mute is in the pause menu and the Sounds tab.' },
  landMap:     { name: 'Island map', state: 'stable', icon: '🏝',
    desc: 'The act map is an island in the sea: you land at the bottom left and work up to the boss at the top right. Off = the tall map.',
    more: 'Same paths and nodes, laid out and painted differently (landLayout in js/pixmap.js). Compare both at proto/landmap.html.' },
  tallTables:  { name: 'Taller tables', state: 'current', icon: '📏',
    desc: 'Tables with extend: N grow N taller at the bottom (The Grove: hallway is 960 instead of 840).',
    more: 'Everything at the bottom moves down: flippers, slings, plunger, drain, kickbacks. Off = every table at the normal 840.' },
};
const FEAT_ON = (() => { try { return JSON.parse(localStorage.getItem('dc-lab-feats')) || {}; } catch (e) { return {}; } })();
// The lab can move a feature to another state (drag it, or its dropdown). That is saved on this browser only, in 'dc-feat-states';
// to make it the default for everyone, change `state` above. Moving one never changes whether it is on in the lab.
const FEAT_STATE = (() => { try { return JSON.parse(localStorage.getItem('dc-feat-states')) || {}; } catch (e) { return {}; } })();
function featState(id) { return FEATURE_STATES[FEAT_STATE[id]] ? FEAT_STATE[id] : FEATURES[id].state; }
function setFeatState(id, state) {
  if (!FEATURES[id] || !FEATURE_STATES[state]) return; const on = id in FEAT_ON ? FEAT_ON[id] : featDefault(id, true);
  if (state === FEATURES[id].state) delete FEAT_STATE[id]; else FEAT_STATE[id] = state;
  localStorage.setItem('dc-feat-states', JSON.stringify(FEAT_STATE)); if (id !== 'pixelView') setFeat(id, on);
}
function featDefault(id, lab) { const f = FEATURES[id]; if (!f) return true; const st = featState(id); if (!lab) return st === 'stable';
  if (f.lab != null) return f.lab; return st === 'stable' || st === 'current'; }
function feat(id) {
  if (id === 'pixelView') return window.PIXEL_ON !== false;
  const lab = !!(typeof RUN !== 'undefined' && RUN && RUN.lab);
  if (!lab) return featDefault(id, false);
  return id in FEAT_ON ? FEAT_ON[id] : featDefault(id, true);
}
function setFeat(id, on) {
  if (id === 'pixelView') { if (window.toggleLook && (window.PIXEL_ON !== false) !== on) toggleLook(); else localStorage.setItem('dc-look', on ? 'pixel' : '2d'); window.PIXEL_ON = on; return; }
  if (on === featDefault(id, true)) delete FEAT_ON[id]; else FEAT_ON[id] = on;
  localStorage.setItem('dc-lab-feats', JSON.stringify(FEAT_ON));
}
function resetFeats() { Object.keys(FEAT_ON).forEach(k => delete FEAT_ON[k]); localStorage.removeItem('dc-lab-feats'); }
