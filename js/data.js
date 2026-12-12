'use strict';
// ===== Dungeon Plunge — game data =====

// How long cashing out takes. The ball stays live the whole time, so you can't bail at the last second.
const CASHOUT_TIME = 10;          // normal departure
const QUICK_ESCAPE_TIME = 0;      // quick escape is instant
const QUICK_ESCAPE_WINDOW = 2;    // seconds after the quest completes that quick escape is offered: you have to be quick
const QUICK_REWARD = { gold: 10, heal: 5 }; // leaving at once pays: the reason not to linger (a big countdown panel offers it)
// Wizard mode: every non-boss table offers one sigil shot (an objective at the full chapter count, so harder than a side quest). Sigils carry
// across the act; at the act boss, enough of them open WIZARD MODE (monsters stunned, ×2 damage and points, multiball) and the next one needs
// WIZ_STEP more. Fewer give a short spark (stun + ×1.5 damage, WIZ_SPARK s per sigil). Sigils are spent at the boss either way.
// Never impossible: a typical act has about 6 battles before the boss, so the need stops at WIZ_MAX; after that each wizard mode makes the
// sigil shots themselves WIZ_SIGIL_UP longer instead.
const WIZ_NEED = 3, WIZ_STEP = 1, WIZ_MAX = 4, WIZ_T = 20, WIZ_SPARK = 3, WIZ_SIGIL_K = 1, WIZ_SIGIL_UP = 0.2;
const LOCKS_NEED = 3, MB_BALLS = 2, MB_SAVE = 8; // multiball: lock shots needed (each multiball after needs 2 more), extra balls released, ball-save seconds
const RAMP_MON_R = 9; // a monster on a ramp is drawn no wider than this radius, so it stands between the rails
const ENTER_T = 1.1, RAMP_BOARD_CHANCE = 0.4, RAMP_KNOCK_MULT = 1.5; // monsters climb on over the rail / rise out of a hazard (s); chance a monster heads up a ramp each leg; ramp-shot damage bonus
const SPIN_DRAG = 0.9, SPIN_WHIRL_EVERY = 10, SPIN_WHIRL_DMG = 1; // spinner plate slows ~exp(-0.9 t); every 10 spins it flings a whirl at a monster (1 = one normal ball hit)
const RAMPS_FROM = [3, 6];      // ramps arrive with progress: floors 0-2 plain, from floor 3 one ramp, from floor 6 all of them (floor = (act-1)*12 + map row)
const PROVING_GROUNDS = 2;        // first N battles: unlimited kickbacks both sides, drains cost nothing
const SIMPLE_FLOORS = 3;          // the first N battles are plain pinball (the owner, 2026-12-12): one quest from SIMPLE_QUESTS, no theme, no bonus word, no wizard sigil, no monster attacks, the plain Perfect Start (no golf meter)
const SIMPLE_QUESTS = ['enemy', 'enemy', 'bumper', 'orbit']; // what a simple table asks: mostly slaying, sometimes the bumpers or orbits
const VOLT_HITS = 3; // lightning coat (mountain ramps): monster hits it lasts, each arcing to two more monsters
const MUD_LEVELS = 3, MUD_DRAG = 0.35; // mud status: any pass through a patch coats the ball back to MUD_LEVELS; each flipper hit knocks off one level; drag per level per second (× hazardScale)
const LETTER_OFF_FROM_ACT = 2;     // from this act on, hitting a lit bonus-word letter again turns it off
const LETTER_OFF_GRACE = 0.8;      // seconds after a letter lights (or goes off) before another hit can flip it, so one bounce doesn't undo it
const BAND_HALF = 0.035;           // later balls: the plunger's Perfect Start band is 2x this wide (7% of the travel), before Steady Hand
const GOLF_UP = 0.9, GOLF_DOWN = 1.2, GOLF_ZONE = 0.1, GOLF_HALF = 0.07; // first ball's golf meter: rise/fall speed per second, gold zone centre and half-width
// Gore by monster kind: blood [dried, wet, fresh], chunk colours, chunk count, spray (x blood), extras (eyes, teeth, coins, embers, the skull...: colour, count, size x radius)
// Each land's monster mix (the owner, 2026-12-12: "a lot more variety"): its own monster about half the time, its neighbours' the rest. Each monster picks its kind as it spawns.
const LAND_FOES = { arcade: ['goblin', 'goblin', 'bandit', 'toad'], swamp: ['toad', 'toad', 'lizard', 'skeleton'], jungle: ['lizard', 'lizard', 'goblin', 'scorpion'],
  village: ['bandit', 'bandit', 'goblin', 'troll'], lava: ['imp', 'imp', 'golem', 'skeleton'], desert: ['scorpion', 'scorpion', 'skeleton', 'bandit'], court: ['troll', 'troll', 'bandit', 'skeleton'],
  mountain: ['golem', 'golem', 'yeti', 'troll'], ruins: ['skeleton', 'skeleton', 'golem', 'scorpion'], snow: ['yeti', 'yeti', 'golem', 'troll'], coast: ['skeleton', 'skeleton', 'toad', 'lizard'] };
const FOE_ICON = { goblin: '👺', toad: '🐸', imp: '👹', scorpion: '🦂', troll: '🧌', lizard: '🦎', bandit: '🥷', golem: '🗿', yeti: '❄', skeleton: '💀' };
const GORE = {
  goblin:   { blood: ['#3a0612', '#7a0e1c', '#c01c28'], chunks: ['#4a8a3a', '#2e5a24', '#c8141f', '#e3a898'], n: 11, bones: true, extra: [{ col: '#f4ecd0', n: 4, s: 0.1 }] },             // green flesh and teeth
  toad:     { blood: ['#3a4a08', '#6a8a18', '#b8d040'], chunks: ['#5a9a3a', '#e88aa0', '#c85070', '#f0e070'], n: 13, spray: 1.7, extra: [{ col: '#fff8e0', n: 2, s: 0.24 }] },   // pops like a water balloon: guts and both eyes
  imp:      { blood: ['#5a1a04', '#d05010', '#ffb030'], chunks: ['#8a1a10', '#2a1410', '#ff7020'], n: 10, spray: 1.2, extra: [{ col: '#ffe070', n: 10, s: 0.07 }] },             // molten blood, charred meat, embers
  scorpion: { blood: ['#3a3a08', '#8a9a18', '#d0e040'], chunks: ['#6a3a18', '#3a2010', '#d09040', '#e8f070'], n: 12, extra: [{ col: '#2a1408', n: 1, s: 0.45 }] },            // ichor, cracked shell, the stinger
  troll:    { blood: ['#2a0408', '#6a0a14', '#b0141e'], chunks: ['#6a7a4a', '#4a5a34', '#c8141f', '#e3a898', '#8e1219'], n: 18, spray: 2, bones: true },                      // a lot of meat
  lizard:   { blood: ['#3a0612', '#7a0e1c', '#c01c28'], chunks: ['#3a9a5a', '#2a6a3a', '#e3a898', '#c8141f'], n: 12, extra: [{ col: '#3a9a5a', n: 1, s: 0.5 }] },             // scales, and the tail goes flying
  bandit:   { blood: ['#3a0612', '#7a0e1c', '#c01c28'], chunks: ['#2a2a34', '#4a4a58', '#c8141f', '#e3a898'], n: 11, bones: true, extra: [{ col: '#f0c040', n: 6, s: 0.09 }] }, // cloth, and the coins he stole
  golem:    { blood: ['#4a1a04', '#b04a10', '#ff9020'], chunks: ['#7a7a80', '#5a5a60', '#a0a0a8', '#ff8020'], n: 16, spray: 0.9, extra: [{ col: '#8af0ff', n: 7, s: 0.07 }] },  // rubble bleeding magma, rune sparks
  yeti:     { blood: ['#4a0410', '#a00e1c', '#ff2030'], chunks: ['#f0f4ff', '#c8d4e8', '#c8141f', '#e3a898'], n: 16, spray: 1.6, bones: true },                                // bright red on white fur
  skeleton: { blood: ['#2a2a30', '#4a4a52', '#8a8a94'], chunks: ['#e8dcc0', '#c8bc9c', '#f4ecd0', '#6a5a40'], n: 18, bones: true, extra: [{ col: '#f4ecd0', n: 1, s: 0.55 }] }, // a shower of bones and marrow dust; the skull flies
  witch:    { blood: ['#0a2a08', '#2a7a18', '#70e040'], chunks: ['#3a1a4a', '#5a2a6a', '#70e040', '#e3a898'], n: 13, spray: 1.4, extra: [{ col: '#2a1438', n: 1, s: 0.55 }] },  // hex-green blood, robe rags, her hat
  glutton:  { blood: ['#3a0612', '#8a0e1c', '#e01c30'], chunks: ['#e88aa0', '#c85070', '#8e1219', '#f4ecd0', '#e3a898'], n: 40, spray: 4, bones: true, extra: [{ col: '#f4ecd0', n: 14, s: 0.06 }] },
};
const GORE_BOSS = 2.5; // a boss battle won: every monster still on the table bursts this much harder, with a blood rain over the table
const WET_ZONES = ['coast', 'swamp'];  // lands with water on the map: only these get Rising Tide battles
const SEALED_ACTS = 1;            // in acts 1..N the outlanes are sealed: balls can only drain down the center
const CHAOS_FROM_ACT = 3;         // from this act on, every battle gets a random curse
// Focus (slow-mo to pick items). Per act: [time speed while focused, real seconds it lasts]. Cooldown between uses.
const FOCUS_BY_ACT = { 1: [0.15, 3], 2: [0.3, 1.5], 3: [0.6, 0.6] };
const FOCUS_COOLDOWN = 12;
const LINGER_DRAIN_EVERY = 4;     // after the quick window, lose 1 HP every N seconds you stay (it can kill you)
const WIN_BALLS = { table: 0, elite: 1, boss: 3 }; // balls for winning, by kind of battle
const EXTRA_BALL_EVERY = 100000; // an extra ball each time the run score passes a multiple of this, at once, during the battle
const SCORE_GOLD = { per: 1000, max: 50 }; // a won table pays 1 gold per this many points, up to max (before Gold Mult). Glory gold comes on top
const scoreGold = score => Math.min(SCORE_GOLD.max, Math.floor(score / SCORE_GOLD.per));
const CASHOUT_LABEL = 'SOUNDING THE HORN OF DEPARTURE'; // space theme: 'WARP DRIVE CHARGING'

const BASE_STATS = () => ({
  balls: 6, mult: 1, // balls = your pouch for the whole run
  bumper: 100, sling: 40, standup: 250, drop: 300, dropBank: 1500, lane: 200, laneSet: 1000,
  spinner: 20, kickback: 500, orbit: 800, saucer: 1200, enemy: 1500,
  nudgeTilt: 38, nudgePow: 1, // each shake adds nudgeTilt to the tilt meter (TILT past 100, drains 20/s) and pushes the ball × nudgePow
  kickCharges: 1, ballSave: 5, flipPower: 1, potionSlots: 2, goldMult: 1, noSave: false,
  multReq: 1, damage: 1, drainDmg: 10, perfect: 2500, skillBand: 1, // scales hit-count thresholds for Mult bonuses (lower = easier)
});

