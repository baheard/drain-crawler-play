'use strict';
const INK = '#14081f';
// Damage: ball hits scale with impact speed. ~600 px/s = 1× (10 dmg), fast ~1100 ≈ 1.8×, slow ~250 ≈ 0.4×.
const DMG_UNIT = 10, DMG_REF_SPEED = 600, DMG_MIN_F = 0.4, DMG_MAX_F = 2.5;
let SETTINGS = { dmgNums: true, hpBars: true, gore: true };
try { Object.assign(SETTINGS, JSON.parse(localStorage.getItem('drainCrawlerSettings') || '{}')); } catch (e) {}
function saveSettings() { try { localStorage.setItem('drainCrawlerSettings', JSON.stringify(SETTINGS)); } catch (e) {} }
// Cartoon monsters. Origin = enemy center; r = size. Legs swing while running, wind-up crouches and shakes.
function drawMonster(ctx, e, kind) {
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
  const style = { desert: 'rope', mountain: 'rope', ruins: 'rope', lava: 'chain', village: 'chain', snow: 'ice' }[zone];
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
  const FLOORS = { lava: paintVolcanoFloor, desert: paintDesertFloor, jungle: paintJungleFloor, village: paintVillageFloor, mountain: paintMountainFloor, snow: paintSnowFloor, ruins: paintRuinsFloor };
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
    ruins: { base: '#6a6452', mid: '#a49c80', grain: 'rgba(40,36,24,0.6)', hi: 'rgba(255,250,220,0.35)', dash: [12, 3] } }[zone];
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
// ===== Drain Crawler — pinball table runtime =====
const TW = 480, TH = 840, BR = 9;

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
    this.L = LAYOUTS[node.layout]; this.Z = ZONES[node.zone] || ZONES.arcade;
    this.target = node.target;
    this.chapters = (node.chapters || [{ kind: 'score', n: node.target, label: 'Amass ' + fmt(node.target) + ' points of Glory', icon: '★' }]).map(c => Object.assign({}, c, { got: 0 }));
    this.side = node.side ? Object.assign({}, node.side, { got: 0, done: false }) : null;
    this.chapter = 0; this.wonScore = 0; this.cashing = 0; this.lingerRate = 1; this.lingerT = 0; this.quickUsed = false;
    this.sel = 0; this.focusT = 0; this.focusCd = 0; [this.focusSlow, this.focusDur] = FOCUS_BY_ACT[node.act || 1] || FOCUS_BY_ACT[3];
    this.score = 0; this.tableMult = 0; this.reserve = this.s.balls; this.extraDrainDmg = 0;
    this.proving = (node.floor || 0) < PROVING_GROUNDS; this.sealed = (node.act || 1) <= SEALED_ACTS;
    this.balls = []; this.goldEarned = 0; this.kickCharges = 0;
    this.kickL = { enabled: true, flash: 0 }; this.kickR = { enabled: false, flash: 0 }; this.kickC = { enabled: false, flash: 0 }; // kickC: center-drain kickback (Twin Springs in sealed acts)
    this.counters = {}; this.flags = {}; this.buffs = {}; this.floats = []; this.banners = []; this.zaps = [];
    this.time = 0; this.tilt = 0; this.tilted = false; this.combo = 0; this.comboT = 0;
    this.won = false; this.over = false; this.lastFired = false;
    this.gravity = 1000; this.flipPower = this.s.flipPower; this.kickPower = 1500;
    this.ballSaveTime = this.s.noSave ? 0 : this.s.ballSave; this.saveUntil = 0; this.saveArmed = false;
    this.magnet = false; this.siren = false; this.flipLen = 62; this.ptype = (this.run.paddleType) || null;
    if (this.ptype === 'long') { this.flipLen = 74; this.flipPower *= 0.85; } else if (this.ptype === 'gilded') this.flipLen = 55; this.hazardScale = 1; this.slickMud = false;
    this.enemies = []; this.bumpSparks = []; this.bumpRings = []; this.mudFx = []; this.mudAir = []; this.mudSplats = []; this.mudRings = []; this.dmgFloats = []; this.blood = []; this.splats = []; this.slowHeavy = false; this.dmgMult = 1; this.shots = []; this.enemyRate = 1; this.enemyHp = 1; this.enemyT = 4 + 4 * Math.max(0, 1 - (node.floor || 0) / 12); this.enemyKills = 0;
    this.reflect = false; this.dmgTaken = 1; this.drainHeals = 0; this.enemyDmg = 3 + (node.floor || 0) * 0.7;
    this.elem = { chain: 0, burn: false, poison: false, frost: false };
    this.abilityCd = 0; this.wind = 0;
    // Perfect Start (skill shot): one kind per battle. lane = roll the gold lane on launch; orbit = full orbit on launch; power = release the plunger inside the gold band.
    { const kinds = ['power']; if ((this.L.lanes || []).length > 1) kinds.push('lane', 'lane');
      this.skill = { kind: node.skill || kinds[Math.floor(Math.random() * kinds.length)], lane: 0, band: 0.6, armed: 0, perfects: 0 }; }
    this.plunge = { held: false, charge: 0 };
    // HP: floor 0 dies to any hit; by late Act 1 a moderate hit needs two, a fast one still one-shots.
    this.enemyHp = Math.round(4 + 0.8 * (node.floor || 0));
    if (node.type === 'elite') this.enemyHp = Math.round(this.enemyHp * 1.8);
    if (node.type === 'boss') { this.enemyHp = Math.round(this.enemyHp * 1.8); this.enemyRate *= 1.3; }
    this.relics = run.relics.map(id => RELICS[id]).filter(Boolean);
    (node.mods || []).forEach(m => MODS[m] && MODS[m].apply(this));
    this.build();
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
  addGold(n) { if (this.buffs.appraise > 0) n *= 2; this.goldEarned += n; this.float('+' + n + 'g', 222, 600, '#fd3'); }
  buff(k, t) { this.buffs[k] = Math.max(this.buffs[k] || 0, t); this.banner({ golden: 'GOLDEN ×2', frenzy: 'FRENZY ×10!!', appraise: 'APPRAISE ×2 GOLD', bless: 'BENEDICTION', juice: 'BUMPER JUICE', slow: 'SLOW-MO', overdrive: 'OVERDRIVE ×3' }[k] || k); }
  float(text, x, y, color) { this.floats.push({ text, x, y, life: 1.1, color: color || '#fff' }); if (this.floats.length > 40) this.floats.shift(); }
  banner(text) { this.banners.push({ text, life: 1.8 }); }
  freeze(t) { for (const b of this.balls) if (!b.inLane()) { b.frozen = t; b.vx = 0; b.vy = 0; } this.banner('FREEZE'); }
  updraft() { for (const b of this.balls) if (!b.inLane()) { b.frozen = 0; b.vy = -1500; b.vx *= 0.3; } this.banner('UPDRAFT'); }
  spawnBall() { this.addBallToLane(true); this.banner('MULTIBALL!'); }

  // ---------- geometry ----------
  build() {
    const W = this.walls = [], C = this.circles = [];
    const seg = (ax, ay, bx, by, o = {}) => { const s = Object.assign({ ax, ay, bx, by, kind: 'wall', e: 0.4, flash: 0, cool: 0 }, o); W.push(s); return s; };
    const poly = (pts, o) => { for (let i = 0; i < pts.length - 1; i++) seg(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], o); };
    seg(20, TH + 40, 20, 240);
    const arc = []; for (let i = 0; i <= 40; i++) { const t = Math.PI + Math.PI * i / 40; arc.push([240 + 220 * Math.cos(t), 240 + 220 * Math.sin(t)]); }
    poly(arc);
    seg(460, 240, 460, TH + 40);
    seg(425, TH + 40, 425, 258);
    seg(425, 800, 460, 800);
    const gate = seg(425, 258, 460, 224, { oneWay: true, kind: 'gate' });
    { const dx = gate.bx - gate.ax, dy = gate.by - gate.ay, l = Math.hypot(dx, dy); gate.nx = dy / l; gate.ny = -dx / l; if (gate.ny > 0) { gate.nx *= -1; gate.ny *= -1; } }
    const m = x => 445 - x;
    for (const side of [1, -1]) {
      const X = x => side === 1 ? x : m(x);
      poly([[X(60), 555], [X(60), 640], [X(157), 706]]); // ends over the pivot cap so the ball can't perch on it
      seg(X(60), 640, X(60), TH + 40);
      seg(X(90), 560, X(90), 632); seg(X(90), 632, X(132), 660);
      seg(X(90), 560, X(132), 660, { kind: 'sling', e: 0.5 });
    }
    if (this.sealed) { seg(20, 512, 61, 553, { kind: 'seal', e: 0.3 }); seg(425, 512, 384, 553, { kind: 'seal', e: 0.3 }); } // slanted so balls roll off into the inlanes
    const L = this.L;
    for (const [x, y, r] of L.bumpers || []) C.push({ x, y, r, kind: 'bumper', flash: 0, cool: 0 });
    for (const w of L.walls || []) poly(w);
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
    this.spinners = (L.spinners || []).map(([x, y, w]) => ({ x, y, w, spin: 0, ang: 0 }));
    this.saucers = (L.saucers || []).map(([x, y]) => ({ x, y, cool: 0 }));
    this.hoop = null;
    if (L.hoop) {
      const [hx, hy] = L.hoop; this.hoop = { x: hx, y: hy, flash: 0, cool: 0 };
      seg(hx - 34, hy - 34, hx + 34, hy - 34, { kind: 'backboard', e: 0.6 });
      C.push({ x: hx - 20, y: hy, r: 4, kind: 'rim', flash: 0, cool: 0 }, { x: hx + 20, y: hy, r: 4, kind: 'rim', flash: 0, cool: 0 });
    }
    this.hazards = this.Z.hazard && this.Z.hazard !== 'wind' ? (L.hazards || []).map(([x, y, r]) => ({ x, y, r, phase: Math.random() * 6 })) : [];
    this.flippers = [{ px: 150, py: 712, side: 1, a: 0.52, prev: 0.52, pressed: false }, { px: 295, py: 712, side: -1, a: 0.52, prev: 0.52, pressed: false }];
    this.orbit = { x: 240, y: 34, cool: 0 };
    // ramps: a raised track over the table. Enter the mouth moving up it; too slow and the ball rolls back out.
    this.ramps = (L.ramps || []).map(rd => {
      const pts = rd.path, cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      const [x0, y0] = pts[0], [x1, y1] = pts[1], l = Math.hypot(x1 - x0, y1 - y0), dx = (x1 - x0) / l, dy = (y1 - y0) / l;
      const rp = { pts, cum, len: cum[cum.length - 1], apexS: cum[rd.apex], dx, dy, flash: 0, cool: 0, up: rd.up || 1500, down: rd.down || 700,
        h: rd.h || 38, element: rd.element || (this.node.zone === 'mountain' ? 'volt' : null) }; // mountain ramps run past storm rods: they charge the ball
      // the mouth: a funnel of two walls, wide at the bottom (34 each side, 56 back) and narrowing to the 22-wide entrance
      rp.funnel = [-1, 1].map(k => { const ax = x0 - dx * 56 - dy * 34 * k, ay = y0 - dy * 56 + dx * 34 * k, bx = x0 + dx * 6 - dy * 23 * k, by = y0 + dy * 6 + dx * 23 * k;
        seg(ax, ay, bx, by, { kind: 'rampRail', e: 0.35 }); return [ax, ay, bx, by]; });
      return rp;
    });
    // ramp stands: a few posts holding the ramp up. Where each meets the floor it is a small bouncy post the ball can hit.
    for (const rp of this.ramps) rp.stands = (this.L.ramps.find(d => d.path === rp.pts).stands || [0.2, 0.55, 0.82]).map(f => {
      const q = this.rampPoint(rp, rp.len * f), z = this.rampZ(rp, rp.len * f), c = { x: q.x + z * 0.9, y: q.y + z * 1.25, r: 7, kind: 'stand', flash: 0, cool: 0, top: [q.x, q.y] };
      C.push(c); return c; });
  }
  rampZ(rp, s) { // height above the floor: climbs to full height at the apex, then eases down toward the exit, which drops into the inlane
    if (s <= 0) return 0; if (s <= rp.apexS) return rp.h * Math.sin(Math.PI / 2 * s / rp.apexS);
    return rp.h * (1 - 0.7 * Math.min(1, (s - rp.apexS) / (rp.len - rp.apexS)));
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
    R.s += R.v * dt;
    if (R.s <= 0) { // fell back out of the mouth
      const p = this.rampPoint(rp, 0), sp = Math.max(150, -R.v); b.ramp = null; b.z = 0;
      b.x = p.x - p.dx * 4; b.y = p.y - p.dy * 4; b.vx = -p.dx * sp; b.vy = -p.dy * sp;
      this.float('so close…', p.x, p.y + 20, 'rgba(255,255,255,0.6)'); return;
    }
    if (R.s >= rp.len) { // made it: drop off the end into the inlane
      const p = this.rampPoint(rp, rp.len); b.ramp = null; b.z = 0; b.x = p.x; b.y = p.y; b.vx = p.dx * R.v * 0.6; b.vy = Math.max(200, p.dy * R.v * 0.6);
      rp.flash = 0.8;
      const combo = this.time - (this.lastRamp || -99) < 6 ? (this.rampCombo || 1) + 1 : 1; this.rampCombo = combo; this.lastRamp = this.time;
      this.banner(combo > 1 ? 'RAMP COMBO ×' + combo : 'RAMP!');
      this.hit('ramp', (this.s.ramp || 2500) * combo, p.x + 40, p.y - 20, b);
      if (rp.element === 'volt') { b.volt = VOLT_HITS; b.voltPop = 0.5; this.float('⚡ CHARGED ×' + VOLT_HITS, p.x + 50, p.y + 10, '#8cf'); }
      return;
    }
    const p = this.rampPoint(rp, R.s); b.x = p.x; b.y = p.y; b.vx = p.dx * R.v; b.vy = p.dy * R.v; b.z = this.rampZ(rp, R.s);
  }

  // ---------- ball lifecycle ----------
  addBallToLane(auto) { const b = new Ball(442, 785); if (auto) b.auto = 0.5; this.balls.push(b); return b; }
  newBall() {
    this.reserve--; this.addBallToLane(false);
    this.kickCharges = this.s.kickCharges; this.tilt = 0; this.tilted = false; this.saveArmed = true;
    this.fire('onBallStart'); this.checkLast(); this.setupSkill();
  }
  checkLast() {
    if (!this.lastFired && this.isLast()) { this.lastFired = true; this.banner('LAST STAND ×1.5'); this.fire('onLastBall'); }
  }
  drain(b) {
    const i = this.balls.indexOf(b); if (i < 0) return; this.balls.splice(i, 1);
    if (this.over) return;
    if (this.time < this.saveUntil && !this.tilted) { this.addBallToLane(true); this.banner('BALL SAVED'); return; }
    if (this.proving && this.balls.length === 0) { this.addBallToLane(true); this.banner('PROVING GROUNDS — NO LOSS'); return; }
    if (this.balls.length === 0 && this.reserve <= 0 && !this.tilted && this.fire('onDrain', b)) { this.addBallToLane(true); this.banner('SECOND WIND!'); return; }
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
    const win = this.won && this.run.hp > 0;
    const info = { win, dead: this.run.hp <= 0, score: this.score, target: this.target, unused: this.reserve + (this.balls.length > 0 ? 1 : 0), gold: this.goldEarned, kills: this.enemyKills, chapter: this.chapter, chapters: this.chapters.length, glory: 0, quick: this.quickUsed, perfects: this.skill ? this.skill.perfects : 0, peakMult: this.peakMult || 0, peakBalls: this.peakBalls || 0, notes: [] };
    this.s.balls = info.unused; // the pouch carries over
    if (win) {
      // glory gold: points scored after the quest is complete
      info.glory = Math.floor((this.score - this.wonScore) / (this.target / 10)); info.gold += info.glory;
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
    if (this.buffs.golden > 0) f *= 2;
    if (this.buffs.frenzy > 0) f *= 10;
    if (this.buffs.overdrive > 0) f *= 3;
    if (kind === 'bumper' && this.buffs.juice > 0) f *= 3;
    const pts = Math.round(base * f);
    this.score += pts;
    this.combo = this.comboT > 0 ? this.combo + 1 : 0; this.comboT = 0.7;
    if (x !== undefined) this.float(fmt(pts), x, y, kind === 'enemy' ? '#f66' : '#fff');
    this.progress('score', 0);
    return pts;
  }
  hit(kind, base, x, y, ball, amount = 1) { const p = this.award(kind, base, x, y, ball); this.progress(kind, amount); this.fire('onHit', kind, ball); return p; }
  progress(kind, amount) {
    const sq = this.side;
    if (sq && !sq.done && sq.kind === kind && !this.over) {
      sq.got += amount;
      if (sq.got >= sq.n) { sq.got = sq.n; sq.done = true; this.banner('SIDE QUEST COMPLETE!'); const rw = SIDE_REWARDS.find(r => r.id === sq.reward); if (rw) rw.give(this); }
    }
    const c = this.chapters[this.chapter]; if (!c || this.won || this.over) return;
    if (c.kind === 'score') c.got = this.score; else if (c.kind === kind) c.got += amount; else return;
    if (c.got >= c.n) {
      c.got = c.n; this.chapter++;
      if (this.chapter >= this.chapters.length) {
        this.won = true; this.wonScore = this.score; this.wonAt = this.time;
        this.banner('QUEST COMPLETE!'); this.banner('QUICK ESCAPE for ' + QUICK_ESCAPE_WINDOW + 's (C) — or linger for glory (HP drains)');
      } else { this.banner('CHAPTER ' + this.chapter + ' COMPLETE'); this.banner('Chapter ' + (this.chapter + 1) + ': ' + this.chapters[this.chapter].label); this.addGold(3); }
    }
  }

  // ---------- enemies ----------
  spawnEnemy() {
    // Difficulty ramps with depth: early foes are big, wander a while, and wind up slowly.
    const f = this.node.floor || 0, ease = Math.max(0, 1 - f / 12); // 1 at the start → 0 by floor 12
    const fromLeft = Math.random() < 0.5, y = 150 + Math.random() * 280;
    const fast = this.node.zone === 'desert';
    const dmg = Math.round(this.enemyDmg * (this.node.type === 'elite' || this.node.type === 'boss' ? 1.5 : 1));
    const r = Math.round(15 + 13 * ease);
    this.enemies.push({ x: fromLeft ? 20 + r : 425 - r, y, y0: y, dir: fromLeft ? 1 : -1, stopX: 90 + Math.random() * 265, state: 'run',
      hops: 1 + Math.round(2 * ease), // extra wander legs before the first wind-up
      speed: ((fast ? 130 : 90) + Math.random() * 30) * (1 - 0.35 * ease), hp: this.enemyHp, maxHp: this.enemyHp, dmg,
      windup: (fast ? 3.5 : 5) + 3 * ease, aim: 0,
      r, burn: 0, burnTick: 0, poison: 0, poisonTick: 2, frozen: 0, flash: 0, t: Math.random() * 6, icon: this.Z.enemy.icon });
  }
  heal(n) { const r = this.run; const h = Math.min(r.maxHp - r.hp, n); r.hp += h; if (h > 0) this.float('+' + h + ' HP', 222, 760, '#6f6'); }
  hurt(n, why) {
    if (this.cashing > 0) return; // departing: no more damage
    n = Math.max(1, Math.round(n * this.dmgTaken));
    this.run.hp -= n; this.shake = 0.35; this.pilotHit = 0.5;
    this.float('-' + n + ' HP' + (why ? ' ' + why : ''), 222, 770, '#f44');
    if (this.run.hp <= 0) { this.run.hp = 0; this.finish(false); }
  }
  ballDamage(v) {
    let f = Math.max(DMG_MIN_F, Math.min(DMG_MAX_F, v / DMG_REF_SPEED));
    if (this.slowHeavy) f = Math.max(f, DMG_MAX_F + DMG_MIN_F - f); // Millstone: slow hits land as hard as fast ones
    return Math.max(1, Math.round(DMG_UNIT * this.s.damage * f * this.dmgMult));
  }
  spurt(x, y, n, ball) {
    const bx = ball ? ball.vx : 0, by = ball ? ball.vy : 0, bs = Math.hypot(bx, by) || 1;
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, sp = 60 + Math.random() * 180;
      this.blood.push({ x, y, vx: Math.cos(a) * sp + bx / bs * 120, vy: Math.sin(a) * sp - 120 + by / bs * 60, life: 0.35 + Math.random() * 0.35, s: 1.8 + Math.random() * 2.6 }); }
    if (this.blood.length > 220) this.blood.splice(0, this.blood.length - 220);
  }
  damageEnemy(e, dmg, ball, source) {
    if (e.dead) return;
    if (source !== 'ball') dmg = Math.round(dmg * DMG_UNIT * this.dmgMult);
    e.hp -= dmg; e.flash = 0.15; e.hitT = 0.4; e.hitBig = dmg >= DMG_UNIT * 1.6 || dmg >= e.maxHp;
    { const bv = ball ? Math.hypot(ball.vx, ball.vy) : 0; e.kx = bv ? ball.vx / bv : 0; e.ky = bv ? ball.vy / bv : -1;
      if (ball) { e.x = Math.max(30, Math.min(415, e.x + e.kx * (e.hitBig ? 14 : 8))); e.y0 = (e.y0 ?? e.y) + e.ky * (e.hitBig ? 8 : 4); } }
    if (SETTINGS.gore) this.spurt(e.x, e.y, Math.min(14, 3 + dmg / 3), ball);
    if (SETTINGS.dmgNums) { const big = dmg >= e.maxHp || dmg >= DMG_UNIT * 1.6, weak = source === 'ball' && dmg < DMG_UNIT * 0.7;
      this.dmgFloats.push({ text: String(dmg), x: e.x + (Math.random() - 0.5) * 14, y: e.y - e.r - 6, life: 0.9, col: weak ? '#c9c2d8' : big ? '#ff5a3c' : '#ffd84a', size: weak ? 15 : big ? 26 : 19 }); }
    if (source === 'ball') {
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
      e.dead = true; this.enemyKills++;
      if (SETTINGS.gore) { this.spurt(e.x, e.y, 22, ball); this.splats.push({ x: e.x, y: e.y + e.r * 0.4, r: e.r * 1.1, life: 7, seed: Math.random() * 1000 }); if (this.splats.length > 14) this.splats.shift(); }
      this.hit('enemy', this.s.enemy, e.x, e.y, ball);
      this.float('DEFEATED', e.x, e.y - 22, '#f66');
    } else this.award('enemy', this.s.enemy * 0.2, e.x, e.y, ball);
  }
  zapNearest(dmg) {
    let best = null, bd = 1e9;
    for (const e of this.enemies) if (!e.dead) { const d = Math.hypot(e.x - 222, e.y - 300); if (d < bd) { bd = d; best = e; } }
    if (best) { this.zaps.push({ x1: 222, y1: 300, x2: best.x, y2: best.y, life: 0.25 }); this.damageEnemy(best, dmg, null, 'zap'); }
  }
  updateEnemies(dt) {
    if (!this.balls.some(b => !b.inLane())) return; // enemies only act while a ball is in play
    this.enemyT -= dt * this.enemyRate;
    if (this.enemyT <= 0 && this.enemies.length < 5) { this.spawnEnemy(); this.enemyT = 6 + Math.random() * 5; }
    for (const e of this.enemies) {
      e.t += dt; e.flash -= dt; if (e.hitT > 0) e.hitT -= dt;
      if (e.frozen > 0) { e.frozen -= dt; continue; }
      if (e.state === 'run') {
        e.x += e.dir * e.speed * (e.hp <= e.maxHp / 2 ? 0.65 : 1) * dt; e.y = e.y0 + Math.abs(Math.sin(e.t * 9)) * -4;
        if ((e.dir > 0 && e.x >= e.stopX) || (e.dir < 0 && e.x <= e.stopX)) {
          if (e.hops > 1) { e.hops--; e.stopX = 60 + Math.random() * 325; e.dir = e.stopX > e.x ? 1 : -1; }
          else { e.state = 'aim'; e.aim = e.windup; }
        }
      } else if (e.state === 'aim') {
        e.aim -= dt;
        if (e.aim <= 0) {
          const tx = 222, ty = 800, d = Math.hypot(tx - e.x, ty - e.y), sp = this.node.zone === 'desert' ? 300 : 220;
          this.shots.push({ x: e.x, y: e.y, vx: (tx - e.x) / d * sp, vy: (ty - e.y) / d * sp, dmg: e.dmg, life: 8 });
          e.state = 'run'; e.dir = Math.random() < 0.5 ? 1 : -1; e.stopX = 60 + Math.random() * 325;
          if ((e.dir > 0 && e.stopX < e.x) || (e.dir < 0 && e.stopX > e.x)) e.dir *= -1;
        }
      }
      if (e.burn > 0) { e.burn -= dt; e.burnTick -= dt; if (e.burnTick <= 0) { e.burnTick = 1.5; this.zaps.push({ fire: true, x1: e.x, y1: e.y, life: 0.3 }); this.damageEnemy(e, 1, null, 'burn'); } }
      if (e.poison > 0) { e.poisonTick -= dt; if (e.poisonTick <= 0) { e.poisonTick = 2; const p = e.poison; e.poison = Math.max(0, e.poison - 1); this.damageEnemy(e, p * 0.5, null, 'poison'); } }
    }
    this.enemies = this.enemies.filter(e => !e.dead);
    for (const s of this.shots) {
      s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
      for (const f of this.flippers) {
        const tx = f.px + f.side * Math.cos(f.a) * this.flipLen, ty = f.py + Math.sin(f.a) * this.flipLen;
        const [cx, cy] = segClosest(s.x, s.y, f.px, f.py, tx, ty);
        if (s.bolt) continue;
        const ench = (this.run.paddles || {})[f.side > 0 ? 'L' : 'R'];
        if (Math.hypot(s.x - cx, s.y - cy) < 14 && ench === 'deflect' && f.pressed && !this.tilted) {
          // knocked back: fly straight off the flipper's face (perpendicular, upward)
          const dx = tx - f.px, dy = ty - f.py, L = Math.hypot(dx, dy); let nx = dy / L, ny = -dx / L; if (ny > 0) { nx = -nx; ny = -ny; }
          s.bolt = true; s.vx = nx * 560; s.vy = ny * 560; s.life = 3; s.y -= 6; s.dmg = 2;
          this.float('DEFLECT!', s.x, s.y - 10, ENCHANTS.deflect.color); this.shake = 0.08; continue;
        }
        if (Math.hypot(s.x - cx, s.y - cy) < 12) { s.life = 0; if (this.reflect) this.addMult(0.5, 'BLOCK'); else this.float('BLOCKED', s.x, s.y, '#8ff'); }
      }
      if (s.bolt) {
        for (const e of this.enemies) if (!e.dead && Math.hypot(e.x - s.x, e.y - s.y) < e.r + 5) { s.life = 0; this.damageEnemy(e, s.dmg, null, 'deflect'); this.zaps.push({ fire: true, x1: s.x, y1: s.y, life: 0.25 }); break; }
        if (s.life > 0) { for (const w of this.walls) { if (w.alive === false) continue; const [wx, wy] = segClosest(s.x, s.y, w.ax, w.ay, w.bx, w.by); if (Math.hypot(s.x - wx, s.y - wy) < 5) { s.life = 0; break; } }
          for (const c of this.circles) if (Math.hypot(c.x - s.x, c.y - s.y) < c.r + 4) { s.life = 0; break; }
          if (s.x < 0 || s.x > TW || s.y < 0) s.life = 0;
          if (s.life <= 0) this.zaps.push({ fire: true, x1: s.x, y1: s.y, life: 0.15 }); }
        continue;
      }
      for (const b of this.balls) if (Math.hypot(b.x - s.x, b.y - s.y) < BR + 6) { s.life = 0; this.float('BLOCKED', s.x, s.y, '#8ff'); }
      if (s.life > 0 && s.y >= 785) { s.life = 0; this.hurt(s.dmg); }
    }
    this.shots = this.shots.filter(s => s.life > 0);
  }

  // ---------- update ----------
  update(rdt) {
    if (this.paused) return;
    if (this.skill.armed > 0) { this.skill.armed -= rdt; if (this.skill.armed <= 0) this.float('perfect start missed', 222, 560, 'rgba(255,255,255,0.5)'); }
    if (this.focusT > 0) this.focusT -= rdt; if (this.focusCd > 0) this.focusCd -= rdt; if (this.abilityCd > 0) this.abilityCd -= rdt;
    const dt = rdt * (this.focusT > 0 ? this.focusSlow : this.buffs.slow > 0 ? 0.5 : 1);
    this.time += dt;
    for (const k in this.buffs) this.buffs[k] -= rdt;
    this.tilt = Math.max(0, this.tilt - 20 * rdt);
    if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; }
    if (this.shake > 0) this.shake -= rdt; if (this.pilotHit > 0) this.pilotHit -= rdt;
    if (this.plunge.held) this.plunge.charge = Math.min(1, this.plunge.charge + rdt * 1.2);
    for (const s of this.walls) { if (s.flash > 0) s.flash -= dt; if (s.cool > 0) s.cool -= dt; }
    for (const c of this.circles) { if (c.flash > 0) c.flash -= dt; if (c.cool > 0) c.cool -= dt; if (c.pop > 0) c.pop -= dt; if (c.star > 0) c.star -= dt; }
    for (const p of this.bumpSparks) { const d = Math.exp(-3.5 * dt); p.vx *= d; p.vy *= d; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; } this.bumpSparks = this.bumpSparks.filter(p => p.life > 0);
    for (const r of this.bumpRings) r.life -= dt; this.bumpRings = this.bumpRings.filter(r => r.life > 0);
    for (const bk of this.banks) if (bk.reset > 0) { bk.reset -= dt; if (bk.reset <= 0) bk.targets.forEach(t => t.alive = true); }
    for (const l of this.lanes) if (l.cool > 0) l.cool -= dt;
    for (const sp of this.spinners) { sp.ang += sp.spin * dt * 20; sp.spin = Math.max(0, sp.spin - dt * 3); }
    for (const sa of this.saucers) if (sa.cool > 0) sa.cool -= dt;
    if (this.hoop) { this.hoop.flash -= dt; this.hoop.cool -= dt; }
    for (const rp of this.ramps || []) if (rp.flash > 0) rp.flash -= dt;
    for (const b of this.balls) if (b.voltPop > 0) b.voltPop -= dt;
    this.orbit.cool -= dt; this.kickL.flash -= dt; this.kickR.flash -= dt; this.kickC.flash -= dt;
    for (const h of this.hazards) h.phase += dt;
    if (this.Z.hazard === 'wind') this.wind = Math.sin(this.time * 0.6) * 260 * this.hazardScale;
    for (const f of this.floats) { f.life -= rdt; f.y -= 40 * rdt; }
    this.floats = this.floats.filter(f => f.life > 0);
    for (const d of this.blood) { d.vy += 900 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.life -= dt;
      if (d.life <= 0 && SETTINGS.gore && Math.random() < 0.25 && this.splats.length < 40) this.splats.push({ x: d.x, y: d.y, r: 2 + Math.random() * 3, life: 5, seed: Math.random() * 1000, drop: true }); }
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
    if (this.banners.length) { this.banners[0].life -= rdt; if (this.banners[0].life <= 0) this.banners.shift(); }
    for (const z of this.zaps) z.life -= rdt; this.zaps = this.zaps.filter(z => z.life > 0);
    for (const b of this.balls) {
      if (b.stickCd > 0) b.stickCd -= dt; if (b.boostT > 0) b.boostT -= dt; if (b.goldCd > 0) b.goldCd -= dt; if (b.venom > 0) b.venom -= dt;
      if (b.mudCd > 0) b.mudCd -= dt; if (b.mudPop > 0) b.mudPop -= dt; if (b.mudHit > 0) b.mudHit -= dt; b.rot = (b.rot || 0) + (b.vx * dt) / BR;
      if (b.auto > 0) { b.auto -= dt; if (b.auto <= 0) { b.vy = -1650; b.auto = -1; } }
      if (b.captured > 0) {
        b.captured -= dt;
        if (b.captured <= 0) { b.vx = (Math.random() - 0.5) * 600; b.vy = 350; }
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
    for (let i = 0; i < N; i++) this.step(dt / N);
    this.checkLast();
  }

  step(dt) {
    for (const f of this.flippers) {
      f.prev = f.a;
      const want = (f.pressed && !this.tilted) ? -0.42 : 0.52;
      if (f.a > want) f.a = Math.max(want, f.a - 24 * dt); else f.a = Math.min(want, f.a + 14 * dt);
    }
    for (const b of [...this.balls]) {
      if (b.captured > 0 || b.frozen > 0) continue;
      if (b.ramp) { this.rideRamp(b, dt); continue; }
      if (b.stuck) { // Honeyed Paddle: pinned to a resting flipper until it swings
        const st = b.stuck; st.t += (0.65 - st.t) * Math.min(1, 5 * dt); const f = st.f, c = Math.cos(f.a), s = Math.sin(f.a), r = st.t * this.flipLen, rr = BR + 8 - 2 * st.t - 0.5;
        b.x = f.px + f.side * c * r + f.side * s * rr; b.y = f.py + s * r - c * rr; b.vx = 0; b.vy = 0; st.hold += dt;
        if (f.pressed && !this.tilted) { b.shotX = 1 + 0.6 * Math.min(1, st.hold / 2); if (this.buffs.bless > 0) b.charged = 4; b.boost = 1.7 * b.shotX; b.boostT = 0.18; b.stuck = null; b.stickCd = 0.5; }
        else continue;
      }
      b.vy += this.gravity * dt;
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
      this.collideWalls(b); this.collideCircles(b); this.collideFlippers(b, dt); this.collideEnemies(b); this.sensors(b, ox, oy);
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
      s.alive = false;
      this.hit('drop', this.s.drop, b.x, b.y, b);
      const bank = s.bank;
      if (bank.targets.every(t => !t.alive)) { bank.reset = 1.5; this.tableMult += 0.5; this.float('+0.5 MULT', b.x, b.y - 20, '#f4c'); this.hit('dropBank', this.s.dropBank, b.x, b.y - 40, b); }
    } else if (s.kind === 'standup' && impact > 50 && s.cool <= 0) {
      s.flash = 0.2; s.cool = 0.25; this.hit('standup', this.s.standup, b.x, b.y, b);
    }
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
        b.vx += nx * 480; b.vy += ny * 480; c.flash = 0.15; c.cool = 0.05;
        this.bumperFx(c, nx, ny, Math.hypot(b.vx, b.vy));
        this.hit('bumper', this.s.bumper, c.x, c.y - c.r, b);
      }
    }
  }
  collideEnemies(b) {
    for (const e of this.enemies) {
      if (e.dead) continue;
      const dx = b.x - e.x, dy = b.y - e.y, rr = BR + e.r, d2 = dx * dx + dy * dy;
      if (d2 >= rr * rr || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
      b.x = e.x + nx * rr; b.y = e.y + ny * rr;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) { b.vx -= 1.6 * vn * nx; b.vy -= 1.6 * vn * ny; }
      if (!(e.hitCool > this.time)) { e.hitCool = this.time + 0.2; this.damageEnemy(e, this.ballDamage(Math.hypot(b.vx, b.vy)), b, 'ball'); }
    }
  }
  collideFlippers(b, dt) {
    const L = this.flipLen;
    for (const f of this.flippers) {
      const c = Math.cos(f.a), s = Math.sin(f.a);
      const tx = f.px + f.side * c * L, ty = f.py + s * L;
      const [cx, cy, t] = segClosest(b.x, b.y, f.px, f.py, tx, ty);
      const fr = 8 - 2 * t, rr = BR + fr;
      const dx = b.x - cx, dy = b.y - cy, d2 = dx * dx + dy * dy;
      if (d2 >= rr * rr || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
      b.x += nx * (rr - d); b.y += ny * (rr - d);
      const r = t * L, pc = Math.cos(f.prev), ps = Math.sin(f.prev);
      const svx = ((f.px + f.side * c * r) - (f.px + f.side * pc * r)) / dt;
      const svy = ((f.py + s * r) - (f.py + ps * r)) / dt;
      const rvx = b.vx - svx, rvy = b.vy - svy, vn = rvx * nx + rvy * ny;
      if (vn < 0) {
        const j = -(1 + 0.3) * vn;
        const pw = this.flipPower * (b.boostT > 0 ? b.boost : 1), swing = f.a < f.prev - 1e-4;
        b.vx = rvx + j * nx + svx * pw; b.vy = rvy + j * ny + svy * pw;
        if (swing && b.shotX) { if (b.shotX > 1.05) this.float('×' + b.shotX.toFixed(1) + ' SHOT', b.x, b.y - 20, '#fc6'); b.shotX = 0; }
        if (this.ptype === 'gilded' && swing && !(b.goldCd > 0)) { b.goldCd = 0.4; this.addGold(1); }
        if (swing && b.mud > 0 && !(b.mudCd > 0)) this.unmud(b);
        if (this.ptype === 'spiked') b.venom = 6;
        if (this.ptype === 'sticky' && !f.pressed && !swing && !(b.stickCd > 0) && t > 0.2 && !b.stuck) { b.stuck = { f, t, hold: 0 }; b.vx = 0; b.vy = 0; }
      }
    }
  }
  sensors(b, ox, oy) {
    for (const l of this.lanes) {
      if (l.cool <= 0 && Math.hypot(b.x - l.x, b.y - l.y) < 13) {
        l.cool = 0.5;
        if (this.skill.armed > 0 && this.skill.kind === 'lane') { if (this.lanes.indexOf(l) === this.skill.lane) this.perfectStart(b); else { this.skill.armed = 0; this.float('missed', l.x, l.y + 20, 'rgba(255,255,255,0.5)'); } }
        if (!l.lit) { l.lit = true; this.hit('lane', this.s.lane, l.x, l.y, b); }
        const need = this.lanes.length - (this.s.multReq < 1 && this.lanes.length > 1 ? 1 : 0);
        if (this.lanes.filter(x => x.lit).length >= need) {
          this.lanes.forEach(x => x.lit = false);
          this.tableMult += 0.5; this.float('+0.5 MULT', l.x, l.y + 20, '#f4c');
          this.hit('laneSet', this.s.laneSet, l.x, l.y + 40, b);
        }
      }
    }
    for (const sp of this.spinners) {
      if ((oy - sp.y) * (b.y - sp.y) < 0 && Math.abs(b.x - sp.x) < sp.w / 2) {
        const spins = 1 + Math.floor(Math.abs(b.vy) / 150); sp.spin = spins;
        this.hit('spinner', this.s.spinner * spins, sp.x, sp.y, b, spins);
      }
    }
    for (const sa of this.saucers) {
      if (sa.cool <= 0 && Math.hypot(b.x - sa.x, b.y - sa.y) < 12 && Math.hypot(b.vx, b.vy) < 1200) {
        sa.cool = 2; b.captured = 1.0; b.x = sa.x; b.y = sa.y; b.vx = 0; b.vy = 0;
        this.hit('saucer', this.s.saucer, sa.x, sa.y - 20, b); this.addGold(2);
      }
    }
    if (this.hoop && this.hoop.cool <= 0 && oy < this.hoop.y && b.y >= this.hoop.y && Math.abs(b.x - this.hoop.x) < 15 && b.vy > 0) {
      this.hoop.cool = 1; this.hoop.flash = 0.6; this.banner('3-POINTER!');
      this.hit('hoop', this.s.hoop, this.hoop.x, this.hoop.y + 20, b);
    }
    if (this.orbit.cool <= 0 && Math.hypot(b.x - this.orbit.x, b.y - this.orbit.y) < 24) {
      this.orbit.cool = 1.2; this.hit('orbit', this.s.orbit, 240, 60, b);
      if (this.skill.armed > 0 && this.skill.kind === 'orbit') this.perfectStart(b);
    }
    for (const rp of this.ramps || []) { // crossing the mouth line while moving up the ramp
      const [x0, y0] = rp.pts[0], sNew = (b.x - x0) * rp.dx + (b.y - y0) * rp.dy, sOld = (ox - x0) * rp.dx + (oy - y0) * rp.dy, side = Math.abs((b.x - x0) * rp.dy - (b.y - y0) * rp.dx);
      const v = b.vx * rp.dx + b.vy * rp.dy;
      if (sOld < 0 && sNew >= 0 && side < 22 && v > 0) { b.ramp = { rp, s: sNew, v }; b.stuck = null; return; }
    }
    if (b.y > 740 && b.y < 800 && b.vy > 0) {
      if (b.x > 20 && b.x < 60 && this.kickL.enabled) this.kick(b, 'L');
      else if (b.x > 385 && b.x < 425 && this.kickR.enabled) this.kick(b, 'R');
      else if (b.x > 180 && b.x < 265 && this.kickC.enabled) this.kick(b, 'C');
    }
  }
  kick(b, side) {
    if (this.kickCharges <= 0 || this.tilted) return;
    this.kickCharges--;
    if (side === 'C') { b.x = 222.5; b.y = 700; b.vx = (Math.random() - 0.5) * 120; b.vy = -this.kickPower; } // reappears above the flipper tips, fired up the middle
    else { b.x = side === 'L' ? 40 : 405; b.y = 770; b.vx = 0; b.vy = -this.kickPower; }
    ({ L: this.kickL, R: this.kickR, C: this.kickC })[side].flash = 0.4;
    this.fire('onKickback', b, side);
    this.hit('kickback', this.s.kickback, b.x, 720, b);
  }

  // ---------- input ----------
  press(which, down) {
    if (which === 'left' || which === 'right') {
      const f = this.flippers[which === 'left' ? 0 : 1];
      if (down && !f.pressed) {
        for (const b of this.balls) if (b.frozen > 0) b.frozen = 0;
        const n = this.items().length; if (n) this.sel = (this.sel + (which === 'left' ? -1 : 1) + n) % n;
        if (this.skill.kind === 'lane' && this.lanes.length > 1 && (this.skill.armed > 0 || this.balls.some(x => x.inLane()))) this.skill.lane = (this.skill.lane + (which === 'left' ? -1 : 1) + this.lanes.length) % this.lanes.length;
        if (this.lanes.length > 1) { const lit = this.lanes.map(l => l.lit); if (which === 'left') lit.push(lit.shift()); else lit.unshift(lit.pop()); this.lanes.forEach((l, i) => l.lit = lit[i]); }
      }
      f.pressed = down;
    } else if (which === 'plunge') {
      if (down) { this.plunge.held = true; }
      else if (this.plunge.held) {
        this.plunge.held = false;
        for (const b of this.balls) if (b.inLane() && b.y > 740 && Math.abs(b.vy) < 300 && b.auto < 0) {
          b.vy = -(1100 + 750 * this.plunge.charge);
          if (this.skill.kind === 'power') { if (Math.abs(this.plunge.charge - this.skill.band) <= this.bandHalf()) this.perfectStart(b); else this.float('perfect start missed', 442, 700, 'rgba(255,255,255,0.5)'); }
          else this.skill.armed = this.skill.kind === 'orbit' ? 2.5 : 3.5;
          if (this.saveArmed) { this.saveArmed = false; this.saveUntil = this.time + this.ballSaveTime; }
        }
        this.plunge.charge = 0;
      }
    } else if (which === 'nudge' && down && !this.tilted) {
      for (const b of this.balls) if (!b.inLane() && !b.captured) { b.vx += (Math.random() - 0.5) * 160; b.vy -= 240; }
      this.tilt += 38; this.shake = 0.15;
      if (this.tilt > 100) { this.tilted = true; this.banner('TILT!'); }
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
  bandHalf() { return 0.07 * (this.s.skillBand || 1); }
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
  recall() { const b = this.balls.find(x => !x.inLane()); if (!b) return; b.x = 442; b.y = 785; b.vx = 0; b.vy = 0; b.frozen = 0; b.captured = 0; b.charged = 0; this.setupSkill(); this.banner('RECALL'); }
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
  ballWaiting() { return this.balls.some(b => b.inLane() && b.y > 740 && b.auto < 0); }
  togglePause() { if (this.over) return; this.paused = !this.paused; this.renderPause(); }
  // DOM pause menu over the table: big readable item cards you can click to use.
  renderPause() {
    const wrap = this.cv && this.cv.parentNode; if (!wrap) return;
    let el = wrap.querySelector('.pausemenu');
    if (!this.paused || this.over) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.className = 'pausemenu'; wrap.appendChild(el); }
    const it = this.items();
    const cards = it.map(x => {
            const key = x.type === 'potion' ? x.i + 1 : 'Q';
      const tip = x.type === 'potion' ? tipFor.potion(this.run.potions[x.i]) : tipFor.gadget(this.run.gadget);
      return `<button class="pitem ${x.type}" data-t="${x.type}" data-i="${x.i ?? ''}" data-tip="${esc(tip)}"><span class="picon">${x.icon}</span><span class="pname">${x.name}</span><kbd>${key}</kbd></button>`;
    }).join('');
    el.innerHTML = `<div class="pm-box"><div class="pm-head"><b>⏸ Paused</b><span>${feedbackBtn('fb-pause')} <button class="pm-resume">▶ Resume <kbd>Space</kbd></button></span></div>
      ${it.length ? `<div class="pm-items">${cards}</div>` : '<p class="pm-sub">No items left.</p>'}
      <div class="pm-toggles"><label><input type="checkbox" id="tg-dmg"${SETTINGS.dmgNums ? ' checked' : ''}> Damage numbers</label><label><input type="checkbox" id="tg-hp"${SETTINGS.hpBars ? ' checked' : ''}> Health bars</label><label><input type="checkbox" id="tg-gore"${SETTINGS.gore ? ' checked' : ''}> Blood</label></div>
      <details class="pm-keys-wrap"${this.showKeys ? ' open' : ''}><summary>Controls</summary><div class="pm-keys">
        <div><kbd>Z</kbd><kbd>←</kbd> Left flipper</div><div><kbd>/</kbd><kbd>→</kbd> Right flipper</div>
        <div><kbd>Space</kbd><kbd>↓</kbd> Launch (hold)</div><div><kbd>X</kbd><kbd>↑</kbd> Shake</div>
        <div><kbd>E</kbd> Focus slow-mo</div><div><kbd>Enter</kbd> Use selected item</div>
        <div><kbd>1</kbd>–<kbd>5</kbd> Potions · <kbd>Q</kbd> Gadget</div><div><kbd>C</kbd> Cash out</div>
        <div><kbd>Space</kbd><kbd>P</kbd><kbd>Esc</kbd> Pause</div>
      </div></details></div>`;
    el.querySelector('#tg-dmg').onchange = ev => { SETTINGS.dmgNums = ev.target.checked; saveSettings(); };
    el.querySelector('#tg-gore').onchange = ev => { SETTINGS.gore = ev.target.checked; saveSettings(); };
    el.querySelector('#tg-hp').onchange = ev => { SETTINGS.hpBars = ev.target.checked; saveSettings(); };
    el.querySelector('details').ontoggle = ev => { this.showKeys = ev.target.open; };
    el.querySelector('.pm-resume').onclick = () => this.togglePause();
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
    canvas.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse') return; // handled above
      e.preventDefault(); const [x, y] = toLogical(e);
      const ready = this.balls.some(b => b.inLane() && b.y > 740);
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
      this.update(dt); this.render(); this.updateHud();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
  stop() { window.removeEventListener('mousedown', this.md); window.removeEventListener('mouseup', this.mu); window.removeEventListener('contextmenu', this.cm); this.stopped = true; window.removeEventListener('keydown', this.kd); window.removeEventListener('keyup', this.ku); window.removeEventListener('resize', this.onResize); }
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
    // ramps: raised tracks, drawn on the floor UNDER the table parts, so lanes, targets and bumpers stay visible; only a ball riding it is drawn on top
    for (const rp of this.ramps || []) {
      const path = () => { ctx.beginPath(); rp.pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); };
      ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      // sample along the track so height (and the shadow that falls away from it) changes smoothly
      const S = []; for (let d = 0; d <= rp.len; d += 8) { const q = this.rampPoint(rp, d); S.push([q.x, q.y, this.rampZ(rp, d)]); }
      const SH = z => [z * 0.9, z * 1.25]; // shadow offset grows with height (light from the top-left)
      ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 26;
      ctx.beginPath(); S.forEach(([x, y, z], i) => { const [ox, oy] = SH(z); i ? ctx.lineTo(x + ox, y + oy) : ctx.moveTo(x + ox, y + oy); }); ctx.stroke();
      for (const c of rp.stands || []) { // stands: a strut from the track down to the bouncy post on the floor
        ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(c.top[0], c.top[1]); ctx.lineTo(c.x, c.y); ctx.stroke();
        ctx.strokeStyle = '#8a8070'; ctx.lineWidth = 3; ctx.stroke(); }
      if (rp.funnel) { const [[a1x, a1y, b1x, b1y], [a2x, a2y, b2x, b2y]] = rp.funnel; // entrance lane: darker floor between the funnel walls, then the walls
        ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.moveTo(a1x, a1y); ctx.lineTo(b1x, b1y); ctx.lineTo(b2x, b2y); ctx.lineTo(a2x, a2y); ctx.closePath(); ctx.fill();
        for (const [ax, ay, bx, by] of rp.funnel) { ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); ctx.strokeStyle = '#c8d4e0'; ctx.lineWidth = 4; ctx.stroke(); } }
      path(); ctx.strokeStyle = INK; ctx.lineWidth = 34; ctx.stroke();
      path(); ctx.strokeStyle = rp.flash > 0 ? '#fff4c0' : '#b4bfcc'; ctx.lineWidth = 28; ctx.stroke(); // one continuous base, then shading on top
      path(); ctx.strokeStyle = rp.flash > 0 ? '#ffd86a' : rp.element === 'volt' ? '#4a6890' : '#6a7a90'; ctx.lineWidth = 20; ctx.stroke();
      ctx.lineCap = 'butt';
      for (let i = 1; i < S.length; i++) { const [ax, ay, az] = S[i - 1], [bx, by] = S[i], k = az / rp.h; // higher = lighter
        ctx.strokeStyle = rp.flash > 0 ? '#fff4c0' : `rgb(${150 + 70 * k | 0},${160 + 70 * k | 0},${175 + 60 * k | 0})`; ctx.lineWidth = 28; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
        ctx.strokeStyle = rp.flash > 0 ? '#ffd86a' : rp.element === 'volt' ? `rgb(${60 + 40 * k | 0},${80 + 50 * k | 0},${120 + 60 * k | 0})` : `rgb(${80 + 50 * k | 0},${95 + 50 * k | 0},${115 + 50 * k | 0})`; ctx.lineWidth = 20; ctx.stroke(); }
      ctx.lineCap = 'round';
      if (rp.element === 'volt') for (let i = 0; i < S.length; i += 14) { const [x, y] = S[i], on = Math.sin(this.time * 9 + i) > 0.6; // storm rods along the rail
        ctx.fillStyle = on ? '#bfe6ff' : '#4a6a90'; ctx.beginPath(); ctx.arc(x, y, on ? 3.5 : 2.5, 0, 7); ctx.fill(); }
      for (const k of [-1, 1]) { // solid side rails so the ramp's shape stays readable
        ctx.beginPath(); S.forEach(([x, y], i) => { const j = Math.min(i + 1, S.length - 1), h = Math.max(i - 1, 0), tx = S[j][0] - S[h][0], ty = S[j][1] - S[h][1], l = Math.hypot(tx, ty) || 1, px = x - ty / l * 14 * k, py = y + tx / l * 14 * k; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
        ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke(); ctx.strokeStyle = rp.flash > 0 ? '#ffd86a' : '#d8e4f0'; ctx.lineWidth = 2; ctx.stroke(); }
      ctx.globalAlpha = 1;
      path(); ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2; ctx.setLineDash([6, 10]); ctx.stroke(); ctx.setLineDash([]);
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
    for (const l of this.lanes) {
      if (l.lit) { ctx.fillStyle = 'rgba(120,255,200,0.35)'; ctx.beginPath(); ctx.arc(l.x, l.y, 14, 0, 7); ctx.fill(); }
      ctx.beginPath(); ctx.moveTo(l.x, l.y - 9); ctx.lineTo(l.x + 7, l.y); ctx.lineTo(l.x, l.y + 9); ctx.lineTo(l.x - 7, l.y); ctx.closePath();
      ctx.fillStyle = l.lit ? '#5fffc0' : '#2c4a3c'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = l.lit ? '#eafff6' : 'rgba(255,255,255,0.2)'; ctx.beginPath(); ctx.moveTo(l.x, l.y - 7); ctx.lineTo(l.x + 3, l.y - 1); ctx.lineTo(l.x, l.y); ctx.lineTo(l.x - 3, l.y - 1); ctx.fill(); }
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
    for (const r of this.bumpRings) { const k = 1 - r.life / 0.32; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.7 * (1 - k); ctx.strokeStyle = r.col; ctx.lineWidth = 4 * (1 - k) + 1; ctx.beginPath(); ctx.arc(r.x, r.y, r.r * (1.05 + k * 1.3), 0, 7); ctx.stroke(); ctx.restore(); }
    for (const c of this.circles) if (c.star > 0) { // starburst where the ball struck
      const k = c.star / 0.14, px = c.x + c.hx * c.r, py = c.y + c.hy * c.r, L = 10 + 12 * (1 - k), a0 = Math.atan2(c.hy, c.hx);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = k; ctx.fillStyle = '#fff8d0'; ctx.beginPath();
      for (let i = 0; i < 16; i++) { const a = a0 + i / 16 * 6.2832, rr = i % 2 ? L * 0.28 : L * (i % 4 ? 0.7 : 1); ctx.lineTo(px + Math.cos(a) * rr, py + Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill(); ctx.restore();
    }
    if (this.bumpSparks.length) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; // streaks: length follows speed, fade and thin as they die
      for (const p of this.bumpSparks) { const k = p.life / p.max; ctx.globalAlpha = Math.min(1, k * 1.6); ctx.strokeStyle = p.col; ctx.lineWidth = p.w * (0.4 + 0.6 * k); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); ctx.stroke(); }
      ctx.restore(); }
    if (this.hoop) {
      const h = this.hoop; ctx.strokeStyle = h.flash > 0 ? '#fff' : '#f80'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(h.x, h.y, 20, 6, 0, 0, 7); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1;
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(h.x + i * 9, h.y + 3); ctx.lineTo(h.x + i * 5, h.y + 26); ctx.stroke(); }
      ctx.fillStyle = '#f80'; ctx.font = 'bold 14px "Fredoka", system-ui'; ctx.fillText('3 PTS', h.x, h.y - 40);
    }
    for (const sp of this.spinners) { ctx.strokeStyle = '#8ff'; ctx.lineWidth = 2 + 6 * Math.abs(Math.cos(sp.ang)); ctx.beginPath(); ctx.moveTo(sp.x - sp.w / 2, sp.y); ctx.lineTo(sp.x + sp.w / 2, sp.y); ctx.stroke(); }
    for (const sa of this.saucers) { ctx.beginPath(); ctx.arc(sa.x, sa.y, 14, 0, 7); ctx.fillStyle = '#120a04'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 10; ctx.stroke(); ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = '#c08a4a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(sa.x, sa.y, 15, 3.6, 5.6); ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.font = '13px "Fredoka", system-ui'; ctx.fillText('ORBIT', 240, 52);
    // kickbacks
    for (const [k, x] of [[this.kickL, 40], [this.kickR, 405], [this.kickC, 222.5]]) {
      if (!k.enabled || (this.sealed && k !== this.kickC)) continue; // sealed outlanes can't kick
      const on = this.kickCharges > 0;
      ctx.fillStyle = k.flash > 0 ? '#fff' : on ? '#7f7' : 'rgba(120,255,120,0.2)';
      ctx.beginPath(); ctx.moveTo(x, 790); ctx.lineTo(x - 12, 812); ctx.lineTo(x + 12, 812); ctx.fill();
      ctx.font = 'bold 14px "Fredoka", system-ui'; ctx.fillText(this.kickCharges > 99 ? '∞' : this.kickCharges, x, 830);
    }
    // plunger
    { const py = 802 + this.plunge.charge * 26; ctx.lineWidth = 2; ctx.strokeStyle = INK;
      ctx.fillStyle = '#6b4423'; ctx.fillRect(439, py + 10, 8, 30); ctx.strokeRect(439, py + 10, 8, 30);
      ctx.fillStyle = '#d9a441'; ctx.fillRect(430, py, 26, 11); ctx.strokeRect(430, py, 26, 11); }
    // flippers
    for (const f of this.flippers) {
      const tx = f.px + f.side * Math.cos(f.a) * this.flipLen, ty = f.py + Math.sin(f.a) * this.flipLen;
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
    for (const e of this.enemies) {
      U(e.x, e.y, c => { c.textBaseline = 'middle'; // stands on the board itself: its own feet shadow is the only contact, no base
        if (e.hitT > 0) drawImpact(c, e);
        drawMonster(c, e, this.Z.enemy.kind || 'goblin');
        if (e.hitT > 0) drawDizzy(c, e, this.time);
        if (SETTINGS.hpBars && e.hp < e.maxHp) { c.fillStyle = INK; c.fillRect(e.x - 16, e.y - e.r - 12, 32, 6); c.fillStyle = '#ff4d6d'; c.fillRect(e.x - 15, e.y - e.r - 11, 30 * Math.max(0, e.hp) / e.maxHp, 4); }
        if (e.state === 'aim') { const urgent = e.aim < 1.5; c.font = 'bold 14px "Fredoka", system-ui'; c.fillStyle = urgent ? '#f55' : '#fc4'; c.fillText('⚠ ' + Math.ceil(e.aim) + 's · ' + e.dmg + ' dmg', e.x, e.y - 32); }
        else if (e.frozen > 0) { c.font = 'bold 14px "Fredoka", system-ui'; c.fillStyle = '#8ef'; c.fillText('FROZEN', e.x, e.y - 32); } });
      if (e.state === 'aim') {
        const frac = 1 - e.aim / e.windup, urgent = e.aim < 1.5;
        ctx.strokeStyle = urgent ? '#f33' : '#fc4'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 7, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2); ctx.stroke();
        if (urgent) { ctx.strokeStyle = 'rgba(255,50,50,' + (0.25 + 0.25 * Math.sin(this.time * 20)) + ')'; ctx.lineWidth = 1; ctx.setLineDash([4, 6]); ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(222, 800); ctx.stroke(); ctx.setLineDash([]); }
      }
    }
    ctx.textBaseline = 'alphabetic';
    for (const s of this.shots) if (s.bolt) { const k = 0.04; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(s.x - s.vx * k, s.y - s.vy * k); ctx.lineTo(s.x, s.y);
      ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.stroke(); ctx.strokeStyle = ENCHANTS.deflect.color; ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); }
    for (const s of this.shots.filter(s => !s.bolt)) { ctx.fillStyle = '#f33'; ctx.beginPath(); ctx.arc(s.x, s.y, 5, 0, 7); ctx.fill(); ctx.fillStyle = '#ff8'; ctx.beginPath(); ctx.arc(s.x, s.y, 2, 0, 7); ctx.fill(); }
    for (const z of this.zaps) {
      if (z.fire) { ctx.fillStyle = 'rgba(255,140,0,' + z.life * 3 + ')'; ctx.beginPath(); ctx.arc(z.x1, z.y1, 22, 0, 7); ctx.fill(); continue; }
      ctx.strokeStyle = 'rgba(150,220,255,' + z.life * 3 + ')'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(z.x1, z.y1);
      for (let i = 1; i < 6; i++) ctx.lineTo(z.x1 + (z.x2 - z.x1) * i / 6 + (Math.random() - 0.5) * 18, z.y1 + (z.y2 - z.y1) * i / 6 + (Math.random() - 0.5) * 18);
      ctx.lineTo(z.x2, z.y2); ctx.stroke();
    }
    // pilot capsule (what enemies & drains hit)
    { const hit = this.pilotHit > 0; ctx.fillStyle = hit ? '#f44' : '#5a3a1e'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(222, 812, 34, 16, 0, Math.PI, 0); ctx.lineTo(256, 830); ctx.lineTo(188, 830); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.font = '18px "Fredoka", system-ui'; ctx.textBaseline = 'middle'; ctx.fillText(this.run.charIcon || '🙂', 222, 814); ctx.textBaseline = 'alphabetic';
      const r = this.run, w = 120; ctx.fillStyle = '#300'; ctx.fillRect(162, 833, w, 5); ctx.fillStyle = r.hp / r.maxHp < 0.3 ? '#f44' : '#4e6'; ctx.fillRect(162, 833, w * r.hp / r.maxHp, 5); }
    // balls
    for (const b of this.balls) if (b.z > 0) { ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(b.x + b.z * 0.9, b.y + b.z * 1.25, BR * 0.9, BR * 0.7, 0, 0, 7); ctx.fill(); } // on a ramp: its shadow stays on the floor
    const drawBall = b => U(b.x, b.y, ctx => {
      const zs = 1 + (b.z || 0) / 150; if (zs !== 1) { ctx.save(); ctx.translate(b.x, b.y); ctx.scale(zs, zs); ctx.translate(-b.x, -b.y); } // nearer the eye
      if (b.volt > 0) { const n = 5 + b.volt * 2, k = 1 + (b.voltPop > 0 ? b.voltPop * 2 : 0); ctx.strokeStyle = '#bfe6ff'; ctx.lineWidth = 1.6; // crackling coat
        ctx.fillStyle = 'rgba(120,190,255,0.3)'; ctx.beginPath(); ctx.arc(b.x, b.y, (BR + 7) * k, 0, 7); ctx.fill();
        for (let i = 0; i < n; i++) { let a = i / n * 6.283 + this.time * 7, rr = BR + 1; ctx.beginPath(); ctx.moveTo(b.x + Math.cos(a) * rr, b.y + Math.sin(a) * rr);
          for (let j = 0; j < 3; j++) { a += (Math.random() - 0.5) * 0.6; rr += 2.5 * k; ctx.lineTo(b.x + Math.cos(a) * rr, b.y + Math.sin(a) * rr); } ctx.stroke(); } }
      const rg = ctx.createRadialGradient(b.x - 3, b.y - 3, 1, b.x, b.y, BR);
      const col = b.frozen > 0 ? '#8ef' : b.charged > 0 ? '#c8f' : b.venom > 0 ? '#7d4' : b.stuck ? '#fb4' : '#eee';
      rg.addColorStop(0, '#fff'); rg.addColorStop(1, col === '#eee' ? '#778' : col);
      if (col !== '#eee') { ctx.fillStyle = col; ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.arc(b.x, b.y, BR + 6, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(b.x, b.y, BR, 0, 7); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(b.x - BR * 0.35, b.y - BR * 0.4, BR * 0.3, BR * 0.18, -0.6, 0, 7); ctx.fill();
      if (b.mud > 0 || b.mudHit > 0) drawMud(ctx, b, this.time);
      if (zs !== 1) ctx.restore();
    });
    for (const b of this.balls) if (!b.ramp) drawBall(b); // floor balls go under the ramp...
    for (const b of this.balls) if (b.ramp) drawBall(b); // ...and balls riding it go on top

    for (const p of this.mudAir) U(p.x, p.y, c => drawMudBit(c, p), 1);
    // Perfect Start targets
    { const sk = this.skill, ready = this.balls.some(b => b.inLane() && b.y > 740 && b.auto < 0), pulse = 0.5 + 0.5 * Math.sin(this.time * 8);
      if (sk.kind === 'lane' && this.lanes[sk.lane] && (ready || sk.armed > 0)) { const l = this.lanes[sk.lane]; ctx.strokeStyle = `rgba(255,210,60,${0.5 + 0.5 * pulse})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(l.x, l.y, 13 + pulse * 3, 0, 7); ctx.stroke(); ctx.fillStyle = '#fd3'; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center'; ctx.fillText('★', l.x, l.y - 18); }
      if (sk.kind === 'orbit' && (ready || sk.armed > 0)) { ctx.fillStyle = `rgba(255,210,60,${0.5 + 0.5 * pulse})`; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center'; ctx.fillText('★ ORBIT ★', 240, 70); }
      if (sk.kind === 'power' && ready) {
        const x = 464, top = 600, h = 190, bh = this.bandHalf();
        ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x, top, 10, h);
        ctx.fillStyle = 'rgba(255,210,60,0.75)'; ctx.fillRect(x, top + h * (1 - sk.band - bh), 10, h * bh * 2);
        ctx.fillStyle = '#fff'; ctx.fillRect(x - 2, top + h * (1 - this.plunge.charge) - 1, 14, 3);
      }
      if (ready) { ctx.fillStyle = 'rgba(255,210,60,0.8)'; ctx.font = 'bold 10px system-ui'; ctx.textAlign = 'center'; ctx.fillText(sk.kind === 'lane' ? 'PERFECT START: ★ lane' : sk.kind === 'orbit' ? 'PERFECT START: orbit' : 'PERFECT START: release in gold', 380, 590); } }
    // item bar in the dead space under the left inlane guide
    { const it = this.items();
      if (this.focusT > 0) { ctx.fillStyle = 'rgba(60,120,255,0.12)'; ctx.fillRect(0, 0, TW, TH); ctx.fillStyle = '#8cf'; ctx.font = 'bold 14px "Fredoka", system-ui'; ctx.fillText('FOCUS ' + this.focusT.toFixed(1), 222, 660); }
      ctx.textBaseline = 'middle';
      it.forEach((x, i) => {
        const cx = 76 + (i % 3) * 24, cy = 742 + Math.floor(i / 3) * 26, on = i === this.sel;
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
    if (this.balls.some(b => b.inLane() && b.y > 740 && b.auto < 0)) U(442, 690, ctx => { ctx.font = 'bold 14px "Fredoka", system-ui'; ctx.fillStyle = 'rgba(255,255,255,' + (0.5 + 0.5 * Math.sin(this.time * 5)) + ')'; ctx.font = 'bold 14px "Fredoka", system-ui'; ctx.fillText('HOLD SPACE', 442, 680); ctx.fillText('LAUNCH ↓', 442, 696); }, 3);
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
        <div class="h-name">${this.node.type === 'boss' ? '♛ ' + this.node.bossName : this.L.name}<span class="tag ${this.node.type}">${this.node.type.toUpperCase()}</span></div>
        <div class="h-zone" style="color:${this.Z.color}">${this.Z.name}${(this.node.mods || []).map(m => `<span class="mod" data-tip="${esc(tipFor.mod(m))}">${MODS[m].name}</span>`).join('')}</div>
        <div class="h-chapters" id="hch"></div><div class="bar"><div id="hbar"></div></div><div class="h-score" id="hs"></div><div class="h-target" id="ht"></div>
        <div class="h-grid">
          <div>Mult<b id="hm"></b></div><div>Balls<b id="hb"></b></div>
          <div>Kicks<b id="hk"></b></div><div>HP<b id="hsh"></b></div>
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
      H.querySelector('#hwin').onclick = () => { if (this.over) return; this.chapters.forEach(c => c.got = c.n); this.chapter = this.chapters.length; this.won = true; this.wonScore = this.score; this.wonAt = this.time; this.finish(true); };
      H.querySelector('#hfocus').onpointerdown = e => { e.preventDefault(); this.focus(); };
      H.querySelector('#hshake').onpointerdown = e => { e.preventDefault(); this.press('nudge', true); };
    }
    const $ = id => H.querySelector('#' + id);
    $('hs').textContent = fmt(this.score);
    { const sb = document.getElementById('scorebar'); if (sb) { if (!sb.firstChild) sb.innerHTML = '<span class="sb-score"></span><span class="sb-mult"></span><span class="sb-balls"></span>'; sb.children[0].textContent = fmt(this.score); sb.children[1].textContent = '×' + (+this.multTotal().toFixed(2)); sb.children[2].textContent = '●'.repeat(this.balls.length) + '○'.repeat(Math.max(0, this.reserve)); } }
    const cur = this.chapters[this.chapter];
    $('hch').innerHTML = (this.side ? `<div class="ch side ${this.side.done ? 'done' : ''}"><span>Side:</span> ${this.side.icon} ${kw(this.side.label)} → ${this.side.rewardLabel} <b>${this.side.done ? '✔' : this.side.got + '/' + this.side.n}</b></div>` : '') + this.chapters.map((c, i) => `<div class="ch ${i < this.chapter ? 'done' : i === this.chapter ? 'cur' : ''}"><span>${['I', 'II', 'III', 'IV'][i]}.</span> ${c.icon} ${kw(c.label)}${i === this.chapter ? ` <b>${c.kind === 'score' ? fmt(c.got) + '/' + fmt(c.n) : c.got + '/' + c.n}</b>` : i < this.chapter ? ' ✔' : ''}</div>`).join('');
    $('ht').textContent = this.won ? 'Glory gold so far: +' + Math.floor((this.score - this.wonScore) / (this.target / 10)) + (this.quickWindow() <= 0 ? ' · lingering: −1 HP / ' + (LINGER_DRAIN_EVERY / this.lingerRate) + 's' : '') : 'points';
    $('hbar').style.width = (this.won ? 100 : Math.min(100, cur.got / cur.n * 100)) + '%';
    $('hbar').className = this.won ? 'won' : '';
    $('hm').textContent = '×' + (+this.multTotal().toFixed(2));
    $('hb').textContent = '●'.repeat(this.balls.length) + '○'.repeat(Math.max(0, this.reserve));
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
