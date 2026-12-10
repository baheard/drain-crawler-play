'use strict';
// ===== Drain Crawler — game data =====

// How long cashing out takes. The ball stays live the whole time, so you can't bail at the last second.
const CASHOUT_TIME = 10;          // normal departure
const QUICK_ESCAPE_TIME = 0;      // quick escape is instant
const QUICK_ESCAPE_WINDOW = 3;    // seconds after the quest completes that quick escape is offered
const PROVING_GROUNDS = 2;        // first N battles: unlimited kickbacks both sides, drains cost nothing
const VOLT_HITS = 3; // lightning coat (mountain ramps): monster hits it lasts, each arcing to two more monsters
const MUD_LEVELS = 3, MUD_DRAG = 0.35; // mud status: any pass through a patch coats the ball back to MUD_LEVELS; each flipper hit knocks off one level; drag per level per second (× hazardScale)
const SEALED_ACTS = 1;            // in acts 1..N the outlanes are sealed: balls can only drain down the center
const CHAOS_FROM_ACT = 3;         // from this act on, every battle gets a random curse
// Focus (slow-mo to pick items). Per act: [time speed while focused, real seconds it lasts]. Cooldown between uses.
const FOCUS_BY_ACT = { 1: [0.15, 3], 2: [0.3, 1.5], 3: [0.6, 0.6] };
const FOCUS_COOLDOWN = 12;
const LINGER_DRAIN_EVERY = 4;     // after the quick window, lose 1 HP every N seconds you stay (it can kill you)
const CASHOUT_LABEL = 'SOUNDING THE HORN OF DEPARTURE'; // space theme: 'WARP DRIVE CHARGING'

const BASE_STATS = () => ({
  balls: 6, mult: 1, // balls = your pouch for the whole run
  bumper: 100, sling: 40, standup: 250, drop: 300, dropBank: 1500, lane: 200, laneSet: 1000,
  spinner: 20, kickback: 500, orbit: 800, saucer: 1200, enemy: 1500, hoop: 3000,
  kickCharges: 1, ballSave: 5, flipPower: 1, potionSlots: 2, goldMult: 1, noSave: false,
  multReq: 1, damage: 1, drainDmg: 10, perfect: 2500, skillBand: 1, // scales hit-count thresholds for Mult bonuses (lower = easier)
});