// Hooks: onGain(stats, run), onTableStart(g), onBallStart(g), onLastBall(g), onTick(g,dt),
// onHit(g,kind,ball), onKickback(g,ball,side), scoreMult(g,kind,ball)->n, onDrain(g)->bool, onCashOut(g,info),
// onNudge(g), onTilt(g)->true cancels the TILT, onSpin(g,spinner), spinDrag/spinEvery/whirlHops(g)->n
// Rarity follows power (reviewed 2026-12-11): common = small or situational, uncommon = solid, rare = run-defining.
const RELICS = {
  // --- Kickback build ---
  spare_spring: { name: 'Spare Spring', icon: '🌀', rarity: 'common', tag: 'Kickback', desc: '+1 kickback charge every ball.', onGain: s => { s.kickCharges++; } },
  steel_toe: { name: 'Steel-Toe Boot', icon: '🥾', rarity: 'common', tag: 'Kickback', desc: 'Kickbacks score 4× and fire harder.', onTableStart: g => { g.kickPower *= 1.15; }, scoreMult: (g, k) => k === 'kickback' ? 4 : 1 },
  twin_springs: { name: 'Twin Springs', icon: '♊', rarity: 'uncommon', tag: 'Kickback', desc: 'Your right outlane gets a kickback too. Where the outlanes are sealed, the spring guards the center drain instead.', onTableStart: g => { if (g.sealed) g.kickC.enabled = true; else g.kickR.enabled = true; } },
  recoil_coil: { name: 'Recoil Coil', icon: '🔩', rarity: 'uncommon', tag: 'Kickback', desc: 'Every 12 bumper hits recharges 1 kickback.', onHit: (g, k) => { if (k === 'bumper' && g.count('recoil') % g.req(12) === 0) g.addKick(1, 'RECOIL'); } },
  odometer: { name: 'Odometer', icon: '🧮', rarity: 'uncommon', tag: 'Kickback', desc: 'Each kickback fired: +0.5 Mult this table.', onKickback: g => g.addMult(0.5) },
  thunder_boot: { name: 'Thunder Boot', icon: '⚡', rarity: 'rare', tag: 'Kickback', desc: 'Kickbacks Supercharge the ball: ×3 points for 4s.', onKickback: (g, b) => { b.charged = 4; }, scoreMult: (g, k, b) => b && b.charged > 0 ? 3 : 1 },
  echo_chamber: { name: 'Echo Chamber', icon: '🔁', rarity: 'uncommon', tag: 'Kickback', desc: 'Kickbacks have a 40% chance not to use a charge.', onKickback: g => { if (Math.random() < 0.4) g.addKick(1, 'ECHO'); } },
  split_shot: { name: 'Split Shot', icon: '🎯', rarity: 'rare', tag: 'Kickback', desc: 'The first kickback each ball also launches a bonus ball.', onBallStart: g => { g.flags.split = false; }, onKickback: g => { if (!g.flags.split) { g.flags.split = true; g.spawnBall(); } } },
  crown_of_kicks: { name: 'Crown of Kicks', icon: '👑', rarity: 'boss', tag: 'Kickback', desc: 'Both outlanes kick. On your last ball, kickbacks never run out.', onTableStart: g => { g.kickR.enabled = true; }, onKickback: g => { if (g.isLast()) g.addKick(1); } },
  // --- Mult build ---
  loaded_dice: { name: 'Loaded Dice', icon: '🎲', rarity: 'common', tag: 'Mult', desc: '+0.5 base Mult.', onGain: s => { s.mult += 0.5; } },
  lane_master: { name: 'Lane Master', icon: '🛣', rarity: 'common', tag: 'Mult', desc: 'Completing the top lanes: +1 extra Mult.', onHit: (g, k) => { if (k === 'laneSet') g.addMult(1); } },
  abacus: { name: 'Abacus', icon: '📿', rarity: 'uncommon', tag: 'Mult', desc: 'Every 15 bumper hits: +1 Mult this table.', onHit: (g, k) => { if (k === 'bumper' && g.count('abacus') % g.req(15) === 0) g.addMult(1); } },
  prism: { name: 'Prism', icon: '🔺', rarity: 'uncommon', tag: 'Mult', desc: 'Clearing a drop-target bank: +1 extra Mult.', onHit: (g, k) => { if (k === 'dropBank') g.addMult(1); } },
  orbit_ring: { name: 'Orbit Ring', icon: '🪐', rarity: 'uncommon', tag: 'Mult', desc: 'Each orbit: +0.5 Mult.', onHit: (g, k) => { if (k === 'orbit') g.addMult(0.5); } },
  hair_trigger: { name: 'Hair Trigger', icon: '🪶', rarity: 'rare', tag: 'Mult', desc: 'All Mult thresholds need 40% fewer hits. Lane sets need one fewer lane.', onGain: s => { s.multReq *= 0.6; } },
  combo_clock: { name: 'Combo Clock', icon: '⏱', rarity: 'rare', tag: 'Mult', desc: 'Rapid hits build Combo: +10% points per step (max +300%).', scoreMult: g => 1 + Math.min(3, g.combo * 0.1) },
  bounty_board: { name: 'Bounty Board', icon: '📜', rarity: 'rare', tag: 'Mult', desc: 'Each enemy defeated: +0.5 Mult and +3 gold.', onHit: (g, k) => { if (k === 'enemy') { g.addMult(0.5); g.addGold(3); } } },
  // --- Extra-ball build ---
  piggy_bank: { name: 'Piggy Bank', icon: '🐷', rarity: 'common', tag: 'Balls', desc: 'After each won battle: +3 gold per ball in your pouch.', onCashOut: (g, info) => { info.gold += 3 * info.unused; } },
  spare_tire: { name: 'Spare Tire', icon: '🛞', rarity: 'rare', tag: 'Balls', desc: '+3 balls now. Every won battle gives 1 more ball.', onGain: s => { s.balls += 3; } },
  // --- Multiball build: lock shots (saucer, ramp, a full drop bank, a full lane set) light LOCK; enough locks release multiball ---
  satchel: { name: "Scavenger's Satchel", icon: '🎒', rarity: 'common', tag: 'Balls', desc: 'Scavenging at a campfire finds 4 balls instead of 2.' }, // checked in restScreen (run.js)
  toolkit: { name: "Tinker's Toolkit", icon: '🧰', rarity: 'uncommon', tag: 'Utility', desc: 'Upgrading at a campfire offers 5 choices instead of 3.' }, // checked in campUpgrades (run.js)
  lockpick: { name: 'Lockpick', icon: '🗝', rarity: 'common', tag: 'Balls', desc: 'Multiball needs 1 fewer lock.', onGain: s => { s.lockNeed = Math.max(1, (s.lockNeed ?? LOCKS_NEED) - 1); } },
  jugglers_gloves: { name: "Juggler's Gloves", icon: '🧤', rarity: 'uncommon', tag: 'Balls', desc: 'Multiball releases 1 more ball.', onGain: s => { s.mbBalls = (s.mbBalls ?? MB_BALLS) + 1; } },
  pack_hunters: { name: 'Pack Hunters', icon: '🐺', rarity: 'uncommon', tag: 'Balls', desc: 'Every ball deals +25% damage for each other ball in play.', pack: true },
  stampede: { name: 'Stampede', icon: '🐘', rarity: 'rare', tag: 'Balls', desc: 'When multiball starts, every monster takes 2 hits and is stunned for 2s.',
    onMultiball: g => { for (const e of g.enemies) if (!e.dead && !e.ramp) { g.damageEnemy(e, 2, null, 'stampede'); e.frozen = Math.max(e.frozen, 2); } } },
  gilded_flippers: { name: 'Gilded Flippers', icon: '🪙', rarity: 'rare', tag: 'Gold', desc: 'Every flipper swing that strikes the ball earns 1 gold.', onTableStart: g => { g.flags.gilded = true; } },
  ball_bearing: { name: 'Ball Bearing', icon: '⚙', rarity: 'uncommon', tag: 'Balls', desc: 'During multiball, all points ×2.', scoreMult: g => g.balls.length > 1 ? 2 : 1 },
  hoarder: { name: "Hoarder's Sack", icon: '💰', rarity: 'rare', tag: 'Balls', desc: 'Points ×(1 + 0.1 per ball in your pouch).', scoreMult: g => 1 + 0.1 * g.reserve },
  chaos_orb: { name: 'Chaos Orb', icon: '🔮', rarity: 'boss', tag: 'Balls', desc: 'Every 25s, a bonus ball launches.', onTick: (g, dt) => { g.flags.chaos = (g.flags.chaos || 0) + dt; if (g.flags.chaos > 25) { g.flags.chaos = 0; g.spawnBall(); } } },
  // --- Martyr build ---
  ember_wick: { name: 'Ember Wick', icon: '🕯', rarity: 'common', tag: 'Martyr', desc: 'Last ball: points ×1.75 more.', scoreMult: g => g.isLast() ? 1.75 : 1 },
  last_rites: { name: 'Last Rites', icon: '⚰', rarity: 'uncommon', tag: 'Martyr', desc: 'Last ball: +3 kickback charges and both outlanes kick.', onLastBall: g => { g.addKick(3, 'LAST RITES'); g.kickR.enabled = true; } },
  second_wind: { name: 'Second Wind', icon: '💨', rarity: 'rare', tag: 'Martyr', desc: 'Once per table, your final drain is saved.', onDrain: g => { if (!g.flags.wind) { g.flags.wind = true; return true; } } },
  martyr_candle: { name: "Martyr's Candle", icon: '🔥', rarity: 'rare', tag: 'Martyr', desc: 'Last ball: points ×3.', scoreMult: g => g.isLast() ? 3 : 1 },
  blood_pact: { name: 'Blood Pact', icon: '🩸', rarity: 'rare', tag: 'Martyr', desc: 'Last ball: +0.5 Mult for every 5s it survives.', onTick: (g, dt) => { const b = g.balls[0]; if (g.isLast() && b && !b.inLane()) { g.flags.pact = (g.flags.pact || 0) + dt; if (g.flags.pact >= 5) { g.flags.pact = 0; g.addMult(0.5); } } } },
  glass_halo: { name: 'Glass Halo', icon: '😇', rarity: 'boss', tag: 'Martyr', desc: 'Lose 2 balls now. All points ×2.5.', onGain: s => { s.balls = Math.max(1, s.balls - 2); }, scoreMult: () => 2.5 },
  iron_will: { name: 'Iron Will', icon: '🗿', rarity: 'boss', tag: 'Mult', desc: '+2 base Mult. Ball save is gone forever.', onGain: s => { s.mult += 2; s.noSave = true; } },
  // --- Utility ---
  safety_net: { name: 'Safety Net', icon: '🥅', rarity: 'common', tag: 'Utility', desc: '+4s ball save.', onGain: s => { s.ballSave += 4; } },
  heavy_hitter: { name: 'Heavy Hitter', icon: '🔨', rarity: 'common', tag: 'Utility', desc: '+60 bumper points.', onGain: s => { s.bumper += 60; } },
  whirligig: { name: 'Whirligig', icon: '🎡', rarity: 'common', tag: 'Spinner', desc: 'Spinners score 3×.', scoreMult: (g, k) => k === 'spinner' ? 3 : 1 },
  // --- Nudge (shake the table: X / B / Alt / ↑) ---
  steady_hands: { name: 'Steady Hands', icon: '🤲', rarity: 'common', tag: 'Nudge', desc: 'Shaking fills the tilt meter 40% slower, so you get more shakes before TILT.', onGain: s => { s.nudgeTilt = (s.nudgeTilt ?? 38) * 0.6; } },
  iron_legs: { name: 'Iron Legs', icon: '🦵', rarity: 'uncommon', tag: 'Nudge', desc: 'Your shakes hit twice as hard.', onGain: s => { s.nudgePow = (s.nudgePow || 1) * 2; } },
  seismic_slam: { name: 'Seismic Slam', icon: '💥', rarity: 'uncommon', tag: 'Nudge', desc: 'Every shake jolts every monster on the table for 5 damage.', onNudge: g => { for (const e of g.enemies) if (!e.dead) g.damageEnemy(e, 0.5, null, 'quake'); } },
  spirit_level: { name: 'Spirit Level', icon: '🫧', rarity: 'uncommon', tag: 'Nudge', desc: 'Once per ball, a TILT is forgiven: the meter empties instead.', onBallStart: g => { g.flags.level = true; }, onTilt: g => { if (g.flags.level) { g.flags.level = false; g.tilt = 0; g.banner('TILT FORGIVEN'); return true; } } },
  // --- Catch vs keep moving: a ball is 'caught' when it rests on a flipper for a quarter second ---
  patient_grip: { name: 'Patient Grip', icon: '✊', rarity: 'uncommon', tag: 'Catch', desc: 'While the ball rests on a flipper it charges: +25% damage per second held (up to +100%), spent on its next monster hit.', grip: true },
  perpetual_motion: { name: 'Perpetual Motion', icon: '🌀', rarity: 'rare', tag: 'Motion', desc: 'Every second the ball keeps moving adds +5% damage and points (up to +100%). Catching it on a flipper loses it all.', motion: true,
    scoreMult: (g, k, b) => b ? 1 + g.momentum(b) : 1 },
  wildfire_orb: { name: 'Wildfire Orb', icon: '🔥', rarity: 'uncommon', tag: 'Utility', wild: true, desc: 'The longer the ball goes without touching a flipper, the harder it hits monsters: +10% damage per second, up to +150%. Any flipper touch puts the fire out.' },
  // --- Spinner (every 10 spins a spinner flings a whirl at the nearest monster; these make that a build) ---
  greased_axle: { name: 'Greased Axle', icon: '🛞', rarity: 'common', tag: 'Spinner', desc: 'Spinners slow down half as fast, so every shot spins twice as long.', spinDrag: () => 0.5 },
  bladed_vanes: { name: 'Bladed Vanes', icon: '🗡', rarity: 'uncommon', tag: 'Spinner', desc: 'Spinners fling a whirl every 5 spins instead of 10.', spinEvery: () => 5 },
  storm_vane: { name: 'Storm Vane', icon: '🌪', rarity: 'uncommon', tag: 'Spinner', desc: 'Spinner whirls bounce on to 2 more monsters.', whirlHops: () => 2 },
  dynamo: { name: 'Dynamo', icon: '🔋', rarity: 'rare', tag: 'Spinner', desc: 'Every spin stores a charge (up to 50). Your next ball hit on a monster deals +3% damage per charge.', onSpin: g => { g.flags.dynamo = Math.min(50, (g.flags.dynamo || 0) + 1); } },
  // --- Orbit and spinner synergies (the user: bonus shots like orbits should have relics that build around them and work together) ---
  star_chart: { name: 'Star Chart', icon: '🗺', rarity: 'common', tag: 'Orbit', desc: 'Every orbit also pays 1 gold.', onHit: (g, k) => { if (k === 'orbit') g.addGold(1); } },
  comet_tail: { name: 'Comet Tail', icon: '☄', rarity: 'uncommon', tag: 'Orbit', desc: 'Orbits within 5s of each other chain: ×2, ×3, ×4… points.',
    scoreMult: (g, k) => { if (k !== 'orbit') return 1; const f = g.flags; f.orbChain = g.time - (f.orbAt || -99) < 5 ? (f.orbChain || 1) + 1 : 1; f.orbAt = g.time; if (f.orbChain > 1) g.float('ORBIT CHAIN ×' + f.orbChain, 240, 40, '#8ff'); return f.orbChain; } },
  slipstream: { name: 'Slipstream', icon: '💨', rarity: 'uncommon', tag: 'Orbit', desc: 'For 6s after an orbit, spinners score 5×.',
    onHit: (g, k) => { if (k === 'orbit') { g.flags.slip = g.time + 6; g.float('SLIPSTREAM!', 240, 80, '#8ff'); } }, scoreMult: (g, k) => k === 'spinner' && g.time < (g.flags.slip || 0) ? 5 : 1 },
  gyroscope: { name: 'Gyroscope', icon: '🧭', rarity: 'rare', tag: 'Orbit', desc: 'Every orbit flings a spinner whirl at the nearest monster (Storm Vane bounces it on).', onHit: (g, k) => { if (k === 'orbit') g.whirl({ x: 240, y: 70 }); } },
  flywheel: { name: 'Flywheel', icon: '⚙', rarity: 'uncommon', tag: 'Spinner', desc: 'Every 25 spins: +0.25 Mult.', onSpin: g => { g.flags.fly = (g.flags.fly || 0) + 1; if (g.flags.fly % 25 === 0) g.addMult(0.25, 'FLYWHEEL'); } },
  perpetual_motion: { name: 'Perpetual Motion', icon: '♾', rarity: 'uncommon', tag: 'Spinner', desc: 'While any spinner is still turning, everything else scores +30%.',
    scoreMult: (g, k) => k !== 'spinner' && g.spinners.some(sp => Math.abs(sp.av) > 0.5) ? 1.3 : 1 },
  grand_tour: { name: 'Grand Tour', icon: '🎠', rarity: 'rare', tag: 'Orbit', desc: 'An orbit and a ramp shot within 6s of each other make a GRAND TOUR: +1 Mult and 5,000 points.',
    onHit: (g, k, b) => { if (k !== 'orbit' && k !== 'ramp') return; const f = g.flags; f['tour_' + k] = g.time; const o = k === 'orbit' ? 'ramp' : 'orbit';
      if (g.time - (f['tour_' + o] || -99) < 6) { f.tour_orbit = f.tour_ramp = -99; g.banner('GRAND TOUR!'); g.addMult(1); g.award('tour', 5000, 222, 200, b); } } },
  potion_belt: { name: 'Potion Belt', icon: '🎒', rarity: 'common', tag: 'Utility', desc: '+1 potion slot.', onGain: s => { s.potionSlots++; } },
  gold_tooth: { name: 'Gold Tooth', icon: '🦷', rarity: 'common', tag: 'Utility', desc: '+0.25 Gold Mult: all gold from battles.', onGain: s => { s.goldMult += 0.25; } },
  lucky_coin: { name: 'Lucky Coin', icon: '🪙', rarity: 'common', tag: 'Utility', desc: 'Shop prices −20%.' },
  overachiever: { name: 'Overachiever', icon: '📈', rarity: 'common', tag: 'Utility', desc: 'Cash out: +1 gold per 5% over target (max 40).', onCashOut: (g, info) => { info.gold += Math.min(40, Math.max(0, Math.floor((g.score / g.target - 1) * 20))); } },
  magnet_core: { name: 'Magnet Core', icon: '🧲', rarity: 'uncommon', tag: 'Utility', desc: 'Bumpers gently pull the ball toward them.', onTableStart: g => { g.magnet = true; } },
  midas: { name: 'Midas Bumper', icon: '✋', rarity: 'uncommon', tag: 'Utility', desc: 'Every 20 bumper hits: +3 gold.', onHit: (g, k) => { if (k === 'bumper' && g.count('midas') % 20 === 0) g.addGold(3); } },
  alchemist: { name: "Alchemist's Kit", icon: '⚗', rarity: 'uncommon', tag: 'Utility', desc: 'After each won table, 50% chance of a bonus potion.' },
  bulwark: { name: 'Bulwark', icon: '🏰', rarity: 'uncommon', tag: 'Health', desc: '+25 max HP. Heal 10 after every table.', onGain: (s, r) => { r.maxHp += 25; r.hp += 25; } },
  mud_boots: { name: 'Mud Boots', icon: '🥾', rarity: 'common', tag: 'Utility', desc: 'Zone hazards (mud, lava, wind) are 60% weaker.', onTableStart: g => { g.hazardScale *= 0.4; } },
  monster_hunter: { name: 'Monster Hunter', icon: '🗡', rarity: 'common', tag: 'Utility', desc: 'Enemies score 3× and appear more often.', onTableStart: g => { g.enemyRate *= 1.6; }, scoreMult: (g, k) => k === 'enemy' ? 3 : 1 },
  // --- Elemental (enemy-killing) build ---
  storm_core: { name: 'Storm Core', icon: '🌩', rarity: 'uncommon', tag: 'Element', desc: 'Chain Lightning: hitting an enemy zaps up to 2 nearby enemies.', onTableStart: g => { g.elem.chain += 2; } },
  ember_ball: { name: 'Ember Ball', icon: '☄', rarity: 'uncommon', tag: 'Element', desc: 'Burn: enemies you hit take 1 damage every 1.5s for 4.5s.', onTableStart: g => { g.elem.burn = true; } },
  venom_coat: { name: 'Venom Coat', icon: '🧪', rarity: 'uncommon', tag: 'Element', desc: 'Poison: each hit adds a stack; enemies lose stacks as damage every 2s.', onTableStart: g => { g.elem.poison = true; } },
  frost_shell: { name: 'Frost Shell', icon: '❄', rarity: 'uncommon', tag: 'Element', desc: 'Enemies you hit are frozen: their attack timer pauses for 4s.', onTableStart: g => { g.elem.frost = true; } },
  tesla_bumpers: { name: 'Tesla Bumpers', icon: '🔌', rarity: 'rare', tag: 'Element', desc: 'Every bumper hit zaps the nearest enemy for 1 damage.', onHit: (g, k) => { if (k === 'bumper') g.zapNearest(1); } },
  millstone: { name: 'Millstone', icon: '🪨', rarity: 'rare', tag: 'Damage', desc: 'Slow hits land like fast ones: the slower the ball hits an enemy, the harder it hurts.', onTableStart: g => { g.slowHeavy = true; } },
  momentum_charm: { name: 'Momentum Charm', icon: '💫', rarity: 'uncommon', tag: 'Damage', desc: 'Ball hits on enemies deal +30% damage.', onTableStart: g => { g.dmgMult *= 1.3; } },
  reflector: { name: 'Reflector Plate', icon: '🪞', rarity: 'uncommon', tag: 'Element', desc: 'Flippers reflect enemy shots — each blocked shot +0.5 Mult.', onTableStart: g => { g.reflect = true; } },
  thick_glass: { name: 'Thick Glass', icon: '🧱', rarity: 'common', tag: 'Health', desc: '+15 max HP (and heal 15).', onGain: (s, r) => { r.maxHp += 15; r.hp += 15; } },
  blood_bond: { name: 'Blood Bond', icon: '💉', rarity: 'rare', tag: 'Health', desc: 'Losing a ball HEALS 12 HP instead of hurting you.', onTableStart: g => { g.drainHeals = 12; } },
  crash_pad: { name: 'Crash Pad', icon: '🛏', rarity: 'uncommon', tag: 'Health', desc: 'Drains deal 60% less damage.', onGain: s => { s.drainDmg = Math.round(s.drainDmg * 0.4); } },
  vampire_ball: { name: 'Vampire Ball', icon: '🧛', rarity: 'uncommon', tag: 'Health', desc: 'Defeating an enemy heals 2 HP.', onHit: (g, k) => { if (k === 'enemy') g.heal(2); } },
  riot_shield: { name: 'Riot Shield', icon: '🛡', rarity: 'uncommon', tag: 'Health', desc: 'Enemy attacks deal 50% less damage.', onTableStart: g => { g.dmgTaken *= 0.5; } },
  sand_wax: { name: 'Sand Wax', icon: '🏜', rarity: 'common', tag: 'Utility', desc: 'Mud and sand now SPEED the ball up instead.', onTableStart: g => { g.slickMud = true; } },
  momentum: { name: 'Momentum', icon: '🏃', rarity: 'uncommon', tag: 'Speed', desc: 'Each Quick Escape permanently grants +0.15 base Mult.', onCashOut: (g, info) => { if (info.quick) { g.s.mult += 0.15; info.notes.push('Momentum: +0.15 base Mult'); } } },
  glory_hound: { name: 'Glory Hound', icon: '🐺', rarity: 'uncommon', tag: 'Greed', desc: 'Glory gold ×2.', onCashOut: (g, info) => { info.gold += info.glory; info.glory *= 2; } },
  stoic_vow: { name: 'Stoic Vow', icon: '🧘', rarity: 'common', tag: 'Greed', desc: 'Lingering after a quest drains HP half as fast.', onTableStart: g => { g.lingerRate *= 0.5; } },
  // --- Perfect Start build ---
  opening_gambit: { name: 'Opening Gambit', icon: '♞', rarity: 'uncommon', tag: 'Perfect Start', desc: 'A Perfect Start also gives ×2 points for 15s.', onPerfect: g => g.buff('gambit', 15), scoreMult: g => g.buffs.gambit > 0 ? 2 : 1 },
  steady_hand: { name: 'Steady Hand', icon: '🎯', rarity: 'common', tag: 'Perfect Start', desc: 'Perfect Start power bands are 60% wider and pay +1500 points.', onGain: s => { s.skillBand *= 1.6; s.perfect += 1500; } },
  // --- Bonus Word build ---
  well_read: { name: 'Well Read', icon: '📖', rarity: 'uncommon', tag: 'Bonus Word', desc: 'Spelling the bonus word also gives +1 Mult and 25 gold.', onSpell: g => { g.addMult(1, 'WELL READ'); g.addGold(25); } },
  quick_study: { name: 'Quick Study', icon: '✒', rarity: 'common', tag: 'Bonus Word', desc: 'Each bonus-word letter you light gives +0.2 Mult.', onLetter: g => g.addMult(0.2) },
  bookmark: { name: 'Bookmark', icon: '🔖', rarity: 'uncommon', tag: 'Bonus Word', desc: 'Lit bonus-word letters never switch off.', keepLetters: () => true },
  lexicon: { name: 'Lexicon', icon: '📚', rarity: 'rare', tag: 'Bonus Word', desc: 'Spelling the bonus word heals 15 HP and launches a bonus ball.', onSpell: g => { g.heal(15); g.spawnBall(); } },
  first_blood: { name: 'First Blood', icon: '🩸', rarity: 'uncommon', tag: 'Perfect Start', desc: 'A Perfect Start launches a bonus ball.', onPerfect: g => g.spawnBall() },
};

