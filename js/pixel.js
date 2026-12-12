// Pixel art renderer (the game's main look, decided 2026-12-10). The real game runs as usual; each battle table is redrawn here in pixel art
// at native low res on #scr. Loaded by index.html and proto/pixel.html (?sandbox there = the single-table trial). G switches a battle to the 2D table.
'use strict'; // keeps this page's helpers from leaking over the game's globals (paintForest did)
{
  // ============ the real game, headless: the current 2D rules (js/, not stable/) ============
  { const rs = PinTable.prototype.resize; PinTable.prototype.resize = function () { rs.call(this); if (window.PIXEL_ON !== false) this.lean = false; }; } // the hidden game never needs the 2D tilted view
  // Full game (default): the 2D title, map, shop, rewards and battle HUD run as normal; only the table is redrawn in pixels on top.
  // ?sandbox = the old single-table trial (N cycles lands, Play again).
  const SANDBOX = /sandbox/.test(location.search); if (SANDBOX) document.body.classList.add('sandbox');
  if (SANDBOX) startRun('bruiser');
  const ZONE_KEYS = Object.keys(ZONES), zq = new URLSearchParams(location.search).get('zone');
  let node = { type: 'table', zone: ZONES[zq] ? zq : 'arcade', layout: 'classic', floor: 3, act: 2, allRamps: true, target: 20000, skill: 'power',
    chapters: [{ kind: 'enemy', n: 6, label: 'Slay 6 goblins', icon: '⚔' }] };
  let game, over = false;
  const hidden = document.createElement('div'); hidden.style.cssText = 'position:fixed;left:-9999px;width:480px;height:840px';
  const flat = document.createElement('canvas'); hidden.appendChild(flat); document.body.appendChild(hidden);
  if (!SANDBOX) {
    const st = PinTable.prototype.start, sp = PinTable.prototype.stop;
    PinTable.prototype.start = function (canvas, hud) { st.call(this, canvas, hud); if (hud === null) return; // the hidden sandbox table
      game = this; node = this.node; setLand(node.zone); window.GAME = this; over = false; resetTorches(); applyLook(); };
    PinTable.prototype.stop = function () { sp.call(this); if (this === game) { game = null; scr.style.display = 'none'; lookBtn.style.display = 'none'; } };
    // G (or the button) switches the battle between the 2D table and the pixel table, mid-ball; the choice is remembered
    window.PIXEL_ON = localStorage.getItem('dc-look') !== '2d';
    var lookBtn = document.createElement('button'); lookBtn.className = 'lookbtn'; lookBtn.style.display = 'none'; document.body.appendChild(lookBtn);
    var applyLook = () => { if (!game) return; const on = window.PIXEL_ON; game.cv.style.visibility = on ? 'hidden' : ''; scr.style.display = on ? '' : 'none';
      lookBtn.style.display = ''; lookBtn.textContent = on ? '🎨 2D view (G)' : '👾 Pixel view (G)'; game.resize(); fit(); };
    var toggleLook = () => { window.PIXEL_ON = !window.PIXEL_ON; localStorage.setItem('dc-look', window.PIXEL_ON ? 'pixel' : '2d'); applyLook(); };
    lookBtn.onclick = e => { toggleLook(); lookBtn.blur(); };
    addEventListener('keydown', e => { if (e.code === 'KeyG' && game) toggleLook(); });
  }
  function newGame() { if (game) game.stop(); RUN.hp = RUN.maxHp; RUN.stats.balls = 6; over = false;
    game = new PinTable(RUN, node, () => { over = true; showAgain(); }); game.start(flat, null); window.GAME = game; setLand(node.zone); resetTorches(); }

  // ============ sizes: floor is game units x0.5, drawn top-down; the screen is that floor projected ============
  const K = 0.5, HUD = 30, BACK = 58, FW = TW * K, FH = TH * K, PW = FW;
  let theme = 'castle', slant = true;
  const userTile = new Image(); userTile.onload = () => { bg = null; }; userTile.src = (location.pathname.includes('/proto/') ? '' : 'proto/') + 'castle-tile.png'; // drop your own tile here
  const scr = document.getElementById('scr'), SX = scr.getContext('2d');
  const FL = document.createElement('canvas'); FL.width = FW; FL.height = FH; const FX = FL.getContext('2d');
  let X = SX;

  // projection: scale shrinks toward the far (top) end; rows compress by scale^2, like a real tilted plane.
  // One row of floor pixels maps to one row of screen pixels at most, so pixels never get bigger than 1:1 = no blurry stretch.
  let TOP, ROWS, SH, YT, VR;
  const KZ = 0.42, CZ = 0.95;
  const sc = v => slant ? 1 / (1 + KZ * (FH - v) / FH) : 1;
  function buildProj() {
    TOP = HUD + (slant ? BACK : 0); YT = new Float32Array(FH + 1); let y = 0;
    for (let v = 0; v <= FH; v++) { YT[v] = y; const s = sc(v); y += slant ? CZ * s * s : 1; }
    ROWS = Math.round(YT[FH]); VR = new Float32Array(ROWS); let v = 0;
    for (let r = 0; r < ROWS; r++) { while (v < FH && YT[v + 1] < r + 0.5) v++; VR[r] = v; }
    SH = TOP + ROWS + 2; scr.width = PW; scr.height = SH; SX.imageSmoothingEnabled = false; fit();
  }
  const pr = (gx, gy) => { const v = Math.max(0, Math.min(FH, gy * K)), i = v | 0, f = v - i, y = YT[i] + (YT[Math.min(FH, i + 1)] - YT[i]) * f, s = sc(v);
    return { x: PW / 2 + (gx * K - PW / 2) * s, y: TOP + y, s }; };
  function project(src, ratio) { // draw a top-down floor-space canvas onto the screen, one row at a time, nearest-neighbour
    for (let r = 0; r < ROWS; r++) { const v = VR[r], s = sc(v), w = Math.round(PW * s), x0 = Math.round((PW - w) / 2);
      SX.drawImage(src, 0, Math.floor(v * ratio), src.width, 1, x0, TOP + r, w, 1); } }
  // whole-number scale when it nearly fills the screen, otherwise fill it (aim counts DOWN from windup, see monster())
  function fit() { const wrap = !SANDBOX && game && game.cv && game.cv.parentElement;
    if (wrap) { const b = wrap.getBoundingClientRect(), s = Math.min(b.width / PW, b.height / SH); scr.style.width = PW * s + 'px'; scr.style.height = SH * s + 'px';
      scr.style.left = (b.left + (b.width - PW * s) / 2 | 0) + 'px'; scr.style.top = (b.top + (b.height - SH * s) / 2 | 0) + 'px'; return; }
    const raw = Math.min(innerWidth / PW, innerHeight / SH), s = Math.max(1, Math.floor(raw) / raw > 0.9 ? Math.floor(raw) : raw); scr.style.width = PW * s + 'px'; scr.style.height = SH * s + 'px';
    scr.style.left = ((innerWidth - PW * s) / 2 | 0) + 'px'; scr.style.top = ((innerHeight - SH * s) / 2 | 0) + 'px'; }
  addEventListener('resize', fit);
  addEventListener('keydown', e => { if (e.code === 'KeyT') { slant = !slant; buildProj(); } if (e.code === 'KeyV') { theme = theme === 'castle' ? 'forest' : 'castle'; bg = null; } if (e.code === 'KeyL') lighting = !lighting;
    if (e.code === 'KeyN' && SANDBOX) { node.zone = ZONE_KEYS[(ZONE_KEYS.indexOf(node.zone) + 1) % ZONE_KEYS.length]; newGame(); game.banner && game.banner(ZONES[node.zone].name); } });

  const P = { ink: '#120c1c', void: '#07050c',
    moss: ['#14201f', '#1b2c25', '#24402c', '#305634', '#43703a', '#6a9240'], grass: ['#2c4a2c', '#4d7a34', '#8ab44a', '#c8dc6a'],
    bark: ['#1f1418', '#3a2420', '#5c3826', '#82552e', '#a87a42'], stone: ['#2a2838', '#4a4658', '#77728a', '#a8a2b8'],
    cap: ['#4a0f22', '#8c1a2a', '#c8352e', '#f0604a'], dot: '#f0e4c8', gold: ['#5a3a14', '#a0661c', '#e8b04a', '#fff0a0'],
    gem: ['#1a2a5a', '#2e5ab0', '#5aa8f0', '#c0f0ff'], blood: ['#3a0612', '#7a0e1c', '#c01c28'], bone: '#e8dcc0', fly: '#f8f0a0' };
  // ---- per-land look: which renderer (castle hall or open ground) and its colours. floor = 6 dark-to-light tones ----
  const LANDS = {
    arcade:  { style: 'forest' },
    swamp:   { style: 'forest', floor: ['#10140e', '#182018', '#22301e', '#2e3c22', '#3c4a28', '#566030'], specks: ['#3a4a24', '#4a5a2c', '#6a7a3a', '#9aa050'], flowers: ['#c8d06a', '#8ab4a0', '#d0c080'], sky: '#0c140e', trunk: ['#1a1410', '#2c2218', '#3e3020'], leaf: ['#1c2a18', '#2a3a20'], amb: '#5a6470' },
    jungle:  { style: 'forest', floor: ['#0a1a10', '#10281a', '#163c22', '#1e522a', '#2a6c30', '#4a8c38'], specks: ['#2a6a2a', '#3a8a34', '#6ab84a', '#b0e070'], flowers: ['#f06aa8', '#f0a030', '#c070f0'], sky: '#08180c', trunk: ['#1a120c', '#30201a', '#4a3220'], leaf: ['#14401e', '#1e5a28'], amb: '#5a7a6a' },
    lava:    { style: 'forest', floor: ['#0c0606', '#160a08', '#22100c', '#2e1610', '#3c1c14', '#4a2418'], specks: ['#5a2010', '#8a3010', '#c85018', '#f0a040'], flowers: ['#f06020', '#f0c040', '#ff8030'], sky: '#1a0604', trunk: ['#0c0606', '#1a0c08', '#2a120c'], leaf: ['#2a0e08', '#3a1408'], amb: '#8a5048', cracks: '#c84a14' },
    desert:  { style: 'forest', floor: ['#5a3c1e', '#7a5428', '#9a6c34', '#b88a44', '#d4a85a', '#e8c478'], specks: ['#8a6430', '#a07840', '#c8a060', '#f0d898'], flowers: ['#d8c070', '#a0a050', '#e89050'], sky: '#3a2410', trunk: ['#3a2a10', '#5a4018', '#4a7030'], leaf: ['#4a6a2a', '#5a7a30'], amb: '#b09070' },
    mountain:{ style: 'forest', floor: ['#16181e', '#22252c', '#2e323a', '#3c4048', '#4c515a', '#646a74'], specks: ['#3a3e46', '#50555e', '#7a808a', '#a8aeb8'], flowers: ['#c8c8d8', '#8a9aa8', '#e8d070'], sky: '#12151c', trunk: ['#22252c', '#363a42', '#4a4e58'], leaf: ['#2a2e36', '#363a44'], amb: '#6a7088' },
    snow:    { style: 'forest', floor: ['#5a6c84', '#7488a0', '#90a4bc', '#acc0d4', '#c8d8e8', '#e4eef8'], specks: ['#8aa0b8', '#a8bcd0', '#d0e0f0', '#ffffff'], flowers: ['#ffffff', '#c0e8ff', '#e0f0ff'], sky: '#1a2434', trunk: ['#1a2230', '#2a3444', '#3a4658'], leaf: ['#d0dcec', '#a8b8cc'], amb: '#8898c0' },
    ruins:   { style: 'forest', floor: ['#2a2418', '#3a3220', '#4a4028', '#5c5032', '#6e6040', '#8a7a52'], specks: ['#4a4030', '#6a5c40', '#8a7a58', '#b0a078'], flowers: ['#5ad0b0', '#c8b070', '#8ab060'], sky: '#14120c', trunk: ['#3a3424', '#5a5038', '#6e6448'], leaf: ['#2a3a20', '#34481e'], amb: '#7a7060' },
    village: { style: 'castle' },
    court:   { style: 'castle' },
  };
  let LAND = LANDS.arcade;
  function setLand(zone) { LAND = LANDS[zone] || LANDS.arcade; theme = LAND.style; bg = null; }
  // castle: few values, calm. Cool blue-grey stone; colour comes from the light, not the floor.
  const CP = { stone: ['#17182a', '#1f2236', '#272b42', '#30354e'], mortar: '#0e0e1a', carpet: ['#3a0c1c', '#5a1424', '#7a1c2c'], trim: ['#6a4a18', '#c89a34'],
    wall: ['#1a1a2c', '#2a2c44', '#3c4060', '#565a7e'] };

  // ---- primitives: whole pixels only ----
  const R = (x, y, w, h, c) => { X.fillStyle = c; X.fillRect(Math.round(x), Math.round(y), w | 0, h | 0); };
  const dot = (x, y, c) => R(x, y, 1, 1, c);
  const disc = (cx, cy, r, c) => { X.fillStyle = c; cx = Math.round(cx); cy = Math.round(cy); r = Math.max(0, r | 0); for (let y = -r; y <= r; y++) { const w = Math.round(Math.sqrt(Math.max(0, r * r - y * y) + r * 0.3)); X.fillRect(cx - w, cy + y, w * 2 + 1, 1); } };
  const oval = (cx, cy, rx, ry, c) => { X.fillStyle = c; cx = Math.round(cx); cy = Math.round(cy); for (let y = -ry; y <= ry; y++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y / (ry + 0.5)) ** 2))); X.fillRect(cx - w, cy + y, w * 2 + 1, 1); } };
  const line = (x0, y0, x1, y1, c, th = 1) => { x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy; X.fillStyle = c; const o = (th - 1) >> 1;
    for (;;) { X.fillRect(x0 - o, y0 - o, th, th); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } } };
  let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const dith = (x, y, t) => t * 16 > BAYER[(y & 3) * 4 + (x & 3)];

  // ============ floor art (top-down, painted once) ============
  let bg = null; const ROSE = { x: 120, y: 140 };
  function paintCastle() {
    bg = document.createElement('canvas'); bg.width = FW; bg.height = FH; const save = X; X = bg.getContext('2d'); sd = 23;
    if (userTile.complete && userTile.naturalWidth) { X.imageSmoothingEnabled = false; X.fillStyle = X.createPattern(userTile, 'repeat'); X.fillRect(0, 0, FW, FH); }
    else { // big quiet slabs: one flat tone each, a 1px bevel, nothing else
      R(0, 0, FW, FH, CP.mortar);
      for (let row = 0, y = 0; y < FH; row++) { const rh = 22; let x = row % 2 ? -16 : 0;
        while (x < FW) { const w = 32, b = 1 + (rnd() * 2 | 0); R(x + 1, y + 1, w - 1, rh - 1, CP.stone[b]); R(x + 1, y + 1, w - 1, 1, CP.stone[b + 1]); R(x + 1, y + rh - 1, w - 1, 1, CP.stone[b - 1]); x += w; }
        y += rh; }
    }
    // carpet runner: plain, with a gold border
    const cx = FW / 2 - 8, cw = 34;
    R(cx - cw / 2, 0, cw, FH, CP.trim[0]); R(cx - cw / 2 + 2, 0, cw - 4, FH, CP.carpet[1]);
    for (let y = 0; y < FH; y += 2) for (let x = cx - cw / 2 + 2; x < cx + cw / 2 - 2; x++) if (dith(x, y, 0.1)) dot(x, y, CP.carpet[0]);
    for (let y = 6; y < FH; y += 24) { dot(cx, y, CP.carpet[2]); dot(cx - 1, y + 1, CP.carpet[2]); dot(cx + 1, y + 1, CP.carpet[2]); dot(cx, y + 2, CP.carpet[2]); }
    // the one focal piece: a mosaic rosette under the bumpers
    const bs = game.circles.filter(c => c.kind === 'bumper'); ROSE.x = bs.reduce((a, c) => a + c.x, 0) / bs.length * K; ROSE.y = bs.reduce((a, c) => a + c.y, 0) / bs.length * K;
    disc(ROSE.x, ROSE.y, 42, CP.mortar); disc(ROSE.x, ROSE.y, 40, '#2a2244'); disc(ROSE.x, ROSE.y, 36, CP.trim[0]); disc(ROSE.x, ROSE.y, 34, '#1c2a5a'); disc(ROSE.x, ROSE.y, 22, '#3a1a3a'); disc(ROSE.x, ROSE.y, 8, CP.trim[1]);
    for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; line(ROSE.x + Math.cos(a) * 10, ROSE.y + Math.sin(a) * 10, ROSE.x + Math.cos(a) * 34, ROSE.y + Math.sin(a) * 34, CP.trim[0], 1); }
    X = save;
  }
  function pixForest() {
    bg = document.createElement('canvas'); bg.width = FW; bg.height = FH; const B = bg.getContext('2d'), save = X; sd = 11;
    const img = B.createImageData(FW, FH), d = img.data, hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)], M = (LAND.floor || P.moss).map(hex);
    const N = (x, y, s) => { const f = (a, b) => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); };
      const ix = Math.floor(x / s), iy = Math.floor(y / s), fx = x / s - ix, fy = y / s - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
      return (f(ix, iy) * (1 - u) + f(ix + 1, iy) * u) * (1 - v) + (f(ix, iy + 1) * (1 - u) + f(ix + 1, iy + 1) * u) * v; };
    for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) { let t = N(x, y, 22) * 0.6 + N(x + 50, y, 7) * 0.4; t = t * 0.75 + 0.35 * Math.max(0, 1 - Math.hypot((x - 130) / 140, (y - 150) / 190));
      let lv = t * 5, i = Math.floor(lv); if (dith(x, y, lv - i)) i++; i = Math.max(0, Math.min(5, i)); const c = M[i], k = (y * FW + x) * 4; d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 255; }
    B.putImageData(img, 0, 0); X = B;
    for (let i = 0; i < 200; i++) { const x = rnd() * FW | 0, y = rnd() * FH | 0, SP = LAND.specks || P.grass, gg = SP[(rnd() * 3) | 0]; dot(x, y, gg); dot(x - 1, y + 1, gg); dot(x + 1, y - 1, SP[3]); }
    for (let i = 0; i < 18; i++) { const x = rnd() * FW | 0, y = rnd() * FH | 0, c = (LAND.flowers || ['#e8d06a', '#e87aa8', '#c8b8ff'])[(rnd() * 3) | 0]; dot(x, y - 1, c); dot(x - 1, y, c); dot(x + 1, y, c); dot(x, y + 1, c); dot(x, y, P.gold[2]); }
    if (LAND.cracks) for (let i = 0; i < 14; i++) { let x = rnd() * FW, y = rnd() * FH, a = rnd() * 6.283; // glowing seams in the basalt
      for (let k = 0; k < 18; k++) { const nx = x + Math.cos(a) * 3, ny = y + Math.sin(a) * 3; line(x, y, nx, ny, LAND.cracks); x = nx; y = ny; a += (rnd() - 0.5) * 1.2; } }
    X = save;
  }
  const paintBg = () => theme === 'castle' ? paintCastle() : pixForest();

  // ============ back wall (screen space, above the far edge of the table) ============
  function backWall(t) {
    const far = pr(0, 0), farR = pr(TW, 0), x0 = Math.round(far.x) - 6, x1 = Math.round(farR.x) + 6, yb = Math.round(far.y), yt = HUD;
    if (theme === 'forest') { const TK = LAND.trunk || P.bark, LF = LAND.leaf || ['#1c3a24', '#2a4a2a']; R(x0, yt, x1 - x0, yb - yt, LAND.sky || '#0e1a14'); for (let i = 0; i < 7; i++) { const tx = x0 + 8 + i * ((x1 - x0 - 16) / 6); R(tx - 3, yt, 7, yb - yt, P.ink); R(tx - 2, yt, 5, yb - yt, TK[1]); R(tx - 2, yt, 1, yb - yt, TK[2]); }
      for (let i = 0; i < 40; i++) { sd = i * 97 + 3; oval(x0 + rnd() * (x1 - x0), yt + rnd() * 26, 6 + rnd() * 6, 4, i % 3 ? LF[0] : LF[1]); } return; }
    R(x0, yt, x1 - x0, yb - yt, CP.wall[1]);
    for (let y = yt, row = 0; y < yb; y += 8, row++) { R(x0, y, x1 - x0, 1, CP.wall[0]); for (let x = x0 + (row % 2 ? 9 : 0); x < x1; x += 18) R(x, y, 1, 8, CP.wall[0]); }
    R(x0, yb - 3, x1 - x0, 3, CP.wall[0]); R(x0, yt, x1 - x0, 2, P.ink);
    // two tall stained-glass windows: the colour source for the whole room
    for (const wx of [x0 + (x1 - x0) * 0.3, x0 + (x1 - x0) * 0.7]) { const ww = 9, top = yt + 6, bot = yb - 8, cx = Math.round(wx);
      oval(cx, top + ww, ww + 2, ww + 2, P.ink); R(cx - ww - 2, top + ww, ww * 2 + 5, bot - top - ww + 2, P.ink);
      const panes = ['#c02838', '#2a58c8', '#e8b030', '#7a38c0'];
      for (let y = top; y < bot; y++) for (let x = cx - ww; x <= cx + ww; x++) { const dy = y - (top + ww); if (dy < 0 && (x - cx) ** 2 + dy * dy > ww * ww) continue;
        const lead = (x - cx) % 5 === 0 || (y - top) % 6 === 0; const k = (((x - cx + 20) / 5 | 0) + ((y - top) / 6 | 0)) % 4;
        const glow = 0.75 + 0.25 * Math.sin(t * 1.3 + k + cx); dot(x, y, lead ? '#140c1c' : panes[k]); if (!lead && glow > 0.95) dot(x, y, '#fff0d0'); }
      R(cx - ww - 3, bot, ww * 2 + 7, 2, CP.wall[3]); }
    // banners between the windows sway in the draught
    for (const [bx, c] of [[x0 + (x1 - x0) * 0.08, '#8a1a2a'], [x0 + (x1 - x0) * 0.5, '#1a3a8a'], [x0 + (x1 - x0) * 0.92, '#8a1a2a']]) {
      const x = Math.round(bx); R(x - 5, yt + 3, 11, 2, CP.trim[1]);
      for (let r = 0; r < 30; r++) { const off = Math.round(Math.sin(t * 2 + r * 0.22 + x) * (r / 30) * 2), w = r > 25 ? Math.max(1, 6 - Math.abs(r - 27) * 2) : 7;
        R(x - 4 + off - 1, yt + 5 + r, w + 2, 1, P.ink); R(x - 4 + off, yt + 5 + r, w, 1, r % 10 === 6 ? CP.trim[1] : c); } }
  }

  // ============ upright pieces, drawn in screen space at projected points ============
  const WALLPAL = { castle: { wall: [CP.wall[1], CP.wall[3], CP.wall[2]], sling: ['#3a3848', '#7a7890', '#ffe080'], seal: ['#3a3848', '#7a7890', '#ffe080'], gate: ['#3a3848', '#8a88a0'] },
    forest: { wall: [P.bark[1], P.bark[3], P.bark[2]], sling: [P.grass[0], P.grass[1], P.grass[3]], seal: [P.grass[0], P.grass[1], P.grass[3]], gate: [P.stone[1], P.stone[2]] } };
  const HEIGHT = { wall: 7, sling: 5, seal: 4, drop: 6, standup: 6, gate: 3, backboard: 6 };
  function wall3(w) { // an extruded segment: ink base, face, ink-rimmed lit top
    const a = pr(w.ax, w.ay), b = pr(w.bx, w.by), h = Math.max(2, Math.round((HEIGHT[w.kind] || 6) * (a.s + b.s) / 2)), lit = (w.flash || 0) > 0;
    let pal = (WALLPAL[theme][w.kind] || WALLPAL[theme].wall).slice();
    if (w.kind === 'drop') pal = [P.gold[0], P.gold[2], P.gold[3]]; if (w.kind === 'standup') pal = ['#3a1a6a', '#8a5ad0', '#d0b0ff'];
    line(a.x, a.y, b.x, b.y, P.ink, 3);
    for (let k = 0; k < h; k++) line(a.x, a.y - k, b.x, b.y - k, pal[0], 2);
    line(a.x, a.y - h, b.x, b.y - h, P.ink, 4); line(a.x, a.y - h, b.x, b.y - h, lit && pal[2] ? pal[2] : pal[1], 2);
    if (theme === 'castle' && w.kind === 'wall') { const L = Math.hypot(b.x - a.x, b.y - a.y); for (let i = 6; i < L; i += 9) { const t = i / L; R(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - h + 2, 1, h - 2, CP.wall[0]); } }
  }
  function brazier(x, y, r, f, t) { // iron fire bowl on a short stand; the flame roars when hit
    x = Math.round(x); y = Math.round(y); const sq = f > 0 ? 1 : 0, top = y - 7;
    oval(x, y, r, Math.max(1, r / 3 | 0), 'rgba(0,0,0,.45)');
    R(x - 2, top + 2, 5, 6, P.ink); R(x - 1, top + 2, 3, 5, '#3a3848');
    oval(x, top + sq, r + 1, Math.max(2, r / 2 | 0) + 1, P.ink); oval(x, top + sq, r, Math.max(2, r / 2 | 0), '#4a4858'); oval(x, top - 1 + sq, r - 2, Math.max(1, r / 3 | 0), '#2a1810');
    R(x - r + 1, top + sq, 2, 1, '#9a98b0');
    const big = f > 0 ? 2 : 1, fl = Math.floor(t * 12), n = Math.max(4, r);
    for (let i = 0; i < n; i++) { const fx = x - (n >> 1) + i + ((fl + i) % 3 === 0 ? 1 : 0), hgt = Math.max(1, Math.round((3 + ((fl * 7 + i * 13) % 4)) * big) - Math.abs(i - n / 2) | 0);
      for (let k = 0; k < hgt; k++) dot(fx, top - 2 - k + sq, k < hgt * 0.35 ? '#fff0a0' : k < hgt * 0.7 ? '#ffa030' : '#d04018'); }
  }
  function mushroom(x, y, r, f) {
    x = Math.round(x); y = Math.round(y); const sq = f > 0 ? 1 : 0, top = y - 6;
    oval(x, y, r, Math.max(1, r / 3 | 0), 'rgba(0,0,0,.45)');
    R(x - 3, top, 7, 7, P.ink); R(x - 2, top, 5, 6, P.bone); R(x - 2, top + 3, 2, 3, '#b8a888');
    oval(x, top + sq, r + 1, (r * 0.7 | 0) + 1, P.ink); oval(x, top + sq, r, r * 0.7 | 0, f > 0 ? P.cap[3] : P.cap[1]);
    oval(x - 1, top - 1 + sq, r - 2, (r * 0.5 | 0), f > 0 ? '#ffb080' : P.cap[2]);
    for (const [a, b] of [[-3, -2], [3, -1], [0, -3]]) if (Math.abs(a) < r) R(x + a, top + b + sq, 2, 1, P.dot);
  }
  function flipper3(f, g) {
    const a = pr(f.px, f.py), b = pr(f.px + f.side * Math.cos(f.a) * g.flen(f), f.py + Math.sin(f.a) * g.flen(f)), h = 3;
    line(a.x, a.y, b.x, b.y, P.ink, 5); for (let k = 0; k < h; k++) line(a.x, a.y - k, b.x, b.y - k, P.bark[2], 3);
    line(a.x, a.y - h, b.x, b.y - h, P.ink, 5); line(a.x, a.y - h, b.x, b.y - h, P.bark[4], 3);
    disc(a.x, a.y - h, 3, P.ink); disc(a.x, a.y - h, 2, P.gold[2]); dot(a.x - 1, a.y - h - 1, P.gold[3]);
    if (f.shrinkT > g.time) { const n = 6; for (let k = 0; k <= n; k++) if ((k + Math.floor(g.time * 10)) % 2) dot(Math.round(a.x + (b.x - a.x) * k / n), Math.round(a.y - h - 2 + (b.y - a.y) * k / n), '#7dff6a'); } // shrunk: green sparkles over it
    if (f.stunT > g.time) { const n = 9; for (let k = 0; k <= n; k++) { const x = Math.round(a.x + (b.x - a.x) * k / n), y = Math.round(a.y - h + (b.y - a.y) * k / n); if ((k + Math.floor(g.time * 12)) % 3) dot(x, y - 1 + ((k * 7 + Math.floor(g.time * 20)) % 3), '#d8a0ff'); } } // hexed: purple crackle along it
  }
  const KIND = { goblin: ['#2e5a24', '#5a9a3a', '#a8d860'], toad: ['#3a4a1a', '#7a8a2a', '#c8c860'], imp: ['#5a1020', '#b02a30', '#f07050'],
    scorpion: ['#5a3010', '#b06a20', '#f0b040'], troll: ['#2a3448', '#5a6a88', '#a0b0c8'] };
  const WITCH = { shrink: { robe: ['#1e1434', '#3a2a5a', '#5a4488'], hat: '#4a3a7a', band: '#7dff6a', skin: ['#4f8a3a', '#8fce6a'], glow: ['#1f9a2a', '#7dff6a', '#eaffd8'], hair: '#cfc6e0' },
    wither: { robe: ['#380a12', '#6a1420', '#9a2a34'], hat: '#5a1420', band: '#e8c24a', skin: ['#a89c84', '#e8e0cc'], glow: ['#7a8a1a', '#d8f05a', '#fcffd8'], hair: '#f4f0e6' } };
  function witch(p, e, t) { // a floating crone: bell robe with a rippling hem, hooked nose, pointed hat with a flopping tip, glowing wand
    const L = WITCH[e.wither ? 'wither' : 'shrink'], s = Math.max(4, Math.round(e.r * K * 0.95 * p.s)), x0 = Math.round(p.x), feet = Math.round(p.y), fx = e.dir < 0 ? -1 : 1;
    const wind = e.state === 'aim' && e.windup ? Math.max(0, Math.min(1, 1 - e.aim / e.windup)) : 0, jit = wind > 0.75 ? ((Math.floor(t * 30) & 1) ? 1 : -1) : 0;
    const fl = e.flash > 0, frz = e.frozen > 0, robe = fl ? ['#fff', '#fff', '#fff'] : frz ? ['#2a4a7a', '#6aa8e0', '#d0f0ff'] : L.robe, skin = fl ? ['#fff', '#fff'] : frz ? ['#6aa8e0', '#d0f0ff'] : L.skin;
    oval(x0, feet, Math.max(2, s - 1), Math.max(1, s / 4 | 0), 'rgba(0,0,0,.35)'); // shadow on the floor, she hovers above it
    const xx = x0 + jit, bot = feet - 3, top = bot - Math.round(s * 1.5), hr = Math.max(2, Math.round(s * 0.45)), hy = top - hr + 1;
    for (let y = top; y <= bot; y++) { const k = (y - top) / Math.max(1, bot - top), w = Math.max(1, Math.round(1 + k * s * 0.9)); // robe rows, widening to the hem
      R(xx - w - 1, y, w * 2 + 3, 1, P.ink); R(xx - w, y, w * 2 + 1, 1, robe[1]); R(xx - w, y, Math.max(1, w * 0.6 | 0), 1, robe[0]); if (k < 0.5) dot(xx + fx * Math.round(w * 0.5), y, robe[2]); }
    { const w = Math.round(1 + s * 0.9); for (let x = -w; x <= w; x++) if (((x + Math.floor(t * 8)) & 3) === 0) dot(xx + x, bot + 1, robe[0]); } // ragged hem flickers
    dot(xx + fx, top + 2, L.band); // brooch
    for (let i = 0; i < 3; i++) dot(xx - fx * (hr + 1 + i), hy + i + ((Math.floor(t * 6) + i) & 1), L.hair); // hair trailing back
    disc(xx, hy, hr, P.ink); disc(xx, hy, hr - 1, skin[1]); R(xx - fx * (hr - 1), hy, 1, hr - 1, skin[0]);
    R(fx > 0 ? xx + hr : xx - hr - 1, hy, 2, 1, skin[1]); dot(xx + fx * (hr + 2), hy + 1, skin[1]); dot(xx + fx * (hr + 2), hy + 2, P.ink); // hooked nose
    dot(xx + fx * Math.max(1, hr - 2), hy - 1, wind > 0.5 ? '#ff3030' : wind > 0 ? L.glow[1] : '#fff8d0'); // eye
    { const by = hy - hr, bw = hr + 2, flop = (Math.floor(t * 4) & 1) + (e.state === 'run' ? 1 : 0); R(xx - bw, by, bw * 2 + 1, 1, P.ink); R(xx - bw + 1, by - 1, bw * 2 - 1, 1, L.hat); dot(xx - bw + 2, by - 1, L.band); dot(xx + bw - 2, by - 1, L.band);
      const ch = Math.max(3, Math.round(s * 0.9)); for (let j = 1; j <= ch; j++) { const w = Math.max(0, Math.round((hr - 0) * (1 - j / ch))), off = -fx * Math.round((j / ch) ** 2 * (2 + flop)); R(xx + off - w - 1, by - 1 - j, w * 2 + 3, 1, P.ink); if (w > 0 || j < ch) R(xx + off - w, by - 1 - j, w * 2 + 1, 1, L.hat); } }
    { const sx = xx + fx * (Math.round(s * 0.5) + 1), sy = top + 2; // wand: low and forward, or held overhead while casting with sparks circling the tip
      if (wind > 0) { const wx = sx - fx, tipY = hy - hr - 3 - Math.round(wind * 2); R(wx, tipY, 1, sy - tipY, '#6a4423'); disc(wx, tipY - 1, 1 + (wind > 0.6 ? 1 : 0), L.glow[1]); dot(wx, tipY - 1, L.glow[2]);
        for (let i = 0; i < 3; i++) { const a = t * (6 + 10 * wind) + i * 2.09, d = 2 + Math.round(wind * 2); dot(wx + Math.round(Math.cos(a) * d), tipY - 1 + Math.round(Math.sin(a) * d), i & 1 ? '#fff' : L.glow[1]); } }
      else { R(sx, sy, 1, 1, skin[1]); dot(sx + fx, sy + 1, '#6a4423'); dot(sx + fx * 2, sy + 2, '#6a4423'); dot(sx + fx * 3, sy + 3, (Math.floor(t * 3) & 1) ? L.glow[1] : L.glow[0]); } }
    if (SETTINGS.hpBars && e.hp < e.maxHp) { const yb = hy - hr - Math.round(s * 0.9) - 9; R(xx - s - 1, yb, s * 2 + 2, 4, P.ink); R(xx - s, yb + 1, Math.max(1, Math.round(s * 2 * e.hp / e.maxHp)), 2, '#ff4d6d'); }
  }
  function monster(p, e, kind, t) { // stands on its projected foot point
    if (e.witch) return witch(p, e, t);
    const C = KIND[kind] || KIND.goblin, s = Math.max(4, Math.round(e.r * K * 0.95 * p.s)), x0 = Math.round(p.x), feet = Math.round(p.y);
    const wind = e.state === 'aim' && e.windup ? Math.max(0, Math.min(1, 1 - e.aim / e.windup)) : 0, step = e.state === 'run' ? (Math.floor(t * 8) & 1) : 0;
    const jit = wind > 0.7 ? ((Math.floor(t * 30) & 1) ? 1 : -1) : 0, fx = e.dir < 0 ? -1 : 1, xx = x0 + jit, y = feet - s - 2 - (step ? 1 : 0) + Math.round(wind * 2);
    const fl = e.flash > 0, frz = e.frozen > 0, body = fl ? ['#fff', '#fff', '#fff'] : frz ? ['#2a4a7a', '#6aa8e0', '#d0f0ff'] : C;
    oval(x0, feet, s, Math.max(1, s / 3 | 0), 'rgba(0,0,0,.45)');
    R(xx - s + 1 + (step ? 1 : 0), y + s - 2, 2, feet - (y + s - 2), P.ink); R(xx + s - 3 - (step ? 1 : 0), y + s - 2, 2, feet - (y + s - 2), P.ink);
    disc(xx, y, s, P.ink); disc(xx, y, s - 1, body[1]); disc(xx - fx, y - 1, Math.max(1, s - 3), body[2]); R(xx - s + 1, y + s - 3, s * 2 - 2, 1, body[0]);
    if (kind === 'goblin' || kind === 'imp') { R(xx - s - 1, y - 2, 2, 2, body[1]); R(xx + s, y - 2, 2, 2, body[1]); dot(xx - s - 2, y - 3, P.ink); dot(xx + s + 1, y - 3, P.ink); }
    if (kind === 'imp') { dot(xx - 2, y - s, P.bone); dot(xx + 2, y - s, P.bone); }
    const eye = wind > 0.3 ? '#ff2020' : '#fff8d0'; R(xx + fx - 1, y - 2, 2, 2, eye); R(xx + fx * 3, y - 2, 2, 2, eye);
    if (wind > 0) { R(xx - fx * (s + 1), y - s - 2 - Math.round(wind * 2), 2, 4, body[1]); R(xx - fx * (s + 1), y - s - 4 - Math.round(wind * 2), 3, 3, P.stone[2]); }
    if (SETTINGS.hpBars && e.hp < e.maxHp) { R(xx - s - 1, y - s - 7, s * 2 + 2, 4, P.ink); R(xx - s, y - s - 6, Math.max(1, Math.round(s * 2 * e.hp / e.maxHp)), 2, '#ff4d6d'); }
  }

  const kindOf = k => ({ lizard: 'goblin', bandit: 'goblin', skeleton: 'goblin', golem: 'troll', yeti: 'troll' })[k] || k;
  // ============ hazard patches (mud, sand, ice, lava, thicket): a lumpy pixel pool, painted once per patch, animated on top ============
  const HZ = { mud: ['#1a0e06', '#3a2410', '#5a3a1a', '#7a5428'], sand: ['#4a3818', '#8a6a34', '#c0a050', '#e8d088'], ice: ['#16304a', '#3a78b0', '#86c4ec', '#dcf6ff'],
    lava: ['#2a0804', '#8a1c0c', '#e05418', '#ffd060'], thicket: ['#0e180a', '#22401a', '#3e6e26', '#7aa840'] };
  function hazardPix(h, kind) { // cached top-down sprite, floor pixels
    if (h.pix && h.pixKind === kind) return h.pix;
    const C = HZ[kind] || HZ.mud, r = Math.round(h.r * K), n = r * 2 + 3, cv = document.createElement('canvas'); cv.width = cv.height = n; const save = X; X = cv.getContext('2d');
    const seed = h.x * 0.13 + h.y * 0.07, rr = a => r * (0.86 + 0.09 * Math.sin(3 * a + seed) + 0.06 * Math.sin(5 * a + seed * 2));
    for (let y = -r - 1; y <= r + 1; y++) for (let x = -r - 1; x <= r + 1; x++) { const a = Math.atan2(y / 0.85, x), d = Math.hypot(x, y / 0.85), e = rr(a);
      if (d > e + 0.5) continue; const px = x + r + 1, py = y + r + 1;
      if (d > e - 0.7) { dot(px, py, P.ink); continue; }
      const lv = (1 - d / e) * 2.2 + (y < 0 && x < 0 ? 0.35 : 0), i = Math.floor(lv); dot(px, py, C[Math.min(3, Math.max(1, (dith(px, py, lv - i) ? i + 1 : i)))]); }
    X = save; h.pix = cv; h.pixKind = kind; return cv;
  }
  function hazardAnim(h, kind, t) { // bubbles in mud and lava, glints on ice, drifting grains on sand
    const C = HZ[kind] || HZ.mud, r = h.r * K;
    for (let i = 0; i < 4; i++) { sd = Math.floor(h.x * 31 + h.y * 17 + i * 101); const ox = (rnd() - 0.5) * r * 1.1, oy = (rnd() - 0.5) * r * 0.8, ph = (t * (kind === 'lava' ? 0.9 : 0.6) + rnd() + (h.phase || 0)) % 1, x = h.x * K + ox, y = h.y * K + oy;
      if (kind === 'mud' || kind === 'lava') { if (ph < 0.8) { const b = Math.round(ph * 2.5); if (b) { dot(x - b, y, C[3]); dot(x + b, y, C[3]); dot(x, y - b, C[3]); } else dot(x, y, C[3]); } else if (ph < 0.9) { dot(x - 2, y - 1, C[3]); dot(x + 2, y - 1, C[3]); } }
      else if (kind === 'ice') { if (ph > 0.85) { dot(x, y, '#fff'); dot(x - 1, y, C[3]); dot(x + 1, y, C[3]); dot(x, y - 1, C[3]); dot(x, y + 1, C[3]); } }
      else if (ph < 0.5) dot(x + ph * 6, y, C[3]); }
  }
  // the ball's mud status: 1 = clumps, 2 = bottom half coated, 3 = fully caked with drips; clumps roll with the ball
  const MUD = ['#2a180a', '#5a3a1a', '#7a5428', '#a07a48'];
  function ballMud(b, x, y, r) {
    const L = Math.min(3, b.mud || 0);
    if (L > 0) {
      if (L >= 3) { disc(x, y, r, MUD[1]); disc(x - 1, y - 1, Math.max(1, r - 2), MUD[2]); }
      else if (L === 2) for (let yy = 0; yy <= r; yy++) { const w = Math.round(Math.sqrt(Math.max(0, r * r - yy * yy))); R(x - w, y + yy, w * 2 + 1, 1, MUD[1]); }
      for (let k = 0; k < (L === 1 ? 2 : 3); k++) { const a = (b.rot || 0) + k * 2.1; R(x + Math.cos(a) * r * 0.5 - 1, y + Math.sin(a) * r * 0.5 - 1, 2, 2, k % 2 ? MUD[0] : MUD[3]); }
      if (L >= 2) { const sp = Math.hypot(b.vx, b.vy), fast = sp > 160, dx = fast ? -b.vx / sp : 0, dy = fast ? -b.vy / sp : 1, len = L >= 3 ? (fast ? 2 + Math.min(3, sp / 300 | 0) : 2) : 1, wob = Math.floor(g0().time * 6) & 1;
        for (let i = 1; i <= len + (L >= 3 ? wob : 0); i++) dot(x + dx * (r + i), y + dy * (r + i), i === len ? MUD[0] : MUD[1]); }
      dot(x - 2, y - 2, '#e8d8b0'); // wet shine
    }
    if (b.mudHit > 0) { const rr = r + 2 + Math.round((1 - b.mudHit / 0.25) * 6), c = b.mud ? '#e8c590' : '#ffffff'; for (let a = 0; a < 6.283; a += 1 / rr) dot(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.8, c); }
  }
  const g0 = () => game;
  // kickback mouths: green arrows on the floor at the drains that kick, with charges left
  function kickMarks(g) {
    for (const [k, x] of [[g.kickL, 40], [g.kickR, 405], [g.kickC, 222.5]]) { if (!k || !k.enabled || (g.sealed && k !== g.kickC)) continue;
      const on = g.kickCharges > 0, c = k.flash > 0 ? '#ffffff' : on ? '#5af07a' : '#1f3a26', cx = Math.round(x * K), y0 = Math.round(790 * K);
      for (let r = 0; r < 11; r++) { R(cx - Math.round(r * 0.55) - 1, y0 + r, Math.round(r * 1.1) + 3, 1, P.ink); R(cx - Math.round(r * 0.55), y0 + r, Math.round(r * 1.1) + 1, 1, c); } }
  }

  // ============ hittable torches (prototype of the idea): unlit sconces; the ball lights them; light them all for a flare ============
  const TORCHES = [[34, 300], [446, 300], [34, 520], [430, 520], [150, 120], [330, 120]];
  let torchState = [], hallLit = 0;
  function resetTorches() { torchState = TORCHES.map(() => ({ lit: false, pop: 0 })); hallLit = 0; }
  function torch(p, st, t) { const x = Math.round(p.x), y = Math.round(p.y), h = Math.round(16 * p.s);
    oval(x, y, 3, 1, 'rgba(0,0,0,.45)'); R(x - 1, y - h, 3, h, P.ink); R(x, y - h + 1, 1, h - 1, '#5a5868'); R(x - 3, y - h - 2, 7, 3, P.ink); R(x - 2, y - h - 2, 5, 2, st.lit ? CP.trim[1] : '#5a5868');
    if (!st.lit) { if (Math.floor(t * 2 + x) % 4 === 0) dot(x, y - h - 4, '#6a6478'); return; } // a lazy curl of smoke when cold
    const fl = Math.floor(t * 10 + x), big = 1 + st.pop * 2;
    for (let k = 0; k < Math.round((6 + (fl % 2)) * big); k++) { const w = k < 3 * big ? 1 : 0, ox = (fl + k) % 3 === 0 ? (k % 2 ? 1 : -1) : 0; R(x - w + ox, y - h - 4 - k, 1 + w * 2, 1, k < 2 * big ? '#fff0a0' : k < 4 * big ? '#ffa030' : '#d04018'); } }

  // ============ light: a banded light map in floor space, projected like the floor, multiplied over everything ============
  const LM = document.createElement('canvas'); LM.width = FW / 2; LM.height = FH / 2; const LX = LM.getContext('2d');
  const SL = document.createElement('canvas'); const SLX = SL.getContext('2d'); SLX.imageSmoothingEnabled = false;
  const pool = (x, y, r, c) => { x = x * K / 2; y = y * K / 2; r = r * K / 2;
    for (const [k, a] of [[1, 0.22], [0.7, 0.28], [0.45, 0.35]]) { LX.globalAlpha = a; LX.fillStyle = c; LX.beginPath(); LX.arc(Math.round(x), Math.round(y), Math.max(1, Math.round(r * k)), 0, 7); LX.fill(); } LX.globalAlpha = 1; };
  let lighting = true;

  const flies = Array.from({ length: 18 }, () => ({ x: Math.random() * TW, y: Math.random() * TH, p: Math.random() * 6 }));
  const sparks = []; const burst = (x, y, n, c, sp, up = 0) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = sp * (0.3 + Math.random()); sparks.push({ x, y, z: up, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6, vz: 60 + Math.random() * sp * 0.6, life: 0.3 + Math.random() * 0.4, c }); } };
  const prev = new Map(), seen = new Map(), trail = [], rings = [], smoke = [];
  let shake = 0, flashT = 0, runeHeat = 0;
  const pxText = (s, x, y, c, size = 8, align = 'left') => { X.font = `700 ${size}px "Pixelify Sans", monospace`; X.textAlign = align; X.textBaseline = 'top'; X.fillStyle = P.ink;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1]]) X.fillText(s, x + a, y + b); X.fillStyle = c; X.fillText(s, x, y); };

  const SHOT_COL = { orbit: '#5ad8ff', spinner: '#e0e4f0', ramp: '#ff9a3a', saucer: '#ffd84a', laneSet: '#6ae06a', dropBank: '#ff5a5a', catch: '#7a9aff', enemy: '#ff7ad8' };
  const SHOT_TIP = { orbit: 'Orbit: loop the top', spinner: 'Spinner: flick it', ramp: 'Ramp: ride it up', saucer: 'Saucer: sink the ball', laneSet: 'Lanes: light all top lanes', dropBank: 'Drop bank: clear a row', catch: 'Catch: hold the ball on a flipper', enemy: 'Slay a monster' };
  scr.addEventListener('pointermove', e => { const r = scr.getBoundingClientRect(); frame.mouse = { x: (e.clientX - r.left) / r.width * PW, y: (e.clientY - r.top) / r.height * SH }; });
  scr.addEventListener('pointerleave', () => { frame.mouse = null; });
  const shotIcon = (k, x, y, c) => { /* 8x8 pixel icons for the wizard chain */
    if (k === 'orbit') { R(x + 2, y, 4, 1, c); R(x + 2, y + 7, 4, 1, c); R(x, y + 2, 1, 4, c); R(x + 7, y + 2, 1, 4, c); R(x + 1, y + 1, 1, 1, c); R(x + 6, y + 1, 1, 1, c); R(x + 1, y + 6, 1, 1, c); R(x + 6, y + 6, 1, 1, c); R(x + 5, y, 2, 2, c); R(x + 3, y + 3, 2, 2, c); }
    else if (k === 'spinner') { R(x, y + 3, 8, 2, c); R(x + 3, y, 2, 8, c); R(x + 1, y + 1, 1, 1, c); R(x + 6, y + 6, 1, 1, c); }
    else if (k === 'ramp') { for (let i = 0; i < 4; i++) R(x + i * 2, y + 6 - i * 2, 2, 2 + i * 2, c); }
    else if (k === 'saucer') { R(x, y + 2, 1, 4, c); R(x + 7, y + 2, 1, 4, c); R(x + 1, y + 6, 6, 1, c); R(x + 2, y + 7, 4, 1, c); R(x + 3, y + 3, 2, 2, c); }
    else if (k === 'laneSet') { for (let i = 0; i < 3; i++) R(x + i * 3, y + 1, 2, 6, c); }
    else if (k === 'dropBank') { for (let i = 0; i < 3; i++) R(x + i * 3, y + 3, 2, 5, c); R(x, y, 8, 1, c); }
    else if (k === 'catch') { R(x, y + 5, 7, 2, c); R(x + 6, y + 4, 2, 2, c); R(x + 2, y + 1, 3, 3, c); } /* flipper cradling a ball */
    else if (k === 'enemy') { R(x + 1, y, 6, 5, c); R(x + 2, y + 5, 4, 2, c); R(x + 2, y + 2, 1, 1, '#000'); R(x + 5, y + 2, 1, 1, '#000'); R(x + 3, y + 7, 1, 1, c); R(x + 5, y + 7, 1, 1, c); } /* a skull */
    else R(x + 2, y + 2, 4, 4, c); };

  // ============ per frame ============
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const g = game; if (!g || window.PIXEL_ON === false) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; const t = g.time, kind = kindOf(ZONES[node.zone].enemy.kind), S = v => v * K;
    if (g.screenN !== frame.screenN) { frame.screenN = g.screenN; setLand((g.screens && g.screens[g.level].land) || node.zone); } // stacked tables: a new screen, a new floor to paint
    if (!bg) paintBg();
    shake = Math.max(0, shake - dt * 12); flashT = Math.max(0, flashT - dt); runeHeat = Math.max(0, runeHeat - dt * 0.8); hallLit = Math.max(0, hallLit - dt * 0.5);

    // ---- 1. floor layer, top-down: art + decals + shadows-on-the-ground ----
    X = FX; X.drawImage(bg, 0, 0);
    for (const sp of g.splats) { sd = (sp.seed * 1000) | 0; X.globalAlpha = Math.min(1, sp.life / 2); const dry = sp.born !== undefined && g.time - sp.born > 12; // old blood dries dark
      if (sp.gib) { const gx = S(sp.x), gy = S(sp.y); R(gx - 1, gy, 3, 2, P.blood[0]); R(gx, gy, 2, 1, dry ? P.blood[0] : P.blood[1]); if (sp.bone) dot(gx + 1, gy - 1, P.bone); X.globalAlpha = 1; continue; } // a chunk, maybe with bone
      for (let i = 0; i < (sp.drop ? 2 : 12); i++) { const r = S(sp.r) * rnd(), an = rnd() * 6.28; R(S(sp.x) + Math.cos(an) * r, S(sp.y) + Math.sin(an) * r * 0.75, 2, 1 + (rnd() * 2 | 0), dry || !(i % 3) ? P.blood[0] : P.blood[1]); } X.globalAlpha = 1; }
    if (theme === 'castle') for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283 + t * 0.15, on = 0.5 + 0.5 * Math.sin(t * 2.5 - k * 0.8) + runeHeat > 0.8;
      R(ROSE.x + Math.cos(a) * 46, ROSE.y + Math.sin(a) * 46, 2, 2, on ? (runeHeat > 0.3 ? '#ffe080' : '#7ab0ff') : '#262c50'); }
    for (const l of g.lanes) { const x = S(l.x), y = S(l.y); R(x - 3, y - 3, 7, 7, P.ink); R(x - 2, y - 2, 5, 5, l.lit ? P.gem[3] : P.gem[1]); dot(x - 1, y - 1, l.lit ? '#fff' : P.gem[2]); }
    for (const s of g.saucers) { const x = S(s.x), y = S(s.y); disc(x, y, 7, P.ink); disc(x, y, 6, CP.wall[2]); disc(x, y + 1, 4, P.void); }
    for (const b of g.blood) R(S(b.x), S(b.y), b.s > 3 ? 2 : 1, 1, P.blood[2]);
    for (const b of g.balls) { oval(S(b.x) + 1, S(b.y) + 2, 4, 2, 'rgba(0,0,0,.4)'); if (Math.hypot(b.vx, b.vy) > 700) trail.push({ x: b.x, y: b.y, l: 0.25 }); }
    const hz = ZONES[node.zone].hazard;
    for (const h of g.hazards || []) { const sp = hazardPix(h, hz), n = sp.width; X.drawImage(sp, Math.round(h.x * K - n / 2), Math.round(h.y * K - n / 2)); hazardAnim(h, hz, t); }
    for (const q of g.mudSplats || []) { sd = (q.seed * 1000) | 0; X.globalAlpha = Math.min(1, q.life / 0.8); const rr = Math.max(1, q.r * K);
      for (let i = 0; i < 5; i++) R(S(q.x) + (rnd() - 0.5) * rr * 2, S(q.y) + (rnd() - 0.5) * rr * 1.6, 1 + (rnd() * 2 | 0), 1, i % 2 ? MUD[0] : MUD[1]); X.globalAlpha = 1; }
    for (const q of g.mudRings || []) { const k = 1 - q.life / 0.5, rr = S(6 + k * 34); for (let a = 0; a < 6.283; a += 1.3 / Math.max(2, rr)) dot(S(q.x) + Math.cos(a) * rr, S(q.y) + Math.sin(a) * rr * 0.8, k < 0.5 ? MUD[3] : MUD[1]); }
    for (const q of g.mudAir || []) dot(S(q.x), S(q.y), 'rgba(0,0,0,.45)');
    kickMarks(g);
    for (const r of rings) { r.life -= dt; r.r += 140 * dt; const rr = S(r.r); for (let a = 0; a < 6.283; a += 1.2 / Math.max(2, rr)) dot(S(r.x) + Math.cos(a) * rr, S(r.y) + Math.sin(a) * rr, r.c); } for (let i = rings.length - 1; i >= 0; i--) if (rings[i].life <= 0) rings.splice(i, 1);

    // ---- 2. screen: back wall, projected floor ----
    X = SX; X.save(); X.setTransform(1, 0, 0, 1, Math.round((Math.random() - 0.5) * shake * 2), Math.round((Math.random() - 0.5) * shake * 2));
    R(-4, -4, PW + 8, SH + 8, P.void);
    if (slant) backWall(t);
    project(FL, 1);
    for (const o of g.spellTargets || []) { if ((g.level || 0) !== o.letterScreen) continue; /* side quest letters: lamp inserts flat on the playfield beside their part, drawn on screen (not stretched with the floor) so the letter stays crisp; under the ball */
      const [wx, wy] = g.spellLamp(o), p = pr(wx, wy), x = Math.round(p.x), y = Math.round(p.y), lit = o.letterLit, fresh = lit && g.time - (o.letterT || -9) < 0.6;
      pxText(o.letter, x + 1, y - 6, lit ? (fresh && Math.floor(t * 16) % 2 ? '#fff' : P.gold[2]) : '#8a7aa8', 12, 'center'); } /* just the letter, imprinted in the table: dim until found, then lit gold */

    // ---- 3. everything that stands up, far to near ----
    const items = [];
    for (const w of g.walls) if (w.alive !== false) items.push([Math.max(w.ay, w.by), () => wall3(w)]);
    for (const c of g.circles) { const f = Math.max(0, c.flash || 0), p = pr(c.x, c.y);
      if (c.kind === 'bumper') { const k = c.pop > 0 ? 1 - c.pop / 0.4 : 1, hop = c.pop > 0 ? Math.round(0.24 * Math.exp(-5 * k) * Math.cos(k * 16) * 14) : 0; // springy jolt on a hit
        items.push([c.y, () => (theme === 'castle' ? brazier : mushroom)(p.x, p.y - Math.max(0, hop), Math.round(S(c.r) * p.s) + (hop < 0 ? 1 : 0), f, t)]);
        if (f > 0 && !(prev.get(c) > 0)) { burst(c.x, c.y, 16, P.gold[3], 220, 14); rings.push({ x: c.x, y: c.y, r: 4, life: 0.35, c: '#ffd060' }); shake = Math.max(shake, 1.5); runeHeat = Math.min(1.4, runeHeat + 0.5); }
        if (theme === 'castle' && Math.random() < dt * 5) smoke.push({ x: c.x + (Math.random() - 0.5) * 10, y: c.y, z: 24, life: 1.6 }); prev.set(c, f); }
      else items.push([c.y, () => { R(p.x - 1, p.y - 6, 3, 6, P.ink); dot(p.x, p.y - 5, P.stone[3]); }]); }
    TORCHES.forEach(([tx, ty], i) => { const st = torchState[i]; st.pop = Math.max(0, st.pop - dt * 2);
      if (!st.lit && g.balls.some(b => Math.hypot(b.x - tx, b.y - ty) < 34)) { st.lit = true; st.pop = 1; burst(tx, ty, 18, '#ffa030', 160, 28); rings.push({ x: tx, y: ty, r: 4, life: 0.4, c: '#ffa030' }); shake = Math.max(shake, 1);
        if (torchState.every(s => s.lit)) { hallLit = 1; flashT = 0.12; shake = 4; g.banner && g.banner('Hall ablaze!'); setTimeout(resetTorches, 6000); } }
      items.push([ty, () => torch(pr(tx, ty), st, t)]); });
    g.flippers.forEach(f => items.push([f.py, () => flipper3(f, g)]));
    if (g.wildBonus) for (const b of g.balls) { const wk = g.wildBonus(b); if (wk > 0.1) items.push([b.ramp ? 1e5 - 1 : b.y - 0.01, () => { // Wildfire Orb: flickering flame pixels around the ball
      const p = pr(b.x, b.y), lift = Math.round((b.z || 0) * K * p.s), r = Math.max(3, Math.round(4.5 * p.s)), cy = p.y - r - 1 - lift, n = Math.round(4 + 10 * wk), k = Math.floor(t * 16);
      for (let i = 0; i < n; i++) { const a = i / n * 6.283 + k * 0.4, rr = r + 2 + ((k + i) % 3); dot(p.x + Math.cos(a) * rr, cy + Math.sin(a) * rr - (i % 2), i % 3 ? '#ff8a2a' : '#ffe060'); } }]); }
    if (g.momentum && g.relics.some(r => r.motion)) for (const b of g.balls) { const k = g.momentum(b); if (k > 0.04) items.push([b.ramp ? 1e5 - 1 : b.y - 0.02, () => { // Perpetual Motion: cyan streak pixels behind the ball
      const sp = Math.hypot(b.vx, b.vy) || 1; for (let i = 1; i <= 2 + Math.round(8 * k); i++) { const q = pr(b.x - b.vx / sp * (8 + i * 5), b.y - b.vy / sp * (8 + i * 5)); dot(q.x, q.y - 4, i % 2 ? '#8ef0ff' : '#ffffff'); } }]); }
    for (const b of g.balls) if (b.grip > 0) items.push([b.ramp ? 1e5 + 1 : b.y + 0.01, () => { const p = pr(b.x, b.y), r = Math.max(3, Math.round(4.5 * p.s)) + 2, cy = p.y - r - 1; for (let a = 0; a < 6.283 * b.grip; a += 0.4) dot(p.x + Math.sin(a) * r, cy - Math.cos(a) * r, '#ffcc88'); }]);
    for (const sp of g.spinners || []) items.push([sp.y, () => { // pixel spinner: two posts, a brass axle, a steel plate whose visible height is cos(angle)
      const a = pr(sp.x - sp.w / 2, sp.y), b = pr(sp.x + sp.w / 2, sp.y), h = Math.max(4, Math.round(9 * a.s)), top = Math.round(a.y) - h - 2, f = Math.cos(sp.ang), ph = Math.round(h * f), fast = Math.abs(sp.av || 0) > 25;
      R(a.x - 1, top, 2, a.y - top, P.ink); R(b.x - 1, top, 2, b.y - top, P.ink); dot(a.x, top + 1, '#9aa3b4'); dot(b.x - 1, top + 1, '#9aa3b4');
      if (fast) { X.globalAlpha = 0.35; R(a.x + 2, top - h, b.x - a.x - 3, h * 2, '#c8e4ff'); X.globalAlpha = 1; }
      const y0 = ph >= 0 ? top : top + ph, hh = Math.max(1, Math.abs(ph));
      R(a.x + 1, y0, b.x - a.x - 1, hh + 1, P.ink); R(a.x + 2, y0, b.x - a.x - 3, hh, sp.flash > 0 ? '#ffffff' : f >= 0 ? '#d8e2ee' : '#6a7488'); if (f > 0.5) R(a.x + 2, top, b.x - a.x - 3, 1, '#ffffff');
      R(a.x - 1, top - 1, b.x - a.x + 2, 2, CP.trim[1]);
      if (sp.burst > 1 && sp.showT > 0) pxText(sp.burst + ' SPINS', (a.x + b.x) / 2, top - h - 10, '#8ff', 8, 'center'); }]);
    for (const w of g.whirls || []) items.push([2e5, () => { const p = pr(w.x, w.y), y = Math.round(p.y - 8), k = Math.floor(t * 20); // whirl: a spinning pixel cyclone
      for (let i = 0; i < 3; i++) { const r = 2 + i * 2; for (let j = 0; j < 6; j++) { const an = (j / 6) * 6.283 + k * (0.6 - i * 0.15); dot(p.x + Math.cos(an) * r, y + i * 2 - 2 + Math.sin(an) * r * 0.45, j % 3 ? '#8ff' : '#ffffff'); } } }]);
    const posed = (e, q, p) => { // pixel take on the 2D poses: whole-pixel offsets, quarter-turn flips, clipped peeks, wounds and sweat
      const Q = g.monPose(e), sc = K * p.s, rot = Math.round(Q.rot / (Math.PI / 2)) * (Math.PI / 2), s0 = Math.max(4, Math.round(e.r * K * 0.95 * p.s));
      const x = Math.round(q.x + Q.dx * sc), y = Math.round(q.y + Q.dy * sc);
      X.save();
      if (Q.clip) { X.beginPath(); if (Q.clip.y != null) X.rect(0, 0, PW, Math.round(pr(e.x, Q.clip.y).y) + 1); else { const cx = Math.round(pr(Q.clip.x, e.y).x); X.rect(Q.clip.side < 0 ? cx : 0, 0, Q.clip.side < 0 ? PW : cx, 9999); } X.clip(); }
      if (Q.smear) { const [mx, my] = Q.smear, L = Math.hypot(mx, my) || 1; for (const o of [-1, 0, 1]) for (let i = 2; i < 5; i++) dot(x + mx / L * s0 * i * 0.6 - my / L * o * s0 * 0.6, y - s0 + my / L * s0 * i * 0.6 + mx / L * o * s0 * 0.6, '#ffffff'); }
      if (rot) { X.translate(x, y - s0); X.rotate(rot); X.translate(-x, -(y - s0)); }
      const fl = e.state === 'dead' ? (Math.floor(e.dieT * 16) % 2 ? 1 : 0) : e.flash;
      monster({ x, y, s: q.s }, { ...e, flash: fl, state: e.state === 'dead' ? 'aim' : e.state, windup: e.windup || 1, aim: e.state === 'dead' ? 1 : e.aim }, kind, t);
      if (e.catcher && e.state !== 'dead') { const ready = !(e.catchCd > g.time), sx = x + e.dir * Math.round(s0 * 0.7), sy = y - Math.round(s0 * 0.7), hw = Math.max(2, Math.round(s0 * 0.45)), col = ready ? '#9aa6b6' : '#5a6270'; // the shield, held to the front
        R(sx - hw - 1, sy - hw - 1, hw * 2 + 3, hw * 2 + 2, P.ink); R(sx - hw, sy - hw, hw * 2 + 1, hw * 2, col); for (let j = 0; j <= hw; j++) R(sx - hw + j, sy + hw + j - 1, hw * 2 + 1 - j * 2, 1, j === hw ? P.ink : col); R(sx, sy - hw, 1, hw * 2 + 1, '#e8b04a'); if (ready) dot(sx - hw + 1, sy - hw + 1, '#e8f0ff'); }
      if (e.coat > 0.05 && e.state !== 'dead') { const k = e.coat, n = Math.round(6 * k); // hazard coat, in pixels
        if (e.hazKind === 'mud') { for (let i = 0; i < n + 3; i++) dot(x + Math.round(Math.cos(i * 2.4) * s0 * 0.8), y - Math.round(s0 * 0.2 + Math.abs(Math.sin(i * 1.7)) * s0 * 0.9), i % 2 ? '#6a4520' : '#4e3213'); if (k > 0.3) dot(x - 2, y + 1 + (Math.floor(t * 4) % 3), '#6a4520'); }
        if (e.hazKind === 'sand') for (let i = 0; i < n; i++) dot(x + Math.round(Math.cos(i * 2.4) * s0 * 0.7), y - Math.round(Math.abs(Math.sin(i * 1.7)) * s0), '#e8cc88');
        if (e.hazKind === 'thicket') for (let i = 0; i < n; i++) dot(x + Math.round(Math.cos(i * 1.9) * s0 * 0.8), y - Math.round(Math.abs(Math.sin(i * 2.3)) * s0 * 1.4), '#4a9a30');
        if (e.hazKind === 'ice') { dot(x - 2, y - s0 * 2 + 1, '#e8faff'); dot(x + 2, y - s0 - 2, '#bfefff'); }
        if (e.hazKind === 'lava') for (let i = 0; i < 3; i++) { const fy = (t * 2 + i / 3) % 1; dot(x + (i - 1) * 3, y - s0 * 2 - Math.round(fy * 6), fy < 0.5 ? '#ffd040' : '#ff6020'); } }
      const hurt = e.state === 'dead' ? 0 : 1 - Math.max(0, e.hp) / e.maxHp;
      const gore = typeof SETTINGS === 'undefined' || SETTINGS.gore, wc = gore ? ['#c8141f', '#6a0810'] : ['#f3d2a2', '#c08a5a']; // gore: bleeding gashes; otherwise sticking plasters
      if (hurt > 0.4) { R(x + 1, y - s0 - 4, 5, gore ? 1 : 2, wc[0]); R(x + 3, y - s0 - 4, 1, gore ? 1 + (Math.floor(t * 3) % 3) : 2, wc[1]); }
      if (hurt > 0.7) { R(x - 5, y - s0, 5, gore ? 1 : 2, wc[0]); R(x - 3, y - s0, 1, gore ? 1 + (Math.floor(t * 3 + 1) % 3) : 2, wc[1]); }
      X.restore();
      if (hurt > 0.5 && e.state !== 'enter') { const ph = (t * 1.4 + (e.seed || 0)) % 1; dot(x + s0 + 1, y - s0 * 2 + Math.round(ph * 5), '#9fdcff'); } // sweat bead
    };
    for (const d of g.dying || []) items.push([d.y, () => { const p = pr(d.x, d.y); posed(d, { x: p.x, y: p.y, s: p.s }, p); }]);
    // encounter themes: the same pieces as 2D, in pixels
    if (g.node && g.node.theme === 'defend') for (let x = 30; x < 416; x += 12) items.push([DEFEND_Y, () => { const q = pr(x, DEFEND_Y), h = Math.round(10 * q.s); R(q.x - 1, q.y - h, 3, h, '#9a6a36'); dot(q.x, q.y - h - 1, '#c8955a'); }]);
    if (g.screens) { const S = g.screens[g.level]; if (g.level < g.screens.length - 1 && S.hatch) items.push([S.hatch.y - 20, () => { // the trapdoor up to the next screen
      const q = pr(S.hatch.x, S.hatch.y), r = Math.max(4, Math.round(14 * K * q.s)), f = Math.min(1, S.climb / CLIMB_NEED);
      oval(q.x, q.y, r + 2, Math.max(2, (r + 2) * 0.6 | 0), P.ink); oval(q.x, q.y, r + 1, Math.max(2, (r + 1) * 0.6 | 0), '#4a3a2a');
      if (S.open) { const gl = 0.5 + 0.5 * Math.sin(g.time * 6); oval(q.x, q.y, r, Math.max(1, r * 0.6 | 0), '#ffd84a'); oval(q.x, q.y, Math.max(1, r - 2), Math.max(1, (r - 2) * 0.6 | 0), gl > 0.5 ? '#fff2a0' : '#ffb830');
        const ay = q.y - 3 - Math.round(gl * 2); R(q.x, ay - 3, 1, 5, P.ink); R(q.x - 1, ay - 2, 3, 1, P.ink); R(q.x - 2, ay - 1, 5, 1, P.ink); }
      else { oval(q.x, q.y, r, Math.max(1, r * 0.6 | 0), '#6a4a2a'); R(q.x - r + 1, q.y, r * 2 - 2, 1, '#3a2614'); R(q.x, q.y - (r * 0.6 | 0) + 1, 1, Math.max(1, r * 1.2 - 2 | 0), '#3a2614');
        const n = 8; for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + i / n * 6.283; dot(q.x + Math.round(Math.cos(a) * (r + 3)), q.y + Math.round(Math.sin(a) * (r + 3) * 0.6), i < f * n ? '#ffd84a' : '#3a2a3a'); } }
    }]); }
    if (g.glut && !(g.glut.dead && g.glut.deadT > 0.6)) { const G = g.glut; items.push([G.y + 1, () => { // the Glutton: a hulking purple maw
      const q = pr(G.x, G.y), s = Math.round(G.r * K * q.s), pop = G.dead ? 1 + G.deadT * 1.5 : 1, S0 = Math.round(s * pop), cy = q.y - S0, fl = G.flash > 0 || (G.dead && Math.floor(G.deadT * 20) % 2);
      const shake = G.hurtT > 0 ? Math.round(Math.sin(g.time * 60)) : G.phase === 'warn' ? Math.round(Math.sin(g.time * 40) * 0.6) : 0, x = q.x + shake;
      oval(x, q.y, S0, Math.max(2, S0 / 3 | 0), 'rgba(0,0,0,.45)');
      disc(x, cy, S0 + 1, P.ink); disc(x, cy, S0, fl ? '#fff' : '#6a2a8a'); disc(x - 2, cy - 2, Math.max(2, S0 - 3), fl ? '#fff' : '#8a3aaa'); disc(x - S0 / 3, cy - S0 / 2, Math.max(1, S0 / 5 | 0), '#b070d0');
      for (let i = -3; i <= 3; i++) dot(x + i * Math.round(S0 / 4), cy - S0 + 1 + Math.abs(i) % 2, '#c890e0'); // bumpy hide
      const ey = cy - Math.round(S0 * 0.38), ec = G.phase === 'closed' ? '#ffd84a' : '#ff3030'; for (const sd of [-1, 1]) { const ex = x + sd * Math.round(S0 * 0.4); disc(ex, ey, 3, P.ink); disc(ex, ey, 2, ec); dot(ex - sd, ey - 1, '#fff'); R(ex - 3, ey - 4 - (G.phase === 'closed' ? 0 : 1), 6, 1, P.ink); }
      const mw = Math.round(S0 * 0.62), mh = Math.max(1, Math.round(1 + S0 * 0.55 * G.open + (G.chew > 0 ? Math.abs(Math.sin(g.time * 18)) * 2 : 0))), my = cy + Math.round(S0 * 0.3);
      oval(x, my, mw + 1, mh + 1, P.ink); oval(x, my, mw, mh, '#3a0614'); if (mh > 3) oval(x, my + Math.round(mh * 0.5), Math.round(mw * 0.5), Math.max(1, mh / 3 | 0), '#d04a6a'); // tongue
      for (let i = -mw + 2; i <= mw - 2; i += 3) { dot(x + i, my - mh + 1, '#f4ecd8'); if (mh > 2) dot(x + i + 1, my + mh - 1, '#f4ecd8'); } // teeth
      if (G.phase === 'warn' || G.phase === 'open') { const dr = (g.time * 2) % 1; dot(x - mw + 3, my + mh + Math.round(dr * 4), '#9ad0ff'); } // drool
      for (let i = 0; i < G.eaten; i++) { const bx = x + Math.round((i - (G.eaten - 1) / 2) * 6), by = cy - 1; disc(bx, by, 2, '#4a1a5a'); dot(bx - 1, by - 1, '#c8c8d8'); } // balls bulging in its belly
      const ch = (g.chapters || []).find(c => c.kind === 'glutton'); if (ch && !G.dead) { const w = S0 * 2, f = Math.max(0, 1 - ch.got / ch.n); R(x - S0 - 1, cy - S0 - 7, w + 2, 4, P.ink); R(x - S0, cy - S0 - 6, Math.round(w * f), 2, '#ff4a6a'); }
      if (G.eaten > 0) for (let i = 0; i < GLUT_SPIT; i++) R(x - GLUT_SPIT * 2 + i * 4, cy + S0 + 3, 3, 2, i < G.spitHits ? '#ff9ab0' : '#3a1a2a'); // hits until it spits
    }]); }
    for (const p of g.pieces || []) if (!p.dead) items.push([p.y, () => { const q = pr(p.x, p.y), s = Math.max(4, Math.round(p.r * K * q.s)), y = q.y - s, fl = p.flash > 0;
      if (p.kind === 'wall') for (let i = -2; i <= 2; i++) { R(q.x + i * 3 - 1, q.y - s * 1.5, 2, s * 1.5 | 0, fl ? '#fff' : '#9a6a36'); dot(q.x + i * 3, q.y - s * 1.5 - 1, '#c8955a'); }
      if (p.kind === 'core') { disc(q.x, y, s, '#6a6070'); disc(q.x, y, Math.max(2, s * 0.55 | 0), fl ? '#fff' : (Math.floor(t * 4) % 2 ? '#ff4d8d' : '#ff86b0')); if ((g.pieces || []).some(o => o.kind === 'wall' && !o.dead)) for (let a = 0; a < 6.28; a += 0.5) dot(q.x + Math.cos(a) * (s + 2), y + Math.sin(a) * (s + 2), '#8cf'); }
      if (p.kind === 'nest') { oval(q.x, q.y - s * 0.6, s, Math.max(2, s * 0.7 | 0), fl ? '#fff' : '#3a2a3a'); for (const [ex, ey] of [[-2, -1], [2, -2], [0, 1]]) dot(q.x + ex, q.y - s * 0.6 + ey, '#c9a8ff'); }
      if (p.kind === 'cage') { R(q.x - s, y - s, s * 2, s * 2, '#1a2a30'); dot(q.x, y, '#f0c8a0'); for (let i = -s; i <= s; i += 3) R(q.x + i, y - s, 1, s * 2, fl ? '#fff' : '#9aa4b0'); }
      if (p.kind === 'vault') { R(q.x - s, y - s, s * 2, s * 2, fl ? '#fff' : '#8a96a6'); disc(q.x, y, Math.max(2, s / 2 | 0), '#5a6676'); dot(q.x, y, '#ffd84a'); }
      if (p.hp < p.maxHp && p.kind !== 'core') { R(q.x - 6, y - s - 4, 12, 2, '#000'); R(q.x - 6, y - s - 4, Math.round(12 * Math.max(0, p.hp / p.maxHp)), 2, '#ffd84a'); } }]);
    for (const a of g.allies || []) items.push([a.y, () => { const q = pr(a.x, a.y); R(q.x - 1, q.y - 6, 3, 5, '#5a8ad0'); dot(q.x, q.y - 7, '#f0c8a0'); dot(q.x + (a.dir < 0 ? -2 : 2), q.y - 5, '#ddd'); }]);
    if (g.caravan) { const cv = g.caravan; items.push([cv.y, () => { const q = pr(cv.x, cv.y), f = cv.dir < 0 ? -1 : 1; R(q.x - 7, q.y - 7, 12, 5, cv.flash > 0 ? '#fff' : '#a0703a'); R(q.x - 7, q.y - 10, 12, 3, '#f2e6c8'); dot(q.x - 5, q.y - 1, '#3a2a1a'); dot(q.x + 3, q.y - 1, '#3a2a1a'); R(q.x + f * 7 - 1, q.y - 8, 4, 4, '#7a4a2a');
      R(q.x - 8, q.y - 14, 16, 2, '#000'); R(q.x - 8, q.y - 14, Math.round(16 * Math.max(0, cv.hp / cv.maxHp)), 2, cv.hp / cv.maxHp > 0.4 ? '#8f6' : '#f55'); }]); }
    if (g.tide) { const ty = g.tide.y; items.push([3e5, () => { const a = pr(20, ty), b = pr(425, ty), c = pr(425, TH), d = pr(20, TH); X.fillStyle = g.Z && g.Z.hazard === 'lava' ? 'rgba(255,110,30,.32)' : 'rgba(60,150,255,.32)';
      X.beginPath(); X.moveTo(a.x, a.y); X.lineTo(b.x, b.y); X.lineTo(c.x, c.y); X.lineTo(d.x, d.y); X.closePath(); X.fill(); for (let x = Math.round(a.x); x < b.x; x += 2) dot(x, Math.round(a.y + Math.sin(x * 0.3 + t * 3)), '#bfe6ff');
      const m = pr(24, TIDE_DROWN), n = pr(421, TIDE_DROWN); for (let x = Math.round(m.x); x < n.x; x += 4) dot(x, Math.round(m.y), '#ff6060'); }]); }
    const es = g.enemies.filter(e => !e.dead);
    for (const [e, p] of seen) if (!es.includes(e)) { burst(p.x, p.y, 30, P.blood[2], 200, 10); burst(p.x, p.y, 8, P.bone, 140, 10); rings.push({ x: p.x, y: p.y, r: 6, life: 0.5, c: '#ff5040' }); shake = 3; flashT = 0.08; seen.delete(e); }
    for (const e of es) { seen.set(e, { x: e.x, y: e.y }); if (e.flash > 0 && !(prev.get(e) > 0)) { burst(e.x, e.y, 10, P.blood[2], 150, 10); shake = Math.max(shake, 1.5); } prev.set(e, e.flash || 0);
      const up = e.ramp || e.state === 'climb' || e.state === 'fall';
      items.push([up ? 1e5 + 0.5 : e.y, () => { // lifted onto a ramp by its height; arriving monsters slide in over the rail or rise out of the hazard
        const p = pr(e.x, e.y); let q = { x: p.x, y: p.y - Math.round((e.z || 0) * K * p.s), s: p.s };
        if (e.z > 0) oval(p.x + e.z * K * 0.9 * p.s, p.y + e.z * K * 1.25 * p.s, Math.max(3, e.r * K * 0.8 * p.s | 0), 1, 'rgba(0,0,0,.45)');
        posed(e.z > 0 ? { ...e, r: e.r * g.rampFit(e) } : e, q, p); // hand-animated pose from the rules (g.monPose); shrinks to fit a ramp deck
      }]); }
    for (const s of g.shots) items.push([s.y, () => { const p = pr(s.x, s.y); if (s.shrink) { const fl = Math.floor(g.time * 14) % 2; disc(p.x, p.y - 8, 3, P.ink); disc(p.x, p.y - 8, 2, fl ? '#7dff6a' : '#1f9a2a'); dot(p.x, p.y - 8, '#eaffd8'); dot(p.x - Math.round(s.vx * 0.02), p.y - 8 - Math.round(s.vy * 0.02), '#3fd84a'); return; } // a shrink spell
      if (s.hex) { const fl = Math.floor(g.time * 14) % 2; disc(p.x, p.y - 8, 3, P.ink); disc(p.x, p.y - 8, 2, fl ? '#c060ff' : '#7a20d0'); dot(p.x, p.y - 8, '#f0d0ff'); dot(p.x - Math.round(s.vx * 0.02), p.y - 8 - Math.round(s.vy * 0.02), '#a040ff'); return; } // a hex bolt
      disc(p.x, p.y - 8, 2, P.ink); disc(p.x, p.y - 8, 1, '#ffb040'); }]);
    for (const b of g.balls) items.push([b.ramp ? 1e5 : b.y, () => { const p = pr(b.x, b.y), lift = Math.round((b.z || 0) * K * p.s), r = Math.max(3, Math.round(4.5 * p.s * (1 + (b.z || 0) / 150))), y = p.y - r - 1 - lift;
      if (lift > 0) oval(p.x + lift * 0.4, p.y - 1, r, 2, 'rgba(0,0,0,0.5)'); // its shadow stays on the floor
      if (b.volt > 0) { const n = 3 + b.volt * 2; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + t * 7 + Math.random() * 0.5, d = r + 2 + (Math.random() * 3 | 0); dot(p.x + Math.cos(a) * d, y + Math.sin(a) * d, Math.random() < 0.5 ? '#d0f0ff' : '#6ab0ff'); } }
      const rb = r + (b.mudPop > 0 ? 1 : 0) + (b.mud >= 3 ? 1 : 0);
      const BT = { fire: ['#c83a10', '#ff8a2a', '#ffd060'], ice: ['#3a8ab0', '#8fe8ff', '#e8fcff'], volt: ['#b08a10', '#ffe14a', '#fffbe0'], iron: ['#2e3640', '#5a6676', '#9aa6b6'], ghost: ['#7a8aa8', '#c8d8f0', '#ffffff'] }[b.type];
      if (b.type === 'ghost') X.globalAlpha = (b.phase > 0 || b.phaseT > g.time) ? 0.55 : 0.85;
      disc(p.x, y, rb + 1, P.ink); disc(p.x, y, r, BT ? BT[0] : P.stone[2]); disc(p.x - 1, y - 1, Math.max(1, r - 2), BT ? BT[1] : P.stone[3]); dot(p.x - 2, y - 2, BT ? BT[2] : '#fff'); X.globalAlpha = 1;
      if (b.type === 'fire') for (let i = 0; i < 4; i++) { const fy = (t * 3 + i / 4) % 1; dot(p.x + Math.round(Math.sin(i * 2.1 + t * 9) * r * 0.7), y - r - Math.round(fy * 5), fy < 0.5 ? '#ffd060' : '#ff6020'); }
      if (b.type === 'ice' && Math.floor(t * 3) % 2) { dot(p.x + r, y - r, '#e8fcff'); dot(p.x - r, y + 1, '#bff4ff'); }
      if (b.type === 'volt') for (let i = 0; i < 2; i++) { const a = Math.random() * 6.283; dot(p.x + Math.cos(a) * (r + 2), y + Math.sin(a) * (r + 2), '#fffbe0'); }
      if (b.type === 'ghost') for (let i = 0; i < 3; i++) dot(p.x - 2 + i * 2, y + r + 1 + ((Math.floor(t * 6) + i) % 2), 'rgba(216,232,255,.6)');
      if (b.spinT > 0) for (let i = 0; i < 4; i++) { const a = t * 18 * Math.sign(b.spin || 1) + i * 1.57; dot(p.x + Math.cos(a) * (r + 2), y + Math.sin(a) * (r + 2), i % 2 ? '#ff9a4a' : '#ffe0a0'); } // thrown with spin
      ballMud(b, Math.round(p.x), Math.round(y), rb); }]);
    for (const z of g.zaps || []) if (!z.fire && z.x2 !== undefined) items.push([2e5, () => { // lightning arcs (chain, volt): jagged pixel bolts
      const a = pr(z.x1, z.y1), b2 = pr(z.x2, z.y2); let px = a.x, py = a.y - 8;
      for (let i = 1; i <= 5; i++) { const nx = a.x + (b2.x - a.x) * i / 5 + (i < 5 ? (Math.random() - 0.5) * 8 : 0), ny = a.y - 8 + (b2.y - a.y) * i / 5 + (i < 5 ? (Math.random() - 0.5) * 8 : 0);
        line(px, py, nx, ny, '#6ab0ff', 2); line(px, py, nx, ny, '#e8f8ff', 1); px = nx; py = ny; } }]);
    for (const q of g.mudAir || []) items.push([q.y, () => { const p = pr(q.x, q.y), y = p.y - q.z * K * p.s, c = q.col || (q.dark ? MUD[0] : MUD[2]);
      if (q.chunk) { R(p.x - 2, y - 1, 4, 3, P.ink); R(p.x - 1, y - 1, 2, 2, c); } else dot(p.x, y, c); }]);
    { const p = pr(442, 812 + g.plunge.charge * 26); items.push([812, () => { R(p.x - 2, p.y - 8, 5, 10, P.ink); R(p.x - 1, p.y - 7, 3, 8, CP.trim[1]); }]); }
    for (const rp of g.ramps || []) items.push([9e4, () => { // drawn after the floor (and floor balls), before balls riding it // raised track: lifted on screen by its height (the view is tilted), shadow left on the floor
      if (rp.funnel) for (const [ax, ay, bx, by] of rp.funnel) { const A = pr(ax, ay), B2 = pr(bx, by); line(A.x, A.y, B2.x, B2.y, P.ink, 3); line(A.x, A.y - 1, B2.x, B2.y - 1, P.stone[3], 1); }
      const S2 = []; for (let d = 0; d <= rp.len; d += 10) { const q = g.rampPoint(rp, d), z = g.rampZ(rp, d), f = pr(q.x, q.y); S2.push({ x: f.x, y: f.y, z: z * K * f.s, k: z / rp.h }); }
      for (let i = 1; i < S2.length; i++) line(S2[i - 1].x + S2[i - 1].z * 0.4, S2[i - 1].y + 1, S2[i].x + S2[i].z * 0.4, S2[i].y + 1, 'rgba(0,0,0,0.45)', 11);
      for (let i = 4; i < S2.length - 2; i += 6) { const q = S2[i]; if (q.z < 4) continue; R(q.x - 1, q.y - q.z, 3, q.z, P.ink); R(q.x, q.y - q.z, 1, q.z, P.stone[2]); }
      for (let i = 1; i < S2.length; i++) { const a = S2[i - 1], b2 = S2[i]; line(a.x, a.y - a.z, b2.x, b2.y - b2.z, P.ink, 13); }
      for (let i = 1; i < S2.length; i++) { const a = S2[i - 1], b2 = S2[i], hi = a.k > 0.6 ? 3 : a.k > 0.25 ? 2 : 1;
        line(a.x, a.y - a.z, b2.x, b2.y - b2.z, rp.flash > 0 ? '#fff0a0' : P.stone[hi], 9); line(a.x, a.y - a.z, b2.x, b2.y - b2.z, rp.flash > 0 ? P.gold[2] : rp.element === 'volt' ? (hi > 1 ? '#3a5a8a' : '#2a3a5a') : P.stone[hi - 1], 5); }
      if (rp.element === 'volt') for (let i = 0; i < S2.length; i += 10) { const q = S2[i], on = Math.sin(t * 9 + i) > 0.6; dot(q.x, q.y - q.z - 1, on ? '#d0f0ff' : '#4a6a90'); if (on) { dot(q.x - 1, q.y - q.z - 1, '#8cf'); dot(q.x + 1, q.y - q.z - 1, '#8cf'); } }
      const m = S2[0], on = Math.floor(t * 4) % 2; dot(m.x, m.y + 2, on ? P.gold[3] : P.gold[1]); dot(m.x - 1, m.y + 3, on ? P.gold[3] : P.gold[1]); dot(m.x + 1, m.y + 3, on ? P.gold[3] : P.gold[1]); }]);
    items.sort((a, b) => a[0] - b[0]); for (const [, f] of items) f();
    for (const tr of trail) { tr.l -= dt; if (tr.l > 0) { const p = pr(tr.x, tr.y); X.globalAlpha = tr.l * 3; R(p.x - 1, p.y - 6, 2, 2, P.gold[3]); } } X.globalAlpha = 1; while (trail.length && trail[0].l <= 0) trail.shift();

    // ---- 4. light, projected and multiplied ----
    if (lighting) {
      LX.globalCompositeOperation = 'source-over'; LX.fillStyle = theme === 'castle' ? (hallLit > 0 ? '#7a6a80' : '#3e4270') : (LAND.amb || '#6a6494'); LX.fillRect(0, 0, LM.width, LM.height);
      LX.globalCompositeOperation = 'lighter';
      if (theme === 'castle') {
        TORCHES.forEach(([tx, ty], i) => { const st = torchState[i]; if (st.lit) pool(tx, ty, 170 + st.pop * 120 + Math.sin(t * 9 + tx) * 10 + Math.sin(t * 23 + ty) * 6, '#9a5a20'); });
        // stained-glass colour falling from the windows, drifting slowly across the floor
        for (const [i, c] of [[0, '#7a1428'], [1, '#14307a'], [2, '#6a5014']]) pool(140 + i * 100 + Math.sin(t * 0.3 + i * 2) * 60, 260 + i * 140 + Math.cos(t * 0.25 + i) * 60, 170, c);
        pool(ROSE.x / K, ROSE.y / K, 110 + runeHeat * 120, runeHeat > 0.3 ? '#806020' : '#1a2460');
      } else pool(240, 220, 380, '#4a3a20');
      for (const b of g.balls) pool(b.x, b.y, 110, '#706048');
      if (ZONES[node.zone].hazard === 'lava') for (const h of g.hazards || []) pool(h.x, h.y, h.r * 2.2, '#a03010');
      for (const c of g.circles) if (c.kind === 'bumper') pool(c.x, c.y, c.flash > 0 ? 190 : theme === 'castle' ? 120 : 70, c.flash > 0 ? '#b06a20' : theme === 'castle' ? '#7a4214' : '#402818');
      for (const e of es) if (e.state === 'aim' && e.windup && 1 - e.aim / e.windup > 0.3) pool(e.x, e.y, 70, '#802010');
      for (const s of g.shots) pool(s.x, s.y, 60, '#a04010');
      for (const l of g.lanes) if (l.lit) pool(l.x, l.y, 60, '#203a80');
      for (const o of g.spellTargets || []) if (o.letterLit && (g.level || 0) === o.letterScreen) { const [lx, ly] = g.spellLamp(o); pool(lx, ly, 44, '#806018'); }
      if (theme !== 'castle') for (const f of flies) pool(f.x, f.y, 34, '#303a10');
      // project the light map like the floor; the back wall gets its own soft light
      if (SL.width !== PW || SL.height !== SH) { SL.width = PW; SL.height = SH; }
      SLX.globalCompositeOperation = 'source-over'; SLX.fillStyle = theme === 'castle' ? '#8a86b0' : (LAND.amb || '#6a6494'); SLX.fillRect(0, 0, PW, SH);
      const keep = X; for (let r = 0; r < ROWS; r++) { const v = VR[r], s = sc(v), w = Math.round(PW * s), x0 = Math.round((PW - w) / 2); SLX.drawImage(LM, 0, Math.floor(v / 2), LM.width, 1, x0, TOP + r, w, 1); }
      // standing things are lit by the floor under their feet, extended upward a little so tall pieces aren't cut in half
      SLX.globalCompositeOperation = 'lighten'; SLX.drawImage(SL, 0, 0, PW, SH, 0, -6, PW, SH);
      X.globalCompositeOperation = 'multiply'; X.drawImage(SL, 0, 0); X.globalCompositeOperation = 'source-over'; X = keep;
      if (theme === 'castle' && slant) { // shafts of coloured light from the windows
        const far = pr(0, 0), farR = pr(TW, 0), span = farR.x - far.x;
        for (const [fx, c] of [[0.3, '#ff8060'], [0.7, '#80a0ff']]) { const wx = far.x - 6 + (span + 12) * fx; X.globalAlpha = 0.08 + 0.03 * Math.sin(t * 0.7 + fx * 9) + hallLit * 0.05; X.fillStyle = c;
          X.beginPath(); X.moveTo(wx - 8, HUD + 10); X.lineTo(wx + 8, HUD + 10); X.lineTo(wx + 40 - fx * 60, SH); X.lineTo(wx - 10 - fx * 60, SH); X.fill(); } X.globalAlpha = 1; }
    }

    // ---- 5. glowing bits above the lighting ----
    for (const p of sparks) { p.life -= dt; p.vz -= 700 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z = Math.max(0, p.z + p.vz * dt); const q = pr(p.x, p.y); dot(q.x, q.y - p.z * K * q.s, p.c); } for (let i = sparks.length - 1; i >= 0; i--) if (sparks[i].life <= 0) sparks.splice(i, 1);
    for (const m of smoke) { m.life -= dt; m.z += 30 * dt; m.x += Math.sin(m.life * 4 + m.z) * 8 * dt; const q = pr(m.x, m.y); X.globalAlpha = Math.max(0, Math.min(0.45, m.life * 0.35)); R(q.x, q.y - m.z * K, m.life > 0.8 ? 1 : 2, 1, '#8a84a0'); } X.globalAlpha = 1; for (let i = smoke.length - 1; i >= 0; i--) if (smoke[i].life <= 0) smoke.splice(i, 1);
    for (const f of flies) { f.p += dt; f.x += Math.cos(f.p * 0.7) * 12 * dt; const on = Math.sin(f.p * 2.3) > -0.2;
      if (theme === 'castle') { f.y -= 16 * dt; if (f.y < 0) f.y = TH; const q = pr(f.x, f.y); if (on) dot(q.x, q.y - 10, '#ffa050'); continue; }
      f.y += Math.sin(f.p * 1.1) * 9 * dt; const q = pr(f.x, f.y); if (on) dot(q.x, q.y - 8, P.fly); }
    for (const c of g.circles) if (c.star > 0) { const k = c.star / 0.14, q = pr(c.x + c.hx * c.r, c.y + c.hy * c.r), y = q.y - 6, L = Math.round(2 + 5 * (1 - k));
      line(q.x - L, y, q.x + L, y, '#fff8d0'); line(q.x, y - L, q.x, y + L, '#fff8d0'); const d = Math.max(1, L >> 1); line(q.x - d, y - d, q.x + d, y + d, '#ffd060'); line(q.x - d, y + d, q.x + d, y - d, '#ffd060'); dot(q.x, y, '#fff'); }
    for (const sp of g.bumpSparks || []) { const a = pr(sp.x, sp.y), b = pr(sp.x - sp.vx * 0.03, sp.y - sp.vy * 0.03); X.globalAlpha = Math.min(1, sp.life / sp.max * 1.6); line(a.x, a.y - 6, b.x, b.y - 6, sp.col); } X.globalAlpha = 1;
    for (const f of g.floats || []) { const q = pr(f.x, f.y); X.globalAlpha = Math.min(1, f.life * 2); pxText(f.text, q.x, q.y - 16, f.color, 8, 'center'); } X.globalAlpha = 1;
    for (const [k, x] of [[g.kickL, 40], [g.kickR, 405], [g.kickC, 222.5]]) if (k && k.enabled && !(g.sealed && k !== g.kickC)) { const q = pr(x, 822); pxText(g.kickCharges > 99 ? '∞' : String(g.kickCharges), q.x, q.y - 4, g.kickCharges > 0 ? '#9af0a8' : '#4a6a50', 8, 'center'); }
    if (g.wind) pxText((g.wind > 0 ? 'WIND >>' : '<< WIND') + ' ' + Math.abs(Math.round(g.wind / 26)), PW / 2, TOP + 30, '#c8d8f0', 8, 'center'); // wind lands push the ball sideways
    for (const d of g.dmgFloats) { const q = pr(d.x, d.y); pxText(d.text, q.x, q.y - 14 - (0.9 - d.life) * 14, d.col, d.size > 22 ? 16 : 8, 'center'); }
    if (flashT > 0) { X.globalAlpha = flashT * 3; R(-4, -4, PW + 8, SH + 8, '#fff0e0'); X.globalAlpha = 1; }
    X.restore();

    // ---- HUD ----
    R(0, 0, PW, HUD, P.bark[1]); R(0, HUD - 2, PW, 2, P.ink); R(0, 0, PW, 1, P.bark[3]);
    { // THE SCORE: big, always on top, rolls up to the real total and pops harder the bigger the gain (it lives in the HUD strip, never over the table)
      const sc = Math.round(g.score); if (frame.sc === undefined || sc < frame.sc) { frame.sc = sc; frame.shown = sc; frame.gains = []; frame.pop = 0; }
      const gain = sc - frame.sc; frame.sc = sc;
      if (gain > 0) { const rel = gain / Math.max(1, g.target || 20000), tier = rel < 0.01 ? 0 : rel < 0.05 ? 1 : rel < 0.2 ? 2 : 3; // tier by share of the table's target, so it scales across acts
        const last = frame.gains[frame.gains.length - 1]; if (last && last.life > 0.85) { last.v += gain; last.tier = Math.max(last.tier, tier); } else frame.gains.push({ v: gain, tier, life: 1.1 });
        frame.pop = Math.max(frame.pop, [0.25, 0.5, 0.8, 1.2][tier]); if (tier >= 2) frame.gold = Math.max(frame.gold || 0, tier === 3 ? 0.9 : 0.5);
        if (tier === 3) { shake = Math.max(shake, 2.5); for (let i = 0; i < 14; i++) frame.sparks = (frame.sparks || []).concat([{ x: 40 + Math.random() * 60, y: HUD / 2, vx: (Math.random() - 0.5) * 160, vy: -40 - Math.random() * 90, life: 0.6 + Math.random() * 0.4 }]); } }
      frame.shown += Math.max(1, (sc - frame.shown) * Math.min(1, dt * 9)); if (frame.shown > sc) frame.shown = sc;
      frame.pop = Math.max(0, frame.pop - dt * 3); frame.gold = Math.max(0, (frame.gold || 0) - dt);
      const size = Math.round(22 + frame.pop * 8), jx = frame.pop > 0.7 ? Math.round((Math.random() - 0.5) * 2) : 0, txt = Math.round(frame.shown).toLocaleString();
      const col = frame.gold > 0 ? (Math.floor(t * 16) % 2 ? '#fff' : P.gold[2]) : frame.pop > 0.2 ? '#fffbe8' : '#fff0c8';
      pxText(txt, 6 + jx, Math.round((HUD - size) / 2) - 1, col, size); X.font = `700 ${size}px "Pixelify Sans", monospace`; const sw = X.measureText(txt).width;
      for (const sp of frame.sparks || []) { sp.life -= dt; sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vy += 260 * dt; if (sp.life > 0) dot(Math.round(sp.x), Math.round(sp.y), sp.life > 0.4 ? '#fff6c0' : P.gold[2]); }
      frame.sparks = (frame.sparks || []).filter(sp => sp.life > 0);
      let gx = 10 + sw; frame.gains = frame.gains.filter(gn => (gn.life -= dt) > 0);
      for (const gn of frame.gains.slice(-3)) { const gs = [8, 10, 13, 16][gn.tier], a = Math.min(1, gn.life * 2.5); X.globalAlpha = a; // "+N" rises out of the score, bigger for bigger gains
        pxText('+' + gn.v.toLocaleString(), gx, Math.round(HUD / 2 - gs / 2 - (1.1 - gn.life) * 10 * (1 + gn.tier * 0.3)), gn.tier >= 2 ? P.gold[2] : '#c8f0a0', gs); X.globalAlpha = 1; }
      const mx = PW - 98; pxText('x' + (+g.multTotal().toFixed(2)), mx, Math.round(HUD / 2) - 4, P.gold[2], 8, 'right');
      torchState.forEach((s, i) => { const tx = mx + 6 + i * 6, ty = Math.round(HUD / 2) - 3; R(tx - 1, ty, 3, 6, P.ink); dot(tx, ty + 1, s.lit ? '#ffa030' : '#3a3848'); dot(tx, ty + 2, s.lit ? '#fff0a0' : '#3a3848'); }); }
    { // your HP: a labelled bar under the flippers, where the 2D game has it (green, red when low, flashes when hit)
      const hp = Math.max(0, RUN.hp / RUN.maxHp), a = pr(162, 836), z = pr(282, 836), x = Math.round(a.x), w = Math.round(z.x - a.x), y = Math.min(SH - 7, Math.round(a.y) + 2);
      const hurt = (frame.hp0 !== undefined && RUN.hp < frame.hp0) ? 0.6 : Math.max(0, (frame.hurt || 0) - dt); frame.hurt = hurt; frame.hp0 = RUN.hp;
      const col = hurt > 0 && Math.floor(t * 20) % 2 ? '#fff' : hp < 0.3 ? '#e83a3a' : '#4ec85a', hi = hp < 0.3 ? '#ff9a8a' : '#a8f0a0';
      R(x - 1, y - 1, w + 2, 7, P.ink); R(x, y, w, 5, '#3a0a10'); R(x, y, Math.round(w * hp), 5, col); R(x, y, Math.round(w * hp), 1, hi);
      pxText('♥ ' + Math.ceil(RUN.hp) + '/' + RUN.maxHp, x + w / 2, y - 10, '#fff8e0', 8, 'center'); }
    for (let i = 0; i < Math.max(0, g.reserve); i++) { disc(PW - 56 + i * 7, Math.round(HUD / 2), 2, P.ink); dot(PW - 56 + i * 7, Math.round(HUD / 2), P.stone[3]); }
    if (g.screens) { const n = g.screens.length; pxText(g.screens[g.level].name.toUpperCase() + ' ' + (g.level + 1) + '/' + n, 8, TOP + 6, '#fff8e0', 8, 'left'); // which screen of the stack you are on
      for (let i = 0; i < n; i++) R(8 + i * 7, TOP + 18, 5, 4, i === g.level ? '#ffd84a' : i < g.level ? '#a08040' : '#3a2a3a'); }
    if (g.screenFade > 0) { X.fillStyle = `rgba(0,0,0,${g.screenFade / 0.35})`; X.fillRect(0, 0, PW, SH); }
    const qw = g.won && !g.over && g.quickWindow ? g.quickWindow() : 0;
    if (g.won && !g.over) { // QUEST COMPLETE: explosive when it happens, and it STAYS on screen until the player leaves, so they always know they can exit
      if (frame.wonSeen !== g) { frame.wonSeen = g; frame.wonT = t; flashT = 0.35; shake = Math.max(shake, 6); frame.boom = [];
        for (let k = 0; k < 6; k++) { const bx = 20 + Math.random() * (PW - 40), byy = TOP + 30 + Math.random() * 160, cols = ['#ffd36a', '#fff', '#ff7a2e', '#9af0a8', '#ff7ad8'], col = cols[k % cols.length];
          for (let i = 0; i < 36; i++) { const a = i / 36 * 6.283 + Math.random() * 0.2, v = 40 + Math.random() * 90; frame.boom.push({ x: bx, y: byy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1.2 + Math.random() * 0.8, d: k * 0.18, col }); } } }
      const since = t - frame.wonT, dtp = 1 / 60;
      for (const p of frame.boom || []) { if (since < p.d) continue; p.life -= dtp; if (p.life <= 0) continue; p.vy += 60 * dtp; p.vx *= 0.98; p.x += p.vx * dtp; p.y += p.vy * dtp; R(p.x | 0, p.y | 0, p.life > 0.6 ? 2 : 1, p.life > 0.6 ? 2 : 1, p.col); }
      const by = HUD + 1, h = Math.max(40, TOP - HUD - 4), pul = 0.5 + 0.5 * Math.sin(t * 8), big = since < 0.6 ? 1 + (0.6 - since) * 1.5 : 1;
      X.globalAlpha = 0.45 + 0.45 * pul; for (const [x, y, w, hh] of [[0, HUD, PW, 3], [0, SH - 3, PW, 3], [0, HUD, 3, SH - HUD], [PW - 3, HUD, 3, SH - HUD]]) R(x, y, w, hh, P.gold[2]); X.globalAlpha = 1;
      X.fillStyle = 'rgba(10,6,16,.88)'; X.fillRect(0, by, PW, h); R(0, by, PW, 2, P.gold[2]); R(0, by + h - 2, PW, 2, P.gold[2]);
      pxText('MAIN QUEST COMPLETE!', PW / 2, by + 3, Math.floor(t * 6) % 2 ? '#fff' : P.gold[2], Math.min(16, Math.round(12 * big)), 'center');
      if (qw > 0) { pxText(`⚡ LEAVE NOW: +${QUICK_REWARD.gold} GOLD +${QUICK_REWARD.heal} HP  (C)`, PW / 2, by + 21, '#9af0a8', 8, 'center');
        const bw = Math.round((PW - 20) * qw / QUICK_ESCAPE_WINDOW); R(9, by + h - 8, PW - 18, 4, P.ink); R(10, by + h - 7, bw, 2, Math.floor(t * 10) % 2 ? '#fff' : '#9af0a8'); }
      else { pxText(g.cashing > 0 ? 'DEPARTING... ' + g.cashing.toFixed(1) + 'S' : 'PRESS C TO EXIT ANY TIME', PW / 2, by + 21, Math.floor(t * 3) % 2 ? '#fff' : '#9af0a8', 8, 'center');
        pxText('STAYING EARNS GLORY GOLD, BUT DRAINS HP', PW / 2, by + h - 11, '#c8b8a0', 8, 'center'); }
    } else if (frame.wonSeen && frame.wonSeen !== g) frame.wonSeen = null;
    if (!g.won && !g.over && g.chapters && g.chapters[g.chapter]) { /* MAIN QUEST tracker, constant at the top: the objective, and a bar + percentage that fill as you get closer (the user: no changing text) */
      const c = g.chapters[g.chapter], f = Math.max(0, Math.min(1, c.got / c.n)), by = HUD + 1, all = (g.chapter + f) / g.chapters.length, pct = Math.floor(all * 100);
      const txt = 'MAIN QUEST: ' + (g.chapters.length > 1 ? 'PART ' + (g.chapter + 1) + '/' + g.chapters.length + ' · ' : '') + String(c.label).replace(/\s*\(.*?\)/g, '').toUpperCase();
      const col = all < 0.5 ? '#7ad08a' : all < 0.75 ? '#d8e070' : P.gold[2], bx = 4, bw = PW - 38, fill = Math.round(bw * all);
      X.fillStyle = 'rgba(10,6,16,.8)'; X.fillRect(0, by, PW, 21);
      pxText(txt, PW / 2, by + 2, '#e8dcc0', 8, 'center');
      R(bx - 1, by + 12, bw + 2, 7, P.ink); R(bx, by + 13, fill, 5, col); R(bx, by + 13, fill, 1, '#fff8');
      for (let i = 1; i < g.chapters.length; i++) R(bx + Math.round(bw * i / g.chapters.length), by + 12, 1, 7, '#e8dcc0');
      pxText(pct + '%', PW - 4, by + 12, col, 8, 'right');
      const sq = g.side; if (sq && sq.spell && !sq.done && g.spellTargets) { /* the bonus word: letters lit as you find them on the table */
        X.fillStyle = 'rgba(10,6,16,.7)'; X.fillRect(0, by + 21, PW, 11); let x = 6; pxText('BONUS WORD', x, by + 23, '#8cf', 8, 'left'); x += 66;
        g.spellTargets.forEach(o => { const fresh = o.letterLit && g.time - (o.letterT || -9) < 0.6; pxText(o.letter, x, by + 23, o.letterLit ? (fresh && Math.floor(t * 16) % 2 ? '#fff' : P.gold[2]) : '#5a5068', 8, 'left'); x += 9; }); }
      { const sg = g.sigil, row = by + 21 + (sq && sq.spell && !sq.done && g.spellTargets ? 11 : 0); frame.tips = []; if (sg && sg.seq && !sg.done) { /* WIZARD: the shot chain as coloured icon tiles in order; made ones gold-framed, the next one blinks, the rest dim; wraps to a second row if it runs out of room; hover one for a short label */
        const rows = 50 + sg.n * 15 > PW - 4 ? 2 : 1; X.fillStyle = 'rgba(16,6,26,.75)'; X.fillRect(0, row, PW, 15 * rows + 1); pxText('WIZARD', 6, row + 4, '#c8a0ff', 8, 'left'); let x = 50, y = row + 1;
        sg.steps.forEach((k, i) => { if (x > PW - 16) { x = 50; y += 15; } const done = i < sg.got, next = i === sg.got, kc = SHOT_COL[k] || '#ccc';
          if (!done && !next) X.globalAlpha = 0.45;
          R(x - 1, y - 1, 15, 15, next ? (Math.floor(t * 4) % 2 ? '#fff' : '#c8a0ff') : done ? P.gold[2] : '#2a2238'); R(x, y, 13, 13, done ? '#3a2a10' : '#120a1c'); shotIcon(k, x + 2, y + 2, done ? P.gold[3] : kc);
          X.globalAlpha = 1; frame.tips.push([x - 1, y - 1, 15, 15, SHOT_TIP[k] || k]); x += 16; }); }
        const m = frame.mouse; if (m) for (const [tx, ty, tw, th, tip] of frame.tips) if (m.x >= tx && m.x < tx + tw && m.y >= ty && m.y < ty + th) { /* short hover label */
          const w = tip.length * 5 + 8, lx = Math.max(2, Math.min(PW - w - 2, tx + 7 - w / 2)), ly = ty + th + 2; R(lx - 1, ly - 1, w + 2, 13, '#c8a0ff'); R(lx, ly, w, 11, '#120a1c'); pxText(tip, lx + w / 2, ly + 2, '#fff', 8, 'center'); } }
    }
    const bn = !(g.won && !g.over) && g.banners && g.banners[0]; if (bn && bn.text) { // banners sit above the table (on the back wall), never over the ball
      // drawn like a hand-inked parchment scroll: it unrolls from the middle, its inked edges wobble ("boil") a few times a second,
      // the words stamp down big and settle, ink flicks out at the stamp, and it rolls back up as it leaves
      const tx = bn.text.toUpperCase(), sz = tx.length > 24 ? 9 : tx.length > 16 ? 12 : 16, by = Math.max(HUD + 54, Math.round(HUD + 25 + (TOP - HUD) / 2 - sz / 2 - 2)); /* below the main quest tracker */
      if (bn.born === undefined) { bn.born = t; bn.seed = Math.random() * 1000; } const age = t - bn.born, left = bn.life, ease = k => 1 - Math.pow(1 - Math.max(0, Math.min(1, k)), 3);
      const open = Math.min(ease(age / 0.45), ease(left / 0.2)), half = Math.round((PW / 2 - 6) * open), cx = Math.round(PW / 2), y0 = by - 4, h = sz + 9;
      const boil = Math.floor(t * 8), nz = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233 + bn.seed + boil * 3.7) * 43758.5453; return v - Math.floor(v); };
      if (half > 2) {
        for (let x = cx - half; x <= cx + half; x++) { const j = Math.round(nz(x, 1) * 1.6), jb = Math.round(nz(x, 2) * 1.6); // ragged top and bottom, redrawn each boil
          R(x, y0 - j, 1, h + j + jb, P.ink); R(x, y0 - j + 1, 1, h + j + jb - 2, x % 7 === 0 ? '#d8bc84' : '#ecd7a2'); if (nz(x, 3) > 0.93) dot(x, y0 + 2 + Math.round(nz(x, 4) * (h - 4)), '#c8a468'); }
        R(cx - half, y0 + h - 2, half * 2, 1, '#c8a468'); // a worn fold along the bottom
        for (const sd of [-1, 1]) { const rx = cx + sd * half; R(rx - 2, y0 - 3, 5, h + 6, P.ink); R(rx - 1, y0 - 2, 3, h + 4, '#7a4a22'); R(rx - 1, y0 - 2, 1, h + 4, '#a86a34'); dot(rx, y0 - 3, '#c8322a'); dot(rx, y0 + h + 2, '#c8322a'); } // wooden rollers
        { // the words pop out one letter at a time as the unrolling scroll passes over them
          X.font = `700 ${sz}px "Pixelify Sans", monospace`; X.textAlign = 'center'; X.textBaseline = 'middle';
          const tw = X.measureText(tx).width, x0 = cx - tw / 2, ty = by + sz / 2; bn.rev = bn.rev || [];
          for (let i = 0; i < tx.length; i++) { const ch = tx[i]; if (ch === ' ') continue; const lx = x0 + X.measureText(tx.slice(0, i)).width + X.measureText(ch).width / 2;
            if (bn.rev[i] === undefined) { if (Math.abs(lx - cx) < half - 3) bn.rev[i] = t; else continue; }
            const pa = t - bn.rev[i], pop = pa < 0.07 ? pa / 0.07 * 0.9 : Math.max(0, 0.9 - (pa - 0.07) * 6) - (pa > 0.12 && pa < 0.26 ? Math.sin((pa - 0.12) / 0.14 * Math.PI) * 0.12 : 0);
            const lift = Math.round(Math.max(0, pop) * 4), rot = (nz(i, 11) - 0.5) * (0.5 * Math.max(0, pop) + 0.06);
            X.save(); X.translate(Math.round(lx), Math.round(ty) - lift); X.rotate(rot); X.scale(1 + pop, 1 + pop); X.globalAlpha = Math.min(1, pa / 0.03 + 0.2);
            X.fillStyle = '#c8322a'; X.fillText(ch, 1, 1); X.fillStyle = P.ink; X.fillText(ch, 0, 0); X.restore();
            if (pa < 0.12) { X.globalAlpha = 1 - pa / 0.12; for (let k = 0; k < 3; k++) { const a = nz(i * 3 + k, 12) * 6.283, d = 4 + pa * 70; dot(Math.round(lx + Math.cos(a) * d), Math.round(ty + Math.sin(a) * d * 0.6), P.ink); } } // a flick of ink as it lands
            X.globalAlpha = 1; } }
      } }
  }

  // ============ input (keyboard handled by the game itself) ============
  const touches = {};
  scr.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || over) return; e.preventDefault();
    const a = e.clientX > innerWidth * 0.8 && e.clientY > innerHeight * 0.75 && game.balls.some(b => b.inLane()) ? 'plunge' : e.clientX < innerWidth / 2 ? 'left' : 'right';
    touches[e.pointerId] = a; game.press(a, true); });
  const up = e => { const a = touches[e.pointerId]; if (a) { game.press(a, false); delete touches[e.pointerId]; } };
  scr.addEventListener('pointerup', up); scr.addEventListener('pointercancel', up);
  function showAgain() { const b = document.createElement('button'); b.className = 'again'; b.textContent = 'Play again'; b.onclick = () => { b.remove(); newGame(); }; document.body.appendChild(b); }
  const grab = () => { if (!game) return; try { window.focus(); } catch (e) { } scr.focus({ preventScroll: true }); };
  if (!SANDBOX) { document.getElementById('startbtn').remove(); document.getElementById('help').textContent = 'Battles are drawn in pixel art · G switch 2D/pixel · L lighting · T slant · V castle/forest · ?sandbox for the single-table trial'; }
  else document.getElementById('startbtn').onclick = () => { document.getElementById('startbtn').remove(); grab(); };
  addEventListener('pointerdown', grab, true);
  setTimeout(() => document.getElementById('help').style.opacity = SANDBOX ? 0.25 : 0, 8000);
  buildProj(); if (SANDBOX) newGame(); else scr.style.display = 'none'; requestAnimationFrame(frame);
}