// Hooks: onGain(stats, run), onTableStart(g), onBallStart(g), onLastBall(g), onTick(g,dt),
// onHit(g,kind,ball), onKickback(g,ball,side), scoreMult(g,kind,ball)->n, onDrain(g)->bool, onCashOut(g,info)
const RELICS = {
  // --- Kickback build ---
  spare_spring: { name: 'Spare Spring', icon: '🌀', rarity: 'common', tag: 'Kickback', desc: '+1 kickback charge every ball.', onGain: s => { s.kickCharges++; } },
  steel_toe: { name: 'Steel-Toe Boot', icon: '🥾', rarity: 'common', tag: 'Kickback', desc: 'Kickbacks score 4× and fire harder.', onTableStart: g => { g.kickPower *= 1.15; }, scoreMult: (g, k) => k === 'kickback' ? 4 : 1 },
  twin_springs: { name: 'Twin Springs', icon: '♊', rarity: 'uncommon', tag: 'Kickback', desc: 'Your right outlane gets a kickback too. Where the outlanes are sealed, the spring guards the center drain instead.', onTableStart: g => { if (g.sealed) g.kickC.enabled = true; else g.kickR.enabled = true; } },
  recoil_coil: { name: 'Recoil Coil', icon: '🔩', rarity: 'uncommon', tag: 'Kickback', desc: 'Every 12 bumper hits recharges 1 kickback.', onHit: (g, k) => { if (k === 'bumper' && g.count('recoil') % g.req(12) === 0) g.addKick(1, 'RECOIL'); } },
  odometer: { name: 'Odometer', icon: '🧮', rarity: 'uncommon', tag: 'Kickback', desc: 'Each kickback fired: +0.5 Mult this table.', onKickback: g => g.addMult(0.5) },
  thunder_boot: { name: 'Thunder Boot', icon: '⚡', rarity: 'rare', tag: 'Kickback', desc: 'Kickbacks Supercharge the ball: ×3 points for 4s.', onKickback: (g, b) => { b.charged = 4; }, scoreMult: (g, k, b) => b && b.charged > 0 ? 3 : 1 },
  echo_chamber: { name: 'Echo Chamber', icon: '🔁', rarity: 'rare', tag: 'Kickback', desc: 'Kickbacks have a 40% chance not to use a charge.', onKickback: g => { if (Math.random() < 0.4) g.addKick(1, 'ECHO'); } },
  split_shot: { name: 'Split Shot', icon: '🎯', rarity: 'rare', tag: 'Kickback', desc: 'The first kickback each ball also launches a bonus ball.', onBallStart: g => { g.flags.split = false; }, onKickback: g => { if (!g.flags.split) { g.flags.split = true; g.spawnBall(); } } },
  crown_of_kicks: { name: 'Crown of Kicks', icon: '👑', rarity: 'boss', tag: 'Kickback', desc: 'Both outlanes kick. On your last ball, kickbacks never run out.', onTableStart: g => { g.kickR.enabled = true; }, onKickback: g => { if (g.isLast()) g.addKick(1); } },
  // --- Mult build ---
  loaded_dice: { name: 'Loaded Dice', icon: '🎲', rarity: 'common', tag: 'Mult', desc: '+0.5 base Mult.', onGain: s => { s.mult += 0.5; } },
  lane_master: { name: 'Lane Master', icon: '🛣', rarity: 'common', tag: 'Mult', desc: 'Completing the top lanes: +1 extra Mult.', onHit: (g, k) => { if (k === 'laneSet') g.addMult(1); } },
  abacus: { name: 'Abacus', icon: '📿', rarity: 'uncommon', tag: 'Mult', desc: 'Every 15 bumper hits: +1 Mult this table.', onHit: (g, k) => { if (k === 'bumper' && g.count('abacus') % g.req(15) === 0) g.addMult(1); } },
  prism: { name: 'Prism', icon: '🔺', rarity: 'uncommon', tag: 'Mult', desc: 'Clearing a drop-target bank: +1 extra Mult.', onHit: (g, k) => { if (k === 'dropBank') g.addMult(1); } },
  orbit_ring: { name: 'Orbit Ring', icon: '🪐', rarity: 'uncommon', tag: 'Mult', desc: 'Each orbit: +0.5 Mult.', onHit: (g, k) => { if (k === 'orbit') g.addMult(0.5); } },
  hair_trigger: { name: 'Hair Trigger', icon: '🪶', rarity: 'uncommon', tag: 'Mult', desc: 'All Mult thresholds need 40% fewer hits. Lane sets need one fewer lane.', onGain: s => { s.multReq *= 0.6; } },
  combo_clock: { name: 'Combo Clock', icon: '⏱', rarity: 'rare', tag: 'Mult', desc: 'Rapid hits build Combo: +10% points per step (max +300%).', scoreMult: g => 1 + Math.min(3, g.combo * 0.1) },
  bounty_board: { name: 'Bounty Board', icon: '📜', rarity: 'uncommon', tag: 'Mult', desc: 'Each enemy defeated: +0.5 Mult and +3 gold.', onHit: (g, k) => { if (k === 'enemy') { g.addMult(0.5); g.addGold(3); } } },
  // --- Extra-ball build ---
  piggy_bank: { name: 'Piggy Bank', icon: '🐷', rarity: 'common', tag: 'Balls', desc: 'After each won battle: +3 gold per ball in your pouch.', onCashOut: (g, info) => { info.gold += 3 * info.unused; } },
  spare_tire: { name: 'Spare Tire', icon: '🛞', rarity: 'uncommon', tag: 'Balls', desc: '+3 balls now. Won battles give +2 balls instead of +1.', onGain: s => { s.balls += 3; } },
  ball_bearing: { name: 'Ball Bearing', icon: '⚙', rarity: 'uncommon', tag: 'Balls', desc: 'During multiball, all points ×2.', scoreMult: g => g.balls.length > 1 ? 2 : 1 },
  hoarder: { name: "Hoarder's Sack", icon: '💰', rarity: 'rare', tag: 'Balls', desc: 'Points ×(1 + 0.1 per ball in your pouch).', scoreMult: g => 1 + 0.1 * g.reserve },
  chaos_orb: { name: 'Chaos Orb', icon: '🔮', rarity: 'boss', tag: 'Balls', desc: 'Every 25s, a bonus ball launches.', onTick: (g, dt) => { g.flags.chaos = (g.flags.chaos || 0) + dt; if (g.flags.chaos > 25) { g.flags.chaos = 0; g.spawnBall(); } } },
  // --- Martyr build ---
  ember_wick: { name: 'Ember Wick', icon: '🕯', rarity: 'common', tag: 'Martyr', desc: 'Last ball: points ×1.75 more.', scoreMult: g => g.isLast() ? 1.75 : 1 },
  last_rites: { name: 'Last Rites', icon: '⚰', rarity: 'uncommon', tag: 'Martyr', desc: 'Last ball: +3 kickback charges and both outlanes kick.', onLastBall: g => { g.addKick(3, 'LAST RITES'); g.kickR.enabled = true; } },
  second_wind: { name: 'Second Wind', icon: '💨', rarity: 'uncommon', tag: 'Martyr', desc: 'Once per table, your final drain is saved.', onDrain: g => { if (!g.flags.wind) { g.flags.wind = true; return true; } } },
  martyr_candle: { name: "Martyr's Candle", icon: '🔥', rarity: 'rare', tag: 'Martyr', desc: 'Last ball: points ×3.', scoreMult: g => g.isLast() ? 3 : 1 },
  blood_pact: { name: 'Blood Pact', icon: '🩸', rarity: 'rare', tag: 'Martyr', desc: 'Last ball: +0.5 Mult for every 5s it survives.', onTick: (g, dt) => { const b = g.balls[0]; if (g.isLast() && b && !b.inLane()) { g.flags.pact = (g.flags.pact || 0) + dt; if (g.flags.pact >= 5) { g.flags.pact = 0; g.addMult(0.5); } } } },
  glass_halo: { name: 'Glass Halo', icon: '😇', rarity: 'boss', tag: 'Martyr', desc: 'Lose 2 balls now. All points ×2.5.', onGain: s => { s.balls = Math.max(1, s.balls - 2); }, scoreMult: () => 2.5 },
  iron_will: { name: 'Iron Will', icon: '🗿', rarity: 'boss', tag: 'Mult', desc: '+2 base Mult. Ball save is gone forever.', onGain: s => { s.mult += 2; s.noSave = true; } },
  // --- Utility ---
  safety_net: { name: 'Safety Net', icon: '🥅', rarity: 'common', tag: 'Utility', desc: '+4s ball save.', onGain: s => { s.ballSave += 4; } },
  heavy_hitter: { name: 'Heavy Hitter', icon: '🔨', rarity: 'common', tag: 'Utility', desc: '+60 bumper points.', onGain: s => { s.bumper += 60; } },
  whirligig: { name: 'Whirligig', icon: '🎡', rarity: 'common', tag: 'Utility', desc: 'Spinners score 3×.', scoreMult: (g, k) => k === 'spinner' ? 3 : 1 },
  potion_belt: { name: 'Potion Belt', icon: '🎒', rarity: 'common', tag: 'Utility', desc: '+1 potion slot.', onGain: s => { s.potionSlots++; } },
  gold_tooth: { name: 'Gold Tooth', icon: '🦷', rarity: 'common', tag: 'Utility', desc: '+25% gold from tables.', onGain: s => { s.goldMult += 0.25; } },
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
  ember_ball: { name: 'Ember Ball', icon: '☄', rarity: 'common', tag: 'Element', desc: 'Burn: enemies you hit take 1 damage every 1.5s for 4.5s.', onTableStart: g => { g.elem.burn = true; } },
  venom_coat: { name: 'Venom Coat', icon: '🧪', rarity: 'uncommon', tag: 'Element', desc: 'Poison: each hit adds a stack; enemies lose stacks as damage every 2s.', onTableStart: g => { g.elem.poison = true; } },
  frost_shell: { name: 'Frost Shell', icon: '❄', rarity: 'uncommon', tag: 'Element', desc: 'Enemies you hit are frozen: their attack timer pauses for 4s.', onTableStart: g => { g.elem.frost = true; } },
  tesla_bumpers: { name: 'Tesla Bumpers', icon: '🔌', rarity: 'rare', tag: 'Element', desc: 'Every bumper hit zaps the nearest enemy for 1 damage.', onHit: (g, k) => { if (k === 'bumper') g.zapNearest(1); } },
  millstone: { name: 'Millstone', icon: '🪨', rarity: 'rare', tag: 'Damage', desc: 'Slow hits land like fast ones: the slower the ball hits an enemy, the harder it hurts.', onTableStart: g => { g.slowHeavy = true; } },
  momentum: { name: 'Momentum Charm', icon: '💫', rarity: 'uncommon', tag: 'Damage', desc: 'Ball hits on enemies deal +30% damage.', onTableStart: g => { g.dmgMult *= 1.3; } },
  reflector: { name: 'Reflector Plate', icon: '🪞', rarity: 'rare', tag: 'Element', desc: 'Flippers reflect enemy shots — each blocked shot +0.5 Mult.', onTableStart: g => { g.reflect = true; } },
  thick_glass: { name: 'Thick Glass', icon: '🧱', rarity: 'common', tag: 'Health', desc: '+15 max HP (and heal 15).', onGain: (s, r) => { r.maxHp += 15; r.hp += 15; } },
  blood_bond: { name: 'Blood Bond', icon: '💉', rarity: 'uncommon', tag: 'Health', desc: 'Losing a ball HEALS 12 HP instead of hurting you.', onTableStart: g => { g.drainHeals = 12; } },
  crash_pad: { name: 'Crash Pad', icon: '🛏', rarity: 'common', tag: 'Health', desc: 'Drains deal 60% less damage.', onGain: s => { s.drainDmg = Math.round(s.drainDmg * 0.4); } },
  vampire_ball: { name: 'Vampire Ball', icon: '🧛', rarity: 'rare', tag: 'Health', desc: 'Defeating an enemy heals 2 HP.', onHit: (g, k) => { if (k === 'enemy') g.heal(2); } },
  riot_shield: { name: 'Riot Shield', icon: '🛡', rarity: 'uncommon', tag: 'Health', desc: 'Enemy attacks deal 50% less damage.', onTableStart: g => { g.dmgTaken *= 0.5; } },
  sand_wax: { name: 'Sand Wax', icon: '🏜', rarity: 'common', tag: 'Utility', desc: 'Mud and sand now SPEED the ball up instead.', onTableStart: g => { g.slickMud = true; } },
  momentum: { name: 'Momentum', icon: '🏃', rarity: 'uncommon', tag: 'Speed', desc: 'Each Quick Escape permanently grants +0.15 base Mult.', onCashOut: (g, info) => { if (info.quick) { g.s.mult += 0.15; info.notes.push('Momentum: +0.15 base Mult'); } } },
  glory_hound: { name: 'Glory Hound', icon: '🐺', rarity: 'uncommon', tag: 'Greed', desc: 'Glory gold ×2.', onCashOut: (g, info) => { info.gold += info.glory; info.glory *= 2; } },
  stoic_vow: { name: 'Stoic Vow', icon: '🧘', rarity: 'common', tag: 'Greed', desc: 'Lingering after a quest drains HP half as fast.', onTableStart: g => { g.lingerRate *= 0.5; } },
  // --- Perfect Start build ---
  opening_gambit: { name: 'Opening Gambit', icon: '♞', rarity: 'rare', tag: 'Perfect Start', desc: 'A Perfect Start also gives ×2 points for 15s.', onPerfect: g => g.buff('gambit', 15), scoreMult: g => g.buffs.gambit > 0 ? 2 : 1 },
  steady_hand: { name: 'Steady Hand', icon: '🎯', rarity: 'common', tag: 'Perfect Start', desc: 'Perfect Start power bands are 60% wider and pay +1500 points.', onGain: s => { s.skillBand *= 1.6; s.perfect += 1500; } },
  first_blood: { name: 'First Blood', icon: '🩸', rarity: 'uncommon', tag: 'Perfect Start', desc: 'A Perfect Start launches a bonus ball.', onPerfect: g => g.spawnBall() },
  sharpshooter: { name: 'Sharpshooter', icon: '🏀', rarity: 'uncommon', tag: 'Utility', desc: 'Hoop shots score 3× and give +1 Mult.', scoreMult: (g, k) => k === 'hoop' ? 3 : 1, onHit: (g, k) => { if (k === 'hoop') g.addMult(1); } },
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
  sticky: { name: 'Honeyed Paddle', icon: '🍯', desc: 'A resting flipper catches the ball and holds it. The longer you hold, the harder the shot (full power after 2s).' },
};
const ENCHANTS = {
  deflect: { name: 'Mirror Edge', icon: '🪞', color: '#7ff', price: 110,
    desc: 'Swing this flipper into an enemy shot to knock it back as a straight bolt. The bolt smashes the first enemy it reaches (2 damage) and breaks on the first wall. A still flipper only blocks.' },
};