// Potions: one-time consumables, usable mid-ball (keys 1-4)
const POTIONS = {
  freeze: { name: 'Freeze Flask', icon: '🧊', desc: 'Freeze every ball in place for 3s. Flip to release early.', price: 45, use: g => g.freeze(3) },
  updraft: { name: 'Updraft', icon: '🌪', desc: 'Blast every ball straight up the table.', price: 40, use: g => g.updraft() },
  pocket_ball: { name: 'Pocket Ball', icon: '🎱', desc: 'Launch an extra ball (multiball!).', price: 55, use: g => g.spawnBall() },
  golden: { name: 'Golden Tonic', icon: '✨', desc: '×2 points for 15s.', price: 50, use: g => g.buff('golden', 15) },
  frenzy: { name: 'Frenzy Draught', icon: '💥', desc: '×10 points for 5s. Make it count!', price: 70, use: g => g.buff('frenzy', 5) },
  bumper_juice: { name: 'Bumper Juice', icon: '🧃', desc: 'Bumpers score ×3 for 20s.', price: 40, use: g => g.buff('juice', 20) },
  spring_tonic: { name: 'Spring Tonic', icon: '🌱', desc: '+3 kickback charges, both outlanes kick this ball.', price: 45, use: g => { g.addKick(3, 'SPRING'); g.kickR.enabled = true; } },
  guardian: { name: 'Guardian Angel', icon: '👼', desc: 'Ball save for the next 15s.', price: 50, use: g => { g.saveUntil = Math.max(g.saveUntil, g.time + 15); g.banner('BALL SAVE 15s'); } },
  chrono: { name: 'Chrono Syrup', icon: '⏳', desc: 'Slow time to half speed for 8s.', price: 40, use: g => g.buff('slow', 8) },
  mult_shot: { name: 'Mult Shot', icon: '✖', desc: '+2 Mult this table.', price: 55, use: g => g.addMult(2) },
};

// Hero Abilities: each hero has exactly one, permanently. Cooldown-based (seconds), key Q. Not sold anywhere.
// (Internally still called 'gadget'.)
// Paddle enchantments: each flipper holds one. Bought at shops / won from elites, then bound to Left or Right.
// ===== Paddles: a paddle hero's identity is their flipper type =====
const PADDLES = {
  gilded: { name: 'Gilded Paddle', icon: '🪙', desc: 'Short and hard to aim, but every flipper swing that strikes the ball earns 1 gold.' },
  long: { name: 'Regulation Polearm', icon: '📏', desc: 'Flippers 20% longer, so saves come easy. Shots are 15% weaker.' },
  spiked: { name: 'Thornwood Paddle', icon: '🌵', desc: 'Every flipper hit coats the ball in venom for 6s. Venomed hits poison and burn enemies.' },
  sticky: { name: 'Honeyed Paddle', icon: '🍯', desc: 'A resting flipper slows the ball to a crawl. The further it rolls, the further across the table it shoots, and the harder (full power after 1.2s). Wait too long and it slides off the tip.' },
};
const ENCHANTS = {
  deflect: { name: 'Mirror Edge', icon: '🪞', color: '#7ff', price: 110,
    desc: 'Swing this flipper into an enemy shot to knock it back as a straight bolt. The bolt smashes the first enemy it reaches (2 damage) and breaks on the first wall. A still flipper only blocks.' },
};

const GADGETS = {
  tailwind: { name: 'Tailwind', icon: '🌬', cd: 20, desc: 'Every ball speeds up by 60% and gains 5s of momentum.', use: g => { for (const b of g.balls) if (!b.inLane()) { b.vx *= 1.6; b.vy *= 1.6; b.mom = (b.mom || 0) + 5; } g.banner('TAILWIND'); } },
  earthquake: { name: 'Earthquake', icon: '🌋', cd: 25, desc: 'One huge shake that adds no tilt: every ball jumps, and every monster takes 2 hits of damage.', use: g => g.quake() },
  air_cannon: { name: 'Air Cannon', icon: '💨', cd: 20, desc: 'Blast every ball straight up the table.', use: g => g.updraft() },
  stasis: { name: 'Stasis Field', icon: '🧊', cd: 25, desc: 'Freeze every ball in place for 2.5s.', use: g => g.freeze(2.5) },
  lifeline: { name: 'Lifeline', icon: '🪢', cd: 40, desc: '10s of ball save.', use: g => { g.saveUntil = Math.max(g.saveUntil, g.time + 10); g.banner('LIFELINE'); } },
  recall: { name: 'Recall', icon: '↩', cd: 35, desc: 'Yank the ball back to the plunger for another Perfect Start attempt.', use: g => g.recall() },
  appraise: { name: 'Appraise', icon: '💰', cd: 30, desc: 'All gold earned is doubled for 10s.', use: g => g.buff('appraise', 10) },
  bulwark: { name: 'Bulwark', icon: '🛡', cd: 25, desc: '5s of ball save. The drain is closed by order of the Knight.', use: g => { g.saveUntil = Math.max(g.saveUntil, g.time + 5); g.banner('BULWARK'); } },
  blight: { name: 'Blight', icon: '☠', cd: 25, desc: 'Every enemy on the table is poisoned (3 stacks).', use: g => { for (const e of g.enemies) if (!e.dead) e.poison += 3; g.banner('BLIGHT'); } },
  benediction: { name: 'Benediction', icon: '✨', cd: 25, desc: 'For 8s, every ball shot while it rolls along a honeyed flipper is Supercharged: ×3 points for 4s.', use: g => g.buff('bless', 8) },
  overdrive: { name: 'Overdrive Switch', icon: '🔋', cd: 30, desc: '×3 points for 6s.', use: g => g.buff('overdrive', 6) },
};

