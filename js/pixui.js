'use strict';
// ===== Pixel art pieces for pages outside the table: the scoreboard, small icons, emoji turned into pixels, parchment. =====
// Markup only: put <canvas class="pxscore" data-score="48210" data-label="Score"></canvas> in a page and call pixMount(page).
// screen() in run.js does that for every page; js/winscreen.js does it for itself. Styles: .px-ui in css/pixel.css.
(() => {
  const INK = '#12060a', CALM = matchMedia('(prefers-reduced-motion: reduce)');
  const SPR = {
    star: ['.....k.....', '....kyk....', '....kyk....', 'kkkkyyykkkk', 'kywyyyyyyok', '.kywyyyyok.', '..kyyyyok..', '..kyyyyok..', '.kyyokyyok.', '.kyok.kyok.', '.kkk...kkk.'],
    check: ['.......kk', '......kGk', '.kk..kGgk', 'kGGkkGgk.', 'kgGGGgk..', '.kgGgk...', '..kgk....', '...k.....'],
    box: ['kkkkkkkk', 'k......k', 'k......k', 'k......k', 'k......k', 'k......k', 'k......k', 'kkkkkkkk'],
    coin: ['..kkkkk..', '.kyyyyyk.', 'kywwyyyok', 'kywyooyok', 'kyyyoyyok', 'kyyyoyyok', 'kyyooyyok', '.kyyyyok.', '..kkkkk..'],
    ball: ['..kkkkk..', '.ksssssk.', 'kswwsssSk', 'kswwsssSk', 'kssssssSk', 'kssssssSk', 'ksssssSSk', '.kSSSSSk.', '..kkkkk..'],
    skull: ['..kkkkk..', '.kwwwwwk.', 'kwwwwwwwk', 'kwkkwkkwk', 'kwkkwkkwk', 'kwwwkwwwk', '.kwwwwwk.', '..kwkwk..', '..kkkkk..'],
    // one per upgrade (UPGRADES in data.js)
    up_bumper: ['....kkkkk....', '..kkrrrrrkk..', '.krrwwrrrrrk.', '.krwwrrrrrrk.', 'krrrrkkkrrrRk', 'krrrkwwwkrrRk', 'krrrkwwwkrrRk', 'krrrkwwwkrRRk', 'krrrrkkkrrRRk', '.krrrrrrrRRk.', '.kRrrrrRRRRk.', '..kkRRRRRkk..', '....kkkkk....'],
    up_sling: ['kk...........', 'kGkk.........', 'kGGGkk....y..', 'kGwGGGkk.y...', 'kGwwGGGGk..yy', 'kGwGGGGGGk...', 'kGGGGGGggk.yy', 'kGGGGgggk....', 'kGGGggkk.y...', 'kGggkk....y..', 'kgkk.........', 'kk...........'],
    up_standup: ['...kkkkkkk...', '..kwwwwwwwk..', '.kwwrrrrrwwk.', '.kwrrwwwrrwk.', '.kwrwwrwwrwk.', '.kwrwrrrwrwk.', '.kwrwwrwwrwk.', '.kwrrwwwrrwk.', '.kwwrrrrrwwk.', '..kwwwwwwwk..', '...kkkkkkk...', '.....knk.....', '....kkkkk....'],
    up_drop: ['kkkk.....kkkk', 'kyyk..k..kyyk', 'kyok.kwk.kyok', 'kyok.kwk.kyok', 'kyok.kwk.kyok', 'kyokkkwkkkyok', 'kyokkwwwkkyok', 'kyok.kwk.kyok', 'kyok..k..kyok', 'kkkkkkkkkkkkk', 'kSSSSSSSSSSSk', 'kkkkkkkkkkkkk'],
    up_lane: ['......k......', '.....kbk.....', '....kbwbk....', '...kbwwbbk...', '..kbwwbbbbk..', '.kbwwbbbbbBk.', 'kbbbbbbbbbBBk', '.kbbbbbbbBBk.', '..kbbbbbBBk..', '...kbbbBBk...', '....kbBBk....', '.....kBk.....', '......k......'],
    up_spinner: ['....kkkkk....', '....kyyok....', '....kywok....', '.w..kyyok..w.', 'w...kyyok...w', 'kkkkkyyokkkkk', 'kssskyyoksssk', 'kkkkkyyokkkkk', 'w...kyyok...w', '.w..kyook..w.', '....kyook....', '....koook....', '....kkkkk....'],
    up_kickpts: ['...kkkkk.....', '...knnnk...y.', '...knnNk..yyy', '...knnNk...y.', '...knnNk.....', '...knnNkkk...', '..knnnnnnnkk.', '..knnnnnnnnNk', '..knnNnnnnnNk', '..kNNNNNNNNNk', '..kkkkkkkkkkk', '..kk.kk.kk...'],
    up_kickcharge: ['..kkkkkkkkk..', '..ksssssssk..', '..kkkkkkkkk..', '...kssssSk...', '..kSkkkkkk...', '..kssssssSk..', '...kkkkkkSk..', '..kssssssSk..', '..kSkkkkkk...', '..kssssssSk..', '..kkkkkkkkk..', '..ksssssssk..', '..kkkkkkkkk..'],
    up_mult: ['.kk.......kk.', 'kyyk.....kyyk', 'kyyyk...kyyok', '.kyyyk.kyyok.', '..kyyykyyok..', '...kyyyyok...', '....kyyyk....', '...kyyyyok...', '..kyyokyyok..', '.kyyok.kyyok.', 'kyyok...kyyok', 'kook.....kook', '.kk.......kk.'],
    up_save: ['kkkkkkkkkkkkk', 'kbbbbbbBBBBBk', 'kbwbbbbBBBBBk', 'kbbbkkkkkBBBk', 'kbbkwwssskBBk', 'kbbkwsssSkBBk', 'kbbksssSSkBBk', 'kbbbkSSSkBBBk', '.kbbbkkkBBBk.', '.kbbbbbBBBBk.', '..kbbbbBBBk..', '...kkbbBkk...', '.....kkk.....'],
    up_flip: ['....w...w...w', '...w...w...w.', '.kkkk........', 'knnnnkk......', 'knynnnnkk....', 'knnnnnnnnkk..', 'knnNnnnnnnnkk', '.kNNNNnnnnnnk', '..kkkNNNNnnnk', '.....kkkNNNNk', '........kkkk.'],
    up_orbit: ['....kkkkk....', '..kkbbbbbkk..', '.kbbbkkkbbbk.', 'kbbkk...kkbbk', 'kbbk.....kbbk', 'kbbk.....kbbk', 'kbbk.....kbbk', 'kbbk..kkkbbkk', 'kbbk..kbbbbbk', 'kBBk...kbbbk.', 'kBBk....kbk..', 'kkkk.....k...'],
    up_enemy: ['...kkkkkkk...', '..kwwwwwwwk..', '.kwwwwwwwwsk.', '.kwkkkwkkksk.', '.kwkrkwkrksk.', '.kwkkkwkkksk.', '.kwwwwkwwssk.', '..kwwwwwssk..', '...kwkwkwk...', '...kwkwkwk...', '...kkkkkkk...'],
  };
  const PAL = { k: INK, y: '#ffc83a', o: '#c8701c', w: '#fff6d0', G: '#7ae06a', g: '#2e9a44', s: '#c8d0e0', S: '#7a84a0', r: '#e8483a', R: '#9a1e2a', b: '#5ac8ff', B: '#2a6ab8', n: '#b87a3e', N: '#7a4a22' }, DIM = { ...PAL, y: '#b89a68', o: '#8a6a40', w: '#cbb084' };
  const cache = {};
  // an icon as an image; dim: the not-yet-lit look
  window.pxUi = (key, dim) => { const id = key + (dim ? '-' : ''); if (cache[id]) return cache[id];
    const rows = SPR[key], cv = document.createElement('canvas'), c = cv.getContext('2d'), p = dim ? DIM : PAL; cv.width = rows[0].length; cv.height = rows.length;
    rows.forEach((r, y) => [...r].forEach((ch, x) => { if (p[ch]) { c.fillStyle = p[ch]; c.fillRect(x, y, 1, 1); } })); return (cache[id] = cv.toDataURL()); };
  window.pxUiImg = (key, dim) => `<img class="pxu" src="${pxUi(key, dim)}" alt="">`;

  // an emoji squeezed to 18 pixels across, with a hard edge and an ink outline, so it sits with the pixel art
  const emoji = ch => { if (cache['e' + ch]) return cache['e' + ch];
    const N = 20, cv = document.createElement('canvas'), c = cv.getContext('2d', { willReadFrequently: true }); cv.width = cv.height = N; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '15px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif'; c.fillStyle = '#fff6d0'; c.fillText(ch, N / 2, N / 2 + 1);
    const im = c.getImageData(0, 0, N, N), d = im.data, on = new Uint8Array(N * N);
    for (let i = 0; i < N * N; i++) { on[i] = d[i * 4 + 3] > 110; if (on[i]) { for (let k = 0; k < 3; k++) d[i * 4 + k] = Math.round(Math.min(255, d[i * 4 + k]) / 36) * 36; d[i * 4 + 3] = 255; } else d[i * 4 + 3] = 0; }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; if (!on[i] && ((x && on[i - 1]) || (x < N - 1 && on[i + 1]) || (y && on[i - N]) || (y < N - 1 && on[i + N]))) { d[i * 4] = 18; d[i * 4 + 1] = 6; d[i * 4 + 2] = 10; d[i * 4 + 3] = 255; } }
    c.putImageData(im, 0, 0); return (cache['e' + ch] = cv.toDataURL()); };

  // parchment: a small tile of flecked paper, used as a background
  const paper = () => { const N = 48, cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = cv.height = N; let s = 7; const R = () => (s = s * 16807 % 2147483647) / 2147483647;
    c.fillStyle = '#e8d0a0'; c.fillRect(0, 0, N, N); for (let i = 0; i < 90; i++) { c.fillStyle = ['#dec290', '#f0dcb0', '#d8b884'][i % 3]; c.fillRect(R() * N | 0, R() * N | 0, 1 + (R() * 3 | 0), 1); } return cv.toDataURL(); };

  // ---------- the scoreboard ----------
  const words = (c, text, size, x, y, top, low, align = 'center') => { // crisp pixel letters: no soft edges, two tones, ink outline and a drop
    const o = document.createElement('canvas'), q = o.getContext('2d', { willReadFrequently: true }), font = `400 ${size}px "Jersey 10", "Pixelify Sans", monospace`; const gap = size > 14 ? '0px' : '1px'; q.font = font; q.letterSpacing = gap; const w = Math.ceil(q.measureText(text).width) + 6, h = size + 8; o.width = w; o.height = h;
    q.font = font; q.letterSpacing = gap; q.textBaseline = 'middle'; q.fillStyle = '#fff'; q.fillText(text, 3, h / 2); const im = q.getImageData(0, 0, w, h), d = im.data, on = (i, j) => i >= 0 && j >= 0 && i < w && j < h && d[(j * w + i) * 4 + 3] > (size > 14 ? 120 : 150);
    const x0 = Math.round(align === 'center' ? x - w / 2 : x), y0 = Math.round(y - h / 2), put = (i, j, col) => { c.fillStyle = col; c.fillRect(x0 + i, y0 + j, 1, 1); }, body = []; let lo = h, hi = 0;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (on(i, j)) { body.push([i, j]); if (j < lo) lo = j; if (j > hi) hi = j; }
    if (size > 14) for (const [i, j] of body) { c.fillStyle = INK; c.fillRect(x0 + i - 1, y0 + j - 1, 3, 5); }
    for (const [i, j] of body) { const f = (j - lo) / Math.max(1, hi - lo); put(i, j, size > 14 && !on(i, j - 1) ? '#fff6d0' : f < 0.55 ? top : low); } };
  const width = (c, text, size) => { c.font = `400 ${size}px "Jersey 10", "Pixelify Sans", monospace`; return c.measureText(text).width; };
  function torch(c, x, y, t, k) { // bracket, stick, and a flame that flickers on its own time
    const R = (a, b, w, h, col) => { c.fillStyle = col; c.fillRect(x + a, y + b, w, h); }, f = Math.floor(t * 9 + k * 5), s = [0, 1, 0, -1][f % 4], h = [0, 1, 2, 1][(f + k) % 4];
    c.globalAlpha = 0.16; c.fillStyle = '#ff9a3a'; for (const r of [8, 6]) { c.fillRect(x - r, y - 8 - r + 3, r * 2, r * 2 - 6); c.fillRect(x - r + 3, y - 8 - r, r * 2 - 6, r * 2); } c.globalAlpha = 1;
    R(-2, -2, 4, 14, INK); R(-1, -1, 2, 12, '#8a5a2a'); R(-3, -3, 6, 3, INK); R(-2, -3, 4, 2, '#5e5470');
    R(-3, -8, 6, 5, '#d8401c'); R(-2 + s, -11 - h, 4, 4 + h, '#d8401c'); R(-2, -8, 4, 5, '#ff8a2a'); R(-1 + s, -10 - h, 2, 4 + h, '#ff8a2a'); R(-1, -7, 2, 4, '#ffe07a'); }
  function board(cv) {
    const c = cv.getContext('2d'), to = +cv.dataset.score || 0, label = cv.dataset.label || 'Score', best = cv.dataset.best === '1'; for (const s of [14, 56]) if (document.fonts) document.fonts.load(s + 'px "Jersey 10"', '0123456789,SCORE'); let W = 0, H = 70, spark = [], t0 = 0, landed = false, gone = 0;
    cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', `${label}: ${to.toLocaleString()}`);
    const fit = () => { const px = cv.parentElement.clientWidth, sc = px < 420 ? 2 : 3, w = Math.max(120, Math.min(230, Math.floor(px / sc))); if (w !== W) { W = cv.width = w; cv.height = H; cv.style.width = w * sc + 'px'; cv.style.height = H * sc + 'px'; } };
    const draw = (now, v, pop) => { const R = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); }, L = 16, B = W - 32; c.clearRect(0, 0, W, H);
      R(L, 5, B, H - 7, INK); R(L + 1, 6, B - 2, H - 9, '#7a4a22'); R(L + 1, 6, B - 2, 1, '#b87a3e'); R(L + 1, H - 5, B - 2, 2, '#4a2810'); // the wooden box
      for (let x = L + 10; x < L + B - 8; x += 17) { R(x, 7, 1, 4, '#5a3216'); R(x + 5, H - 9, 1, 4, '#5a3216'); } // plank joints
      R(L + 5, 11, B - 10, H - 20, INK); R(L + 6, 12, B - 12, H - 22, '#1c1030'); R(L + 6, 12, B - 12, 2, '#0e0718'); for (let y = 15; y < H - 10; y += 3) R(L + 6, y, B - 12, 1, '#231539'); // the dark glass
      for (const x of [L, L + B - 7]) for (const y of [5, H - 9]) { R(x, y, 7, 7, INK); R(x + 1, y + 1, 5, 5, '#8a80a0'); R(x + 1, y + 4, 5, 2, '#5e5470'); R(x + 3, y + 3, 1, 1, '#fff'); } // iron corners
      const lw = Math.ceil(width(c, label.toUpperCase(), 14)) + 14 + label.length; R((W - lw) / 2 | 0, 0, lw, 14, INK); R((W - lw) / 2 + 1 | 0, 1, lw - 2, 12, '#b3262e'); R((W - lw) / 2 + 1 | 0, 1, lw - 2, 1, '#e8605a'); words(c, label.toUpperCase(), 14, W / 2, 7, '#fff6d0', '#fff6d0'); // the name plate
      const text = Math.round(v).toLocaleString(), full = to.toLocaleString(); let size = 56; while (size > 14 && width(c, full, size) > B - 24) size -= 2;
      words(c, text, size, W / 2, 38 - pop, '#ffd84a', '#f08a24');
      torch(c, 8, 34, now, 0); torch(c, W - 8, 34, now, 1);
      for (const s of spark) R(s.x | 0, s.y | 0, s.l > 0.5 ? 2 : 1, s.l > 0.5 ? 2 : 1, s.l > 0.35 ? '#fff6d0' : '#ffb03a'); };
    const still = cv.dataset.still === '1' || CALM.matches, long = Math.min(1.5, 0.5 + Math.log10(to + 1) * 0.16); let last = 0;
    const tick = ms => { if (!cv.isConnected) { if (++gone < 30) requestAnimationFrame(tick); return; } gone = 0; const now = ms / 1000; if (now - last < 1 / 30) return requestAnimationFrame(tick); const dt = Math.min(0.05, now - last); last = now; t0 = t0 || now; fit();
      const k = still ? 1 : Math.min(1, (now - t0) / long), v = to * (1 - Math.pow(1 - k, 3));
      if (k === 1 && !landed) { landed = true; t0 = now - long; if (!still && to) for (let i = 0; i < 46; i++) { const a = Math.random() * 6.283, s = 25 + Math.random() * 75; spark.push({ x: W / 2 + (Math.random() - 0.5) * (W - 90), y: 38, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20, l: 0.5 + Math.random() * 0.6 }); } }
      spark = spark.filter(s => (s.l -= dt) > 0); for (const s of spark) { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 130 * dt; }
      const since = now - t0 - long; draw(CALM.matches ? 0 : now, v, landed && !still && since < 0.18 ? 3 : 0);
      if (CALM.matches) { if (document.fonts) document.fonts.ready.then(() => cv.isConnected && draw(0, to, 0)); return; } requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }
  window.pixMount = el => {
    if (!document.documentElement.style.getPropertyValue('--px-paper')) document.documentElement.style.setProperty('--px-paper', `url(${paper()})`);
    el.querySelectorAll('canvas.pxscore').forEach(board);
    el.querySelectorAll('.px-ui .card > .icon').forEach(i => { const ch = i.textContent.trim(); if (ch && !i.querySelector('img')) i.innerHTML = `<img class="pxu" src="${emoji(ch)}" alt="">`; });
  };
  // the run total, with a bar that fills toward the next extra ball
  window.pxRun = score => { const E = EXTRA_BALL_EVERY, f = score % E / E, next = (Math.floor(score / E) + 1) * E;
    return `<div class="px-run"><div><b>Run score ${fmt(score)}</b><span>${pxUiImg('ball')} at ${fmt(next)}</span></div><div class="px-bar" role="img" aria-label="${Math.round(f * 100)}% of the way to the next extra ball"><i style="width:${(f * 100).toFixed(1)}%"></i></div></div>`; };
})();
