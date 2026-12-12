'use strict';
const INK = '#14081f';
// Damage: ball hits scale with impact speed. ~600 px/s = 1× (10 dmg), fast ~1100 ≈ 1.8×, slow ~250 ≈ 0.4×.
const DMG_UNIT = 10, DMG_REF_SPEED = 600, DMG_MIN_F = 0.4, DMG_MAX_F = 2.5;
// Kill feel. Kills within KILL_CHAIN_T s of each other chain into a streak; a hit that leaves a monster at -OVERKILL_AT× its max HP (a hard, fast shot) flings the body (CORPSE_DMG units to anything it hits).
// Each kill fills Bloodlust (+1, +1 more in a streak, +1 more on overkill); full at LUST_MAX = RAMPAGE: RAMPAGE_DMG× damage for RAMPAGE_T s.
const KILL_CHAIN_T = 1.6, KILL_CALLS = ['', '', 'DOUBLE KILL!', 'TRIPLE KILL!', 'MULTI KILL!', 'MASSACRE!'], OVERKILL_AT = 1.5, CORPSE_SPEED = 520, CORPSE_LIFE = 0.8, CORPSE_DMG = 2;
const LUST_MAX = 10, RAMPAGE_T = 7, RAMPAGE_DMG = 2;
// Monster attacks (tome to-do #7). From ATK_FROM floor, ATK_CHANCE of monsters get a job. Every harmful one shows its timer first, and a ball hit during it stops it.
// Charger: waits above a flipper (ATK_WIND s), then runs at it. Flip as it arrives (pressed within CHARGE_WINDOW s) = SMASHED, flung up the table; arrive at a resting or held-up flipper = you take its damage (it never stuns the flipper: pinball-anatomy's feel contract).
// Lane thief: walks to a lit top lane, picks at it for THIEF_WIND s, then turns it off. Bumper nest: hides in a bumper; every bumper hit there hurts it (NEST_DMG units); after NEST_WIND s it throws from cover.
const ATK_FROM = 3, ATK_CHANCE = 0.3, ATK_CD = 7, ATK_WIND = 2.2, CHARGE_SPEED = 300, CHARGE_WINDOW = 0.3, CHARGE_GRACE = 0.12, THIEF_WIND = 2.6, NEST_WIND = 5, NEST_DMG = 0.5;
const ATK_WARN = { charger: 'CHARGER! FLIP AS IT HITS THE FLIPPER', thief: 'LANE THIEF! HIT IT BEFORE IT STEALS A LIT LANE', nest: 'BUMPER NEST! BUMPER HITS HURT IT' };
let SETTINGS = { dmgNums: true, hpBars: true, gore: true };
try { Object.assign(SETTINGS, JSON.parse(localStorage.getItem('dungeonPlungeSettings') || localStorage.getItem('drainCrawlerSettings') || '{}')); } catch (e) {}
function saveSettings() { try { localStorage.setItem('dungeonPlungeSettings', JSON.stringify(SETTINGS)); } catch (e) {} }
// Cartoon monsters. Origin = enemy center; r = size. Legs swing while running, wind-up crouches and shakes.
// Witches don't use the land's monster: a hovering crone in a long robe and pointed hat, wand in hand. Shrink-witches wear violet and
// cast green; the Hag Queen's coven wears blood red with bone-white skin and casts a sickly yellow-green. The robe hem ripples, the hat
// tip flops, and while casting she lifts the wand overhead and sparks circle its glowing tip, faster as the spell gets ready.
const WITCH_LOOK = { shrink: { robe: '#3a2a5a', robeDk: '#1e1434', hat: '#2a1e44', band: '#7dff6a', skin: '#8fce6a', skinDk: '#4f8a3a', glow: '#7dff6a', hair: '#8a84a0' },
  wither: { robe: '#6a1420', robeDk: '#380a12', hat: '#2a0a10', band: '#e8c24a', skin: '#e8e0cc', skinDk: '#a89c84', glow: '#d8f05a', hair: '#f4f0e6' } };
function drawWitch(ctx, e) {
  const r = e.r, aim = e.state === 'aim', w = aim && e.windup ? Math.max(0, Math.min(1, 1 - e.aim / e.windup)) : 0, t = e.t || 0;
  const L = WITCH_LOOK[e.wither ? 'wither' : 'shrink']; let { robe, robeDk, hat, skin, skinDk, glow, hair } = L;
  if (e.flash > 0) robe = robeDk = hat = skin = skinDk = hair = '#fff'; else if (e.frozen > 0) { robe = '#6aa8e0'; robeDk = '#2a5a90'; hat = '#3a6aa0'; skin = '#d0f0ff'; skinDk = '#9fdcff'; }
  const hov = Math.sin(t * 3 + (e.seed || 0)), shake = aim && e.aim < 1.2 ? Math.sin(t * 50) * 1.2 : 0;
  ctx.save(); ctx.translate(e.x, e.y);
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0, r * 1.05, r * (0.55 - 0.08 * hov), r * 0.15, 0, 0, 7); ctx.fill(); // shadow stays on the floor while she floats
  ctx.translate(shake, 0);
  if (e.hitT > 0) { const k = e.hitT / 0.4, sq = Math.sin(k * Math.PI) * (e.hitBig ? 0.4 : 0.25); ctx.rotate((e.kx || 0) * k * 0.5); ctx.scale(1 + sq, 1 - sq * 0.8); }
  ctx.scale(e.dir < 0 ? -1 : 1, 1);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = INK;
  // hair streaming back
  ctx.strokeStyle = hair; ctx.lineWidth = 1.3; for (let i = 0; i < 3; i++) { const yy = -r * 0.55 + i * r * 0.1; ctx.beginPath(); ctx.moveTo(-r * 0.15, yy); ctx.quadraticCurveTo(-r * 0.45, yy + r * 0.1 + Math.sin(t * 6 + i) * 1.5, -r * (0.45 + i * 0.05), yy + r * 0.25); ctx.stroke(); } ctx.strokeStyle = INK;
  // robe: a bell that narrows to the shoulders, hem rippling
  ctx.beginPath(); ctx.moveTo(-r * 0.22, -r * 0.15); ctx.lineTo(r * 0.28, -r * 0.15);
  ctx.quadraticCurveTo(r * 0.55, r * 0.3, r * 0.62, r * 0.8);
  for (let i = 0; i <= 6; i++) { const x = r * (0.62 - i * 0.2), y = r * (0.8 + (i % 2 ? 0.1 : 0) + Math.sin(t * 7 + i * 1.3) * 0.05); ctx.lineTo(x, y); }
  ctx.quadraticCurveTo(-r * 0.5, r * 0.3, -r * 0.22, -r * 0.15); ctx.closePath();
  ctx.fillStyle = robe; ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = robeDk; ctx.beginPath(); ctx.moveTo(-r * 0.05, -r * 0.2); ctx.quadraticCurveTo(-r * 0.25, r * 0.4, -r * 0.4, r * 0.82); ctx.lineTo(-r * 0.15, r * 0.85); ctx.quadraticCurveTo(-r * 0.05, r * 0.3, r * 0.05, -r * 0.2); ctx.fill(); // a fold
  ctx.fillStyle = L.band; ctx.beginPath(); ctx.arc(r * 0.04, -r * 0.08, r * 0.07, 0, 7); ctx.fill(); ctx.lineWidth = 1.2; ctx.stroke(); // brooch
  // head, long hooked nose, chin
  ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(r * 0.1, -r * 0.42, r * 0.36, 0, 7); ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(r * 0.4, -r * 0.5); ctx.quadraticCurveTo(r * 0.8, -r * 0.46, r * 0.74, -r * 0.28); ctx.lineTo(r * 0.42, -r * 0.34); ctx.closePath(); ctx.fill(); ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = skinDk; ctx.beginPath(); ctx.arc(r * 0.62, -r * 0.38, r * 0.05, 0, 7); ctx.fill(); // wart
  { const gl = aim ? (w > 0.5 ? '#ff3a3a' : glow) : '#fff8d0'; ctx.fillStyle = gl; ctx.beginPath(); ctx.ellipse(r * 0.27, -r * 0.5, r * 0.08, r * 0.06, 0, 0, 7); ctx.fill(); ctx.lineWidth = 1.2; ctx.stroke(); ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(r * 0.3, -r * 0.5, r * 0.03, 0, 7); ctx.fill(); }
  ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(r * 0.12, -r * 0.24); ctx.quadraticCurveTo(r * 0.26, aim ? -r * 0.14 : -r * 0.2, r * 0.4, -r * 0.25); ctx.stroke(); // grin, wider while casting
  // pointed hat: wide brim, cone that bends back, tip flopping
  { const flop = Math.sin(t * 4) * 0.12 + (e.state === 'run' ? 0.15 : 0);
    ctx.fillStyle = hat; ctx.beginPath(); ctx.ellipse(r * 0.08, -r * 0.74, r * 0.6, r * 0.12, -0.1, 0, 7); ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-r * 0.22, -r * 0.8); ctx.lineTo(r * 0.34, -r * 0.82);
    ctx.quadraticCurveTo(r * 0.18, -r * 1.25, -r * (0.25 + flop), -r * (1.55 - flop * 0.3)); ctx.quadraticCurveTo(-r * 0.12, -r * 1.15, -r * 0.22, -r * 0.8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = L.band; ctx.fillRect(-r * 0.19, -r * 0.92, r * 0.5, r * 0.08); }
  // wand arm: held low and forward, raised overhead and circling while casting
  { const a = aim ? -2.6 + Math.sin(t * (6 + 10 * w)) * (0.25 + 0.2 * w) : -0.55 + Math.sin(t * 3) * 0.15;
    ctx.save(); ctx.translate(r * 0.2, -r * 0.15); ctx.rotate(a);
    ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, r * 0.38); ctx.stroke(); ctx.strokeStyle = robe; ctx.lineWidth = 3; ctx.stroke(); // sleeve
    ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(0, r * 0.38); ctx.lineTo(0, r * 0.85); ctx.stroke(); ctx.strokeStyle = '#8a5a2e'; ctx.lineWidth = 1.8; ctx.stroke(); // wand
    const gr = r * ((aim ? 0.1 : 0.07) + 0.1 * w + (aim ? 0.03 * Math.sin(t * 20) : 0)); ctx.fillStyle = glow; ctx.globalAlpha = aim ? 0.35 + 0.3 * w : 0.15; ctx.beginPath(); ctx.arc(0, r * 0.88, gr * (aim ? 2.2 : 1.6), 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, r * 0.88, gr, 0, 7); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
    if (aim) for (let i = 0; i < 3; i++) { const q = t * (5 + 8 * w) + i * 2.09, d = r * (0.25 + 0.1 * w); ctx.fillStyle = i % 2 ? '#fff' : glow; ctx.fillRect(Math.cos(q) * d - 1.5, r * 0.88 + Math.sin(q) * d - 1.5, 3, 3); }
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(0, r * 0.4, r * 0.08, 0, 7); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.stroke(); // bony hand
    ctx.restore(); }
  if (e.hp <= e.maxHp / 2) injuries(ctx, r, 0, 0.1);
  ctx.restore();
}
const CLAM_LOOK = { shell: '#e9a87a', shellDk: '#b0644a', rib: '#8a4a36', lip: '#ffd8b8', flesh: '#ff9ab0', fleshDk: '#d0607e', pearl: '#fff4f8' };
function drawClam(ctx, e) { // a giant clam: ridged shell hinged at the back; the top valve lifts to show pink flesh, eye stalks and a glowing pearl
  const r = e.r, t = e.t || 0, o = Math.max(0, Math.min(1, e.openK || 0)), L = CLAM_LOOK; let { shell, shellDk, rib, lip, flesh, fleshDk } = L;
  if (e.flash > 0) shell = shellDk = rib = lip = '#fff'; else if (e.frozen > 0) { shell = '#9fdcff'; shellDk = '#4a8ac0'; rib = '#2a5a90'; lip = '#e0f6ff'; }
  const rattle = e.tell ? Math.sin(t * 70) * 1.4 : 0, clang = e.shellT > 0 ? Math.sin(e.shellT * 60) * 2 * (e.shellT / 0.25) : 0;
  ctx.save(); ctx.translate(e.x + rattle + clang, e.y); ctx.scale(e.dir < 0 ? -1 : 1, 1); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0, r * 0.78, r * 1.05, r * 0.2, 0, 0, 7); ctx.fill();
  if (e.state === 'run' && !(e.frozen > 0)) { const k = Math.abs(Math.sin(t * 9)); ctx.fillStyle = flesh; ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(r * 0.55 + k * 4, r * 0.62, r * 0.32, r * 0.14, 0.2, 0, 7); ctx.fill(); ctx.stroke(); } // its foot, shoving it along
  const scallop = (sgn) => { ctx.beginPath(); ctx.moveTo(-r, 0); const n = 7; for (let i = 0; i <= n; i++) { const a = Math.PI - i / n * Math.PI, x = Math.cos(a) * r, y = Math.sin(a) * r * 0.72 * sgn; if (i) ctx.quadraticCurveTo(Math.cos(a + Math.PI / n / 2) * r * 1.08, Math.sin(a + Math.PI / n / 2) * r * 0.8 * sgn, x, y); } ctx.closePath(); };
  // bottom valve
  scallop(1); ctx.fillStyle = shellDk; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.save(); scallop(1); ctx.clip(); ctx.strokeStyle = rib; ctx.lineWidth = 1.5; for (let i = 1; i < 7; i++) { const a = Math.PI - i / 7 * Math.PI; ctx.beginPath(); ctx.moveTo(-r * 0.9, 0); ctx.lineTo(Math.cos(a) * r * 1.1, Math.sin(a) * r * 0.8); ctx.stroke(); } ctx.restore();
  // inside: flesh, eye stalks and the pearl (only shows as the shell opens)
  if (o > 0.02) { const gap = o * r * 0.9;
    ctx.fillStyle = fleshDk; ctx.beginPath(); ctx.ellipse(r * 0.05, -gap * 0.35, r * 0.9, gap * 0.55 + 2, 0, 0, 7); ctx.fill();
    ctx.fillStyle = flesh; ctx.beginPath(); ctx.ellipse(r * 0.15, -gap * 0.3, r * 0.75, gap * 0.42 + 1.5, 0, 0, 7); ctx.fill();
    for (const [sx, h] of [[0.25, 0.7], [0.55, 0.6]]) { const ex = r * sx + Math.sin(t * 5 + sx * 9) * 1.5, ey = -gap * 0.4 - r * h * o; ctx.strokeStyle = fleshDk; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(r * sx, -gap * 0.25); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(ex, ey, r * 0.15, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = e.state === 'aim' ? '#c01818' : INK; ctx.beginPath(); ctx.arc(ex + r * 0.05, ey + 0.5, r * 0.07, 0, 7); ctx.fill(); }
    const pul = 1 + Math.sin(t * 8) * 0.08, px = r * 0.55, py = -gap * 0.32; ctx.fillStyle = 'rgba(255,240,250,0.35)'; ctx.beginPath(); ctx.arc(px, py, r * 0.3 * pul * o, 0, 7); ctx.fill();
    ctx.fillStyle = L.pearl; ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(px, py, r * 0.17 * o + 1, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px - r * 0.05, py - r * 0.05, r * 0.05 + 0.5, 0, 7); ctx.fill(); }
  else { ctx.fillStyle = '#1a0a08'; ctx.fillRect(-r * 0.2, -1.5, r * 1.1, 3); for (const sx of [0.35, 0.62]) { const look = Math.sin(t * 1.3 + sx * 7) * r * 0.06; ctx.fillStyle = '#fff8d0'; ctx.beginPath(); ctx.arc(r * sx + look, 0, 1.6, 0, 7); ctx.fill(); } } // shut: two eyes glint through the seam
  // top valve, hinged at the back, lifting with o
  ctx.save(); ctx.translate(-r * 0.92, 0); ctx.rotate(-o * 0.95); ctx.translate(r * 0.92, 0);
  scallop(-1); ctx.fillStyle = shell; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.save(); scallop(-1); ctx.clip(); ctx.strokeStyle = rib; ctx.lineWidth = 1.6; for (let i = 1; i < 7; i++) { const a = Math.PI + i / 7 * Math.PI; ctx.beginPath(); ctx.moveTo(-r * 0.9, 0); ctx.lineTo(Math.cos(a) * r * 1.1, Math.sin(a) * r * 0.8); ctx.stroke(); }
  ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.beginPath(); ctx.ellipse(-r * 0.2, -r * 0.45, r * 0.4, r * 0.12, -0.3, 0, 7); ctx.fill(); ctx.restore();
  ctx.strokeStyle = lip; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-r * 0.85, -1); ctx.lineTo(r * 0.95, -1); ctx.stroke(); ctx.restore();
  ctx.fillStyle = shellDk; ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(-r * 0.92, 0, r * 0.14, 0, 7); ctx.fill(); ctx.stroke(); // the hinge
  if (e.tell && Math.floor(t * 6) % 2) { ctx.fillStyle = 'rgba(200,240,255,0.8)'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(r * (0.2 + i * 0.3), -r * 0.3 - ((t * 30 + i * 7) % 10), 1.5, 0, 7); ctx.fill(); } } // bubbles: about to open
  ctx.restore();
}
const CRAB_LOOK = { hermit: { body: '#e0603a', bodyDk: '#a03a24', hi: '#ff9a70' }, bare: { body: '#f0a0a0', bodyDk: '#c06a72', hi: '#ffd0d0' }, caller: { body: '#5a6ad8', bodyDk: '#33408a', hi: '#9aa8ff' },
  shell: '#ecd2a8', shellDk: '#b08a60', spiral: '#7a5a3a' };
function drawShellSpiral(ctx, x, y, r, cracks, L) { // a hermit's coiled shell
  ctx.fillStyle = L.shell; ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.9, -0.3, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = L.shellDk; ctx.beginPath(); ctx.ellipse(x + r * 0.2, y + r * 0.25, r * 0.7, r * 0.5, -0.3, 0, Math.PI); ctx.fill();
  ctx.strokeStyle = L.spiral; ctx.lineWidth = 1.5; ctx.beginPath(); for (let a = 0; a < 12; a += 0.3) { const rr = r * 0.85 * (1 - a / 13), px = x - r * 0.1 + Math.cos(a) * rr, py = y - r * 0.05 + Math.sin(a) * rr * 0.9; a ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.4; for (let i = 0; i < cracks; i++) { const a = -2.2 + i * 1.3; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.9); ctx.lineTo(x + Math.cos(a) * r * 0.55 + 2, y + Math.sin(a) * r * 0.5); ctx.lineTo(x + Math.cos(a + 0.3) * r * 0.3, y + Math.sin(a + 0.3) * r * 0.3); ctx.stroke(); } }
function drawCrab(ctx, e) { // hermit crab (shell on its back, swinging claw) or tide caller (one giant claw it waves)
  const r = e.r, t = e.t || 0, caller = !!e.caller, run = e.state === 'run' && !(e.frozen > 0), aim = e.state === 'aim', time = e.swingNow || 0;
  let C = caller ? CRAB_LOOK.caller : e.bare ? CRAB_LOOK.bare : CRAB_LOOK.hermit; if (e.flash > 0) C = { body: '#fff', bodyDk: '#fff', hi: '#fff' }; else if (e.frozen > 0) C = { body: '#9fdcff', bodyDk: '#4a8ac0', hi: '#e0f6ff' };
  const shake = e.shellT > 0 ? Math.sin(e.shellT * 60) * 2 : 0, sw = e.swingK || 0;
  ctx.save(); ctx.translate(e.x + shake, e.y); ctx.scale(e.dir < 0 ? -1 : 1, 1); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0, r * 0.8, r * 1.05, r * 0.2, 0, 0, 7); ctx.fill();
  for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) { const ph = run ? Math.sin(t * 20 + i * 2 + (sd > 0 ? 1.5 : 0)) : 0, bx = sd * r * (0.35 + i * 0.18), by = r * 0.3; ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + sd * r * 0.35, by + r * 0.05 - ph * 3); ctx.lineTo(bx + sd * r * 0.45, by + r * 0.5 + ph * 2); ctx.stroke();
    ctx.strokeStyle = C.bodyDk; ctx.lineWidth = 2; ctx.stroke(); }
  if (!caller && !e.bare) drawShellSpiral(ctx, -r * 0.35, -r * 0.2, r * 0.68, HERMIT_SHELL - (e.shell ?? HERMIT_SHELL), CRAB_LOOK);
  if (e.bare && !caller) { ctx.fillStyle = C.body; ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(-r * 0.55, r * 0.05, r * 0.32, 0.5, 5.5); ctx.fill(); ctx.stroke(); } // its soft curled tail, nothing to hide in
  ctx.fillStyle = C.body; ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(r * 0.1, r * 0.2, r * 0.62, r * 0.42, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = C.hi; ctx.beginPath(); ctx.ellipse(r * 0.05, r * 0.07, r * 0.35, r * 0.12, 0, 0, 7); ctx.fill();
  for (const ex of [0.3, 0.6]) { const ey = -r * 0.25 + Math.sin(t * 4 + ex * 7) * 1.2; ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(r * ex, r * 0.0); ctx.lineTo(r * ex, ey); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(r * ex, ey, r * 0.12, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = aim ? '#c01818' : INK; ctx.beginPath(); ctx.arc(r * ex + 1, ey, r * 0.055, 0, 7); ctx.fill(); }
  const claw = (x, y, s, rot, open) => { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.fillStyle = C.body; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.ellipse(s * 0.5, 0, s * 0.55, s * 0.36, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s * 0.9, -s * 0.1); ctx.quadraticCurveTo(s * 1.5, -s * (0.5 + open), s * 1.35, -s * 0.05); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s * 0.9, s * 0.12); ctx.quadraticCurveTo(s * 1.45, s * (0.35 + open * 0.5), s * 1.3, s * 0.05); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); };
  if (caller) { const wave = aim ? Math.sin(t * 9) * 0.5 : Math.sin(t * 2) * 0.15; claw(r * 0.15, r * 0.1, r * 0.35, 0.5, 0.1); claw(r * 0.55, r * 0.0, r * 0.75, -1.1 + wave, aim ? 0.35 : 0.15); // small claw, and the giant one held high
    if (aim) { ctx.strokeStyle = 'rgba(120,200,255,0.8)'; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(r * 0.9, -r * 0.9, r * (0.3 + i * 0.25 + (t * 2 % 0.25)), -1.2, 0.2); ctx.stroke(); } } }
  else { claw(r * 0.35, r * 0.35, r * 0.4, 0.5, 0.05); claw(r * 0.6, r * 0.15, r * 0.48, -0.2 - sw * 1.6, 0.1 + sw * 0.3); // the right claw swings out through an arc
    if (sw > 0.05) { ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(r * 0.6, r * 0.15, r * 1.1, -0.2 - sw * 1.6, -0.2, false); ctx.stroke(); } }
  ctx.restore();
}
function drawLooseShell(ctx, L, t) { ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(L.x, L.y + L.r * 0.8, L.r, L.r * 0.25, 0, 0, 7); ctx.fill();
  drawShellSpiral(ctx, L.x, L.y - Math.abs(Math.sin(t * 3)) * 1.5, L.r, 0, CRAB_LOOK); if (Math.floor(t * 3) % 2) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(L.x - L.r * 0.4, L.y - L.r * 0.5, 1.5, 0, 7); ctx.fill(); } ctx.restore(); }
function drawMonster(ctx, e, kind) {
  if (e.crab || e.caller) return drawCrab(ctx, e);
  if (e.clam) return drawClam(ctx, e);
  if (e.witch) return drawWitch(ctx, e);
  const r = e.r, run = e.state === 'run' && !(e.frozen > 0), aim = e.state === 'aim';
  const ph = run ? e.t * 13 : 0, sw = Math.sin(ph), bob = run ? Math.abs(Math.cos(ph)) * -2 : 0;
  const shake = aim && e.aim < 1.5 ? Math.sin(e.t * 60) * 1.5 : 0;
  const look = kind; kind = { lizard: 'goblin', bandit: 'goblin', skeleton: 'goblin', golem: 'troll', yeti: 'troll' }[look] || look;
  const pal = { lizard: ['#3cb8a0', '#1e6a5a', '#e8d68a'], bandit: ['#e8b88a', '#7a4a2a', '#c9a27a'], skeleton: ['#efe8d6', '#8a8270', '#fff8e8'], golem: ['#8a8070', '#4a4438', '#a8a088'], yeti: ['#f4f8ff', '#9ab0c8', '#cfe2f6'], goblin: ['#6cc24a', '#3e7a2a', '#c9e87a'], toad: ['#58b05a', '#2f6a38', '#e8e07a'], imp: ['#e8483a', '#8e1a22', '#ffb04a'], scorpion: ['#d9a441', '#8a5a1e', '#f3d27a'], troll: ['#8a9aa8', '#4a5866', '#c8d4dc'] }[look];
  let [body, dark, belly] = pal;
  if (e.flash > 0) { body = '#fff'; belly = '#fff'; } else if (e.frozen > 0) { body = '#9fdcff'; dark = '#3a7aa8'; belly = '#e0f6ff'; }
  ctx.save(); ctx.translate(e.x + shake, e.y + bob);
  if (e.hitT > 0) { const k = e.hitT / 0.4, sq = Math.sin(k * Math.PI) * (e.hitBig ? 0.4 : 0.25); ctx.rotate((e.kx || 0) * k * 0.5); ctx.scale(1 + sq, 1 - sq * 0.8); }
  ctx.scale(e.dir < 0 ? -1 : 1, 1);
  if (aim) ctx.scale(1.08, 0.92);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = INK;
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(0, r * 0.85 - bob, r * 0.8, r * 0.22, 0, 0, 7); ctx.fill();
  const leg = (x, a, len, w) => { ctx.save(); ctx.translate(x, r * 0.35); ctx.rotate(a); ctx.lineWidth = w + 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, len); ctx.stroke();
    ctx.strokeStyle = dark; ctx.lineWidth = w; ctx.stroke(); ctx.fillStyle = dark; ctx.beginPath(); ctx.ellipse(r * 0.08, len, w * 0.9, w * 0.55, 0, 0, 7); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore(); };
  if (kind === 'scorpion') {
    for (let i = 0; i < 3; i++) for (const sd of [-1, 1]) { const a = Math.sin(ph + i * 2 + (sd > 0 ? 3 : 0)) * 0.4;
      ctx.save(); ctx.translate((i - 1) * r * 0.4, r * 0.2); ctx.rotate(sd * 0.5 + a); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(sd * r * 0.25, r * 0.55); ctx.stroke(); ctx.strokeStyle = dark; ctx.lineWidth = 2; ctx.stroke(); ctx.strokeStyle = INK; ctx.restore(); }
    // tail curling over the back, stinger twitches harder when aiming
    const tw = aim ? Math.sin(e.t * 20) * 0.2 : Math.sin(e.t * 4) * 0.1;
    ctx.save(); ctx.translate(-r * 0.6, 0); ctx.rotate(tw);
    ctx.lineWidth = r * 0.32 + 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-r * 0.7, -r * 0.9, r * 0.1, -r * 1.25); ctx.stroke();
    ctx.strokeStyle = body; ctx.lineWidth = r * 0.32; ctx.stroke();
    ctx.fillStyle = aim ? '#ff4d6d' : dark; ctx.beginPath(); ctx.moveTo(r * 0.1, -r * 1.45); ctx.lineTo(r * 0.35, -r * 1.15); ctx.lineTo(-r * 0.05, -r * 1.1); ctx.closePath(); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.75, r * 0.45, 0, 0, 7); ctx.fillStyle = body; ctx.fill(); ctx.lineWidth = 2.5; ctx.stroke();
    ctx.strokeStyle = dark; ctx.lineWidth = 1.5; for (const x of [-0.3, 0, 0.3]) { ctx.beginPath(); ctx.moveTo(x * r, -r * 0.4); ctx.lineTo(x * r, r * 0.4); ctx.stroke(); } ctx.strokeStyle = INK;
    // pincers snap
    const sn = run ? Math.abs(sw) * 0.4 : aim ? 0.6 : 0.2;
    for (const sd of [-1, 1]) { ctx.save(); ctx.translate(r * 0.75, sd * r * 0.2); ctx.fillStyle = body;
      ctx.beginPath(); ctx.ellipse(r * 0.3, 0, r * 0.3, r * 0.17, sd * sn, 0, 7); ctx.fill(); ctx.lineWidth = 2; ctx.stroke(); ctx.restore(); }
    eyes(ctx, r * 0.55, -r * 0.18, r, aim);
    if (e.hp <= e.maxHp / 2) injuries(ctx, r, 0.2, -0.1);
    ctx.restore(); return;
  }
  // back leg, body, front leg
  const legLen = kind === 'troll' ? r * 0.55 : r * 0.5, lw = Math.max(3, r * (kind === 'troll' ? 0.24 : 0.17));
  leg(-r * 0.25, aim ? 0.5 : sw * 0.6, legLen, lw);
  // tail for imp
  if (kind === 'imp') { ctx.save(); ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-r * 0.6, r * 0.2); ctx.quadraticCurveTo(-r * 1.3, r * 0.1 + Math.sin(e.t * 6) * 5, -r * 1.1, -r * 0.5); ctx.stroke();
    ctx.strokeStyle = body; ctx.lineWidth = 2.5; ctx.stroke(); ctx.fillStyle = body; ctx.beginPath(); ctx.moveTo(-r * 1.1, -r * 0.75); ctx.lineTo(-r * 0.95, -r * 0.45); ctx.lineTo(-r * 1.25, -r * 0.45); ctx.closePath(); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore(); }
  // body
  const bw = kind === 'toad' ? r * 0.85 : kind === 'troll' ? r * 0.8 : r * 0.62, bh = kind === 'toad' ? r * 0.6 : r * 0.68;
  ctx.beginPath(); ctx.ellipse(0, 0, bw, bh, 0, 0, 7); ctx.fillStyle = body; ctx.fill(); ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(r * 0.12, r * 0.15, bw * 0.55, bh * 0.55, 0, 0, 7); ctx.fillStyle = belly; ctx.fill();
  leg(r * 0.25, aim ? -0.5 : -sw * 0.6, legLen, lw);
  // arm (raised and throwing while aiming)
  { const aa = aim ? -2.3 + Math.sin(e.t * 8) * 0.2 : -sw * 0.7 + 0.3;
    ctx.save(); ctx.translate(r * 0.15, -r * 0.05); ctx.rotate(aa); ctx.lineWidth = lw + 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, r * 0.45); ctx.stroke(); ctx.strokeStyle = body; ctx.lineWidth = lw - 1; ctx.stroke();
    if (aim) { ctx.fillStyle = kind === 'imp' ? '#ffb04a' : kind === 'toad' ? '#7a5a2a' : '#9a9488'; ctx.beginPath(); ctx.arc(0, r * 0.52, r * 0.18, 0, 7); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke(); }
    ctx.restore(); }
  // head features
  if (look === 'goblin') { ctx.fillStyle = body; for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sd * r * 0.3 + r * 0.05, -r * 0.45); ctx.lineTo(sd * r * 0.95 + r * 0.05, -r * 0.75 + Math.sin(e.t * 5 + sd) * 2); ctx.lineTo(sd * r * 0.45 + r * 0.05, -r * 0.2); ctx.closePath(); ctx.fill(); ctx.lineWidth = 2.5; ctx.stroke(); }
    ctx.fillStyle = '#c4512a'; ctx.beginPath(); ctx.moveTo(-r * 0.45, -r * 0.5); ctx.quadraticCurveTo(0, -r * 1.05, r * 0.5, -r * 0.5); ctx.closePath(); ctx.fill(); ctx.lineWidth = 2.5; ctx.stroke(); }
  if (kind === 'imp') { ctx.fillStyle = '#fff1cf'; for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sd * r * 0.2 + r * 0.1, -r * 0.55); ctx.quadraticCurveTo(sd * r * 0.55 + r * 0.1, -r * 0.9, sd * r * 0.45 + r * 0.1, -r * 1.05); ctx.lineTo(sd * r * 0.38 + r * 0.1, -r * 0.5); ctx.closePath(); ctx.fill(); ctx.lineWidth = 2; ctx.stroke(); } }
  if (look === 'troll' || look === 'golem') { ctx.fillStyle = '#9a9488'; ctx.beginPath(); ctx.ellipse(r * 0.05, -r * 0.55, r * 0.55, r * 0.25, 0, Math.PI, 0); ctx.fill(); ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fff6e6'; for (const x of [0.15, 0.45]) { ctx.beginPath(); ctx.moveTo(x * r, r * 0.12); ctx.lineTo(x * r + 3, r * 0.32); ctx.lineTo(x * r + 6, r * 0.12); ctx.fill(); ctx.lineWidth = 1.5; ctx.stroke(); } }
  if (kind === 'toad') { ctx.fillStyle = body; for (const x of [0.05, 0.5]) { ctx.beginPath(); ctx.arc(x * r, -r * 0.5, r * 0.25, 0, 7); ctx.fill(); ctx.lineWidth = 2.5; ctx.stroke(); }
    ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(r * 0.35, -r * 0.05, r * 0.35, 0.3, 1.6); ctx.stroke(); }
  if (look === 'lizard') { ctx.fillStyle = '#ff8a3a'; ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-r * 0.45, -r * 0.35);
    for (let i = 0; i < 4; i++) { ctx.lineTo(-r * 0.35 + i * r * 0.2, -r * (0.95 + (i % 2) * 0.1)); ctx.lineTo(-r * 0.25 + i * r * 0.2, -r * 0.55); } ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = dark; for (const [x, y] of [[-0.3, 0.1], [-0.1, 0.35], [-0.45, 0.3]]) { ctx.beginPath(); ctx.arc(x * r, y * r, r * 0.07, 0, 7); ctx.fill(); } }
  if (look === 'bandit') { ctx.fillStyle = '#6a3a1e'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(r * 0.05, -r * 0.2, r * 0.62, Math.PI * 1.05, Math.PI * 1.95); ctx.lineTo(r * 0.7, r * 0.1); ctx.quadraticCurveTo(-r * 0.6, -r * 0.1, -r * 0.6, r * 0.2); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#222'; ctx.fillRect(-r * 0.05, -r * 0.36, r * 0.75, r * 0.2); }
  if (look === 'skeleton') { ctx.strokeStyle = dark; ctx.lineWidth = 1.6; for (const y of [0.05, 0.2, 0.35]) { ctx.beginPath(); ctx.moveTo(-r * 0.15, y * r); ctx.quadraticCurveTo(r * 0.15, y * r + 3, r * 0.4, y * r); ctx.stroke(); }
    ctx.fillStyle = '#2a2420'; ctx.beginPath(); ctx.moveTo(r * 0.38, -r * 0.05); ctx.lineTo(r * 0.33, r * 0.03); ctx.lineTo(r * 0.43, r * 0.03); ctx.closePath(); ctx.fill(); }
  if (look === 'golem') { ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-r * 0.5, -r * 0.1); ctx.lineTo(-r * 0.2, r * 0.05); ctx.lineTo(-r * 0.3, r * 0.3); ctx.moveTo(r * 0.3, r * 0.25); ctx.lineTo(r * 0.5, r * 0.4); ctx.stroke();
    ctx.fillStyle = '#5fae3a'; for (const [x, y] of [[-0.4, -0.5], [-0.25, -0.6], [-0.1, -0.55]]) { ctx.beginPath(); ctx.arc(x * r, y * r, r * 0.12, 0, 7); ctx.fill(); ctx.lineWidth = 1.2; ctx.stroke(); } }
  if (look === 'yeti') { ctx.fillStyle = '#f4f8ff'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5; for (let i = 0; i < 5; i++) { const a = Math.PI * (1.1 + i * 0.2); ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.62); ctx.lineTo(Math.cos(a + 0.1) * r * 0.95, Math.sin(a + 0.1) * r * 0.85); ctx.lineTo(Math.cos(a + 0.2) * r * 0.7, Math.sin(a + 0.2) * r * 0.62); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = '#8ab8e0'; ctx.beginPath(); ctx.ellipse(r * 0.3, -r * 0.15, r * 0.32, r * 0.25, 0, 0, 7); ctx.fill(); ctx.lineWidth = 1.5; ctx.stroke(); }
  if (kind === 'toad') { eye(ctx, r * 0.05, -r * 0.52, r * 0.17, aim); eye(ctx, r * 0.5, -r * 0.52, r * 0.17, aim); }
  else eyes(ctx, r * 0.28, -r * 0.25, r, aim);
  if (e.hp <= e.maxHp / 2) injuries(ctx, r, 0, 0);
  if (kind !== 'toad' && kind !== 'troll') { ctx.lineWidth = 2; ctx.beginPath(); if (aim) ctx.arc(r * 0.35, r * 0.15, r * 0.14, 0, Math.PI); else ctx.arc(r * 0.35, r * 0.05, r * 0.14, 0.2, Math.PI - 0.2); ctx.stroke(); }
  ctx.restore();
}
// Hurt-but-alive look: cracks, a bandage, a bruise. Shows at ≤50% HP (they also limp).
function drawSplat(ctx, sp) {
  const R = rng(Math.floor(sp.seed) + 1), a = Math.min(0.85, sp.life / 2);
  ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = '#8e0f1a';
  ctx.beginPath(); ctx.ellipse(sp.x, sp.y, sp.r, sp.r * 0.6, 0, 0, 7); ctx.fill();
  if (!sp.drop) for (let i = 0; i < 7; i++) { const an = R() * 6.3, d = sp.r * (0.9 + R() * 0.9); ctx.beginPath(); ctx.arc(sp.x + Math.cos(an) * d, sp.y + Math.sin(an) * d * 0.6, 1.5 + R() * sp.r * 0.25, 0, 7); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,120,120,0.35)'; ctx.beginPath(); ctx.ellipse(sp.x - sp.r * 0.3, sp.y - sp.r * 0.2, sp.r * 0.3, sp.r * 0.12, -0.3, 0, 7); ctx.fill();
  ctx.restore();
}
function injuries(ctx, r, ox, oy) {
  ctx.save(); ctx.translate(ox * r, oy * r); ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(-r * 0.45, r * 0.05); ctx.lineTo(-r * 0.25, r * 0.2); ctx.lineTo(-r * 0.35, r * 0.35); ctx.lineTo(-r * 0.15, r * 0.48); ctx.stroke();
  ctx.fillStyle = 'rgba(110,40,130,0.55)'; ctx.beginPath(); ctx.ellipse(r * 0.15, r * 0.3, r * 0.16, r * 0.11, 0.3, 0, 7); ctx.fill();
  ctx.save(); ctx.rotate(-0.5); ctx.fillStyle = '#fff6e6'; ctx.fillRect(-r * 0.2, -r * 0.62, r * 0.6, r * 0.16); ctx.lineWidth = 1.5; ctx.strokeRect(-r * 0.2, -r * 0.62, r * 0.6, r * 0.16);
  ctx.fillStyle = '#c8141f'; ctx.beginPath(); ctx.ellipse(r * 0.1, -r * 0.54, r * 0.11, r * 0.07, 0, 0, 7); ctx.fill(); ctx.restore();
  if (SETTINGS.gore) { ctx.fillStyle = '#c8141f'; ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-r * 0.32, -r * 0.2); ctx.quadraticCurveTo(-r * 0.22, r * 0.05, -r * 0.3, r * 0.22); ctx.arc(-r * 0.27, r * 0.24, r * 0.06, 3.1, 0.3, true); ctx.quadraticCurveTo(-r * 0.18, r * 0.02, -r * 0.22, -r * 0.2); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  ctx.restore();
}
function eye(ctx, x, y, s, mad) {
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, s, 0, 7); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  ctx.fillStyle = mad ? '#d0102a' : INK; ctx.beginPath(); ctx.arc(x + s * 0.3, y + s * 0.1, s * 0.5, 0, 7); ctx.fill();
  if (mad) { ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x - s, y - s * 1.3); ctx.lineTo(x + s, y - s * 0.7); ctx.stroke(); }
}
function eyes(ctx, x, y, r, mad) { eye(ctx, x - r * 0.12, y, r * 0.16, mad); eye(ctx, x + r * 0.22, y, r * 0.16, mad); }

// ---------- hazards, mud, hit fx ----------
function blobPath(ctx, h, t) {
  if (!h.shape) { const R = rng(Math.floor(h.x * 7 + h.y * 13) + 1); h.shape = Array.from({ length: 11 }, () => ({ k: 0.78 + R() * 0.42, w: R() * 6 })); }
  const n = h.shape.length; ctx.beginPath();
  const pt = i => { const p = h.shape[(i + n) % n], a = (i / n) * Math.PI * 2, k = p.k + 0.04 * Math.sin(t * 1.3 + p.w); return [h.x + Math.cos(a) * h.r * k, h.y + Math.sin(a) * h.r * k * 0.85]; };
  for (let i = 0; i <= n; i++) { const [x0, y0] = pt(i), [x1, y1] = pt(i + 1), mx = (x0 + x1) / 2, my = (y0 + y1) / 2; if (i === 0) ctx.moveTo(mx, my); else ctx.quadraticCurveTo(x0, y0, mx, my); }
  ctx.closePath();
}
function drawBog(ctx, h, kind, t, slick) {
  const mud = kind === 'mud';
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.translate(3, 4); blobPath(ctx, h, t); ctx.fill(); ctx.translate(-3, -4);
  blobPath(ctx, h, t); const g = ctx.createRadialGradient(h.x - h.r * 0.2, h.y - h.r * 0.2, 2, h.x, h.y, h.r * 1.1);
  if (slick) { g.addColorStop(0, '#9ad8ff'); g.addColorStop(1, '#3a6a8a'); }
  else if (mud) { g.addColorStop(0, '#7a5426'); g.addColorStop(0.7, '#553612'); g.addColorStop(1, '#3a240a'); }
  else if (kind === 'ice') { g.addColorStop(0, '#f4fcff'); g.addColorStop(0.6, '#bfe6fa'); g.addColorStop(1, '#7ab8dc'); }
  else if (kind === 'thicket') { g.addColorStop(0, '#3f7a2a'); g.addColorStop(1, '#1a3a12'); }
  else { g.addColorStop(0, '#f3d27a'); g.addColorStop(1, '#c49a4a'); }
  ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.stroke();
  ctx.clip();
  // swirls / ripples
  if (kind === 'ice') { // glints and cracks
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2.5; for (let i = 0; i < 3; i++) { const o = ((t * 0.25 + i * 0.33) % 1) * h.r * 2.4 - h.r * 1.2; ctx.beginPath(); ctx.moveTo(h.x + o - 10, h.y - h.r); ctx.lineTo(h.x + o + 10, h.y + h.r); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(80,140,190,0.6)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(h.x - h.r * 0.5, h.y - 4); ctx.lineTo(h.x - 6, h.y + 3); ctx.lineTo(h.x + h.r * 0.4, h.y - 2); ctx.moveTo(h.x - 6, h.y + 3); ctx.lineTo(h.x - 2, h.y + h.r * 0.5); ctx.stroke();
    ctx.restore(); return; }
  if (kind === 'thicket') { // overlapping leaves and thorny twigs
    for (let i = 0; i < 16; i++) { const a = i * 2.39 + h.x, d = (i / 16) * h.r * 0.95, x = h.x + Math.cos(a) * d, y = h.y + Math.sin(a) * d * 0.85;
      ctx.save(); ctx.translate(x, y); ctx.rotate(a + Math.sin(t * 2 + i) * 0.1); ctx.beginPath(); ctx.ellipse(0, 0, 9, 4.5, 0, 0, 7);
      ctx.fillStyle = i % 3 ? '#4f9a32' : '#7cc24a'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.3; ctx.stroke(); ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(8, 0); ctx.strokeStyle = 'rgba(20,60,10,0.6)'; ctx.stroke(); ctx.restore(); }
    ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 2; for (let i = 0; i < 4; i++) { const a = i * 1.6 + 0.4; ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.lineTo(h.x + Math.cos(a) * h.r * 0.9, h.y + Math.sin(a) * h.r * 0.75); ctx.stroke(); }
    ctx.restore(); return; }
  ctx.strokeStyle = mud ? 'rgba(160,110,50,0.55)' : 'rgba(255,240,190,0.6)'; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(h.x + Math.sin(t * 0.4 + i * 2) * h.r * 0.3, h.y + Math.cos(t * 0.3 + i) * h.r * 0.2, h.r * (0.25 + i * 0.15), h.r * (0.12 + i * 0.07), i, 0.3, 2.6); ctx.stroke(); }
  if (mud) { // bubbles that swell and pop
    for (let i = 0; i < 4; i++) { const ph = (t * 0.7 + i * 0.27 + h.x * 0.01) % 1, a = i * 1.7 + h.y, bx = h.x + Math.cos(a) * h.r * 0.5, by = h.y + Math.sin(a) * h.r * 0.35, br = 2 + ph * 6;
      if (ph < 0.9) { ctx.fillStyle = 'rgba(120,80,35,0.95)'; ctx.beginPath(); ctx.arc(bx, by, br, 0, 7); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = 'rgba(255,230,180,0.6)'; ctx.beginPath(); ctx.arc(bx - br * 0.35, by - br * 0.35, br * 0.25, 0, 7); ctx.fill(); }
      else { ctx.strokeStyle = 'rgba(200,150,80,0.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(bx, by, br * 1.4, 0, 7); ctx.stroke(); } } }
  ctx.restore();
}
// Mud coat on a ball, drawn on a 5-step look scale (MUD_LEVELS 3 maps to looks 2, 3, 5): 1-2 = clumps, 3 = thin goop, 4 = thick goop + drips, 5 = fully caked. The goop has a wobbling
// edge that jiggles more when the ball is fast or just got hit, a wet shine, drips that stretch out behind a moving ball (and hang
// when it's slow), and it spreads over the ball with an elastic wobble when it's applied. Clumps roll with the ball (b.rot).
// spinner: posts at each end, an axle across the top, and a metal plate hanging from it. cos(ang) is how much of the plate faces you:
// one face is bright steel, the back is darker, edge-on it's a thin line. Fast spins add a blur; the count of this burst floats above.
function drawSpinner(ctx, sp) {
  const h = 16, x0 = sp.x - sp.w / 2, x1 = sp.x + sp.w / 2, top = sp.y - h - 4, f = Math.cos(sp.ang), fast = Math.abs(sp.av) > 25;
  ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x0, sp.y); ctx.lineTo(x0, top); ctx.moveTo(x1, sp.y); ctx.lineTo(x1, top); ctx.stroke();
  ctx.strokeStyle = '#9aa3b4'; ctx.lineWidth = 2.5; ctx.stroke();
  if (fast) { ctx.fillStyle = 'rgba(200,230,255,0.28)'; ctx.fillRect(x0 + 3, top - h * 0.9, sp.w - 6, h * 1.8); }
  const ph = h * f; ctx.fillStyle = sp.flash > 0 ? '#fff' : f >= 0 ? '#dfe8f2' : '#7d8799'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.rect(x0 + 3, top, sp.w - 6, Math.abs(ph) < 1.5 ? 1.5 * Math.sign(ph || 1) : ph); ctx.fill(); ctx.stroke();
  if (f > 0.4) { ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(x0 + 5, top + 1, sp.w - 10, Math.max(1, ph * 0.18)); }
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0 - 1, top); ctx.lineTo(x1 + 1, top); ctx.stroke(); ctx.strokeStyle = '#c9a24a'; ctx.lineWidth = 1.5; ctx.stroke();
  if (sp.burst > 1 && sp.showT > 0) { ctx.globalAlpha = Math.min(1, sp.showT * 2); ctx.font = 'bold 14px "Fredoka", system-ui'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.strokeText(sp.burst + ' SPINS', sp.x, top - 18); ctx.fillStyle = '#8ff'; ctx.fillText(sp.burst + ' SPINS', sp.x, top - 18); ctx.globalAlpha = 1; }
}
// whirl: a little cyclone of three spinning arcs, flying at a monster
function drawWhirl(ctx, w, t) {
  ctx.save(); ctx.translate(w.x, w.y - 10); ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) { const r = 4 + i * 3.5, a = -t * (14 - i * 3) + i * 2; ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(0, i * 3 - 3, r, r * 0.45, 0, a, a + 4); ctx.stroke(); ctx.strokeStyle = i === 1 ? '#fff' : '#8ff'; ctx.lineWidth = 2; ctx.stroke(); }
  ctx.restore();
}
const MUD_SPOTS = [[0.45, 0.2, 0.42], [-0.5, -0.1, 0.38], [0.05, 0.6, 0.36], [-0.2, -0.55, 0.34], [0.6, -0.45, 0.3], [-0.6, 0.5, 0.32]];
const easeBack = x => 1 + 2.7 * Math.pow(x - 1, 3) + 1.7 * Math.pow(x - 1, 2); // overshoots a little, then settles
function mudBlob(ctx, R, t, seed, wob) {
  ctx.beginPath();
  for (let i = 0; i <= 28; i++) { const a = i / 28 * 6.2832, r = R * (1 + wob * (0.6 * Math.sin(5 * a + t * 6 + seed) + 0.4 * Math.sin(3 * a - t * 4 + seed * 1.7))), X = Math.cos(a) * r, Y = Math.sin(a) * r; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }
  ctx.closePath();
}
function drawMud(ctx, b, t) {
  const lvl = Math.min(5, Math.round((b.mud || 0) * 5 / MUD_LEVELS)), frac = lvl / 5, g = b.mudPop > 0 ? Math.max(0.15, easeBack(Math.min(1, 1 - b.mudPop / 0.35))) : 1; // never 0: canvas throws on negative radii
  const sp = Math.hypot(b.vx || 0, b.vy || 0), dir = Math.atan2(b.vy || 0, b.vx || 0), seed = (b.mudSeed = b.mudSeed || Math.random() * 100);
  const jig = 0.03 + Math.min(0.06, sp / 25000) + (b.mudHit > 0 ? 0.1 * b.mudHit / 0.25 : 0), R = (BR + frac * 1.6) * g;
  ctx.save(); ctx.translate(b.x, b.y);
  if (lvl > 0) {
    const drips = [0, 0, 0, 1, 2, 3][lvl];
    if (drips) { // stretch out behind a moving ball; hang and wobble when it's slow
      const moving = sp > 160; ctx.save(); ctx.rotate((moving ? dir + Math.PI : Math.PI / 2) - Math.PI / 2); ctx.fillStyle = '#4e3213'; ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
      for (let i = 0; i < drips; i++) {
        const off = (i - (drips - 1) / 2) * BR * 0.5, w = 2.4 - Math.abs(off) * 0.08, len = ((moving ? Math.min(14, sp * 0.008) : 3) * (0.6 + 0.4 * frac) + 2.5 * (0.5 + 0.5 * Math.sin(t * 5 + i * 2.1 + seed))) * g;
        ctx.beginPath(); ctx.moveTo(off - w, BR * 0.7); ctx.quadraticCurveTo(off - w * 0.6, BR + len * 0.6, off, BR + len + w); ctx.quadraticCurveTo(off + w * 0.6, BR + len * 0.6, off + w, BR * 0.7); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }
    const coat = [0, 0, 0, 0.5, 0.75, 0.95][lvl];
    if (coat) { ctx.globalAlpha = coat; ctx.fillStyle = '#5c3e1a'; mudBlob(ctx, R, t, seed, jig * frac); ctx.fill(); ctx.globalAlpha = 1; }
    ctx.save(); mudBlob(ctx, Math.max(BR, R) + 0.5, t, seed, jig * frac); ctx.clip(); ctx.rotate(b.rot || 0);
    for (let i = 0; i < Math.min(6, lvl * 2); i++) { // clumps, each with a lighter crust
      const [sx, sy, sr] = MUD_SPOTS[i], r = Math.max(0.5, sr * BR * (0.9 + 0.35 * frac) * g);
      ctx.fillStyle = i % 2 ? '#4e3213' : '#7a5326'; ctx.beginPath(); ctx.ellipse(sx * BR, sy * BR, r, r * 0.8, i, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(160,115,60,0.5)'; ctx.beginPath(); ctx.arc(sx * BR - r * 0.3, sy * BR - r * 0.3, r * 0.35, 0, 7); ctx.fill();
    }
    ctx.restore();
    ctx.lineWidth = 2; ctx.strokeStyle = INK; if (coat) mudBlob(ctx, R, t, seed, jig * frac); else { ctx.beginPath(); ctx.arc(0, 0, BR, 0, 7); } ctx.stroke();
    ctx.strokeStyle = `rgba(255,240,210,${0.25 + 0.35 * frac})`; ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(-1, -1, BR * 0.62, 3.6, 4.5); ctx.stroke(); // wet shine
  }
  if (b.mudHit > 0) { ctx.globalAlpha = b.mudHit / 0.25; ctx.strokeStyle = b.mud ? '#e8c590' : '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, BR + 4 + (1 - b.mudHit / 0.25) * 10, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
  ctx.restore();
}
// a mud splat left on the table where a flying bit landed; fades out
function drawMudSplat(ctx, s) {
  ctx.globalAlpha = Math.min(1, s.life / 0.8) * 0.85; ctx.fillStyle = '#4e3213'; ctx.beginPath();
  for (let i = 0; i <= 12; i++) { const a = i / 12 * 6.2832, r = s.r * (0.75 + 0.35 * Math.sin(a * 3 + s.seed) * Math.cos(a * 2 + s.seed * 2)), X = s.x + Math.cos(a) * r, Y = s.y + Math.sin(a) * r * 0.85; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }
  ctx.closePath(); ctx.fill(); ctx.fillStyle = '#7a5326'; ctx.beginPath(); ctx.arc(s.x - s.r * 0.2, s.y - s.r * 0.2, s.r * 0.35, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
}
// a bit of mud in the air: drawn p.z above its spot (its shadow is drawn on the floor); chunks tumble, droplets stretch with speed
function drawMudBit(ctx, p) {
  ctx.save(); ctx.translate(p.x, p.y - p.z); ctx.rotate(p.spin); ctx.fillStyle = p.col || (p.dark ? '#4e3213' : '#7a5326'); ctx.strokeStyle = INK; ctx.lineWidth = p.chunk ? 1.5 : 1; ctx.beginPath();
  if (p.chunk) { const k = p.s; ctx.moveTo(-k, 0); ctx.quadraticCurveTo(-k * 0.6, -k * 1.1, k * 0.4, -k * 0.8); ctx.quadraticCurveTo(k * 1.2, -k * 0.1, k * 0.6, k * 0.6); ctx.quadraticCurveTo(-k * 0.2, k * 0.9, -k, 0); }
  else ctx.ellipse(0, 0, p.s, p.s * (1 - Math.min(0.45, Math.abs(p.vz) / 1200)), 0, 0, 7);
  ctx.fill(); ctx.stroke(); ctx.restore();
}
function drawMudCoat(ctx, b) { // older one-step coat, kept for reference; balls use drawMud
  const a = Math.min(1, b.mud); ctx.save(); ctx.beginPath(); ctx.arc(b.x, b.y, BR, 0, 7); ctx.clip();
  ctx.globalAlpha = 0.55 + 0.4 * a; ctx.fillStyle = '#5a3a1a';
  ctx.beginPath(); ctx.arc(b.x + 3, b.y + 3, BR * 0.9 * a + 2, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(b.x - 4, b.y + 1, BR * 0.45 * a + 1, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(b.x + 1, b.y - 5, BR * 0.35 * a + 1, 0, 7); ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 0.9 * a; ctx.fillStyle = '#5a3a1a'; ctx.beginPath(); ctx.ellipse(b.x + 1, b.y + BR, 2.5, 4, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
}
function drawImpact(ctx, e) {
  const k = e.hitT / 0.4, big = e.hitBig, R = (e.r + 10) * (big ? 1.5 : 1.15) * (1.15 - k * 0.3), n = big ? 10 : 8;
  ctx.save(); ctx.translate(e.x - e.kx * e.r * 0.4, e.y - e.ky * e.r * 0.4); ctx.rotate(e.t * 3); ctx.globalAlpha = Math.min(1, k * 2.2);
  ctx.beginPath(); for (let i = 0; i < n * 2; i++) { const rr = i % 2 ? R * 0.5 : R, a = (i / (n * 2)) * Math.PI * 2; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath();
  ctx.fillStyle = big ? '#ff7a2a' : '#ffe066'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); for (let i = 0; i < n * 2; i++) { const rr = (i % 2 ? R * 0.5 : R) * 0.55, a = (i / (n * 2)) * Math.PI * 2; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fillStyle = '#fff6c0'; ctx.fill();
  ctx.restore();
  if (big && k > 0.4) { ctx.save(); ctx.globalAlpha = Math.min(1, (k - 0.4) * 3); ctx.font = '22px "Luckiest Guy", "Fredoka", system-ui'; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    const w = ['POW!', 'BONK!', 'WHAM!', 'SMACK!'][Math.floor(e.t * 7) % 4]; ctx.translate(e.x + e.kx * 20, e.y - e.r - 26); ctx.rotate(-0.2);
    ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.strokeText(w, 0, 0); ctx.fillStyle = '#ffd84a'; ctx.fillText(w, 0, 0); ctx.restore(); }
}
function drawDizzy(ctx, e, t) {
  const k = e.hitT / 0.4; ctx.save(); ctx.globalAlpha = Math.min(1, k * 2.5);
  for (let i = 0; i < 3; i++) { const a = t * 8 + i * 2.1, x = e.x + Math.cos(a) * e.r * 0.8, y = e.y - e.r * 0.9 + Math.sin(a) * e.r * 0.25;
    ctx.beginPath(); for (let j = 0; j < 10; j++) { const rr = j % 2 ? 2.2 : 5, aa = (j / 10) * Math.PI * 2 - Math.PI / 2; ctx.lineTo(x + Math.cos(aa) * rr, y + Math.sin(aa) * rr); } ctx.closePath();
    ctx.fillStyle = '#ffe066'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.stroke(); }
  ctx.restore();
}

// ---------- forest art helpers ----------
function rng(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
function logSeg(ctx, s, w) {
  ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(s.ax, s.ay); ctx.lineTo(s.bx, s.by);
  ctx.strokeStyle = INK; ctx.lineWidth = w + 5; ctx.stroke();
  ctx.strokeStyle = '#7a4e26'; ctx.lineWidth = w; ctx.stroke();
  ctx.strokeStyle = '#b07a40'; ctx.lineWidth = w * 0.4; ctx.stroke();
}
function vineSeg(ctx, s, w, col) {
  ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(s.ax, s.ay); ctx.lineTo(s.bx, s.by);
  ctx.strokeStyle = INK; ctx.lineWidth = w + 4; ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
  const n = Math.max(2, Math.floor(Math.hypot(s.bx - s.ax, s.by - s.ay) / 14)), ang = Math.atan2(s.by - s.ay, s.bx - s.ax);
  for (let i = 1; i < n; i++) { const t = i / n, x = s.ax + (s.bx - s.ax) * t, y = s.ay + (s.by - s.ay) * t, side = i % 2 ? 1 : -1;
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang + side * 0.9); ctx.beginPath(); ctx.ellipse(6, 0, 6, 3, 0, 0, 7);
    ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore(); }
}
function plankSeg(ctx, s) {
  ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(s.ax, s.ay); ctx.lineTo(s.bx, s.by);
  ctx.strokeStyle = INK; ctx.lineWidth = 12; ctx.stroke(); ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 8; ctx.stroke();
  ctx.strokeStyle = '#fff0a0'; ctx.lineWidth = 2; ctx.stroke(); ctx.lineCap = 'round';
}
function crystalSeg(ctx, s, fl) {
  const mx = (s.ax + s.bx) / 2, my = (s.ay + s.by) / 2, ang = Math.atan2(s.by - s.ay, s.bx - s.ax), L = Math.hypot(s.bx - s.ax, s.by - s.ay) / 2;
  ctx.save(); ctx.translate(mx, my); ctx.rotate(ang);
  ctx.beginPath(); ctx.moveTo(-L - 3, 0); ctx.lineTo(-L + 4, -6); ctx.lineTo(L - 4, -6); ctx.lineTo(L + 3, 0); ctx.lineTo(L - 4, 6); ctx.lineTo(-L + 4, 6); ctx.closePath();
  ctx.fillStyle = fl ? '#fff' : '#b46cff'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(-L + 4, -4, L * 2 - 8, 3); ctx.restore();
}
const BUMPERS = {
  jungle(ctx, x, y, r, fl) { // giant hibiscus
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x + 3, y + 6, r, r * 0.85, 0, 0, 7); ctx.fill();
    for (let k = 0; k < 5; k++) { const a = k * 1.2566 - 1.57; ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(r * 0.3, -r * 0.6, r * 1.05, -r * 0.45, r * 1.0, 0); ctx.bezierCurveTo(r * 1.05, r * 0.45, r * 0.3, r * 0.6, 0, 0);
      const g = ctx.createLinearGradient(0, 0, r, 0); g.addColorStop(0, fl ? '#fff' : '#b3123a'); g.addColorStop(1, fl ? '#ffe0f0' : '#ff5a7a'); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke(); ctx.restore(); }
    ctx.strokeStyle = '#ffd84a'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + r * 0.35, y - r * 0.35); ctx.stroke();
    for (const [dx, dy] of [[0.38, -0.42], [0.3, -0.48], [0.45, -0.32]]) { ctx.fillStyle = '#ffd84a'; ctx.beginPath(); ctx.arc(x + dx * r, y + dy * r, r * 0.07, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#7a0a22'; ctx.beginPath(); ctx.arc(x, y, r * 0.18, 0, 7); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke(); },
  village(ctx, x, y, r, fl) { // wooden barrel, top-down
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x + 3, y + 6, r, r * 0.85, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = fl ? '#ffe9b0' : '#a8723e'; ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, r * 0.84, 0, 7); ctx.lineWidth = 3.5; ctx.strokeStyle = '#4a4a52'; ctx.stroke(); ctx.lineWidth = 1; ctx.strokeStyle = INK; ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, r * 0.78, 0, 7); ctx.clip(); ctx.fillStyle = fl ? '#fff3c8' : '#c8925a'; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.strokeStyle = 'rgba(80,40,15,0.7)'; ctx.lineWidth = 1.2; for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(x + k * r * 0.3, y - r); ctx.lineTo(x + k * r * 0.3, y + r); ctx.stroke(); } ctx.restore();
    ctx.fillStyle = '#4a4a52'; ctx.beginPath(); ctx.arc(x + r * 0.3, y - r * 0.2, r * 0.1, 0, 7); ctx.fill(); },
  mountain(ctx, x, y, r, fl) { // mossy boulder
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x + 3, y + 6, r, r * 0.85, 0, 0, 7); ctx.fill();
    ctx.beginPath(); for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI * 2, k = 0.88 + 0.12 * Math.sin(i * 3.1 + x); ctx.lineTo(x + Math.cos(a) * r * k, y + Math.sin(a) * r * k); } ctx.closePath();
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, 1, x, y, r); g.addColorStop(0, fl ? '#fff' : '#c8c8d4'); g.addColorStop(1, fl ? '#ffe066' : '#5a5a68'); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
    ctx.strokeStyle = 'rgba(30,30,40,0.6)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - r * 0.2, y - r * 0.5); ctx.lineTo(x, y); ctx.lineTo(x + r * 0.4, y + r * 0.3); ctx.stroke();
    ctx.fillStyle = '#5fae3a'; ctx.strokeStyle = INK; ctx.lineWidth = 1.3; for (const [dx, dy, s] of [[-0.5, 0.3, 0.2], [-0.3, 0.5, 0.16], [0.45, -0.45, 0.14]]) { ctx.beginPath(); ctx.arc(x + dx * r, y + dy * r, s * r, 0, 7); ctx.fill(); ctx.stroke(); } },
  snow(ctx, x, y, r, fl) { // packed snowball with an ice crystal
    ctx.fillStyle = 'rgba(60,90,140,0.3)'; ctx.beginPath(); ctx.ellipse(x + 3, y + 6, r, r * 0.85, 0, 0, 7); ctx.fill();
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, 1, x, y, r); g.addColorStop(0, '#fff'); g.addColorStop(1, fl ? '#9adcff' : '#a8c8e8');
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
    ctx.strokeStyle = fl ? '#fff' : '#3a8ad0'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55);
      ctx.moveTo(x + Math.cos(a) * r * 0.32, y + Math.sin(a) * r * 0.32); ctx.lineTo(x + Math.cos(a + 0.5) * r * 0.45, y + Math.sin(a + 0.5) * r * 0.45);
      ctx.moveTo(x + Math.cos(a) * r * 0.32, y + Math.sin(a) * r * 0.32); ctx.lineTo(x + Math.cos(a - 0.5) * r * 0.45, y + Math.sin(a - 0.5) * r * 0.45); ctx.stroke(); } },
  ruins(ctx, x, y, r, fl, t) { // carved stone drum with a glowing rune
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x + 3, y + 6, r, r * 0.85, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = '#b8ae90'; ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, r * 0.72, 0, 7); ctx.fillStyle = '#9a9070'; ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
    const gl = fl ? 1 : 0.55 + 0.35 * Math.sin(t * 2.5 + x); ctx.strokeStyle = `rgba(80,255,220,${gl})`; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y - r * 0.45); ctx.lineTo(x, y + r * 0.45); ctx.moveTo(x - r * 0.35, y - r * 0.15); ctx.lineTo(x, y + r * 0.1); ctx.lineTo(x + r * 0.35, y - r * 0.15); ctx.stroke();
    ctx.fillStyle = 'rgba(90,150,60,0.8)'; ctx.beginPath(); ctx.arc(x - r * 0.75, y + r * 0.4, r * 0.18, 0, 7); ctx.fill(); },
};

// Per-land slingshots/seals: vines (forest), rope (desert), glowing chain (lava).
function railSeg(ctx, s, zone, fl, seal) {
  const style = { desert: 'rope', coast: 'rope', mountain: 'rope', ruins: 'rope', lava: 'chain', village: 'chain', snow: 'ice' }[zone];
  if (!style) return vineSeg(ctx, s, seal ? 6 : 7, seal ? '#5fc94a' : fl ? '#eaffb0' : '#4cbf3a');
  const L = Math.hypot(s.bx - s.ax, s.by - s.ay), ang = Math.atan2(s.by - s.ay, s.bx - s.ax);
  ctx.save(); ctx.translate(s.ax, s.ay); ctx.rotate(ang); ctx.lineCap = 'round';
  if (style === 'ice') { // icicle bar
    ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(L * 0.5, -5); ctx.lineTo(L + 2, 0); ctx.lineTo(L * 0.5, 5); ctx.closePath();
    ctx.fillStyle = fl ? '#fff' : '#bfe6fa'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(4, -1); ctx.lineTo(L * 0.5, -3); ctx.stroke();
  } else if (style === 'rope') { // twisted rope with knotted ends
    ctx.strokeStyle = INK; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(L, 0); ctx.stroke();
    ctx.strokeStyle = fl ? '#fff3c0' : '#d9a45a'; ctx.lineWidth = 6.5; ctx.stroke();
    ctx.strokeStyle = 'rgba(110,60,20,0.8)'; ctx.lineWidth = 1.6;
    for (let x = 3; x < L - 2; x += 5) { ctx.beginPath(); ctx.moveTo(x, -3); ctx.lineTo(x + 3, 3); ctx.stroke(); }
    for (const x of [0, L]) { ctx.fillStyle = '#b8783a'; ctx.beginPath(); ctx.arc(x, 0, 5.5, 0, 7); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke(); }
  } else { // iron chain, hot when struck
    if (zone === 'lava') { ctx.strokeStyle = 'rgba(255,90,20,0.35)'; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(L, 0); ctx.stroke(); }
    for (let x = 0, i = 0; x < L; x += 9, i++) { ctx.beginPath(); if (i % 2) ctx.ellipse(x + 4.5, 0, 6, 2.2, 0, 0, 7); else ctx.ellipse(x + 4.5, 0, 6, 4.2, 0, 0, 7);
      ctx.lineWidth = 4.5; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 2.5; ctx.strokeStyle = fl ? '#ffe08a' : i % 3 || zone !== 'lava' ? '#7a7484' : '#ff8a3a'; ctx.stroke(); }
  }
  ctx.restore();
}
function drawCactusBumper(ctx, x, y, r, fl) {
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x + 3, y + 6, r, r * 0.85, 0, 0, 7); ctx.fill();
  // top-down barrel cactus: ribbed green dome
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, 1, x, y, r); g.addColorStop(0, fl ? '#fff' : '#9ae07a'); g.addColorStop(0.6, fl ? '#d8ff9a' : '#4fa83a'); g.addColorStop(1, fl ? '#7ac85a' : '#2a6a22');
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
  ctx.strokeStyle = 'rgba(20,60,15,0.8)'; ctx.lineWidth = 1.8;
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * 0.22, y + Math.sin(a) * r * 0.22); ctx.quadraticCurveTo(x + Math.cos(a + 0.18) * r * 0.65, y + Math.sin(a + 0.18) * r * 0.65, x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95); ctx.stroke(); }
  // spines on the rim
  ctx.strokeStyle = '#fff3c8'; ctx.lineWidth = 1.2;
  for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2 + 0.15; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * 0.85, y + Math.sin(a) * r * 0.85); ctx.lineTo(x + Math.cos(a) * (r + 4), y + Math.sin(a) * (r + 4)); ctx.stroke(); }
  // flower on top
  for (let k = 0; k < 5; k++) { const a = k * 1.256; ctx.fillStyle = fl ? '#fff' : '#ff6fb8'; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * r * 0.2, y + Math.sin(a) * r * 0.2, r * 0.17, r * 0.1, a, 0, 7); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.stroke(); }
  ctx.fillStyle = '#ffd84a'; ctx.beginPath(); ctx.arc(x, y, r * 0.11, 0, 7); ctx.fill(); ctx.stroke();
}
function drawMagmaBumper(ctx, x, y, r, fl, t) {
  const glow = 0.5 + 0.5 * Math.sin(t * 3 + x * 0.1);
  const gg = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 1.6); gg.addColorStop(0, `rgba(255,120,20,${fl ? 0.85 : 0.5 + 0.2 * glow})`); gg.addColorStop(1, 'rgba(255,60,0,0)'); ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(x, y, r * 1.6, 0, 7); ctx.fill();
  // lumpy dark boulder
  ctx.beginPath(); for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI * 2, k = 0.9 + 0.1 * Math.sin(i * 2.7 + x); ctx.lineTo(x + Math.cos(a) * r * k, y + Math.sin(a) * r * k); } ctx.closePath();
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, 1, x, y, r); g.addColorStop(0, fl ? '#ffe9a0' : '#a07868'); g.addColorStop(0.6, fl ? '#ffb050' : '#5a3a34'); g.addColorStop(1, fl ? '#ff7a2a' : '#3a2220');
  ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = '#ff8a2a'; ctx.stroke(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  // glowing cracks from a molten core
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let i = 0; i < 5; i++) { const a = i * 1.3 + x * 0.05; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r * 0.45, y + Math.sin(a) * r * 0.45 + 2); ctx.lineTo(x + Math.cos(a + 0.3) * r * 0.82, y + Math.sin(a + 0.3) * r * 0.82);
    ctx.strokeStyle = '#ff7a1a'; ctx.lineWidth = 3.2; ctx.stroke(); ctx.strokeStyle = '#ffe07a'; ctx.lineWidth = 1.2; ctx.stroke(); }
  ctx.fillStyle = fl ? '#fff' : '#ffd25a'; ctx.beginPath(); ctx.arc(x, y, r * (0.2 + 0.05 * glow), 0, 7); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = 'rgba(255,220,200,0.3)'; ctx.beginPath(); ctx.ellipse(x - r * 0.4, y - r * 0.5, r * 0.22, r * 0.1, -0.6, 0, 7); ctx.fill();
}

function drawMushroom(ctx, x, y, r, fl) {
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(x + 3, y + 6, r, r * 0.85, 0, 0, 7); ctx.fill();
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, 1, x, y, r);
  g.addColorStop(0, fl ? '#fff' : '#ff8a7a'); g.addColorStop(0.55, fl ? '#ffe36a' : '#e8413c'); g.addColorStop(1, fl ? '#ff9a2a' : '#8e1a22');
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
  ctx.fillStyle = '#fff6e6'; ctx.lineWidth = 1.5;
  for (const [dx, dy, sr] of [[-0.45, -0.2, 0.22], [0.35, -0.4, 0.18], [0.15, 0.35, 0.24], [-0.3, 0.45, 0.13], [0.55, 0.15, 0.12], [-0.05, -0.05, 0.1]]) {
    ctx.beginPath(); ctx.arc(x + dx * r, y + dy * r, sr * r, 0, 7); ctx.fill(); ctx.stroke(); }
}
// Painted playfield, by land: forest (default), volcano (lava), desert (sand). Cached once per table.
function paintForest(t) {
  const zone = t.node.zone;
  const FLOORS = { lava: paintVolcanoFloor, desert: paintDesertFloor, coast: paintDesertFloor, jungle: paintJungleFloor, village: paintVillageFloor, mountain: paintMountainFloor, snow: paintSnowFloor, ruins: paintRuinsFloor };
  if (FLOORS[zone]) {
    const cv = document.createElement('canvas'), S = 2; cv.width = (TW + 20) * S; cv.height = (TH + 20) * S;
    const c = cv.getContext('2d'); c.scale(S, S); c.translate(10, 10); const R = rng(4321 + (t.L.name || '').length * 131);
    FLOORS[zone](c, R);
    paintWalls(c, t.walls.filter(s => s.kind === 'wall'), R, zone);
    const vg = c.createRadialGradient(TW / 2, TH / 2, 160, TW / 2, TH / 2, 580); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, { lava: 'rgba(20,0,0,0.65)', desert: 'rgba(60,30,5,0.45)', snow: 'rgba(20,40,70,0.35)', jungle: 'rgba(0,15,5,0.65)' }[zone] || 'rgba(10,8,5,0.55)');
    c.fillStyle = vg; c.fillRect(-10, -10, TW + 20, TH + 20);
    return cv;
  }
  const cv = document.createElement('canvas'), S = 2; cv.width = (TW + 20) * S; cv.height = (TH + 20) * S;
  const c = cv.getContext('2d'); c.scale(S, S); c.translate(10, 10); const R = rng(1234 + (t.L.name || '').length * 97), Z = t.Z;
  // mossy floor, nudged toward the land's color
  const g = c.createLinearGradient(0, 0, 0, TH); g.addColorStop(0, '#2f5a2c'); g.addColorStop(0.5, '#244a24'); g.addColorStop(1, '#163018');
  c.fillStyle = g; c.fillRect(-10, -10, TW + 20, TH + 20);
  c.globalAlpha = 0.3; c.fillStyle = Z.bg[0]; c.fillRect(-10, -10, TW + 20, TH + 20); c.globalAlpha = 1;
  // soft moss patches + dappled sunlight
  for (let i = 0; i < 40; i++) { const x = R() * TW, y = R() * TH, r = 20 + R() * 50; c.fillStyle = R() < 0.5 ? 'rgba(80,140,60,0.18)' : 'rgba(10,30,10,0.2)'; c.beginPath(); c.ellipse(x, y, r, r * 0.7, R() * 3, 0, 7); c.fill(); }
  for (let i = 0; i < 14; i++) { const x = R() * TW, y = R() * TH * 0.8, r = 18 + R() * 40; const lg = c.createRadialGradient(x, y, 0, x, y, r); lg.addColorStop(0, 'rgba(255,240,170,0.18)'); lg.addColorStop(1, 'rgba(255,240,170,0)'); c.fillStyle = lg; c.fillRect(x - r, y - r, r * 2, r * 2); }
  // grass tufts
  c.lineCap = 'round';
  for (let i = 0; i < 160; i++) { const x = R() * TW, y = R() * TH, h = 4 + R() * 6; c.strokeStyle = R() < 0.5 ? 'rgba(120,190,80,0.45)' : 'rgba(40,90,40,0.6)'; c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x - 2, y - h); c.moveTo(x, y); c.lineTo(x + 1, y - h * 1.2); c.moveTo(x, y); c.lineTo(x + 3, y - h * 0.8); c.stroke(); }
  // fallen leaves
  const leafCols = ['#d98a2b', '#c4512a', '#e8c04a', '#8fbf3a'];
  for (let i = 0; i < 45; i++) { const x = R() * TW, y = R() * TH; c.save(); c.translate(x, y); c.rotate(R() * 6.3); c.globalAlpha = 0.55;
    c.fillStyle = leafCols[Math.floor(R() * 4)]; c.beginPath(); c.ellipse(0, 0, 5, 2.5, 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(40,20,5,0.6)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(-5, 0); c.lineTo(5, 0); c.stroke(); c.restore(); }
  c.globalAlpha = 1;
  // pebbles & tiny flowers
  for (let i = 0; i < 30; i++) { const x = R() * TW, y = R() * TH, r = 2 + R() * 3; c.fillStyle = '#8a8478'; c.strokeStyle = 'rgba(20,8,31,0.6)'; c.lineWidth = 1; c.beginPath(); c.ellipse(x, y, r, r * 0.75, 0, 0, 7); c.fill(); c.stroke(); }
  for (let i = 0; i < 22; i++) { const x = R() * TW, y = R() * TH, col = ['#fff6e6', '#ffd84a', '#ff9ad6', '#9ad8ff'][Math.floor(R() * 4)];
    c.fillStyle = col; for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(x + Math.cos(k * 1.26) * 2.6, y + Math.sin(k * 1.26) * 2.6, 1.8, 0, 7); c.fill(); }
    c.fillStyle = '#e8a020'; c.beginPath(); c.arc(x, y, 1.4, 0, 7); c.fill(); }
  // static walls painted as mossy logs
  const walls = t.walls.filter(s => s.kind === 'wall');
  const path = () => { c.beginPath(); for (const s of walls) { c.moveTo(s.ax, s.ay); c.lineTo(s.bx, s.by); } };
  c.lineCap = 'round'; c.lineJoin = 'round';
  path(); c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 18; c.save(); c.translate(3, 4); c.stroke(); c.restore();
  path(); c.strokeStyle = INK; c.lineWidth = 15; c.stroke();
  path(); c.strokeStyle = '#6b4423'; c.lineWidth = 10; c.stroke();
  path(); c.strokeStyle = '#a06a35'; c.lineWidth = 5; c.stroke();
  path(); c.strokeStyle = 'rgba(60,30,10,0.7)'; c.lineWidth = 1.5; c.setLineDash([3, 9]); c.stroke(); c.setLineDash([]);
  path(); c.strokeStyle = 'rgba(255,220,160,0.35)'; c.lineWidth = 1.5; c.save(); c.translate(-1, -2); c.stroke(); c.restore();
  // moss clumps & little mushrooms along the logs
  for (const s of walls) { const L = Math.hypot(s.bx - s.ax, s.by - s.ay);
    if (R() < Math.min(0.7, L / 60)) { const tt = R(), x = s.ax + (s.bx - s.ax) * tt, y = s.ay + (s.by - s.ay) * tt;
      c.fillStyle = '#5fae3a'; c.strokeStyle = INK; c.lineWidth = 1.5;
      for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(x + (k - 1) * 4, y - 3 + (k % 2) * 2, 3.5, 0, 7); c.fill(); c.stroke(); }
      c.fillStyle = '#8fdc5a'; c.beginPath(); c.arc(x - 1, y - 5, 1.6, 0, 7); c.fill(); } }
  // vignette
  const vg = c.createRadialGradient(TW / 2, TH / 2, 160, TW / 2, TH / 2, 580); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(5,15,5,0.6)');
  c.fillStyle = vg; c.fillRect(-10, -10, TW + 20, TH + 20);
  return cv;
}

// generic stone-slab floor (cobbles, flagstones, rock)
function paintSlabs(c, R, o) {
  const cell = o.cell, pts = [];
  for (let y = -1; y <= TH / cell + 1; y++) { pts[y + 1] = []; for (let x = -1; x <= TW / cell + 1; x++) pts[y + 1][x + 1] = [x * cell + (R() - 0.5) * cell * o.jit + (o.brick && y % 2 ? cell / 2 : 0), y * cell * (o.squash || 1) + (R() - 0.5) * cell * o.jit]; }
  for (let y = 0; y < pts.length - 1; y++) for (let x = 0; x < pts[0].length - 1; x++) {
    const q = [pts[y][x], pts[y][x + 1], pts[y + 1][x + 1], pts[y + 1][x]], cx = q.reduce((a, p) => a + p[0], 0) / 4, cy = q.reduce((a, p) => a + p[1], 0) / 4;
    c.save(); c.translate(cx, cy); c.scale(o.gap, o.gap); c.translate(-cx, -cy); c.beginPath();
    if (o.round) { c.moveTo((q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2); for (let i = 1; i <= 4; i++) { const a = q[i % 4], b = q[(i + 1) % 4]; c.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } }
    else q.forEach(([px, py], i) => i ? c.lineTo(px, py) : c.moveTo(px, py));
    c.closePath(); const [r0, g0, b0] = o.rgb, v = (R() - 0.5) * o.vary;
    const sg = c.createLinearGradient(cx - cell / 2, cy - cell / 2, cx + cell / 2, cy + cell / 2); sg.addColorStop(0, `rgb(${r0 + v + 18},${g0 + v + 18},${b0 + v + 18})`); sg.addColorStop(1, `rgb(${r0 + v - 14},${g0 + v - 14},${b0 + v - 14})`);
    c.fillStyle = sg; c.fill(); c.strokeStyle = 'rgba(20,8,31,0.65)'; c.lineWidth = 1.5; c.stroke();
    if (o.crack && R() < o.crack) { c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = 1; c.beginPath(); c.moveTo(cx - 8, cy - 5); c.lineTo(cx, cy + 1); c.lineTo(cx + 3, cy + 9); c.stroke(); }
    c.restore(); }
  if (o.seam) { c.fillStyle = o.seam; for (let i = 0; i < o.seamN; i++) { const x = R() * TW, y = R() * TH; c.beginPath(); c.ellipse(x, y, 2 + R() * 3, 1.2, R() * 3, 0, 7); c.fill(); } }
}
function sprinkle(c, R, n, fn) { for (let i = 0; i < n; i++) fn(R() * TW, R() * TH); }
function tuft(c, x, y, h, col) { c.strokeStyle = col; c.lineWidth = 1.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 2, y - h); c.moveTo(x, y); c.lineTo(x + 1, y - h * 1.2); c.moveTo(x, y); c.lineTo(x + 3, y - h * 0.8); c.stroke(); }
function paintJungleFloor(c, R) {
  const g = c.createLinearGradient(0, 0, 0, TH); g.addColorStop(0, '#1f4a22'); g.addColorStop(1, '#0e2612'); c.fillStyle = g; c.fillRect(-10, -10, TW + 20, TH + 20);
  sprinkle(c, R, 26, (x, y) => { const r = 30 + R() * 50; c.fillStyle = R() < 0.5 ? 'rgba(60,140,60,0.2)' : 'rgba(0,20,5,0.3)'; c.beginPath(); c.ellipse(x, y, r, r * 0.7, R() * 3, 0, 7); c.fill(); });
  // twisting roots
  c.lineCap = 'round'; for (let i = 0; i < 9; i++) { let x = R() * TW, y = R() * TH; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (R() - 0.5) * 60; y += (R() - 0.3) * 40; c.lineTo(x, y); }
    c.strokeStyle = INK; c.lineWidth = 7; c.stroke(); c.strokeStyle = '#6a4a26'; c.lineWidth = 4; c.stroke(); }
  // big broad leaves and ferns
  sprinkle(c, R, 30, (x, y) => { c.save(); c.translate(x, y); c.rotate(R() * 6.3); const L = 14 + R() * 14;
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(L * 0.5, -L * 0.45, L, 0); c.quadraticCurveTo(L * 0.5, L * 0.45, 0, 0); c.fillStyle = ['#2f8a3a', '#4cae3a', '#1e6a2a'][Math.floor(R() * 3)]; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.3; c.stroke();
    c.strokeStyle = 'rgba(200,255,170,0.4)'; c.lineWidth = 1; c.beginPath(); c.moveTo(1, 0); c.lineTo(L - 2, 0); c.stroke(); c.restore(); });
  sprinkle(c, R, 120, (x, y) => tuft(c, x, y, 4 + R() * 5, R() < 0.5 ? 'rgba(120,210,90,0.5)' : 'rgba(30,90,30,0.7)'));
  // jungle flowers
  sprinkle(c, R, 18, (x, y) => { const col = ['#ff5fa0', '#ffb030', '#c45cff'][Math.floor(R() * 3)]; c.fillStyle = col; for (let k = 0; k < 5; k++) { c.beginPath(); c.ellipse(x + Math.cos(k * 1.26) * 3, y + Math.sin(k * 1.26) * 3, 3, 1.8, k * 1.26, 0, 7); c.fill(); } c.fillStyle = '#ffe066'; c.beginPath(); c.arc(x, y, 1.6, 0, 7); c.fill(); });
}
function paintVillageFloor(c, R) {
  c.fillStyle = '#4a4038'; c.fillRect(-10, -10, TW + 20, TH + 20);
  paintSlabs(c, R, { cell: 24, jit: 0.35, gap: 0.86, rgb: [120, 108, 96], vary: 30, round: true, brick: true, crack: 0.08 });
  // grass in the cracks, hay, a few puddles
  sprinkle(c, R, 70, (x, y) => tuft(c, x, y, 3 + R() * 3, 'rgba(110,170,70,0.65)'));
  sprinkle(c, R, 20, (x, y) => { c.strokeStyle = 'rgba(230,200,110,0.8)'; c.lineWidth = 1.2; c.beginPath(); for (let k = 0; k < 3; k++) { const a = R() * 3; c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 7, y + Math.sin(a) * 4); } c.stroke(); });
  sprinkle(c, R, 4, (x, y) => { const r = 10 + R() * 12; c.fillStyle = 'rgba(90,130,170,0.45)'; c.beginPath(); c.ellipse(x, y, r, r * 0.5, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.ellipse(x - r * 0.3, y - 2, r * 0.3, 1.5, 0, 0, 7); c.fill(); });
}
function paintMountainFloor(c, R) {
  c.fillStyle = '#4a4e58'; c.fillRect(-10, -10, TW + 20, TH + 20);
  paintSlabs(c, R, { cell: 58, jit: 0.6, gap: 0.94, rgb: [104, 108, 120], vary: 26, crack: 0.5 });
  // alpine grass patches, scree, snow dusting on the high ground
  sprinkle(c, R, 14, (x, y) => { const r = 14 + R() * 22; c.fillStyle = 'rgba(100,150,70,0.45)'; c.beginPath(); c.ellipse(x, y, r, r * 0.6, R() * 3, 0, 7); c.fill(); });
  sprinkle(c, R, 90, (x, y) => tuft(c, x, y, 3 + R() * 4, 'rgba(140,190,100,0.6)'));
  sprinkle(c, R, 60, (x, y) => { const r = 1.5 + R() * 2.5; c.fillStyle = R() < 0.5 ? '#9a9aa8' : '#6a6a78'; c.strokeStyle = 'rgba(20,8,31,0.5)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(x - r, y + r * 0.5); c.lineTo(x, y - r); c.lineTo(x + r, y + r * 0.6); c.closePath(); c.fill(); c.stroke(); });
  const sg = c.createLinearGradient(0, 0, 0, TH * 0.4); sg.addColorStop(0, 'rgba(255,255,255,0.35)'); sg.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = sg; c.fillRect(-10, -10, TW + 20, TH * 0.4);
  sprinkle(c, R, 8, (x, y) => { c.fillStyle = '#ffd84a'; for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(x + Math.cos(k * 1.26) * 2.2, y + Math.sin(k * 1.26) * 2.2, 1.5, 0, 7); c.fill(); } });
}
function paintSnowFloor(c, R) {
  const g = c.createLinearGradient(0, 0, 0, TH); g.addColorStop(0, '#f2f8ff'); g.addColorStop(1, '#c8dcef'); c.fillStyle = g; c.fillRect(-10, -10, TW + 20, TH + 20);
  // soft blue drift shadows
  sprinkle(c, R, 22, (x, y) => { const r = 30 + R() * 60; c.fillStyle = 'rgba(120,160,210,0.16)'; c.beginPath(); c.ellipse(x, y, r, r * 0.35, R() - 0.5, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,0.6)'; c.beginPath(); c.ellipse(x - r * 0.1, y - r * 0.12, r * 0.8, r * 0.15, R() - 0.5, 0, 7); c.fill(); });
  // footprints
  for (let i = 0; i < 3; i++) { let x = R() * TW, y = R() * TH; const a = R() * 6.3; for (let k = 0; k < 7; k++) { x += Math.cos(a) * 14; y += Math.sin(a) * 14; const sx = x + Math.cos(a + 1.57) * (k % 2 ? 4 : -4), sy = y + Math.sin(a + 1.57) * (k % 2 ? 4 : -4);
    c.fillStyle = 'rgba(110,150,200,0.35)'; c.beginPath(); c.ellipse(sx, sy, 3.5, 2.2, a, 0, 7); c.fill(); } }
  // little pines
  sprinkle(c, R, 7, (x, y) => { c.save(); c.translate(x, y); c.fillStyle = 'rgba(80,110,150,0.25)'; c.beginPath(); c.ellipse(4, 2, 9, 3, 0, 0, 7); c.fill();
    for (let k = 0; k < 3; k++) { const w = 9 - k * 2.5, yy = -k * 6; c.beginPath(); c.moveTo(-w, yy); c.lineTo(0, yy - 10); c.lineTo(w, yy); c.closePath(); c.fillStyle = '#2f6a4a'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.3; c.stroke();
      c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-w * 0.5, yy - 5); c.lineTo(0, yy - 10); c.lineTo(w * 0.5, yy - 5); c.closePath(); c.fill(); } c.restore(); });
  // sparkle flecks
  sprinkle(c, R, 80, (x, y) => { c.fillStyle = R() < 0.5 ? 'rgba(255,255,255,0.95)' : 'rgba(150,200,255,0.7)'; c.beginPath(); c.arc(x, y, 0.8 + R(), 0, 7); c.fill(); });
}
function paintRuinsFloor(c, R) {
  c.fillStyle = '#4e4a3a'; c.fillRect(-10, -10, TW + 20, TH + 20);
  paintSlabs(c, R, { cell: 44, jit: 0.12, gap: 0.93, rgb: [150, 142, 112], vary: 28, crack: 0.45 });
  // drifted sand, moss, carved glyphs, broken column stubs
  sprinkle(c, R, 10, (x, y) => { const r = 20 + R() * 40; c.fillStyle = 'rgba(220,190,120,0.35)'; c.beginPath(); c.ellipse(x, y, r, r * 0.45, R() - 0.5, 0, 7); c.fill(); });
  sprinkle(c, R, 26, (x, y) => { c.fillStyle = 'rgba(90,150,60,0.55)'; for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(x + k * 3, y + (k % 2) * 2, 2.5 + R() * 2, 0, 7); c.fill(); } });
  sprinkle(c, R, 10, (x, y) => { c.strokeStyle = 'rgba(70,230,200,0.55)'; c.lineWidth = 1.6; c.beginPath(); c.arc(x, y, 5, 0, Math.PI * 1.5); c.moveTo(x - 5, y + 8); c.lineTo(x + 5, y + 8); c.moveTo(x, y + 4); c.lineTo(x, y + 12); c.stroke(); });
  sprinkle(c, R, 5, (x, y) => { c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(x + 3, y + 4, 12, 5, 0, 0, 7); c.fill(); c.beginPath(); c.arc(x, y, 10, 0, 7); c.fillStyle = '#b8ae90'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.8; c.stroke();
    c.strokeStyle = 'rgba(60,54,36,0.6)'; c.lineWidth = 1; for (let k = 0; k < 6; k++) { const a = k * 1.05; c.beginPath(); c.moveTo(x + Math.cos(a) * 3, y + Math.sin(a) * 3); c.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9); c.stroke(); } });
}

function paintVolcanoFloor(c, R) {
  const g = c.createLinearGradient(0, 0, 0, TH); g.addColorStop(0, '#3a2222'); g.addColorStop(0.6, '#2a1616'); g.addColorStop(1, '#180c0c');
  c.fillStyle = g; c.fillRect(-10, -10, TW + 20, TH + 20);
  // basalt slabs: jittered grid of polygons with glowing seams between them
  const cell = 46, pts = [];
  for (let y = -1; y <= TH / cell + 1; y++) { pts[y + 1] = []; for (let x = -1; x <= TW / cell + 1; x++) pts[y + 1][x + 1] = [x * cell + (R() - 0.5) * 26, y * cell + (R() - 0.5) * 26]; }
  const slab = (y, x) => [pts[y][x], pts[y][x + 1], pts[y + 1][x + 1], pts[y + 1][x]];
  // seams: glow underneath
  c.lineJoin = 'round';
  for (let y = 0; y < pts.length - 1; y++) for (let x = 0; x < pts[0].length - 1; x++) { const q = slab(y, x);
    c.beginPath(); q.forEach(([px, py], i) => i ? c.lineTo(px, py) : c.moveTo(px, py)); c.closePath();
    c.strokeStyle = 'rgba(255,80,20,0.14)'; c.lineWidth = 6; c.stroke(); c.strokeStyle = 'rgba(190,60,20,0.75)'; c.lineWidth = 2.4; c.stroke(); c.strokeStyle = 'rgba(255,180,90,0.35)'; c.lineWidth = 0.8; c.stroke(); }
  for (let y = 0; y < pts.length - 1; y++) for (let x = 0; x < pts[0].length - 1; x++) { const q = slab(y, x), cx = q.reduce((a, p) => a + p[0], 0) / 4, cy = q.reduce((a, p) => a + p[1], 0) / 4;
    c.save(); c.translate(cx, cy); c.scale(0.92, 0.92); c.translate(-cx, -cy);
    c.beginPath(); q.forEach(([px, py], i) => i ? c.lineTo(px, py) : c.moveTo(px, py)); c.closePath();
    const sg = c.createLinearGradient(cx - 20, cy - 20, cx + 20, cy + 20); const l = 38 + R() * 18; sg.addColorStop(0, `rgb(${l + 22},${l},${l - 4})`); sg.addColorStop(1, `rgb(${l - 10},${l - 22},${l - 24})`);
    c.fillStyle = sg; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
    // little cracks and a highlight edge
    c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 1; c.beginPath(); c.moveTo(cx - 6, cy - 4); c.lineTo(cx + 2, cy + 2); c.lineTo(cx + 1, cy + 9); c.stroke();
    c.strokeStyle = 'rgba(255,200,170,0.18)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(q[0][0], q[0][1]); c.lineTo(q[1][0], q[1][1]); c.stroke();
    c.restore(); }
  // embers & ash
  for (let i = 0; i < 70; i++) { const x = R() * TW, y = R() * TH, r = 0.8 + R() * 1.8; c.fillStyle = R() < 0.6 ? 'rgba(255,170,60,0.85)' : 'rgba(200,190,180,0.35)'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
  // scorch marks + obsidian shards
  for (let i = 0; i < 10; i++) { const x = R() * TW, y = R() * TH, r = 14 + R() * 22, sg = c.createRadialGradient(x, y, 0, x, y, r); sg.addColorStop(0, 'rgba(0,0,0,0.45)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = sg; c.fillRect(x - r, y - r, r * 2, r * 2); }
  for (let i = 0; i < 14; i++) { const x = R() * TW, y = R() * TH, s = 4 + R() * 5, a = R() * 6;
    c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(0, -s); c.lineTo(s * 0.5, 0); c.lineTo(0, s * 0.6); c.lineTo(-s * 0.4, 0); c.closePath();
    c.fillStyle = '#1a1020'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1; c.stroke(); c.strokeStyle = 'rgba(180,140,255,0.6)'; c.beginPath(); c.moveTo(0, -s * 0.8); c.lineTo(s * 0.25, -s * 0.1); c.stroke(); c.restore(); }
}
function paintDesertFloor(c, R) {
  const g = c.createLinearGradient(0, 0, 0, TH); g.addColorStop(0, '#f0cf86'); g.addColorStop(0.5, '#e3b56a'); g.addColorStop(1, '#c48e4a');
  c.fillStyle = g; c.fillRect(-10, -10, TW + 20, TH + 20);
  // big soft dune shading
  for (let i = 0; i < 9; i++) { const y = R() * TH, x = R() * TW, r = 80 + R() * 120, sg = c.createRadialGradient(x, y, 0, x, y, r);
    sg.addColorStop(0, R() < 0.5 ? 'rgba(255,235,180,0.35)' : 'rgba(170,110,50,0.25)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = sg; c.fillRect(x - r, y - r, r * 2, r * 2); }
  // wind ripples
  c.lineCap = 'round';
  for (let i = 0; i < 55; i++) { const x = R() * TW, y = R() * TH, w = 30 + R() * 60, amp = 2 + R() * 3, ph = R() * 6;
    c.beginPath(); for (let k = 0; k <= 12; k++) { const px = x + (k / 12) * w, py = y + Math.sin(ph + k * 0.7) * amp; k ? c.lineTo(px, py) : c.moveTo(px, py); }
    c.strokeStyle = 'rgba(160,100,40,0.35)'; c.lineWidth = 1.6; c.stroke(); c.save(); c.translate(0, -1.5); c.strokeStyle = 'rgba(255,245,210,0.45)'; c.lineWidth = 1; c.stroke(); c.restore(); }
  // cracked dry patches
  for (let i = 0; i < 4; i++) { const x = R() * TW, y = R() * TH; c.strokeStyle = 'rgba(120,70,25,0.45)'; c.lineWidth = 1.2;
    for (let k = 0; k < 6; k++) { let px = x, py = y; c.beginPath(); c.moveTo(px, py); for (let j = 0; j < 4; j++) { px += (R() - 0.5) * 22; py += (R() - 0.5) * 22; c.lineTo(px, py); } c.stroke(); } }
  // pebbles
  for (let i = 0; i < 28; i++) { const x = R() * TW, y = R() * TH, r = 1.5 + R() * 3; c.fillStyle = R() < 0.5 ? '#a8784a' : '#d8b890'; c.strokeStyle = 'rgba(20,8,31,0.55)'; c.lineWidth = 1; c.beginPath(); c.ellipse(x, y, r, r * 0.7, 0, 0, 7); c.fill(); c.stroke(); }
  // little cacti
  for (let i = 0; i < 6; i++) { const x = 30 + R() * (TW - 60), y = 60 + R() * (TH - 160), h = 12 + R() * 8;
    c.save(); c.translate(x, y); c.fillStyle = 'rgba(0,0,0,0.22)'; c.beginPath(); c.ellipse(4, 2, 7, 2.5, 0, 0, 7); c.fill();
    const arm = (ax, ay, w, hh) => { c.beginPath(); c.moveTo(ax - w / 2, ay); c.lineTo(ax - w / 2, ay - hh + w / 2); c.arc(ax, ay - hh + w / 2, w / 2, Math.PI, 0); c.lineTo(ax + w / 2, ay); c.closePath(); c.fillStyle = '#5fa84a'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.5; c.stroke(); };
    arm(-5, -h * 0.35, 4, h * 0.35); arm(5, -h * 0.5, 4, h * 0.3); arm(0, 0, 6, h);
    c.strokeStyle = 'rgba(255,255,255,0.4)'; c.lineWidth = 1; c.beginPath(); c.moveTo(-1, -2); c.lineTo(-1, -h + 3); c.stroke();
    if (R() < 0.5) { c.fillStyle = '#ff8ad0'; c.beginPath(); c.arc(0, -h, 2, 0, 7); c.fill(); }
    c.restore(); }
  // bleached bones
  for (let i = 0; i < 5; i++) { const x = R() * TW, y = R() * TH, a = R() * 3;
    c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = '#fff3dc'; c.strokeStyle = INK; c.lineWidth = 1.2;
    c.beginPath(); c.rect(-6, -1.3, 12, 2.6); c.fill(); c.stroke();
    for (const sx of [-6, 6]) for (const sy of [-1.6, 1.6]) { c.beginPath(); c.arc(sx, sy, 1.8, 0, 7); c.fill(); c.stroke(); }
    c.restore(); }
}
// Static wall rails, by land: forest logs, volcanic stone with hot seams, sandstone.
function paintWalls(c, walls, R, zone) {
  const path = () => { c.beginPath(); for (const s of walls) { c.moveTo(s.ax, s.ay); c.lineTo(s.bx, s.by); } };
  const M = { lava: { base: '#3c3030', mid: '#5a4a46', grain: 'rgba(255,110,30,0.9)', hi: 'rgba(255,200,170,0.25)', dash: [2, 14] },
    desert: { base: '#b0703e', mid: '#dca066', grain: 'rgba(120,60,20,0.55)', hi: 'rgba(255,240,200,0.55)', dash: [6, 6] },
    jungle: { base: '#6a8a1e', mid: '#b4d24a', grain: 'rgba(40,70,10,0.9)', hi: 'rgba(240,255,190,0.5)', dash: [2, 22] },
    village: { base: '#6a4a2a', mid: '#a8784a', grain: 'rgba(50,25,10,0.7)', hi: 'rgba(255,230,190,0.35)', dash: [10, 4] },
    mountain: { base: '#52525c', mid: '#8a8a96', grain: 'rgba(30,30,40,0.6)', hi: 'rgba(240,240,255,0.4)', dash: [4, 10] },
    snow: { base: '#6b4423', mid: '#a06a35', grain: 'rgba(60,30,10,0.6)', hi: 'rgba(255,255,255,0.95)', dash: [3, 9] },
    ruins: { base: '#6a6452', mid: '#a49c80', grain: 'rgba(40,36,24,0.6)', hi: 'rgba(255,250,220,0.35)', dash: [12, 3] },
    coast: { base: '#7a6a58', mid: '#bcae90', grain: 'rgba(60,50,40,0.6)', hi: 'rgba(235,255,255,0.5)', dash: [8, 5] } }[zone];
  c.lineCap = 'round'; c.lineJoin = 'round';
  path(); c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 18; c.save(); c.translate(3, 4); c.stroke(); c.restore();
  path(); c.strokeStyle = INK; c.lineWidth = 15; c.stroke();
  path(); c.strokeStyle = M.base; c.lineWidth = 10; c.stroke();
  path(); c.strokeStyle = M.mid; c.lineWidth = 5; c.stroke();
  path(); c.strokeStyle = M.grain; c.lineWidth = zone === 'lava' ? 2 : 1.5; c.setLineDash(M.dash); c.stroke(); c.setLineDash([]);
  path(); c.strokeStyle = M.hi; c.lineWidth = zone === 'snow' ? 4 : 1.5; c.save(); c.translate(-1, -3); c.stroke(); c.restore();
  // studs along the rails: glowing rivets (lava) or carved sandstone blocks (desert)
  for (const s of walls) { const L = Math.hypot(s.bx - s.ax, s.by - s.ay); if (R() > Math.min(0.6, L / 70)) continue;
    const tt = R(), x = s.ax + (s.bx - s.ax) * tt, y = s.ay + (s.by - s.ay) * tt;
    if (zone === 'lava') { const gg = c.createRadialGradient(x, y, 0, x, y, 9); gg.addColorStop(0, 'rgba(255,150,40,0.7)'); gg.addColorStop(1, 'rgba(255,80,0,0)'); c.fillStyle = gg; c.fillRect(x - 9, y - 9, 18, 18);
      c.fillStyle = '#ffb040'; c.beginPath(); c.arc(x, y, 2.6, 0, 7); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.2; c.stroke(); }
    else if (zone === 'desert') { c.fillStyle = '#e8b878'; c.strokeStyle = INK; c.lineWidth = 1.3; c.beginPath(); c.rect(x - 4, y - 4, 8, 8); c.fill(); c.stroke(); c.fillStyle = 'rgba(255,250,230,0.6)'; c.fillRect(x - 3, y - 3, 6, 1.5); }
    else if (zone === 'jungle') { for (const a of [-0.6, 0.5]) { c.save(); c.translate(x, y); c.rotate(a + R()); c.beginPath(); c.ellipse(7, 0, 8, 3.5, 0, 0, 7); c.fillStyle = '#5fbf3a'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.2; c.stroke(); c.restore(); } }
    else if (zone === 'village') { c.fillStyle = '#4a4a52'; c.strokeStyle = INK; c.lineWidth = 1.2; c.beginPath(); c.arc(x, y, 2.8, 0, 7); c.fill(); c.stroke(); c.fillStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); c.arc(x - 0.8, y - 0.8, 0.9, 0, 7); c.fill(); }
    else if (zone === 'snow') { c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 1.2; c.beginPath(); c.ellipse(x, y - 4, 7, 3.5, 0, Math.PI, 0); c.closePath(); c.fill(); c.stroke(); }
    else { c.fillStyle = zone === 'ruins' ? '#5fae3a' : '#7a7a84'; c.strokeStyle = INK; c.lineWidth = 1.2; for (let k = 0; k < 2; k++) { c.beginPath(); c.arc(x + k * 4 - 2, y - 2, 3, 0, 7); c.fill(); c.stroke(); } } }
}

function shade(hex) { let h = hex.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); const f = v => Math.round(v * 0.45); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }
// ===== Dungeon Plunge — pinball table runtime =====
const TW = 480, BR = 9; let TH = 840, EXT = 0; // layout extend: N makes the table N taller: the flippers, slings, plunger and drain all move N down (EXT), the top stays put

function segClosest(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  let t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return [ax + dx * t, ay + dy * t, t];
}
function fmt(n) { n = Math.round(n); return n >= 1e7 ? (n / 1e6).toFixed(1) + 'M' : n.toLocaleString(); }

// Tilted cabinet view (desktop): the floor is drawn flat, then warped row by row so it leans back; monsters, the ball and
// pop-up text are drawn upright on top at their projected spots, so they stand up and stay crisp instead of lying flat.
const TILT = { a: 24 * Math.PI / 180, f: 1.33 * TH, top: 46 }; // lean angle, viewer distance, room above the far edge for standing monsters
const TILT_ON = false; // user, 2026-12-10: the 2D game stays a plain overhead view; the leaning look belongs to the pixel (isometric) art. Code kept for reference.
const TILT_OFF_MQ = '(max-width: 760px), (orientation: portrait)'; // phone layout keeps the flat table

class Ball {
  constructor(x, y) { this.x = x; this.y = y; this.vx = 0; this.vy = 0; this.charged = 0; this.captured = 0; this.frozen = 0; this.still = 0; this.auto = -1; }
  inLane() { return this.x > 425; }
}

class PinTable {
  constructor(run, node, onEnd) {
    this.run = run; this.s = run.stats; this.node = node; this.onEnd = onEnd;
    this.L = LAYOUTS[node.layout]; this.Z = ZONES[node.zone] || ZONES.arcade; EXT = feat('tallTables') && this.L.extend || 0; TH = 840 + EXT;
    this.target = node.target;
    this.chapters = (node.chapters || [{ kind: 'score', n: node.target, label: 'Amass ' + fmt(node.target) + ' points of Glory', icon: '★' }]).map(c => Object.assign({}, c, { got: 0 }));
    this.side = node.side ? Object.assign({}, node.side, { got: 0, done: false }) : null;
    this.sigil = node.sigil && !node.sigilDone ? Object.assign({}, node.sigil, { got: 0, done: false }) : null;
    this.wiz = null;
    if (node.type === 'boss' && run && !node.lab) { const got = run.sigils || 0, need = run.wizNeed || WIZ_NEED; // cash the act's sigils in
      if (got >= need) { this.wiz = { t: WIZ_T, max: WIZ_T, full: true }; run.wizNeed = Math.min(WIZ_MAX, need + WIZ_STEP); run.wizards = (run.wizards || 0) + 1; }
      else if (got > 0) this.wiz = { t: WIZ_SPARK * got, max: WIZ_SPARK * got, full: false };
      run.sigils = 0; }
    this.chapter = 0; this.wonScore = 0; this.cashing = 0; this.lingerRate = 1; this.lingerT = 0; this.quickUsed = false;
    this.sel = 0; this.focusT = 0; this.focusCd = 0; [this.focusSlow, this.focusDur] = FOCUS_BY_ACT[node.act || 1] || FOCUS_BY_ACT[3];
    this.score = 0; this.tableMult = 0; this.reserve = this.s.balls; this.extraDrainDmg = 0;
    this.proving = (node.floor || 0) < PROVING_GROUNDS; this.sealed = (node.act || 1) <= SEALED_ACTS;
    this.balls = []; this.goldEarned = 0; this.kickCharges = 0;
    this.kickL = { enabled: true, flash: 0 }; this.kickR = { enabled: false, flash: 0 }; this.kickC = { enabled: false, flash: 0 }; // kickC: center-drain kickback (Twin Springs in sealed acts)
    this.counters = {}; this.flags = {}; this.buffs = {}; this.floats = []; this.banners = []; this.zaps = [];
    this.hitStop = 0; this.kills = { n: 0, t: -9, best: 0 }; this.lust = 0; this.corpses = []; this.callout = null; this.pxKick = 0; // the kill feel: freeze frames, streaks, flung bodies, Bloodlust
    this.time = 0; this.tilt = 0; this.tilted = false; this.combo = 0; this.comboT = 0;
    this.won = false; this.over = false; this.lastFired = false;
    this.gravity = 1000; this.flipPower = this.s.flipPower; this.kickPower = 1500;
    this.ballSaveTime = this.s.noSave ? 0 : this.s.ballSave; this.saveUntil = 0; this.saveArmed = false;
    this.locks = 0; this.lockNeed = this.s.lockNeed ?? LOCKS_NEED; // multiball progress
    this.magnet = false; this.siren = false; this.flipLen = 62; this.ptype = (this.run.paddleType) || null;
    if (this.ptype === 'long') { this.flipLen = 74; this.flipPower *= 0.85; } else if (this.ptype === 'gilded') this.flipLen = 55; this.hazardScale = 1; this.slickMud = false;
    this.enemies = []; this.dying = []; this.bumpSparks = []; this.bumpRings = []; this.mudFx = []; this.mudAir = []; this.mudSplats = []; this.mudRings = []; this.dmgFloats = []; this.blood = []; this.splats = []; this.slowHeavy = false; this.dmgMult = 1; this.shots = []; this.enemyRate = 1; this.enemyHp = 1; this.enemyT = 4 + 4 * Math.max(0, 1 - (node.floor || 0) / 12); this.enemyKills = 0;
    this.reflect = false; this.dmgTaken = 1; this.drainHeals = 0; this.enemyDmg = 3 + (node.floor || 0) * 0.7;
    this.elem = { chain: 0, burn: false, poison: false, frost: false };
    this.abilityCd = 0; this.wind = 0;
    // Perfect Start (skill shot). First ball of the table: a golf-style 3-press meter (start, set power, stop it in the gold zone as it swings back).
    // Every later ball: hold the plunger and release it inside the narrow gold band. (lane/orbit kinds only if a node asks for them.)
    { this.skill = { kind: node.skill || 'power', lane: 0, band: 0.6, armed: 0, perfects: 0 };
      this.golf = { done: this.skill.kind !== 'power' || (node.type === 'table' && (node.floor || 0) < SIMPLE_FLOORS), phase: 0, pos: 0, power: 0 }; } // simple tables: the plain hold-and-let-go Perfect Start
    this.plunge = { held: false, charge: 0 };
    // HP: floor 0 dies to any hit; by late Act 1 a moderate hit needs two, a fast one still one-shots.
    this.enemyHp = Math.round(4 + 0.8 * (node.floor || 0));
    if (node.type === 'elite') this.enemyHp = Math.round(this.enemyHp * 1.8);
    if (node.type === 'boss') { this.enemyHp = Math.round(this.enemyHp * 1.8); this.enemyRate *= 1.3; }
    this.relics = run.relics.map(id => RELICS[id]).filter(Boolean);
    (node.mods || []).forEach(m => MODS[m] && MODS[m].apply(this));
    this.build();
    this.level = 0; this.screenN = 0; this.screenFade = 0; { const ns = PinTable.stackCount(node); if (node.dunMap) this.dunSetup(); else if (ns > 1) this.stackSetup(ns); } // dunMap: the act-end dungeon (js/dunplay.js)
    this.themeSetup(); if (node.bossKind === 'glutton' && !this.dun) this.gluttonSetup(); // in a dungeon the boss waits in its lair
    if (this.screens && !this.dun) this.screens[0].hatch = this.hatchSpot();
    if (this.screens && node.theme === 'defend') { this.swapScreen(this.screens.length - 1); this.screenFade = 0; }
    this.spellSetup(); /* side quest letters onto table parts */
    // Defend starts at the outer defences, on top
    this.fire('onTableStart');
    this.newBall();
  }

  // ---------- helpers used by relics/potions ----------
  fire(name, ...args) { let ret; for (const r of this.relics) if (r[name]) { const v = r[name](this, ...args); if (v) ret = v; } return ret; }
  count(k) { return (this.counters[k] = (this.counters[k] || 0) + 1); }
  req(n) { return Math.max(1, Math.round(n * this.s.multReq)); }
  isLast() { return this.reserve <= 0 && this.balls.length === 1; }
  multTotal() { const m = this.s.mult + this.tableMult; if (!(this.peakMult >= m)) this.peakMult = m; if (!(this.peakBalls >= this.balls.length)) this.peakBalls = this.balls.length; return m; }
  addMult(x, label) { this.tableMult += x; this.float('+' + x + ' MULT' + (label ? ' ' + label : ''), 222, 520, '#f4c'); }
  // mud bits fly in a real arc (z = height above the table) and leave a splat where they land
  mudSpray(x, y, n, o = {}) {
    for (let i = 0; i < n; i++) {
      const a = o.dir !== undefined ? o.dir + (Math.random() - 0.5) * (o.spread || 1.2) : Math.random() * 6.283, v = (o.speed || 160) * (0.4 + Math.random() * 0.8);
      this.mudAir.push({ x, y, z: 4, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: (o.up || 260) * (0.6 + Math.random() * 0.7), s: (o.size || 2.2) * (0.7 + Math.random() * 0.6), chunk: !!o.chunk, spin: Math.random() * 6, vs: (Math.random() - 0.5) * 18, col: o.col, dark: Math.random() < 0.5, splat: o.splat !== false });
    }
    if (this.mudAir.length > 160) this.mudAir.splice(0, this.mudAir.length - 160);
  }
  // bumper hit flair: the cap bounces (squash and wobble), a starburst pops where the ball struck, sparks spray out of that side,
  // and a ring of light rolls out across the table. Harder hits throw more and faster sparks.
  bumperFx(c, nx, ny, sp) {
    c.pop = 0.4; c.hx = nx; c.hy = ny; c.star = 0.14;
    const px = c.x + nx * c.r, py = c.y + ny * c.r, base = Math.atan2(ny, nx), n = 7 + Math.min(8, Math.floor(sp / 150)), cols = ['#fff', '#fff3a0', this.Z.accent || '#fd3', this.Z.color || '#fa3'];
    for (let i = 0; i < n; i++) { const a = base + (Math.random() - 0.5) * 2.4, v = (180 + Math.random() * 320) * (0.7 + Math.min(0.8, sp / 1400)), life = 0.25 + Math.random() * 0.3;
      this.bumpSparks.push({ x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, max: life, col: cols[i % cols.length], w: 1.5 + Math.random() * 1.5 }); }
    if (this.bumpSparks.length > 220) this.bumpSparks.splice(0, this.bumpSparks.length - 220);
    this.bumpRings.push({ x: c.x, y: c.y, r: c.r, life: 0.32, col: this.Z.accent || '#fd3' }); if (this.bumpRings.length > 12) this.bumpRings.shift();
  }
  muddy(b) { // every pass through a patch cakes the ball back to full, however clean it had got
    const was = b.mud || 0; if (was >= MUD_LEVELS) return;
    b.mud = MUD_LEVELS; b.mudPop = 0.35;
    this.mudSpray(b.x, b.y, was ? 6 : 14, { speed: 120, up: 300, size: 2.4 }); // goop thrown up out of the bog
    this.mudRings.push({ x: b.x, y: b.y, life: 0.5 }); // ripple across the bog
    this.float(was ? 'RE-MUDDED' : 'MUDDY!', b.x, b.y - 22, '#c9a36a');
  }
  unmud(b) { // only a swinging flipper hit calls this: the ball rockets off and the mud's own momentum tears a chunk loose behind it
    b.mud--; b.mudCd = 0.25; b.mudHit = 0.25;
    const back = Math.atan2(-b.vy, -b.vx);
    this.mudSpray(b.x, b.y, 2, { dir: back, spread: 1.4, speed: 200, up: 220, size: 4.2, chunk: true });
    this.mudSpray(b.x, b.y, 6, { dir: back, spread: 2, speed: 240, up: 260, size: 1.8 });
    if (b.mud > 0) this.float('MUD ' + b.mud + '/' + MUD_LEVELS, b.x, b.y - 22, '#c9a36a');
    else { this.mudSpray(b.x, b.y, 12, { speed: 200, up: 320, size: 2 }); this.mudSpray(b.x, b.y, 8, { speed: 150, up: 260, size: 1.6, col: '#fff6c8', splat: false }); this.float('CLEAN!', b.x, b.y - 22, '#fff'); }
  }
  addKick(n, label) { this.kickCharges += n; this.float('+' + n + ' KICK' + (label ? ' ' + label : ''), 222, 560, '#7f7'); }
  addGold(n) { if (this.buffs.appraise > 0) n *= 2; this.goldEarned += n; this.float('+' + Math.round(n * (this.s.goldMult || 1)) + 'g', 222, 600, '#fd3'); } // banked unmultiplied; Gold Mult is applied once to the whole payout (the float shows what it will be worth)
  buff(k, t) { this.buffs[k] = Math.max(this.buffs[k] || 0, t); this.banner({ golden: 'GOLDEN ×2', frenzy: 'FRENZY ×10!!', appraise: 'APPRAISE ×2 GOLD', bless: 'BENEDICTION', juice: 'BUMPER JUICE', slow: 'SLOW-MO', overdrive: 'OVERDRIVE ×3' }[k] || k); }
  float(text, x, y, color) { this.floats.push({ text, x, y, life: 1.1, color: color || '#fff' }); if (this.floats.length > 40) this.floats.shift(); }
  banner(text) { this.banners.push({ text, life: 1.8 }); }
  freeze(t) { for (const b of this.balls) if (!b.inLane()) { b.frozen = t; b.vx = 0; b.vy = 0; } this.banner('FREEZE'); }
  updraft() { for (const b of this.balls) if (!b.inLane()) { b.frozen = 0; b.vy = -1500; b.vx *= 0.3; } this.banner('UPDRAFT'); }
  addLock(x, y, b) { // a lock shot: enough of them release multiball. No locking while multiball is already going.
    if (this.balls.length > 1) return;
    this.locks++; this.float('🔒 LOCK ' + this.locks + '/' + this.lockNeed, x, y, '#7cf');
    if (this.locks >= this.lockNeed) { this.locks = 0; this.lockNeed += 2; this.startMultiball(); }
  }
  startMultiball() {
    const n = this.s.mbBalls ?? MB_BALLS; for (let i = 0; i < n; i++) { const nb = this.addBallToLane(true); nb.auto = 0.4 + i * 0.6; }
    this.saveUntil = Math.max(this.saveUntil, this.time + MB_SAVE); this.banner('MULTIBALL!'); this.shake = Math.max(this.shake, 0.3); this.sfx('multiball', 0.8); this.fire('onMultiball');
  }
  spawnBall() { this.addBallToLane(true); this.banner('MULTIBALL!'); }

  // ---------- geometry ----------
  build() {
    const W = this.walls = [], C = this.circles = [];
    const seg = (ax, ay, bx, by, o = {}) => { const s = Object.assign({ ax, ay, bx, by, kind: 'wall', e: 0.4, flash: 0, cool: 0 }, o); W.push(s); return s; };
    const poly = (pts, o) => { for (let i = 0; i < pts.length - 1; i++) seg(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], o); };
    const DR = this.dun ? this.dunDoors() : {}, [dy0, dy1] = typeof DUN_DOOR !== 'undefined' ? DUN_DOOR : [0, 0], jamb = (x, y) => C.push({ x, y, r: 4, kind: 'post', flash: 0, cool: 0 }); // dungeon side doors: a gap in the wall (js/dunplay.js)
    if (DR.L) { seg(20, TH + 40, 20, dy1); seg(20, dy0, 20, 240); jamb(20, dy0); jamb(20, dy1); } else seg(20, TH + 40, 20, 240);
    const arc = []; for (let i = 0; i <= 40; i++) { const t = Math.PI + Math.PI * i / 40; arc.push([240 + 220 * Math.cos(t), 240 + 220 * Math.sin(t)]); }
    poly(arc);
    if (DR.R) { seg(460, 240, 460, dy0); seg(460, dy1, 460, TH + 40); seg(425, TH + 40, 425, dy1); seg(425, dy0, 425, 258); jamb(425, dy0); jamb(425, dy1); } // the right door crosses the shooter lane
    else { seg(460, 240, 460, TH + 40); seg(425, TH + 40, 425, 258); }
    seg(425, 800 + EXT, 460, 800 + EXT);
    const gate = seg(425, 258, 460, 224, { oneWay: true, kind: 'gate' });
    { const dx = gate.bx - gate.ax, dy = gate.by - gate.ay, l = Math.hypot(dx, dy); gate.nx = dy / l; gate.ny = -dx / l; if (gate.ny > 0) { gate.nx *= -1; gate.ny *= -1; } }
    const m = x => 445 - x, D = this.low = (this.L.low || 0) + EXT; // layout low: N moves the flippers, slings and inlanes N units down the table, for more playfield
    this.inlanes = [];
    for (const side of [1, -1]) {
      const X = x => side === 1 ? x : m(x);
      this.inlanes.push({ x: X(75), y: 592 + D, kind: 'inlane', cool: 0 }); // rollover in the inlane (the channel between the outlane wall and the sling that feeds the flipper)
      poly([[X(60), 555 + D], [X(60), 640 + D], [X(157), 706 + D]]); // ends over the pivot cap so the ball can't perch on it
      seg(X(60), 640 + D, X(60), TH + 40);
      seg(X(90), 560 + D, X(90), 632 + D); seg(X(90), 632 + D, X(132), 660 + D);
      seg(X(90), 560 + D, X(132), 660 + D, { kind: 'sling', e: 0.5 });
    }
    if (this.sealed) { seg(20, 512 + D, 61, 553 + D, { kind: 'seal', e: 0.3 }); seg(425, 512 + D, 384, 553 + D, { kind: 'seal', e: 0.3 }); } // slanted so balls roll off into the inlanes
    const L = this.L;
    for (const [x, y, r] of L.bumpers || []) C.push({ x, y, r, kind: 'bumper', flash: 0, cool: 0 });
    for (const w of L.walls || []) poly(w);
    if (L.plateauExit) { const [[ax, ay], [bx, by]] = L.plateauExit, g = seg(ax, ay, bx, by, { oneWay: true, kind: 'gate' }), l = Math.hypot(bx - ax, by - ay); g.nx = (by - ay) / l; g.ny = -(bx - ax) / l; if (g.ny < 0) { g.nx *= -1; g.ny *= -1; } } // the plateau's way out lets the ball down but blocks it coming up from below (normal points down, away from the plateau)
    this.banks = [];
    for (const d of L.drops || []) {
      const bank = { targets: [], reset: 0 };
      for (let i = 0; i < d.n; i++) {
        const t0 = i / d.n + 0.03, t1 = (i + 1) / d.n - 0.03;
        const lx = t => d.a[0] + (d.b[0] - d.a[0]) * t, ly = t => d.a[1] + (d.b[1] - d.a[1]) * t;
        bank.targets.push(seg(lx(t0), ly(t0), lx(t1), ly(t1), { kind: 'drop', alive: true, bank, e: 0.3 }));
      }
      this.banks.push(bank);
    }
    for (const [[ax, ay], [bx, by]] of L.standups || []) seg(ax, ay, bx, by, { kind: 'standup', e: 0.5 });
    this.lanes = (L.lanes || []).map(x => ({ x, y: 100, lit: false, cool: 0 }));
    const guides = new Set(); this.lanes.forEach(l => { guides.add(l.x - 25); guides.add(l.x + 25); });
    guides.forEach(gx => { seg(gx, 80, gx, 118); C.push({ x: gx, y: 80, r: 3, kind: 'post', flash: 0, cool: 0 }); });
    this.spinners = (L.spinners || []).map(([x, y, w]) => ({ x, y, w, ang: 0, av: 0, acc: 0, burst: 0, showT: 0, flash: 0 })); this.whirls = []; this.spinCharge = 0;
    this.saucers = (L.saucers || []).map(([x, y, kx, ky]) => ({ x, y, cool: 0, kick: kx === undefined ? null : [kx, ky] })); // [x, y] or [x, y, vx, vy]: how it throws the ball back out (default: down, any direction)
    this.hazards = this.Z.hazard && this.Z.hazard !== 'wind' ? (L.hazards || []).map(([x, y, r]) => ({ x, y, r, phase: Math.random() * 6 })) : [];
    this.flippers = [{ px: 150, py: 712 + this.low, side: 1, a: 0.52, prev: 0.52, pressed: false }, { px: 295, py: 712 + this.low, side: -1, a: 0.52, prev: 0.52, pressed: false }];
    for (const [px, py, side] of this.L.upper || []) this.flippers.push({ px, py, side, a: 0.52, prev: 0.52, pressed: false, up: true }); // layout upper: [[x, y, side]] extra flippers up the table (side 1 = left button, points right)
    this.orbit = { x: 240, y: 34, cool: 0 };
    this.buildRamps();
  }
  // Catmull-Rom spline through control points, sampled every ~10 units: lets a ramp be laid out with a few points
  static spline(ctrl) {
    const P = ctrl, out = [P[0].slice()];
    for (let i = 0; i < P.length - 1; i++) {
      const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)], n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 10));
      for (let k = 1; k <= n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t, f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]); }
    }
    return out;
  }
  // ramps: a raised track over the table. Enter the mouth moving up it; too slow and the ball rolls back out.
  // A layout ramp is { ctrl: [[x,y]...] (spline) or path: [[x,y]...] (straight pieces), apex?, h?, up?, stands?: [fractions] }.
  // The old in-battle Ramp Editor could override a layout's ramps on this browser (localStorage 'dc-ramps:<layout>') and rebuild live.
  buildRamps(over) {
    this.walls = this.walls.filter(w => w.kind !== 'rampRail'); this.circles = this.circles.filter(c => c.kind !== 'stand');
    let defs = over || this.L.ramps || []; if (!over) try { const o = localStorage.getItem('dc-ramps:' + (this.layoutKey || this.node.layout)); if (o) defs = JSON.parse(o); } catch (e) { }
    this.rampDefs = defs; // the full list: the Ramp Editor edits and saves this, so it is never trimmed
    if (!over && this.node.floor != null && !this.node.allRamps && !(this.node.lab && !feat('rampGating'))) { const f = this.node.floor; defs = defs.slice(0, f >= RAMPS_FROM[1] ? defs.length : f >= RAMPS_FROM[0] ? 1 : 0); } // early tables stay plain (Test Lab and the trials show every ramp)
    this.ramps = defs.map(rd => {
      const pts = rd.ctrl ? PinTable.spline(rd.ctrl) : rd.path, cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      let apexI = rd.apex; if (rd.ctrl || apexI == null) { apexI = 0; pts.forEach((q, i) => { if (q[1] < pts[apexI][1]) apexI = i; }); } // apex = the highest point up the table
      const [x0, y0] = pts[0], [x1, y1] = pts[Math.min(2, pts.length - 1)], l = Math.hypot(x1 - x0, y1 - y0), dx = (x1 - x0) / l, dy = (y1 - y0) / l;
      const rp = { def: rd, pts, cum, len: cum[cum.length - 1], apexS: cum[apexI], dx, dy, flash: 0, cool: 0, up: (rd.up || 1500) * (rd.wire ? 0.75 : 1), down: rd.down || 700,
        h: rd.flat ? 1 : rd.h || 38, element: rd.element || (this.node.zone === 'mountain' ? 'volt' : null) }; // mountain ramps run past storm rods: they charge the ball
      // the mouth: a funnel of two walls, wide at the bottom (34 each side, 56 back) and narrowing to the 22-wide entrance
      // flat: true = a floor lane, not raised: walls both sides along its whole curve (nothing can drop in from the side), flared at the mouth into a point so no ball can rest on a wall end; the ride still carries the ball along it
      // block: true (with carve: N) = the lane is a hallway cut through a solid block of table: the block's outer edges are walls too, so nothing gets on top of it, and the lane's own walls are its cut faces (drawn as the block, not as rails)
      if (rd.flat) { const W = rd.width || 15, CC = [].concat(rd.carve || 0), C = Math.max(...CC), Co = CC[0], Ci = CC[CC.length - 1], blk = !!(rd.block && C), off = (d, k) => pts.map((q, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [q[0] - (b[1] - a[1]) / l * d * k, q[1] + (b[0] - a[0]) / l * d * k]; });
        const cl = p => [Math.max(14, Math.min(431, p[0])), Math.max(14, p[1])], wl = (p, q) => this.walls.push({ ax: p[0], ay: p[1], bx: q[0], by: q[1], kind: 'rampRail', e: 0.35, flash: 0, cool: 0, carved: blk }), N = pts.length - 1;
        const m = Math.max(1, cum.findIndex(c => c >= C * 1.3)), mE = Math.max(m + 1, cum.findIndex(c => c >= cum[N] - C * 1.3)); // the block tapers to the lane at both ends: its end faces slope, so no corner can hold a ball
        rp.block = blk ? [off(W + Co, -1).map(cl).slice(m, mE + 1), off(W + Ci, 1).map(cl).slice(m, mE + 1)] : null; // carve: N, or [outer side, inner side] if (blk) rp.blockEnds = [0, N];
        for (const k of [-1, 1]) { const S = off(W, k); for (let i = 1; i <= N; i++) wl(S[i - 1], S[i]);
          if (blk) { const B = rp.block[k < 0 ? 0 : 1], E = B.length - 1; for (let i = 1; i <= E; i++) wl(B[i - 1], B[i]); wl(B[0], S[0]); wl(S[N], B[E]); }
          else { const nx = (S[0][0] - x0) / W, ny = (S[0][1] - y0) / W; wl([S[0][0] + nx * 12 - dx * 16, S[0][1] + ny * 12 - dy * 16], S[0]); } } }
      rp.funnel = rd.funnel === false || rd.flat ? null : [-1, 1].map(k => { const ax = x0 - dx * 56 - dy * 34 * k, ay = y0 - dy * 56 + dx * 34 * k, bx = x0 + dx * 6 - dy * 23 * k, by = y0 + dy * 6 + dx * 23 * k;
        this.walls.push({ ax, ay, bx, by, kind: 'rampRail', e: 0.35, flash: 0, cool: 0 }); return [ax, ay, bx, by]; });
      // stands: a few posts holding the ramp up. Where each meets the floor it is a small bouncy post the ball can hit.
      rp.stands = (rd.flat ? [] : rd.stands || [0.2, 0.55, 0.82]).map(f => {
        const q = this.rampPoint(rp, rp.len * f), z = this.rampZ(rp, rp.len * f), c = { x: q.x + z * 0.9, y: q.y + z * 1.25, r: 7, kind: 'stand', flash: 0, cool: 0, top: [q.x, q.y] };
        this.circles.push(c); return c; });
      if (rd.split && rd.ctrl) { // split ramp: a gate at ctrl[fork] sends each ball down the other branch from the last one
        const route = p => { const c = [0]; for (let i = 1; i < p.length; i++) c.push(c[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
          return { def: rd, pts: p, cum: c, len: c[c.length - 1], apexS: rp.apexS, h: rp.h }; };
        const fk = rd.fork == null ? rd.ctrl.length - 3 : rd.fork, B = route(PinTable.spline(rd.ctrl.slice(0, fk + 1).concat(rd.split)));
        rp.routes = [{ pts: rp.pts, cum: rp.cum, len: rp.len, apexS: rp.apexS }, { pts: B.pts, cum: B.cum, len: B.len, apexS: rp.apexS }]; rp.gate = 0;
        rp.forkS = rp.cum[rp.pts.findIndex((q, i) => i > 0 && (!B.pts[i] || Math.hypot(q[0] - B.pts[i][0], q[1] - B.pts[i][1]) > 1)) - 1] || rp.apexS;
        for (const fr of rd.splitStands || [0.85]) { const q = this.rampPoint(B, B.len * fr), z = this.rampZ(B, B.len * fr), c = { x: q.x + z * 0.9, y: q.y + z * 1.25, r: 7, kind: 'stand', flash: 0, cool: 0, top: [q.x, q.y] };
          this.circles.push(c); rp.stands.push(c); } }
      return rp;
    });
  }
  rampZ(rp, s) { // height above the floor: climbs to full height at the apex, then eases down toward the exit, which drops into the inlane
    if (s <= 0 || rp.def.flat) return 0; if (s <= rp.apexS) return rp.h * Math.sin(Math.PI / 2 * s / rp.apexS);
    return rp.h * (1 - (1 - (rp.def.endZ ?? 0.3)) * Math.min(1, (s - rp.apexS) / (rp.len - rp.apexS))); // endZ: share of the height left at the exit (a ramp into a raised area keeps more)
  }
  rampPoint(rp, s) { // position and direction at distance s along a ramp
    let i = 1; while (i < rp.cum.length - 1 && rp.cum[i] < s) i++;
    const [ax, ay] = rp.pts[i - 1], [bx, by] = rp.pts[i], L = rp.cum[i] - rp.cum[i - 1] || 1, t = Math.max(0, Math.min(1, (s - rp.cum[i - 1]) / L));
    return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t, dx: (bx - ax) / L, dy: (by - ay) / L };
  }
  rideRamp(b, dt) {
    const R = b.ramp, rp = R.rp;
    if (R.s < rp.apexS) R.v -= rp.up * dt; // climbing slows it; past zero it rolls back down and out
    else R.v = Math.min(1500, R.v + rp.down * dt);
    R.s += R.v * dt; this.rampHits(b, R);
    if (R.s <= 0) { // fell back out of the mouth
      const p = this.rampPoint(rp, 0), sp = Math.max(150, -R.v); b.ramp = null; b.z = 0;
      b.x = p.x - p.dx * 4; b.y = p.y - p.dy * 4; b.vx = -p.dx * sp; b.vy = -p.dy * sp;
      this.float('so close…', p.x, p.y + 20, 'rgba(255,255,255,0.6)'); return;
    }
    if (R.s >= rp.len) { // made it: drop off the end into the inlane
      const p = this.rampPoint(rp, rp.len); b.ramp = null; b.z = 0; b.x = p.x; b.y = p.y; b.vx = p.dx * R.v * 0.6; b.vy = Math.max(200, p.dy * R.v * 0.6); if (rp.def.through) { b.vx = p.dx * R.v * 0.8; b.vy = p.dy * R.v * 0.8; } /* through: true = a hallway the ball rolls out of the way it points, instead of being dropped back down it */ if (rp.def.stop) { b.vx = 0; b.vy = 0; b.frozen = 0.3; } // stop: true = the end catches the ball, a beat, then it drops straight into the lane below
      rp.flash = 0.8;
      if (rp.routes) { rp.gate ^= 1; if (!this.balls.some(o => o !== b && o.ramp && o.ramp.rp === rp)) Object.assign(rp, rp.routes[rp.gate]); this.float(rp.gate ? 'GATE ⇢' : '⇠ GATE', p.x, p.y - 30, '#9ef'); }
      const combo = this.time - (this.lastRamp || -99) < 6 ? (this.rampCombo || 1) + 1 : 1; this.rampCombo = combo; this.lastRamp = this.time;
      this.banner(combo > 1 ? 'RAMP COMBO ×' + combo : 'RAMP!');
      this.hit('ramp', (this.s.ramp || 2500) * combo, p.x + 40, p.y - 20, b); this.addLock(p.x + 40, p.y - 44, b);
      if (rp.element === 'volt') { b.volt = VOLT_HITS; b.voltPop = 0.5; this.float('⚡ CHARGED ×' + VOLT_HITS, p.x + 50, p.y + 10, '#8cf'); }
      return;
    }
    const p = this.rampPoint(rp, R.s); b.x = p.x; b.y = p.y; b.vx = p.dx * R.v; b.vy = p.dy * R.v; b.z = this.rampZ(rp, R.s);
  }

  // ---------- ball lifecycle ----------
  addBallToLane(auto) { const b = new Ball(442, 785 + EXT); if (auto) b.auto = 0.5; this.balls.push(b);
    const types = this.run.ballTypes || []; if (types.length) { b.type = types[(this.ballN = (this.ballN || 0) + 1, this.ballN - 1) % types.length]; if (b.type === 'ghost') b.phase = 1; this.float(BALL_TYPES[b.type].name.toUpperCase(), 442, 740, BALL_TYPES[b.type].color); } // ball types take turns
    return b; }
  // ---------- stacked tables: several screens, one above the other ----------
  static stackCount(n) { if (n.screens) return n.screens; if (n.type === 'boss' || n.lab || n.floor == null || !STACK_THEMES.includes(n.theme)) return 1;
    return 1 + STACK_FROM.filter(f => n.floor >= f).length; }
  stackSetup(n) { const pool = (ZONE_LAYOUTS[this.node.zone] || Object.keys(LAYOUTS)).filter(k => LAYOUTS[k] && k !== 'arena');
    this.screens = [{ key: this.node.layout, climb: 0, open: false }]; this.layoutKey = this.node.layout;
    for (let i = 1; i < n; i++) { const prev = this.screens[i - 1].key, opts = pool.filter(k => k !== prev); const want = (this.node.stackKeys || [])[i]; this.screens.push({ key: want && LAYOUTS[want] ? want : opts[Math.floor(Math.random() * opts.length)] || prev, climb: 0, open: false }); } // stackKeys: the Test Lab picks the table on each level (empty = random, as in a run)
    const TS = THEME_SCREENS[this.node.theme] || THEME_SCREENS.none, down = this.node.theme === 'defend'; this.screens.forEach((S, i) => { const j = down ? n - 1 - i : i, k = j === n - 1 ? 3 : j; S.name = TS.names[k]; S.land = TS.lands[k]; }); }
  hatchSpot() { if (this.node.theme === 'defend') return null; /* Defend has no way up: you can only be pushed back */ const s = this.freeSpot(222, 150, 16, 160) || [222, 150]; return { x: s[0], y: s[1] }; }
  stackCharge(a, gate) { const S = this.screens[this.level]; if (this.level >= this.screens.length - 1 || S.open) return;
    if (this.node.theme === 'siege' && !gate || !S.hatch) return; // a siege climbs by breaking through, not by hits; Defend has no way up
    S.climb += a; if (S.climb >= CLIMB_NEED) { S.open = true; this.banner(gate ? 'BROKEN THROUGH! THE WAY UP IS OPEN ↑' : 'THE TRAPDOOR OPENS ↑'); this.bumpRings.push({ x: S.hatch.x, y: S.hatch.y, r: 16, life: 0.6, col: '#ffd84a' }); } }
  stackSense(b) { const S = this.screens[this.level]; if (!S.open || this.level >= this.screens.length - 1 || b.inLane() || b.ramp || b.heldBy || b.captured > 0) return false;
    if (Math.hypot(b.x - S.hatch.x, b.y - S.hatch.y) > 13) return false; this.climb(); return true; }
  // swap the live table for another screen: the screen we leave keeps its pieces, monsters and gore for when we come back
  goScreen(to, after, way) { if (this.trans) return; // way (dungeon): 'U'/'D' slide up or down, 'L'/'R' sideways // a level change: freeze, hold the old screen a beat, slide the new one in, hold, then play on (transTick)
    if (this.noSlide) { this.swapScreen(to); if (after) after(); return; }
    this.trans = way ? { to, after, t: 0, dir: way === 'U' || way === 'L' ? 1 : -1, axis: way === 'L' || way === 'R' ? 'x' : 'y', swapped: false } : { to, after, t: 0, dir: to > this.level ? 1 : -1, axis: 'y', swapped: false }; }
  transTick(rdt) { const T = this.trans; T.t += rdt;
    if (!T.swapped && T.t >= SLIDE_HOLD) { T.swapped = true; this.swapScreen(T.to); this.screenFade = 0; if (T.after) T.after(); }
    if (T.t >= SLIDE_HOLD + SLIDE_T + SLIDE_AFTER) this.trans = null; }
  slideK() { const T = this.trans; if (!T || !T.swapped) return 0; const q = Math.max(0, Math.min(1, (T.t - SLIDE_HOLD) / SLIDE_T)); return q < 0.5 ? 2 * q * q : 1 - 2 * (1 - q) * (1 - q); }
  slideFx() { // 2D view: the ball beacon, then the slide itself, done on the finished frame
    const T = this.trans; if (!T || !this.cv || !this.ctx || typeof document === 'undefined') return; const c = this.ctx, cv = this.cv, W = cv.width, H = cv.height;
    c.save(); c.setTransform(this.sc, 0, 0, this.sc, 0, 0); const on = Math.floor(T.t * 8) % 2;
    for (const b of this.balls) if (!b.inLane()) { const r = 13 + Math.sin(T.t * 20) * 3; c.fillStyle = on ? 'rgba(255,240,150,0.45)' : 'rgba(255,255,255,0.2)'; c.beginPath(); c.arc(b.x, b.y, r + 6, 0, 7); c.fill();
      c.strokeStyle = on ? '#fff' : '#ffd84a'; c.lineWidth = 3; c.beginPath(); c.arc(b.x, b.y, r, 0, 7); c.stroke(); }
    c.restore();
    const cp = (src, dst) => { if (dst.width !== src.width || dst.height !== src.height) { dst.width = src.width; dst.height = src.height; } const x = dst.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, dst.width, dst.height); x.drawImage(src, 0, 0); return dst; };
    if (!T.swapped) { T.snap2d = cp(cv, T.snap2d || document.createElement('canvas')); return; }
    const k = this.slideK(); if (k >= 1 || !T.snap2d) return; const tmp = cp(cv, this.slideTmp || (this.slideTmp = document.createElement('canvas')));
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); if (T.axis === 'x') { c.drawImage(T.snap2d, Math.round(T.dir * W * k), 0); c.drawImage(tmp, Math.round(-T.dir * W * (1 - k)), 0); } else { c.drawImage(T.snap2d, 0, Math.round(T.dir * H * k)); c.drawImage(tmp, 0, Math.round(-T.dir * H * (1 - k))); } c.restore(); }
  swapScreen(to) { const KEYS = ['walls', 'circles', 'banks', 'lanes', 'spinners', 'saucers', 'hazards', 'ramps', 'rampDefs', 'whirls', 'enemies', 'dying', 'shots', 'splats', 'blood', 'mudSplats', 'pieces', 'allies', 'caravan', 'tide', 'waves', 'looseShells'];
    const cur = this.screens[this.level], nxt = this.screens[to]; cur.stash = {}; for (const k of KEYS) cur.stash[k] = this[k];
    const fl = this.flippers, ext0 = EXT; cur.ups = fl.slice(2); // the two main flippers travel with you (curses, held buttons); upper flippers belong to their table
    this.level = to; this.L = LAYOUTS[nxt.key]; this.layoutKey = nxt.key; EXT = feat('tallTables') && this.L.extend || 0; TH = 840 + EXT;
    if (nxt.stash) { for (const k of KEYS) this[k] = nxt.stash[k]; this.low = (this.L.low || 0) + EXT; }
    else { const orb = this.orbit; this.enemies = []; this.dying = []; this.shots = []; this.splats = []; this.blood = []; this.mudSplats = []; this.pieces = []; this.allies = []; this.caravan = null; this.tide = null;
      this.build(); nxt.ups = this.flippers.slice(2); this.orbit = orb; this.flippers = [fl[0], fl[1], ...nxt.ups]; fl[0].py = fl[1].py = 712 + this.low; this.themeSetup(); nxt.hatch = this.dun ? this.dunHatch() : this.hatchSpot(); }
    fl[0].py = fl[1].py = 712 + this.low; for (const f of nxt.ups || []) f.pressed = fl[f.side > 0 ? 0 : 1].pressed; this.flippers = [fl[0], fl[1], ...(nxt.ups || [])];
    if (EXT !== ext0) { for (const b of this.balls) if (b.inLane()) b.y += EXT - ext0; if (this.cv && this.onResize) this.resize(); } // a taller or shorter table: the waiting ball and the canvas follow
    nxt.stash = null; this.bgCache = null; this.hudBuilt = false; /* the side panel names the table you are on */ this.screenN++; this.screenFade = 0.35;
    this.banners = this.banners.filter(x => !/POINTS ×|^DOWN TO |^PUSHED BACK|^OVERRUN/.test(x.text)); } // drop stale 'you are here' banners
  climb() { const up = this.level + 1; this.goScreen(up, () => { const live = this.balls.filter(b => !b.inLane());
    live.forEach((b, i) => { Object.assign(b, { x: 222 + (i - (live.length - 1) / 2) * 16, y: 690, vx: (Math.random() - 0.5) * 120, vy: -1150, ramp: null, heldBy: null, captured: 0, frozen: 0, z: 0 }); });
    this.saveUntil = Math.max(this.saveUntil || 0, this.time + 3);
    this.banner(`${this.screens[up].name.toUpperCase()}! POINTS ×${1 + SCREEN_MULT * up}`); }); }
  fallBack() { if (!this.level || this.over || this.trans) return; this.pushedBack = true; this.goScreen(this.level - 1, () => { const live = this.balls.filter(b => !b.inLane()); // Defend: the line is overrun, everyone falls back a screen
    live.forEach((b, i) => Object.assign(b, { x: 222 + (i - (live.length - 1) / 2) * 16, y: 70, vx: (Math.random() - 0.5) * 160, vy: 150, ramp: null, heldBy: null, captured: 0, frozen: 0, z: 0 }));
    this.saveUntil = Math.max(this.saveUntil || 0, this.time + 2); this.shake = Math.max(this.shake, 0.4); this.banner('OVERRUN! FALL BACK TO ' + this.screens[this.level].name.toUpperCase()); }); }
  fallDown(b) { if (this.trans) return; this.pushedBack = true; this.goScreen(this.level - 1, () => {
    Object.assign(b, { x: 222, y: 70, vx: Math.max(-200, Math.min(200, b.vx * 0.4)), vy: 150, ramp: null, heldBy: null, captured: 0, frozen: 0, z: 0 });
    this.banner((this.node.theme === 'defend' ? 'PUSHED BACK TO ' : 'DOWN TO ') + this.screens[this.level].name.toUpperCase()); }); }
  drawStack(ctx) { const S = this.screens[this.level], top = this.level >= this.screens.length - 1;
    if (!top && S.hatch) { const h = S.hatch, f = Math.min(1, S.climb / CLIMB_NEED);
      ctx.fillStyle = S.open ? `rgba(255,210,70,${0.6 + 0.3 * Math.sin(this.time * 6)})` : '#2a2230'; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(h.x, h.y, 14, 0, 7); ctx.fill(); ctx.stroke();
      if (!S.open) { ctx.strokeStyle = '#ffd84a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(h.x, h.y, 18, -Math.PI / 2, -Math.PI / 2 + f * 6.283); ctx.stroke(); }
      ctx.fillStyle = S.open ? INK : '#8a7a90'; ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('↑', h.x, h.y + 1); }
    ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'left'; ctx.fillText(`${this.screens[this.level].name} ${this.level + 1}/${this.screens.length}`, 30, 250);
    if (this.screenFade > 0) { ctx.fillStyle = `rgba(0,0,0,${this.screenFade / 0.35})`; ctx.fillRect(-20, -20, TW + 40, TH + 40); } }
  // ---------- the Glutton: a boss that eats balls ----------
  gluttonSetup() { const s = this.freeSpot(222, 240, GLUT_R, 200) || [222, 240];
    this.glut = { x: s[0], y: s[1], r: GLUT_R, phase: 'closed', t: GLUT_CLOSED * 0.6, open: 0, eaten: 0, eatenTypes: [], spitHits: 0, flash: 0, chew: 0, spitT: 0, hurtT: 0, hitCool: 0, dead: false, deadT: 0 }; }
  gluttonTick(dt) { const G = this.glut; if (!G) return; if (G.dead) { G.deadT += dt; return; }
    G.t -= dt; G.flash -= dt; G.chew -= dt; G.spitT -= dt; G.hurtT -= dt;
    if (G.phase === 'closed' && G.t <= 0) { G.phase = 'warn'; G.t = GLUT_WARN; this.float('IT GAPES...', G.x, G.y - G.r - 24, '#ff6a8a'); }
    else if (G.phase === 'warn' && G.t <= 0) { G.phase = 'open'; G.t = GLUT_OPEN; }
    else if (G.phase === 'open' && G.t <= 0) { G.phase = 'closed'; G.t = GLUT_CLOSED; }
    const want = G.phase === 'open' ? 1 : G.phase === 'warn' ? 0.22 + 0.08 * Math.sin(this.time * 30) : 0; G.open += (want - G.open) * Math.min(1, dt * 10);
    if (G.phase === 'open') for (const b of this.balls) if (!b.inLane() && !b.ramp && !b.heldBy && b.y > G.y) { // it sucks in air: balls below drift toward the maw
      const dx = G.x - b.x, dy = G.y + G.r * 0.4 - b.y, d = Math.hypot(dx, dy); if (d < 170 && d > 1) { const k = GLUT_PULL * (1 - d / 170) * dt / d; b.vx += dx * k; b.vy += dy * k; } }
    const ch = this.chapters.find(c => c.kind === 'glutton'); if (ch && ch.got >= ch.n) { // beaten: it bursts and gives back what it ate
      G.dead = true; this.reserve += G.eaten; if (G.eaten) this.float('+' + G.eaten + ' BALL' + (G.eaten > 1 ? 'S' : '') + ' BACK', G.x, G.y + G.r + 20, '#fff'); G.eaten = 0;
      this.banner('THE GLUTTON BURSTS!'); this.bumpRings.push({ x: G.x, y: G.y, r: G.r, life: 0.8, col: '#ff4a6a' }); if (SETTINGS.gore) { this.gib({ x: G.x, y: G.y, r: G.r, ky: 1, gore: 'glutton' }, null, 1.5); this.bossFinale(); } else this.puff(G.x, G.y, 12); }
  }
  collideGlutton(b) { const G = this.glut; if (G.dead || b.inLane() || b.ramp || b.heldBy) return false;
    const dx = b.x - G.x, dy = b.y - G.y, rr = G.r + BR, d = Math.hypot(dx, dy); if (d >= rr || d === 0) return false;
    const nx = dx / d, ny = dy / d;
    if (G.open > 0.6 && ny > 0.45 && Math.abs(nx) < 0.75) { // straight into the open mouth: GULP
      if (this.reserve <= 0 && this.balls.length === 1) { this.banner('DEVOURED!'); this.drain(b); return true; } // your last ball: that's a lost ball
      this.balls.splice(this.balls.indexOf(b), 1); G.eaten++; G.eatenTypes.push(b.type || null); G.chew = 0.7; G.phase = 'closed'; G.t = GLUT_CLOSED; G.open = 0;
      this.banner('GULP! BALL EATEN'); this.float(`${G.eaten} INSIDE · HIT IT ${GLUT_SPIT - G.spitHits}× TO SPIT`, G.x, G.y + G.r + 26, '#ff9ab0');
      if (this.balls.length === 0) this.newBall(); return true; }
    b.x = G.x + nx * rr; b.y = G.y + ny * rr; const vn = b.vx * nx + b.vy * ny; if (vn < 0) { b.vx -= 1.8 * vn * nx; b.vy -= 1.8 * vn * ny; }
    if (!(G.hitCool > this.time)) { G.hitCool = this.time + 0.25; const amt = Math.hypot(b.vx, b.vy) > 900 ? 2 : 1; G.flash = 0.15; G.hurtT = 0.35;
      this.hit('glutton', 500, G.x, G.y - G.r, b, amt);
      if (G.eaten > 0) { G.spitHits += amt; if (G.spitHits >= GLUT_SPIT) this.gluttonSpit(); else this.float(`${GLUT_SPIT - G.spitHits} MORE TO SPIT`, G.x, G.y + G.r + 26, '#ff9ab0'); } }
    return false; }
  gluttonSpit() { const G = this.glut, n = G.eaten; G.eaten = 0; G.spitHits = 0; G.spitT = 0.7; G.phase = 'closed'; G.t = GLUT_CLOSED + 1.5; // stunned a moment
    for (let i = 0; i < n; i++) { const b = new Ball(G.x + (i - (n - 1) / 2) * 16, G.y + G.r + BR + 4); b.vx = (Math.random() - 0.5) * 520; b.vy = 380 + Math.random() * 300; b.type = G.eatenTypes[i] || undefined; if (b.type === 'ghost') b.phase = 1; this.balls.push(b); }
    G.eatenTypes = []; this.saveUntil = Math.max(this.saveUntil || 0, this.time + GLUT_SAVE);
    this.banner(this.balls.filter(b => !b.inLane()).length > 1 ? 'SPAT OUT! MULTIBALL!' : 'SPAT OUT!'); if (this.balls.length > 1) { this.sfx('multiball', 0.8); this.fire('onMultiball'); }
    this.bumpRings.push({ x: G.x, y: G.y + G.r, r: 12, life: 0.6, col: '#ff9ab0' }); }
  // ---------- ball types ----------
  typeMult(b) { return (b.type === 'iron' ? 1.5 : 1) * (b.anvil ? 1.5 : 1); }
  pieceEdge(b, p) { const e = (b.type === 'fire' && ['wall', 'core', 'nest'].includes(p.kind)) || (b.type === 'iron' && ['vault', 'cage'].includes(p.kind)) ? 2 : 1;
    if (e > 1) this.float(b.type === 'fire' ? 'BURNS!' : 'SMASH!', p.x, p.y - p.r - 18, BALL_TYPES[b.type].color); return e; }
  ballTypeHit(e, b) { const th = this.node.theme;
    if (b.anvil) { b.anvil = 0; this.float('ANVIL!', e.x, e.y - e.r - 40, '#cdd6e0'); }
    if (b.type === 'fire') { e.burn = Math.max(e.burn || 0, 4.5); if (b.blaze) { b.blaze = 0; this.float('WILDFIRE!', e.x, e.y - e.r - 40, '#ff7a2a'); this.bumpRings.push({ x: e.x, y: e.y, r: 10, life: 0.5, col: '#ff7a2a' });
      for (const o of this.enemies) if (!o.dead && o !== e && Math.hypot(o.x - e.x, o.y - e.y) < 90) { o.burn = Math.max(o.burn || 0, 4.5); this.zaps.push({ fire: true, x1: o.x, y1: o.y, life: 0.4 }); } } }
    if (b.type === 'ice') e.frozen = Math.max(e.frozen || 0, th === 'defend' ? 3 : 1.5);
    if (b.type === 'volt') { const n = (th === 'defend' || th === 'escort' ? 3 : 2) + (b.storm ? 2 : 0); if (b.storm) { b.storm = 0; this.float('STORM!', e.x, e.y - e.r - 40, '#ffe14a'); }
      const others = this.enemies.filter(o => o !== e && !o.dead).sort((p, q) => Math.hypot(p.x - e.x, p.y - e.y) - Math.hypot(q.x - e.x, q.y - e.y)).slice(0, n);
      for (const o of others) { this.zaps.push({ x1: e.x, y1: e.y, x2: o.x, y2: o.y, life: 0.35 }); this.damageEnemy(o, 1, null, 'volt'); } }
  }
  catchElement(e, b) { // a shield-bearer caught the ball: no damage, but its element still gets them
    const fx = []; if (b.type === 'fire' || b.type === 'ice' || b.type === 'volt') { this.ballTypeHit(e, b); fx.push(BALL_TYPES[b.type].name.split(' ')[0]); }
    if (b.venom > 0) { e.poison += 1; e.burn = Math.max(e.burn || 0, 3); fx.push('Venom'); }
    if (this.elem.burn) { e.burn = 4.5; fx.push('Burn'); } if (this.elem.poison) { e.poison += 1; fx.push('Poison'); } if (this.elem.frost) e.frozen = 4;
    if (e.frozen > 0) { b.heldBy = null; b.vx = (e.dir || 1) * 120; b.vy = 180; this.float('FROZEN STIFF: DROPPED IT', e.x, e.y - e.r - 44, '#9ad0ff'); } // frozen hands can't throw
    else if (fx.length) this.float(fx.join(' + ').toUpperCase() + ' STILL BITES', e.x, e.y - e.r - 44, '#ffb070'); }
  typeFlip(b) { // a flipper touched a typed ball: ghost recharges its phase; the hero's favourite type gets their bonus
    if (b.typeCd > this.time) return; b.typeCd = this.time + 0.6; if (b.type === 'ghost') b.phase = 1;
    const love = (CHARACTERS[this.run.char] || {}).ballLove; if (love !== b.type) return;
    if (love === 'iron' && !b.anvil) { b.anvil = 1; this.float('ANVIL', b.x, b.y - 30, '#cdd6e0'); }
    if (love === 'fire' && !b.blaze) { b.blaze = 1; this.float('WILDFIRE', b.x, b.y - 30, '#ff7a2a'); }
    if (love === 'ghost') { b.phaseT = this.time + 2; this.float('HOLY GHOST', b.x, b.y - 30, '#d8e8ff'); }
    if (love === 'volt' && !b.storm) { b.storm = 1; this.float('STORM', b.x, b.y - 30, '#ffe14a'); }
    if (love === 'ice' && !(this.quakeCd > this.time)) { this.quakeCd = this.time + 4; this.float('FROST QUAKE', b.x, b.y - 30, '#8fe8ff'); this.bumpRings.push({ x: b.x, y: b.y, r: 20, life: 0.6, col: '#8fe8ff' });
      for (const e of this.enemies) if (!e.dead && !e.ramp && e.y > 450) e.frozen = Math.max(e.frozen || 0, 1.2); }
  }
  newBall() {
    this.reserve--; this.addBallToLane(false);
    this.kickCharges = this.s.kickCharges; this.tilt = 0; this.tilted = false; this.saveArmed = true;
    this.fire('onBallStart'); this.checkLast(); this.setupSkill();
  }
  checkLast() {
    if (!this.lastFired && this.isLast()) { this.lastFired = true; this.banner('LAST STAND ×1.5'); this.fire('onLastBall'); }
  }
  drain(b) {
    if (this.dun) { if (this.dunFall(b)) return; } // dungeon: a room below catches the ball
    else if (this.level > 0 && !this.over && !this.balls.some(x => x !== b && !x.inLane())) { this.fallDown(b); return; } // an upper screen: fall to the one below
    const i = this.balls.indexOf(b); if (i < 0) return; this.balls.splice(i, 1);
    if (this.over) return;
    if (this.time < this.saveUntil && !this.tilted) { this.addBallToLane(true); this.banner('BALL SAVED'); return; }
    if (this.proving && this.balls.length === 0) { this.addBallToLane(true); this.banner('PROVING GROUNDS — NO LOSS'); return; }
    if (this.balls.length === 0 && this.reserve <= 0 && !this.tilted && this.fire('onDrain', b)) { this.addBallToLane(true); this.banner('SECOND WIND!'); return; }
    this.sfx('drain', this.balls.length ? 0.5 : 0.9, b.x); // a saved ball makes no sound
    if (this.balls.length === 0) {
      if (this.drainHeals) { this.heal(this.drainHeals); this.banner('BLOOD BOND +' + this.drainHeals); }
      else this.hurt(this.s.drainDmg + this.extraDrainDmg, 'DRAIN');
      if (this.over) return;
      if (this.reserve > 0) { this.banner('BALL LOST'); this.newBall(); }
      else this.finish(false);
    } else this.checkLast();
  }
  quickWindow() { return this.won ? Math.max(0, QUICK_ESCAPE_WINDOW - (this.time - this.wonAt)) : 0; }
  cashOut() {
    if (!this.won || this.over || this.cashing > 0) return;
    const quick = this.quickWindow() > 0;
    this.quickUsed = quick;
    if (quick) { this.finish(true, true); return; }
    this.cashing = this.cashTotal = quick ? QUICK_ESCAPE_TIME : CASHOUT_TIME;
    this.banner(quick ? 'QUICK ESCAPE!' : CASHOUT_LABEL + '…');
  }
  finish(cashed, instant) {
    if (this.over) return; this.over = true; this.paused = false; this.renderPause();
    const win = this.won && this.run.hp > 0; this.sfx(win ? 'win' : 'lose', 0.9);
    const info = { win, dead: this.run.hp <= 0, score: this.score, target: this.target, unused: this.reserve + (this.balls.length > 0 ? 1 : 0), gold: this.goldEarned, kills: this.enemyKills, chapter: this.chapter, chapters: this.chapters.length, glory: 0, quick: this.quickUsed, perfects: this.skill ? this.skill.perfects : 0, peakMult: this.peakMult || 0, peakBalls: this.peakBalls || 0, notes: [] };
    this.s.balls = info.unused; // the pouch carries over
    if (this.extraBalls) info.notes.push(`⚪ Extra ball${this.extraBalls > 1 ? 's' : ''} from run score: +${this.extraBalls}`);
    if (win) {
      // glory gold: points scored after the quest is complete
      info.glory = Math.floor((this.score - this.wonScore) / (this.target / 10)); info.gold += info.glory;
      if (this.quickUsed) { info.gold += QUICK_REWARD.gold; this.run.hp = Math.min(this.run.maxHp, this.run.hp + QUICK_REWARD.heal); info.notes.push(`⚡ Quick Escape: +${QUICK_REWARD.gold} gold, +${QUICK_REWARD.heal} HP`); }
      this.fire('onCashOut', info);
    }
    if (instant) { this.stop(); this.onEnd(info); return; }
    this.banner(info.dead ? 'HERO FALLEN' : win ? (cashed ? 'CASHED OUT!' : 'TABLE CLEARED!') : 'OUT OF BALLS');
    setTimeout(() => { this.stop(); this.onEnd(info); }, 1400);
  }

  // ---------- scoring ----------
  award(kind, base, x, y, ball) {
    if (this.tilted || this.over) return 0;
    let f = this.multTotal();
    for (const r of this.relics) if (r.scoreMult) f *= r.scoreMult(this, kind, ball) || 1;
    if (this.isLast()) f *= 1.5;
    if (this.level && !this.dun) f *= 1 + SCREEN_MULT * this.level; // higher screens pay more
    if (this.wiz && this.wiz.full && this.wiz.t > 0) f *= 2;
    if (this.buffs.golden > 0) f *= 2;
    if (this.buffs.frenzy > 0) f *= 10;
    if (this.buffs.overdrive > 0) f *= 3;
    if (kind === 'bumper' && this.buffs.juice > 0) f *= 3;
    const pts = Math.round(base * f);
    const run0 = (this.run.score || 0) + this.score; this.score += pts;
    if (!this.node.lab) { const n = Math.floor((run0 + pts) / EXTRA_BALL_EVERY) - Math.floor(run0 / EXTRA_BALL_EVERY); if (n > 0) { this.reserve += n; this.extraBalls = (this.extraBalls || 0) + n; this.banner(n > 1 ? n + ' EXTRA BALLS!' : 'EXTRA BALL!'); this.sfx('win', 0.6); } } // lab and co-op battles have no run score
    this.combo = this.comboT > 0 ? this.combo + 1 : 0; this.comboT = 0.7;
    if (x !== undefined) this.float(fmt(pts), x, y, kind === 'enemy' ? '#f66' : '#fff');
    this.progress('score', 0);
    return pts;
  }
  sfx(ev, power, x) { if (window.gameSfx) gameSfx(ev, power, x); } // ev: an id from SOUND_EVENTS (js/sound.js), power 0..1. The editor has no sound files, so it stays quiet
  hit(kind, base, x, y, ball, amount = 1) { this.sfx(kind === 'core' || kind === 'vault' ? 'piece' : kind, ball ? 0.35 + Math.hypot(ball.vx, ball.vy) / 2800 : 0.7, ball ? ball.x : x); if (this.screens && !this.dun) this.stackCharge(amount); const p = this.award(kind, base, x, y, ball); this.progress(kind, amount); this.fire('onHit', kind, ball); return p; }
  speedBonus(c) { // the faster an objective falls, the more it pays
    const took = this.time - (this.chapterT || 0); this.chapterT = this.time;
    const par = c.kind === 'score' ? SPEED_PAR[2] : SPEED_PAR[0] + SPEED_PAR[1] * c.n, fast = 1 - took / par; if (fast <= 0) return;
    const pts = this.award('speed', Math.round((this.target || 20000) * SPEED_BONUS * fast), 222, 300);
    this.banner(`${fast > 0.6 ? 'BLAZING' : fast > 0.3 ? 'SWIFT' : 'QUICK'}! SPEED BONUS +${pts.toLocaleString()} (${Math.round(took)}s)`); }
  progress(kind, amount) {
    const sg = this.sigil;
    const sgAdv = !sg || sg.done || this.over ? 0 : sg.seq ? (kind === sg.steps[sg.got] && !(kind === sg.steps[sg.got - 1] && kind !== 'orbit' && this.time - (sg.stepT || -9) < 1.5) ? 1 : 0) : sg.kind === kind ? amount : 0; /* a sequence only takes its next shot */
    if (sgAdv) {
      sg.got += sgAdv; if (sg.seq) { sg.stepT = this.time; if (sg.got < sg.n) this.float('✦ ' + sg.got + '/' + sg.n, 222, 300, '#c8a0ff'); }
      if (sg.got >= sg.n && !this.node.sigilDone) { sg.got = sg.n; sg.done = true; this.node.sigilDone = true; this.run.sigils = (this.run.sigils || 0) + 1;
        const need = this.run.wizNeed || WIZ_NEED; this.banner('✦ WIZARD SIGIL ' + Math.min(this.run.sigils, need) + '/' + need + (this.run.sigils >= need ? ' — WIZARD READY!' : '')); this.sigilFlash = 1.2; }
    }
    main: { /* the MAIN quest is checked first, so when one hit finishes both, the main quest is announced first */
    const c = this.chapters[this.chapter]; if (!c || this.won || this.over) break main;
    if (c.kind === 'score') c.got = this.score; else if (c.kind === kind) c.got += amount; else break main;
    if (c.got >= c.n) {
      c.got = c.n; this.chapter++; this.speedBonus(c);
      if (this.chapter >= this.chapters.length) {
        if (this.node.theme === 'defend' && this.screens && !this.pushedBack) { const p = this.award('held', Math.round((this.target || 20000) * HELD_BONUS[0]), 222, 300); this.addGold(HELD_BONUS[1]); this.banner(`HELD THE LINE! +${p.toLocaleString()} · +${HELD_BONUS[1]} GOLD`); } // never pushed back from the top
        this.won = true; this.wonScore = this.score; this.wonAt = this.time; if (this.node.type === 'boss') this.bossFinale();
        this.banners.length = 0; this.banner('MAIN QUEST COMPLETE! ESCAPE: C');
        if (!this.noWin && window.winScreen && feat('winScreen')) { this.paused = true; requestAnimationFrame(() => winScreen(this)); } // freeze now; the screen opens once this hit has finished counting (js/winscreen.js)
        /* clears queued banners so nothing hides it; the pixel view also shows a big Quick Escape countdown panel */
      } else { this.tideBack(220); this.banner('CHAPTER ' + this.chapter + ' COMPLETE'); this.banner('Chapter ' + (this.chapter + 1) + ': ' + this.chapters[this.chapter].label); this.addGold(3); }
    }
    }
    const sq = this.side;
    if (sq && !sq.spell && !sq.done && sq.kind === kind && !this.over) {
      sq.got += amount;
      if (sq.got >= sq.n) { sq.got = sq.n; sq.done = true; const rw = SIDE_REWARDS.find(r => r.id === sq.reward); if (rw) rw.give(this);
        if (this.won && this.time - this.wonAt < 0.1) this.float('BONUS: SIDE QUEST DONE', 222, 330, '#8cf'); else this.banner('BONUS SIDE QUEST DONE (NOT THE MAIN QUEST)'); }
    }
  }

  // ---------- spelling side quest: each letter sits on a table part and lights when that part is hit (any order) ----------
  spellPos(o) { return o.ax !== undefined ? [(o.ax + o.bx) / 2, (o.ay + o.by) / 2] : [o.x, o.y]; }
  spellLamp(o) { const [x, y] = this.spellPos(o); /* where its lamp insert sits on the playfield: just below a bumper, lane or saucer; just inboard of a side target */
    if (o.ax !== undefined) return [x + (x < 222 ? 22 : -22), y]; return [x, y + (o.r ? o.r + 14 : 18)]; }
  lettersFlip() { return ((this.node && this.node.act) || this.run.act || 1) >= LETTER_OFF_FROM_ACT && !this.fire('keepLetters'); }
  spellSetup() {
    const sq = this.side; this.spellTargets = []; if (!sq || !sq.spell) return;
    const kinds = [this.circles.filter(c => c.kind === 'bumper'), this.walls.filter(w => w.kind === 'standup'), this.walls.filter(w => w.kind === 'drop'), this.lanes, this.saucers].map(a => a.slice().sort(() => Math.random() - 0.5)).filter(a => a.length);
    const pick = (this.inlanes || []).slice(0, 2); /* two letters always sit in the inlanes */ for (let k = 0; pick.length < 12 && kinds.some(a => a.length); k++) { const a = kinds[k % kinds.length]; if (a.length) pick.push(a.pop()); } /* round-robin so the letters spread over different parts */
    if (pick.length < sq.word.length) { const w = SPELL_WORDS.flat().filter(x => x.length <= pick.length); if (!w.length) { this.side = null; return; } sq.word = rnd(w); sq.n = sq.word.length; sq.label = 'Spell ' + sq.word; }
    pick.slice(0, sq.n).sort(() => Math.random() - 0.5).forEach((o, i) => { o.letter = sq.word[i]; o.letterLit = false; o.letterScreen = this.level || 0; this.spellTargets.push(o); }); sq.got = 0;
  }
  spellHit(o) {
    const sq = this.side; if (!o || !o.letter || !sq || !sq.spell || sq.done || this.over) return;
    const [x, y] = this.spellPos(o);
    if (o.letterLit) { /* from Act 2 on, hitting a lit letter again turns it off (not straight after it lit, and not with Bookmark) */
      if (!this.lettersFlip() || this.time - (o.letterT || -9) < LETTER_OFF_GRACE) return;
      o.letterLit = false; o.letterT = this.time; sq.got--; this.float(o.letter + ' OFF', x, y - 26, '#f88'); return; }
    o.letterLit = true; o.letterT = this.time; sq.got++; sq.litT = this.time;
    this.float(o.letter + '!', x, y - 26, '#ffd36a'); this.fire('onLetter', o);
    if (sq.got >= sq.n) { sq.done = true; this.fire('onSpell'); const rw = SIDE_REWARDS.find(r => r.id === sq.reward); if (rw) rw.give(this); if (!(this.won && this.time - this.wonAt < 0.1)) this.banner('BONUS: ' + sq.word + ' SPELLED!'); }
  }

  // ---------- encounter themes (THEMES in data.js): pieces on the board and the rules that make each battle about something ----------
  freeSpot(x, y, r, maxR = 140) { // nearest spot to (x, y) where a piece of radius r clears bumpers, posts, walls, ramps and other pieces
    const ok = (px, py) => { if (px < 40 + r || px > 405 - r || py < 130 + r || py > 600 - r) return false;
      for (const c of this.circles) if (Math.hypot(c.x - px, c.y - py) < c.r + r + 8) return false;
      for (const p of this.pieces) if (Math.hypot(p.x - px, p.y - py) < p.r + r + 6) return false;
      for (const w of this.walls) { const [cx, cy] = segClosest(px, py, w.ax, w.ay, w.bx, w.by); if (Math.hypot(cx - px, cy - py) < r + 7) return false; }
      for (const rp of this.ramps || []) for (const q of rp.pts) if (Math.hypot(q[0] - px, q[1] - py) < r + 20) return false;
      return true; };
    for (let d = 0; d <= maxR; d += 7) for (let k = 0; k < (d ? 14 : 1); k++) { const a = k / 14 * 6.283, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d; if (ok(px, py)) return [px, py]; }
    return null;
  }
  themeSetup() {
    this.pieces = []; this.allies = []; this.caravan = null; this.tide = null; this.waves = []; this.looseShells = []; if (!this.level) this.alarm = false;
    const th = this.node.theme; if (!th || !THEMES[th]) return;
    const top = !this.screens || this.level === this.screens.length - 1; // stacked: the finale piece (Heart, vault) waits on the top screen
    const f = this.node.floor || 0, add = (kind, x, y, r, hp, extra) => { const s = this.freeSpot(x, y, r); if (!s) return null; const p = Object.assign({ kind, x: s[0], y: s[1], r, hp, maxHp: hp, flash: 0, cool: 0, dead: false, t: Math.random() * 6 }, extra); this.pieces.push(p); return p; };
    const fixCount = (kind, n) => { if (this.screens) return; const c = this.chapters.find(c => c.kind === kind); if (c && n < c.n) { c.label = c.label.replace(String(c.n), String(n)); c.n = Math.max(1, n); } };
    if (th === 'siege') { const core = top ? add('core', 222, 230, 20, (this.chapters.find(c => c.kind === 'core') || { n: 8 }).n) : { x: 222, y: 240 }; if (core) { let w = 0; for (const a of [15, 55, 90, 125, 165]) { const rad = a * Math.PI / 180; if (add('wall', core.x + Math.cos(rad) * 62, core.y + Math.sin(rad) * 62, 15, 3 + Math.floor(f / 6))) w++; } fixCount('wall', w); } }
    if (th === 'infest') { const n = this.chapters[0].n; let k = 0; for (const [x, y] of [[120, 230], [325, 230], [222, 400], [222, 170]].slice(0, n)) if (add('nest', x, y, 17, 4 + Math.floor(f / 5), { spawnT: 2 + k * 1.5 })) k++; fixCount('nest', k); this.enemyRate = 0; }
    if (th === 'prison') { const n = this.chapters[0].n; let k = 0; for (const [x, y] of [[110, 260], [335, 260], [160, 420], [285, 420]].slice(0, n)) if (add('cage', x, y, 16, 3 + Math.floor(f / 8))) k++; fixCount('cage', k); }
    if (th === 'heist' && top) { add('vault', 222, 210, 22, this.chapters[0].n); }
    if (th === 'escort') { const rd = this.L.road, y = rd ? (rd[0] + rd[1]) / 2 : 470; this.caravan = { x: 60, y, dir: 1, hp: 30, maxHp: 30, flash: 0, t: 0 }; }
    if (th === 'defend' && !this.level) this.enemyRate *= 1.4;
    if (th === 'tide') this.tide = { y: TH - 60, warn: 0, drownT: 0 };
  }
  collideTheme(b) { // pieces are solid: the ball bounces off and each hit wears them down (a fast ball hits for 2)
    for (const p of this.pieces) {
      if (p.dead) continue; const dx = b.x - p.x, dy = b.y - p.y, rr = BR + p.r, d2 = dx * dx + dy * dy; if (d2 >= rr * rr || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, sp = Math.hypot(b.vx, b.vy); b.x = p.x + nx * rr; b.y = p.y + ny * rr;
      const vn = b.vx * nx + b.vy * ny; if (vn < 0) { b.vx -= 1.6 * vn * nx; b.vy -= 1.6 * vn * ny; b.vx += nx * 140; b.vy += ny * 140; }
      if (p.cool > 0) continue; p.cool = 0.15; p.flash = 0.2; this.puff(b.x, b.y, 3);
      if (p.kind === 'core' && this.pieces.some(o => o.kind === 'wall' && !o.dead)) { this.float('SHIELDED', p.x, p.y - p.r - 10, '#8cf'); continue; }
      const dmg = (sp > 900 ? 2 : 1) * this.pieceEdge(b, p); p.hp -= dmg; this.hit(p.kind === 'core' || p.kind === 'vault' ? p.kind : 'piece', 400, p.x, p.y - p.r, b, p.kind === 'core' || p.kind === 'vault' ? dmg : 0);
      if (p.hp <= 0) this.breakPiece(p);
    }
  }
  breakPiece(p) {
    p.dead = true; this.shake = Math.max(this.shake, 0.25); this.puff(p.x, p.y, 12); this.bumpRings.push({ x: p.x, y: p.y, r: p.r * 1.4, life: 0.45, col: THEMES[this.node.theme].color });
    if (p.kind === 'wall') { this.progress('wall', 1); this.float('BARRICADE DOWN', p.x, p.y - 20, '#e9a64a'); const walls = this.pieces.filter(o => o.kind === 'wall'), left = walls.filter(o => !o.dead).length;
      if (this.screens && this.level < this.screens.length - 1) { const S = this.screens[this.level]; this.stackCharge(CLIMB_NEED * (walls.length - left) / walls.length - S.climb, true); } // lower siege screens: the barricades bar the way up
      else if (!left) this.banner('THE HEART IS EXPOSED!'); }
    if (p.kind === 'core') this.banner('THE KEEP FALLS!');
    if (p.kind === 'nest') { this.progress('nest', 1); this.float('NEST BURNED', p.x, p.y - 20, '#b46cff'); }
    if (p.kind === 'cage') { this.progress('cage', 1); this.float('FREED!', p.x, p.y - 22, '#9ad0d8'); this.allies.push({ x: p.x, y: p.y, t: 14, hitCd: 0, dir: 1, seed: Math.random() * 9 }); }
    if (p.kind === 'vault') { this.alarm = true; this.enemyRate *= 2.5; this.banner('ALARM! GUARDS INCOMING'); for (let i = 0; i < 2; i++) this.spawnEnemy(); this.addGold(10); }
  }
  themeTick(dt) {
    for (const p of this.pieces) { p.t += dt; if (p.flash > 0) p.flash -= dt; if (p.cool > 0) p.cool -= dt; }
    if (this.node.theme === 'infest') for (const p of this.pieces) if (p.kind === 'nest' && !p.dead) { p.spawnT -= dt; // a nest hatches a monster every few seconds
      if (p.spawnT <= 0 && this.enemies.length < 7) { p.spawnT = 7 + Math.random() * 2; this.spawnEnemy(); const e = this.enemies[this.enemies.length - 1]; e.x = p.x; e.y = e.y0 = p.y + p.r * 0.3; e.how = 'rise'; e.stopX = 60 + Math.random() * 325; e.dir = e.stopX > e.x ? 1 : -1; p.flash = 0.4; } }
    for (const a of this.allies) { a.t -= dt; a.hitCd -= dt; // freed prisoners charge the nearest monster and hit it
      const e = a.t > 0 ? this.nearestEnemy(a.x, a.y) : null;
      if (e) { const dx = e.x - a.x, dy = e.y - a.y, d = Math.hypot(dx, dy) || 1; a.dir = dx < 0 ? -1 : 1; if (d > e.r + 8) { a.x += dx / d * 130 * dt; a.y += dy / d * 130 * dt; } else if (a.hitCd <= 0 && !e.ramp && e.state !== 'enter') { a.hitCd = 0.8; this.damageEnemy(e, 1, null, 'ally'); this.float('⚔', a.x, a.y - 16, '#9ad0d8'); } }
      else { a.y -= 60 * dt; } }
    this.allies = this.allies.filter(a => a.t > -3);
    if (this.node.theme === 'defend') { for (const e of this.enemies) { if (e.dead || e.ramp || e.state === 'enter' || e.state === 'climb' || e.state === 'fall') continue; // they march down on the wall
        e.y0 += 16 * dt; if (e.state !== 'run') e.y += 16 * dt;
        if (e.y0 > DEFEND_Y - e.r) { e.dead = true; this.hurt(e.dmg, 'breach'); this.float('BREACH!', e.x, DEFEND_Y - 20, '#f55'); this.puff(e.x, DEFEND_Y, 10); this.shake = 0.35;
          if (this.screens && this.level > 0) { const S = this.screens[this.level]; S.breaches = (S.breaches || 0) + 1; if (S.breaches >= DEFEND_FALL) this.pushBack = true; else this.float(`THE LINE BENDS ${S.breaches}/${DEFEND_FALL}`, 222, DEFEND_Y - 44, '#ff8a6a'); } } } }
    const cv = this.caravan; if (cv) { cv.t += dt; if (cv.flash > 0) cv.flash -= dt; cv.x += cv.dir * 24 * dt; // the caravan rolls back and forth; each full crossing counts
      if ((cv.dir > 0 && cv.x >= 385) || (cv.dir < 0 && cv.x <= 60)) { cv.dir *= -1; this.progress('escort', 1); this.banner('CARAVAN ACROSS!'); this.addGold(4); } }
    const td = this.tide; if (td) { td.y -= TIDE_RISE * dt * (this.balls.some(b => b.type === 'ice' && !b.inLane()) ? 0.5 : 1); // an ice ball slows the flood // the flood rises; past the high-water mark it drowns you
      if (td.y < TIDE_DROWN) { td.drownT -= dt; if (td.drownT <= 0) { td.drownT = 3; this.hurt(3, 'tide'); this.banner('DROWNING!'); } }
      for (const b of this.balls) if (!b.inLane() && !b.ramp && b.y > td.y && b.type !== 'ghost') { const k = Math.exp(-TIDE_DRAG * dt); b.vx *= k; b.vy *= k; b.vy -= 90 * dt; } }
  }
  tideBack(n) { if (this.tide) { this.tide.y = Math.min(TH - 60, this.tide.y + n); this.float('▼ TIDE', 222, this.tide.y - 8, '#4fc3ff'); } }
  drawTheme(ctx, U) { // board pieces for the themes: drawn upright like the monsters
    const th = this.node.theme; if (!th) return; const col = THEMES[th].color, time = this.time;
    if (th === 'defend') U(222, DEFEND_Y, c => { c.save(); for (let x = 30; x < 416; x += 13) { c.fillStyle = '#7a5226'; c.strokeStyle = INK; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, DEFEND_Y + 6); c.lineTo(x, DEFEND_Y - 8); c.lineTo(x + 5, DEFEND_Y - 14); c.lineTo(x + 10, DEFEND_Y - 8); c.lineTo(x + 10, DEFEND_Y + 6); c.closePath(); c.fill(); c.stroke(); }
      c.fillStyle = '#5a3a1a'; c.fillRect(30, DEFEND_Y - 2, 386, 4); c.restore(); });
    for (const p of this.pieces) { if (p.dead) continue; U(p.x, p.y + p.r * 0.6, c => { c.save(); const fl = p.flash > 0, k = p.hp / p.maxHp, r = p.r; c.translate(p.x, p.y); if (fl) c.scale(1.08, 0.94); c.lineJoin = 'round'; c.strokeStyle = INK;
      c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(2, r * 0.7, r, r * 0.35, 0, 0, 7); c.fill();
      if (p.kind === 'wall') { c.lineWidth = 2; for (let i = -2; i <= 2; i++) { c.fillStyle = fl ? '#fff' : '#9a6a36'; c.beginPath(); c.moveTo(i * 6 - 3, r * 0.6); c.lineTo(i * 6 - 3, -r * 0.6); c.lineTo(i * 6, -r); c.lineTo(i * 6 + 3, -r * 0.6); c.lineTo(i * 6 + 3, r * 0.6); c.closePath(); c.fill(); c.stroke(); }
        c.strokeStyle = '#5a3a1a'; c.lineWidth = 3; c.beginPath(); c.moveTo(-r, -r * 0.1); c.lineTo(r, -r * 0.1); c.stroke(); if (k < 0.7) { c.strokeStyle = INK; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-4, -8); c.lineTo(1, 0); c.lineTo(-2, 6); c.stroke(); } }
      if (p.kind === 'core') { const shield = this.pieces.some(o => o.kind === 'wall' && !o.dead), pulse = 1 + Math.sin(time * 5) * 0.06; c.fillStyle = '#6a6070'; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.stroke();
        c.save(); c.scale(pulse, pulse); c.fillStyle = fl ? '#fff' : '#ff4d8d'; c.beginPath(); c.moveTo(0, r * 0.55); c.bezierCurveTo(-r * 0.9, -r * 0.1, -r * 0.4, -r * 0.8, 0, -r * 0.3); c.bezierCurveTo(r * 0.4, -r * 0.8, r * 0.9, -r * 0.1, 0, r * 0.55); c.fill(); c.lineWidth = 2; c.stroke(); c.restore();
        if (shield) { c.strokeStyle = `rgba(140,200,255,${0.5 + 0.3 * Math.sin(time * 4)})`; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, r + 6, 0, 7); c.stroke(); } }
      if (p.kind === 'nest') { const pul = 1 + Math.sin(p.t * 4) * 0.05 + (p.flash > 0 ? 0.15 : 0); c.scale(pul, pul); c.fillStyle = fl ? '#fff' : '#3a2a3a'; c.lineWidth = 2.5; c.beginPath(); c.ellipse(0, 0, r, r * 0.75, 0, 0, 7); c.fill(); c.stroke();
        for (const [ex, ey] of [[-6, -3], [5, -5], [0, 4], [8, 3]]) { c.fillStyle = '#c9a8ff'; c.beginPath(); c.ellipse(ex, ey, 4, 5, 0, 0, 7); c.fill(); c.lineWidth = 1.2; c.stroke(); } c.strokeStyle = '#6a4a6a'; c.lineWidth = 1.5; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; c.beginPath(); c.moveTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.6); c.lineTo(Math.cos(a) * r * 1.25, Math.sin(a) * r * 0.9); c.stroke(); } }
      if (p.kind === 'cage') { c.font = `${r * 1.3}px system-ui`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('🧑', 0, 1); c.strokeStyle = fl ? '#fff' : '#9aa4b0'; c.lineWidth = 2.5;
        for (let i = -2; i <= 2; i++) { if (k < 0.5 && i === 1) continue; c.beginPath(); c.moveTo(i * r * 0.42, -r); c.lineTo(i * r * 0.42 + (k < 0.7 && i === -1 ? 3 : 0), r); c.stroke(); } c.strokeStyle = INK; c.lineWidth = 2; c.strokeRect(-r, -r, r * 2, r * 2); }
      if (p.kind === 'vault') { c.fillStyle = fl ? '#fff' : '#8a96a6'; c.lineWidth = 2.5; c.beginPath(); c.rect(-r, -r, r * 2, r * 2); c.fill(); c.stroke(); c.fillStyle = '#5a6676'; c.beginPath(); c.arc(0, 0, r * 0.55, 0, 7); c.fill(); c.stroke();
        c.save(); c.rotate(time * 0.5 + (1 - k) * 6); c.strokeStyle = '#ffd84a'; c.lineWidth = 2; for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, r * 0.5); c.stroke(); } c.restore(); }
      c.restore();
      if (p.hp < p.maxHp && p.kind !== 'core') { c.fillStyle = INK; c.fillRect(p.x - 14, p.y - p.r - 10, 28, 5); c.fillStyle = col; c.fillRect(p.x - 13, p.y - p.r - 9, 26 * Math.max(0, p.hp / p.maxHp), 3); }
    }); }
    for (const a of this.allies) U(a.x, a.y, c => { const bob = Math.abs(Math.sin(time * 10 + a.seed)) * -3; c.save(); c.globalAlpha = Math.min(1, (a.t + 3) / 3); c.font = '16px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.translate(a.x, a.y + bob); if (a.dir < 0) c.scale(-1, 1); c.fillText('🗡', 8, -2); c.fillText('🧑', 0, 0); c.restore(); });
    const cv = this.caravan; if (cv) U(cv.x, cv.y, c => { c.save(); c.translate(cv.x, cv.y); const bob = Math.sin(cv.t * 8) * 1.2; if (cv.dir < 0) c.scale(-1, 1); c.strokeStyle = INK; c.lineWidth = 2; c.lineJoin = 'round';
      c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(0, 10, 22, 6, 0, 0, 7); c.fill();
      c.fillStyle = cv.flash > 0 ? '#fff' : '#a0703a'; c.fillRect(-16, -6 + bob, 26, 12); c.strokeRect(-16, -6 + bob, 26, 12); c.fillStyle = cv.flash > 0 ? '#fff' : '#f2e6c8'; c.beginPath(); c.moveTo(-16, -6 + bob); c.quadraticCurveTo(-3, -22 + bob, 10, -6 + bob); c.fill(); c.stroke();
      for (const wx of [-10, 6]) { c.fillStyle = '#5a3a1a'; c.beginPath(); c.arc(wx, 7, 4.5, 0, 7); c.fill(); c.stroke(); c.beginPath(); c.moveTo(wx, 7); c.lineTo(wx + Math.cos(cv.t * 6 * cv.dir) * 4, 7 + Math.sin(cv.t * 6 * cv.dir) * 4); c.stroke(); }
      c.font = '14px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('🐴', 20, 0 + bob); c.restore();
      c.fillStyle = INK; c.fillRect(cv.x - 16, cv.y - 28, 32, 5); c.fillStyle = cv.hp / cv.maxHp > 0.4 ? '#8f6' : '#f55'; c.fillRect(cv.x - 15, cv.y - 27, 30 * Math.max(0, cv.hp / cv.maxHp), 3); });
    for (const L of this.looseShells || []) U(L.x, L.y, c => drawLooseShell(c, L, this.time));
    if (this.waves && this.waves.length) U(222, 99997, c => { for (const w of this.waves) { c.save(); c.fillStyle = 'rgba(80,170,255,0.28)'; c.fillRect(w.x - WAVE_W / 2, 60, WAVE_W, 660);
      const fx = w.x + w.dir * WAVE_W / 2; c.strokeStyle = 'rgba(235,250,255,0.9)'; c.lineWidth = 3; c.beginPath(); for (let y = 60; y <= 720; y += 10) { const xx = fx + Math.sin(y * 0.08 + this.time * 8) * 4; y === 60 ? c.moveTo(xx, y) : c.lineTo(xx, y); } c.stroke(); c.restore(); } });
    const td = this.tide; if (td) U(222, 99998, c => { const lava = this.Z.hazard === 'lava', top = td.y; c.save(); c.fillStyle = lava ? 'rgba(255,110,30,0.32)' : 'rgba(60,150,255,0.30)'; c.beginPath(); c.moveTo(20, TH);
      for (let x = 20; x <= 425; x += 10) c.lineTo(x, top + Math.sin(x * 0.06 + time * 2.4) * 4); c.lineTo(425, TH); c.closePath(); c.fill(); c.strokeStyle = lava ? 'rgba(255,200,90,0.8)' : 'rgba(190,230,255,0.85)'; c.lineWidth = 2; c.beginPath();
      for (let x = 20; x <= 425; x += 10) c[x === 20 ? 'moveTo' : 'lineTo'](x, top + Math.sin(x * 0.06 + time * 2.4) * 4); c.stroke();
      c.setLineDash([6, 6]); c.strokeStyle = 'rgba(255,80,80,0.7)'; c.beginPath(); c.moveTo(24, TIDE_DROWN); c.lineTo(421, TIDE_DROWN); c.stroke(); c.setLineDash([]); c.font = 'bold 10px "Fredoka", system-ui'; c.fillStyle = '#f88'; c.fillText('HIGH-WATER MARK', 30, TIDE_DROWN - 4); c.restore(); }, 1);
  }

  // ---------- enemies ----------
  spawnEnemy() {
    // Difficulty ramps with depth: early foes are big, wander a while, and wind up slowly.
    const f = this.node.floor || 0, ease = Math.max(0, 1 - f / 12); // 1 at the start → 0 by floor 12
    const fromLeft = Math.random() < 0.5, rd = this.L.road, y = rd ? rd[0] + Math.random() * (rd[1] - rd[0]) : 150 + Math.random() * 280; // a layout road keeps monsters in their own band
    const fast = this.node.zone === 'desert';
    const dmg = Math.round(this.enemyDmg * (this.node.type === 'elite' || this.node.type === 'boss' ? 1.5 : 1));
    const r = Math.round(11 + 7 * ease); // 18 early → 11 deep (was 28 → 15): fits the table, and shrinks to the ramp deck up there (rampFit)
    // Monsters arrive like the table is a real place: they haul themselves up over the side rail, or rise out of the land's bog / lava / sand
    const hz = !rd && this.hazards.length && Math.random() < 0.45 ? this.hazards[Math.floor(Math.random() * this.hazards.length)] : null;
    const ex = hz ? hz.x : fromLeft ? 20 + r : 425 - r, ey = hz ? hz.y : y;
    if (hz) { if (this.Z.hazard === 'mud') { this.mudRings.push({ x: ex, y: ey, life: 0.5 }); this.mudSpray(ex, ey, 8, { speed: 90, up: 240, size: 2 }); } else this.bumpRings.push({ x: ex, y: ey, r: r, life: 0.5, col: this.Z.accent || '#fd3' }); }
    this.enemies.push({ x: ex, y: ey, y0: ey, dir: fromLeft ? 1 : -1, stopX: 90 + Math.random() * 265, state: 'enter', enterT: 0, how: hz ? 'rise' : 'rail', side: fromLeft ? -1 : 1, seed: Math.random() * 100,
      hops: 1 + Math.round(2 * ease), // extra wander legs before the first wind-up
      speed: ((fast ? 130 : 90) + Math.random() * 30) * (1 - 0.35 * ease), hp: this.enemyHp, maxHp: this.enemyHp, dmg,
      windup: (fast ? 3.5 : 5) + 3 * ease, aim: 0,
      r, burn: 0, burnTick: 0, poison: 0, poisonTick: 2, frozen: 0, flash: 0, t: Math.random() * 6, icon: this.Z.enemy.icon });
    const ne = this.enemies[this.enemies.length - 1];
    { const pool = LAND_FOES[this.node.zone]; ne.kind = pool ? pool[Math.floor(Math.random() * pool.length)] : this.Z.enemy.kind || 'goblin'; ne.gore = ne.kind; ne.icon = FOE_ICON[ne.kind] || ne.icon; } // a mix of monsters per land
    { const mix = this.node.zone === 'coast' ? COAST_MIX : this.node.theme === 'tide' ? TIDE_MIX : null, fl = this.node.floor || 0, rr = Math.random(); // the shore's own monsters
      if (mix && rr < mix[0]) { ne.clam = true; ne.openK = 0; ne.speed *= CLAM_SPEED; ne.hops = 0;
        if (!this.clamWarned) { this.clamWarned = true; this.banner('GIANT CLAM! HIT IT WHILE ITS SHELL IS OPEN'); } return; }
      if (mix && rr < mix[0] + mix[1] && fl >= HERMIT_FROM) { ne.crab = true; ne.shell = HERMIT_SHELL; ne.nextSwing = this.time + 1 + Math.random() * 2;
        if (!this.crabWarned) { this.crabWarned = true; this.banner('HERMIT CRAB! HIT ITS FACE, NOT ITS SHELL'); } return; }
      if (mix && rr < mix[0] + mix[1] + mix[2] && fl >= TIDE_CALLER_FROM) { ne.caller = true; ne.hp = ne.maxHp = Math.round(ne.hp * TIDE_CALLER_HP);
        if (!this.callerWarned) { this.callerWarned = true; this.banner('TIDE CALLER! ITS WAVES SHOVE THE BALL'); } return; } }
    if ((this.node.floor || 0) >= CATCHER_FROM && this.node.type !== 'boss' && Math.random() < CATCHER_CHANCE) { ne.catcher = true; ne.hp = ne.maxHp = Math.round(ne.hp * CATCHER_HP);
      if (!this.catcherWarned) { this.catcherWarned = true; this.banner('SHIELD-BEARER! HIT IT FROM BEHIND'); } }
    if (!ne.catcher && (this.node.type === 'elite' || this.node.type === 'boss') && (this.node.floor || 0) >= HEX_FROM && Math.random() < HEX_CHANCE) { ne.hexer = true;
      if (!this.hexWarned) { this.hexWarned = true; this.banner('HEXER! BLOCK ITS BOLTS WITH THE BALL'); } }
    if (!ne.catcher && !ne.hexer) { const hag = this.node.bossKind === 'hag';
      if (hag ? Math.random() < HAG_WITCH_CHANCE : (this.run.act || 1) >= SHRINK_FROM_ACT && Math.random() < SHRINK_CHANCE) { ne.witch = true; ne.wither = hag;
        if (hag && !this.witherWarned) { this.witherWarned = true; this.banner('THE COVEN! EACH SPELL THAT LANDS SHRINKS YOU FOR GOOD'); }
        else if (!hag && !this.witchWarned) { this.witchWarned = true; this.banner('SHRINK-WITCH! BLOCK HER SPELLS WITH THE BALL'); } } }
    if (!ne.catcher && !ne.hexer && !ne.witch && !rd && (this.node.floor || 0) >= ATK_FROM && Math.random() < ATK_CHANCE) { // a monster with a job (monster attacks)
      const jobs = ['charger']; if (this.lanes.length) jobs.push('thief'); if (this.circles.some(c => c.kind === 'bumper')) jobs.push('nest');
      ne.role = jobs[Math.floor(Math.random() * jobs.length)]; ne.roleCd = this.time + 1.5 + Math.random() * 2;
      this.roleWarned = this.roleWarned || {}; if (!this.roleWarned[ne.role]) { this.roleWarned[ne.role] = true; this.banner(ATK_WARN[ne.role]); } }
  }
  roleStart(e) { // pick the job's target and walk there
    if (e.role === 'charger') { const i = Math.random() < 0.5 ? 0 : 1, f = this.flippers[i]; e.tf = i; e.tx = Math.max(60, Math.min(385, f.px + f.side * 40)); e.ty = f.py - 210; }
    else if (e.role === 'thief') { const lit = this.lanes.filter(l => l.lit); if (!lit.length) return false; e.tl = lit[Math.floor(Math.random() * lit.length)]; e.tx = e.tl.x; e.ty = e.tl.y + 44; }
    else if (e.role === 'nest') { const bs = this.circles.filter(c => c.kind === 'bumper' && !this.enemies.some(o => o !== e && o.nest === c && o.rs)); if (!bs.length) return false; e.nest = bs[Math.floor(Math.random() * bs.length)]; e.tx = e.nest.x; e.ty = e.nest.y - e.nest.r * 0.55; }
    else return false;
    e.rs = 'go'; e.goT = 0; return true;
  }
  roleEnd(e, cd = ATK_CD) { e.rs = null; e.roleCd = this.time + cd; e.touchT = 0; e.state = 'run'; e.y0 = Math.max(150, Math.min(560 + EXT, e.y)); e.dir = Math.random() < 0.5 ? 1 : -1; e.stopX = 60 + Math.random() * 325; if ((e.dir > 0) !== (e.stopX > e.x)) e.dir *= -1; }
  roleTick(e, dt) { // runs a monster's job; true = it is busy with it this frame
    if (!e.rs) { if (e.state !== 'run' || e.ramp || e.board || this.time < e.roleCd) return false; if (!this.roleStart(e)) { e.roleCd = this.time + 3; return false; } }
    if (e.frozen > 0) return true; // frozen: holds still, its timer paused
    if (e.rs === 'go') { e.goT += dt; const dx = e.tx - e.x, dy = e.ty - e.y0, d = Math.hypot(dx, dy), v = e.speed * 1.3 * dt;
      if (d > v && e.goT < 6) { e.x += dx / d * v; e.y0 += dy / d * v; e.y = e.y0 + Math.abs(Math.sin(e.t * 9)) * -4; e.dir = dx >= 0 ? 1 : -1; return true; }
      if (e.goT >= 6) { this.roleEnd(e, 3); return true; }
      e.x = e.tx; e.y = e.y0 = e.ty; e.rs = e.role === 'nest' ? 'hide' : 'wind'; e.windT = e.windMax = e.role === 'thief' ? THIEF_WIND : e.role === 'nest' ? NEST_WIND : ATK_WIND;
      if (e.role === 'nest') { e.nest.flash = 0.2; this.bumpRings.push({ x: e.nest.x, y: e.nest.y, r: e.nest.r, life: 0.4, col: '#ff7ad8' }); this.float('NESTING', e.x, e.y - e.r - 24, '#ff7ad8'); }
      return true; }
    if (e.rs === 'wind' || e.rs === 'hide') { e.windT -= dt; if (e.rs === 'wind') e.y = e.y0 + (e.windT < 0.8 ? (Math.random() - 0.5) * 3 : 0); if (e.windT > 0) return true;
      if (e.role === 'charger') { e.rs = 'dash'; e.dashT = 0; this.float('CHARGE!', e.x, e.y - e.r - 26, '#ff5a3c'); this.sfx('nudge', 0.6); return true; }
      if (e.role === 'thief') { const l = e.tl; if (l && l.lit) { l.lit = false; this.float('LANE STOLEN!', l.x, l.y + 24, '#ff7ad8'); this.bumpRings.push({ x: l.x, y: l.y, r: 14, life: 0.4, col: '#ff7ad8' }); this.sfx('hurt', 0.35); } this.roleEnd(e); return true; }
      if (e.role === 'nest') { const tx = 222, ty = 800 + EXT, d = Math.hypot(tx - e.x, ty - e.y) || 1; this.shots.push({ x: e.x, y: e.y, vx: (tx - e.x) / d * 240, vy: (ty - e.y) / d * 240, dmg: e.dmg, life: 8 }); e.throwT = this.time; this.float('AMBUSH!', e.x, e.y - e.r - 26, '#ff7ad8'); this.roleEnd(e); return true; } }
    if (e.rs === 'dash') { e.dashT += dt; const f = this.flippers[e.tf], L = this.flen(f), mx = f.px + f.side * Math.cos(f.a) * L * 0.55, my = f.py + Math.sin(f.a) * L * 0.55;
      const dx = mx - e.x, dy = my - e.y, d = Math.hypot(dx, dy) || 1, v = Math.min(d, CHARGE_SPEED * dt); e.x += dx / d * v; e.y += dy / d * v; e.y0 = e.y; e.dir = dx >= 0 ? 1 : -1;
      const [cx, cy] = segClosest(e.x, e.y, f.px, f.py, f.px + f.side * Math.cos(f.a) * L, f.py + Math.sin(f.a) * L);
      if (Math.hypot(e.x - cx, e.y - cy) < e.r + 5 || d < 6) { if (!e.touchT) e.touchT = this.time;
        if (this.time - (f.upT ?? -9) < CHARGE_WINDOW && !this.tilted && !(f.stunT > this.time)) { // flipped right on time: smashed up the table
          this.float('SMASHED!', e.x, e.y - e.r - 30, '#ffd84a'); this.roleEnd(e); this.damageEnemy(e, (e.hp + e.maxHp * 2) / (DMG_UNIT * (this.dmgMult || 1)) + 0.5, null, 'corpse', { x: f.side * 0.35, y: -0.94 }); return true; }
        if (this.time - e.touchT > CHARGE_GRACE) { this.hurt(e.dmg, 'charger'); this.float('RAMMED!', f.px + f.side * 30, f.py - 30, '#ff5a3c'); this.shake = Math.max(this.shake, 0.3);
          e.y -= 70; this.roleEnd(e); return true; } }
      if (e.dashT > 3) this.roleEnd(e, 3);
      return true; }
    return false;
  }
  crabTick(e, dt) { // claw swings on a timer; a bare crab heads for its loose shell
    if (e.shellT > 0) e.shellT -= dt; e.swingK = e.swingT > this.time ? Math.sin((1 - (e.swingT - this.time) / CRAB_SWING_T) * Math.PI) : 0;
    if ((e.state === 'run' || e.state === 'aim') && this.time >= (e.nextSwing ?? 0)) { e.swingT = this.time + CRAB_SWING_T; e.nextSwing = this.time + CRAB_SWING_EVERY[0] + Math.random() * (CRAB_SWING_EVERY[1] - CRAB_SWING_EVERY[0]); }
    const L = e.seek; if (!L) return;
    if (L.gone) { e.seek = null; if (e.bareFast) { e.speed /= CRAB_BARE_SPEED; e.bareFast = false; } return; }
    if (Math.abs(e.x - L.x) < 10) { L.gone = true; e.seek = null; e.shell = HERMIT_SHELL; e.bare = false; if (e.bareFast) { e.speed /= CRAB_BARE_SPEED; e.bareFast = false; } e.landT = this.time;
      this.float('NEW SHELL!', e.x, e.y - e.r - 26, '#ffb070'); this.bumpRings.push({ x: e.x, y: e.y, r: e.r, life: 0.4, col: '#ffb070' }); return; }
    if (e.state === 'run') { e.stopX = L.x; e.dir = L.x > e.x ? 1 : -1; e.hops = 1; } }
  crackShell(e) { e.shell--; e.shellT = 0.25; this.bumpRings.push({ x: e.x, y: e.y - e.r * 0.4, r: e.r * 0.7, life: 0.3, col: '#ffb070' });
    if (e.shell > 0) { this.float('CRACK! ' + e.shell + ' MORE', e.x, e.y - e.r - 26, '#ffb070'); return; }
    e.bare = true; e.speed *= CRAB_BARE_SPEED; e.bareFast = true; e.panicT = this.time + CRAB_PANIC; this.float('SHELL BROKEN!', e.x, e.y - e.r - 26, '#ffd84a'); this.puff(e.x, e.y - e.r * 0.3, 8);
    const side = e.x < 222 ? 1 : -1, L = { x: side > 0 ? Math.max(e.x + 150, 300) + Math.random() * 40 : Math.min(e.x - 150, 145) - Math.random() * 40, y: e.y0 ?? e.y, r: 9, crab: e, t: 0 }; // a loose shell turns up across the table
    this.looseShells.push(L); e.seek = L; if (e.state === 'aim') e.state = 'run'; e.stopX = L.x; e.dir = L.x > e.x ? 1 : -1; e.hops = 1;
    if (!this.swapWarned) { this.swapWarned = true; this.banner('IT WANTS A NEW SHELL! SMASH THE LOOSE ONE'); } }
  swat(b, e, nx, ny) { // the claw bats the ball off somewhere unexpected, spinning; never straight at the drain
    let a = 0; for (let i = 0; i < 30; i++) { a = Math.random() * 6.283; if (Math.sin(a) < 0.8 && Math.cos(a) * nx + Math.sin(a) * ny > -0.3) break; }
    b.vx = Math.cos(a) * CRAB_SWAT_SPEED; b.vy = Math.sin(a) * CRAB_SWAT_SPEED; b.spin = (Math.random() < 0.5 ? -1 : 1) * (THROW_SPIN[0] + Math.random() * (THROW_SPIN[1] - THROW_SPIN[0])); b.spinT = THROW_SPIN_T;
    e.hitCool = this.time + 0.3; e.swatT = this.time; this.float('SWAT!', e.x, e.y - e.r - 30, '#ff9a4a'); this.bumpRings.push({ x: b.x, y: b.y, r: 8, life: 0.35, col: '#ff9a4a' }); }
  waveTick(dt) { // tide callers' waves sweep across and shove the ball; loose shells go when their crab does
    if (this.looseShells && this.looseShells.length) this.looseShells = this.looseShells.filter(L => !L.gone && !(L.crab && L.crab.dead));
    if (!this.waves || !this.waves.length) return;
    for (const w of this.waves) { w.t += dt; w.x += w.dir * WAVE_SPEED * dt;
      for (const b of this.balls) if (!b.inLane() && !b.ramp && !b.heldBy && !(b.captured > 0) && b.y < 720 && Math.abs(b.x - w.x) < WAVE_W / 2) { b.vx += w.dir * WAVE_PUSH * dt; if (!w.hitB) { w.hitB = true; this.float('SWEPT!', b.x, b.y - 20, '#9fe0ff'); } } }
    this.waves = this.waves.filter(w => w.x > 0 && w.x < TW); }
  clamTick(e, dt) { // the shell opens for the end of the wind-up and just after the spit; rattles first so you can time the shot
    const open = (e.state === 'aim' && e.aim <= CLAM_OPEN) || this.time - (e.throwT ?? -9) < CLAM_LINGER, was = e.openK || 0;
    e.openK = open ? Math.min(1, was + dt / 0.18) : Math.max(0, was - dt / 0.12); e.tell = e.state === 'aim' && !open && e.aim <= CLAM_OPEN + CLAM_TELL;
    if (e.shellT > 0) e.shellT -= dt;
    if (was < 0.5 && e.openK >= 0.5) this.float('OPEN!', e.x, e.y - e.r - 26, '#8ff0ff'); }
  clamBlock(e, ball, source) { // a shut clam: the hit glances off, but it can still be set burning, poisoned or frozen through the shell
    let fx = '';
    if (source === 'ball' && ball) { if (ball.type === 'fire') { e.burn = Math.max(e.burn || 0, 4.5); fx = 'BURNING'; } if (ball.type === 'ice') e.frozen = Math.max(e.frozen || 0, 1.5);
      if (ball.venom > 0 || this.elem.poison) { e.poison += 1; fx = 'POISONED'; } if (ball.venom > 0) e.burn = Math.max(e.burn, 3); if (this.elem.burn) { e.burn = 4.5; fx = fx || 'BURNING'; } if (this.elem.frost) e.frozen = 4; }
    e.shellT = 0.25; this.bumpRings.push({ x: e.x, y: e.y - e.r * 0.2, r: e.r * 0.6, life: 0.25, col: '#fff' });
    if (!(e.clangT > this.time)) { e.clangT = this.time + 0.6; this.float(fx ? 'CLANG! ' + fx : 'CLANG! SHELL SHUT', e.x, e.y - e.r - 26, fx ? '#ffb070' : '#d8e4ee'); } }
  catchFace(e) { const fx = e.dir * 0.55, fy = 0.85, l = Math.hypot(fx, fy); return [fx / l, fy / l]; } // a shield-bearer's shield faces the way it walks and down toward you
  throwBack(b, e) { // the shield-bearer hurls the ball back down at you with a curving spin
    b.heldBy = null; const tx = 222 + (Math.random() - 0.5) * 220, ty = 770 + EXT, dx = tx - b.x, dy = ty - b.y, l = Math.hypot(dx, dy) || 1;
    b.vx = dx / l * THROW_SPEED; b.vy = dy / l * THROW_SPEED; b.spin = (Math.random() < 0.5 ? -1 : 1) * (THROW_SPIN[0] + Math.random() * (THROW_SPIN[1] - THROW_SPIN[0])); b.spinT = THROW_SPIN_T;
    e.hitCool = this.time + 0.4; e.throwT = 0.3; this.float('SPIN!', e.x, e.y - e.r - 30, '#ff9a4a'); this.bumpRings.push({ x: b.x, y: b.y, r: 8, life: 0.4, col: '#ff9a4a' }); }
  // ---- monsters and ramps: a monster walking the floor may head for a ramp that passes over its row and hop up onto it ----
  maybeBoard(e) {
    if (e.clam || e.crab || e.caller) return; // shore monsters stay on the sand
    if (!this.ramps || !this.ramps.length || Math.random() >= RAMP_BOARD_CHANCE) return;
    let best = null;
    for (const rp of this.ramps) { if (this.enemies.filter(o => o.ramp && o.ramp.rp === rp || o.board && o.board.rp === rp).length >= 2) continue;
      for (let s = rp.len * 0.12; s <= rp.len * 0.8; s += 8) { const q = this.rampPoint(rp, s), z = this.rampZ(rp, s), dy = Math.abs(q.y + z * 1.25 - e.y0);
        if (z > 12 && dy < 14 && q.x > 40 && q.x < 405 && (!best || dy < best.dy)) best = { rp, s, x: q.x + z * 0.9, dy }; } }
    if (best) { e.board = best; e.stopX = best.x; e.dir = best.x > e.x ? 1 : -1; }
  }
  goreOf(e) { return GORE[e && (e.witch || e.hexer || e.wither) ? 'witch' : e && e.gore || this.Z.enemy.kind || 'goblin'] || GORE.goblin; }
  gib(e, ball, big = 1) { // gore death, its own for each kind of monster (GORE): chunks fly along the hit, blood fountains, the floor gets painted
    const G = this.goreOf(e), kx = e.kx || 0, ky = e.ky || -1, sp = (G.spray || 1) * big, piece = (col, s, up) => { const a = Math.atan2(ky, kx) + (Math.random() - 0.5) * 2.6, v = (90 + Math.random() * 220) * Math.sqrt(big);
      this.mudAir.push({ x: e.x, y: e.y, z: e.r * 0.5, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6, vz: (140 + Math.random() * 220) * up, s, spin: Math.random() * 6, vs: (Math.random() - 0.5) * 20, chunk: true, col, splat: false }); };
    for (let i = 0; i < Math.round(G.n * big); i++) piece(G.chunks[i % G.chunks.length], e.r * (0.16 + Math.random() * 0.18), 1);
    for (const x of G.extra || []) for (let i = 0; i < Math.ceil(x.n * big); i++) piece(x.col, e.r * x.s * (0.8 + Math.random() * 0.4), 1.4);
    this.spurt(e.x, e.y, Math.round(36 * sp), ball, G.blood); this.spurt(e.x, e.y - e.r * 0.5, Math.round(14 * sp), null, G.blood);
    for (let i = 0; i < Math.round(4 * sp); i++) { const d = e.r * (0.6 + Math.random() * 1.8 * Math.sqrt(big)), a = Math.atan2(ky, kx) + (Math.random() - 0.5) * 1.8; this.splats.push({ x: e.x + Math.cos(a) * d, y: e.y + Math.sin(a) * d * 0.7, r: e.r * (0.25 + Math.random() * 0.35), life: GORE_LIFE, born: this.time, seed: Math.random() * 1000, col: G.blood }); }
    while (this.splats.length > GORE_MAX) this.splats.shift();
    this.bumpRings.push({ x: e.x, y: e.y, r: e.r * 1.2 * big, life: 0.35, col: G.blood[2] }); this.shake = Math.max(this.shake, 0.18 * Math.min(2.5, big));
  }
  // a boss battle won: every monster still standing bursts at once and blood rains across the table
  bossFinale() {
    if (!SETTINGS.gore) return; const G = this.goreOf(null);
    for (const e of this.enemies) if (!e.dead) { e.dead = true; this.enemyKills++; this.gib(e, null, GORE_BOSS); this.splats.push({ x: e.x, y: e.y + e.r * 0.4, r: e.r * 2.2, life: GORE_LIFE * 2, born: this.time, seed: Math.random() * 1000, col: this.goreOf(e).blood }); }
    for (let i = 0; i < 14; i++) { const x = 60 + Math.random() * 325, y = 140 + Math.random() * 420; this.spurt(x, y, 10, null, G.blood); this.splats.push({ x, y, r: 6 + Math.random() * 14, life: GORE_LIFE * 2, born: this.time, seed: Math.random() * 1000, col: G.blood }); }
    while (this.splats.length > GORE_MAX * 2) this.splats.shift();
    this.shake = Math.max(this.shake, 0.6);
  }
  puff(x, y, n) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = 20 + Math.random() * 50; this.mudAir.push({ x, y, z: 1, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.5, vz: 40 + Math.random() * 60, s: 1.4 + Math.random(), spin: 0, vs: 0, col: 'rgba(235,228,210,0.85)', splat: false }); } }
  // Hand-animated feel: every monster pose is built here and drawn "on twos" (poses step 12 times a second, like drawn frames), with a slight
  // line boil, anticipation before each jump, squash and stretch, arcs, flips and a wobbly settle on every landing. Both 2D and pixel read it.
  monPose(e) {
    const P = { dx: 0, dy: 0, sx: 1, sy: 1, rot: 0, clip: null, smear: null }, tt = Math.floor((e.t || 0) * 12) / 12, fr = Math.floor(this.time * 12);
    const boil = Math.sin((fr >> 1) * 12.9898 + (e.seed || 0) * 78.233) % 1; P.rot += boil * 0.03; P.sx += boil * 0.025; P.sy -= boil * 0.025;
    const ease = q => q < 0.5 ? 2 * q * q : 1 - 2 * (1 - q) * (1 - q), r = e.r, hurt = 1 - Math.max(0, e.hp) / e.maxHp;
    const land = this.time - (e.landT ?? -9); if (land < 0.4) { const k = land / 0.4, a = Math.exp(-k * 4) * Math.cos(k * 10) * 0.32; P.sx *= 1 + a; P.sy *= 1 - a; }
    if (e.state === 'dead') { const q = e.dieT / 0.5; P.dy = -Math.sin(Math.min(1, q) * Math.PI) * 26; P.rot += e.dir * q * 11; const s = 1 - 0.5 * Math.max(0, q - 0.5) * 2; P.sx *= s; P.sy *= s; P.smear = [-e.vx, -e.vy]; return P; }
    if (e.state === 'run' && !e.witch && !e.clam) { const ph = tt * 9, h = Math.abs(Math.sin(ph)), c = 1 - h; P.sy *= 1 - 0.16 * c ** 3 + 0.08 * h; P.sx *= 1 + 0.16 * c ** 3 - 0.05 * h; P.rot += e.dir * 0.09 + Math.sin(ph) * 0.08;
      if (hurt > 0.6 && Math.floor(ph / Math.PI) % 2) { P.sy *= 0.92; P.rot += e.dir * 0.12; P.dy += 2; } } // badly hurt: limps on one leg
    else if (hurt > 0.3) P.sy *= 1 + Math.sin(tt * 14) * 0.035 * hurt; // panting
    if (e.witch) { const hov = Math.sin(this.time * 3 + (e.seed || 0)); P.dy += -6 + hov * 3; // witches float: a slow bob, leaning into the glide
      if (e.state === 'run') { P.rot += e.dir * 0.14 + Math.sin(this.time * 2 + (e.seed || 0)) * 0.05; P.sx *= 1 + hov * 0.03; P.sy *= 1 - hov * 0.03; }
      if (e.state === 'aim') { const w = 1 - e.aim / e.windup; P.dy -= 12 * w; P.rot += Math.sin(tt * 7) * 0.1 * w; P.sx *= 1 - 0.06 * w; P.sy *= 1 + 0.1 * w; } } // rises as the spell gathers, swaying
    if (e.clam) { const o = e.openK || 0; // clams shuffle in little hops, squat while shut, and swell a touch as they open
      if (e.state === 'run') { const ph = (tt * 9) % Math.PI, h = Math.sin(ph); P.dy -= h * 5; P.sy *= 1 - 0.12 * (1 - h) ** 3; P.sx *= 1 + 0.12 * (1 - h) ** 3; P.rot += e.dir * 0.06 * h; }
      if (e.state === 'aim') { P.sy *= 1 + 0.08 * o; P.dy -= 2 * o; } }
    if (e.state === 'aim' && !e.witch && !e.clam) { const w = 1 - e.aim / e.windup; P.sx *= 1 + 0.14 * w; P.sy *= 1 - 0.1 * w; P.rot -= e.dir * 0.2 * w + Math.sin(tt * 30) * 0.03 * w; } // rears back, puffing up
    const th = this.time - (e.throwT ?? -9); if (th < 0.4) { const l = Math.sin(th / 0.4 * Math.PI); P.rot += e.dir * 0.4 * l; P.dx += e.dir * 7 * l; P.sx *= 1 + 0.2 * l; P.sy *= 1 - 0.12 * l; }
    if (e.hitT > 0) { const k = e.hitT / 0.4; P.dx += (e.kx || 0) * k * k * 10 + (fr & 1 ? 2 : -2) * k; P.dy += (e.ky || 0) * k * k * 10; } // knocked back along the hit, shuddering
    if (e.state === 'climb') { if (e.climbT < 0.18) { const k = e.climbT / 0.18; P.sx *= 1 + 0.32 * k; P.sy *= 1 - 0.3 * k; } // crouch...
      else { const q = Math.min(1, (e.climbT - 0.18) / 0.5); P.sx *= 0.86; P.sy *= 1.18; P.rot += e.dir * 6.283 * ease(q); P.smear = [0, 1]; } } // ...and a front flip up onto the deck
    if (e.state === 'fall') { P.rot += e.dir * e.fallT * 15; P.sx *= 0.9; P.sy *= 1.1; P.smear = [0, -1]; }
    if (e.state === 'enter') { const k = e.enterT / ENTER_T;
      if (e.how === 'rail' && e.witch) { P.clip = { x: e.side < 0 ? 18 : 427, side: e.side }; const q = Math.min(1, k / 0.85); // a witch swoops in over the rail in one long dive
        P.dx = e.side * r * 3 * (1 - ease(q)); P.dy = -Math.sin(q * Math.PI) * 30 - 6; P.rot += -e.side * 0.35 * (1 - q); if (q < 0.8) P.smear = [e.side, 0.4]; }
      else if (e.how === 'rail') { P.clip = { x: e.side < 0 ? 18 : 427, side: e.side };
        if (k < 0.3) { const q = k / 0.3; P.dx = e.side * r * (2.3 - 1.1 * (1 - (1 - q) ** 3)); P.rot += Math.sin(tt * 22) * 0.1 * q; } // peeks up over the rail, wriggling
        else if (k < 0.42) { const q = (k - 0.3) / 0.12; P.dx = e.side * r * 1.2; P.sx *= 1 + 0.25 * q; P.sy *= 1 - 0.25 * q; } // gathers itself
        else if (k < 0.8) { const q = (k - 0.42) / 0.38; P.dx = e.side * r * 1.2 * (1 - ease(q)); P.dy = -Math.sin(q * Math.PI) * 24; P.rot += -e.side * 6.283 * ease(q); P.sx *= 0.85; P.sy *= 1.2; P.smear = [e.side, 0]; } } // cartwheels over
      else { P.clip = { y: e.y + r * 0.85 };
        if (k < 0.65) { const q = k / 0.65; P.dy = (1 - q) ** 2 * r * 2.3; P.rot += Math.sin(tt * 18) * 0.16 * (1 - q); } // hauls itself up out of the muck
        else { const q = (k - 0.65) / 0.35; P.dy = -Math.sin(q * Math.PI) * 16; P.sx *= 1 - 0.15 * Math.sin(q * Math.PI); P.sy *= 1 + 0.2 * Math.sin(q * Math.PI); P.clip = null; } } } // and pops free
    return P;
  }
  drawPosed(c, e) { // a monster in its hand-animated pose (see monPose), with its wounds showing
    const P = this.monPose(e), fy = e.y + e.r * 0.8, r = e.r, hurt = e.state === 'dead' ? 0 : 1 - Math.max(0, e.hp) / e.maxHp;
    c.save();
    if (P.clip) { c.beginPath(); if (P.clip.y != null) c.rect(-50, -50, TW + 100, P.clip.y + 50); else c.rect(P.clip.side < 0 ? P.clip.x : -50, -50, P.clip.side < 0 ? TW + 50 : P.clip.x + 50, TH + 100); c.clip(); }
    if (P.smear) { const [mx, my] = P.smear, L = Math.hypot(mx, my) || 1, ux = mx / L, uy = my / L; c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineCap = 'round'; c.lineWidth = 2; // speed lines trailing the move
      for (const o of [-0.6, 0, 0.6]) { const px = e.x + P.dx - uy * o * r, py = e.y + P.dy + ux * o * r; c.beginPath(); c.moveTo(px + ux * r * 1.1, py + uy * r * 1.1); c.lineTo(px + ux * r * (1.9 - Math.abs(o)), py + uy * r * (1.9 - Math.abs(o))); c.stroke(); } }
    if (e.hitT > 0) drawImpact(c, e);
    c.translate(e.x + P.dx, fy + P.dy); c.scale(P.sx, P.sy); c.translate(0, -r * 0.8); c.rotate(P.rot); c.translate(-e.x, -e.y);
    const keep = e.flash; if (e.state === 'dead') e.flash = Math.floor(e.dieT * 16) % 2 ? 0.1 : 0;
    drawMonster(c, e, e.kind || this.Z.enemy.kind || 'goblin'); e.flash = keep;
    if (e.catcher && e.state !== 'dead') { const [fx, fy] = this.catchFace(e), sx = e.x + fx * e.r * 0.9, sy = e.y + fy * e.r * 0.6, ready = !(e.catchCd > this.time); c.save(); c.translate(sx, sy); c.rotate(Math.atan2(fy, fx) - Math.PI / 2);
      c.fillStyle = ready ? '#9aa6b6' : '#5a6270'; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(-e.r * 0.7, -3); c.lineTo(e.r * 0.7, -3); c.lineTo(e.r * 0.55, 5); c.lineTo(0, 9); c.lineTo(-e.r * 0.55, 5); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#e8b04a'; c.fillRect(-1.5, -2, 3, 9); c.restore(); }
    if (e.coat > 0.05 && e.state !== 'dead') { const k = e.coat, r0 = e.r; c.save(); c.globalAlpha = Math.min(1, k * 1.3); // hazard coat on the body
      if (e.hazKind === 'mud') { c.fillStyle = '#6a4520'; c.strokeStyle = INK; c.lineWidth = 1; for (const [dx, dy, s] of [[-0.45, 0.35, 0.32], [0.1, 0.5, 0.36], [0.5, 0.3, 0.26], [-0.1, 0.1, 0.22], [0.3, -0.1, 0.18]]) { c.beginPath(); c.ellipse(e.x + dx * r0, e.y + dy * r0, s * r0, s * r0 * 0.75, 0, 0, 7); c.fill(); }
        const dr = (this.time * 1.5 + (e.seed || 0)) % 1; c.fillRect(e.x - r0 * 0.3, e.y + r0 * 0.6, 2, 2 + dr * 5); c.fillRect(e.x + r0 * 0.35, e.y + r0 * 0.55, 2, 1 + ((dr + 0.5) % 1) * 5); }
      if (e.hazKind === 'sand') { c.fillStyle = '#e8cc88'; for (let i = 0; i < 8; i++) c.fillRect(e.x + Math.cos(i * 2.4) * r0 * 0.6, e.y + r0 * 0.2 + Math.sin(i * 1.7) * r0 * 0.4, 2, 2); }
      if (e.hazKind === 'thicket') { c.fillStyle = '#4a9a30'; for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(e.x + Math.cos(i * 1.9) * r0 * 0.6, e.y + Math.sin(i * 2.3) * r0 * 0.5, 3.5, 2, i, 0, 7); c.fill(); } }
      if (e.hazKind === 'ice') { c.strokeStyle = 'rgba(200,240,255,0.9)'; c.lineWidth = 1.5; c.beginPath(); c.arc(e.x, e.y, r0 * 0.9, 3.6, 5.4); c.stroke(); c.fillStyle = '#e8faff'; c.fillRect(e.x - r0 * 0.4, e.y - r0 * 0.5, 2, 2); }
      if (e.hazKind === 'lava') { for (let i = 0; i < 3; i++) { const fy = (this.time * 2 + i / 3 + (e.seed || 0)) % 1; c.fillStyle = `rgba(255,${140 + 80 * fy | 0},40,${1 - fy})`; c.beginPath(); c.arc(e.x + (i - 1) * r0 * 0.4, e.y - r0 * 0.3 - fy * r0, 3 - fy * 2, 0, 7); c.fill(); } }
      c.restore(); }
    // wounds, so you can read how hurt it is at a glance: scuffs, then a sticking plaster, then a second one
    if (hurt > 0.2) { c.strokeStyle = SETTINGS.gore ? 'rgba(170,15,25,0.85)' : 'rgba(60,20,20,0.7)'; c.lineWidth = 1.3; c.lineCap = 'round'; for (let i = 0; i < 3; i++) { const x = e.x - r * 0.35 + i * 3.5, y = e.y + r * 0.05; c.beginPath(); c.moveTo(x, y - 3); c.lineTo(x + 2, y + 3); c.stroke(); } }
    const plaster = (x, y, a) => { c.save(); c.translate(x, y); c.rotate(a); const w = r * 0.62, h = r * 0.24; c.fillStyle = '#f3d2a2'; c.strokeStyle = INK; c.lineWidth = 1.2;
      c.beginPath(); c.roundRect ? c.roundRect(-w / 2, -h / 2, w, h, h / 2) : c.rect(-w / 2, -h / 2, w, h); c.fill(); c.stroke(); c.fillStyle = '#d9a873'; c.fillRect(-h / 2, -h / 2 + 1, h, h - 2);
      c.fillStyle = 'rgba(120,70,40,0.6)'; for (const dx of [-w * 0.32, w * 0.32]) { c.beginPath(); c.arc(dx, 0, 0.8, 0, 7); c.fill(); } c.restore(); };
    const gash = (x, y, a, L) => { c.save(); c.translate(x, y); c.rotate(a); c.strokeStyle = INK; c.lineWidth = 3.4; c.beginPath(); c.moveTo(-L, 0); c.quadraticCurveTo(0, -1.5, L, 0); c.stroke(); // an open, bleeding cut
      c.strokeStyle = '#c8141f'; c.lineWidth = 2; c.stroke(); c.fillStyle = '#c8141f'; const drip = (this.time * 3 + (e.seed || 0)) % 1; c.fillRect(L * 0.2 - 0.8, 0, 1.6, 2 + drip * 4); c.restore(); };
    if (SETTINGS.gore) { if (hurt > 0.4) gash(e.x + r * 0.25, e.y - r * 0.4, 0.6, r * 0.32); if (hurt > 0.7) { gash(e.x - r * 0.3, e.y + r * 0.1, -0.5, r * 0.28); gash(e.x + r * 0.05, e.y + r * 0.3, 0.2, r * 0.2); } }
    else { if (hurt > 0.4) plaster(e.x + r * 0.3, e.y - r * 0.45, 0.6); if (hurt > 0.7) plaster(e.x - r * 0.3, e.y + r * 0.1, -0.5); }
    c.restore();
    if (hurt > 0.5 && e.state !== 'enter') { const ph = (this.time * 1.4 + (e.seed || 0)) % 1, x = e.x + P.dx + r * 0.85, y = e.y + P.dy - r * 0.8 + ph * 8; // a bead of sweat runs down
      c.save(); c.globalAlpha = 1 - ph; c.fillStyle = '#9fdcff'; c.strokeStyle = INK; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y - 4); c.quadraticCurveTo(x + 3, y + 1, x, y + 2.5); c.quadraticCurveTo(x - 3, y + 1, x, y - 4); c.fill(); c.stroke(); c.restore(); }
    if (e.hitT > 0) drawDizzy(c, e, this.time);
  }
  // Monsters react to the land's hazard: mud coats them and slows them (the coat wears off slowly), sand and thicket bog them down,
  // ice makes them skid faster, lava sets them alight and they run. Floor monsters only: one up on a ramp is above it all.
  hazardReact(e, dt) {
    const kind = this.Z.hazard, cfg = MON_HAZ[kind]; if (!cfg) return;
    let inside = false; if (!e.ramp && !(e.z > 0) && e.state !== 'enter') for (const h of this.hazards) if (Math.hypot(e.x - h.x, (e.y0 ?? e.y) - h.y) < h.r * (this.hazardScale || 1)) { inside = true; break; }
    if (inside && !e.hazIn) { // stepping in: a splash and a word
      if (kind === 'mud') { this.mudRings.push({ x: e.x, y: e.y + e.r * 0.6, life: 0.4 }); this.mudSpray(e.x, e.y + e.r * 0.5, 5, { speed: 70, up: 180, size: 1.6 }); }
      this.float({ mud: 'MUDDY', sand: 'BOGGED', thicket: 'TANGLED', ice: 'SKIDDING', lava: 'BURNING!' }[kind], e.x, e.y - e.r - 14, { mud: '#c8955a', sand: '#ec7', thicket: '#7c4', ice: '#9ef', lava: '#f84' }[kind]); }
    e.hazIn = inside; e.hazKind = kind;
    if (inside) e.coat = 1; else e.coat = Math.max(0, (e.coat || 0) - cfg[1] * dt);
    if (kind === 'lava' && inside) e.burn = Math.max(e.burn || 0, 3);
    if (kind === 'mud' && e.coat > 0.3 && Math.random() < dt * 3 * e.coat) this.mudSpray(e.x + (Math.random() - 0.5) * e.r, e.y + e.r * 0.4, 1, { speed: 15, up: 40, size: 1.3 }); // drips as it plods on
  }
  hazSpeed(e) { const cfg = MON_HAZ[e.hazKind]; if (!cfg || !(e.coat > 0)) return 1; const k = e.hazKind === 'mud' ? e.coat : (e.hazIn ? 1 : 0); return 1 + (cfg[0] - 1) * k; }
  shrinkFlipper(f, s) { // a shrink spell reached a flipper: that one is shorter for a while; a withering spell also takes a little off both for good
    f.shrinkT = this.time + SHRINK_TIME; this.shake = Math.max(this.shake, 0.2); this.bumpRings.push({ x: s.x, y: s.y, r: 10, life: 0.4, col: '#7dff6a' });
    if (s.wither && (this.run.flipShrink || 0) < WITHER_MAX - 1e-9) { this.run.flipShrink = Math.round(Math.min(WITHER_MAX, (this.run.flipShrink || 0) + WITHER_STEP) * 100) / 100;
      this.float('WITHERED! FLIPPERS ' + Math.round(this.run.flipShrink * 100) + '% SHORTER FOR GOOD', s.x, s.y - 14, '#7dff6a'); }
    else this.float('FLIPPER SHRUNK!', s.x, s.y - 14, '#7dff6a'); }
  flen(f) { return f.len || this.flipLen; } // a flipper's current length: paddle/curse base, minus withering (whole run) and any shrink spell
  rampFit(e) { return 1 - (1 - Math.min(1, RAMP_MON_R / e.r)) * Math.min(1, (e.z || 0) / 12); } // up on a ramp a monster shrinks to fit between the rails
  rampLeg(e) { const R = e.ramp, rp = R.rp; R.stop = rp.len * (0.12 + Math.random() * 0.66); R.dir = R.stop > R.s ? 1 : -1; } // next spot along the deck
  hopOffRamp(e) { const R = e.ramp; e.ramp = null; e.state = 'fall'; e.fallT = 0; e.z0 = e.z || 0; e.y0 = e.y; } // jumps (or is knocked) down to the floor
  rampHits(b, R) { // a ball riding a ramp bowls over monsters standing on that ramp: extra damage, and they fall off
    for (const e of this.enemies) {
      if (e.dead || !e.ramp || e.ramp.rp !== R.rp || e.hitCool > this.time || Math.abs(e.ramp.s - R.s) > e.r + BR) continue;
      e.hitCool = this.time + 0.3; const d = Math.round(this.ballDamage(Math.abs(R.v)) * RAMP_KNOCK_MULT);
      this.float('KNOCKED OFF!', e.x, e.y - e.r - 30, '#ffd84a'); this.damageEnemy(e, d, null, 'ball'); this.shake = Math.max(this.shake, 0.12);
      if (!e.dead) this.hopOffRamp(e); R.v *= 0.85;
    }
  }
  dust(x, y) { for (let i = 0; i < 6; i++) { const a = Math.PI + Math.random() * Math.PI; this.mudAir.push({ x, y, z: 2, vx: Math.cos(a) * 60, vy: Math.sin(a) * 20, vz: 80 + Math.random() * 80, s: 1.6, spin: 0, vs: 0, col: 'rgba(220,210,190,0.8)', splat: false }); } }
  heal(n) { const r = this.run; const h = Math.min(r.maxHp - r.hp, n); r.hp += h; if (h > 0) this.float('+' + h + ' HP', 222, 760 + EXT, '#6f6'); }
  hurt(n, why) {
    if (this.cashing > 0) return; // departing: no more damage
    n = Math.max(1, Math.round(n * this.dmgTaken));
    this.run.hp -= n; this.shake = 0.35; this.pilotHit = 0.5; this.sfx('hurt', Math.min(1, 0.4 + n / 20));
    this.float('-' + n + ' HP' + (why ? ' ' + why : ''), 222, 770 + EXT, '#f44');
    if (this.run.hp <= 0) { this.run.hp = 0; this.finish(false); }
  }
  // ---- spinners: the ball flicks the plate; it turns about 1 + speed/150 times, slowing like metal on an axle ----
  spinKick(sp, b) {
    const n = 1 + Math.abs(b.vy) / 150, w0 = (n * 6.2832 * SPIN_DRAG + 1.5) * (b.vy < 0 ? 1 : -1);
    sp.av = sp.av && Math.sign(sp.av) === Math.sign(w0) ? sp.av + w0 : w0; sp.ball = b; sp.flash = 0.12; if (!sp.showT) sp.burst = 0; sp.showT = 1;
    this.sfx('spinner', Math.abs(b.vy) / 1800, b.x); this.fire('onHit', 'spinner', b);
  }
  spinTick(sp) { // one full turn: score it (no pop-up per spin; the spinner shows its own count), charge the whirl
    const c = this.combo, ct = this.comboT; this.award('spinner', this.s.spinner, undefined, undefined, sp.ball); this.combo = c; this.comboT = ct;
    this.progress('spinner', 1); sp.burst++; sp.showT = 1; sp.flash = 0.06; this.fire('onSpin', sp);
    const every = this.fire('spinEvery') || SPIN_WHIRL_EVERY;
    if (++this.spinCharge >= every) { if (this.whirl(sp)) this.spinCharge = 0; else this.spinCharge = every; } // no monster around: it stays charged
  }
  whirl(sp) { // a little cyclone flies off the spinner at the nearest monster
    const e = this.nearestEnemy(sp.x, sp.y); if (!e) return false;
    this.whirls.push({ x: sp.x, y: sp.y, e, hops: this.fire('whirlHops') || 0, hit: [], t: 0 }); this.float('WHIRL!', sp.x, sp.y - 18, '#8ff'); return true;
  }
  nearestEnemy(x, y, skip = []) { let best = null, bd = 1e9; for (const e of this.enemies) { if (e.dead || skip.includes(e)) continue; const d = Math.hypot(e.x - x, e.y - y); if (d < bd) { bd = d; best = e; } } return best; }
  stepWhirl(w, dt) {
    w.t += dt; if (w.t > 4) { w.dead = true; return; }
    if (!w.e || w.e.dead) { w.e = this.nearestEnemy(w.x, w.y, w.hit); if (!w.e) { w.dead = true; return; } }
    const dx = w.e.x - w.x, dy = w.e.y - w.y, d = Math.hypot(dx, dy) || 1, v = 460 * dt;
    if (d <= v + w.e.r * 0.6) { this.damageEnemy(w.e, SPIN_WHIRL_DMG, null, 'spinner'); w.hit.push(w.e); w.x = w.e.x; w.y = w.e.y;
      if (w.hops-- > 0) w.e = this.nearestEnemy(w.x, w.y, w.hit); else w.dead = true; if (!w.e) w.dead = true; return; }
    w.x += dx / d * v; w.y += dy / d * v;
  }
  quake() { // Earthquake gadget: a big shake that doesn't touch the tilt meter
    for (const b of this.balls) if (!b.inLane() && !b.captured) { b.vx += (Math.random() - 0.5) * 300; b.vy -= 420; }
    for (const e of this.enemies) if (!e.dead) this.damageEnemy(e, 2, null, 'quake');
    this.shake = 0.5; this.banner('EARTHQUAKE!');
  }
  momentum(b) { return Math.min(1, 0.05 * Math.floor(b.mom || 0)); } // Perpetual Motion: +5% per second moving, max +100%
  wildBonus(b) { return this.relics.some(r => r.wild) ? Math.min(1.5, 0.1 * (b.wild || 0)) : 0; } // Wildfire Orb: +10%/s untouched by flippers, max +150%
  ballDamage(v) {
    let f = Math.max(DMG_MIN_F, Math.min(DMG_MAX_F, v / DMG_REF_SPEED));
    if (this.slowHeavy) f = Math.max(f, DMG_MAX_F + DMG_MIN_F - f); // Millstone: slow hits land as hard as fast ones
    return Math.max(1, Math.round(DMG_UNIT * this.s.damage * f * this.dmgMult));
  }
  spurt(x, y, n, ball, col) {
    const bx = ball ? ball.vx : 0, by = ball ? ball.vy : 0, bs = Math.hypot(bx, by) || 1; col = col || this.goreOf(null).blood;
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, sp = 60 + Math.random() * 180;
      this.blood.push({ x, y, vx: Math.cos(a) * sp + bx / bs * 120, vy: Math.sin(a) * sp - 120 + by / bs * 60, life: 0.35 + Math.random() * 0.35, s: 1.8 + Math.random() * 2.6, col }); }
    if (this.blood.length > 400) this.blood.splice(0, this.blood.length - 400);
  }
  onKill(e, over) { // every kill: a freeze frame, the streak call-out, an overkill launches the body, and the Bloodlust meter fills
    const k = this.kills; k.n = this.time - k.t < KILL_CHAIN_T ? k.n + 1 : 1; k.t = this.time; k.best = Math.max(k.best, k.n);
    this.hitStop = Math.max(this.hitStop, k.n >= 3 ? 0.11 : over ? 0.08 : 0.045);
    this.pxKick = Math.max(this.pxKick, over ? 3.5 : 1.5 + Math.min(3, k.n * 0.7)); this.shake = Math.max(this.shake, 0.12 + Math.min(0.3, k.n * 0.06));
    if (k.n >= 2) {
      const call = KILL_CALLS[Math.min(k.n, KILL_CALLS.length - 1)] + (k.n >= KILL_CALLS.length ? ' ×' + k.n : '');
      this.callout = { text: call, col: k.n >= 4 ? '#ff3a3a' : k.n === 3 ? '#ff8a2a' : '#ffd84a', life: 1.1, max: 1.1, size: Math.min(4, k.n) };
      this.award('enemy', this.s.enemy * 0.5 * k.n, e.x, e.y - 44); this.sfx('enemy', Math.min(1, 0.5 + k.n * 0.12), e.x);
    }
    if (over) {
      if (k.n < 2) this.callout = { text: 'OVERKILL!', col: '#ff5a3c', life: 0.9, max: 0.9, size: 2 };
      const kx = e.kx ?? 0, ky = e.ky ?? -1, sp = Math.hypot(kx, ky) || 1, G = this.goreOf(e);
      this.corpses.push({ x: e.x, y: e.y, vx: kx / sp * CORPSE_SPEED, vy: (sp > 0.01 ? ky : -1) / sp * CORPSE_SPEED, r: Math.max(8, e.r * 0.7), life: CORPSE_LIFE, spin: 0, hit: [e], col: (G.blood || ['#7a0a10', '#a01018', '#c8141f'])[2], skin: e.col || '#6a8a3a' });
    }
    if (!(this.buffs.rampage > 0)) { this.lust = Math.min(LUST_MAX, this.lust + 1 + (k.n >= 2 ? 1 : 0) + (over ? 1 : 0));
      if (this.lust >= LUST_MAX) { this.lust = 0; this.buffs.rampage = RAMPAGE_T; this.banner('RAMPAGE! DOUBLE DAMAGE'); this.shake = Math.max(this.shake, 0.45); this.pxKick = 5; this.sfx('multiball', 0.9); } }
  }
  corpseTick(dt) { // overkilled bodies fly along the hit and bowl into other monsters
    for (const c of this.corpses) {
      c.life -= dt; c.x += c.vx * dt; c.y += c.vy * dt; c.vx *= 1 - dt * 1.2; c.vy *= 1 - dt * 1.2; c.spin += dt * 16;
      if (c.x < 24 || c.x > TW - 56) { c.vx = -c.vx; c.x = Math.max(24, Math.min(TW - 56, c.x)); } if (c.y < 40) { c.vy = Math.abs(c.vy); c.y = 40; }
      if (SETTINGS.gore && Math.random() < dt * 30) this.blood.push({ x: c.x, y: c.y, vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60, life: 0.4, s: 2 + Math.random() * 2, col: [c.col, c.col, c.col] });
      const sp = Math.hypot(c.vx, c.vy) || 1;
      for (const o of this.enemies) if (!o.dead && !c.hit.includes(o) && Math.hypot(o.x - c.x, o.y - c.y) < o.r + c.r) {
        c.hit.push(o); this.float('BOWLED!', o.x, o.y - o.r - 34, '#ffb03a'); this.damageEnemy(o, CORPSE_DMG, null, 'corpse', { x: c.vx / sp, y: c.vy / sp }); c.vx *= 0.75; c.vy *= 0.75; }
    }
    if (this.corpses.length) this.corpses = this.corpses.filter(c => c.life > 0);
  }
  damageEnemy(e, dmg, ball, source, dir) {
    if (e.dead) return;
    if (e.clam && (e.openK || 0) < 0.5 && source !== 'burn' && source !== 'poison') return this.clamBlock(e, ball, source);
    if (source === 'ball') this.sfx('monsterHit', ball ? 0.3 + Math.hypot(ball.vx, ball.vy) / 2200 : 0.6, e.x); else dmg = Math.round(dmg * DMG_UNIT * this.dmgMult);
    if (this.wiz && this.wiz.t > 0) dmg *= this.wiz.full ? 2 : 1.5; // wizard mode
    if (this.buffs.rampage > 0) dmg = Math.round(dmg * RAMPAGE_DMG); // Bloodlust full: every hit lands double
    e.hp -= dmg;
    if ((e.rs === 'wind' || e.rs === 'dash') && source !== 'corpse' || e.rs === 'go' && source === 'ball') { if (e.hp > 0) this.float('STOPPED!', e.x, e.y - e.r - 40, '#9af0a8'); this.roleEnd(e); } // hit while it winds up: the attack is off e.flash = 0.15; e.hitT = 0.4; if (e.hp > 0 && !SETTINGS.gore) this.puff(e.x, e.y - e.r * 0.3, 3); e.hitBig = dmg >= DMG_UNIT * 1.6 || dmg >= e.maxHp;
    { const bv = ball ? Math.hypot(ball.vx, ball.vy) : 0; e.kx = bv ? ball.vx / bv : dir ? dir.x : 0; e.ky = bv ? ball.vy / bv : dir ? dir.y : -1;
      if (ball) { e.x = Math.max(30, Math.min(415, e.x + e.kx * (e.hitBig ? 14 : 8))); e.y0 = (e.y0 ?? e.y) + e.ky * (e.hitBig ? 8 : 4); if (this.L.road) e.y0 = Math.max(this.L.road[0], Math.min(this.L.road[1], e.y0)); } }
    if (SETTINGS.gore) this.spurt(e.x, e.y, Math.min(14, 3 + dmg / 3), ball, this.goreOf(e).blood);
    if (SETTINGS.dmgNums) { const big = dmg >= e.maxHp || dmg >= DMG_UNIT * 1.6, weak = source === 'ball' && dmg < DMG_UNIT * 0.7;
      this.dmgFloats.push({ text: String(dmg), x: e.x + (Math.random() - 0.5) * 14, y: e.y - e.r - 6, life: 0.9, col: weak ? '#c9c2d8' : big ? '#ff5a3c' : '#ffd84a', size: weak ? 15 : big ? 26 : 19 }); }
    if (source === 'ball') {
      if (ball && ball.type) this.ballTypeHit(e, ball);
      if (ball && ball.venom > 0) { e.poison += 1; e.burn = Math.max(e.burn, 3); }
      if (this.elem.burn) e.burn = 4.5;
      if (this.elem.poison) e.poison += 1;
      if (this.elem.frost) e.frozen = 4;
      if (ball && ball.volt > 0) { // lightning coat: each monster hit arcs to the two nearest others, and uses up one charge
        ball.volt--; ball.voltPop = 0.3;
        const others = this.enemies.filter(o => o !== e && !o.dead).sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y)).slice(0, 2);
        for (const o of others) { this.zaps.push({ x1: e.x, y1: e.y, x2: o.x, y2: o.y, life: 0.35 }); this.damageEnemy(o, 1, null, 'volt'); }
        if (!ball.volt) this.float('charge spent', e.x, e.y - e.r - 24, 'rgba(140,200,255,0.7)');
      }
      if (this.elem.chain > 0) {
        const others = this.enemies.filter(o => o !== e && !o.dead).sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y)).slice(0, this.elem.chain);
        for (const o of others) { this.zaps.push({ x1: e.x, y1: e.y, x2: o.x, y2: o.y, life: 0.3 }); this.damageEnemy(o, 1, null, 'chain'); }
      }
    }
    if (e.hp <= 0) {
      e.dead = true; this.enemyKills++; if (this.tide) this.tideBack(20);
      if (SETTINGS.gore) this.gib(e, ball); // bursts apart in chunks and a fountain of blood
      else this.dying.push({ ...e, dead: false, state: 'dead', dieT: 0, hitT: 0, flash: 0, frozen: 0, vx: (e.kx || 0) * 150, vy: (e.ky || -1) * 150, dir: (e.kx || 1) < 0 ? -1 : 1 }); // no gore: tumbles away and goes poof
      if (SETTINGS.gore) { const GB = this.goreOf(e).blood; this.spurt(e.x, e.y, 22, ball, GB); this.splats.push({ x: e.x, y: e.y + e.r * 0.4, r: e.r * 1.4, life: GORE_LIFE, born: this.time, seed: Math.random() * 1000, col: GB });
        for (let i = 0; i < 5 + Math.floor(Math.random() * 4); i++) { const a = Math.random() * 6.283, d = e.r * (0.8 + Math.random() * 2.2); this.splats.push({ x: e.x + Math.cos(a) * d, y: e.y + Math.sin(a) * d * 0.7, r: 2, life: GORE_LIFE, born: this.time, seed: Math.random() * 1000, gib: true, col: GB, bone: Math.random() < 0.4 }); } // bits of it, left where they land
        while (this.splats.length > GORE_MAX) this.splats.shift(); }
      this.hit('enemy', this.s.enemy, e.x, e.y, ball);
      this.float('DEFEATED', e.x, e.y - 22, '#f66');
      this.onKill(e, (source === 'ball' || source === 'corpse') && -e.hp >= e.maxHp * OVERKILL_AT);
    } else this.award('enemy', this.s.enemy * 0.2, e.x, e.y, ball);
  }
  zapNearest(dmg) {
    let best = null, bd = 1e9;
    for (const e of this.enemies) if (!e.dead) { const d = Math.hypot(e.x - 222, e.y - 300); if (d < bd) { bd = d; best = e; } }
    if (best) { this.zaps.push({ x1: 222, y1: 300, x2: best.x, y2: best.y, life: 0.25 }); this.damageEnemy(best, dmg, null, 'zap'); }
  }
  updateEnemies(dt) {
    if (!this.balls.some(b => !b.inLane())) return; // enemies only act while a ball is in play
    if (this.pushBack) { this.pushBack = false; this.fallBack(); } this.themeTick(dt); this.waveTick(dt); this.gluttonTick(dt); this.screenFade = Math.max(0, this.screenFade - dt);
    if (this.wiz && this.wiz.t > 0 && !(this.dun && !this.dun.lair)) { // wizard mode (in a dungeon: once you reach the lair) / spark at the boss: monsters stay stunned while it lasts
      if (!this.wiz.started) { this.wiz.started = true; this.banner(this.wiz.full ? '✦ WIZARD MODE! ✦' : '✦ Wizard spark (' + Math.round(this.wiz.max) + 's)'); this.shake = 0.4;
        if (this.wiz.full) { for (let i = 0; i < MB_BALLS; i++) { const nb = this.addBallToLane(true); nb.auto = 0.6 + i * 0.6; } this.saveUntil = Math.max(this.saveUntil, this.time + WIZ_T); } }
      this.wiz.t -= dt; for (const e of this.enemies) if (!e.dead) e.frozen = Math.max(e.frozen, Math.min(0.25, this.wiz.t));
      if (this.wiz.t <= 0) this.banner(this.wiz.full ? 'Wizard mode over' : 'Spark fades'); }
    if (this.sigilFlash > 0) this.sigilFlash -= dt;
    this.enemyT -= dt * this.enemyRate;
    if (this.enemyT <= 0 && this.enemies.length < 5 && !(this.dun && !this.dun.lair)) { this.spawnEnemy(); this.enemyT = 6 + Math.random() * 5; } // dungeon rooms are plain: monsters only in the lair
    for (const e of this.enemies) {
      e.t += dt; e.flash -= dt; if (e.hitT > 0) e.hitT -= dt;
      if (e.frozen > 0) { e.frozen -= dt; continue; }
      this.hazardReact(e, dt); if (e.clam) this.clamTick(e, dt); if (e.crab) this.crabTick(e, dt);
      if (e.state === 'enter') { const was = e.enterT; e.enterT += dt;
        if (e.how === 'rail' && was < ENTER_T * 0.8 && e.enterT >= ENTER_T * 0.8) { e.landT = this.time; this.dust(e.x, e.y + e.r * 0.8); } // lands from the vault
        if (e.how === 'rise' && this.Z.hazard === 'mud' && Math.random() < dt * 14 && e.enterT < ENTER_T * 0.65) this.mudSpray(e.x, e.y, 1, { speed: 40, up: 120, size: 1.5 }); // drips as it hauls out
        if (e.enterT >= ENTER_T) { e.state = 'run'; if (e.how === 'rise') e.landT = this.time; } continue; }
      if (e.role && this.roleTick(e, dt)) continue;
      if (e.state === 'climb') { // hopping up onto a ramp: arc from the floor to the ramp deck
        e.climbT += dt; const k = Math.max(0, Math.min(1, (e.climbT - 0.18) / 0.5)), q = this.rampPoint(e.board.rp, e.board.s), z = this.rampZ(e.board.rp, e.board.s); // 0.18s crouch first, then the leap
        e.x = e.cx + (q.x - e.cx) * k; e.y = e.cy + (q.y - e.cy) * k - Math.sin(k * Math.PI) * 22; e.z = z * k;
        if (k >= 1) { const rp = e.board.rp; e.ramp = { rp, s: e.board.s }; e.board = null; e.state = 'run'; e.landT = this.time; this.rampLeg(e); this.dust(e.x, e.y + e.r * 0.8); } continue; }
      if (e.state === 'fall') { // knocked off a ramp: drops to the floor below
        e.fallT += dt; const k = Math.min(1, e.fallT / 0.45); e.z = e.z0 * (1 - k * k); e.y = e.y0 + e.z0 * 1.25 * k * k;
        if (k >= 1) { e.z = 0; e.y0 = e.y; e.state = 'run'; e.landT = this.time; e.stopX = 60 + Math.random() * 325; e.dir = e.stopX > e.x ? 1 : -1; this.dust(e.x, e.y + e.r * 0.8); } continue; }
      if (e.state === 'run' && e.ramp) { // walking along a ramp deck, out of reach of floor balls
        const R = e.ramp, v = e.speed * 0.6 * (e.hp <= e.maxHp / 2 ? 0.65 : 1) * dt; R.s += R.dir * v;
        const q = this.rampPoint(R.rp, R.s); e.x = q.x; e.y = q.y; e.z = this.rampZ(R.rp, R.s); e.dir = (q.dx * R.dir) >= 0 ? 1 : -1;
        if ((R.dir > 0 && R.s >= R.stop) || (R.dir < 0 && R.s <= R.stop)) { R.s = R.stop; e.state = 'aim'; e.aim = e.windup; }
        continue; }
      if (e.state === 'run') {
        e.x += e.dir * e.speed * (e.hp <= e.maxHp / 2 ? 0.65 : 1) * this.hazSpeed(e) * (e.panicT > this.time ? 0 : 1) * dt; e.y = e.y0 + Math.abs(Math.sin(e.t * 9)) * -4;
        { const st = Math.floor(e.t * 9 / Math.PI); if (st !== e.step) { e.step = st; if (!e.witch && Math.random() < 0.5) this.puff(e.x - e.dir * e.r * 0.5, e.y0 + e.r * 0.8, 2); } } // a little kick of dust on some footfalls
        if ((e.dir > 0 && e.x >= e.stopX) || (e.dir < 0 && e.x <= e.stopX)) {
          if (e.board) { e.state = 'climb'; e.climbT = 0; e.cx = e.x; e.cy = e.y0; }
          else if (e.hops > 1) { e.hops--; e.stopX = 60 + Math.random() * 325; e.dir = e.stopX > e.x ? 1 : -1; this.maybeBoard(e); }
          else { e.state = 'aim'; e.aim = e.windup; }
        }
      } else if (e.state === 'aim') {
        e.aim -= dt;
        if (e.aim <= 0) {
          if (e.caller) { const dir = e.x < 222 ? 1 : -1; this.waves.push({ x: dir > 0 ? 21 : 424, dir, t: 0 }); this.float('WAVE!', e.x, e.y - e.r - 30, '#6fd0ff'); } // a tide caller sends a wave across instead of shooting
          else if (e.hexer || e.witch) { const f = this.flippers[Math.random() < 0.5 ? 0 : 1], L = this.flen(f), tx = f.px + f.side * Math.cos(f.a) * L * 0.55, ty = f.py + Math.sin(f.a) * L * 0.55, d = Math.hypot(tx - e.x, ty - e.y) || 1, sp = e.witch ? SHRINK_SPEED : HEX_SPEED; // a hex bolt or shrink spell at a flipper
            this.shots.push({ x: e.x, y: e.y, vx: (tx - e.x) / d * sp, vy: (ty - e.y) / d * sp, dmg: 0, life: 9, hex: e.hexer, shrink: e.witch, wither: e.wither }); }
          else { const tx = this.caravan ? this.caravan.x : 222, ty = this.caravan ? this.caravan.y : 800 + EXT, d = Math.hypot(tx - e.x, ty - e.y), sp = e.clam ? PEARL_SPEED : this.node.zone === 'desert' ? 300 : 220;
          this.shots.push({ x: e.x, y: e.y - (e.clam ? e.r * 0.3 : 0), vx: (tx - e.x) / d * sp, vy: (ty - e.y) / d * sp, dmg: e.dmg, life: 8, pearl: e.clam }); } e.throwT = this.time;
          e.state = 'run';
          if (e.ramp) { if (Math.random() < 0.35) this.hopOffRamp(e); else this.rampLeg(e); }
          else { e.dir = Math.random() < 0.5 ? 1 : -1; e.stopX = 60 + Math.random() * 325;
            if ((e.dir > 0 && e.stopX < e.x) || (e.dir < 0 && e.stopX > e.x)) e.dir *= -1; this.maybeBoard(e); }
        }
      }
      if (e.burn > 0) { e.burn -= dt; e.burnTick -= dt; if (e.burnTick <= 0) { e.burnTick = 1.5; this.zaps.push({ fire: true, x1: e.x, y1: e.y, life: 0.3 }); this.damageEnemy(e, 1, null, 'burn'); } }
      if (e.poison > 0) { e.poisonTick -= dt; if (e.poisonTick <= 0) { e.poisonTick = 2; const p = e.poison; e.poison = Math.max(0, e.poison - 1); this.damageEnemy(e, p * 0.5, null, 'poison'); } }
    }
    this.enemies = this.enemies.filter(e => !e.dead);
    for (const d of this.dying) { // knocked out: tumbles away along the hit, then goes poof
      const was = d.dieT; d.dieT += dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vx *= 1 - 3 * dt; d.vy *= 1 - 3 * dt;
      if (was < 0.5 && d.dieT >= 0.5) { this.puff(d.x, d.y, 10); this.bumpRings.push({ x: d.x, y: d.y, r: d.r, life: 0.4, col: '#fff' }); }
    }
    this.dying = this.dying.filter(d => d.dieT < 0.55);
    for (const s of this.shots) {
      s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
      { const cv = this.caravan; if (cv && !s.bolt && Math.hypot(s.x - cv.x, s.y - cv.y) < 18) { s.life = 0; cv.hp -= Math.max(3, s.dmg * 0.6); cv.flash = 0.2; this.float('CARAVAN HIT', cv.x, cv.y - 34, '#f88');
        if (cv.hp <= 0) { this.banner('THE CARAVAN IS LOST!'); this.hurt(10, 'caravan'); cv.hp = cv.maxHp; cv.x = cv.dir > 0 ? 60 : 385; } continue; } } // escort: the caravan is the target
      for (const f of this.flippers) {
        const tx = f.px + f.side * Math.cos(f.a) * this.flen(f), ty = f.py + Math.sin(f.a) * this.flen(f);
        const [cx, cy] = segClosest(s.x, s.y, f.px, f.py, tx, ty);
        if (s.bolt) continue;
        const ench = (this.run.paddles || {})[f.side > 0 ? 'L' : 'R'];
        if (Math.hypot(s.x - cx, s.y - cy) < 14 && ench === 'deflect' && f.pressed && !this.tilted) {
          // knocked back: fly straight off the flipper's face (perpendicular, upward)
          const dx = tx - f.px, dy = ty - f.py, L = Math.hypot(dx, dy); let nx = dy / L, ny = -dx / L; if (ny > 0) { nx = -nx; ny = -ny; }
          s.bolt = true; s.vx = nx * 560; s.vy = ny * 560; s.life = 3; s.y -= 6; s.dmg = 2;
          this.float('DEFLECT!', s.x, s.y - 10, ENCHANTS.deflect.color); this.shake = 0.08; continue;
        }
        if (Math.hypot(s.x - cx, s.y - cy) < 12) { s.life = 0; if (s.hex) { f.stunT = this.time + HEX_TIME; this.float('FLIPPER HEXED!', s.x, s.y - 14, '#c890ff'); this.shake = Math.max(this.shake, 0.2); } else if (s.shrink) this.shrinkFlipper(f, s); else if (this.reflect) this.addMult(0.5, 'BLOCK'); else this.float('BLOCKED', s.x, s.y, '#8ff'); }
      }
      if (s.bolt) {
        for (const e of this.enemies) if (!e.dead && Math.hypot(e.x - s.x, e.y - s.y) < e.r + 5) { s.life = 0; this.damageEnemy(e, s.dmg, null, 'deflect'); this.zaps.push({ fire: true, x1: s.x, y1: s.y, life: 0.25 }); break; }
        if (s.life > 0) { for (const w of this.walls) { if (w.alive === false) continue; const [wx, wy] = segClosest(s.x, s.y, w.ax, w.ay, w.bx, w.by); if (Math.hypot(s.x - wx, s.y - wy) < 5) { s.life = 0; break; } }
          for (const c of this.circles) if (Math.hypot(c.x - s.x, c.y - s.y) < c.r + 4) { s.life = 0; break; }
          if (s.x < 0 || s.x > TW || s.y < 0) s.life = 0;
          if (s.life <= 0) this.zaps.push({ fire: true, x1: s.x, y1: s.y, life: 0.15 }); }
        continue;
      }
      for (const b of this.balls) if (Math.hypot(b.x - s.x, b.y - s.y) < BR + 6) { s.life = 0; this.float(s.hex ? 'HEX BROKEN!' : s.shrink ? 'SPELL BROKEN!' : 'BLOCKED', s.x, s.y, s.hex ? '#c890ff' : s.shrink ? '#7dff6a' : '#8ff'); }
      if (s.life > 0 && s.y >= 785 + EXT) { s.life = 0; if (!s.hex && !s.shrink) this.hurt(s.dmg); }
    }
    this.shots = this.shots.filter(s => s.life > 0);
  }

  // ---------- update ----------
  update(rdt) {
    if (this.paused) return;
    if (this.callout) { this.callout.life -= rdt; if (this.callout.life <= 0) this.callout = null; }
    if (this.hitStop > 0) { this.hitStop -= rdt; return; } // a kill lands: the whole table holds for a few frames so the hit reads
    if (this.trans) { this.transTick(rdt); return; } // changing level: play is frozen while the screen slides
    if (this.skill.armed > 0) { this.skill.armed -= rdt; if (this.skill.armed <= 0) this.float('perfect start missed', 222, 560, 'rgba(255,255,255,0.5)'); }
    if (this.focusT > 0) this.focusT -= rdt; if (this.focusCd > 0) this.focusCd -= rdt; if (this.abilityCd > 0) this.abilityCd -= rdt;
    const dt = rdt * (this.focusT > 0 ? this.focusSlow : this.buffs.slow > 0 ? 0.5 : 1);
    this.time += dt;
    for (const k in this.buffs) this.buffs[k] -= rdt;
    this.tilt = Math.max(0, this.tilt - 20 * rdt);
    if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; }
    if (this.shake > 0) this.shake -= rdt; if (this.pilotHit > 0) this.pilotHit -= rdt;
    if (this.plunge.held) this.plunge.charge = Math.min(1, this.plunge.charge + rdt * 1.2);
    { const G = this.golf; if (G && G.phase === 1) { G.pos = Math.min(1, G.pos + rdt * GOLF_UP); this.plunge.charge = G.pos; if (G.pos >= 1) { G.phase = 2; G.power = 1; } }
      else if (G && G.phase === 2) { G.pos -= rdt * GOLF_DOWN; this.plunge.charge = G.power; if (G.pos < -0.06) this.golfLaunch(false); } }
    for (const l of this.inlanes || []) if (l.cool > 0) l.cool -= dt;
    for (const s of this.walls) { if (s.flash > 0) s.flash -= dt; if (s.cool > 0) s.cool -= dt; }
    for (const c of this.circles) { if (c.flash > 0) c.flash -= dt; if (c.cool > 0) c.cool -= dt; if (c.pop > 0) c.pop -= dt; if (c.star > 0) c.star -= dt; }
    for (const p of this.bumpSparks) { const d = Math.exp(-3.5 * dt); p.vx *= d; p.vy *= d; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; } this.bumpSparks = this.bumpSparks.filter(p => p.life > 0);
    for (const r of this.bumpRings) r.life -= dt; this.bumpRings = this.bumpRings.filter(r => r.life > 0);
    for (const bk of this.banks) if (bk.reset > 0) { bk.reset -= dt; if (bk.reset <= 0) bk.targets.forEach(t => t.alive = true); }
    for (const l of this.lanes) if (l.cool > 0) l.cool -= dt;
    { const k = SPIN_DRAG * (this.fire('spinDrag') || 1); // the plate turns on its own momentum; every full turn is a spin
      for (const sp of this.spinners) { if (sp.flash > 0) sp.flash -= dt; if (sp.showT > 0 && !sp.av) { sp.showT -= dt; if (sp.showT <= 0) sp.burst = 0; }
        if (!sp.av) continue; const d = sp.av * dt; sp.ang += d; sp.acc += Math.abs(d); sp.av *= Math.exp(-k * dt); if (Math.abs(sp.av) < 1.5) sp.av = 0;
        while (sp.acc >= 6.2832) { sp.acc -= 6.2832; this.spinTick(sp); } } }
    for (const w of this.whirls) this.stepWhirl(w, dt); this.whirls = this.whirls.filter(w => !w.dead);
    for (const sa of this.saucers) if (sa.cool > 0) sa.cool -= dt;
    for (const rp of this.ramps || []) if (rp.flash > 0) rp.flash -= dt;
    for (const b of this.balls) if (b.voltPop > 0) b.voltPop -= dt;
    this.orbit.cool -= dt; this.kickL.flash -= dt; this.kickR.flash -= dt; this.kickC.flash -= dt;
    for (const h of this.hazards) h.phase += dt;
    if (this.Z.hazard === 'wind') this.wind = Math.max(-1, Math.min(1, Math.sin(this.time * 0.15 + 0.4) * 2.5)) * 260 * this.hazardScale; /* outdoor lands only: holds one direction ~20s, then swings round over a few seconds */
    for (const f of this.floats) { f.life -= rdt; f.y -= 40 * rdt; }
    this.floats = this.floats.filter(f => f.life > 0);
    for (const d of this.blood) { d.vy += 900 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.life -= dt;
      if (d.life <= 0 && SETTINGS.gore && Math.random() < 0.25 && this.splats.length < GORE_MAX) this.splats.push({ x: d.x, y: d.y, r: 2 + Math.random() * 3, life: GORE_LIFE, born: this.time, col: d.col, seed: Math.random() * 1000, drop: true }); }
    this.blood = this.blood.filter(d => d.life > 0);
    for (const m of this.mudFx) { m.vy += 600 * dt; m.x += m.vx * dt; m.y += m.vy * dt; m.life -= dt; } this.mudFx = this.mudFx.filter(m => m.life > 0);
    for (const p of this.mudAir) { p.x += p.vx * dt; p.y += p.vy * dt; p.vz -= 1100 * dt; p.z += p.vz * dt; p.spin += p.vs * dt;
      if (p.z <= 0) { p.dead = true; if (p.splat && this.mudSplats.length < 60) this.mudSplats.push({ x: p.x, y: p.y, r: p.s * (p.chunk ? 1.8 : 1.4), life: 3 + Math.random(), seed: Math.random() * 10 }); } }
    this.mudAir = this.mudAir.filter(p => !p.dead);
    for (const q of this.mudSplats) q.life -= dt; this.mudSplats = this.mudSplats.filter(q => q.life > 0);
    for (const r of this.mudRings) r.life -= dt; this.mudRings = this.mudRings.filter(r => r.life > 0);
    for (const b of this.balls) if (b.mud > 0) { if (Math.random() < b.mud / MUD_LEVELS * 0.3 && Math.hypot(b.vx, b.vy) > 200) this.mudFx.push({ x: b.x, y: b.y, vx: -b.vx * 0.1, vy: -b.vy * 0.1, life: 0.3, s: 1.5 + Math.random() * 1.5 }); }
    for (const sp of this.splats) sp.life -= dt; this.splats = this.splats.filter(sp => sp.life > 0);
    for (const e of this.enemies) if (SETTINGS.gore && e.hp <= e.maxHp / 2 && !e.dead) { e.drip = (e.drip || 0) - dt; if (e.drip <= 0) { e.drip = 0.35 + Math.random() * 0.3; this.blood.push({ x: e.x + (Math.random() - 0.5) * e.r, y: e.y + e.r * 0.3, vx: 0, vy: 20, life: 0.35, s: 2 }); } }
    for (const f of this.dmgFloats) { f.life -= dt; f.y -= 40 * dt; } this.dmgFloats = this.dmgFloats.filter(f => f.life > 0);
    this.corpseTick(dt);
    if (this.banners.length) { this.banners[0].life -= rdt; if (this.banners[0].life <= 0) this.banners.shift(); }
    for (const z of this.zaps) z.life -= rdt; this.zaps = this.zaps.filter(z => z.life > 0);
    for (const b of this.balls) {
      if (b.stickCd > 0) b.stickCd -= dt; if (b.boostT > 0) b.boostT -= dt; if (b.goldCd > 0) b.goldCd -= dt; if (b.venom > 0) b.venom -= dt;
      if (!b.inLane()) b.wild = (b.wild || 0) + dt; // seconds since a flipper last touched it
      { const resting = this.time - (b.flipT || -9) < 0.05 && Math.hypot(b.vx, b.vy) < 150; // caught = resting on a flipper
        b.restT = resting ? (b.restT || 0) + dt : 0; if (!resting) b.caughtOnce = false; else if (b.restT > 0.4 && !b.caughtOnce) { b.caughtOnce = true; this.progress('catch', 1); } /* a catch: the ball held still on a flipper */
        if (b.restT > 0.25) { if (b.mom > 1 && this.relics.some(r => r.motion)) this.float('MOMENTUM LOST', b.x, b.y - 22, '#8cf'); b.mom = 0;
          if (this.relics.some(r => r.grip)) { const was = b.grip || 0; b.grip = Math.min(1, was + 0.25 * dt); if (Math.floor(b.grip * 4) > Math.floor(was * 4)) this.float('GRIP +' + Math.round(b.grip * 100) + '%', b.x, b.y - 22, '#fc8'); } }
        else if (!b.inLane()) b.mom = (b.mom || 0) + dt; }
      if (b.mudCd > 0) b.mudCd -= dt; if (b.mudPop > 0) b.mudPop -= dt; if (b.mudHit > 0) b.mudHit -= dt; b.rot = (b.rot || 0) + (b.vx * dt) / BR;
      if (b.auto > 0) { b.auto -= dt; if (b.auto <= 0) { b.vy = -1650; b.auto = -1; this.sfx('launch', 0.8, b.x); } }
      if (b.captured > 0) {
        b.captured -= dt;
        if (b.captured <= 0) { b.vx = (Math.random() - 0.5) * 600; b.vy = 350; if (b.kick) { const k = 0.95 + Math.random() * 0.1; b.vx = b.kick[0] * k; b.vy = b.kick[1] * k; b.kick = null; } }
      }
      if (b.frozen > 0) b.frozen -= dt;
      if (b.charged > 0) b.charged -= dt;
      const sp = Math.hypot(b.vx, b.vy);
      if (sp < 25 && !b.inLane() && b.y < 640 && !b.captured && !(b.frozen > 0)) { b.still += dt; if (b.still > 2.5) { b.vy = -400; b.vx = (Math.random() - 0.5) * 300; b.still = 0; } } else b.still = 0;
    }
    if (this.won && !this.over && !(this.cashing > 0) && this.quickWindow() <= 0 && this.balls.some(b => !b.inLane())) {
      this.lingerT += dt * this.lingerRate;
      if (this.lingerT >= LINGER_DRAIN_EVERY) { this.lingerT = 0; this.hurt(1, 'LINGERING'); }
    }
    if (this.cashing > 0 && !this.over) { this.cashing -= rdt; if (this.cashing <= 0) this.finish(true); }
    this.updateEnemies(dt);
    this.fire('onTick', dt);
    const N = 8;
    for (let i = 0; i < N && !this.trans; i++) this.step(dt / N); // a level change freezes play at once
    this.checkLast();
  }

  step(dt) {
    for (const f of this.flippers) {
      f.prev = f.a;
      const want = (f.pressed && !this.tilted && !(f.stunT > this.time)) ? -0.42 : 0.52; // a hexed flipper won't flip
      if (f.a > want) f.a = Math.max(want, f.a - 24 * dt); else f.a = Math.min(want, f.a + 14 * dt);
      const goal = this.flipLen * (1 - (this.run.flipShrink || 0)) * (f.shrinkT > this.time ? 1 - SHRINK_AMT : 1); // withering is for the whole run; a shrink spell wears off
      f.len = f.len ? f.len + (goal - f.len) * Math.min(1, 8 * dt) : goal;
    }
    for (const b of [...this.balls]) {
      if (b.captured > 0 || b.frozen > 0) continue;
      if (b.ramp) { this.rideRamp(b, dt); continue; }
      if (b.heldBy) { const e = b.heldBy; // caught by a shield-bearer: held on its shield, then thrown back
        if (e.dead || !this.enemies.includes(e)) b.heldBy = null;
        else { const [fx, fy] = this.catchFace(e); b.x = e.x + fx * (e.r + BR + 1); b.y = e.y + fy * (e.r + BR + 1); b.vx = 0; b.vy = 0; b.holdT -= dt; if (b.holdT <= 0) this.throwBack(b, e); continue; } }
      if (b.stuck) { // Honeyed Paddle: the honey slows the ball to a crawl down a resting flipper, charging the shot; it slides off the tip if you wait too long
        const st = b.stuck, f = st.f, L = this.flen(f), c = Math.cos(f.a), s = Math.sin(f.a); st.v += (HONEY_CRAWL - st.v) * Math.min(1, HONEY_DRAG * dt); st.t += st.v * dt / L; if (st.t < 0.15) { st.t = 0.15; st.v = Math.max(0, st.v); }
        const r = st.t * L, rr = BR + 8 - 2 * Math.min(1, st.t) - 0.5, was = st.hold; st.hold += dt;
        b.x = f.px + f.side * c * r + f.side * s * rr; b.y = f.py + s * r - c * rr; b.vx = f.side * c * st.v; b.vy = s * st.v;
        if (was < HONEY_FULL && st.hold >= HONEY_FULL) this.float('FULL CHARGE', b.x, b.y - 24, '#fc6');
        if (f.pressed && !this.tilted) { b.shotX = 1 + 0.6 * Math.min(1, st.hold / HONEY_FULL); if (this.buffs.bless > 0) b.charged = 4; b.boostT = 0.18; b.boost = 1; b.stuck = null; b.stickCd = 0.5; // the further it rolled, the further across the table it goes
          const a = HONEY_AIM[0] + (HONEY_AIM[1] - HONEY_AIM[0]) * Math.min(1, st.t), v = HONEY_SHOT * this.flipPower * b.shotX; b.honey = [f.side * Math.cos(a) * v, -Math.sin(a) * v]; }
        else if (st.t >= 1) { b.stuck = null; b.stickCd = 0.5; }
        else continue;
      }
      b.vy += this.gravity * dt * (b.type === 'iron' ? 1.25 : 1); // an iron ball falls faster
      if (b.spinT > 0) { b.spinT -= dt; b.vx += b.spin * dt * Math.min(1, b.spinT / THROW_SPIN_T * 1.5); } // thrown with spin: it curves
      if (!b.inLane()) {
        if (this.magnet) for (const c of this.circles) if (c.kind === 'bumper') {
          const dx = c.x - b.x, dy = c.y - b.y, d = Math.hypot(dx, dy);
          if (d < 120 && d > 1) { const a = 1100 * (1 - d / 120); b.vx += dx / d * a * dt; b.vy += dy / d * a * dt; }
        }
        if (this.siren && b.y > 380) { b.vx += (222 - b.x) * 2.2 * dt; b.vy += 300 * dt; }
        if (this.wind && b.y < 640) b.vx += this.wind * dt;
        let inMud = false;
        for (const h of this.hazards) {
          const d = Math.hypot(b.x - h.x, b.y - h.y); if (d > h.r) continue;
          const hz = this.Z.hazard;
          if (hz === 'mud' && !this.slickMud) { inMud = true; if (Math.random() < 0.5) this.mudFx.push({ x: b.x, y: b.y, vx: (Math.random() - 0.5) * 80, vy: -40 - Math.random() * 80, life: 0.4, s: 2 + Math.random() * 2 }); }
          else if (hz === 'ice') { if (!this.slickMud) { const k = 1 + 0.7 * this.hazardScale * dt; b.vx *= k; b.vy *= k; } b.icy = 0.6; }
          else if (hz === 'mud' || hz === 'sand' || hz === 'thicket') {
            if (this.slickMud) { b.vx *= 1 + 1.2 * dt; b.vy *= 1 + 1.2 * dt; }
            else { const k = Math.exp(-(hz === 'mud' ? 4 : hz === 'thicket' ? 3.5 : 3) * this.hazardScale * dt); b.vx *= k; b.vy *= k; }
          } else if (hz === 'lava' && (h.phase % 4) > 3.2) { b.vy -= 2600 * this.hazardScale * dt; b.vx += (Math.random() - 0.5) * 4000 * this.hazardScale * dt; }
        }
        if (inMud && !b.inMudPatch) this.muddy(b); // coat on entering a patch, not every frame inside it
        b.inMudPatch = inMud;
        if (b.mud > 0) { const k = Math.exp(-MUD_DRAG * b.mud * this.hazardScale * dt); b.vx *= k; b.vy *= k; } // muddier = slower, everywhere
      }
      const ox = b.x, oy = b.y;
      b.x += b.vx * dt; b.y += b.vy * dt;
      this.collideWalls(b); this.collideCircles(b); this.collideTheme(b); this.collideFlippers(b, dt); this.collideEnemies(b); this.sensors(b, ox, oy);
      if (this.glut && this.collideGlutton(b)) continue; // swallowed
      if (this.screens && (this.dun ? this.dunSense(b) : this.stackSense(b))) continue; // climbed, or through a dungeon door
      const sp = Math.hypot(b.vx, b.vy); if (sp > 2800) { b.vx *= 2800 / sp; b.vy *= 2800 / sp; }
      if (b.y > TH + 15) this.drain(b);
    }
    const B = this.balls;
    for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
      const a = B[i], c = B[j], dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy);
      if (a.ramp || c.ramp) continue;
      if (d > 0 && d < 2 * BR) {
        const nx = dx / d, ny = dy / d, o = (2 * BR - d) / 2;
        a.x -= nx * o; a.y -= ny * o; c.x += nx * o; c.y += ny * o;
        const rv = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny;
        if (rv < -90) this.sfx('ballBall', -rv / 1600, a.x);
        if (rv < 0) { const j2 = -rv * 0.95; a.vx -= nx * j2; a.vy -= ny * j2; c.vx += nx * j2; c.vy += ny * j2; }
      }
    }
  }

  collideWalls(b) {
    for (const s of this.walls) {
      if (s.alive === false) continue;
      const [cx, cy] = segClosest(b.x, b.y, s.ax, s.ay, s.bx, s.by);
      const dx = b.x - cx, dy = b.y - cy, d2 = dx * dx + dy * dy;
      if (d2 >= BR * BR || d2 === 0) continue;
      if (s.oneWay && (b.x - s.ax) * s.nx + (b.y - s.ay) * s.ny < 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
      b.x += nx * (BR - d); b.y += ny * (BR - d);
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) { b.vx -= (1 + s.e) * vn * nx; b.vy -= (1 + s.e) * vn * ny; this.wallHit(s, b, -vn, nx, ny); }
    }
  }
  wallHit(s, b, impact, nx, ny) {
    if (s.kind === 'sling' && impact > 60 && s.cool <= 0) {
      b.vx += nx * 700; b.vy += ny * 700; s.flash = 0.15; s.cool = 0.1;
      this.hit('sling', this.s.sling, b.x, b.y, b);
    } else if (s.kind === 'drop') {
      s.alive = false; this.spellHit(s);
      this.hit('drop', this.s.drop, b.x, b.y, b);
      const bank = s.bank;
      if (bank.targets.every(t => !t.alive)) { bank.reset = 1.5; this.tableMult += 0.5; this.float('+0.5 MULT', b.x, b.y - 20, '#f4c'); this.hit('dropBank', this.s.dropBank, b.x, b.y - 40, b); this.addLock(b.x, b.y - 64, b); }
    } else if (s.kind === 'standup' && impact > 50 && s.cool <= 0) {
      s.flash = 0.2; s.cool = 0.25; this.spellHit(s); this.hit('standup', this.s.standup, b.x, b.y, b);
    } else if (impact > Math.max(90, 0.2 * Math.hypot(b.vx, b.vy))) this.sfx('wall', impact / 1600, b.x); // a ball sliding along a wall or round a curve makes no clack
  }
  collideCircles(b) {
    for (const c of this.circles) {
      const dx = b.x - c.x, dy = b.y - c.y, rr = BR + c.r, d2 = dx * dx + dy * dy;
      if (d2 >= rr * rr || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
      b.x = c.x + nx * rr; b.y = c.y + ny * rr;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) { b.vx -= 1.5 * vn * nx; b.vy -= 1.5 * vn * ny; }
      if (c.kind === 'stand' && c.cool <= 0) { // ramp stand: a small kick and a few points
        b.vx += nx * 260; b.vy += ny * 260; c.flash = 0.15; c.cool = 0.08; this.hit('stand', this.s.stand || 150, c.x, c.y - c.r, b);
      }
      if (c.kind === 'bumper' && c.cool <= 0) {
        b.vx += nx * 480 + (feat('bumperJitter') ? (Math.random() - 0.5) * 60 : 0); b.vy += ny * 480; c.flash = 0.15; c.cool = 0.05; // a little sideways jitter so a ball dropped dead on top cannot bounce straight up and down forever
        this.bumperFx(c, nx, ny, Math.hypot(b.vx, b.vy));
        this.spellHit(c); this.hit('bumper', this.s.bumper, c.x, c.y - c.r, b);
        for (const e of this.enemies) if (!e.dead && e.rs === 'hide' && e.nest === c) this.damageEnemy(e, NEST_DMG, null, 'nest', { x: -nx, y: -ny }); // bumper nest: the bumper pounds whatever hides in it
      }
    }
  }
  collideEnemies(b) {
    if (this.looseShells && this.looseShells.length) for (const L of this.looseShells) if (!L.gone && Math.hypot(b.x - L.x, b.y - L.y) < BR + L.r) { // smash a loose shell before its crab gets there
      L.gone = true; this.float('SHELL SMASHED!', L.x, L.y - 22, '#ffd84a'); this.puff(L.x, L.y, 8); this.bumpRings.push({ x: L.x, y: L.y, r: 12, life: 0.4, col: '#ffb070' }); this.award('piece', 300, L.x, L.y - 10, b); }
    for (const e of this.enemies) {
      if (e.dead || e.ramp || e.state === 'climb' || e.state === 'fall' || e.state === 'enter' || e.rs === 'hide') continue; // up on a ramp (or getting there) or still climbing onto the table: out of reach
      const dx = b.x - e.x, dy = b.y - e.y, rr = BR + e.r, d2 = dx * dx + dy * dy;
      if (d2 >= rr * rr || d2 === 0) { if (b.ghostOf === e) b.ghostOf = null; continue; }
      if (b.ghostOf === e) continue; // still passing through the one it phased into
      if (b.type === 'ghost' && (b.phase > 0 || b.phaseT > this.time)) { b.ghostOf = e; // the ghost ball passes through, still hurting it
        if (!(e.hitCool > this.time)) { e.hitCool = this.time + 0.4; if (!(b.phaseT > this.time)) b.phase--; this.float('PHASE', e.x, e.y - e.r - 30, '#d8e8ff'); this.damageEnemy(e, this.ballDamage(Math.hypot(b.vx, b.vy)), b, 'ball'); }
        continue; }
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
      const face = e.catcher ? this.catchFace(e) : null, fdot = face ? nx * face[0] + ny * face[1] : 0;
      const cf = e.crab ? this.catchFace(e) : null, cdot = cf ? nx * cf[0] + ny * cf[1] : 0; // hermit crab: front is soft, back is shell
      if (cf && cdot > 0.2 && e.swingT > this.time && !(e.frozen > 0) && !(e.hitCool > this.time)) { b.x = e.x + nx * rr; b.y = e.y + ny * rr; this.swat(b, e, nx, ny); continue; }
      if (face && fdot > 0.25 && !(e.catchCd > this.time) && !(e.frozen > 0) && !this.balls.some(o => o.heldBy === e)) { // head-on into the shield: caught
        e.catchCd = this.time + CATCH_CD; b.heldBy = e; b.holdT = CATCH_HOLD; b.spinT = 0; this.float('CAUGHT!', e.x, e.y - e.r - 30, '#cdd6e0'); this.bumpRings.push({ x: b.x, y: b.y, r: 6, life: 0.3, col: '#cdd6e0' }); this.catchElement(e, b); continue; }
      b.x = e.x + nx * rr; b.y = e.y + ny * rr;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) { b.vx -= 1.6 * vn * nx; b.vy -= 1.6 * vn * ny; }
      if (cf && e.shell > 0 && cdot <= 0.2) { if (!(e.hitCool > this.time)) { e.hitCool = this.time + 0.2; this.crackShell(e); } continue; } // into the shell: it cracks, the crab is fine
      if (!(e.hitCool > this.time)) { e.hitCool = this.time + 0.2; let d = this.ballDamage(Math.hypot(b.vx, b.vy));
        if (this.flags.dynamo) { d = Math.round(d * (1 + 0.03 * this.flags.dynamo)); this.float('DYNAMO ×' + (1 + 0.03 * this.flags.dynamo).toFixed(1), e.x, e.y - e.r - 26, '#ffe14a'); this.flags.dynamo = 0; } // stored spins land on the next hit
        if (this.balls.length > 1 && this.relics.some(r => r.pack)) d = Math.round(d * (1 + 0.25 * (this.balls.length - 1))); // Pack Hunters
        const mo = this.relics.some(r => r.motion) ? this.momentum(b) : 0; if (mo > 0.1) d = Math.round(d * (1 + mo));
        if (b.grip > 0) { d = Math.round(d * (1 + b.grip)); this.float('GRIP ×' + (1 + b.grip).toFixed(2), e.x, e.y - e.r - 54, '#fc8'); b.grip = 0; }
        const wk = this.wildBonus(b); if (wk > 0.15) { d = Math.round(d * (1 + wk)); this.float('WILD ×' + (1 + wk).toFixed(1), e.x, e.y - e.r - 40, '#ff8a2a'); }
        if (face && fdot < -0.2) { d = Math.round(d * BACKSTAB); this.float('BACKSTAB ×' + BACKSTAB, e.x, e.y - e.r - 40, '#ffd84a'); } d = Math.round(d * this.typeMult(b)); this.damageEnemy(e, d, b, 'ball'); }
    }
  }
  collideFlippers(b, dt) {
    for (const f of this.flippers) {
      const L = this.flen(f), c = Math.cos(f.a), s = Math.sin(f.a);
      const tx = f.px + f.side * c * L, ty = f.py + s * L;
      const [cx, cy, t] = segClosest(b.x, b.y, f.px, f.py, tx, ty);
      const fr = 8 - 2 * t, rr = BR + fr;
      const dx = b.x - cx, dy = b.y - cy, d2 = dx * dx + dy * dy;
      if (d2 >= rr * rr || d2 === 0) continue;
      if (b.type) this.typeFlip(b);
      b.wild = 0; b.flipT = this.time; // any flipper touch resets the untouched timer (Wildfire Orb); flipT feeds catch detection
      if (this.s.slick && Math.hypot(b.vx, b.vy) < 140 && !(b.slipCd > this.time)) { b.slipCd = this.time + 0.25; b.vy -= 170; b.vx += (b.x < 222 ? 1 : -1) * 70; } // Zephyra: slick flippers flick a resting ball off
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
      b.x += nx * (rr - d); b.y += ny * (rr - d);
      const r = t * L, pc = Math.cos(f.prev), ps = Math.sin(f.prev); // real lever: contact speed = swing speed x distance out from the pivot, so a ball at the base gets a soft flip
      const svx = ((f.px + f.side * c * r) - (f.px + f.side * pc * r)) / dt;
      const svy = ((f.py + s * r) - (f.py + ps * r)) / dt;
      const rvx = b.vx - svx, rvy = b.vy - svy, vn = rvx * nx + rvy * ny;
      if (vn < 0) {
        const j = -(1 + 0.3) * vn;
        const pw = this.flipPower * (b.boostT > 0 ? b.boost : 1), swing = f.a < f.prev - 1e-4;
        if (!swing && -vn > 90) this.sfx('flipTouch', -vn / 1600, b.x);
        b.vx = rvx + j * nx + svx * pw; b.vy = rvy + j * ny + svy * pw;
        if (swing && b.honey && b.boostT > 0) { b.vx = b.honey[0]; b.vy = b.honey[1]; } // a honeyed shot goes where it was aimed, not where the lever happens to throw it
        if (swing && b.shotX) { if (b.shotX > 1.05) this.float('×' + b.shotX.toFixed(1) + ' SHOT', b.x, b.y - 20, '#fc6'); b.shotX = 0; }
        if ((this.ptype === 'gilded' || this.flags.gilded) && swing && !(b.goldCd > 0)) { b.goldCd = 0.4; this.addGold(1); }
        if (swing && b.mud > 0 && !(b.mudCd > 0)) this.unmud(b);
        if (this.ptype === 'spiked') b.venom = 6;
        if (this.ptype === 'sticky' && !f.pressed && !swing && !(b.stickCd > 0) && t > 0.2 && !b.stuck) b.stuck = { f, t, hold: 0, v: Math.max(-HONEY_IN, Math.min(HONEY_IN, b.vx * f.side * c + b.vy * s)) }; // keeps some of its roll, then the honey drags it down
      }
    }
  }
  sensors(b, ox, oy) {
    for (const l of this.inlanes || []) if (l.cool <= 0 && Math.abs(b.x - l.x) < 15 && Math.abs(b.y - l.y) < 18) { l.cool = 0.6; this.spellHit(l); }
    for (const l of this.lanes) {
      if (l.cool <= 0 && Math.hypot(b.x - l.x, b.y - l.y) < 13) {
        l.cool = 0.5;
        if (this.skill.armed > 0 && this.skill.kind === 'lane') { if (this.lanes.indexOf(l) === this.skill.lane) this.perfectStart(b); else { this.skill.armed = 0; this.float('missed', l.x, l.y + 20, 'rgba(255,255,255,0.5)'); } }
        this.spellHit(l); if (!l.lit) { l.lit = true; this.hit('lane', this.s.lane, l.x, l.y, b); }
        const need = this.lanes.length - (this.s.multReq < 1 && this.lanes.length > 1 ? 1 : 0);
        if (this.lanes.filter(x => x.lit).length >= need) {
          this.lanes.forEach(x => x.lit = false);
          this.tableMult += 0.5; this.float('+0.5 MULT', l.x, l.y + 20, '#f4c');
          this.hit('laneSet', this.s.laneSet, l.x, l.y + 40, b); this.addLock(l.x, l.y + 64, b);
        }
      }
    }
    for (const sp of this.spinners) {
      if ((oy - sp.y) * (b.y - sp.y) < 0 && Math.abs(b.x - sp.x) < sp.w / 2) this.spinKick(sp, b);
    }
    for (const sa of this.saucers) {
      if (sa.cool <= 0 && Math.hypot(b.x - sa.x, b.y - sa.y) < 12 && Math.hypot(b.vx, b.vy) < 1200) {
        sa.cool = 2; b.captured = 1.0; b.kick = sa.kick; b.x = sa.x; b.y = sa.y; b.vx = 0; b.vy = 0;
        this.spellHit(sa); this.hit('saucer', this.s.saucer, sa.x, sa.y - 20, b); this.addGold(2); this.addLock(sa.x, sa.y - 44, b);
      }
    }
    if (this.orbit.cool <= 0 && Math.hypot(b.x - this.orbit.x, b.y - this.orbit.y) < 24) {
      this.orbit.cool = 1.2; this.hit('orbit', this.s.orbit, 240, 60, b);
      if (this.skill.armed > 0 && this.skill.kind === 'orbit') this.perfectStart(b);
    }
    for (const rp of this.ramps || []) { // crossing the mouth line while moving up the ramp
      const [x0, y0] = rp.pts[0], sNew = (b.x - x0) * rp.dx + (b.y - y0) * rp.dy, sOld = (ox - x0) * rp.dx + (oy - y0) * rp.dy, side = Math.abs((b.x - x0) * rp.dy - (b.y - y0) * rp.dx);
      const v = b.vx * rp.dx + b.vy * rp.dy;
      if (sOld < 0 && sNew >= 0 && side < (rp.def.mouth || 22) && v > 0) { b.ramp = { rp, s: sNew, v }; b.stuck = null; return; }
    }
    if (b.y > 740 + EXT + Math.min(30, this.low - EXT) && b.y < 800 + EXT + Math.min(30, this.low - EXT) && b.vy > 0) {
      if (b.x > 20 && b.x < 60 && this.kickL.enabled) this.kick(b, 'L');
      else if (b.x > 385 && b.x < 425 && this.kickR.enabled) this.kick(b, 'R');
      else if (b.x > 180 && b.x < 265 && this.kickC.enabled) this.kick(b, 'C');
    }
  }
  kick(b, side) {
    if (this.kickCharges <= 0 || this.tilted) return;
    this.kickCharges--;
    if (side === 'C') { b.x = 222.5; b.y = 700 + EXT; b.vx = (Math.random() - 0.5) * 120; b.vy = -this.kickPower; } // reappears above the flipper tips, fired up the middle
    else { b.x = side === 'L' ? 40 : 405; b.y = 770 + EXT; b.vx = 0; b.vy = -this.kickPower; }
    ({ L: this.kickL, R: this.kickR, C: this.kickC })[side].flash = 0.4;
    this.fire('onKickback', b, side);
    this.hit('kickback', this.s.kickback, b.x, 720 + EXT, b);
  }

  // ---------- input ----------
  press(which, down) {
    if (which === 'left' || which === 'right') {
      const f = this.flippers[which === 'left' ? 0 : 1];
      if (down && !f.pressed) {
        if (!this.tilted && !this.paused && !this.over) this.sfx('flip', 0.7, f.px);
        for (const b of this.balls) if (b.frozen > 0) b.frozen = 0;
        const n = this.items().length; if (n) this.sel = (this.sel + (which === 'left' ? -1 : 1) + n) % n;
        if (this.skill.kind === 'lane' && this.lanes.length > 1 && (this.skill.armed > 0 || this.balls.some(x => x.inLane()))) this.skill.lane = (this.skill.lane + (which === 'left' ? -1 : 1) + this.lanes.length) % this.lanes.length;
        if (this.lanes.length > 1) { const lit = this.lanes.map(l => l.lit); if (which === 'left') lit.push(lit.shift()); else lit.unshift(lit.pop()); this.lanes.forEach((l, i) => l.lit = lit[i]); }
      }
      if (down && !f.pressed) f.upT = this.time; f.pressed = down; for (const u of this.flippers) if (u.up) u.pressed = (u.side === 1) === (which === 'left') ? down : u.pressed;
    } else if (which === 'plunge') {
      if (this.golfOn()) { if (down) this.golfPress(); return; }
      if (down) { this.plunge.held = true; }
      else if (this.plunge.held) {
        this.plunge.held = false;
        for (const b of this.balls) if (b.inLane() && b.y > 740 + EXT && Math.abs(b.vy) < 300 && b.auto < 0) {
          this.launchBall(b, this.plunge.charge);
          if (this.skill.kind === 'power') { if (Math.abs(this.plunge.charge - this.skill.band) <= this.bandHalf()) this.perfectStart(b); else this.float('perfect start missed', 442, 700, 'rgba(255,255,255,0.5)'); }
          else this.skill.armed = this.skill.kind === 'orbit' ? 2.5 : 3.5;
        }
        this.plunge.charge = 0;
      }
    } else if (which === 'nudge' && down && !this.tilted) {
      const pw = this.s.nudgePow || 1;
      for (const b of this.balls) if (!b.inLane() && !b.captured) { b.vx += (Math.random() - 0.5) * 160 * pw; b.vy -= 240 * pw; }
      this.tilt += this.s.nudgeTilt ?? 38; this.shake = 0.15 * Math.min(2, pw); this.sfx('nudge', 0.7); this.fire('onNudge');
      if (this.tilt > 100 && !this.fire('onTilt')) { this.tilted = true; this.banner('TILT!'); this.sfx('tilt', 0.9); }
    }
  }
  usePotion(i) {
    const id = this.run.potions[i]; if (!id || this.over) return;
    this.run.potions.splice(i, 1); POTIONS[id].use(this); this.float(POTIONS[id].name, 222, 480, '#8ff'); this.hudBuilt = false;
  }
  // The item bar: potions, then the gadget (character ability). Flippers move the cursor; Enter uses it.
  items() {
    const it = this.run.potions.map((id, i) => ({ type: 'potion', i, icon: POTIONS[id].icon, name: POTIONS[id].name }));
    if (this.run.gadget) it.push({ type: 'gadget', icon: GADGETS[this.run.gadget].icon, name: GADGETS[this.run.gadget].name });
    return it;
  }
  bandHalf() { return BAND_HALF * (this.s.skillBand || 1); }
  launchBall(b, charge) {
    b.vy = -(1100 + 750 * charge); this.sfx('launch', 0.4 + 0.6 * charge, b.x);
    if (this.saveArmed) { this.saveArmed = false; this.saveUntil = this.time + this.ballSaveTime; }
  }
  // golf-style opening launch: press 1 starts the marker, press 2 sets the power, press 3 must stop it in the gold zone on its way back
  golfOn() { return this.golf && !this.golf.done && this.skill.kind === 'power' && this.ballWaiting(); }
  golfHalf() { return GOLF_HALF * (this.s.skillBand || 1); }
  golfPress() {
    const G = this.golf;
    if (G.phase === 0) { G.phase = 1; G.pos = 0; }
    else if (G.phase === 1) { G.phase = 2; G.power = Math.max(0.2, G.pos); }
    else this.golfLaunch(Math.abs(G.pos - GOLF_ZONE) <= this.golfHalf());
  }
  golfLaunch(hit) {
    const G = this.golf; G.done = true; G.phase = 0;
    const b = this.balls.find(x => x.inLane() && x.y > 740 + EXT && x.auto < 0); this.plunge.charge = 0; if (!b) return;
    this.launchBall(b, G.power);
    if (hit) this.perfectStart(b); else this.float('perfect start missed', 442, 700, 'rgba(255,255,255,0.5)');
  }
  setupSkill() {
    const sk = this.skill; sk.armed = 0;
    if (sk.kind === 'lane') sk.lane = Math.floor(Math.random() * this.lanes.length);
    if (sk.kind === 'power') sk.band = 0.3 + Math.random() * 0.55;
  }
  perfectStart(b) {
    const sk = this.skill; sk.armed = 0; sk.perfects++;
    this.banner('PERFECT START!'); this.tableMult += 0.5; this.float('+0.5 MULT', 222, 520, '#f4c');
    this.hit('perfect', this.s.perfect, 222, 140, b);
    this.fire('onPerfect', b);
  }
  recall() { const b = this.balls.find(x => !x.inLane()); if (!b) return; b.x = 442; b.y = 785 + EXT; b.vx = 0; b.vy = 0; b.frozen = 0; b.captured = 0; b.charged = 0; this.setupSkill(); this.banner('RECALL'); }
  useSelected() {
    const it = this.items(); if (!it.length) return;
    const x = it[Math.min(this.sel, it.length - 1)];
    if (x.type === 'potion') this.usePotion(x.i); else this.useGadget();
    this.sel = Math.min(this.sel, Math.max(0, this.items().length - 1)); this.focusT = 0;
  }
  focus() {
    if (this.over || this.focusT > 0 || this.focusCd > 0 || this.focusDur <= 0) return;
    this.focusT = this.focusDur; this.focusCd = FOCUS_COOLDOWN;
  }
  ballWaiting() { return this.balls.some(b => b.inLane() && b.y > 740 + EXT && b.auto < 0); }
  togglePause() { if (this.over) return; this.paused = !this.paused; this.showRules = false; this.renderPause(); }
  // the table's rules page (pause, then R): what this table has, its objectives and how to finish them, built from the live table
  rulesHtml() {
    const L = this.L, th = THEMES[this.node.theme], li = a => a.filter(Boolean).map(x => `<li>${x}</li>`).join(''), act = (this.node && this.node.act) || this.run.act || 1;
    const clean = s => esc(String(s).replace(/\s*\(.*?\)/g, ''));
    const main = this.chapters.map((c, i) => `${this.chapters.length > 1 ? `<b>Part ${i + 1}:</b> ` : ''}${clean(c.label)} <small>(${Math.min(c.got, c.n)}/${c.n})</small>`);
    const sq = this.side, G = this.golf, sk = this.skill;
    const bonus = !sq ? null : sq.spell ? [`Spell <b>${esc(sq.word)}</b>. Each letter sits on a part of the table, two of them in the inlanes by the flippers. Hit that part to light the letter. The letters can be lit in any order.`,
        this.lettersFlip() ? `<b>Act ${act}:</b> hitting a lit letter again turns it <b>off</b>.` : act < LETTER_OFF_FROM_ACT ? `Act ${act}: lit letters stay lit. From Act ${LETTER_OFF_FROM_ACT} on, hitting a lit letter again turns it off.` : `Your Bookmark keeps lit letters lit.`,
        `Reward: ${esc(sq.rewardLabel || '')}${sq.done ? ' <b>(done)</b>' : ''}`] : [`${clean(sq.label)} <small>(${Math.min(sq.got, sq.n)}/${sq.n})</small>`, `Reward: ${esc(sq.rewardLabel || '')}`];
    const perfect = sk.kind !== 'power' ? [sk.kind === 'lane' ? 'Launch the ball into the glowing gold ★ lane. The flippers move which lane is gold.' : 'Launch the ball and make a full orbit.']
      : [G && !G.done ? '<b>First ball (now):</b> press Space to start the meter, press again to set the power, then press a third time while the marker is in the gold zone as it swings back.' : 'First ball: the three-press golf meter (used).',
         'Every later ball: hold Space and let go while the plunger marker is inside the narrow gold band.', 'Pays points and +0.5 Mult for this battle.'];
    const bumpers = this.circles.filter(c => c.kind === 'bumper').length, stand = this.walls.filter(w => w.kind === 'standup').length, drops = this.banks.reduce((n, b) => n + b.targets.length, 0);
    const parts = [bumpers && `${bumpers} bumpers`, this.lanes.length && `${this.lanes.length} top lanes: light them all for bonus Mult. The flippers shift which lanes are lit.`, drops && `${drops} drop targets in ${this.banks.length} bank${this.banks.length > 1 ? 's' : ''}`,
      stand && `${stand} standup targets`, this.saucers.length && `${this.saucers.length} saucer${this.saucers.length > 1 ? 's' : ''} (each pays 2 gold)`, this.spinners.length && `${this.spinners.length} spinner${this.spinners.length > 1 ? 's' : ''}`,
      (this.ramps || []).length && `${this.ramps.length} ramp${this.ramps.length > 1 ? 's' : ''}`, this.sealed ? 'Outlanes are sealed this act: a ball can only drain down the middle.' : 'Outlanes are open: a ball that falls down the far left or right drains unless a kickback saves it.'];
    return `<div class="pm-rules"><h3>📜 ${esc((L && L.name) || 'This table')}${th ? ` · ${th.icon} ${esc(th.name)}` : ''}</h3>
      <h4>🏁 Main quest</h4>${th ? `<p>${esc(th.desc)}</p>` : ''}<ul>${li(main)}</ul><p>Finish it, then press <kbd>C</kbd> to escape.</p>
      ${bonus ? `<h4>🔤 Bonus side quest</h4><ul>${li(bonus)}</ul>` : ''}
      ${this.sigil ? `<h4>✦ Wizard sigil</h4><ul>${li([clean(this.sigil.label)])}</ul>` : ''}
      <h4>★ Perfect Start</h4><ul>${li(perfect)}</ul>
      <h4>🧭 On this table</h4><ul>${li(parts)}</ul></div>`;
  }
  // DOM pause menu over the table: big readable item cards you can click to use.
  renderPause() {
    const wrap = this.cv && this.cv.parentNode; if (!wrap) return;
    let el = document.querySelector('.pausemenu');
    if (!this.paused || this.over) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.className = 'pausemenu'; }
    const scr = document.getElementById('scr'), pix = scr && getComputedStyle(scr).display !== 'none' && getComputedStyle(scr).visibility !== 'hidden'; /* pixel view: its screen sits above the app, so the menu goes on top of it */
    if (pix) { const r = scr.getBoundingClientRect(); if (el.parentNode !== document.body) document.body.appendChild(el); Object.assign(el.style, { position: 'fixed', inset: 'auto', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', zIndex: 7 }); }
    else { if (el.parentNode !== wrap) wrap.appendChild(el); el.removeAttribute('style'); }
    const it = this.items();
    const cards = it.map(x => {
            const key = x.type === 'potion' ? x.i + 1 : 'Q';
      const tip = x.type === 'potion' ? tipFor.potion(this.run.potions[x.i]) : tipFor.gadget(this.run.gadget);
      return `<button class="pitem ${x.type}" data-t="${x.type}" data-i="${x.i ?? ''}" data-tip="${esc(tip)}"><span class="picon">${x.icon}</span><span class="pname">${x.name}</span><kbd>${key}</kbd></button>`;
    }).join('');
    if (this.showRules) { el.innerHTML = `<div class="pm-box"><div class="pm-head"><b>📜 Table rules</b><span><button class="pm-back">◀ Back <kbd>R</kbd></button> <button class="pm-resume">▶ Resume <kbd>Space</kbd></button></span></div>${this.rulesHtml()}</div>`;
      el.querySelector('.pm-back').onclick = () => { this.showRules = false; this.renderPause(); }; el.querySelector('.pm-resume').onclick = () => this.togglePause(); return; }
    el.innerHTML = `<div class="pm-box"><div class="pm-head"><b>⏸ Paused</b><span>${feedbackBtn('fb-pause')} <button class="pm-rulesbtn">📜 Rules <kbd>R</kbd></button> <button class="pm-resume">▶ Resume <kbd>Space</kbd></button></span></div>
      ${it.length ? `<div class="pm-items">${cards}</div>` : '<p class="pm-sub">No items left.</p>'}
      <div class="pm-toggles"><label><input type="checkbox" id="tg-dmg"${SETTINGS.dmgNums ? ' checked' : ''}> Damage numbers</label><label><input type="checkbox" id="tg-hp"${SETTINGS.hpBars ? ' checked' : ''}> Health bars</label><label><input type="checkbox" id="tg-gore"${SETTINGS.gore ? ' checked' : ''}> Blood</label>${feat('sound') && window.soundOut ? `<label><input type="checkbox" id="tg-snd"${soundOut.muted ? '' : ' checked'}> Sound</label>` : ''}</div>
      <details class="pm-keys-wrap"${this.showKeys ? ' open' : ''}><summary>Controls</summary><div class="pm-keys">
        <div><kbd>Z</kbd><kbd>←</kbd> Left flipper</div><div><kbd>/</kbd><kbd>→</kbd> Right flipper</div>
        <div><kbd>Space</kbd><kbd>↓</kbd> Launch (hold)</div><div><kbd>X</kbd><kbd>↑</kbd> Shake</div>
        <div><kbd>E</kbd> Focus slow-mo</div><div><kbd>Enter</kbd> Use selected item</div>
        <div><kbd>1</kbd>–<kbd>5</kbd> Potions · <kbd>Q</kbd> Gadget</div><div><kbd>C</kbd> Cash out</div>
        <div><kbd>Space</kbd><kbd>P</kbd><kbd>Esc</kbd> Pause</div><div><kbd>R</kbd> Table rules (while paused)</div>
      </div></details></div>`;
    el.querySelector('#tg-dmg').onchange = ev => { SETTINGS.dmgNums = ev.target.checked; saveSettings(); };
    if (el.querySelector('#tg-snd')) el.querySelector('#tg-snd').onchange = ev => setSoundOut({ muted: !ev.target.checked });
    el.querySelector('#tg-gore').onchange = ev => { SETTINGS.gore = ev.target.checked; saveSettings(); };
    el.querySelector('#tg-hp').onchange = ev => { SETTINGS.hpBars = ev.target.checked; saveSettings(); };
    el.querySelector('details').ontoggle = ev => { this.showKeys = ev.target.open; };
    el.querySelector('.pm-resume').onclick = () => this.togglePause();
    el.querySelector('.pm-rulesbtn').onclick = () => { this.showRules = true; this.renderPause(); };
    el.querySelectorAll('.pitem').forEach(b => b.onclick = () => { if (b.dataset.t === 'potion') this.usePotion(+b.dataset.i); else this.useGadget(); this.renderPause(); });
  }
  useGadget() {
    if (this.abilityCd > 0 || !this.run.gadget || this.over) return;
    const a = GADGETS[this.run.gadget]; a.use(this); this.abilityCd = a.cd || 20; this.float(a.name, 222, 480, '#8cf');
  }

  start(canvas, hud) {
    this.cv = canvas; this.ctx = canvas.getContext('2d'); this.hud = hud;
    const keymap = { KeyZ: 'left', ControlLeft: 'left', ArrowLeft: 'left', KeyA: 'left', Slash: 'right', ControlRight: 'right', ArrowRight: 'right', KeyL: 'right', KeyM: 'right', Space: 'plunge', ArrowDown: 'plunge', KeyX: 'nudge', ArrowUp: 'nudge', KeyB: 'nudge', AltLeft: 'nudge', AltRight: 'nudge' };
    this.kd = e => {
      if (e.repeat) { if (keymap[e.code]) e.preventDefault(); return; }
      if (e.code === 'Space' && (this.paused || !this.ballWaiting())) { e.preventDefault(); this.spacePause = true; this.togglePause(); return; }
      if (keymap[e.code]) { e.preventDefault(); this.press(keymap[e.code], true); }
      else if (/^Digit[1-5]$/.test(e.code)) this.usePotion(+e.code[5] - 1);
      else if (e.code === 'KeyQ') this.useGadget();
      else if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); this.useSelected(); }
      else if (e.code === 'KeyE' || e.code === 'KeyF') this.focus();
      else if (e.code === 'KeyC') this.cashOut();
      else if (e.code === 'KeyR' && this.paused) this.showRules = !this.showRules;
      else if (e.code === 'Escape' && this.paused && this.showRules) this.showRules = false;
      else if (e.code === 'KeyP' || e.code === 'Escape') this.togglePause();
      if (this.paused) this.renderPause();
    };
    this.ku = e => { if (e.code === 'Space' && this.spacePause) { this.spacePause = false; e.preventDefault(); return; } if (keymap[e.code]) { e.preventDefault(); this.press(keymap[e.code], false); } };
    window.addEventListener('keydown', this.kd); window.addEventListener('keyup', this.ku);
    this.pointers = {};
    const toLogical = e => { const r = canvas.getBoundingClientRect(), X = (e.clientX - r.left) / r.width * TW;
      return this.lean ? this.unproj(X, (e.clientY - r.top) / r.width * TW) : [X, (e.clientY - r.top) / r.height * TH]; };
    // Mouse: left button = left flipper, right button = right flipper, middle = launch. Anywhere except UI.
    const mouseAct = { 0: 'left', 2: 'right', 1: 'plunge' }, onUi = e => e.target.closest && e.target.closest('button, .hud, .topbar, #tip, .pause, .pausemenu, a, input');
    this.md = e => { if (this.paused || onUi(e)) return; const a = mouseAct[e.button]; if (a) { e.preventDefault(); this.press(a, true); } };
    this.mu = e => { const a = mouseAct[e.button]; if (a) this.press(a, false); };
    this.cm = e => { if (!onUi(e)) e.preventDefault(); };
    window.addEventListener('mousedown', this.md); window.addEventListener('mouseup', this.mu); window.addEventListener('contextmenu', this.cm);
    canvas.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); // no fake mouse clicks, no double-tap zoom
    // phones: a held press anywhere on the table must not start text selection, the loupe/magnifier or the long-press menu
    if (!window.__noLoupe) { window.__noLoupe = 1; const onTable = e => e.target.closest && e.target.closest('.tablescreen') && !onUi(e);
      for (const ev of ['touchstart', 'touchmove']) document.addEventListener(ev, e => { if (onTable(e)) e.preventDefault(); }, { passive: false });
      document.addEventListener('selectstart', e => { if (onTable(e)) e.preventDefault(); }); }
    canvas.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse') return; // handled above
      e.preventDefault(); const [x, y] = toLogical(e);
      const ready = this.balls.some(b => b.inLane() && b.y > 740 + EXT);
      const act = ready && x > 330 && y > 560 ? 'plunge' : x < TW / 2 ? 'left' : 'right';
      this.pointers[e.pointerId] = act; this.press(act, true);
    });
    const up = e => { const a = this.pointers[e.pointerId]; if (a) { this.press(a, false); delete this.pointers[e.pointerId]; } };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    this.onResize = () => this.resize(); window.addEventListener('resize', this.onResize); this.resize();
    requestAnimationFrame(() => { if (!this.stopped) this.resize(); }); setTimeout(() => { if (!this.stopped) this.resize(); }, 250); // again once the score bar and HUD have laid out
    this.last = performance.now();
    const loop = t => {
      if (this.stopped) return;
      const dt = Math.min(0.033, (t - this.last) / 1000); this.last = t;
      this.update(dt); if (window.gameRoll) gameRoll(this, dt); this.render(); this.slideFx(); this.updateHud();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
  stop() { if (window.gameRollStop) gameRollStop(); window.removeEventListener('mousedown', this.md); window.removeEventListener('mouseup', this.mu); window.removeEventListener('contextmenu', this.cm); this.stopped = true; window.removeEventListener('keydown', this.kd); window.removeEventListener('keyup', this.ku); window.removeEventListener('resize', this.onResize); }
  resize() {
    const p = this.cv.parentElement, dpr = window.devicePixelRatio || 1;
    this.lean = TILT_ON && !window.matchMedia(TILT_OFF_MQ).matches; let H = TH;
    if (this.lean) { this.tiltY0 = 0; this.tiltY0 = this.proj(0, -10)[1] - TILT.top; H = this.proj(0, TH + 10)[1]; }
    const pad = this.lean ? 0 : 34; // flat view: leave room for the canvas border and the wooden rim drawn around it
    const sc = Math.min((p.clientWidth - pad) / TW, (p.clientHeight - pad) / H);
    this.cv.style.width = TW * sc + 'px'; this.cv.style.height = H * sc + 'px';
    this.cv.width = Math.round(TW * sc * dpr); this.cv.height = Math.round(H * sc * dpr); this.sc = sc * dpr;
    this.cv.classList.toggle('tilt3d', this.lean);
    if (this.lean) { // the flat floor is rendered a little larger than shown, so the far (shrunk) end stays smooth
      if (!this.floorCv) this.floorCv = document.createElement('canvas');
      this.floorSc = this.sc * 1.25; this.floorCv.width = Math.round((TW + 20) * this.floorSc); this.floorCv.height = Math.round((TH + 20) * this.floorSc); this.floorCtx = this.floorCv.getContext('2d');
    }
  }
  // table point -> tilted canvas point (table units) and its depth scale k (1 at the near edge, smaller further away)
  proj(x, y) { const s = Math.sin(TILT.a), c = Math.cos(TILT.a), u = TH - y, k = TILT.f / (TILT.f + u * s); return [TW / 2 + (x - TW / 2) * k, (TH - u * c) * k - this.tiltY0, k]; }
  unproj(X, Y) { const s = Math.sin(TILT.a), c = Math.cos(TILT.a); Y += this.tiltY0; const u = TILT.f * (TH - Y) / (Y * s + c * TILT.f), k = TILT.f / (TILT.f + u * s); return [TW / 2 + (X - TW / 2) / k, TH - u]; }
  composeTilt() {
    const out = this.ctx, src = this.floorCv, fs = this.floorSc, S = this.sc, s = Math.sin(TILT.a), c = Math.cos(TILT.a), f = TILT.f;
    out.setTransform(1, 0, 0, 1, 0, 0); out.clearRect(0, 0, this.cv.width, this.cv.height); out.imageSmoothingEnabled = true; out.imageSmoothingQuality = 'high';
    const rowY = j => { const Y = j / S + this.tiltY0; return TH - f * (TH - Y) / (Y * s + c * f); }; // table y shown at canvas pixel row j
    for (let j = 0; j < this.cv.height; j++) {
      const y0 = rowY(j), y1 = rowY(j + 1); if (y1 < -10 || y0 > TH + 10) continue;
      const a = Math.max(-10, y0), b = Math.min(TH + 10, y1), k = f / (f + (TH - (a + b) / 2) * s);
      out.drawImage(src, 0, (a + 10) * fs, src.width, Math.max(1, (b - a) * fs), (TW / 2 - (TW / 2 + 10) * k) * S, j, (TW + 20) * k * S, 1);
    }
    // wooden cabinet rim around the leaning floor (replaces the flat CSS frame)
    const q = [this.proj(-9, -9), this.proj(TW + 9, -9), this.proj(TW + 9, TH + 9), this.proj(-9, TH + 9)];
    out.setTransform(S, 0, 0, S, 0, 0); out.lineJoin = 'round';
    for (const [w, col] of [[13, INK], [9, '#7a4e26'], [3, INK]]) { out.beginPath(); q.forEach(([X, Y], i) => i ? out.lineTo(X, Y) : out.moveTo(X, Y)); out.closePath(); out.lineWidth = w; out.strokeStyle = col; out.stroke(); }
    // upright layer, far to near so nearer things overlap farther ones
    this.ups.sort((p, q) => p[3] - q[3] || p[1] - q[1]);
    for (const [x, y, fn] of this.ups) { const [X, Y, k] = this.proj(x, y); out.save(); out.setTransform(S * k, 0, 0, S * k, X * S, Y * S); out.translate(-x, -y); out.textAlign = 'center'; out.textBaseline = 'alphabetic'; out.lineJoin = 'round'; fn(out); out.restore(); }
  }

  // ---------- rendering ----------
  render() {
    const T = this.lean, ctx = T ? this.floorCtx : this.ctx, Z = this.Z;
    // U(x, y, draw, layer): things that should stand up. Tilted: queued and drawn upright after the floor is warped. Flat: drawn now.
    this.ups = []; const U = (x, y, fn, layer = 0) => T ? this.ups.push([x, y, fn, layer]) : fn(ctx);
    if (T) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, this.floorCv.width, this.floorCv.height); ctx.setTransform(this.floorSc, 0, 0, this.floorSc, 10 * this.floorSc, 10 * this.floorSc); ctx.textAlign = 'center'; }
    else ctx.setTransform(this.sc, 0, 0, this.sc, 0, 0);
    if (this.shake > 0) ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
    if (!this.bgCache) this.bgCache = paintForest(this);
    ctx.drawImage(this.bgCache, -10, -10, TW + 20, TH + 20);
    if (this.isLast()) { ctx.strokeStyle = `rgba(255,60,40,${0.35 + 0.2 * Math.sin(this.time * 6)})`; ctx.lineWidth = 10; ctx.strokeRect(5, 5, TW - 10, TH - 10); }
    ctx.globalAlpha = 0.14; ctx.fillStyle = '#fff1cf'; ctx.font = '40px "Luckiest Guy", "Fredoka", system-ui'; ctx.textAlign = 'center';
    ctx.fillText(this.L.name.toUpperCase(), 222, 520); ctx.globalAlpha = 1;
    // lane lights sit on the floor, so a ramp passes over them
    for (const l of this.lanes) {
      if (l.lit) { ctx.fillStyle = 'rgba(120,255,200,0.35)'; ctx.beginPath(); ctx.arc(l.x, l.y, 14, 0, 7); ctx.fill(); }
      ctx.beginPath(); ctx.moveTo(l.x, l.y - 9); ctx.lineTo(l.x + 7, l.y); ctx.lineTo(l.x, l.y + 9); ctx.lineTo(l.x - 7, l.y); ctx.closePath();
      ctx.fillStyle = l.lit ? '#5fffc0' : '#2c4a3c'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = l.lit ? '#eafff6' : 'rgba(255,255,255,0.2)'; ctx.beginPath(); ctx.moveTo(l.x, l.y - 7); ctx.lineTo(l.x + 3, l.y - 1); ctx.lineTo(l.x, l.y); ctx.lineTo(l.x - 3, l.y - 1); ctx.fill(); }
    // ramps: raised tracks, drawn on the floor UNDER the table parts, so lanes, targets and bumpers stay visible; only a ball riding it is drawn on top
    for (const rp of this.ramps || []) {
      if (rp.def.flat) continue; // floor lanes are drawn by their walls
      const path = () => { ctx.beginPath(); rp.pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); };
      ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      // sample along the track so height (and the shadow that falls away from it) changes smoothly
      const S = []; for (let d = 0; d <= rp.len; d += 8) { const q = this.rampPoint(rp, d); S.push([q.x, q.y, this.rampZ(rp, d)]); }
      const SH = z => [z * 0.9, z * 1.25]; // shadow offset grows with height (light from the top-left)
      ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = rp.def.wire ? 12 : 26;
      ctx.beginPath(); S.forEach(([x, y, z], i) => { const [ox, oy] = SH(z); i ? ctx.lineTo(x + ox, y + oy) : ctx.moveTo(x + ox, y + oy); }); ctx.stroke();
      if (rp.routes) { const o = rp.routes[rp.gate ^ 1], sk = o.cum.findIndex(c => c >= (rp.forkS || 0)); // idle branch: plain and dim
        ctx.beginPath(); o.pts.slice(Math.max(0, sk)).forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
        ctx.strokeStyle = INK; ctx.lineWidth = rp.def.wire ? 6 : 30; ctx.stroke(); ctx.strokeStyle = 'rgba(120,120,130,0.75)'; ctx.lineWidth = rp.def.wire ? 3 : 22; ctx.stroke(); }
      const RL = RAMP_LOOK[this.node.zone] || RAMP_LOOK.arcade, mix = ([a, b], k) => `rgb(${a[0] + (b[0] - a[0]) * k | 0},${a[1] + (b[1] - a[1]) * k | 0},${a[2] + (b[2] - a[2]) * k | 0})`;
      for (const c of rp.stands || []) { // stands: a strut from the track down to the bouncy post on the floor
        ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(c.top[0], c.top[1]); ctx.lineTo(c.x, c.y); ctx.stroke();
        ctx.strokeStyle = RL.strut; ctx.lineWidth = 3; ctx.stroke(); }
      if (rp.funnel) { const [[a1x, a1y, b1x, b1y], [a2x, a2y, b2x, b2y]] = rp.funnel; // entrance lane: darker floor between the funnel walls, then the walls
        ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.moveTo(a1x, a1y); ctx.lineTo(b1x, b1y); ctx.lineTo(b2x, b2y); ctx.lineTo(a2x, a2y); ctx.closePath(); ctx.fill();
        for (const [ax, ay, bx, by] of rp.funnel) { ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); ctx.strokeStyle = RL.rail; ctx.lineWidth = 4; ctx.stroke(); } }
      const W = !!rp.def.wire; if (!W) { // a wire ramp has no deck, only rails and ties
      path(); ctx.strokeStyle = INK; ctx.lineWidth = 34; ctx.stroke();
      path(); ctx.strokeStyle = rp.flash > 0 ? '#fff4c0' : mix(RL.bed, 0.5); ctx.lineWidth = 28; ctx.stroke(); // one continuous base, then shading on top
      path(); ctx.strokeStyle = rp.flash > 0 ? '#ffd86a' : mix(RL.deck, 0.3); ctx.lineWidth = 20; ctx.stroke();
      ctx.lineCap = 'butt';
      for (let i = 1; i < S.length; i++) { const [ax, ay, az] = S[i - 1], [bx, by] = S[i], k = az / rp.h; // higher = lighter
        ctx.strokeStyle = rp.flash > 0 ? '#fff4c0' : mix(RL.bed, k); ctx.lineWidth = 28; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
        ctx.strokeStyle = rp.flash > 0 ? '#ffd86a' : mix(RL.deck, k); ctx.lineWidth = 20; ctx.stroke(); } }
      const across = (i, w) => { const j = Math.min(i + 1, S.length - 1), h = Math.max(i - 1, 0), tx = S[j][0] - S[h][0], ty = S[j][1] - S[h][1], l = Math.hypot(tx, ty) || 1; return [S[i][0] - ty / l * w, S[i][1] + tx / l * w, S[i][0] + ty / l * w, S[i][1] - tx / l * w]; };
      if (W) { ctx.lineCap = 'butt'; for (let i = 1; i < S.length; i += 3) { const [ax, ay, bx, by] = across(i, 15); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.stroke(); ctx.strokeStyle = RL.strut; ctx.lineWidth = 1.5; ctx.stroke(); } } // wire ramp: cross ties holding the two rails
      else if (RL.detail && !(rp.flash > 0)) { ctx.save(); const d = RL.detail;
        if (d === 'planks' || d === 'vines') { ctx.strokeStyle = 'rgba(40,24,10,0.45)'; ctx.lineWidth = 1.5; // plank seams across the deck
          for (let i = 1; i < S.length; i++) { const [ax, ay, bx, by] = across(i, 10); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); } }
        if (d === 'vines') for (let i = 2; i < S.length; i += 3) { const k = i % 2 ? 1 : -1, [ax, ay, bx, by] = across(i, 14 * k); // leaves hanging on the rails
          ctx.fillStyle = i % 4 ? '#5cbf4a' : '#8ee06a'; ctx.beginPath(); ctx.ellipse(ax, ay, 4, 2.2, Math.atan2(by - ay, bx - ax) + 0.6, 0, 7); ctx.fill(); }
        if (d === 'blocks') { ctx.strokeStyle = 'rgba(30,24,16,0.4)'; ctx.lineWidth = 1.2; // stone blocks, staggered
          for (let i = 1; i < S.length; i += 2) { const [ax, ay, bx, by] = across(i, 10), mx = (ax + bx) / 2, my = (ay + by) / 2, o = (i >> 1) % 2;
            ctx.beginPath(); if (o) { ctx.moveTo(ax, ay); ctx.lineTo(mx, my); } else { ctx.moveTo(mx, my); ctx.lineTo(bx, by); } ctx.stroke(); } }
        if (d === 'glint') { ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.5; // frosty streaks
          for (let i = 1; i < S.length; i += 3) { const [ax, ay, bx, by] = across(i, 6); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo((ax + bx) / 2, (ay + by) / 2); ctx.stroke(); } }
        if (d === 'seam' || d === 'neon') { const glow = d === 'seam' ? `rgba(255,${120 + 60 * Math.sin(this.time * 3) | 0},40,0.85)` : 'rgba(80,220,255,0.8)';
          ctx.strokeStyle = glow; ctx.shadowColor = glow; ctx.shadowBlur = 8; ctx.lineWidth = d === 'seam' ? 3 : 2; path(); ctx.stroke(); }
        ctx.restore(); }
      ctx.lineCap = 'round';
      if (rp.element === 'volt') for (let i = 0; i < S.length; i += 14) { const [x, y] = S[i], on = Math.sin(this.time * 9 + i) > 0.6; // storm rods along the rail
        ctx.fillStyle = on ? '#bfe6ff' : '#4a6a90'; ctx.beginPath(); ctx.arc(x, y, on ? 3.5 : 2.5, 0, 7); ctx.fill(); }
      for (const k of [-1, 1]) { // solid side rails so the ramp's shape stays readable
        ctx.beginPath(); S.forEach(([x, y], i) => { const j = Math.min(i + 1, S.length - 1), h = Math.max(i - 1, 0), tx = S[j][0] - S[h][0], ty = S[j][1] - S[h][1], l = Math.hypot(tx, ty) || 1, px = x - ty / l * 14 * k, py = y + tx / l * 14 * k; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
        ctx.strokeStyle = INK; ctx.lineWidth = W ? 6 : 4; ctx.stroke(); ctx.strokeStyle = rp.flash > 0 ? '#ffd86a' : W ? '#e4ecf4' : RL.rail; ctx.lineWidth = W ? 3 : 2; ctx.stroke(); }
      ctx.globalAlpha = 1;
      if (!RL.detail && !W) { path(); ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2; ctx.setLineDash([6, 10]); ctx.stroke(); ctx.setLineDash([]); }
      if (rp.routes) { const q = this.rampPoint(rp, Math.min(rp.len, (rp.forkS || 0) + 22)); // gate: arrow onto the live branch
        ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(Math.atan2(q.dy, q.dx)); ctx.fillStyle = '#9ef'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-6, -8); ctx.lineTo(-2, 0); ctx.lineTo(-6, 8); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
      const [x0, y0] = rp.pts[0], pulse = 0.5 + 0.5 * Math.sin(this.time * 6); // arrows at the mouth: shoot here
      for (let k = 0; k < 3; k++) { const ax = x0 + rp.dx * (k * 14 - 6), ay = y0 + rp.dy * (k * 14 - 6), a = Math.atan2(rp.dy, rp.dx);
        ctx.save(); ctx.translate(ax, ay); ctx.rotate(a); ctx.fillStyle = `rgba(255,${200 + 55 * pulse | 0},80,${0.45 + 0.4 * ((pulse + k / 3) % 1)})`;
        ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-4, -7); ctx.lineTo(-4, 7); ctx.closePath(); ctx.fill(); ctx.restore(); }
      ctx.fillStyle = '#ffd86a'; ctx.font = 'bold 12px "Fredoka", system-ui'; ctx.textAlign = 'center'; ctx.fillText('RAMP', x0 + 4, y0 + 22);
      ctx.restore();
    }
    // hazards
    for (const h of this.hazards) {
      const hz = Z.hazard, erupt = hz === 'lava' && (h.phase % 4) > 3.2;
      const col = hz === 'mud' ? 'rgba(90,70,30,0.55)' : hz === 'sand' ? 'rgba(220,180,90,0.35)' : erupt ? 'rgba(255,120,30,0.8)' : 'rgba(255,70,20,' + (0.2 + 0.15 * ((h.phase % 4) / 4)) + ')';
      if (hz === 'mud' || hz === 'sand' || hz === 'ice' || hz === 'thicket') drawBog(ctx, h, hz, this.time, this.slickMud);
      else { ctx.fillStyle = col; blobPath(ctx, h, this.time); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke(); }
      if (this.slickMud) { ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.font = '13px "Fredoka", system-ui'; ctx.fillText('SLICK', h.x, h.y + 4); }
    }
    for (const q of this.mudSplats) drawMudSplat(ctx, q);
    for (const r of this.mudRings) { const k = 1 - r.life / 0.5, rr = 6 + k * 34; ctx.strokeStyle = `rgba(40,25,8,${0.6 * (1 - k)})`; ctx.lineWidth = 3 * (1 - k) + 1; ctx.beginPath(); ctx.ellipse(r.x, r.y, rr, rr * 0.8, 0, 0, 7); ctx.stroke(); }
    for (const p of this.mudAir) { ctx.fillStyle = `rgba(0,0,0,${Math.max(0.08, 0.3 - p.z / 200)})`; ctx.beginPath(); ctx.ellipse(p.x, p.y, p.s * 1.1, p.s * 0.6, 0, 0, 7); ctx.fill(); }
    if (this.wind) { ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.font = '14px "Fredoka", system-ui'; ctx.fillText((this.wind > 0 ? 'WIND →' : '← WIND') + ' ' + Math.abs(Math.round(this.wind / 26)), 222, 470); }
    // walls
    const strokeSegs = (filter, color, w) => {
      ctx.beginPath(); for (const s of this.walls) if (filter(s)) { ctx.moveTo(s.ax, s.ay); ctx.lineTo(s.bx, s.by); }
      ctx.strokeStyle = color; ctx.globalAlpha = 0.15; ctx.lineWidth = w + 14; ctx.stroke(); ctx.globalAlpha = 1;
      ctx.strokeStyle = INK; ctx.lineWidth = w + 5; ctx.stroke();
      ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = Math.max(1, w / 3); ctx.stroke();
    };
    ctx.lineCap = 'round';
    for (const s of this.walls) if (s.kind === 'gate' || s.kind === 'backboard') logSeg(ctx, s, 9);
    const zk = this.node.zone;
    for (const s of this.walls) if (s.kind === 'seal') railSeg(ctx, s, zk, false, true);
    for (const s of this.walls) {
      if (s.kind === 'sling') railSeg(ctx, s, zk, s.flash > 0, false);
      else if (s.kind === 'drop') { if (s.alive) { plankSeg(ctx, s); } else { ctx.strokeStyle = 'rgba(60,35,15,0.5)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(s.ax, s.ay); ctx.lineTo(s.bx, s.by); ctx.stroke(); } }
      else if (s.kind === 'standup') crystalSeg(ctx, s, s.flash > 0);
    }
    for (const c of this.circles) {
      if (c.kind === 'bumper') {
        const k = c.pop > 0 ? 1 - c.pop / 0.4 : 1, bounce = c.pop > 0 ? 0.24 * Math.exp(-5 * k) * Math.cos(k * 16) : 0; // springy overshoot that settles
        if (c.pop > 0) { const g = ctx.createRadialGradient(c.x, c.y, c.r * 0.6, c.x, c.y, c.r * 2.3), a = 0.55 * (1 - k); // light spilling onto the table
          g.addColorStop(0, `rgba(255,240,160,${a})`); g.addColorStop(1, 'rgba(255,200,80,0)'); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c.x, c.y, c.r * 2.3, 0, 7); ctx.fill(); ctx.restore(); }
        if (c.pop > 0) { ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(Math.atan2(c.hy, c.hx)); ctx.scale(1 - bounce * 0.6, 1 + bounce * 0.4); ctx.rotate(-Math.atan2(c.hy, c.hx)); ctx.translate(-c.x, -c.y); } // squashed along the hit, bulging across it
        { const rr = c.r * (1 + Math.max(0, bounce) * 0.5), fl = c.flash > 0; if (zk === 'desert') drawCactusBumper(ctx, c.x, c.y, rr, fl); else if (zk === 'lava') drawMagmaBumper(ctx, c.x, c.y, rr, fl, this.time); else if (BUMPERS[zk]) BUMPERS[zk](ctx, c.x, c.y, rr, fl, this.time); else drawMushroom(ctx, c.x, c.y, rr, fl); }
        if (c.pop > 0) ctx.restore();
      } else if (c.kind === 'stand') { const fl = c.flash > 0; // ramp stand post: rubber ring on a metal post
        ctx.beginPath(); ctx.arc(c.x, c.y, c.r + 1.5, 0, 7); ctx.fillStyle = fl ? '#fff4c0' : '#e8604a'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
        ctx.beginPath(); ctx.arc(c.x, c.y, c.r * 0.45, 0, 7); ctx.fillStyle = fl ? '#ffd86a' : '#c8d0d8'; ctx.fill(); ctx.lineWidth = 1.5; ctx.stroke();
      } else { ctx.beginPath(); ctx.arc(c.x, c.y, c.r + 1, 0, 7); ctx.fillStyle = c.kind === 'rim' ? '#f80' : '#9a9488'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke(); }
    }
    for (const r of this.bumpRings) { const k = Math.max(0, 1 - r.life / 0.32); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.7 * (1 - k); ctx.strokeStyle = r.col; ctx.lineWidth = 4 * (1 - k) + 1; ctx.beginPath(); ctx.arc(r.x, r.y, r.r * (1.05 + k * 1.3), 0, 7); ctx.stroke(); ctx.restore(); }
    for (const c of this.circles) if (c.star > 0) { // starburst where the ball struck
      const k = c.star / 0.14, px = c.x + c.hx * c.r, py = c.y + c.hy * c.r, L = 10 + 12 * (1 - k), a0 = Math.atan2(c.hy, c.hx);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = k; ctx.fillStyle = '#fff8d0'; ctx.beginPath();
      for (let i = 0; i < 16; i++) { const a = a0 + i / 16 * 6.2832, rr = i % 2 ? L * 0.28 : L * (i % 4 ? 0.7 : 1); ctx.lineTo(px + Math.cos(a) * rr, py + Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill(); ctx.restore();
    }
    if (this.bumpSparks.length) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; // streaks: length follows speed, fade and thin as they die
      for (const p of this.bumpSparks) { const k = p.life / p.max; ctx.globalAlpha = Math.min(1, k * 1.6); ctx.strokeStyle = p.col; ctx.lineWidth = p.w * (0.4 + 0.6 * k); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); ctx.stroke(); }
      ctx.restore(); }
    for (const o of this.spellTargets || []) { if ((this.level || 0) !== o.letterScreen) continue; /* letters: flat lamp inserts on the playfield */ const [x, y] = this.spellLamp(o), lit = o.letterLit; ctx.fillStyle = lit ? '#ffd36a' : 'rgba(150,135,180,0.6)'; ctx.font = 'bold 18px "Fredoka", system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(o.letter, x, y + 1); ctx.textBaseline = 'alphabetic'; }
    for (const sp of this.spinners) { ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(sp.x - sp.w / 2, sp.y - 2, sp.w, 5); U(sp.x, sp.y, c => drawSpinner(c, sp)); }
    for (const w of this.whirls) U(w.x, w.y, c => drawWhirl(c, w, this.time), 2);
    for (const sa of this.saucers) { ctx.beginPath(); ctx.arc(sa.x, sa.y, 14, 0, 7); ctx.fillStyle = '#120a04'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 10; ctx.stroke(); ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = '#c08a4a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(sa.x, sa.y, 15, 3.6, 5.6); ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.font = '13px "Fredoka", system-ui'; ctx.fillText('ORBIT', 240, 52);
    // kickbacks
    for (const [k, x] of [[this.kickL, 40], [this.kickR, 405], [this.kickC, 222.5]]) {
      if (!k.enabled || (this.sealed && k !== this.kickC)) continue; // sealed outlanes can't kick
      const on = this.kickCharges > 0;
      ctx.fillStyle = k.flash > 0 ? '#fff' : on ? '#7f7' : 'rgba(120,255,120,0.2)';
      ctx.beginPath(); ctx.moveTo(x, 790 + EXT); ctx.lineTo(x - 12, 812 + EXT); ctx.lineTo(x + 12, 812 + EXT); ctx.fill();
      ctx.font = 'bold 14px "Fredoka", system-ui'; ctx.fillText(this.kickCharges > 99 ? '∞' : this.kickCharges, x, 830 + EXT);
    }
    // plunger
    { const py = 802 + EXT + this.plunge.charge * 26; ctx.lineWidth = 2; ctx.strokeStyle = INK;
      ctx.fillStyle = '#6b4423'; ctx.fillRect(439, py + 10, 8, 30); ctx.strokeRect(439, py + 10, 8, 30);
      ctx.fillStyle = '#d9a441'; ctx.fillRect(430, py, 26, 11); ctx.strokeRect(430, py, 26, 11); }
    // flippers
    for (const f of this.flippers) {
      const tx = f.px + f.side * Math.cos(f.a) * this.flen(f), ty = f.py + Math.sin(f.a) * this.flen(f);
      const ang = Math.atan2(ty - f.py, tx - f.px), r0 = 9, r1 = 4.5, len = Math.hypot(tx - f.px, ty - f.py);
      ctx.save(); ctx.translate(f.px, f.py); ctx.rotate(ang);
      const paddle = () => { ctx.beginPath(); ctx.arc(0, 0, r0, Math.PI / 2, -Math.PI / 2); ctx.lineTo(len, -r1); ctx.arc(len, 0, r1, -Math.PI / 2, Math.PI / 2); ctx.closePath(); };
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.translate(2, 4); paddle(); ctx.fill(); ctx.translate(-2, -4);
      const wg = ctx.createLinearGradient(0, -r0, 0, r0); { const pal = this.tilted ? ['#777', '#555', '#333'] : ({ gilded: ['#fff2a0', '#e0b020', '#8a6400'], long: ['#dfe8f0', '#9aaabb', '#55606c'], spiked: ['#b8e080', '#5c8a30', '#2e4a18'], sticky: ['#ffd27a', '#e59a2a', '#9a5a10'] }[this.ptype] || ['#e8b877', '#b07a40', '#6b4423']); wg.addColorStop(0, pal[0]); wg.addColorStop(0.5, pal[1]); wg.addColorStop(1, pal[2]); }
      { const en = (this.run.paddles || {})[f.side > 0 ? 'L' : 'R']; if (en) { ctx.save(); paddle(); ctx.strokeStyle = ENCHANTS[en].color; ctx.globalAlpha = 0.45 + 0.25 * Math.sin(this.time * 5); ctx.lineWidth = 9; ctx.stroke(); ctx.restore(); } }
      paddle(); ctx.fillStyle = wg; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
      ctx.strokeStyle = 'rgba(70,40,15,0.6)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(8, -2); ctx.quadraticCurveTo(len * 0.5, -5, len - 4, -1); ctx.moveTo(12, 3); ctx.quadraticCurveTo(len * 0.55, 1, len - 8, 2); ctx.stroke();
      ctx.fillStyle = '#e8c35a'; ctx.beginPath(); ctx.arc(0, 0, 5, 0, 7); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
      ctx.fillStyle = '#fff6c0'; ctx.beginPath(); ctx.arc(-1.5, -1.5, 1.5, 0, 7); ctx.fill();
      ctx.restore();
    }
    // blood on the forest floor (under the monsters)
    for (const sp of this.splats) drawSplat(ctx, sp);
    // enemies & shots
    ctx.textBaseline = 'middle';
    const high = e => e.ramp || e.state === 'climb' || e.state === 'fall'; // drawn later, over the ramps
    const drawEnemy = e => {
      U(e.x, e.y, c => { c.textBaseline = 'middle'; // stands on the board itself: its own feet shadow is the only contact, no base
        if (e.z > 0) { c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(e.x + e.z * 0.9, e.y + e.z * 1.25 + e.r * 0.8, e.r * 0.8, e.r * 0.25, 0, 0, 7); c.fill(); // shadow on the floor below
          const zs = this.rampFit(e); c.translate(e.x, e.y); c.scale(zs, zs); c.translate(-e.x, -e.y); }
        this.drawPosed(c, e);
        if (SETTINGS.hpBars && e.hp < e.maxHp) { c.fillStyle = INK; c.fillRect(e.x - 16, e.y - e.r - 12, 32, 6); c.fillStyle = '#ff4d6d'; c.fillRect(e.x - 15, e.y - e.r - 11, 30 * Math.max(0, e.hp) / e.maxHp, 4); }
        if (e.state === 'aim') { const urgent = e.aim < 1.5; c.font = 'bold 14px "Fredoka", system-ui'; c.fillStyle = urgent ? '#f55' : '#fc4'; c.fillText('⚠ ' + Math.ceil(e.aim) + 's · ' + e.dmg + ' dmg', e.x, e.y - 32); }
        else if (e.frozen > 0) { c.font = 'bold 14px "Fredoka", system-ui'; c.fillStyle = '#8ef'; c.fillText('FROZEN', e.x, e.y - 32); }
      }, high(e) ? 1 : 0);
      if (e.state === 'aim') {
        const frac = 1 - e.aim / e.windup, urgent = e.aim < 1.5;
        ctx.strokeStyle = urgent ? '#f33' : '#fc4'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 7, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2); ctx.stroke();
        if (urgent) { ctx.strokeStyle = 'rgba(255,50,50,' + (0.25 + 0.25 * Math.sin(this.time * 20)) + ')'; ctx.lineWidth = 1; ctx.setLineDash([4, 6]); ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(222, 800); ctx.stroke(); ctx.setLineDash([]); }
      }
    }
    this.drawTheme(ctx, U);
    if (this.screens) this.dun ? this.drawDun(ctx) : this.drawStack(ctx);
    if (this.glut && !this.glut.dead) { const G = this.glut; U(G.x, G.y, c => { // 2D Glutton
      c.fillStyle = G.flash > 0 ? '#fff' : '#7a3a9a'; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.arc(G.x, G.y, G.r, 0, 7); c.fill(); c.stroke();
      const mh = 4 + G.r * 0.55 * G.open; c.fillStyle = '#3a0a1a'; c.beginPath(); c.ellipse(G.x, G.y + G.r * 0.35, G.r * 0.6, mh, 0, 0, 7); c.fill(); c.stroke();
      c.fillStyle = G.phase === 'closed' ? '#ffd84a' : '#ff4a4a'; for (const s of [-1, 1]) { c.beginPath(); c.arc(G.x + s * G.r * 0.38, G.y - G.r * 0.35, 5, 0, 7); c.fill(); }
      for (let i = 0; i < G.eaten; i++) { c.strokeStyle = '#ddd'; c.beginPath(); c.arc(G.x + (i - (G.eaten - 1) / 2) * 12, G.y - G.r * 0.05, 4, 0, 7); c.stroke(); } }); }
    for (const e of this.enemies) if (!high(e)) drawEnemy(e);
    for (const d of this.dying) U(d.x, d.y, c => this.drawPosed(c, d), d.z > 0 ? 1 : 0); // knock-out tumbles
    if ((this.wiz && this.wiz.t > 0) || this.sigilFlash > 0) U(222, 9999, c => { // wizard mode: violet glow round the table and a countdown; a sigil flashes the same glow
      const on = this.wiz && this.wiz.t > 0, k = on ? 0.55 + 0.25 * Math.sin(this.time * 6) : Math.min(1, this.sigilFlash);
      c.save(); c.lineWidth = 14; c.strokeStyle = `rgba(170,110,255,${0.5 * k})`; c.strokeRect(7, 7, TW - 14, TH - 14); c.lineWidth = 4; c.strokeStyle = `rgba(255,230,140,${0.6 * k})`; c.strokeRect(14, 14, TW - 28, TH - 28);
      if (on) { c.font = '22px "Luckiest Guy", "Fredoka", system-ui'; c.textAlign = 'center'; c.lineJoin = 'round'; const s = (this.wiz.full ? '✦ WIZARD ' : '✦ SPARK ') + Math.ceil(this.wiz.t);
        c.strokeStyle = INK; c.lineWidth = 6; c.strokeText(s, 222, 150); c.fillStyle = this.wiz.full ? '#ffe680' : '#c9a8ff'; c.fillText(s, 222, 150);
        c.fillStyle = 'rgba(170,110,255,0.8)'; c.fillRect(132, 158, 180 * this.wiz.t / this.wiz.max, 5); }
      c.restore(); }, 1);
    ctx.textBaseline = 'alphabetic';
    for (const s of this.shots) if (s.bolt) { const k = 0.04; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(s.x - s.vx * k, s.y - s.vy * k); ctx.lineTo(s.x, s.y);
      ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.stroke(); ctx.strokeStyle = ENCHANTS.deflect.color; ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); }
    for (const s of this.shots.filter(s => !s.bolt)) { ctx.fillStyle = s.hex ? '#a040ff' : s.shrink ? '#3fd84a' : s.pearl ? '#f4e8ff' : '#f33'; ctx.beginPath(); ctx.arc(s.x, s.y, 5, 0, 7); ctx.fill(); ctx.fillStyle = '#ff8'; ctx.beginPath(); ctx.arc(s.x, s.y, 2, 0, 7); ctx.fill(); }
    for (const z of this.zaps) {
      if (z.fire) { ctx.fillStyle = 'rgba(255,140,0,' + z.life * 3 + ')'; ctx.beginPath(); ctx.arc(z.x1, z.y1, 22, 0, 7); ctx.fill(); continue; }
      ctx.strokeStyle = 'rgba(150,220,255,' + z.life * 3 + ')'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(z.x1, z.y1);
      for (let i = 1; i < 6; i++) ctx.lineTo(z.x1 + (z.x2 - z.x1) * i / 6 + (Math.random() - 0.5) * 18, z.y1 + (z.y2 - z.y1) * i / 6 + (Math.random() - 0.5) * 18);
      ctx.lineTo(z.x2, z.y2); ctx.stroke();
    }
    // pilot capsule (what enemies & drains hit)
    { const hit = this.pilotHit > 0; ctx.fillStyle = hit ? '#f44' : '#5a3a1e'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(222, 812 + EXT, 34, 16, 0, Math.PI, 0); ctx.lineTo(256, 830 + EXT); ctx.lineTo(188, 830 + EXT); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.font = '18px "Fredoka", system-ui'; ctx.textBaseline = 'middle'; ctx.fillText(this.run.charIcon || '🙂', 222, 814 + EXT); ctx.textBaseline = 'alphabetic';
      const r = this.run, w = 120; ctx.fillStyle = '#300'; ctx.fillRect(162, 833 + EXT, w, 5); ctx.fillStyle = r.hp / r.maxHp < 0.3 ? '#f44' : '#4e6'; ctx.fillRect(162, 833 + EXT, w * r.hp / r.maxHp, 5); }
    // balls
    for (const b of this.balls) if (b.z > 0) { ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(b.x + b.z * 0.9, b.y + b.z * 1.25, BR * 0.9, BR * 0.7, 0, 0, 7); ctx.fill(); } // on a ramp: its shadow stays on the floor
    const drawBall = b => U(b.x, b.y, ctx => {
      const zs = 1 + (b.z || 0) / 150; if (zs !== 1) { ctx.save(); ctx.translate(b.x, b.y); ctx.scale(zs, zs); ctx.translate(-b.x, -b.y); } // nearer the eye
      if (this.relics.some(r => r.motion) && b.mom > 1) { const k = this.momentum(b), sp = Math.hypot(b.vx, b.vy) || 1; ctx.lineCap = 'round'; // momentum: streaks trailing the ball, more and longer as it builds
        for (let i = 0; i < 2 + Math.round(4 * k); i++) { const off = (i - 1.5) * 4, nx = -b.vy / sp, ny = b.vx / sp, L = 8 + 26 * k; ctx.strokeStyle = `rgba(120,230,255,${0.25 + 0.4 * k})`; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(b.x + nx * off - b.vx / sp * BR, b.y + ny * off - b.vy / sp * BR); ctx.lineTo(b.x + nx * off - b.vx / sp * (BR + L), b.y + ny * off - b.vy / sp * (BR + L)); ctx.stroke(); } }
      if (b.grip > 0) { ctx.strokeStyle = '#fc8'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(b.x, b.y, BR + 3, -Math.PI / 2, -Math.PI / 2 + 6.283 * b.grip); ctx.stroke(); } // grip charge ring
      { const wk = this.wildBonus(b); if (wk > 0.1) { const k = wk / 1.5, r = BR + 4 + 9 * k, fl = 0.85 + 0.15 * Math.sin(this.time * 18); // Wildfire: a flame aura that grows the longer it goes untouched
        const g = ctx.createRadialGradient(b.x, b.y, BR * 0.6, b.x, b.y, r * fl); g.addColorStop(0, `rgba(255,${Math.round(220 - 120 * k)},60,${0.25 + 0.5 * k})`); g.addColorStop(1, 'rgba(255,80,20,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.y, r * fl, 0, 7); ctx.fill();
        for (let i = 0; i < Math.round(2 + 5 * k); i++) { const a = this.time * 5 + i * 2.4, rr = BR + 2 + ((this.time * 30 + i * 7) % (6 + 8 * k)); ctx.fillStyle = i % 2 ? '#ffd24a' : '#ff6a1a'; ctx.beginPath(); ctx.arc(b.x + Math.cos(a) * rr * 0.6, b.y - rr * 0.8 + Math.sin(a) * 2, 1.6 + k, 0, 7); ctx.fill(); } } }
      if (b.volt > 0) { const n = 5 + b.volt * 2, k = 1 + (b.voltPop > 0 ? b.voltPop * 2 : 0); ctx.strokeStyle = '#bfe6ff'; ctx.lineWidth = 1.6; // crackling coat
        ctx.fillStyle = 'rgba(120,190,255,0.3)'; ctx.beginPath(); ctx.arc(b.x, b.y, (BR + 7) * k, 0, 7); ctx.fill();
        for (let i = 0; i < n; i++) { let a = i / n * 6.283 + this.time * 7, rr = BR + 1; ctx.beginPath(); ctx.moveTo(b.x + Math.cos(a) * rr, b.y + Math.sin(a) * rr);
          for (let j = 0; j < 3; j++) { a += (Math.random() - 0.5) * 0.6; rr += 2.5 * k; ctx.lineTo(b.x + Math.cos(a) * rr, b.y + Math.sin(a) * rr); } ctx.stroke(); } }
      const rg = ctx.createRadialGradient(b.x - 3, b.y - 3, 1, b.x, b.y, BR);
      const col = b.type ? BALL_TYPES[b.type].color : b.frozen > 0 ? '#8ef' : b.charged > 0 ? '#c8f' : b.venom > 0 ? '#7d4' : b.stuck ? '#fb4' : '#eee';
      rg.addColorStop(0, '#fff'); rg.addColorStop(1, col === '#eee' ? '#778' : col);
      if (col !== '#eee') { ctx.fillStyle = col; ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.arc(b.x, b.y, BR + 6, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(b.x, b.y, BR, 0, 7); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(b.x - BR * 0.35, b.y - BR * 0.4, BR * 0.3, BR * 0.18, -0.6, 0, 7); ctx.fill();
      if (b.mud > 0 || b.mudHit > 0) drawMud(ctx, b, this.time);
      if (zs !== 1) ctx.restore();
    });
    for (const b of this.balls) if (!b.ramp) drawBall(b); // floor balls go under the ramp...
    { const RL = RAMP_LOOK[this.node.zone] || RAMP_LOOK.arcade; // a floor ball passing under a raised ramp: paint the ramp back over it
      for (const b of [...this.balls.filter(o => !o.ramp), ...this.enemies.filter(e => !e.dead && !e.ramp && !e.z && e.state !== 'climb').map(e => ({ x: e.x, y: e.y, cr: e.r + 6 }))]) for (const rp of this.ramps || []) { // monsters too
        let best = null, bd = (b.cr || BR + 4) + 12; for (let d = 0; d <= rp.len; d += 6) { const q = this.rampPoint(rp, d), m = Math.hypot(q.x - b.x, q.y - b.y); if (m < bd) { bd = m; best = d; } }
        if (best == null || this.rampZ(rp, best) < 10) continue; // near the mouth or the exit the ball is really on it / beside it
        const k = this.rampZ(rp, best) / rp.h, a0 = Math.max(0, best - 30), a1 = Math.min(rp.len, best + 30), seg = []; for (let d = a0; d <= a1; d += 5) { const q = this.rampPoint(rp, d); seg.push([q.x, q.y, q.dx, q.dy]); }
        const line = (off, col, w) => { ctx.beginPath(); seg.forEach(([x, y, dx, dy], i) => { const px = x - dy * off, py = y + dx * off; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); };
        ctx.save(); ctx.beginPath(); ctx.arc(b.x, b.y, b.cr || BR + 4, 0, 7); ctx.clip(); ctx.lineCap = 'butt';
        const mix = ([p, q]) => `rgb(${p[0] + (q[0] - p[0]) * k | 0},${p[1] + (q[1] - p[1]) * k | 0},${p[2] + (q[2] - p[2]) * k | 0})`;
        if (!rp.def.wire) { line(0, INK, 34); line(0, mix(RL.bed), 28); line(0, mix(RL.deck), 20); }
        for (const o of [-14, 14]) { line(o, INK, rp.def.wire ? 6 : 4); line(o, rp.def.wire ? '#e4ecf4' : RL.rail, rp.def.wire ? 3 : 2); }
        ctx.restore(); } }
    ctx.textBaseline = 'middle'; for (const e of this.enemies) if (high(e)) drawEnemy(e); ctx.textBaseline = 'alphabetic'; // monsters up on a ramp stand on top of it
    for (const b of this.balls) if (b.ramp) drawBall(b); // ...and balls riding it go on top

    for (const p of this.mudAir) U(p.x, p.y, c => drawMudBit(c, p), 1);
    // Perfect Start targets
    { const sk = this.skill, ready = this.balls.some(b => b.inLane() && b.y > 740 + EXT && b.auto < 0), pulse = 0.5 + 0.5 * Math.sin(this.time * 8);
      if (sk.kind === 'lane' && this.lanes[sk.lane] && (ready || sk.armed > 0)) { const l = this.lanes[sk.lane]; ctx.strokeStyle = `rgba(255,210,60,${0.5 + 0.5 * pulse})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(l.x, l.y, 13 + pulse * 3, 0, 7); ctx.stroke(); ctx.fillStyle = '#fd3'; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center'; ctx.fillText('★', l.x, l.y - 18); }
      if (sk.kind === 'orbit' && (ready || sk.armed > 0)) { ctx.fillStyle = `rgba(255,210,60,${0.5 + 0.5 * pulse})`; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center'; ctx.fillText('★ ORBIT ★', 240, 70); }
      const G = this.golf, golf = G && !G.done && sk.kind === 'power';
      if (sk.kind === 'power' && ready) {
        const x = 464, top = 600, h = 190, c = golf ? GOLF_ZONE : sk.band, bh = golf ? this.golfHalf() : this.bandHalf();
        ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x, top, 10, h);
        ctx.fillStyle = 'rgba(255,210,60,0.75)'; ctx.fillRect(x, top + h * (1 - c - bh), 10, h * bh * 2);
        if (golf && G.phase === 2) { ctx.fillStyle = '#8cf'; ctx.fillRect(x - 2, top + h * (1 - G.power) - 1, 14, 2); }
        ctx.fillStyle = '#fff'; ctx.fillRect(x - 2, top + h * (1 - (golf ? (G.phase ? G.pos : 0) : this.plunge.charge)) - 1, 14, 3);
      }
      if (ready) { ctx.fillStyle = 'rgba(14,8,24,0.85)'; ctx.fillRect(112, 445, 220, 46); ctx.fillStyle = '#fd3'; ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'center'; ctx.fillText('★ PERFECT START ★', 222, 464);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 12px system-ui'; ctx.fillText(golf ? (G.phase === 0 ? 'Press Space to start the meter' : G.phase === 1 ? 'Press again to set the power' : 'Press again in the gold zone!') : sk.kind === 'lane' ? 'Launch into the gold ★ lane' : sk.kind === 'orbit' ? 'Launch and make a full orbit' : 'Hold Space, let go in the gold', 222, 482); } }
    // item bar in the dead space under the left inlane guide
    { const it = this.items();
      if (this.focusT > 0) { ctx.fillStyle = 'rgba(60,120,255,0.12)'; ctx.fillRect(0, 0, TW, TH); ctx.fillStyle = '#8cf'; ctx.font = 'bold 14px "Fredoka", system-ui'; ctx.fillText('FOCUS ' + this.focusT.toFixed(1), 222, 660); }
      ctx.textBaseline = 'middle';
      it.forEach((x, i) => {
        const cx = 76 + (i % 3) * 24, cy = 742 + EXT + Math.floor(i / 3) * 26, on = i === this.sel;
        ctx.fillStyle = on ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.4)'; ctx.fillRect(cx - 11, cy - 11, 22, 22);
        ctx.strokeStyle = on ? '#fff' : 'rgba(255,255,255,0.25)'; ctx.lineWidth = on ? 2 : 1; ctx.strokeRect(cx - 11, cy - 11, 22, 22);
        ctx.font = '14px "Fredoka", system-ui'; ctx.fillText(x.icon, cx, cy + 1);
      });
      const s = it[this.sel];
      if (s) { ctx.font = (this.focusT > 0 ? 'bold 15px' : '12px') + ' "Fredoka", system-ui'; ctx.fillStyle = this.focusT > 0 ? '#fff' : 'rgba(255,255,255,0.55)'; ctx.fillText(s.name + ' ⏎', 110, 800);
        if (this.focusT > 0) { const d = s.type === 'potion' ? POTIONS[this.run.potions[s.i]].desc : GADGETS[this.run.gadget].desc; ctx.font = '14px "Fredoka", system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(30, 600, 384, 24); ctx.fillStyle = '#cdf'; ctx.fillText(d, 222, 613); } }
      ctx.textBaseline = 'alphabetic'; }
    ctx.font = '17px "Luckiest Guy", "Fredoka", system-ui'; ctx.lineJoin = 'round';
    for (const f of this.floats) U(f.x, f.y, ctx => { ctx.font = '17px "Luckiest Guy", "Fredoka", system-ui'; ctx.lineJoin = 'round'; ctx.globalAlpha = Math.min(1, f.life * 2); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.strokeText(f.text, f.x, f.y); ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y); ctx.globalAlpha = 1; }, 2);
    for (const m of this.mudFx) { ctx.globalAlpha = Math.min(1, m.life * 4); ctx.fillStyle = m.col || '#5a3a1a'; ctx.beginPath(); ctx.arc(m.x, m.y, m.s, 0, 7); ctx.fill(); } ctx.globalAlpha = 1;
    for (const d of this.blood) { ctx.fillStyle = '#b3121f'; ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(d.x, d.y, d.s, 0, 7); ctx.fill(); ctx.stroke(); }
    for (const f of this.dmgFloats) U(f.x, f.y, ctx => { ctx.lineJoin = 'round'; ctx.globalAlpha = Math.min(1, f.life * 2.5); ctx.font = f.size + 'px "Luckiest Guy", "Fredoka", system-ui'; ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.strokeText(f.text, f.x, f.y); ctx.fillStyle = f.col; ctx.fillText(f.text, f.x, f.y); ctx.globalAlpha = 1; }, 2);
    ctx.globalAlpha = 1;
    for (const c of this.corpses) { ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.spin); ctx.fillStyle = c.skin; ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 0, c.r, c.r * 0.75, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = c.col; ctx.beginPath(); ctx.arc(c.r * 0.3, 0, c.r * 0.35, 0, 7); ctx.fill(); ctx.restore(); }
    for (const e of this.enemies) if (!e.dead && (e.rs === 'wind' || e.rs === 'hide' || e.rs === 'dash')) U(e.x, e.y, ctx => { // monster attack timers
      const k = e.rs === 'dash' ? 0 : Math.max(0, e.windT / e.windMax), col = k < 0.35 ? (Math.floor(this.time * 10) % 2 ? '#ff3a3a' : '#ffd84a') : e.role === 'charger' ? '#ff8a2a' : '#ff7ad8';
      ctx.font = 'bold 12px "Fredoka", system-ui'; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 3; const lab = e.rs === 'dash' ? 'CHARGE!' : e.role === 'charger' ? 'CHARGE' : e.role === 'thief' ? 'STEAL' : 'AMBUSH';
      ctx.strokeText(lab, e.x, e.y - e.r - 30); ctx.fillStyle = col; ctx.fillText(lab, e.x, e.y - e.r - 30);
      if (e.rs !== 'dash') { ctx.fillStyle = INK; ctx.fillRect(e.x - 20, e.y - e.r - 24, 40, 6); ctx.fillStyle = col; ctx.fillRect(e.x - 19, e.y - e.r - 23, 38 * k, 4); } }, 2);
    U(TW / 2, 400, ctx => { // kill streak call-out, and the Bloodlust meter along the bottom of the play area
      const co = this.callout; if (co) { const a = co.max - co.life, pop = a < 0.12 ? 1.6 - a / 0.12 * 0.6 : 1; ctx.save(); ctx.translate(222, 360); ctx.scale(pop, pop); ctx.globalAlpha = Math.min(1, co.life * 3);
        ctx.font = (28 + co.size * 6) + 'px "Luckiest Guy", "Fredoka", system-ui'; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.strokeText(co.text, 0, 0); ctx.fillStyle = co.col; ctx.fillText(co.text, 0, 0); ctx.restore(); }
      const rg = this.buffs.rampage > 0, f = rg ? this.buffs.rampage / RAMPAGE_T : this.lust / LUST_MAX; ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(30, 8, 385, 8); ctx.fillStyle = rg ? (Math.floor(this.time * 10) % 2 ? '#ff2a2a' : '#ffd84a') : '#c8141f'; ctx.fillRect(31, 9, 383 * f, 6);
      ctx.font = 'bold 10px "Fredoka", system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText(rg ? 'RAMPAGE ' + this.buffs.rampage.toFixed(1) : 'BLOODLUST', 222, 27);
    }, 3);
    U(TW / 2, 420, ctx => {
    if (this.banners.length) {
      const bn = this.banners[0]; ctx.globalAlpha = Math.min(1, bn.life * 2);
      ctx.font = '34px "Luckiest Guy", "Fredoka", system-ui'; ctx.lineJoin = 'round';
      ctx.fillStyle = INK; ctx.fillText(bn.text, 226, 465); ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.strokeText(bn.text, 222, 460);
      ctx.fillStyle = Z.accent; ctx.fillText(bn.text, 222, 460); ctx.globalAlpha = 1;
    }
    if (this.cashing > 0) { ctx.fillStyle = 'rgba(253,221,51,0.85)'; ctx.font = 'bold 16px "Fredoka", system-ui'; ctx.fillText(CASHOUT_LABEL, 222, 290); ctx.font = 'bold 56px "Fredoka", system-ui'; ctx.fillText(Math.ceil(this.cashing), 222, 345); ctx.fillStyle = 'rgba(253,221,51,0.6)'; ctx.fillRect(122, 360, 200 * (1 - this.cashing / this.cashTotal), 6); }
    if (this.tilted) { ctx.font = '72px "Luckiest Guy", "Fredoka", system-ui'; ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.strokeText('TILT', 222, 380); ctx.fillStyle = '#ff3b3b'; ctx.fillText('TILT', 222, 380); }
    }, 3);
    if (this.paused) { ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(0, 0, TW, TH); }
    if (this.balls.some(b => b.inLane() && b.y > 740 + EXT && b.auto < 0)) U(442, 690 + EXT, ctx => { ctx.font = 'bold 14px "Fredoka", system-ui'; ctx.fillStyle = 'rgba(255,255,255,' + (0.5 + 0.5 * Math.sin(this.time * 5)) + ')'; ctx.font = 'bold 14px "Fredoka", system-ui'; ctx.fillText('HOLD SPACE', 442, 680); ctx.fillText('LAUNCH ↓', 442, 696); }, 3);
    if (T) this.composeTilt();
  }

  // ---------- HUD (DOM) ----------
  updateHud() {
    if (!this.hud) return;
    const now = performance.now(); if (this.hudT && now - this.hudT < 90 && this.hudBuilt) return; this.hudT = now;
    const H = this.hud, s = this.s;
    if (!this.hudBuilt) {
      this.hudBuilt = true;
      const pots = this.run.potions.map((id, i) => `<button class="pot" data-i="${i}" data-tip="${esc(tipFor.potion(id))}">${POTIONS[id].icon}<kbd>${i + 1}</kbd></button>`).join('');
      const gd = this.run.gadget ? GADGETS[this.run.gadget] : null;
      H.innerHTML = `
        <div class="h-name">${this.node.theme ? `<span style="color:${THEMES[this.node.theme].color}" data-tip="${esc(THEMES[this.node.theme].desc)}">${THEMES[this.node.theme].icon} ${THEMES[this.node.theme].name}</span> · ` : ''}${this.node.type === 'boss' ? '♛ ' + this.node.bossName : this.L.name}<span class="tag ${this.node.type}">${this.node.type.toUpperCase()}</span></div>
        <div class="h-zone" style="color:${this.Z.color}">${this.Z.name}${(this.node.mods || []).map(m => `<span class="mod" data-tip="${esc(tipFor.mod(m))}">${MODS[m].name}</span>`).join('')}</div>
        <div class="h-chapters" id="hch"></div><div class="bar"><div id="hbar"></div></div><div class="h-score" id="hs"></div><div class="h-target" id="ht"></div>
        <div class="h-grid">
          <div>Mult<b id="hm"></b></div><div>Balls<b id="hb"></b></div>
          <div>Kicks<b id="hk"></b></div><div>HP<b id="hsh"></b></div>
          <div data-tip="Lock shots: saucer, a made ramp, a full drop bank or a full lane set. Enough locks release MULTIBALL.">Lock<b id="hl"></b></div>
        </div>
        <div id="hbuffs" class="h-buffs"></div>
        <div class="h-pots">${pots}${gd ? `<button class="pot gadget" id="hg" data-tip="${esc(tipFor.gadget(this.run.gadget))}">${gd.icon}<kbd>Q</kbd></button>` : ''}</div>
        <button id="hpause" class="btn pause" data-tip="Pause the game. The pause menu shows your items at full size and lets you use them.">⏸ PAUSE <kbd>Space</kbd></button>
        <button id="hfocus" class="btn focus" data-tip="Focus: slow time so you can pick an item. Flippers move the cursor, Enter uses it. Shorter each act; 12s cooldown.">⏳ FOCUS <kbd>E</kbd></button>
        <button id="hshake" class="btn shake" data-tip="Shake the table (X, B, Alt or ↑). Too much shaking = TILT: flippers die until the ball drains.">🫨 SHAKE <kbd>X</kbd></button>
        <button id="hwin" class="btn quick" title="Debug: instantly complete the quest">⏭ Quick Win <kbd>debug</kbd></button>
        <button id="hcash" class="btn big" style="display:none">CASH OUT ⏎</button>
        <div class="h-tilt"><div id="htilt"></div></div>
        <div class="h-help">All controls: pause (Space)</div>`;
      H.querySelectorAll('.pot[data-i]').forEach(b => b.onclick = () => this.usePotion(+b.dataset.i));
      const hg = H.querySelector('#hg'); if (hg) hg.onclick = () => this.useGadget();
      H.querySelector('#hpause').onclick = () => this.togglePause();
      H.querySelector('#hcash').onclick = () => this.cashOut();
      H.querySelector('#hwin').onclick = () => { if (this.over || this.winOpen) return; if (this.won) return this.finish(true); this.chapters.forEach(c => c.got = c.n); this.chapter = this.chapters.length; this.won = true; this.wonScore = this.score; this.wonAt = this.time;
        if (!this.noWin && window.winScreen && feat('winScreen')) { this.paused = true; winScreen(this); } else this.finish(true); }; // the same win screen as a real win
      H.querySelector('#hfocus').onpointerdown = e => { e.preventDefault(); this.focus(); };
      H.querySelector('#hshake').onpointerdown = e => { e.preventDefault(); this.press('nudge', true); };
    }
    const $ = id => H.querySelector('#' + id);
    $('hs').textContent = fmt(this.score);
    { const sb = document.getElementById('scorebar'); if (sb) { if (!sb.firstChild) sb.innerHTML = '<span class="sb-score"></span><span class="sb-mult"></span><span class="sb-balls"></span>'; sb.children[0].textContent = fmt(this.score); sb.children[1].textContent = '×' + (+this.multTotal().toFixed(2)); sb.children[2].textContent = '●'.repeat(this.balls.length) + '○'.repeat(Math.max(0, this.reserve)); } }
    const cur = this.chapters[this.chapter];
    $('hch').innerHTML = (this.sigil ? `<div class="ch sigil ${this.sigil.done ? 'done' : ''}" data-tip="Wizard sigil: earn it on this table and it counts toward wizard mode at the act boss."><span>✦ Wizard:</span> ${this.sigil.seq ? this.sigil.steps.map((k, i) => i < this.sigil.got ? '<s>' + WIZ_SEQ[k].name + '</s>' : i === this.sigil.got ? '<b>' + WIZ_SEQ[k].name + '</b>' : WIZ_SEQ[k].name).join(' → ') : this.sigil.icon + ' ' + kw(this.sigil.label)} <b>${this.sigil.done ? '✔' : this.sigil.got + '/' + this.sigil.n}</b></div>` : '')
      + (this.node.type === 'boss' && this.wiz ? `<div class="ch sigil ${this.wiz.t > 0 ? '' : 'done'}"><span>✦ ${this.wiz.full ? 'WIZARD MODE' : 'Wizard spark'}:</span> ${this.wiz.t > 0 ? Math.ceil(this.wiz.t) + 's left' : 'spent'}</div>` : '')
      + `<div class="ch wizline">${wizBadge(this.run)}</div>` + `<div class="ch mainhead"><b>${this.won ? '✔ MAIN QUEST DONE: ESCAPE (C)' : '🏁 MAIN QUEST: finish it to escape'}</b></div>` + this.chapters.map((c, i) => `<div class="ch ${i < this.chapter ? 'done' : i === this.chapter ? 'cur' : ''}"><span>${['I', 'II', 'III', 'IV'][i]}.</span> ${c.icon} ${kw(c.label)}${i === this.chapter ? ` <b>${c.kind === 'score' ? fmt(c.got) + '/' + fmt(c.n) : c.got + '/' + c.n}</b>` : i < this.chapter ? ' ✔' : ''}</div>`).join('') + (this.side ? `<div class="ch side ${this.side.done ? 'done' : ''}"><span>Optional side quest (bonus only):</span> ${this.side.spell ? `Spell <b>${[...this.side.word].map((ch, i) => (this.spellTargets || []).some(o => o.letter === ch && o.letterLit && this.spellTargets.indexOf(o) === i) ? ch : '_').join(' ')}</b>` : this.side.icon + ' ' + kw(this.side.label)} → ${this.side.rewardLabel} <b>${this.side.done ? '✔' : this.side.spell ? '' : this.side.got + '/' + this.side.n}</b></div>` : '');
    $('ht').textContent = this.won ? 'Glory gold so far: +' + Math.floor((this.score - this.wonScore) / (this.target / 10)) + (this.quickWindow() <= 0 ? ' · lingering: −1 HP / ' + (LINGER_DRAIN_EVERY / this.lingerRate) + 's' : '') : 'points';
    $('hbar').style.width = (this.won ? 100 : Math.min(100, cur.got / cur.n * 100)) + '%';
    $('hbar').className = this.won ? 'won' : '';
    $('hm').textContent = '×' + (+this.multTotal().toFixed(2));
    $('hb').textContent = '●'.repeat(this.balls.length) + '○'.repeat(Math.max(0, this.reserve));
    { const el = $('hl'); if (el) el.textContent = this.balls.length > 1 ? 'MULTIBALL' : '🔒'.repeat(this.locks) + '○'.repeat(Math.max(0, this.lockNeed - this.locks)); }
    $('hk').textContent = (this.kickCharges > 99 ? '∞' : this.kickCharges) + (this.sealed ? (this.kickC.enabled ? ' (center)' : ' (sealed)') : this.kickR.enabled ? ' (L+R)' : ' (L)');
    $('hsh').textContent = this.run.hp + '/' + this.run.maxHp;
    const bf = Object.entries(this.buffs).filter(([k, v]) => v > 0).map(([k, v]) => `<span>${k} ${v.toFixed(1)}s</span>`);
    if (this.time < this.saveUntil) bf.push(`<span>ball save ${(this.saveUntil - this.time).toFixed(1)}s</span>`);
    if (this.combo > 2) bf.push(`<span>combo ${this.combo}</span>`);
    if (this.isLast()) bf.push(`<span class="hot">LAST STAND</span>`);
    $('hbuffs').innerHTML = bf.join('');
    $('hcash').style.display = this.won && !this.over ? '' : 'none';
    $('hcash').textContent = this.cashing > 0 ? 'DEPARTING… ' + this.cashing.toFixed(1) + 's' : this.quickWindow() > 0 ? '⚡ QUICK ESCAPE (' + this.quickWindow().toFixed(1) + 's) ⌨C' : 'CASH OUT (' + CASHOUT_TIME + 's) ⌨C';
    $('htilt').style.width = Math.min(100, this.tilt) + '%';
    const hg = $('hg'); if (hg) { const cd = this.abilityCd > 0; hg.disabled = cd; const k = hg.querySelector('kbd'); if (k) k.textContent = cd ? Math.ceil(this.abilityCd) + 's' : 'Q'; }
    const hf = $('hfocus'); hf.disabled = this.focusDur <= 0 || this.focusCd > 0 && !(this.focusT > 0);
    hf.innerHTML = this.focusT > 0 ? '⏳ FOCUSED ' + this.focusT.toFixed(1) + 's' : this.focusCd > 0 ? '⏳ Focus in ' + Math.ceil(this.focusCd) + 's' : '⏳ FOCUS <small>E</small>';
    const it = this.items(), cur2 = it[this.sel];
    H.querySelectorAll('.pot').forEach(b => b.classList.toggle('sel', !!cur2 && ((cur2.type === 'potion' && b.dataset.i == cur2.i) || (cur2.type === 'gadget' && b.id === 'hg'))));
  }
}