const UPGRADES = [
  { id: 'bumper', name: 'Bumper Tuning', stat: 'Bumpers', what: 'Points each time the ball hits a bumper.', keys: ['bumper'], desc: '+50 bumper points', apply: s => s.bumper += 50 },
  { id: 'sling', name: 'Hot Slings', stat: 'Slingshots', what: 'Points each time a slingshot flings the ball.', keys: ['sling'], desc: '+30 slingshot points', apply: s => s.sling += 30 },
  { id: 'standup', name: 'Target Practice', stat: 'Standup targets', what: 'Points each time you hit a standup target.', keys: ['standup'], desc: '+150 standup target points', apply: s => s.standup += 150 },
  { id: 'drop', name: 'Drop Zone', stat: 'Drop targets', what: 'Points for knocking one down, and for clearing the whole bank.', keys: ['drop','dropBank'], desc: '+200 drop target points, +800 bank bonus', apply: s => { s.drop += 200; s.dropBank += 800; } },
  { id: 'lane', name: 'Lane Lights', stat: 'Top lanes', what: 'Points for rolling through a lane, and for lighting them all.', keys: ['lane','laneSet'], desc: '+150 lane, +600 lane-set points', apply: s => { s.lane += 150; s.laneSet += 600; } },
  { id: 'spinner', name: 'Greased Spinners', stat: 'Spinners', what: 'Points for every turn of a spinner.', keys: ['spinner'], desc: '+15 points per spin', apply: s => s.spinner += 15 },
  { id: 'kickpts', name: 'Kick Drum', stat: 'Kickback points', what: 'Points each time a kickback saves the ball.', keys: ['kickback'], desc: '+400 kickback points', apply: s => s.kickback += 400 },
  { id: 'kickcharge', name: 'Coil Spring', stat: 'Kickback charges', what: 'Saves in the left outlane. They refill with each new ball.', keys: ['kickCharges'], desc: '+1 kickback charge per ball', apply: s => s.kickCharges += 1 },
  { id: 'mult', name: 'Multiplier Chip', stat: 'Base Mult', what: 'Every point you score is multiplied by this.', keys: ['mult'], desc: '+0.25 base Mult', apply: s => s.mult += 0.25 },
  { id: 'save', name: 'Ball Saver', stat: 'Ball save', what: 'For this long after a launch, a drained ball comes back free.', keys: ['ballSave'], desc: '+2s ball save', apply: s => s.ballSave += 2 },
  { id: 'flip', name: 'Power Flippers', stat: 'Flipper power', what: 'How hard you hit. Fast shots climb ramps and orbits.', keys: ['flipPower'], desc: '+8% flipper power', apply: s => s.flipPower += 0.08 },
  { id: 'orbit', name: 'Orbit Boost', stat: 'Orbits', what: 'Points for a full trip around the top arch.', keys: ['orbit'], desc: '+600 orbit points', apply: s => s.orbit += 600 },
  { id: 'enemy', name: 'Bounty Hunter', stat: 'Monster hits', what: 'Points each time the ball hits a monster.', keys: ['enemy'], desc: '+1000 enemy points', apply: s => s.enemy += 1000 },
];

// Zones (themes) — each act region has hazards & enemies
const ZONES = {
  arcade: { name: 'Greenwood Glade', color: '#4cf', accent: '#f4c', bg: ['#140a2a', '#05030d'], enemy: { name: 'Goblin', icon: '👺', kind: 'goblin' }, hazard: null, desc: 'Quiet woods. Classic tables, no hazards.' },
  swamp: { name: 'Murk Swamp', color: '#7d5', accent: '#cb4', bg: ['#0f2016', '#030804'], enemy: { name: 'Bog Toad', icon: '🐸', kind: 'toad' }, hazard: 'mud', desc: 'Mud patches coat the ball and slow it down. Three flipper hits knock the mud off; going back in re-cakes it.' },
  lava: { name: 'Magma Forge', color: '#f73', accent: '#fd3', bg: ['#2a0a05', '#0a0201'], enemy: { name: 'Fire Imp', icon: '👹', kind: 'imp' }, hazard: 'lava', desc: 'Lava vents erupt and fling the ball around.' },
  desert: { name: 'Sunscorch Dunes', color: '#ec7', accent: '#f83', bg: ['#2a1d0a', '#0a0702'], enemy: { name: 'Sand Scorpion', icon: '🦂', kind: 'scorpion' }, hazard: 'sand', desc: 'Sand traps bog the ball down. Scorpions shoot fast.' },
  court: { name: 'Royal Court', color: '#e0b040', accent: '#b03040', bg: ['#1f0a10', '#070205'], enemy: { name: 'Troll Guard', icon: '🧌', kind: 'troll' }, hazard: null, desc: 'The king\'s great hall. Indoors, so no wind; the guard is the danger.' },
  jungle: { name: 'Vinewild Jungle', color: '#3d8', accent: '#f6a', bg: ['#0c2414', '#020a04'], enemy: { name: 'Lizardfolk', icon: '🦎', kind: 'lizard' }, hazard: 'thicket', desc: 'Tangled thickets snag the ball and slow it down.' },
  village: { name: 'Castle Village', color: '#da8', accent: '#6cf', bg: ['#241a12', '#0a0604'], enemy: { name: 'Bandit', icon: '🥷', kind: 'bandit' }, hazard: null, desc: 'Cobbled streets under the castle walls. Bandits lurk.' },
  mountain: { name: 'Thunderpeak Crags', color: '#acd', accent: '#fc5', bg: ['#1a1e26', '#06070a'], enemy: { name: 'Rock Golem', icon: '🗿', kind: 'golem' }, hazard: 'wind', desc: 'High passes. Mountain gusts push the ball sideways.' },
  snow: { name: 'Frostfang Tundra', color: '#9df', accent: '#fff', bg: ['#16202e', '#05080e'], enemy: { name: 'Yeti', icon: '❄', kind: 'yeti' }, hazard: 'ice', desc: 'Ice sheets: the ball skates faster across them.' },
  coast: { name: 'Saltspray Coast', color: '#6de0e0', accent: '#ffd08a', bg: ['#0a1e26', '#02080c'], enemy: { name: 'Drowned Sailor', icon: '☠', kind: 'skeleton' }, hazard: 'sand', desc: 'Wet sand bogs the ball down. Giant clams spit pearls, and can only be hurt while their shell is open.' },
  ruins: { name: 'Ancient Ruins', color: '#cb8', accent: '#5fd', bg: ['#1e1c14', '#080704'], enemy: { name: 'Skeleton', icon: '💀', kind: 'skeleton' }, hazard: 'sand', desc: 'Crumbling halls half-buried in drifting sand.' },
};
const ACT_ZONES = [['arcade', 'swamp', 'jungle', 'village'], ['lava', 'desert', 'court', 'mountain', 'ruins', 'coast'], ['snow', 'mountain', 'ruins', 'lava', 'desert', 'swamp', 'court', 'coast']];

