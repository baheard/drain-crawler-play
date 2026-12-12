// Pixel art map. mapScreen() still builds the SVG map (it stays on top, invisible, for clicks, hover tips and press-and-hold);
// this paints what you see underneath it on a low-res canvas: an old parchment map with ink doodles, dotted roads and pixel icons.
// Each act can have its own look (MAP_LOOKS); act 1 is the castle land, an old medieval map.
(function () {
  'use strict';
  const K = 0.5; // map units -> pixels (the map is 400 wide, so 200 pixels across)

  // ---------- looks per act ----------
  const OLD_MAP = { // act 1: castle lands, aged parchment, sepia ink
    // dark and colourful (Children of Morta): deep umber parchment in cool shadow, rich colours, warm lights
    paper: ['#d8ad6a', '#c09050', '#a0733c'], stain: '#7e5430', burn: '#3e2210', char: '#120804', ink: '#26140a', inkSoft: '#5e3e22',
    shade: '#6a4826', river: '#1c5a80', riverHi: '#62c4e8', trail: '#e0402a', doodles: ['castle', 'hill', 'hill', 'tuft', 'tuft', 'tree'],
    green: '#3f9a3e', greenDark: '#1e5e2c', leaf: '#7ad05a', stone: '#a49cb4', stoneDark: '#5e5474', snow: '#eef0ff', rock: '#7e6a96', rockDark: '#463a5e',
    night: '#a898b8', road: '#f4cc80', glow: [255, 160, 60],
  };
  const MAP_LOOKS = { 1: OLD_MAP, 2: OLD_MAP, 3: OLD_MAP }; // acts 2 and 3 get their own looks later

  // ---------- sprites (one character per pixel; '.' is clear) ----------
  const SPR = {
    table: ['s.......s', '.s.....s.', '..s...s..', '...s.s...', '....s....', '...s.s...', '.yy...yy.', '..b...b..', '.b.....b.'],
    elite: ['..kkkkk..', '.kwwwwwk.', 'kwwwwwwwk', 'kwkkwkkwk', 'kwkkwkkwk', 'kwwwkwwwk', '.kwwwwwk.', '..kwkwk..', '..kkkkk..'],
    boss: ['y....y....y', 'yy..yyy..yy', 'yyy.yyy.yyy', 'yyyyyyyyyyy', 'yryyyByyyry', 'yyyyyyyyyyy', 'kkkkkkkkkkk'],
    shop: ['...kkk...', '....k....', '..kbbbk..', '.kbbybbk.', 'kbbyyybbk', 'kbbbybbbk', 'kbbyyybbk', '.kbbybbk.', '..kkkkk..'], // the merchant's money bag
    event: ['..kkkk...', '.kk..kk..', '.....kk..', '....kk...', '...kk....', '...kk....', '.........', '...kk....', '...kk....'],
    rest: ['....r....', '...rr....', '...ror...', '..royor..', '..royyr..', '...ryr...', '.bb...bb.', '..bbbbb..', '.bb...bb.'],
    treasure: ['.........', '.kkkkkkk.', 'kbbbbbbbk', 'kbbbybbbk', 'kkkkykkkk', 'kbbbybbbk', 'kbbbbbbbk', 'kkkkkkkkk'],
    siege: ['s.s...s.s', 'sss...sss', 'sss.s.sss', 'sssssssss', 'sssskssss', 'sssskssss', 'ssskkksss', 'ssskkksss'],
    defend: ['kkkkkkkkk', 'krrrwrrrk', 'krrrwrrrk', 'kwwwwwwwk', '.krrwrrk.', '.krrwrrk.', '..krwrk..', '...kwk...', '....k....'],
    escort: ['..kkkkk..', '.kwwwwwk.', 'kwkwkwkwk', 'kwwwwwwwk', 'kbbbbbbbk', '.kk...kk.', 'kyyk.kyyk', '.kk...kk.'],
    heist: ['..kkkkk..', '.kBwBBBk.', 'kBwBBBBBk', 'kkkkkkkkk', '.kBBwBBk.', '..kBBBk..', '...kBk...', '....k....'], // a stolen gem
    infest: ['k..k.k..k', '.k.kkk.k.', '..kykyk..', 'kkkkkkkkk', '..kkpkk..', '.k.kkk.k.', 'k..k.k..k'], // a black spider with glowing eyes (it read as a plain purple disc in purple)
    prison: ['..kkkkk..', '.kg...gk.', '.kg...gk.', 'kkkkkkkkk', 'kyyyyyyyk', 'kyyykyyyk', 'kyyykyyyk', 'kyyyyyyyk', 'kkkkkkkkk'],
    tide: ['...kkkk..', '..kWWWWk.', '.kWBBkkWk', 'kWBk..kWk', 'kWBk...k.', 'kWBBk....', 'kWBBBkkk.', 'kWWBBBBBk', 'kkkkkkkkk'], // a curling wave, white foam crest and inked outline (it read as a plain blue disc)
    ball_fire: ['..kkk..', '.kCCCk.', 'kCWBBCk', 'kCBBBCk', 'kBBBBAk', '.kBBAk.', '..kkk..'],
    ball_ice: ['..kkk..', '.kCCCk.', 'kCWBBCk', 'kCBBBCk', 'kBBBBAk', '.kBBAk.', '..kkk..'],
    ball_volt: ['..kkk..', '.kCCCk.', 'kCWBBCk', 'kCBBBCk', 'kBBBBAk', '.kBBAk.', '..kkk..'],
    ball_iron: ['..kkk..', '.kCCCk.', 'kCWBBCk', 'kCBBBCk', 'kBBBBAk', '.kBBAk.', '..kkk..'],
    ball_ghost: ['..kkk..', '.kCCCk.', 'kCWBBCk', 'kCBBBCk', 'kBBBBAk', '.kBBAk.', '..kkk..'],
    // doodles, drawn in the map's ink
    castle: ['..r.......B..', '..rr......BB.', '..k.......k..', '.kkk.....kkk.', '.kPk.k.k.kPk.', '.kPkkkkkkkPk.', '.kPkPPPPPkPk.', '.kykPPyPPkyk.', '.kPkPkykPkPk.', '.kkkkkkkkkkk.'],
    tree: ['..k..', '.klk.', '.kGgk', 'klGgk', 'kGGggk', '.dbd.'],
    mountain: ['.....k.....', '....kSk....', '...kSSNk...', '..kMSMNNk..', '.kMMMMNNNk.', 'kMMMMMNNNNk'],
    keep: ['..........r..........', '..........rrr........', '..........k..........', '...r.....kkk.....r...', '...rr....kDk.....rr..', '...k..k.kkkkk.k..k...', '..kkk.kkkDDDkkk.kkk..', '..kDk.kDDDDDDDk.kDk..', '..kDkkkDDkkkDDkkkDk..', '..kDDDDDDkykDDDDDDk..', '..kDykDDDkykDDDkyDk..', '..kDDDDDDkkkDDDDDDk..', '..kkkkkkkkkkkkkkkkk..'],
    hill: ['..kkkkk..', '.k.....k.', 'k.......k'],
    tuft: ['k.k.k', '.kkk.'],
  };
  const pal = L => ({ k: L.ink, w: L.paper[0], P: L.stone || L.paper[2], D: L.stoneDark || L.shade, d: L.stain, S: L.snow || L.paper[0], M: L.rock || L.paper[2], N: L.rockDark || L.shade, l: L.leaf || L.green, G: L.green, g: L.greenDark, b: '#7a4a2a', y: '#e8b04a', r: '#b8322a', o: '#f08a30', s: '#5a6676', B: '#3a8ad8', p: '#9a4ae0', W: '#f4fbff' });
  function spr(c, rows, x, y, colors) {
    for (let j = 0; j < rows.length; j++) for (let i = 0; i < rows[j].length; i++) { const ch = rows[j][i], col = colors[ch]; if (ch === '.' || !col) continue; c.fillStyle = col; c.fillRect(x + i, y + j, 1, 1); }
  }
  const sw = rows => Math.max(...rows.map(r => r.length));

  // small icon images for the legend, so it matches the map
  const BALL_PAL = { fire: ['#c83a10', '#ff8a2a', '#ffd060'], ice: ['#3a8ab0', '#8fe8ff', '#e8fcff'], volt: ['#b08a10', '#ffe14a', '#fffbe0'], iron: ['#2e3640', '#5a6676', '#9aa6b6'], ghost: ['#7a8aa8', '#c8d8f0', '#ffffff'] };
  const iconCache = {};
  window.pixIcon = function (key, scale = 2) {
    const ck = key + '@' + scale; if (iconCache[ck]) return iconCache[ck];
    const rows = SPR[key]; if (!rows) return '';
    const cv = document.createElement('canvas'); cv.width = sw(rows) * scale; cv.height = rows.length * scale; const c = cv.getContext('2d');
    const bp = BALL_PAL[key.replace('ball_', '')], colors = Object.assign({}, pal(OLD_MAP), bp ? { k: '#1a1020', A: bp[0], B: bp[1], C: bp[2], W: '#fff' } : {});
    c.scale(scale, scale); spr(c, rows, 0, 0, colors); return (iconCache[ck] = cv.toDataURL());
  };

  // ---------- helpers ----------
  function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function noise(W, H, cell, R) { // smooth value noise
    const gw = Math.ceil(W / cell) + 2, gh = Math.ceil(H / cell) + 2, g = Array.from({ length: gw * gh }, R);
    return (x, y) => { const gx = x / cell, gy = y / cell, x0 = gx | 0, y0 = gy | 0, fx = gx - x0, fy = gy - y0, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const a = g[y0 * gw + x0], b = g[y0 * gw + x0 + 1], c = g[(y0 + 1) * gw + x0], d = g[(y0 + 1) * gw + x0 + 1]; return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy; };
  }
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const segDist = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)); return Math.hypot(px - ax - t * dx, py - ay - t * dy); };

  // ---------- the paper and its doodles (drawn once) ----------
  function paintPaper(W, H, L, R, nodes, segs) {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d'); cv.lights = [];
    const img = c.createImageData(W, H), d = img.data;
    const big = noise(W, H, 26, R), mid = noise(W, H, 9, R), edgeN = noise(W, H, 5, R);
    const tones = L.paper.map(hex), stain = hex(L.stain), burn = hex(L.burn), char = hex(L.char);
    const rings = Array.from({ length: 3 }, () => ({ x: 20 + R() * (W - 40), y: 30 + R() * (H - 60), r: 7 + R() * 9 }));
    const creasesY = [Math.round(H / 3), Math.round(H * 2 / 3)], creaseX = Math.round(W / 2);
    // a river winding up the map
    let riverX = null, best = -1; // try a few courses and keep the one that stays clearest of the nodes
    for (let k = 0; k < 24; k++) { const rx0 = W * (0.15 + R() * 0.7), ph = R() * 6, drift = (R() - 0.5) * W * 0.5;
      const xs = Array.from({ length: H }, (_, y) => rx0 + Math.sin(y * 0.022 + ph) * 26 + Math.sin(y * 0.061 + ph * 2) * 7 + drift * (1 - y / H));
      const clear = Math.min(...nodes.map(n => Math.abs(xs[Math.max(0, Math.min(H - 1, n.y | 0))] - n.x) - n.r)); if (!riverX || clear > best) { best = clear; riverX = xs; } }
    const riv = hex(L.river), rivHi = hex(L.riverHi), shade = hex(L.shade);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4, b = BAYER[(y & 3) * 4 + (x & 3)];
      let v = big(x, y) * 0.65 + mid(x, y) * 0.35; // 0..1, aged blotches
      let t = Math.max(0, Math.min(2, Math.floor(v * 2.6 - 0.5 + b))); // 3 paper tones, ordered dither
      if (x === creaseX || creasesY.includes(y)) t = Math.min(2, t + 1); else if (x === creaseX + 1 || creasesY.includes(y - 1)) t = 0; // folds
      let col = tones[t];
      const rd = Math.abs(x - riverX[y]); if (rd < 1.6) col = (y + Math.floor(x / 3)) % 7 === 0 ? rivHi : riv; else if (rd < 2.8) col = shade;
      const dn = Math.max(Math.abs(x - W / 2) / (W / 2), Math.abs(y - H / 2) / (H / 2)) * 0.55 + Math.hypot((x - W / 2) / (W / 2), (y - H / 2) / (H / 2)) * 0.45, f = Math.max(0, (dn - 0.42) / 0.58); // vignette
      if (b < f * 1.1) col = f > 0.7 && b < (f - 0.6) * 2 ? burn : stain;
      for (const s of rings) { const dd = Math.hypot(x - s.x, y - s.y); if (Math.abs(dd - s.r) < 0.7 && mid(x * 3, y * 3) > 0.35) col = stain; }
      const e = Math.min(x, y, W - 1 - x, H - 1 - y) + (edgeN(x, y) - 0.5) * 7 + (big(x * 2, y * 2) - 0.5) * 4; // ragged burnt edge
      if (e < 1.5) { d[i + 3] = 0; continue; }
      if (e < 3) col = char; else if (e < 5) col = burn; else if (e < 8 && b < (8 - e) / 3) col = stain;
      d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
    }
    c.putImageData(img, 0, 0);
    // ink specks
    c.fillStyle = L.inkSoft; for (let n = 0; n < 40; n++) { const x = 8 + R() * (W - 16) | 0, y = 8 + R() * (H - 16) | 0; if (free(x, y, 1)) c.fillRect(x, y, 1, 1); }
    // doodles where there's room: never on a node or a road
    function free(x, y, rad) {
      if (x < 9 + rad || y < 9 + rad || x > W - 9 - rad || y > H - 9 - rad) return false;
      for (const n of nodes) if (Math.hypot(n.x - x, n.y - y) < n.r + 5 + rad) return false;
      for (const s of segs) if (segDist(x, y, s[0], s[1], s[2], s[3]) < 3 + rad) return false;
      for (let yy = Math.max(0, y - rad | 0); yy < Math.min(H, y + rad + 1); yy++) if (Math.abs(x - riverX[yy]) < 3 + rad * 0.6) return false;
      return true;
    }
    const colors = pal(L), placed = [];
    const put = (key, x, y) => { const rows = SPR[key], w = sw(rows), h = rows.length, rad = Math.max(w, h) / 2 + 1; x = Math.round(x); y = Math.round(y);
      const tree = key === 'tree'; if (!free(x, y, tree ? 2 : rad) || placed.some(p => Math.hypot(p.x - x, p.y - y) < (tree && p.tree ? 4 : p.rad + rad + 2))) return false;
      spr(c, rows, x - (w >> 1), y - (h >> 1), colors); placed.push({ x, y, rad, tree }); if (key === 'castle') cv.lights.push({ x, y: y + 2, r: 14 }); return true; };
    const boss = nodes.find(n => n.icon === 'boss'); if (boss) { const rows = SPR.keep, w = sw(rows); spr(c, rows, boss.x - (w >> 1), boss.y - boss.r - rows.length, colors); cv.lights.push({ x: boss.x, y: boss.y - boss.r - 4, r: 26, red: true }); placed.push({ x: boss.x, y: boss.y - boss.r - 7, rad: 12 }); }
    compass(c, L, W, H, free, placed);
    for (let n = 0; n < 60; n++) { const x = R() * W, y = R() * H; if (big(x, y) < 0.5) continue; // forests where the noise is high
      for (let k = 0; k < 40; k++) put('tree', x + (R() - 0.5) * 30, y + (R() - 0.5) * 20); }
    for (let n = 0; n < 40; n++) { const x = R() * W, y = R() * H; if (big(x, y) > 0.45) continue; // mountain ranges where it's low
      if (put('mountain', x, y)) for (let k = 1; k < 4; k++) put('mountain', x + k * 9, y + (R() - 0.5) * 4); }
    for (let n = 0; n < 900; n++) { const key = L.doodles[R() * L.doodles.length | 0], x = R() * W, y = R() * H;
      if (key === 'trees') { if (put('tree', x, y)) { put('tree', x + 5, y + 2); put('tree', x - 4, y + 3); } } else put(key, x, y); }
    return cv;
  }
  function compass(c, L, W, H, free, placed) { // a compass rose in whichever corner is clear
    for (const [x, y] of [[W - 24, H - 26], [24, H - 26], [W - 24, 30], [24, 30], [W - 24, H / 2], [24, H / 2]]) {
      if (!free(x, y, 11)) continue;
      const ink = L.ink, gold = '#d8a040', red = '#b8322a';
      c.fillStyle = L.inkSoft; for (let a = 0; a < 6.283; a += 0.12) c.fillRect(Math.round(x + Math.cos(a) * 7), Math.round(y + Math.sin(a) * 7), 1, 1);
      const point = (dx, dy, len, col) => { for (let s = 0; s <= len; s++) { const w = Math.round((len - s) / 4); for (let k = -w; k <= w; k++) { c.fillStyle = Math.abs(k) === w ? ink : col; c.fillRect(x + dx * s + (dy ? k : 0), y + dy * s + (dx ? k : 0), 1, 1); } } };
      point(1, 0, 10, gold); point(-1, 0, 10, gold); point(0, 1, 10, gold); point(0, -1, 10, red);
      for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) for (let s = 1; s <= 4; s++) { c.fillStyle = ink; c.fillRect(x + dx * s, y + dy * s, 1, 1); }
      c.fillStyle = ink; for (const [i, j] of [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [1, 1], [2, 2], [3, 0], [3, 1], [3, 2], [3, 3], [3, 4]]) c.fillRect(x - 1 + i, y - 18 + j, 1, 1); // N
      placed.push({ x, y, rad: 12 }); return;
    }
  }

  // ---------- roads ----------
  function paintRoads(c, L, segs) {
    for (const [ax, ay, bx, by, trail, ra, rb] of segs) {
      const len = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / len, uy = (by - ay) / len;
      for (let s = ra + 2; s < len - rb - 2; s++) {
        const on = trail ? true : (s % 5) < 2; if (!on) continue;
        c.fillStyle = trail ? L.trail : (L.road || L.ink); c.fillRect(Math.round(ax + ux * s), Math.round(ay + uy * s), 1, 1);
        if (trail) c.fillRect(Math.round(ax + ux * s + uy), Math.round(ay + uy * s - ux), 1, 1);
      }
    }
  }

  // ---------- nodes (redrawn every frame: the ones you can pick pulse) ----------
  function disc(c, x, y, r, fill, rim) {
    for (let j = -r - 1; j <= r + 1; j++) for (let i = -r - 1; i <= r + 1; i++) { const dd = Math.hypot(i, j); if (dd > r + 0.5) continue; c.fillStyle = dd > r - 0.9 ? rim : fill; c.fillRect(x + i, y + j, 1, 1); }
  }
  function ring(c, x, y, r, col, dash) {
    for (let a = 0; a < 6.283; a += 0.5 / r) { if (dash && Math.floor(a * r / 3) % 2) continue; c.fillStyle = col; c.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), 1, 1); }
  }
  // one colour per kind of node (themed battles too), all different, so the map reads at a glance
  const NODE_FILL = { table: '#c8ccd4', elite: '#ff7a2e', boss: '#e0283c', shop: '#fff04a', event: '#ff7ad8', rest: '#3ec060', treasure: '#2ed8c0',
    siege: '#b07040', defend: '#4a7ae8', escort: '#b8e040', heist: '#e0a020', infest: '#c890ff', prison: '#7a8aa0', tide: '#20c0e8' };
  const dull = h => { const v = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), g = (v[0] + v[1] + v[2]) / 3; return 'rgb(' + v.map(c => Math.round((c * 0.45 + g * 0.55) * 0.6)).join(',') + ')'; };
  function paintNodes(c, L, nodes, t, hover) {
    const colors = pal(L);
    for (const n of nodes) {
      const { x, y, r } = n, pulse = Math.floor(t * 2.5) % 2;
      c.globalAlpha = n.reach || n.done || n.cur ? 1 : 0.8;
      if (n.reach) { ring(c, x, y, r + (n.theme ? 5 : 3), pulse ? '#f8d060' : '#c08a30'); }
      if (n === hover && (n.reach || n.done)) ring(c, x, y, r + (n.theme ? 6 : 4), '#fff6e0');
      if (n.theme) { ring(c, x, y, r + 2, n.theme.color, true); ring(c, x, y, r + 3, n.theme.color, true); }
      c.fillStyle = 'rgba(30,14,4,.35)'; for (let k = -r + 1; k <= r - 1; k++) c.fillRect(x + k, y + r + 1, 1, 1 + (Math.abs(k) < r - 3 ? 1 : 0)); // shadow
      // every kind of node has its own bright colour so they read apart on the dark paper; visited ones are dulled
      const base = NODE_FILL[n.icon] || NODE_FILL[n.type] || NODE_FILL.table, fill = n.done && !n.cur ? dull(base) : base;
      disc(c, x, y, r, fill, L.ink); if (!n.done || n.cur) { c.fillStyle = 'rgba(255,255,255,.35)'; for (let k = -r + 3; k <= 0; k++) c.fillRect(x + k, y - r + 2 + ((k + r) < 5 ? 1 : 0), 1, 1); } // a glint top-left
      if (n.cur) ring(c, x, y, r - 1, '#ffffff');
      const rows = SPR[n.icon] || SPR.table, w = sw(rows); spr(c, rows, x - (w >> 1), y - (rows.length >> 1), colors);
      if (n.done && !n.cur) { c.fillStyle = L.trail; for (let k = -r + 2; k <= r - 2; k++) { c.fillRect(x + k, y + k, 1, 1); c.fillRect(x + k, y - k, 1, 1); } } // crossed off
      if (n.cur) { // a little red banner where you stand
        const px = x + r - 1, top = y - r - 9, wave = Math.floor(t * 4) % 2; c.fillStyle = L.ink; c.fillRect(px, top, 1, 10);
        c.fillStyle = '#c8322a'; for (let j = 0; j < 4; j++) c.fillRect(px + 1, top + j, 5 - (j === (wave ? 1 : 2) ? 1 : 0), 1);
      }
    }
    c.globalAlpha = 1;
  }

  // ---------- entry point from mapScreen ----------
  window.drawPixelMap = function (wrap, o) {
    if (!wrap || typeof RUN === 'undefined' || !RUN) return;
    const L = MAP_LOOKS[RUN.act] || OLD_MAP, W = Math.round(o.W * K), H = Math.round(o.H * K);
    const seed = RUN.act * 7919 + RUN.map.reduce((s, row) => s + row.reduce((a, n) => a + Math.round(n.x * 1000), 0), 0);
    const nodes = [], segs = [], byKey = {};
    RUN.map.forEach((row, r) => row.forEach((n, i) => {
      const nd = { x: Math.round(o.X(n) * K), y: Math.round(o.Y(r) * K), r: n.type === 'boss' ? 11 : 8, reach: o.isReach(r, i), done: n.done, cur: r === RUN.row && i === RUN.col,
        theme: n.theme ? THEMES[n.theme] : null, icon: n.theme || n.type, type: n.type };
      nodes.push(nd); byKey[r + ',' + i] = nd;
    }));
    RUN.map.forEach((row, r) => row.forEach((n, i) => n.next.forEach(j => { const a = byKey[r + ',' + i], b = byKey[(r + 1) + ',' + j];
      segs.push([a.x, a.y, b.x, b.y, n.done && (RUN.map[r + 1][j].done || o.isReach(r + 1, j)), a.r, b.r]); })));
    const paper = paintPaper(W, H, L, rng(seed), nodes, segs);
    if (L.night) { const pc = paper.getContext('2d'), mask = document.createElement('canvas'); mask.width = W; mask.height = H; mask.getContext('2d').drawImage(paper, 0, 0); pc.globalCompositeOperation = 'multiply'; pc.fillStyle = L.night; pc.fillRect(0, 0, W, H); pc.globalCompositeOperation = 'destination-in'; pc.drawImage(mask, 0, 0); pc.globalCompositeOperation = 'source-over'; } // cool shadow over everything; the lights warm it back up
    paintRoads(paper.getContext('2d'), L, segs);
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.className = 'pixmap'; wrap.classList.add('pix'); wrap.prepend(cv);
    const c = cv.getContext('2d');
    let hover = null;
    wrap.querySelectorAll('.node').forEach(g => { const nd = byKey[g.dataset.r + ',' + g.dataset.i]; g.addEventListener('mouseenter', () => hover = nd); g.addEventListener('mouseleave', () => { if (hover === nd) hover = null; }); });
    const t0 = performance.now(), motes = Array.from({ length: 34 }, (_, i) => ({ x: 10 + Math.random() * (W - 20), y: Math.random() * H, v: 2 + Math.random() * 5, w: 1 + Math.random() * 2, p: Math.random() * 6, col: i % 3 ? '#ffb84a' : '#8af0c0' }));
    (function frame(now) {
      if (!cv.isConnected) return;
      const tt = (now - t0) / 1000; c.clearRect(0, 0, W, H); c.drawImage(paper, 0, 0);
      c.globalCompositeOperation = 'lighter'; // warm candlelight on the places you can go, and lit windows in the castles
      for (const l of paper.lights) { const R0 = l.r * (1 + Math.sin(tt * 5 + l.x) * 0.06), gr = c.createRadialGradient(l.x, l.y, 0, l.x, l.y, R0);
        gr.addColorStop(0, l.red ? 'rgba(255,60,40,.32)' : 'rgba(255,170,60,.28)'); gr.addColorStop(1, 'rgba(255,120,40,0)'); c.fillStyle = gr; c.fillRect(l.x - R0, l.y - R0, R0 * 2, R0 * 2); }
      for (const n of nodes) if (n.reach || n.cur) { const R0 = n.r * (n.cur ? 2.2 : 2.6) * (1 + Math.sin(tt * 3 + n.x) * 0.08), gr = c.createRadialGradient(n.x, n.y, 0, n.x, n.y, R0), [a, b, d] = L.glow;
        gr.addColorStop(0, `rgba(${a},${b},${d},${n.cur ? 0.25 : 0.35})`); gr.addColorStop(1, `rgba(${a},${b},${d},0)`); c.fillStyle = gr; c.fillRect(n.x - R0, n.y - R0, R0 * 2, R0 * 2); }
      c.globalCompositeOperation = 'source-over'; paintNodes(c, L, nodes, tt, hover);
      for (const m of motes) { m.y -= m.v * 0.016; m.x += Math.sin(tt * m.w + m.p) * 0.15; if (m.y < 6) { m.y = H - 8; m.x = 10 + Math.random() * (W - 20); } // drifting embers and fireflies
        const a = 0.5 + 0.5 * Math.sin(tt * m.w * 2 + m.p); if (a < 0.25) continue; c.globalAlpha = a; c.fillStyle = m.col; c.fillRect(Math.round(m.x), Math.round(m.y), 1, 1); }
      c.globalAlpha = 1;
      requestAnimationFrame(frame);
    })(t0);
  };

  // ============ the title screen: a castle on a crag at night, torches either side, embers rising (Children of Morta mood) ============
  window.drawTitleScene = function (cv) {
    const H = 180, W = Math.max(120, Math.round(H * innerWidth / Math.max(1, innerHeight))); cv.width = W; cv.height = H; /* fitted to the window, so nothing is cropped */ const c = cv.getContext('2d'); let seed = 7;
    const rr = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const bg = document.createElement('canvas'); bg.width = W; bg.height = H; const b = bg.getContext('2d');
    const px = (x, y, w, h, col) => { b.fillStyle = col; b.fillRect(x | 0, y | 0, w, h); };
    const sky = ['#0a0618', '#120a26', '#1c0e34', '#2a1240', '#3e1848', '#5a2048', '#7a2a40'];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const f = y / 120 * (sky.length - 1) + ((x + y) % 2 ? 0.25 : -0.25), k = Math.max(0, Math.min(sky.length - 1, Math.round(f))); px(x, y, 1, 1, sky[k]); } // dithered dusk
    const stars = []; for (let i = 0; i < 70; i++) stars.push({ x: rr() * W | 0, y: rr() * 80 | 0, p: rr() * 6, big: rr() < 0.15 });
    { const mx = Math.round(W * 0.8), my = 34; for (let j = -15; j <= 15; j++) for (let i = -15; i <= 15; i++) { const d = Math.hypot(i, j); if (d < 10.5) px(mx + i, my + j, 1, 1, d > 9 ? '#d8c8a8' : (i + j * 0.6 > 3 ? '#c8b898' : '#f4ead0')); else if (d < 14.5 && (i + j) % 2 === 0) px(mx + i, my + j, 1, 1, '#3a2050'); } // moon and halo
      [[-3, -2, 2], [3, 3, 3], [-4, 4, 1]].forEach(([x, y, r]) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.hypot(i, j) <= r) px(mx + x + i, my + y + j, 1, 1, '#c0ae8c'); }); }
    const ridge = (base, amp, col, step) => { let y = base; for (let x = 0; x < W; x++) { if (x % step === 0) y = base + (rr() - 0.5) * amp; px(x, y, 1, H - y, col); } };
    ridge(118, 26, '#2a1234', 9); ridge(132, 18, '#1c0c26', 6);
    // the castle on its crag
    const cx = Math.round(W / 2); for (let y = 120; y < H; y++) { const w = 40 + (y - 120) * 1.6; px(cx - w / 2, y, w, 1, '#120818'); } // crag
    const tower = (x, top, w) => { px(x, top, w, 122 - top, '#160a1e'); for (let i = 0; i < w; i += 3) px(x + i, top - 2, 2, 2, '#160a1e'); px(x + w / 2 - 1, top - 9, 2, 7, '#160a1e'); px(x + w / 2 + 1, top - 9, 4, 3, '#a02030'); };
    tower(cx - 30, 78, 10); tower(cx + 20, 82, 10); tower(cx - 8, 58, 16); px(cx - 26, 96, 52, 26, '#160a1e'); for (let i = 0; i < 52; i += 4) px(cx - 26 + i, 93, 3, 3, '#160a1e');
    const wins = [[cx - 26, 88], [cx + 24, 92], [cx - 3, 70], [cx + 2, 80], [cx - 14, 104], [cx + 10, 106], [cx - 1, 100]];
    // foreground: dark ground and two torch posts
    for (let y = 150; y < H; y++) for (let x = 0; x < W; x++) if (y > 150 + Math.sin(x * 0.05) * 4) px(x, y, 1, 1, (x + y) % 3 ? '#0a0610' : '#120a18');
    const torches = [[Math.round(W * 0.1), 120], [Math.round(W * 0.9), 120]]; for (const [x, y] of torches) { px(x - 1, y, 3, 40, '#2a1a12'); px(x - 3, y - 2, 7, 3, '#3a2616'); }
    const embers = []; let last = performance.now();
    (function frame(now) {
      if (!cv.isConnected) return; const dt = Math.min(0.05, (now - last) / 1000), t = now / 1000; last = now;
      c.drawImage(bg, 0, 0);
      for (const st of stars) { const tw = Math.sin(t * 2 + st.p); if (tw > -0.3) { c.fillStyle = tw > 0.7 ? '#fff6e0' : '#a898c8'; c.fillRect(st.x, st.y, 1, 1); if (st.big && tw > 0.8) { c.fillRect(st.x - 1, st.y, 3, 1); c.fillRect(st.x, st.y - 1, 1, 3); } } }
      for (const [x, y] of wins) { c.fillStyle = Math.sin(t * 3 + x) > -0.8 ? '#ffb84a' : '#c87a2a'; c.fillRect(x, y, 2, 3); } // lit windows
      c.globalCompositeOperation = 'lighter';
      for (const [x, y] of torches) { const fl = 0.8 + 0.2 * Math.sin(t * 13 + x) + 0.1 * Math.sin(t * 29); const g = c.createRadialGradient(x, y - 5, 1, x, y - 5, 46 * fl); g.addColorStop(0, 'rgba(255,150,50,.55)'); g.addColorStop(1, 'rgba(255,90,20,0)'); c.fillStyle = g; c.fillRect(x - 50, y - 55, 100, 100); }
      const mX = Math.round(W * 0.8), mg = c.createRadialGradient(mX, 34, 4, mX, 34, 60); mg.addColorStop(0, 'rgba(200,170,255,.18)'); mg.addColorStop(1, 'rgba(120,80,200,0)'); c.fillStyle = mg; c.fillRect(mX - 60, 0, 120, 100);
      c.globalCompositeOperation = 'source-over';
      for (const [x, y] of torches) { const h = 5 + Math.round(Math.sin(t * 17 + x) * 1.5); c.fillStyle = '#c8301a'; c.fillRect(x - 2, y - h, 5, h); c.fillStyle = '#ff9a30'; c.fillRect(x - 1, y - h + 1, 3, h - 1); c.fillStyle = '#fff0a0'; c.fillRect(x, y - 2, 1, 2);
        if (Math.random() < dt * 9) embers.push({ x: x + (Math.random() - 0.5) * 3, y: y - 4, vx: (Math.random() - 0.5) * 8, vy: -14 - Math.random() * 16, life: 1.5 + Math.random() * 1.5 }); }
      if (Math.random() < dt * 6) embers.push({ x: Math.random() * W, y: H, vx: (Math.random() - 0.5) * 6, vy: -8 - Math.random() * 10, life: 4 }); // drifting up from below
      for (const e of embers) { e.life -= dt; e.x += (e.vx + Math.sin(t * 2 + e.y * 0.1) * 4) * dt; e.y += e.vy * dt; c.fillStyle = e.life > 1 ? '#ffb040' : '#a03a10'; c.fillRect(e.x | 0, e.y | 0, 1, 1); }
      for (let i = embers.length - 1; i >= 0; i--) if (embers[i].life <= 0) embers.splice(i, 1);
      requestAnimationFrame(frame);
    })(last);
  };
})();