const GADGETS = {
  air_cannon: { name: 'Air Cannon', icon: '💨', cd: 20, desc: 'Blast every ball straight up the table.', use: g => g.updraft() },
  stasis: { name: 'Stasis Field', icon: '🧊', cd: 25, desc: 'Freeze every ball in place for 2.5s.', use: g => g.freeze(2.5) },
  lifeline: { name: 'Lifeline', icon: '🪢', cd: 40, desc: '10s of ball save.', use: g => { g.saveUntil = Math.max(g.saveUntil, g.time + 10); g.banner('LIFELINE'); } },
  recall: { name: 'Recall', icon: '↩', cd: 35, desc: 'Yank the ball back to the plunger for another Perfect Start attempt.', use: g => g.recall() },
  appraise: { name: 'Appraise', icon: '💰', cd: 30, desc: 'All gold earned is doubled for 10s.', use: g => g.buff('appraise', 10) },
  bulwark: { name: 'Bulwark', icon: '🛡', cd: 25, desc: '5s of ball save. The drain is closed by order of the Knight.', use: g => { g.saveUntil = Math.max(g.saveUntil, g.time + 5); g.banner('BULWARK'); } },
  blight: { name: 'Blight', icon: '☠', cd: 25, desc: 'Every enemy on the table is poisoned (3 stacks).', use: g => { for (const e of g.enemies) if (!e.dead) e.poison += 3; g.banner('BLIGHT'); } },
  benediction: { name: 'Benediction', icon: '✨', cd: 25, desc: 'For 8s, every ball released from a held flipper is Supercharged: ×3 points for 4s.', use: g => g.buff('bless', 8) },
  overdrive: { name: 'Overdrive Switch', icon: '🔋', cd: 30, desc: '×3 points for 6s.', use: g => g.buff('overdrive', 6) },
};