// Table layouts. Playfield x 20..425, y 60..540 is free for layout content.
const LAYOUTS = {
  classic: { name: "The King's Road", bumpers: [[170, 215, 24], [275, 215, 24], [222, 295, 24]], lanes: [172, 222, 272], drops: [{ a: [34, 300], b: [48, 400], n: 3 }], spinners: [[392, 330, 36]], hazards: [[222, 440, 55]],
    // TRIAL ramp. The mouth is a walled funnel left of centre, where right-flipper shots actually land (measured: they cross
    // y=440 at x 115-190, heading about -108 degrees, 1,000-1,900 px/s). It climbs the left side, crosses over the top lanes,
    // and a wire brings it down the right side into the right inlane, back to the right flipper so it can be shot again.
    ramps: [{ path: [[150, 440], [122, 354], [108, 260], [114, 175], [150, 118], [222, 92], [300, 98], [352, 135], [380, 210], [390, 310], [386, 420], [372, 540]], apex: 5, up: 1100 },
      { ctrl: [[296, 440], [316, 360], [318, 290], [290, 250], [250, 250]], up: 900, stands: [0.4, 0.8] }] },
  gauntlet: { name: 'The Gauntlet', bumpers: [[135, 205, 20], [222, 175, 20], [310, 205, 20], [178, 285, 20], [268, 285, 20]], lanes: [197, 247], standups: [[[30, 380], [30, 450]], [[415, 380], [415, 450]]], spinners: [[222, 400, 44]], hazards: [[120, 470, 45], [325, 470, 45]],
    ramps: [{ ctrl: [[155, 445], [145, 370], [170, 300], [260, 240], [340, 180], [380, 140]], up: 1000 },
      { ctrl: [[290, 445], [300, 370], [275, 300], [185, 240], [105, 180], [65, 140]], up: 1000 }] },
  vault: { name: 'The Vault', saucers: [[222, 235]], spinners: [[150, 474, 34]], bumpers: [[140, 330, 22], [305, 330, 22]], drops: [{ a: [34, 250], b: [44, 350], n: 3 }, { a: [411, 250], b: [401, 350], n: 3 }], lanes: [172, 222, 272], hazards: [[222, 420, 50]],
    ramps: [{ ctrl: [[150, 445], [140, 360], [135, 270], [140, 200], [110, 165], [78, 195], [70, 300], [68, 420], [66, 540]], up: 1000 },
      { ctrl: [[295, 445], [305, 360], [310, 270], [305, 200], [335, 165], [367, 195], [375, 300], [377, 420], [379, 540]], up: 1000 }] },
  orbit: { name: 'Orbiter', bumpers: [[222, 260, 26], [150, 345, 18], [295, 345, 18]], walls: [[[88, 190], [88, 420]], [[357, 190], [357, 420]]], spinners: [[54, 300, 50], [391, 300, 50]], drops: [{ a: [180, 430], b: [265, 430], n: 4 }], lanes: [172, 222, 272], hazards: [[222, 180, 40]],
    ramps: [{ ctrl: [[158, 445], [140, 360], [125, 260], [130, 170], [180, 120], [260, 110], [320, 140], [340, 205]], up: 1000, wire: true, stands: [0.25, 0.55, 0.85] },
      { ctrl: [[288, 445], [300, 380], [296, 320], [270, 280]], up: 900, stands: [0.6] }] },
  arena: { name: 'Boss Arena', saucers: [[222, 260]], bumpers: [0, 1, 2, 3, 4, 5].map(i => [222 + 92 * Math.cos(i * Math.PI / 3 + Math.PI / 6), 260 + 92 * Math.sin(i * Math.PI / 3 + Math.PI / 6), 17]), drops: [{ a: [34, 250], b: [44, 350], n: 3 }, { a: [411, 250], b: [401, 350], n: 3 }], lanes: [172, 222, 272], hazards: [[222, 440, 45]],
    ramps: [{ ctrl: [[150, 445], [110, 370], [80, 270], [85, 170], [130, 105], [205, 88]], up: 1050 },
      { ctrl: [[295, 445], [335, 370], [365, 270], [360, 170], [315, 105], [240, 88]], up: 1050 }] },
  // ZONED TRIAL copy of The King's Road (test only: not in any land's table list; open it from the Test Lab).
  // Zones: the Tavern (top lanes feed a bumper triangle, top centre), the Castle Gate (left ramp ends in the gate saucer),
  // the Watchtower (right wire ramp up the right side and back down to the right inlane), the Guard wall (left drops),
  // and the Road (y 290-380): monsters march only there, passing under the ramps at the sides.
  kingsroad2: { name: "The King's Road (zoned)", lanes: [245, 285, 325], bumpers: [[255, 175, 19], [315, 175, 19], [285, 228, 19]], saucers: [[150, 100]],
    drops: [{ a: [34, 300], b: [48, 400], n: 3 }], hazards: [[222, 450, 40]], road: [290, 380],
    ramps: [{ ctrl: [[150, 440], [125, 350], [110, 250], [114, 180], [140, 125]], up: 1000, stands: [0.3, 0.7] },
      { ctrl: [[296, 440], [322, 360], [345, 270], [360, 190], [385, 165], [405, 200], [408, 320], [400, 440], [380, 540]], up: 1000, wire: true }] },
  // Comet Run: an original space-themed table with two ramps. The long Orbit ramp opens right of centre for left-flipper
  // shots, climbs the right side, arcs over the top lanes and comes down the left wall into the left inlane. The short
  // Launch ramp opens left of centre for right-flipper shots and lifts the ball up into the Star Gate drop bank.
  comet: { name: 'Comet Run', bumpers: [[222, 300, 22], [168, 352, 17], [276, 352, 17]], lanes: [172, 222, 272], drops: [{ a: [182, 168], b: [262, 168], n: 3 }], spinners: [[398, 300, 34]], hazards: [[222, 450, 40]],
    ramps: [{ ctrl: [[296, 440], [322, 350], [338, 250], [322, 150], [260, 98], [180, 96], [110, 125], [64, 200], [46, 320], [50, 440], [66, 540]], up: 1100,
        fork: 4, split: [[215, 104], [168, 122], [140, 165]] },
      { ctrl: [[150, 440], [146, 370], [158, 300], [186, 245], [212, 205]], up: 900, stands: [0.35, 0.75] }] },
  // The Grove (test table, not in any land), v6. Flippers sit lower (low: 45).
  // Floor lanes are flat ramps (flat: true): curved paths set into the floor, walled all along, flared to a point at the mouth;
  // they carry the ball like a ramp and score, light and combo as ramps. ONE raised ramp climbs into the raised area
  // (plateau, drawn plateauH up, the ramp keeps endZ of its height so it arrives level) with its own bumpers; the area's
  // floor slopes on every side down to the exit gap, so no ball can sit in a corner.
  //  - ramps[0] raised ramp (left flipper) -> top of the raised area.
  //  - ramps[1] left floor lane (sharp right-flipper tip shot) -> round the top arc, down the right channel onto the UPPER flipper.
  //  - ramps[2] second floor lane, mouth just above the first one's (right flipper, a bit less tip) -> up and round into the top lanes.
  //  Floor lanes carry carve: N, a band of raised ground drawn round them so they read as channels cut into the table. The middle stays open (room for monsters).
  //  - Lock (upper flipper only): saucer in a pocket that opens toward the upper flipper.
  grove: { name: 'The Grove (test)', foe: { name: 'Bramble Ogre', goal: 40000 }, low: 45, upper: [[402, 392, -1]], lanes: [150, 190, 230], bumpers: [[292, 150, 10], [342, 150, 10], [323, 200, 10]],
    plateau: [[274, 98], [358, 98], [372, 112], [372, 180], [334, 240], [284, 240], [262, 196], [262, 110]], plateauH: 26, plateauExit: [[284, 240], [334, 240]],
    walls: [[[284, 240], [262, 196], [262, 110], [274, 98], [358, 98], [372, 112], [372, 180], [334, 240]],
      [[425, 364], [402, 392]], [[208, 194], [210, 152], [262, 138]]],
    saucers: [[230, 170]], drops: [{ a: [222, 400], b: [272, 400], n: 3 }], road: [470, 560],
    lamps: [[80, 572, '#7af', 'ramp1'], [90, 588, '#7af', 'ramp1'], [118, 500, '#fd4', 'ramp2'], [126, 516, '#fd4', 'ramp2'],
      [300, 475, '#f6a', 'ramp0'], [300, 495, '#f6a', 'ramp0'], [300, 515, '#f6a', 'ramp0'], [222, 198, '#6f6', 'saucer'], [242, 196, '#6f6', 'saucer'],
      [222, 600, '#f84', 'chase'], [200, 590, '#f84', 'chase'], [244, 590, '#f84', 'chase']],
    ramps: [{ ctrl: [[300, 440], [320, 370], [345, 300], [372, 240], [394, 175], [390, 128], [345, 112]], up: 1000, stands: [0.35, 0.7], stop: true, endZ: 0.7 },
      { flat: true, carve: 16, up: 450, ctrl: [[68, 548], [46, 506], [39, 430], [40, 330], [46, 245], [60, 180], [78, 135], [96, 100]] },
      { flat: true, carve: 16, up: 450, ctrl: [[104, 478], [89, 446], [82, 400], [84, 320], [97, 250], [122, 192], [158, 148], [182, 120]] }] },
  // The Grove, hallway version: ONE wide passage cut through a mound (block: true, carve [outer, inner]); short, starting mid-board, and set in far enough that the left orbit still runs past it.
  groveHall: { name: 'The Grove: hallway (test)', extend: 120, foe: { name: 'Bramble Ogre', goal: 40000 }, low: 45, upper: [[402, 392, -1]], lanes: [150, 190, 230], bumpers: [[292, 150, 10], [342, 150, 10], [323, 200, 10]],
    plateau: [[274, 98], [358, 98], [372, 112], [372, 180], [334, 240], [284, 240], [262, 196], [262, 110]], plateauH: 26, plateauExit: [[284, 240], [334, 240]],
    walls: [[[284, 240], [262, 196], [262, 110], [274, 98], [358, 98], [372, 112], [372, 180], [334, 240]],
      [[425, 364], [402, 392]], [[208, 194], [210, 152], [262, 138]]],
    saucers: [[230, 170]], drops: [{ a: [222, 400], b: [272, 400], n: 3 }], road: [470, 560],
    lamps: [[124, 460, '#fd4', 'ramp1'], [132, 478, '#fd4', 'ramp1'],
      [300, 475, '#f6a', 'ramp0'], [300, 495, '#f6a', 'ramp0'], [300, 515, '#f6a', 'ramp0'], [222, 198, '#6f6', 'saucer'], [242, 196, '#6f6', 'saucer'],
      [222, 600, '#f84', 'chase'], [200, 590, '#f84', 'chase'], [244, 590, '#f84', 'chase']],
    ramps: [{ ctrl: [[300, 440], [320, 370], [345, 300], [372, 240], [394, 175], [390, 128], [345, 112]], up: 1000, stands: [0.35, 0.7], stop: true, endZ: 0.7 },
      { flat: true, block: true, width: 22, carve: [8, 30], up: 380, ctrl: [[112, 432], [97, 394], [86, 340], [86, 280], [98, 226], [118, 186], [152, 150]] }] },
  // Act-end dungeon rooms (js/dunplay.js, .tome/dungeon.md). the owner (2026-12-12): VERY simple tables, no theme, no objective: the fun is
  // finding the door you want and making the shot. Any room can show any doors, so each keeps clear: the side-door band
  // (DUN_DOOR, y 292-372, both side walls), the shot lines from the flippers to those doors, and the trapdoor spot (222, 150) with
  // the straight-up lane to it. Parts sit in the top corners only.
  dunHall: { name: 'Dungeon: Bare Hall', bumpers: [[105, 185, 18], [340, 185, 18]], spinners: [[222, 255, 30]] },
  dunCrypt: { name: 'Dungeon: Crypt', drops: [{ a: [66, 222], b: [126, 172], n: 3 }], bumpers: [[345, 205, 20]] },
  dunWell: { name: 'Dungeon: Well Room', saucers: [[100, 215]], bumpers: [[330, 165, 16], [360, 222, 16]] }
};
const ZONE_LAYOUTS = { coast: ['classic', 'orbit', 'gauntlet', 'vault'], jungle: ['classic', 'vault', 'orbit', 'gauntlet'], village: ['classic', 'gauntlet', 'vault', 'orbit'], mountain: ['gauntlet', 'orbit', 'classic', 'vault'], snow: ['classic', 'vault', 'orbit', 'gauntlet'], ruins: ['vault', 'gauntlet', 'classic', 'orbit'], arcade: ['classic', 'gauntlet', 'vault', 'orbit', 'comet'], swamp: ['classic', 'vault', 'orbit', 'gauntlet'], lava: ['gauntlet', 'vault', 'classic', 'orbit'], desert: ['classic', 'gauntlet', 'vault', 'orbit'], court: ['gauntlet', 'classic', 'vault', 'orbit'] };
// How ramps look in each zone. bed/deck: [low, high] rgb, lighter as the ramp climbs; rail: side rails; strut: stands;
// detail: what is drawn across the deck (planks, blocks, glint, seam, neon, vines). Mountain keeps the steel storm rail.
const RAMP_LOOK = {
  arcade: { bed: [[110, 74, 40], [170, 122, 70]], deck: [[140, 96, 52], [196, 148, 88]], rail: '#e8c890', strut: '#7a5530', detail: 'planks' },
  jungle: { bed: [[86, 70, 36], [140, 116, 64]], deck: [[112, 92, 46], [168, 140, 80]], rail: '#9ee07a', strut: '#5a7a30', detail: 'vines' },
  swamp: { bed: [[64, 70, 40], [110, 116, 66]], deck: [[84, 92, 50], [132, 140, 80]], rail: '#c8d070', strut: '#4a5228', detail: 'planks' },
  village: { bed: [[100, 96, 92], [160, 154, 146]], deck: [[124, 118, 110], [186, 178, 166]], rail: '#f0e2c8', strut: '#6a6058', detail: 'blocks' },
  coast: { bed: [[118, 104, 86], [182, 166, 140]], deck: [[146, 130, 106], [212, 196, 168]], rail: '#e8f8ff', strut: '#7a6a58', detail: 'planks' },
  ruins: { bed: [[130, 110, 72], [190, 168, 120]], deck: [[156, 134, 90], [214, 194, 146]], rail: '#f4e4b0', strut: '#7a6840', detail: 'blocks' },
  desert: { bed: [[150, 112, 60], [214, 174, 110]], deck: [[178, 136, 78], [234, 200, 136]], rail: '#fff0c0', strut: '#8a6030', detail: 'blocks' },
  snow: { bed: [[120, 160, 200], [190, 222, 245]], deck: [[150, 190, 225], [220, 240, 255]], rail: '#ffffff', strut: '#7090b0', detail: 'glint' },
  lava: { bed: [[50, 34, 30], [96, 66, 56]], deck: [[70, 44, 36], [120, 80, 64]], rail: '#ffb060', strut: '#3a2420', detail: 'seam' },
  court: { bed: [[90, 30, 40], [150, 60, 70]], deck: [[120, 40, 52], [180, 80, 90]], rail: '#e0b040', strut: '#5a2a20', detail: 'blocks' },
  mountain: { bed: [[150, 160, 175], [220, 230, 235]], deck: [[60, 80, 120], [100, 130, 180]], rail: '#d8e4f0', strut: '#8a8070', detail: null },
};

const MODS = {
  heavy: { name: 'Heavy Gravity', desc: 'The ball falls 30% faster.', apply: g => { g.gravity *= 1.3; } },
  slick: { name: 'Greased Flippers', desc: 'Flippers hit 15% weaker.', apply: g => { g.flipPower *= 0.85; } },
  noSave: { name: 'No Ball Save', desc: 'No ball save at the start of each ball.', apply: g => { g.ballSaveTime = 0; } },
  shrink: { name: 'Short Flippers', desc: 'Shorter flippers: a wider center drain.', apply: g => { g.flipLen = 54; } },
  drained: { name: 'Cursed Pouch', desc: 'Each lost ball costs 8 extra HP.', apply: g => { g.extraDrainDmg = 8; } },
  horde: { name: 'Horde', desc: 'Enemies spawn twice as often and take 2 hits.', apply: g => { g.enemyRate *= 2; g.enemyHp = 2; } },
  siren: { name: 'Whirlpool', desc: 'A current drags the ball toward the center drain.', apply: g => { g.siren = true; } },
};
const ELITE_MODS = ['heavy', 'slick', 'noSave', 'shrink', 'drained', 'horde'];
// One entry per act; an act can list several and one is picked. kind: a boss creature on the table (PinTable.gluttonSetup).
const BOSSES = [
  [{ name: 'The Glutton', layout: 'arena', mods: [], kind: 'glutton', desc: 'A ravenous maw. When its mouth gapes, a head-on shot gets swallowed. Pound it to make it spit them back out.' }],
  [{ name: 'The Siren', layout: 'orbit', mods: ['siren', 'noSave'], desc: 'A whirlpool drags balls to the drain.' }, { name: 'Rust Titan', layout: 'arena', mods: ['heavy', 'horde'], desc: 'Heavy gravity, armored minions.' },
   { name: 'The Hag Queen', layout: 'arena', mods: ['horde'], kind: 'hag', desc: 'Her coven throws withering spells. Each one that reaches a flipper shortens your flippers a little, for the rest of the run.' }],
  { name: 'Tilt King', layout: 'gauntlet', mods: ['shrink', 'slick', 'horde'], desc: 'Shrunken, greasy flippers. Endless defenders.' },
];

// Random encounters: act(run) returns result text
const EVENTS = [
  { id: 'mechanic', title: 'The Wandering Smith', text: 'A hooded blacksmith beckons from a roadside forge. "I craft relics for warriors. Swords? No. Nobody uses swords anymore. Bumper upgrades."',
    choices: [{ label: 'Pay 50 gold: random relic', cond: r => r.gold >= 50, act: r => { r.gold -= 50; return 'You got ' + gainRandomRelic(['common', 'uncommon']) + '.'; } }, { label: 'Leave', act: () => 'You keep your wallet shut.' }] },
  { id: 'fortune', title: 'The Oracle of the Glass', text: 'An ancient seer in a glass booth. She accepts tokens. "I have seen your future," she intones. "It has a lot of ramps."',
    choices: [{ label: 'Lose 15 HP: rare relic', cond: r => r.hp > 15, act: r => { r.hp -= 15; return 'Pain, then power: ' + gainRandomRelic(['rare']) + '.'; } }, { label: 'Pay 30 gold: 2 random potions', cond: r => r.gold >= 30, act: r => { r.gold -= 30; return 'The machine dispenses ' + [givePotion(), givePotion()].filter(Boolean).join(' and ') + '.'; } }, { label: 'Leave', act: () => 'The oracle sighs.' }] },
  { id: 'fountain', title: 'The Wishing Well', text: 'A sacred well, its bottom glittering with the tokens of fallen warriors. Each one stamped "FREE PLAY."',
    choices: [{ label: 'Scoop 60 gold', act: r => { r.gold += 60; return '+60 gold.'; } }, { label: 'Fish out a potion', act: () => 'Found ' + (givePotion() || 'nothing (potions full)') + '.' }, { label: 'Toss a coin (−10 gold, +0.25 Mult)', cond: r => r.gold >= 10, act: r => { r.gold -= 10; r.stats.mult += 0.25; return 'Lucky! +0.25 base Mult.'; } }] },
  { id: 'overclock', title: 'The Blood Altar', text: 'A dark altar hums with forbidden power. Carved above it: "OFFER ONE BALL. RECEIVE MULTIPLIER." The gods here are very specific.',
    choices: [{ label: '+1 base Mult, lose 2 balls', cond: r => r.stats.balls > 2, act: r => { r.stats.mult += 1; r.stats.balls -= 2; return 'Fewer balls. Bigger numbers. The martyr path.'; } }, { label: 'Leave', act: () => 'Probably wise.' }] },
  { id: 'lostfound', title: 'Battlefield of the Fallen', text: 'An old battlefield. Rusted armor, broken swords, and — everywhere — steel balls. So many balls. What war was this?',
    choices: [{ label: 'Gather 3 balls', act: r => { r.stats.balls += 3; return '+3 balls. You do not ask whose they were.'; } }, { label: 'Take 90 gold', act: r => { r.gold += 90; return '+90 gold.'; } }] },
  { id: 'workshop', title: 'The Dwarven Springworks', text: 'Dwarves have forged springs in these halls for a thousand years. "For the outlanes," says their king, gravely. "Always for the outlanes."',
    choices: [{ label: 'Pay 40: +1 kickback charge, +300 kickback pts', cond: r => r.gold >= 40, act: r => { r.gold -= 40; r.stats.kickCharges++; r.stats.kickback += 300; return 'Your kickbacks feel springier.'; } }, { label: 'Steal a spring (lose 12 HP, gain Twin Springs)', cond: r => r.hp > 12 && !r.relics.includes('twin_springs'), act: r => { r.hp -= 12; gainRelic('twin_springs'); return 'You got caught, but got away with Twin Springs.'; } }, { label: 'Leave', act: () => 'Boing.' }] },
  { id: 'mystery', title: 'Mystery Machine', text: 'A blinking slot labeled "???". It accepts 25 gold.',
    choices: [{ label: 'Insert 25 gold', cond: r => r.gold >= 25, act: r => { r.gold -= 25; return Math.random() < 0.5 ? 'JACKPOT! ' + gainRandomRelic(['uncommon', 'rare']) + '.' : 'It eats your coins. Nothing.'; } }, { label: 'Leave', act: () => 'The slot blinks sadly.' }] },
  { id: 'ghost', title: 'Ghost of the Old Champion', text: 'The spirit of a legendary warrior appears, initials glowing above its head: "AAA." It offers to teach you, at the cost of some life force.',
    choices: [{ label: 'Lose 12 HP: 2 random upgrades', cond: r => r.hp > 12, act: r => { r.hp -= 12; const a = randomUpgrades(2); a.forEach(u => u.apply(r.stats)); return 'Learned: ' + a.map(u => u.name).join(', ') + '.'; } }, { label: 'Take 1 random upgrade', act: r => { const u = randomUpgrades(1)[0]; u.apply(r.stats); return 'Learned: ' + u.name + '.'; } }] },
  { id: 'wizard', title: 'The Hermit Wizard', text: 'A wizard in a tower of bumpers. "I studied the arcane arts for 60 years," he says, "and it all comes down to the flippers. Choose one lesson."',
    choices: [{ label: '+10% flipper power', act: r => { r.stats.flipPower += 0.1; return 'Snappier flips.'; } }, { label: '+4s ball save', act: r => { r.stats.ballSave += 4; return 'Safer starts.'; } }, { label: 'Hair Trigger relic (easier Mults)', cond: r => !r.relics.includes('hair_trigger'), act: () => { gainRelic('hair_trigger'); return 'Mult bonuses come faster now.'; } }] },

];

const STARTERS = ['spare_spring', 'loaded_dice', 'piggy_bank', 'ember_wick'];

// Playable characters (like StS classes)
// Heroes are defined by their flippers (decided 2026-12-10): five are offered. The rest are retired (hidden: true): kept so saved runs load,
// and their powers live on as relics anyone can find (Twin Springs, Hair Trigger, Ember Wick, Opening Gambit, Storm Core, Gilded Flippers)
// and abilities the Merchant sells (FOUND_GADGETS).
const CHARACTERS = {
  bruiser: { hidden: true, name: 'Brakka the Unflipped', icon: '🪓', color: '#f64', desc: 'Kickback specialist. Both outlanes kick from the start. 90 HP.',
    relics: ['twin_springs'], gadget: 'air_cannon', potions: [], setup: s => { s.kickCharges = 2; s.kickback += 300; s.hp = 90; } },
  trickster: { hidden: true, name: 'Vesh, Thief of Multipliers', icon: '🗡', color: '#c6f', desc: 'Mult specialist. Mult thresholds are easier; carries an extra potion slot.',
    relics: ['hair_trigger'], gadget: 'overdrive', potions: [], setup: s => { s.potionSlots = 3; s.mult = 1.25; } },
  martyr: { hidden: true, name: 'Sister Ondine, Last of Her Order', icon: '🕯', color: '#fc4', desc: 'Only 4 balls and 60 HP, but the last ball burns bright. High risk, huge payouts.',
    relics: ['ember_wick'], gadget: 'lifeline', potions: [], setup: s => { s.balls = 4; s.hp = 60; } },
  kestrel: { hidden: true, name: 'Dame Kestrel, the First Strike', icon: '🏹', color: '#fd3', desc: 'Perfect Start specialist. Every launch is a chance at glory.',
    relics: ['opening_gambit'], gadget: 'recall', potions: [], setup: s => { s.perfect += 1500; } },
  grisk: { hidden: true, name: 'Grisk the Hoarder', icon: '🪙', color: '#eb3', paddle: 'gilded', desc: 'Paddle hero. Gold from every flip. Rich, but slow to kill.',
    relics: [], gadget: 'appraise', potions: [], setup: s => { s.hp = 70; } },
  oswin: { ballLove: 'iron', name: 'Sir Oswin Thrice-Long', icon: '🛡', color: '#9bd', paddle: 'long', desc: 'Paddle hero. The longest flippers in the realm. Safe, steady, unremarkable. Loves the Iron Ball: an iron ball off his long flippers hits its next monster 50% harder (Anvil).',
    relics: [], gadget: 'bulwark', potions: [], setup: s => { s.hp = 100; } },
  nettle: { ballLove: 'fire', name: 'Mother Nettle', icon: '🌿', color: '#7c4', paddle: 'spiked', desc: 'Paddle hero. Her paddle poisons and burns whatever the ball touches. Loves the Fire Ball: a fire ball off her spiked paddle bursts on its next hit, setting every monster nearby alight (Wildfire).',
    relics: [], gadget: 'blight', potions: [], setup: s => { } },
  fenwick: { ballLove: 'ghost', name: 'Glue-Bishop Fenwick', icon: '🍯', color: '#e93', paddle: 'sticky', desc: 'Paddle hero. His honeyed flippers slow the ball to a crawl, and the shot charges as it rolls. Loves the Ghost Ball: a ghost ball off his flippers passes through every monster for 2s (Holy Ghost).',
    relics: [], gadget: 'benediction', potions: [], setup: s => { } },
  zephyra: { ballLove: 'volt', name: 'Zephyra the Ceaseless', icon: '🌀', color: '#6ef', desc: 'Momentum hero. Her slick flippers can\'t hold the ball, but every second it keeps moving adds +5% damage and points (up to +100%). Catching it loses it all. Loves the Lightning Ball: a lightning ball off her slick flippers chains to 2 more monsters on its next hit (Storm).',
    relics: ['perpetual_motion'], gadget: 'tailwind', potions: [], setup: s => { s.slick = true; s.hp = 80; } },
  gorm: { ballLove: 'ice', name: 'Old Gorm, the Table-Shaker', icon: '⛰', color: '#c96', desc: 'Nudge specialist. Shakes push harder and barely fill the tilt meter, and every shake jolts the monsters. Heavy stone flippers hit harder. 85 HP. Loves the Ice Ball: an ice ball off his stone flippers sends a frost quake that freezes monsters in the lower table (Frost Quake).',
    relics: ['seismic_slam'], gadget: 'earthquake', potions: [], setup: s => { s.hp = 85; s.nudgeTilt = 24; s.nudgePow = 1.4; s.flipPower = 1.12; } },
  stormcaller: { hidden: true, name: 'Thale the Stormcaller', icon: '🌩', color: '#4cf', desc: 'Elemental enemy-slayer. Starts with chain lightning.',
    relics: ['storm_core'], gadget: 'stasis', potions: [], setup: s => { s.enemy += 500; } },
};

// ===== Deadpan epic flavor. The world takes this extremely seriously. =====
const LORE = {
  title: 'The Prophecy foretold a hero who would face the darkness with two flippers and a sphere of unlimited power. No one questioned this. You will not either.',
  chars: {
    bruiser: 'Raised in the mountain clans, where outlanes are considered a form of cowardice. Has never once let a ball drain without a kickback, and is quietly furious about it.',
    trickster: 'A master thief who once stole a 4× multiplier from the King\'s own bumper. The guards are still looking for it.',
    martyr: 'Her order believes the final ball is sacred. She was given two. She considers this generous.',
    grisk: 'Quartermaster of a goblin warband that no longer exists, owing to unpaid wages. Gilded his flipper with the payroll.',
    oswin: 'His flippers are regulation length plus two-thirds, which he will explain to you. At length.',
    nettle: 'The swamp elders banished her for poisoning the pinball. She considers this a misunderstanding of her art.',
    fenwick: 'Bishop of a church whose central sacrament is waiting. His flippers are anointed with honey. He is in no hurry.',
    kestrel: 'Has never once missed an opening shot. Considers the rest of the battle a formality. Is usually right.',
    stormcaller: 'Speaks to the sky. The sky answers with chain lightning. Neither of them has asked why it only works through pinball.',
  },
  encounter: [
    'A {e} emerges from the {z}. It bares its teeth. You ready your flippers.',
    'The air grows cold. Somewhere, a plunger is pulled back. A {e} blocks the road.',
    'There is no talking your way past a {e}. There is only the table.',
    'The {e} has challenged you to single combat. Single combat, as all know, takes place on a tilted playfield.',
    'You draw your sword. You will not be using it. A {e} approaches, and the bumpers begin to glow.',
    'The elders warned you about the {z}. They did not mention the slingshots.',
  ],
  elite: ['A champion of the {z} stands before you, rippling with power and point multipliers.', 'This {e} has defeated a hundred warriors. Its high score is posted on the cave wall.'],
  boss: ['{b} rises. The ground shakes. The flippers, sensing the gravity of the moment, lower themselves solemnly.', 'You have come far. {b} has been waiting. It has inserted its coin.'],
  win: ['The beast is vanquished. Its score was not high enough. That is how beasts die here.', 'Victory. Your flipper arm aches. A bard somewhere begins composing a ballad about your orbit shot.', 'The foe falls. You retrieve your ball from its smoking remains.', 'It is done. You did not tilt. Your ancestors are proud.'],
  lose: ['Your final ball slips between the flippers. The {e} laughs. The saga ends here.', 'Darkness. A drain. Somewhere, a high-score table forgets your name.', 'You fought bravely, but bravery does not cover the outlane.'],
  rest: 'You make camp. You sharpen your sword out of habit, then oil your flippers out of necessity.',
  shop: '"Potions, relics, flipper wax," says the merchant, who has clearly never been in a real fight. "No refunds if you tilt."',
};