const UPGRADES = [
  { id: 'bumper', name: 'Bumper Tuning', desc: '+50 bumper points', apply: s => s.bumper += 50 },
  { id: 'sling', name: 'Hot Slings', desc: '+30 slingshot points', apply: s => s.sling += 30 },
  { id: 'standup', name: 'Target Practice', desc: '+150 standup target points', apply: s => s.standup += 150 },
  { id: 'drop', name: 'Drop Zone', desc: '+200 drop target points, +800 bank bonus', apply: s => { s.drop += 200; s.dropBank += 800; } },
  { id: 'lane', name: 'Lane Lights', desc: '+150 lane, +600 lane-set points', apply: s => { s.lane += 150; s.laneSet += 600; } },
  { id: 'spinner', name: 'Greased Spinners', desc: '+15 points per spin', apply: s => s.spinner += 15 },
  { id: 'kickpts', name: 'Kick Drum', desc: '+400 kickback points', apply: s => s.kickback += 400 },
  { id: 'kickcharge', name: 'Coil Spring', desc: '+1 kickback charge per ball', apply: s => s.kickCharges += 1 },
  { id: 'mult', name: 'Multiplier Chip', desc: '+0.25 base Mult', apply: s => s.mult += 0.25 },
  { id: 'save', name: 'Ball Saver', desc: '+2s ball save', apply: s => s.ballSave += 2 },
  { id: 'flip', name: 'Power Flippers', desc: '+8% flipper power', apply: s => s.flipPower += 0.08 },
  { id: 'orbit', name: 'Orbit Boost', desc: '+600 orbit points', apply: s => s.orbit += 600 },
  { id: 'enemy', name: 'Bounty Hunter', desc: '+1000 enemy points', apply: s => s.enemy += 1000 },
  { id: 'hoop', name: 'Jump Shot', desc: '+2000 hoop points', apply: s => s.hoop += 2000 },
];