// ===== Chapter objectives (story mode). kind = the hit kind that counts. =====
// need(L) says whether a layout supports it; n(f) scales with floor; label gets {n}, {e} (enemy), {z} (zone).
// ===== Encounter themes (decided 2026-12-10): what a table battle is ABOUT. Shown on the map as the node's icon and label. =====
// Plain tables keep their usual quest; a themed table swaps it for the theme's own chapters and pieces on the board (js/table.js themeSetup).
// Monsters react to the land's hazard when they walk through it: [speed while in it or coated, how fast the coat wears off per second]
const MON_HAZ = { mud: [0.45, 0.25], sand: [0.6, 1], thicket: [0.5, 0.8], ice: [1.4, 0.5], lava: [1.3, 0.5] };
// Shield-bearers (later areas): hit them head-on and they catch the ball and hurl it back with a curving spin; hit them from behind for bonus damage
const CATCHER_FROM = 12, CATCHER_CHANCE = 0.3, CATCHER_HP = 1.4, CATCH_HOLD = 0.7, CATCH_CD = 2.6, BACKSTAB = 1.5, THROW_SPEED = 950, THROW_SPIN = [700, 1100], THROW_SPIN_T = 1.1;
// The Glutton (act 1 boss): its mouth cycles shut → gaping (warning) → open. A head-on shot into the open mouth is swallowed; GLUT_SPIT hits on it spit every eaten ball back out as a multiball.
const GLUT_R = 34, GLUT_SPIT = 4, GLUT_CLOSED = 5, GLUT_WARN = 1, GLUT_OPEN = 1.9, GLUT_PULL = 650, GLUT_SAVE = 6;
// Stacked tables (Kirby's Pinball Land): a battle can be several screens on top of each other. You start on the bottom one.
// Hits on a screen charge its trapdoor; once open, roll the ball over it to climb to the next screen (points ×(1 + 0.5 per
// screen up)). Draining an upper screen drops the ball to the screen below; only the bottom screen loses balls.
// Screens by floor: 2 from mid act 1, 3 in act 2, 4 from mid act 2. Only themes where you break your way somewhere stack
// (STACK_THEMES); plain battles, bosses, Escort and Tide stay one screen. A siege screen opens the way up when its
// barricades all fall; the others by hits. Defend runs the other way: you start on the top screen (the outer defences) and
// get pushed back down a screen when you lose a ball there or DEFEND_FALL monsters breach that screen's line. No trapdoors.
// Speed bonus: finish an objective (chapter) under par and earn up to SPEED_BONUS × the table's target in points (before
// mult), scaled by how far under par you were. Par: SPEED_PAR[0] s + SPEED_PAR[1] s per thing to do (score chapters: SPEED_PAR[2] s).
const SPEED_BONUS = 0.4, SPEED_PAR = [25, 3, 45];
// Held the line: win a stacked Defend without ever being pushed back off the top screen: +[0] × target points, +[1] gold.
const HELD_BONUS = [0.5, 10];
// Hexers: on elite and boss tables from floor HEX_FROM, some monsters throw a slow hex bolt at one of your flippers instead
// of a rock. Block it with the ball; if it reaches the flipper, that flipper is paralysed (won't flip) for HEX_TIME s.
const HEX_FROM = 8, HEX_CHANCE = 0.35, HEX_TIME = 3, HEX_SPEED = 190;
// Shrink-witches: from act SHRINK_FROM_ACT, on any table, some monsters throw a green shrink spell at one of your flippers. Block it with
// the ball; if it reaches the flipper, that flipper is SHRINK_AMT shorter for SHRINK_TIME s (another hit just restarts the clock).
const SHRINK_FROM_ACT = 2, SHRINK_CHANCE = 0.22, SHRINK_TIME = 6, SHRINK_AMT = 0.25, SHRINK_SPEED = 170;
// The Hag Queen (an act 2 boss) and her coven throw withering spells: each one that reaches a flipper also shortens BOTH flippers by
// WITHER_STEP for the rest of the run (RUN.flipShrink), up to WITHER_MAX. Small each time, but it adds up if you let them through.
const HAG_WITCH_CHANCE = 0.6, WITHER_STEP = 0.02, WITHER_MAX = 0.2;
// Who lives on the shore: shares of monsters on the coast / on Rising Tide tables that are [giant clam, hermit crab, tide caller]; the rest are the
// land's usual monster. Hermit crabs only from floor HERMIT_FROM and tide callers from TIDE_CALLER_FROM (the more disruptive, the later).
const COAST_MIX = [0.35, 0.3, 0.15], TIDE_MIX = [0.2, 0.15, 0.1];
// Hermit crabs: the opposite of the shield-bearer. Its soft front (the way it faces, down toward you) takes the damage; the shell on its back takes hits
// from behind and above instead, and HERMIT_SHELL of them crack it. Every CRAB_SWING_EVERY s it swings its claw for CRAB_SWING_T s: a ball that meets its
// front then is swatted off in a random direction (never straight at the drain) with spin, and does no damage. A cracked crab is soft all over and runs
// (x CRAB_BARE_SPEED, after CRAB_PANIC s of flailing) to a loose shell that turns up across the table; if it gets there it is shelled again. Smash the loose shell with the ball first.
const HERMIT_FROM = 12, HERMIT_SHELL = 3, CRAB_SWING_EVERY = [2.2, 3.6], CRAB_SWING_T = 0.5, CRAB_SWAT_SPEED = 850, CRAB_BARE_SPEED = 1.3, CRAB_PANIC = 1.2;
// Tide callers (late Act 2 on): instead of shooting, it waves its giant claw and sends a wave across the table (WAVE_SPEED units/s, WAVE_W wide) that
// shoves any ball it passes sideways (WAVE_PUSH units/s per second while inside it). Tougher than most (TIDE_CALLER_HP).
const TIDE_CALLER_FROM = 18, TIDE_CALLER_HP = 1.25, WAVE_SPEED = 320, WAVE_W = 70, WAVE_PUSH = 1500;
// Giant clams (coast lands, and Rising Tide tables anywhere): the shell stays shut and a ball just glances off it (CLANG). It opens only for the
// last CLAM_OPEN seconds of its wind-up and stays open CLAM_LINGER seconds after spitting a pearl, and only then do hits hurt it. Burn and poison
// keep ticking through the shell, and a hit on the shut shell can still set it burning, poisoned or frozen, so that's the slow way to kill one.
// It rattles for CLAM_TELL seconds before opening. Clams shuffle slowly (CLAM_SPEED) and never climb ramps.
const CLAM_OPEN = 1.5, CLAM_LINGER = 0.6, CLAM_TELL = 1, CLAM_SPEED = 0.55, PEARL_SPEED = 240;
// Honeyed Paddle (Fenwick): a ball on a resting flipper is slowed to HONEY_CRAWL units/s toward the tip (it arrives at up to HONEY_IN; HONEY_DRAG = how fast the honey
// slows it, per second). The shot is at full charge after HONEY_FULL s on the flipper. Too long, and it slides off the tip.
// HONEY_AIM: shot angle (radians up from straight across) with the ball at the flipper's base and at its tip. HONEY_SHOT: speed with no charge; a full charge is x1.6.
const HONEY_CRAWL = 28, HONEY_IN = 110, HONEY_DRAG = 12, HONEY_FULL = 1.2, HONEY_AIM = [1.95, 0.85], HONEY_SHOT = 1600;
// Gore stays: blood, splats and the bits of slain monsters stay on the table for the whole battle (oldest go past GORE_MAX), drying darker.
const GORE_LIFE = 1e9, GORE_MAX = 160;
const STACK_FROM = [6, 12, 18], CLIMB_NEED = 20, SCREEN_MULT = 0.5, STACK_THEMES = ['siege', 'heist', 'infest', 'prison', 'defend'], DEFEND_FALL = 3;
// Each theme is a journey through the stack in play order (Defend plays top-down, the rest bottom-up); the last entry is always the final screen (the finale: the keep's
// Heart, the vault). land: the pixel look of that screen (a key of LANDS in pixel.js; null = the battle's own land).
const THEME_SCREENS = {
  siege: { names: ['Outer Walls', 'The Village', 'The Inner Keep', 'The Throne Room'], lands: [null, 'village', 'ruins', 'court'] },
  heist: { names: ['The Grounds', 'The Halls', 'The Guard Room', 'The Treasury'], lands: [null, 'village', 'ruins', 'court'] },
  infest: { names: ['The Burrows', 'The Tunnels', 'The Deep Warrens', "The Broodmother's Lair"], lands: [null, 'swamp', 'mountain', 'lava'] },
  prison: { names: ['The Yard', 'The Cell Blocks', 'The Dungeon', 'The Oubliette'], lands: [null, 'village', 'ruins', 'mountain'] },
  escort: { names: ['The Road', 'The Pass', 'The High Ridge', 'The Gates'], lands: [null, 'desert', 'mountain', 'snow'] },
  defend: { names: ['The Outer Gate', 'The Walls', 'The Tower', 'The Last Stand'], lands: [null, 'village', 'ruins', 'court'] },
  tide: { names: ['The Shore', 'The Docks', 'The Sea Wall', 'The Lighthouse'], lands: [null, 'swamp', 'ruins', 'snow'] },
  none: { names: ['Ground Floor', 'Upper Hall', 'The Tower', 'The Spire'], lands: [null, null, null, null] }, // lab only: no theme, so every level keeps the land you picked
};
const DEFEND_Y = 610, TIDE_RISE = 4, TIDE_DROWN = 330, TIDE_DRAG = 0.9; // the wall line monsters march on; tide rise (units/s), high-water mark (y), drag on a ball in the flood
// Changing level on a stacked table: play freezes, the old screen holds SLIDE_HOLD s, the new one slides in over SLIDE_T s (up when you climb, down
// when you fall), holds SLIDE_AFTER s, then play goes on. The ball blinks and glows the whole time so your eye can follow it.
const SLIDE_HOLD = 0.3, SLIDE_T = 0.5, SLIDE_AFTER = 0.35;
const THEME_FROM_FLOOR = SIMPLE_FLOORS, THEME_CHANCE = 0.6; // themes start after the proving grounds; share of plain table nodes that get one
// Ball types: owned for the run (RUN.ballTypes); each new ball takes the next type in turn. Bought from the Merchant or won after battles.
// edge: encounter themes where this ball has an advantage. Each hero's flippers love one type (CHARACTERS[].ballLove; PinTable.typeFlip).
const BALL_TYPES = {
  fire: { name: 'Fire Ball', icon: '🔥', color: '#ff7a2a', price: 110, edge: ['siege', 'infest'], desc: 'Sets every monster it hits on fire (burns for 4.5s). Burns through barricades, the Heart and nests twice as fast.' },
  ice: { name: 'Ice Ball', icon: '❄️', color: '#8fe8ff', price: 110, edge: ['tide', 'defend'], desc: 'Freezes monsters it hits for 1.5s (3s in Defend, so they stop marching). The rising tide climbs half as fast while it\'s in play.' },
  volt: { name: 'Lightning Ball', icon: '⚡', color: '#ffe14a', price: 120, edge: ['defend', 'escort'], desc: 'Every monster hit arcs lightning to the 2 nearest others (3 in Defend and Escort).' },
  iron: { name: 'Iron Ball', icon: '⚙️', color: '#8a96a6', price: 100, edge: ['heist', 'prison'], desc: 'Heavy: hits monsters 50% harder but falls faster. Smashes vaults and cages twice as fast.' },
  ghost: { name: 'Ghost Ball', icon: '👻', color: '#d8e8ff', price: 120, edge: ['tide'], desc: 'Passes straight through one monster after every flipper touch, still hurting it. Water doesn\'t slow it.' },
};
const THEMES = {
  siege: { name: 'Siege', icon: '🏰', color: '#e9a64a', desc: 'Batter down the barricades, then smash the Heart of the keep. The Heart is shielded until every barricade falls.',
    chapters: f => [{ kind: 'wall', n: 5, icon: '⚒', label: 'Batter down the 5 barricades' }, { kind: 'core', n: 6 + Math.floor(f / 3), icon: '💗', label: 'Smash the Heart of the keep {n} times' }] },
  defend: { name: 'Defend', icon: '🛡️', color: '#7fb4ff', desc: 'Monsters march on your wall. Each one that reaches it hurts you. Hold the line until enough have fallen.',
    chapters: f => [{ kind: 'enemy', n: 5 + Math.floor(f / 3), icon: '⚔', label: 'Hold the wall: slay {n} marching {e}s' }] },
  escort: { name: 'Escort', icon: '🐴', color: '#c8e070', desc: 'A caravan crosses the table and the monsters throw at it, not you. Keep it alive until it has crossed enough times.',
    chapters: f => [{ kind: 'escort', n: 2 + Math.floor(f / 8), icon: '🐴', label: 'Escort the caravan across {n} times' }] },
  heist: { name: 'Heist', icon: '💎', color: '#ffd84a', desc: 'Crack the vault, then escape with the loot. Opening it sets off the alarm: guards pour in.',
    chapters: f => [{ kind: 'vault', n: 6 + Math.floor(f / 3), icon: '🔐', label: 'Crack the vault ({n} hits)' }, { kind: 'orbit', n: 2 + Math.floor(f / 8), icon: '💰', label: 'Escape with the loot: {n} orbits' }] },
  infest: { name: 'Infestation', icon: '🕷', color: '#b46cff', desc: 'Nests keep spawning monsters until you burn them all out. No other monsters come.',
    chapters: f => [{ kind: 'nest', n: 3 + (f >= 10 ? 1 : 0), icon: '🕷', label: 'Burn out {n} monster nests' }] },
  prison: { name: 'Prison Break', icon: '🔓', color: '#9ad0d8', desc: 'Smash the cages. Every prisoner you free fights the monsters for a while.',
    chapters: f => [{ kind: 'cage', n: 3 + (f >= 10 ? 1 : 0), icon: '🔓', label: 'Free {n} prisoners (smash their cages)' }] },
  tide: { name: 'Rising Tide', icon: '🌊', color: '#4fc3ff', desc: 'The flood rises from the drain and slows the ball. Past the high-water mark it drowns you. Finishing a chapter or slaying monsters pushes it back.',
    chapters: f => null }, // keeps the usual quest (with one more chapter); the tide is the clock
};
// Wizard sigil: a chain of aimed shots that must be made in this exact order (the user: like 2 orbits, a spinner, 2 orbits, something else; six or seven long or more)
const WIZ_SEQ = { orbit: { name: 'Orbit', need: () => true }, spinner: { name: 'Spinner', need: L => (L.spinners || []).length > 0 }, ramp: { name: 'Ramp', need: (L, f) => (L.ramps || []).length > 0 && f >= RAMPS_FROM[0] },
  saucer: { name: 'Saucer', need: L => (L.saucers || []).length > 0 }, laneSet: { name: 'Lane set', need: L => (L.lanes || []).length > 1 }, dropBank: { name: 'Drop bank', need: L => (L.drops || []).length > 0 },
  catch: { name: 'Catch', need: () => true }, enemy: { name: 'Slay a monster', need: () => true } }; // catch: hold the ball still on a flipper
const WIZ_SEQ_LEN = 6, WIZ_SEQ_MAX = 9;
// Side quests spell a word, like a real pinball machine: each letter sits on one part of the table (a bumper, target, drop target, lane or the saucer)
// and lights up there when you hit that part, in any order (the user: show the letters on the table itself, so you know what to find)
const SPELL_WORDS = [['HELM', 'RUNE', 'OATH', 'LOOT'], ['SWORD', 'CROWN', 'GRAIL', 'QUEST', 'RELIC', 'FLAME'], ['KNIGHT', 'DRAGON', 'CASTLE', 'SHIELD']];
const OBJECTIVES = {
  enemy: { need: () => true, n: f => 3 + Math.floor(f / 4), label: 'Slay {n} {e}s', icon: '⚔' },
  bumper: { need: L => (L.bumpers || []).length > 0, n: f => 30 + f * 3, label: 'Ring the Bells of Valor {n} times (bumpers)', icon: '🔔' },
  laneSet: { need: L => (L.lanes || []).length > 1, n: f => 2 + Math.floor(f / 6), label: 'Light the Lanes of Ascension {n} times', icon: '✦' },
  dropBank: { need: L => (L.drops || []).length > 0, n: f => 2 + Math.floor(f / 6), label: 'Topple the Ward-Stones {n} times (drop banks)', icon: '🗿' },
  spinner: { need: L => (L.spinners || []).length > 0, n: f => 40 + f * 5, label: 'Spin the Wheel of Fate {n} times', icon: '🎡' },
  orbit: { need: () => true, n: f => 3 + Math.floor(f / 5), label: 'Circle the Heavens {n} times (orbits)', icon: '🪐' },
  saucer: { need: L => (L.saucers || []).length > 0, n: f => 2 + Math.floor(f / 6), label: 'Offer to the Golden Well {n} times (saucer)', icon: '⚱' },
  standup: { need: L => (L.standups || []).length > 0, n: f => 8 + f, label: 'Strike the Sentinels {n} times (targets)', icon: '🎯' },
  score: { need: () => true, n: null, label: 'Amass {n} points of Glory', icon: '★' },
};

// ===== Glossary: keywords highlighted in descriptions (Slay the Spire style). Order matters: longer phrases first. =====
const GLOSSARY = [
  { re: /drop[- ]targets?|ward-stones?/i, name: 'Drop Target', text: 'Yellow bars that drop flat when the ball hits them. Knock down every target in a group (a Bank) for a big bonus.' },
  { re: /drop banks?|bank bonus|banks?\b/i, name: 'Bank', text: 'A group of drop targets. Knocking all of them down clears the Bank: big points, +0.5 Mult, then the targets pop back up.' },
  { re: /standup targets?|sentinels|\btargets?\b/i, name: 'Standup Target', text: 'Orange bars that stay up. Every hit scores.' },
  { re: /bumpers?|bells of valor/i, name: 'Bumper', text: 'Round pop bumpers that kick the ball away hard when hit.' },
  { re: /slingshots?|slings?\b/i, name: 'Slingshot', text: 'The green triangles above the flippers. They fling the ball sideways when hit.' },
  { re: /lane sets?|top lanes|lanes of ascension|\blanes?\b/i, name: 'Lanes', text: 'The little lights at the top. Roll over all of them to complete a Lane Set: points and +0.5 Mult. Flipping shifts which lights are lit.' },
  { re: /spinners?|wheel of fate|spins?\b/i, name: 'Spinner', text: 'A metal plate on an axle across a lane. The faster the ball goes through, the longer it spins; every spin scores, and every 10 spins it flings a whirl at the nearest monster.' },
  { re: /orbits?|circle the heavens/i, name: 'Orbit', text: 'Sending the ball all the way around the top arch of the table.' },
  { re: /saucers?|golden well/i, name: 'Saucer', text: 'A hole that catches the ball for a moment, pays points and 2 gold, then spits it back out.' },
  { re: /kickbacks?/i, name: 'Kickback', text: 'A spring at the bottom of an outlane. If it has a charge, it fires a falling ball back up the table instead of letting it drain. Charges refill each ball.' },
  { re: /outlanes?/i, name: 'Outlane', text: 'The far-left and far-right channels at the bottom. A ball that falls down one drains, unless a Kickback saves it.' },
  { re: /\bmult(iplier)?s?\b/i, name: 'Mult', text: 'Every point you score is multiplied by your Mult. Base Mult lasts the whole run; bonus Mult earned in a battle lasts for that battle.' },
  { re: /multiball/i, name: 'Multiball', text: 'More than one ball in play. Extra balls cost you nothing when they drain.' },
  { re: /ball save/i, name: 'Ball Save', text: 'For a few seconds after launching, a drained ball is returned for free.' },
  { re: /last ball|last stand/i, name: 'Last Stand', text: 'When your final ball (the last in your pouch) is in play, all points ×1.5. Martyr relics stack more on top.' },
  { re: /pouch/i, name: 'Pouch', text: 'Your balls for the whole run. Losing your last ball in play takes one from the pouch. Empty pouch = the saga ends.' },
  { re: /combo/i, name: 'Combo', text: 'Hits in quick succession build a Combo counter.' },
  { re: /chain lightning|zaps?\b/i, name: 'Chain Lightning', text: 'When the ball hits an enemy, lightning jumps to nearby enemies and damages them too.' },
  { re: /\bburn(ing)?\b/i, name: 'Burn', text: 'The enemy takes 1 damage every 1.5s for a few seconds.' },
  { re: /poison/i, name: 'Poison', text: 'Each hit adds a stack. Every 2s the enemy takes damage based on its stacks, then loses one.' },
  { re: /frozen|freezes?\b/i, name: 'Frozen', text: 'Frozen enemies stop moving and their attack timer pauses. A frozen ball hangs in place.' },
  { re: /supercharge/i, name: 'Supercharge', text: 'A glowing purple ball that scores extra for a few seconds.' },
  { re: /quick escape/i, name: 'Quick Escape', text: `Leave as soon as the main quest is done, instead of playing on: out at once, +${QUICK_REWARD.gold} gold and +${QUICK_REWARD.heal} HP.` },
  { re: /score gold/i, name: 'Score Gold', text: `Winning a table pays 1 gold for every ${SCORE_GOLD.per.toLocaleString()} points you scored on it, up to ${SCORE_GOLD.max}.` },
  { re: /glory gold|\bglory\b/i, name: 'Glory Gold', text: 'Points scored after the quest is complete turn into gold when you leave.' },
  { re: /linger(ing)?/i, name: 'Lingering', text: 'Staying on a table after the quest is complete drains 1 HP every few seconds.' },
  { re: /cash(es|ing)? out/i, name: 'Cash Out', text: 'Leave a battle once its quest is complete. The ball stays live during the countdown, and if it drains, it\'s lost.' },
  { re: /\btilt\b/i, name: 'Tilt', text: 'Shake the table too much and you Tilt: flippers die until the ball drains.' },
  { re: /abilit(y|ies)|gadgets?/i, name: 'Ability', text: 'Your hero\'s signature power. Press Q (or select it on the item bar). It recharges on a cooldown, so you can use it again and again.' },
  { re: /potions?/i, name: 'Potion', text: 'One-use item. In battle, flip to move your item cursor and press Enter, or press 1-5.' },
  { re: /\bfocus\b/i, name: 'Focus', text: 'Slow time to pick an item (E). Shorter each act, 12s cooldown.' },
  { re: /\bpaddle hero(es)?\b|\bpaddles?\b/i, name: 'Paddle', text: 'A paddle hero\'s flippers are their weapon and their identity: each paddle changes how the flippers behave.' },
  { re: /\bvenom(ed)?\b/i, name: 'Venom', text: 'A venomed ball adds poison and burn to every enemy it hits.' },
  { re: /perfect starts?|skill shots?/i, name: 'Perfect Start', text: 'A skill shot on every launch. First ball of a battle: press launch to start the meter, again to set power, and a third time inside the gold zone as it swings back. Later balls: hold launch and release inside the narrow gold band. Pays points and +0.5 Mult.' },
  { re: /\bcurses?\b/i, name: 'Curse', text: 'A battle modifier that makes the table harder.' },
  { re: /\bshrink(s|ing)?\b|\bshrunk(en)?\b/i, name: 'Shrink', text: 'A witch\'s green spell. If it reaches a flipper, that flipper is shorter for a few seconds. Block it with the ball.' },
  { re: /\bhermit crabs?\b/i, name: 'Hermit crab', text: 'Hit it in its soft front. The shell on its back blocks hits and cracks after a few. Its swinging claw swats the ball away with spin.' },
  { re: /\btide callers?\b/i, name: 'Tide caller', text: 'A big crab that waves its claw to send a wave across the table. The wave shoves the ball sideways.' },
  { re: /\bclams?\b/i, name: 'Clam', text: 'A giant clam on the coast. Its shut shell takes no damage from hits. Hit it while it is open to spit a pearl. Burn and poison still hurt it while shut.' },
  { re: /\bwither(ed|ing|s)?\b/i, name: 'Wither', text: 'A withering spell shortens both flippers a little for the rest of the run. It adds up, so block them with the ball.' },
];

// ===== Achievements: permanent, across all runs. ev = when checked ('table' after a won battle, 'run' on victory).
// c = { n (node), info (battle result), run (RUN), hero (char id), life (lifetime totals) }
const ACHIEVEMENTS = [
  // --- general ---
  { id: 'first_win', icon: '⚔', name: 'It Begins', desc: 'Win your first battle.', ev: 'table', check: c => true },
  { id: 'flawless', icon: '💎', name: 'Untouched', desc: 'Win a battle without losing any HP.', ev: 'table', check: c => c.hpLost === 0 },
  { id: 'overkill', icon: '💥', name: 'Overkill', desc: 'Finish a battle with 3× the target score.', ev: 'table', check: c => c.info.score >= c.info.target * 3 },
  { id: 'quick_exit', icon: '⚡', name: 'Already Gone', desc: 'Leave a battle with a Quick Escape.', ev: 'table', check: c => c.info.quick },
  { id: 'glory_hog', icon: '👑', name: 'Glory Hog', desc: 'Earn 20 glory gold by lingering in one battle.', ev: 'table', check: c => c.info.glory >= 20 },
  { id: 'multiball3', icon: '🎱', name: 'Juggler', desc: 'Have 3 balls in play at once.', ev: 'table', check: c => c.info.peakBalls >= 3 },
  { id: 'mult10', icon: '✖', name: 'Exponential', desc: 'Reach ×10 Mult.', ev: 'table', check: c => c.info.peakMult >= 10 },
  { id: 'slayer10', icon: '🗡', name: 'Massacre', desc: 'Slay 10 enemies in one battle.', ev: 'table', check: c => c.info.kills >= 10 },
  { id: 'perfect3', icon: '🎯', name: 'Hat Trick', desc: 'Land 3 Perfect Starts in one battle.', ev: 'table', check: c => c.info.perfects >= 3 },
  { id: 'elite', icon: '💀', name: 'Elite Slayer', desc: 'Defeat an elite.', ev: 'table', check: c => c.n.type === 'elite' },
  { id: 'boss', icon: '🐉', name: 'Bossfight', desc: 'Defeat a boss.', ev: 'table', check: c => c.n.type === 'boss' },
  { id: 'act3', icon: '🏔', name: 'The Final Act', desc: 'Reach Act 3.', ev: 'table', check: c => c.run.act >= 3 },
  { id: 'rich', icon: '💰', name: 'Treasury', desc: 'Hold 500 gold at once.', ev: 'table', check: c => c.run.gold >= 500 },
  { id: 'relics10', icon: '🏺', name: 'Collector', desc: 'Own 10 relics in one run.', ev: 'table', check: c => c.run.relics.length >= 10 },
  { id: 'kills100', icon: '☠', name: 'Body Count', desc: 'Slay 100 enemies across all runs.', ev: 'table', check: c => c.life.kills >= 100 },
  { id: 'saga', icon: '📜', name: 'The Saga Is Told', desc: 'Win a run.', ev: 'run', check: c => true },
  { id: 'all_heroes', icon: '🌟', name: 'Every Legend', desc: 'Win a run with every hero.', ev: 'run', check: c => Object.keys(CHARACTERS).filter(h => !CHARACTERS[h].hidden).every(h => (c.life.wins || {})[h]) },
  // --- per hero: a signature feat, a boss, and a full run ---
  { hero: 'bruiser', id: 'brakka_flawless_boss', icon: '🪓', name: 'Did Not Flinch', desc: 'Brakka: defeat a boss without losing HP.', ev: 'table', check: c => c.n.type === 'boss' && c.hpLost === 0 },
  { hero: 'trickster', id: 'vesh_mult', icon: '🗡', name: 'Grand Larceny', desc: 'Vesh: reach ×15 Mult.', ev: 'table', check: c => c.info.peakMult >= 15 },
  { hero: 'martyr', id: 'ondine_last', icon: '🕯', name: 'The Last Candle', desc: 'Ondine: win a battle with 1 or fewer balls left in your pouch.', ev: 'table', check: c => c.run.stats.balls - (c.info.ballGain || 0) <= 1 },
  { hero: 'kestrel', id: 'kestrel_perfect5', icon: '🏹', name: 'Never Misses', desc: 'Kestrel: land 5 Perfect Starts in one battle.', ev: 'table', check: c => c.info.perfects >= 5 },
  { hero: 'stormcaller', id: 'thale_slayer', icon: '🌩', name: 'Thunderstruck', desc: 'Thale: slay 15 enemies in one battle.', ev: 'table', check: c => c.info.kills >= 15 },
  { hero: 'grisk', id: 'grisk_rich', icon: '🪙', name: 'Dragon Hoard', desc: 'Grisk: hold 400 gold at once.', ev: 'table', check: c => c.run.gold >= 400 },
  { hero: 'oswin', id: 'oswin_flawless3', icon: '🛡', name: 'Regulation Defense', desc: 'Oswin: win 3 battles in a row without losing HP.', ev: 'table', check: c => (c.run.flawlessStreak || 0) >= 3 },
  { hero: 'nettle', id: 'nettle_slayer', icon: '🌿', name: 'Blight Upon Thee', desc: 'Mother Nettle: slay 12 enemies in one battle.', ev: 'table', check: c => c.info.kills >= 12 },
  { hero: 'fenwick', id: 'fenwick_overkill', icon: '🍯', name: 'Patience Rewarded', desc: 'Fenwick: finish a battle with 5× the target score.', ev: 'table', check: c => c.info.score >= c.info.target * 5 },
];
const FOUND_GADGETS = ['air_cannon', 'overdrive', 'lifeline', 'recall', 'stasis', 'appraise']; // the retired heroes' abilities: the Merchant sells them
for (let i = ACHIEVEMENTS.length - 1; i >= 0; i--) if (ACHIEVEMENTS[i].hero && CHARACTERS[ACHIEVEMENTS[i].hero].hidden) ACHIEVEMENTS.splice(i, 1); // retired heroes' achievements go too
for (const h of Object.keys(CHARACTERS).filter(h => !CHARACTERS[h].hidden)) {
  const c = CHARACTERS[h], short = c.name.split(/[ ,]/)[0] === 'Sir' || c.name.split(/[ ,]/)[0] === 'Mother' || c.name.split(/[ ,]/)[0] === 'Dame' || c.name.split(/[ ,]/)[0] === 'Sister' || c.name.split(/[ ,]/)[0] === 'Glue-Bishop' ? c.name.split(/[ ,]/).slice(0, 2).join(' ') : c.name.split(/[ ,]/)[0];
  ACHIEVEMENTS.push({ hero: h, id: h + '_boss1', icon: c.icon, name: short + ': First Boss', desc: short + ': defeat a boss.', ev: 'table', check: x => x.n.type === 'boss' });
  ACHIEVEMENTS.push({ hero: h, id: h + '_win', icon: '🏆', name: short + "'s Saga", desc: short + ': win a run.', ev: 'run', check: x => true });
}

// Tables edited in the table editor (editor.html) are saved on this browser and replace or add to LAYOUTS here,
// so the game and the lab play them. LAYOUTS_ORIG keeps the shipped versions for Revert.
const LAYOUTS_ORIG = JSON.parse(JSON.stringify(LAYOUTS));
try { const ed = JSON.parse(localStorage.getItem('dc-table-edits')) || {}; for (const k in ed) LAYOUTS[k] = ed[k]; } catch (e) { }