// Zones (themes) — each act region has hazards & enemies
const ZONES = {
  arcade: { name: 'Greenwood Glade', color: '#4cf', accent: '#f4c', bg: ['#140a2a', '#05030d'], enemy: { name: 'Goblin', icon: '👺', kind: 'goblin' }, hazard: null, desc: 'Quiet woods. Classic tables, no hazards.' },
  swamp: { name: 'Murk Swamp', color: '#7d5', accent: '#cb4', bg: ['#0f2016', '#030804'], enemy: { name: 'Bog Toad', icon: '🐸', kind: 'toad' }, hazard: 'mud', desc: 'Mud patches coat the ball and slow it down. Three flipper hits knock the mud off; going back in re-cakes it.' },
  lava: { name: 'Magma Forge', color: '#f73', accent: '#fd3', bg: ['#2a0a05', '#0a0201'], enemy: { name: 'Fire Imp', icon: '👹', kind: 'imp' }, hazard: 'lava', desc: 'Lava vents erupt and fling the ball around.' },
  desert: { name: 'Sunscorch Dunes', color: '#ec7', accent: '#f83', bg: ['#2a1d0a', '#0a0702'], enemy: { name: 'Sand Scorpion', icon: '🦂', kind: 'scorpion' }, hazard: 'sand', desc: 'Sand traps bog the ball down. Scorpions shoot fast.' },
  court: { name: 'Neon Court', color: '#fa3', accent: '#3af', bg: ['#1f1206', '#070402'], enemy: { name: 'Troll Guard', icon: '🧌', kind: 'troll' }, hazard: 'wind', desc: 'Sink the hoop for 3-pointers. Crosswinds blow.' },
  jungle: { name: 'Vinewild Jungle', color: '#3d8', accent: '#f6a', bg: ['#0c2414', '#020a04'], enemy: { name: 'Lizardfolk', icon: '🦎', kind: 'lizard' }, hazard: 'thicket', desc: 'Tangled thickets snag the ball and slow it down.' },
  village: { name: 'Castle Village', color: '#da8', accent: '#6cf', bg: ['#241a12', '#0a0604'], enemy: { name: 'Bandit', icon: '🥷', kind: 'bandit' }, hazard: null, desc: 'Cobbled streets under the castle walls. Bandits lurk.' },
  mountain: { name: 'Thunderpeak Crags', color: '#acd', accent: '#fc5', bg: ['#1a1e26', '#06070a'], enemy: { name: 'Rock Golem', icon: '🗿', kind: 'golem' }, hazard: 'wind', desc: 'High passes. Mountain gusts push the ball sideways.' },
  snow: { name: 'Frostfang Tundra', color: '#9df', accent: '#fff', bg: ['#16202e', '#05080e'], enemy: { name: 'Yeti', icon: '❄', kind: 'yeti' }, hazard: 'ice', desc: 'Ice sheets: the ball skates faster across them.' },
  ruins: { name: 'Ancient Ruins', color: '#cb8', accent: '#5fd', bg: ['#1e1c14', '#080704'], enemy: { name: 'Skeleton', icon: '💀', kind: 'skeleton' }, hazard: 'sand', desc: 'Crumbling halls half-buried in drifting sand.' },
};
const ACT_ZONES = [['arcade', 'swamp', 'jungle', 'village'], ['lava', 'desert', 'court', 'mountain', 'ruins'], ['snow', 'mountain', 'ruins', 'lava', 'desert', 'swamp', 'court']];

// Table layouts. Playfield x 20..425, y 60..540 is free for layout content.
const LAYOUTS = {
  classic: { name: "The King's Road", bumpers: [[170, 215, 24], [275, 215, 24], [222, 295, 24]], lanes: [172, 222, 272], drops: [{ a: [34, 300], b: [48, 400], n: 3 }], spinners: [[392, 330, 36]], hazards: [[222, 440, 55]],
    // TRIAL ramp. The mouth is a walled funnel left of centre, where right-flipper shots actually land (measured: they cross
    // y=440 at x 115-190, heading about -108 degrees, 1,000-1,900 px/s). It climbs the left side, crosses over the top lanes,
    // and a wire brings it down the right side into the right inlane, back to the right flipper so it can be shot again.
    ramps: [{ path: [[150, 440], [122, 354], [108, 260], [114, 175], [150, 118], [222, 92], [300, 98], [352, 135], [380, 210], [390, 310], [386, 420], [372, 540]], apex: 5, up: 1100 }] },
  gauntlet: { name: 'The Gauntlet', bumpers: [[135, 205, 20], [222, 175, 20], [310, 205, 20], [178, 285, 20], [268, 285, 20]], lanes: [197, 247], standups: [[[30, 380], [30, 450]], [[415, 380], [415, 450]]], spinners: [[222, 400, 44]], hazards: [[120, 470, 45], [325, 470, 45]] },
  vault: { name: 'The Vault', saucers: [[222, 235]], bumpers: [[140, 330, 22], [305, 330, 22]], drops: [{ a: [34, 250], b: [44, 350], n: 3 }, { a: [411, 250], b: [401, 350], n: 3 }], lanes: [172, 222, 272], hazards: [[222, 420, 50]] },
  orbit: { name: 'Orbiter', bumpers: [[222, 260, 26], [150, 345, 18], [295, 345, 18]], walls: [[[88, 190], [88, 420]], [[357, 190], [357, 420]]], spinners: [[54, 300, 50], [391, 300, 50]], drops: [{ a: [180, 430], b: [265, 430], n: 4 }], lanes: [172, 222, 272], hazards: [[222, 180, 40]] },
  hoops: { name: 'Hoop Dreams', hoop: [222, 165], bumpers: [[120, 300, 20], [325, 300, 20], [222, 360, 18]], lanes: [100, 345], standups: [[[30, 380], [30, 450]], [[415, 380], [415, 450]]], hazards: [[222, 470, 45]] },
  arena: { name: 'Boss Arena', saucers: [[222, 260]], bumpers: [0, 1, 2, 3, 4, 5].map(i => [222 + 92 * Math.cos(i * Math.PI / 3 + Math.PI / 6), 260 + 92 * Math.sin(i * Math.PI / 3 + Math.PI / 6), 17]), drops: [{ a: [34, 250], b: [44, 350], n: 3 }, { a: [411, 250], b: [401, 350], n: 3 }], lanes: [172, 222, 272], hazards: [[222, 440, 45]] },
};
const ZONE_LAYOUTS = { jungle: ['classic', 'vault', 'orbit', 'gauntlet'], village: ['classic', 'gauntlet', 'vault', 'orbit'], mountain: ['gauntlet', 'orbit', 'classic', 'vault'], snow: ['classic', 'vault', 'orbit', 'gauntlet'], ruins: ['vault', 'gauntlet', 'classic', 'orbit'], arcade: ['classic', 'gauntlet', 'vault', 'orbit'], swamp: ['classic', 'vault', 'orbit', 'gauntlet'], lava: ['gauntlet', 'vault', 'classic', 'orbit'], desert: ['classic', 'gauntlet', 'vault', 'orbit'], court: ['hoops', 'hoops', 'gauntlet', 'classic'] };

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
const BOSSES = [
  { name: 'Rust Titan', layout: 'arena', mods: ['heavy', 'horde'], desc: 'Heavy gravity, armored minions.' },
  { name: 'The Siren', layout: 'orbit', mods: ['siren', 'noSave'], desc: 'A whirlpool drags balls to the drain.' },
  { name: 'Tilt King', layout: 'hoops', mods: ['shrink', 'slick', 'horde'], desc: 'Shrunken, greasy flippers. Endless defenders.' },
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
const CHARACTERS = {
  bruiser: { name: 'Brakka the Unflipped', icon: '🪓', color: '#f64', desc: 'Kickback specialist. Both outlanes kick from the start. 90 HP.',
    relics: ['twin_springs'], gadget: 'air_cannon', potions: [], setup: s => { s.kickCharges = 2; s.kickback += 300; s.hp = 90; } },
  trickster: { name: 'Vesh, Thief of Multipliers', icon: '🗡', color: '#c6f', desc: 'Mult specialist. Mult thresholds are easier; carries an extra potion slot.',
    relics: ['hair_trigger'], gadget: 'overdrive', potions: [], setup: s => { s.potionSlots = 3; s.mult = 1.25; } },
  martyr: { name: 'Sister Ondine, Last of Her Order', icon: '🕯', color: '#fc4', desc: 'Only 4 balls and 60 HP, but the last ball burns bright. High risk, huge payouts.',
    relics: ['ember_wick'], gadget: 'lifeline', potions: [], setup: s => { s.balls = 4; s.hp = 60; } },
  kestrel: { name: 'Dame Kestrel, the First Strike', icon: '🏹', color: '#fd3', desc: 'Perfect Start specialist. Every launch is a chance at glory.',
    relics: ['opening_gambit'], gadget: 'recall', potions: [], setup: s => { s.perfect += 1500; } },
  grisk: { name: 'Grisk the Hoarder', icon: '🪙', color: '#eb3', paddle: 'gilded', desc: 'Paddle hero. Gold from every flip. Rich, but slow to kill.',
    relics: [], gadget: 'appraise', potions: [], setup: s => { s.hp = 70; } },
  oswin: { name: 'Sir Oswin Thrice-Long', icon: '🛡', color: '#9bd', paddle: 'long', desc: 'Paddle hero. The longest flippers in the realm. Safe, steady, unremarkable.',
    relics: [], gadget: 'bulwark', potions: [], setup: s => { s.hp = 100; } },
  nettle: { name: 'Mother Nettle', icon: '🌿', color: '#7c4', paddle: 'spiked', desc: 'Paddle hero. Her paddle poisons and burns whatever the ball touches.',
    relics: [], gadget: 'blight', potions: [], setup: s => { } },
  fenwick: { name: 'Glue-Bishop Fenwick', icon: '🍯', color: '#e93', paddle: 'sticky', desc: 'Paddle hero. Catches the ball, holds it, and charges a holy shot.',
    relics: [], gadget: 'benediction', potions: [], setup: s => { } },
  stormcaller: { name: 'Thale the Stormcaller', icon: '🌩', color: '#4cf', desc: 'Elemental enemy-slayer. Starts with chain lightning.',
    relics: ['storm_core'], gadget: 'stasis', potions: [], setup: s => { s.enemy += 500; } },
};

// ===== Deadpan epic flavor. The world takes this extremely seriously. =====
const LORE = {
  title: 'The Prophecy foretold a hero who would face the darkness with two flippers and a single steel sphere. No one questioned this. You will not either.',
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
const OBJECTIVES = {
  enemy: { need: () => true, n: f => 3 + Math.floor(f / 4), label: 'Slay {n} {e}s', icon: '⚔' },
  bumper: { need: L => (L.bumpers || []).length > 0, n: f => 30 + f * 3, label: 'Ring the Bells of Valor {n} times (bumpers)', icon: '🔔' },
  laneSet: { need: L => (L.lanes || []).length > 1, n: f => 2 + Math.floor(f / 6), label: 'Light the Lanes of Ascension {n} times', icon: '✦' },
  dropBank: { need: L => (L.drops || []).length > 0, n: f => 2 + Math.floor(f / 6), label: 'Topple the Ward-Stones {n} times (drop banks)', icon: '🗿' },
  spinner: { need: L => (L.spinners || []).length > 0, n: f => 40 + f * 5, label: 'Spin the Wheel of Fate {n} times', icon: '🎡' },
  orbit: { need: () => true, n: f => 3 + Math.floor(f / 5), label: 'Circle the Heavens {n} times (orbits)', icon: '🪐' },
  saucer: { need: L => (L.saucers || []).length > 0, n: f => 2 + Math.floor(f / 6), label: 'Offer to the Golden Well {n} times (saucer)', icon: '⚱' },
  hoop: { need: L => !!L.hoop, n: f => 2 + Math.floor(f / 6), label: 'Sink {n} Sacred Three-Pointers', icon: '🏀' },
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
  { re: /spinners?|wheel of fate|spins?\b/i, name: 'Spinner', text: 'A flat gate the ball passes through. The faster the ball, the more spins, and each spin scores.' },
  { re: /orbits?|circle the heavens/i, name: 'Orbit', text: 'Sending the ball all the way around the top arch of the table.' },
  { re: /saucers?|golden well/i, name: 'Saucer', text: 'A hole that catches the ball for a moment, pays points and 2 gold, then spits it back out.' },
  { re: /hoops?|three-pointers?|3-pointers?/i, name: 'Hoop', text: 'Basketball tables only. Drop the ball down through the hoop for a 3-pointer.' },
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
  { re: /quick escape/i, name: 'Quick Escape', text: 'For 5 seconds after completing the quest, cashing out takes only 2.5s instead of 10s.' },
  { re: /glory gold|\bglory\b/i, name: 'Glory Gold', text: 'Points scored after the quest is complete turn into gold when you leave.' },
  { re: /linger(ing)?/i, name: 'Lingering', text: 'Staying on a table after the quest is complete drains 1 HP every few seconds.' },
  { re: /cash(es|ing)? out/i, name: 'Cash Out', text: 'Leave a battle once its quest is complete. The ball stays live during the countdown, and if it drains, it\'s lost.' },
  { re: /\btilt\b/i, name: 'Tilt', text: 'Shake the table too much and you Tilt: flippers die until the ball drains.' },
  { re: /abilit(y|ies)|gadgets?/i, name: 'Ability', text: 'Your hero\'s signature power. Press Q (or select it on the item bar). It recharges on a cooldown, so you can use it again and again.' },
  { re: /potions?/i, name: 'Potion', text: 'One-use item. In battle, flip to move your item cursor and press Enter, or press 1-5.' },
  { re: /\bfocus\b/i, name: 'Focus', text: 'Slow time to pick an item (E). Shorter each act, 12s cooldown.' },
  { re: /\bpaddle hero(es)?\b|\bpaddles?\b/i, name: 'Paddle', text: 'A paddle hero\'s flippers are their weapon and their identity: each paddle changes how the flippers behave.' },
  { re: /\bvenom(ed)?\b/i, name: 'Venom', text: 'A venomed ball adds poison and burn to every enemy it hits.' },
  { re: /perfect starts?|skill shots?/i, name: 'Perfect Start', text: 'A skill shot on every launch: hit the gold ★ lane, make a full orbit, or release the plunger inside the gold band (depends on the battle). Pays points and +0.5 Mult.' },
  { re: /\bcurses?\b/i, name: 'Curse', text: 'A battle modifier that makes the table harder.' },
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
  { id: 'all_heroes', icon: '🌟', name: 'Every Legend', desc: 'Win a run with every hero.', ev: 'run', check: c => Object.keys(CHARACTERS).every(h => (c.life.wins || {})[h]) },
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
for (const h of Object.keys(CHARACTERS)) {
  const c = CHARACTERS[h], short = c.name.split(/[ ,]/)[0] === 'Sir' || c.name.split(/[ ,]/)[0] === 'Mother' || c.name.split(/[ ,]/)[0] === 'Dame' || c.name.split(/[ ,]/)[0] === 'Sister' || c.name.split(/[ ,]/)[0] === 'Glue-Bishop' ? c.name.split(/[ ,]/).slice(0, 2).join(' ') : c.name.split(/[ ,]/)[0];
  ACHIEVEMENTS.push({ hero: h, id: h + '_boss1', icon: c.icon, name: short + ': First Boss', desc: short + ': defeat a boss.', ev: 'table', check: x => x.n.type === 'boss' });
  ACHIEVEMENTS.push({ hero: h, id: h + '_win', icon: '🏆', name: short + "'s Saga", desc: short + ': win a run.', ev: 'run', check: x => true });
}
