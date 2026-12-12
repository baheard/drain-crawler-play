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
    // LANDMARKS: drawn beside each node so the map says what is there (lm_ + theme, node type, or the land of a plain battle)
    lm_siege: ['...o.....o...', '..oYo...oYo..', '..kok...kok..', '.kPPk.k.kPPk.', '.kPPkkkkkPPk.', '.kPPPPPPPPPk.', 'bkPPPkkkPPPk.', 'bkPPPkkkPPPkb', 'kkkkkkkkkkkkk'], // a keep on fire, ladders up its walls
    lm_defend: ['..r.......r..', '..rr......rr.', '..k.......k..', '.kbk.....kbk.', '.kbkbkbkbkbk.', '.kbkbkbkbkbk.', '.kbbbbbbbbbk.', 'kkkkkkkkkkkkk'], // a stockade to hold
    lm_escort: ['...kkkkk.....', '..kwwwwwk....', '.kwwwwwwwk...', 'kbbbbbbbbbk..', 'kbbbbbbbbbkbb', '.kk.....kk..b', 'kssk...kssk..', '.kk.....kk...'], // the caravan wagon
    lm_heist: ['....kkk....', '...kPPPk...', '..kPPPPPk..', '.kkkkkkkkk.', '.kPkPkPkPk.', '.kPkPkPkPk.', '.kPPPkPPPk.', '.kPPkykPPk.', 'kkkkkkkkkkk', '.yy.y..yy..'], // a vault, gold spilling out
    lm_infest: ['k...k...k', '.kW.k.Wk.', '..kWkWk..', 'kWW.k.WWk', '..kWkWk..', '.k.kpk.k.', 'k..kkk..k', '...pkp...'], // a webbed nest full of eggs
    lm_prison: ['.k.k.k.k.', '.kkkkkkk.', '..kPPPk..', '.kkkkkkk.', '.kPPPPPk.', '.kPksksk.', '.kPksksk.', '.kPPPPPk.', '.kPPkPPk.', 'kkkkkkkkk'], // a barred tower
    lm_treasure: ['r...r.......', '.r.r..kkkkk.', '..r..kyyyyyk', '.r.r.kbbybbk', 'r...rkbbbbbk', '.....kkkkkkk'], // X marks the spot, and the chest
    lm_shop: ['.rwrwrwrw.', 'rwrwrwrwrw', 'kkkkkkkkkk', '.b......b.', '.b.y.oy.b.', 'kbkkkkkkbk', '.b......b.'], // a market stall
    lm_rest: ['....k.......', '...kGk......', '..kGGGk.....', '.kGGkGGk....', 'kGGGkGGGk.o.', 'kkkkkkkkkoYo', '.........bkb'], // a tent and a campfire
    lm_event: ['.kkk.....kkk.', '.kPk.kkk.kPk.', '.kPk.kpk.kPk.', '.kPk.kPk.kPk.', 'kkkkkkkkkkkkk'], // standing stones, a rune glowing
    lm_elite: ['.kkk...kkk.', 'kWWWk.kWWWk', 'kWkWk.kWkWk', '.kWk...kWk.', '..b.....b..', '..b..r..b..', '..b.rrr.b..', '.bbbkkkbbb.'], // skulls on pikes: something nasty lives here
    lm_lava: ['....oYo....', '....kok....', '...kMoMk...', '..kMMoMMk..', '.kMMMoMMMk.', 'kMMMMMMMMMk'], // a volcano
    lm_desert: ['.....kkk....', '..kkkyyyk...', '.kyyyyyyykk.', 'kyyyyyyyyyyk'], // dunes
    lm_village: ['..k.....k...', '.kbk...kbk..', 'kbbbk.kbbbk.', 'kPyPk.kPyPk.', 'kPkPk.kPkPk.'], // houses
    lm_ruins: ['kkk...kk...', 'kPk...kP...', 'kPk..kkkk..', 'kPk...kPk..', 'kPk...kPk..', 'kkkkkkkkkkk'], // broken columns
    lm_camp: ['...r......r..', '...rr.....rr.', '...k......k..', '..kGk....kGk.', '.kGGGk..kGGGk', 'kGGkGGkkGGkGG'], // a goblin war camp

    tuft: ['k.k.k', '.kkk.'],
  };
  const pal = L => ({ k: L.ink, w: L.paper[0], P: L.stone || L.paper[2], D: L.stoneDark || L.shade, d: L.stain, S: L.snow || L.paper[0], M: L.rock || L.paper[2], N: L.rockDark || L.shade, l: L.leaf || L.green, G: L.green, g: L.greenDark, b: '#7a4a2a', y: '#e8b04a', r: '#b8322a', o: '#f08a30', s: '#5a6676', B: '#3a8ad8', p: '#9a4ae0', W: '#f4fbff', Y: '#ffe070', n: '#b88450', v: '#1c1026' });
  function spr(c, rows, x, y, colors) {
    for (let j = 0; j < rows.length; j++) for (let i = 0; i < rows[j].length; i++) { const ch = rows[j][i], col = colors[ch]; if (ch === '.' || !col) continue; c.fillStyle = col; c.fillRect(x + i, y + j, 1, 1); }
  }
  const sw = rows => Math.max(...rows.map(r => r.length));

  // small icon images (ball cards, shops)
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
  const hexes = {}, hex2 = h => hexes[h] || (hexes[h] = hex(h));
  const segDist = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)); return Math.hypot(px - ax - t * dx, py - ay - t * dy); };

  // ---------- the island's stops: each one IS the place (no icon disc), standing on a plate in its kind's colour ----------
  const PLACE = {
    siege: ['....o...........o....', '...oYo....r....oYo...', '..koYYk...rr..kYYok..', '..kPkPk...k...kPkPk..', '..kPPPk.k.k.k.kPPPk..', '..kPDPk.kPkPk.kPDPk..', '..kPPPkkkPPPkkkPPPk..', '..kPPPkPkPkPkPkPPPk..', '..kPDPkPPPPPPPkPDPk..', '..kPPPkPPkkkPPkPPPk..', '..kPPPkPkbbbkPkPPPk..', '..kDDDkDkbbbkDkDDDk..', '..kkkkkkkkkkkkkkkkk..'],
    defend: ['..k...k...k...k..', '.knk.knk.knk.knk.', 'knnbknnbknnbknnbk', 'knnbkkkkkkkkknnbk', 'knnbkBBBWBBBknnbk', 'knnbkBBBWBBBknnbk', 'kkkkkWWWWWWWkkkkk', 'knnbkBBBWBBBknnbk', 'knnbkkBBWBBkknnbk', 'knnbnkkBWBkknnnbk', 'kkkkkkkkkkkkkkkkk'],
    escort: ['....kkkkkkkk.......', '...kwwwwwwwwk......', '..kwwWwwwwWwwk.....', '..kwwWwwwwWwwk..kk.', '..kwwWwwwwWwwk.knnk', '..kwwWwwwwWwwkknknk', '.kkkkkkkkkkkkkknnnk', '.kbbbbbbbbbbbkbnnk.', '..kkbbbbbbkkk.knnk.', '.kyyk....kyyk.k..k.', '.kyyk....kyyk.k..k.', '..kk......kk.......'],
    heist: ['......kkkkk......', '....kkPPPPPkk....', '..kkPPPPPPPPPkk..', '.kkkkkkkkkkkkkkk.', '.kPkPkkkkkkkPkPk.', '.kPkPkssysskPkPk.', '.kPkPksyyyskPkPk.', '.kPkPkssysskPkPk.', '.kDkDkssssskDkDk.', 'kkkkkkkkkkkkkkkkk', '.yYyyY.....yYyyy.'],
    infest: ['.k...k.....k...k.', '..k...k.k.k...k..', '...kk.kkkkk.kk...', '.....kpppppk.....', '.kkkkkprprpkkkkk.', 'k....kpppppk....k', '...kkkpkpkpkkk...', '..k..kpppppk..k..', '.k...kkpkpkk...k.', '.k..WWkkkkkWW..k.', '..WWWWWpWWWWWWW..', '...WWpWWWWWpWW...'],
    prison: ['.k.k.k.k.k.k.k.', '.kkkkkkkkkkkkk.', '..kPPPPPPPPPk..', '..kPkkkkkkkPk..', '..kPkykykykPk..', '..kPkykykykPk..', '..kPkykykykPk..', '..kPkkkkkkkPk..', '..kPPPPPPPPPk..', '..kPPPkkkPPPk..', '..kPPkbbbkPPk..', '..kDDkbbbkDDk..', '.kkkkkkkkkkkkk.'],
    tide: ['......kkkkkk.......', '....kkWWWWWWkk.....', '...kWWBBBBBWWWk....', '..kWBBBkkkBBBWWk...', '..kWBBk...kkkBWk...', '.kWBBk......kkk....', '.kWBBk.............', '.kWBBBk.......kkk..', 'kWBBBBBkk..kkkWWWk.', 'kWBBBBBBBkkBBBBBBWk', 'kBBBBWWBBBBBWWBBBBk', '.kkkkkkkkkkkkkkkkk.'],
    table: ['......kkkkk......', '....kkMMMNNkk....', '...kMMMMMNNNNk...', '..kMMMkkkkkNNNk..', '..kMMkvvvvvkNNk..', '.kMMkvvvvvvvkNNk.', '.kMMkvrrvrrvkNNk.', '.kMMkvrYvYrvkNNk.', 'kMMMkvvvvvvvkNNNk', 'kMMkkvWvWvWvkkNNk', 'kkkkkkkkkkkkkkkkk'],
    elite: ['k.............k', 'kk...kkkkk...kk', 'kWkkkWWWWWkkkWk', '.kWWWWWWWWWWWk.', '..kWWWWWWWWWk..', '..kWkkWWWkkWk..', '..kWkrkWkrkWk..', '..kWkkWkWkkWk..', '...kWWWkWWWk...', '....kWkWkWk....', '....kWkWkWk....', '.....kkkkk.....'],
    shop: ['.kkkkkkkkkkkkkkk.', 'krrwwrrwwrrwwrrwk', 'krrwwrrwwrrwwrrwk', 'kkkkkkkkkkkkkkkkk', '..n...........n..', '..n..kyk.kok..n..', '..n.kyyykrrrk.n..', 'kkkkkkkkkkkkkkkkk', 'knnnnnnyynnnnnnnk', 'kbbbbbbyybbbbbbbk', 'kkkkkkkkkkkkkkkkk'],
    rest: ['......k............', '.....kGk...........', '....kGGGk..........', '...kGGlGGk.........', '..kGGlkGGGk....o...', '.kGGlkkkGGGk..oo...', '.kGlkvvvkGGk..oYo..', 'kGGkvvvvvkGGkoYYoo.', 'kGGkvvvvvkGGkoYWYo.', 'kkkkkkkkkkkkkbkbkbk'],
    event: ['..kkk.......kkk..', '.kPPPk.....kPPPk.', '.kPPDk.kkk.kPPDk.', '.kPpDkkpppkkPpDk.', '.kPpDkpWWWpkPpDk.', '.kPPDkpWpWpkPPDk.', '.kPpDkpppWpkPpDk.', '.kPPDkppWppkPPDk.', '.kPpDkpppppkPpDk.', '.kPPDkppWppkPPDk.', 'kkkkkkkkkkkkkkkkk'],
    treasure: ['...kkkkkkkkk...', '.kknnnnnnnnnkk.', '.knnnnnnnnnnnk.', '.kbnnnnnnnnnbk.', '.kkkkkkkkkkkkk.', '.kyYyyYyyYyyYk.', 'kkkkkkkkkkkkkkk', 'knnnnnkyknnnnnk', 'knnnnnkkknnnnnk', 'kbbbbbbbbbbbbbk', 'kkkkkkkkkkkkkkk'],
    boss: ['.............r.............', '.............rrr...........', '.............k.............', '...r.......kkkkk.......r...', '...rr......kDDDk.......rr..', '...k.......kDoDk.......k...', '.kkkkk..k.kkDDDkk.k..kkkkk.', '.kDDDk..kkkDDDDDkkk..kDDDk.', '.kDoDk.kkDDDDDDDDDkk.kDoDk.', '.kDDDkkkDDDoDDDoDDDkkkDDDk.', '.kDDDkDkDDDDDDDDDDDkDkDDDk.', '.kDDDkDDDDDDkkkDDDDDDkDDDk.', '.kDoDkDDoDDkrrrkDDoDDkDoDk.', '.kDDDkDDDDkrrrrrkDDDDkDDDk.', '.kDDDkDDDDkrrrrrkDDDDkDDDk.', 'kkkkkkkkkkkkkkkkkkkkkkkkkkk'],
  };
  const SCENE = { // scenery for the island's lands
    palm: ['.l.l.', 'lGlGl', 'G.b.G', '..b..', '..b..'],
    cactus: ['..G..', 'G.G.G', 'GGGGG', '..G..', '..g..'],
    pine: ['..k..', '.kgk.', '.kGk.', 'kgGgk', 'kGgGk', '..b..'],
    snowpine: ['..S..', '.SGS.', '.GgG.', 'SGSGS', 'GgGgG', '..b..'],
    deadtree: ['k.k.k', '.kkk.', '..k..', '..k..'],
    peak: ['........k........', '.......kSk.......', '......kSSNk......', '.....kSSSNNk.....', '....kSMSNNNNk....', '...kMMMMMNNNNk...', '..kMMMMMNNNNNNk..', '.kMMMMMMMNNNNNNk.', 'kMMMMMMMNNNNNNNNk'],
    volcano: ['......oYo......', '.....kYoYk.....', '....kMoYoNk....', '...kMMMoNNNk...', '..kMMMMoNNNNk..', '.kMMMMooNNNNNk.', 'kMMMMMMoNNNNNNk'],
    windmill: ['W...W', '.WkW.', '..W..', '.WbW.', 'W.b.W', '.kbk.', '.kbk.'],
  };
  const LAND_TONES = { // three tones per land, light to dark: strong enough that each reads as its own country
    forest: ['#5c9040', '#4c7c38', '#3c682e'], jungle: ['#2f9c6c', '#23845a', '#186a48'], bog: ['#74703a', '#5e5c30', '#4a4a28'], farm: ['#b8b850', '#a0a846', '#88943c'],
    volcanic: ['#74382c', '#582820', '#401a16'], sand: ['#f2d080', '#e4ba68', '#d0a252'], castle: ['#a4bc66', '#8eaa58', '#78964a'], mountain: ['#a49cb0', '#8c8498', '#746c82'],
    snow: ['#f6faff', '#e0eaf8', '#c4d6ec'], ruins: ['#c8b48a', '#b09c72', '#96825c'], water: ['#f0d494', '#e0c080', '#ccaa6a'] };
  const CROPS = ['#d8b840', '#8aa83c', '#b89048', '#6c9a3a'];
  const LAND_SYM = { forest: [['tree', 12], ['pine', 8]], jungle: [['palm', 14], ['tree', 3]], bog: [['deadtree', 5], ['tuft', 6]], volcanic: [['volcano', 2], ['deadtree', 3], ['tuft', 1]], sand: [['lm_desert', 3], ['cactus', 3]],
    castle: [['castle', 2], ['tree', 4], ['hill', 2]], farm: [['lm_village', 4], ['windmill', 2], ['tree', 2]], mountain: [['peak', 8], ['mountain', 10], ['pine', 3]], snow: [['snowpine', 8], ['mountain', 3]], water: [['palm', 1]], ruins: [['lm_ruins', 3], ['hill', 2], ['tuft', 2]] };

  // ---------- the island map (feature landMap) ----------
  // Same map, other layout: the rows follow a winding line from the bottom left to the top right. In map units (2 per pixel).
  const mapSeed = map => map.reduce((s, row) => s + row.reduce((a, n) => a + Math.round(n.x * 1000), 0), 0);
  window.landLayout = function (map) {
    const W = 900, H = 580, R = rng(mapSeed(map) + 17), last = map.length - 1, bend = (R() < 0.5 ? -1 : 1) * (35 + R() * 40), pts = [], at = new Map();
    const A = { x: 100, y: H - 120 }, B = { x: W - 100, y: 120 }, len = Math.hypot(B.x - A.x, B.y - A.y), ux = (B.x - A.x) / len, uy = (B.y - A.y) / len;
    const spine = t => { const s = Math.sin(t * Math.PI * 2) * bend; return { x: A.x + (B.x - A.x) * t - uy * s, y: A.y + (B.y - A.y) * t + ux * s }; };
    map.forEach((row, r) => { const t = r / last, p = spine(t), q = spine(t + 0.01), o = spine(t - 0.01), l = Math.hypot(q.x - o.x, q.y - o.y), dx = (q.x - o.x) / l, dy = (q.y - o.y) / l;
      const wide = row.length === 1 ? 0 : 65 + 115 * Math.sin(Math.PI * t);
      for (const n of row) { const side = (n.x - 0.5) * 2 * wide, fwd = r === last ? 0 : (R() - 0.5) * 26; pts.push({ n, fix: r === last, x: p.x - dy * side + dx * fwd, y: p.y + dx * side + dy * fwd }); } });
    for (let k = 0; k < 60; k++) { // push crowded nodes apart, and keep them all inside the sea's edge
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) { const a = pts[i], b = pts[j], d = Math.hypot(a.x - b.x, a.y - b.y) || 1, gap = a.fix || b.fix ? 104 : 78; if (d >= gap) continue;
        const f = (gap - d) / d / 2; if (!a.fix) { a.x += (a.x - b.x) * f; a.y += (a.y - b.y) * f; } if (!b.fix) { b.x -= (a.x - b.x) * f; b.y -= (a.y - b.y) * f; } }
      for (const p of pts) { p.x = Math.max(72, Math.min(W - 72, p.x)); p.y = Math.max(78, Math.min(H - 70, p.y)); } }
    for (const p of pts) at.set(p.n, { x: p.x, y: p.y });
    return { W, H, at };
  };
  // the coast: land is everything near a node or a road, with a wobbly edge for bays and headlands, plus a few islets.
  // Returns shore: steps to the coast for every pixel, positive on land and negative at sea.
  function paintCoast(W, H, R, nodes, segs, realm, rdist) {
    const a = noise(W, W, 34, R), b = noise(W, H, 13, R), e = noise(W, H, 5, R), N = W * H, land = new Uint8Array(N), shore = new Int16Array(N);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let dd = 1e9;
      for (const s of segs) { if (x < Math.min(s[0], s[2]) - 62 || x > Math.max(s[0], s[2]) + 62 || y < Math.min(s[1], s[3]) - 62 || y > Math.max(s[1], s[3]) + 62) continue; dd = Math.min(dd, segDist(x, y, s[0], s[1], s[2], s[3])); } for (const n of nodes) dd = Math.min(dd, Math.hypot(n.x - x, n.y - y) - n.r + 4);
      const edge = Math.min(x, y, W - 1 - x, H - 1 - y); if (dd < Math.min(15 + a(x, y) * 34 + (b(x, y) - 0.5) * 20 + (e(x, y) - 0.5) * 7, edge - 8 - a(y, x) * 19 - b(x, y) * 10)) land[y * W + x] = 1;
      if (nodes[realm[y * W + x]].biome === 'water' && rdist[y * W + x] > 13 + (b(x, y) - 0.5) * 9) land[y * W + x] = 0; } // a coast land is open sea with its nodes on islets
    const far = (x, y) => { let m = 1e9; for (const n of nodes) m = Math.min(m, Math.hypot(n.x - x, n.y - y)); return m; };
    for (let k = 0, made = 0; k < 400 && made < 5; k++) { const ix = 26 + R() * (W - 52), iy = 24 + R() * (H - 48), r = 3 + R() * 7; if (far(ix, iy) < 50) continue; made++;
      for (let y = Math.max(0, iy - 16 | 0); y < Math.min(H, iy + 16); y++) for (let x = Math.max(0, ix - 18 | 0); x < Math.min(W, ix + 18); x++) if (Math.hypot((x - ix) * 0.75, y - iy) < r + (b(x * 1.5 % W, y) - 0.5) * 8) land[y * W + x] = 1; }
    const D = new Int16Array(N).fill(999), q = []; // breadth-first from the waterline, both ways
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if ([1, -1, W, -W].some(o => land[i + o] !== land[i])) { D[i] = 1; q.push(i); } }
    for (let h = 0; h < q.length; h++) { const i = q[h], x = i % W; for (const o of [1, -1, W, -W]) { const j = i + o; if (j < 0 || j >= N || (o === 1 && x === W - 1) || (o === -1 && x === 0) || D[j] !== 999 || land[j] !== land[i]) continue; D[j] = D[i] + 1; q.push(j); } }
    for (let i = 0; i < N; i++) shore[i] = land[i] ? D[i] : -D[i];
    return shore;
  }
  // a river: from deep inland, always towards the nearest sea, wandering and keeping off the nodes
  function carveRivers(W, H, R, nodes, shore) {
    const river = new Uint8Array(W * H), nodeD = (x, y) => Math.min(...nodes.map(n => Math.hypot(n.x - x, n.y - y) - n.r));
    for (let k = 0, made = 0; k < 300 && made < 3; k++) { let x = R() * W, y = R() * H, i = (y | 0) * W + (x | 0); if (shore[i] < 20 || river[i] || nodeD(x, y) < 6) continue;
      const path = [], ph = R() * 6; let ok = false;
      for (let s = 0; s < 160; s++) { let best = null, bv = 1e9; for (let d = 0; d < 6.28; d += 0.4) { const nx = x + Math.cos(d) * 3, ny = y + Math.sin(d) * 3, v = shore[(ny | 0) * W + (nx | 0)] + Math.max(0, 8 - nodeD(nx, ny)) * 2 + Math.cos(d - ph - s * 0.35) * 2.2; if (v < bv) { bv = v; best = [nx, ny]; } }
        for (let m = 0; m < 3; m++) path.push([x + (best[0] - x) * m / 3, y + (best[1] - y) * m / 3]); [x, y] = best; if (shore[(y | 0) * W + (x | 0)] < 0) { ok = true; break; } }
      if (!ok || path.length < 45 || path.some(([px, py]) => nodeD(px, py) < 3)) continue; made++;
      path.forEach(([px, py], n) => { const w = n > path.length * 0.5 ? 1 : 0; for (let j = 0; j <= w; j++) for (let l = 0; l <= w; l++) river[((py | 0) + j) * W + (px | 0) + l] = 1; }); }
    return river;
  }
  const SEA_SPR = {
    ship: ['.....k.......', '....kwk..r...', '...kwwk..kk..', '..kwwwk.kwwk.', '.kwwwwk.kwwk.', '.....k...k...', 'kkkkkkkkkkkkk', '.kbbbbbbbbbk.', '..kkkkkkkkk..'],
    serpent: ['..kkk............', '.kGyGk...........', 'kGGGGk...........', '.kkkGk..kkk...kk.', '...kGk.kGGGk.kGGk', '...kGGkkGkGGkkGkk', '...kGGGGk.kGGGk..'],
    whale: ['..W.W......', '...W.......', '..kkkk...kk', '.kssssk.ksk', 'ksksssskkk.', 'kssssssssk.'],
  };

  // ---------- the paper and its doodles (drawn once) ----------
  function paintPaper(W, H, L, R, nodes, segs, isLand) {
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
    // REALMS: every pixel belongs to its nearest node's land (the borders wobble), tinted like a hand-coloured map; the coast is sea with the nodes on islands
    const warpX = noise(W, H, 14, R), warpY = noise(W, H, 14, R), realm = new Int16Array(W * H), border = new Uint8Array(W * H), rdist = new Float32Array(W * H); cv.water = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const qx = x + (warpX(x, y) - 0.5) * 22, qy = y + (warpY(x, y) - 0.5) * 22; let bi = -1, bd = 1e9;
      nodes.forEach((n, k) => { const d = Math.hypot(qx - n.x, qy - n.y); if (d < bd) { bd = d; bi = k; } });
      if (isLand) { let od = 1e9, oi = bi; nodes.forEach((n, k) => { if (n.biome === nodes[bi].biome) return; const d = Math.hypot(qx - n.x, qy - n.y); if (d < od) { od = d; oi = k; } }); // near another land: melt into it, and mark the border (ranges grow there)
        if (od - bd < 12) border[y * W + x] = 1; if (od - bd < 5 * BAYER[(y & 3) * 4 + (x & 3)]) bi = oi; } realm[y * W + x] = bi; rdist[y * W + x] = Math.hypot(x - nodes[bi].x, y - nodes[bi].y); }
    cv.biomeAt = (x, y) => { x = Math.max(0, Math.min(W - 1, x | 0)); y = Math.max(0, Math.min(H - 1, y | 0)); const k = realm[y * W + x]; return k < 0 ? null : nodes[k].biome; };
    const shore = isLand ? paintCoast(W, H, R, nodes, segs, realm, rdist) : null, rivers = isLand ? carveRivers(W, H, R, nodes, shore) : null;
    const DEEP = ['#143a5c', '#1b4c70', '#246488', '#3484a4', '#58acbe'].map(hex), sandC = hex('#f0d494'), cliff = hex('#5a3a22'), inkC = hex(L.ink);
    const TINT = { jungle: hex('#3e7a34'), forest: hex('#3e7a34'), bog: hex('#5a6a2a'), volcanic: hex('#5a1e12'), sand: hex('#e8c070'), castle: hex('#a89070'), farm: hex('#b8a040'), mountain: hex('#7a7088'), snow: hex('#eef2ff'), water: hex('#c8b080'), ruins: hex('#9a8a6a') };
    const STR = { jungle: 0.5, forest: 0.5, bog: 0.55, volcanic: 0.6, sand: 0.55, castle: 0.3, farm: 0.35, mountain: 0.45, snow: 0.7, water: 0.2, ruins: 0.35 };
    const sea = hex('#2a6a8a'), seaHi = hex('#5aa8c8'), bogW = hex('#3a4a22'), lavaC = hex('#f07020');
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4, b = BAYER[(y & 3) * 4 + (x & 3)];
      let v = big(x, y) * 0.65 + mid(x, y) * 0.35; // 0..1, aged blotches
      let t = Math.max(0, Math.min(2, Math.floor(v * 2.6 - 0.5 + b))); // 3 paper tones, ordered dither
      if (x === creaseX || creasesY.includes(y)) t = Math.min(2, t + 1); else if (x === creaseX + 1 || creasesY.includes(y - 1)) t = 0; // folds
      let col = tones[t];
      { const k = realm[y * W + x], bio = k >= 0 ? nodes[k].biome : null, dd = rdist[y * W + x];
        if (isLand) { col = hex2((LAND_TONES[bio] || LAND_TONES.forest)[t]);
          if (bio === 'farm' && dd > 12) { const fx = x + (y >> 2), cx = Math.floor(fx / 17), cy = Math.floor(y / 11), h = (cx * 73 + cy * 151 + cx * cy * 31) % 11; // ploughed fields, hedged
            if (h < 7) col = fx % 17 === 0 || y % 11 === 0 ? hex2('#5c7a30') : y % 3 === 0 ? hex2('#8a7434') : hex2(CROPS[h % 4]); }
          if (bio === 'sand' && (y + Math.round(Math.sin(x * 0.12 + y * 0.05) * 3)) % 9 === 0 && b > 0.3) col = hex2('#c49648'); // dune lines
        } else if (bio && TINT[bio]) { const tn = TINT[bio], s = STR[bio] * (0.75 + b * 0.5); col = [0, 1, 2].map(c => Math.round(col[c] * (1 - s) + tn[c] * s)); }
        if (!isLand) { const kl = x > 0 ? realm[y * W + x - 1] : k, ku = y > 0 ? realm[(y - 1) * W + x] : k; if (((kl >= 0 && nodes[kl].biome !== bio) || (ku >= 0 && nodes[ku].biome !== bio)) && (x + y) % 3 === 0) col = hex(L.inkSoft); } // dotted border between lands
        if (bio === 'water' && !shore) { const shore = 10 + (mid(x * 2, y * 2) - 0.5) * 8; if (dd > shore) { cv.water[y * W + x] = 1; col = (x + y * 2) % 9 === 0 || (dd - shore < 1.5 && b > 0.5) ? seaHi : sea; } else if (dd > shore - 1.2) col = hex(L.ink); else if (dd > shore - 3 && b > 0.6) col = hex('#e8d098'); } // sea, inked shore, beach
        if (bio === 'bog' && dd > nodes[k].r + 4 && (isLand ? mid(x * 1.6 % W, y * 1.6 % H) > 0.6 : mid(x * 1.6, y * 1.6) > 0.64)) { cv.water[y * W + x] = 1; col = b > 0.8 ? hex('#7a9a3a') : bogW; } // murky pools
        if (bio === 'volcanic' && dd > nodes[k].r + 3 && Math.abs((isLand ? mid(x * 2.5 % W, y * 2.5 % H) : mid(x * 2.5, y * 2.5)) - 0.5) < (isLand ? 0.009 : 0.018)) col = lavaC; } // lava cracks if (rd < 1.6) col = (y + Math.floor(x / 3)) % 7 === 0 ? rivHi : riv; else if (rd < 2.8) col = shade;
      if (shore) { const k = y * W + x, s = shore[k];
        if (s < 0) { cv.water[k] = 1; const dp = -s; // the sea: pale shallows to deep blue, ripple lines following the coast, the odd wave far out
          col = DEEP[Math.max(0, Math.min(4, Math.floor(4.6 - dp / 9 - (mid(x, y) - 0.5) * 1.2 + (b - 0.5) * 0.9)))];
          if (dp === 1) col = inkC; else if ((dp === 5 || dp === 10) && big(x * 3 % W, y * 3 % H) > 0.42) col = dp === 5 ? hex('#a8dce0') : DEEP[4];
          if (y > 2 && shore[k - 2 * W] > 0) col = cliff; }
        else if (s <= 2) { cv.water[k] = 0; col = sandC; } else if (s === 3 && b > 0.4) col = sandC;
        else if (rivers[k]) { cv.water[k] = 1; col = (x + y * 2) % 7 === 0 ? rivHi : riv; } }
      const dn = Math.max(Math.abs(x - W / 2) / (W / 2), Math.abs(y - H / 2) / (H / 2)) * 0.55 + Math.hypot((x - W / 2) / (W / 2), (y - H / 2) / (H / 2)) * 0.45, f = Math.max(0, (dn - 0.42) / 0.58); // vignette
      if (!shore && b < f * 1.1) col = f > 0.7 && b < (f - 0.6) * 2 ? burn : stain;
      if (!shore) for (const s of rings) { const dd = Math.hypot(x - s.x, y - s.y); if (Math.abs(dd - s.r) < 0.7 && mid(x * 3, y * 3) > 0.35) col = stain; }
      const e = Math.min(x, y, W - 1 - x, H - 1 - y) + (edgeN(x, y) - 0.5) * 7 + ((shore ? big(x * 2 % W, y * 2 % H) : big(x * 2, y * 2)) - 0.5) * 4; // ragged burnt edge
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
      for (let yy = Math.max(0, y - rad | 0); yy < Math.min(H, y + rad + 1); yy++) if (!shore && Math.abs(x - riverX[yy]) < 3 + rad * 0.6) return false;
      if (cv.water && (cv.water[(y | 0) * W + (x | 0)] || cv.water[Math.min(H - 1, (y + rad) | 0) * W + (x | 0)])) return false; // nothing drawn on the sea or in the pools
      if (shore && rad > 1) for (const [ox, oy] of [[-rad, 0], [rad, 0], [0, -rad], [0, rad]]) if (shore[Math.round(y + oy) * W + Math.round(x + ox)] < 2) return false; // nothing hangs off the coast
      return true;
    }
    const colors = pal(L), placed = [], scene = [];
    const put = (key, x, y, own) => { const rows = own || SPR[key] || SCENE[key], w = sw(rows), h = rows.length, rad = Math.max(w, h) / 2 + 1; x = Math.round(x); y = Math.round(y);
      const tree = ['tree', 'pine', 'palm', 'snowpine'].includes(key); if (!free(x, y, tree ? 2 : rad) || placed.some(p => Math.hypot(p.x - x, p.y - y) < (tree && p.tree ? 4 : p.rad + rad + 2))) return false;
      if (shore) scene.push([rows, x - (w >> 1), y - (h >> 1), y + (h >> 1)]); else spr(c, rows, x - (w >> 1), y - (h >> 1), colors); placed.push({ x, y, rad, tree }); if (key === 'castle') cv.lights.push({ x, y: y + 2, r: 14 }); return true; };
    const boss = nodes.find(n => n.icon === 'boss'); if (boss && !shore) { const rows = SPR.keep, w = sw(rows); spr(c, rows, boss.x - (w >> 1), boss.y - boss.r - rows.length, colors); cv.lights.push({ x: boss.x, y: boss.y - boss.r - 4, r: 26, red: true }); placed.push({ x: boss.x, y: boss.y - boss.r - 7, rad: 12 }); }
    if (!shore) landmarks(c, L, R, nodes, put, free, colors, cv.lights);
    const open = (x, y, rad) => { if (x < 14 + rad || y < 14 + rad || x > W - 14 - rad || y > H - 14 - rad) return false; for (let a = 0; a < 6.283; a += 0.5) if (shore[Math.round(y + Math.sin(a) * rad) * W + Math.round(x + Math.cos(a) * rad)] > -3) return false; return shore[(y | 0) * W + (x | 0)] < -3 && !placed.some(p => Math.hypot(p.x - x, p.y - y) < p.rad + rad); };
    compass(c, L, W, H, shore ? (x, y, rad) => open(x, y, rad + 5) : free, placed);
    if (shore) for (const key of ['ship', 'serpent', 'whale', 'ship']) for (let k = 0; k < 300; k++) { const rows = SEA_SPR[key], x = Math.round(R() * W), y = Math.round(R() * H); if (!open(x, y, 11)) continue; // life at sea
      spr(c, R() < 0.5 ? rows : rows.map(r => [...r.padEnd(sw(rows), '.')].reverse().join('')), x - (sw(rows) >> 1), y - (rows.length >> 1), colors); c.fillStyle = '#a8dce0'; for (let m = -7; m <= 7; m++) if (m % 4) c.fillRect(x + m, y + rows.length - (rows.length >> 1), 1, 1); placed.push({ x, y, rad: 30 }); break; }
    // each land filled with its own map symbols: woods, mountain ranges, dunes, reeds, volcanoes, villages, castles, ruins
    const SYM = { jungle: [['tree', 9]], forest: [['tree', 9]], bog: [['tuft', 4], ['tree', 1]], volcanic: [['lm_lava', 1], ['mountain', 1], ['tuft', 1]], sand: [['lm_desert', 3], ['tuft', 1]], castle: [['castle', 1], ['hill', 2], ['tree', 2]],
      farm: [['lm_village', 1], ['hill', 2], ['tree', 2], ['tuft', 2]], mountain: [['mountain', 8], ['hill', 1]], snow: [['mountain', 6], ['tuft', 1]], water: [['tuft', 1]], ruins: [['lm_ruins', 1], ['hill', 2], ['tuft', 2]] };
    if (shore) { // the island: ranges along the borders first, then each land's own symbols, woods in thick stands with clearings; drawn back to front
      const stand = noise(W, H, 20, R), pick = opts => { let p = R() * opts.reduce((s, o) => s + o[1], 0); for (const [k, w] of opts) if ((p -= w) <= 0) return k; return opts[0][0]; };
      for (let n = 0; n < 1500; n++) { const x = R() * W | 0, y = R() * H | 0; if (border[y * W + x] && shore[y * W + x] > 9 && big(x, y) > 0.42) put(R() < 0.6 ? 'peak' : 'mountain', x, y); }
      for (let n = 0; n < 9000; n++) { const x = R() * W, y = R() * H, i = (y | 0) * W + (x | 0), bio = cv.biomeAt(x, y); if (shore[i] < 3) continue; const key = pick(LAND_SYM[bio] || LAND_SYM.forest), wood = ['tree', 'pine', 'palm', 'snowpine'].includes(key);
        if (wood ? stand(x, y) < (bio === 'forest' || bio === 'jungle' ? 0.4 : 0.6) : n > (bio === 'mountain' ? 6000 : 1400)) continue; put(key, x, y); }
      scene.sort((p, q) => p[3] - q[3]).forEach(([rows, x, y]) => spr(c, rows, x, y, colors)); return cv;
    }
    for (let n = 0; n < 2600; n++) { const x = R() * W, y = R() * H, bio = cv.biomeAt(x, y), opts = SYM[bio] || [['tuft', 1]]; let tot = opts.reduce((s, o) => s + o[1], 0), pick = R() * tot, key = opts[0][0];
      for (const [k2, w] of opts) { if ((pick -= w) <= 0) { key = k2; break; } }
      if (key === 'mountain' && put('mountain', x, y)) { put('mountain', x + 8, y + 1 + (R() - 0.5) * 3); continue; } // ranges, not single peaks
      put(key, x, y, key.startsWith('lm_') ? SPR[key] : null); }
    return cv;
  }
  // each node gets a landmark beside it that explains it: a burning keep for a siege, a lake for the tide, an X and a chest for treasure,
  // the land itself for a plain battle (a volcano in the Magma Forge, peaks in the Crags...). Which side it sits on, and mirroring, are random.
  const BIOME = { arcade: 'forest', jungle: 'jungle', swamp: 'bog', lava: 'volcanic', desert: 'sand', court: 'castle', village: 'farm', mountain: 'mountain', snow: 'snow', coast: 'water', ruins: 'ruins' };
  const LAND_LM = { arcade: 'camp', swamp: 'bog', lava: 'lava', desert: 'desert', court: 'castle', jungle: 'jungle', village: 'village', mountain: 'peaks', snow: 'peaks', coast: 'sea', ruins: 'ruins' };
  function landmarks(c, L, R, nodes, put, free, colors, lights) {
    const lake = (x, y, rx, ry, deep, hi) => { for (let j = -ry - 1; j <= ry + 1; j++) for (let i = -rx - 1; i <= rx + 1; i++) { const d = Math.hypot(i / rx, j / ry); if (d > 1.12) continue;
      c.fillStyle = d > 0.95 ? L.ink : (j < 0 && (i + j * 3) % 5 === 0) || ((i * 7 + j * 3) % 11 === 0) ? hi : deep; c.fillRect(Math.round(x + i), Math.round(y + j), 1, 1); } };
    const near = (n, rad) => { const sides = [[-1, 0], [1, 0], [-0.8, -0.7], [0.8, -0.7], [-0.8, 0.7], [0.8, 0.7]].sort(() => R() - 0.5);
      return sides.map(([dx, dy]) => [n.x + dx * (n.r + 7 + rad), n.y + dy * (n.r + 6 + rad)]); };
    for (const n of nodes) {
      if (n.icon === 'boss' || n.icon === 'tide') continue; // the boss has its keep; a tide node already sits on the water
      if (n.icon === 'siege' || n.icon === 'defend') { const wood = n.icon === 'defend', R0 = n.r + 4; // the node sits inside walls: stone for a siege (on fire), a wooden stockade to defend
        for (let a = 0; a < 6.283; a += 0.06) { const x = Math.round(n.x + Math.cos(a) * R0), y = Math.round(n.y + Math.sin(a) * R0 * 0.85); c.fillStyle = L.ink; c.fillRect(x, y, 1, 2); c.fillStyle = wood ? '#7a4a2a' : (L.stone || '#a49cb4'); c.fillRect(x, y - 1, 1, 1); }
        for (const a of [0.6, 2.5, 3.9, 5.6]) { const x = Math.round(n.x + Math.cos(a) * R0), y = Math.round(n.y + Math.sin(a) * R0 * 0.85); c.fillStyle = L.ink; c.fillRect(x - 2, y - 4, 5, 5); c.fillStyle = wood ? '#7a4a2a' : (L.stone || '#a49cb4'); c.fillRect(x - 1, y - 3, 3, 3);
          if (!wood) { c.fillStyle = '#f08a30'; c.fillRect(x, y - 6, 1, 2); c.fillStyle = '#ffe070'; c.fillRect(x, y - 5, 1, 1); } else { c.fillStyle = '#b8322a'; c.fillRect(x, y - 7, 2, 2); c.fillStyle = L.ink; c.fillRect(x - 1, y - 7, 1, 3); } }
        if (!wood) lights.push({ x: n.x, y: n.y - 6, r: 14, red: true }); continue; }
      const key = SPR['lm_' + n.icon] ? n.icon : null; if (!key) continue; // plain battles: the land around them says it all
      if (key === 'tide' || key === 'sea' || key === 'bog') { const bog = key === 'bog', rx = bog ? 7 : 9, ry = bog ? 4 : 5;
        for (const [x, y] of near(n, rx)) if (free(x, y, rx)) { lake(x, y, rx, ry, bog ? '#3a5a2a' : L.river, bog ? '#7a9a3a' : L.riverHi);
          if (bog) for (const k of [-5, -2, 4]) { c.fillStyle = L.greenDark || L.ink; c.fillRect(Math.round(x + k), Math.round(y - ry - 2), 1, 3); } // reeds
          else { c.fillStyle = '#f4fbff'; for (const k of [-3, 0, 3]) c.fillRect(Math.round(x + k), Math.round(y - 1 + (k & 1)), 2, 1); } // wave crests
          break; }
        continue; }
      if (key === 'jungle') { for (const [x, y] of near(n, 3)) { let k = 0; for (const [ox, oy] of [[0, 0], [4, 2], [-4, 2], [1, -4], [5, -3], [-3, -3]]) if (put('tree', x + ox, y + oy)) k++; if (k) break; } continue; }
      if (key === 'peaks') { for (const [x, y] of near(n, 8)) if (put('mountain', x, y)) { put('mountain', x + 8, y + 2); break; } continue; } // the climb ahead
      const base = key === 'castle' ? SPR.castle : SPR['lm_' + key], rows = R() < 0.5 ? base : base.map(r => [...r].reverse().join('')), rad = Math.max(sw(rows), rows.length) / 2 + 1;
      for (const [x, y] of near(n, rad)) if (put(null, x, y, rows)) {
        if (key === 'siege' || key === 'rest' || key === 'lava') lights.push({ x: Math.round(x), y: Math.round(y) - 3, r: 10, red: key === 'siege' });
        if (key === 'treasure') lights.push({ x: Math.round(x) + 3, y: Math.round(y), r: 9 });
        break; }
    }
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
  function paintRoads(c, L, segs, land) {
    if (land) { // the island: bolder dashes with a dark edge, so they show on every kind of ground; your own trail is drawn last
      for (const [ax, ay, bx, by, trail, ra, rb] of [...segs].sort((p, q) => p[4] - q[4])) { const len = Math.hypot(bx - ax, by - ay), dots = [];
        for (let s = ra; s < len - rb; s++) if (trail || s % 6 < 3) dots.push([Math.round(ax + (bx - ax) * s / len), Math.round(ay + 5 + (by - ay) * s / len)]);
        c.fillStyle = trail ? '#4a0e0a' : '#54381e'; for (const [x, y] of dots) c.fillRect(x, y + 1, 2, 2); c.fillStyle = trail ? '#ff4a30' : '#f2d698'; for (const [x, y] of dots) c.fillRect(x, y, 2, 2); }
      return; }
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

  // the island's stops: the place itself on a coloured plate. The plate glows when you can go there, greys out behind you.
  function paintPlaces(c, L, nodes, t, hover) {
    const colors = pal(L), grey = {}; for (const k in colors) grey[k] = k === 'k' ? colors[k] : dull(colors[k]);
    const oval = (x, y, rx, ry, col) => { c.fillStyle = col; for (let j = -ry; j <= ry; j++) { const w = Math.round(rx * Math.sqrt(1 - (j * j) / ((ry + 0.4) * (ry + 0.4)))); c.fillRect(x - w, y + j, w * 2 + 1, 1); } };
    for (const n of [...nodes].sort((a, b) => a.y - b.y)) {
      const rows = PLACE[n.icon] || PLACE.table, w = sw(rows), h = rows.length, past = n.done && !n.cur, x = n.x, by = n.y + 7, rx = (w >> 1) + 4, pulse = Math.floor(t * 2.5) % 2, base = NODE_FILL[n.icon] || NODE_FILL.table;
      if (n.reach || n.cur) oval(x, by, rx + 3, 8, n.cur ? '#ffffff' : pulse ? '#fff0a0' : '#e0a030'); if (n === hover) oval(x, by, rx + 3, 8, '#ffffff');
      oval(x, by, rx + 1, 6, L.ink); oval(x, by, rx, 5, past ? dull(base) : base); oval(x, by, rx - 2, 3, 'rgba(20,8,4,.28)');
      const hop = n.reach && n === hover ? 1 : 0; spr(c, rows, x - (w >> 1), by + 2 - h - hop, past ? grey : colors);
      if (past) { c.fillStyle = L.trail; for (let k = -4; k <= 4; k++) { c.fillRect(x + k, by - 5 + k, 2, 1); c.fillRect(x + k, by - 5 - k, 2, 1); } }
      if (n.reach) { const ay = by - h - 5 - pulse; c.fillStyle = L.ink; for (let j = 0; j < 5; j++) c.fillRect(x - 4 + j, ay - 2 + j, 9 - j * 2, 1); c.fillStyle = '#ffe070'; for (let j = 0; j < 3; j++) c.fillRect(x - 2 + j, ay - 1 + j, 5 - j * 2, 1); } // an arrow: you can go here
      if (n.cur) { const px = x + (w >> 1) + 1, top = by - h - 3, wave = Math.floor(t * 4) % 2; c.fillStyle = L.ink; c.fillRect(px, top, 1, h + 3); c.fillStyle = '#e03a30'; for (let j = 0; j < 5; j++) c.fillRect(px + 1, top + j, 7 - (j === (wave ? 1 : 3) ? 1 : 0), 1); } // your banner
    }
  }

  // ---------- entry point from mapScreen ----------
  const paperCache = {}; // the last island painted: it only changes with the act
  window.drawPixelMap = function (wrap, o) {
    if (!wrap || typeof RUN === 'undefined' || !RUN) return;
    const L = MAP_LOOKS[RUN.act] || OLD_MAP, W = Math.round(o.W * K), H = Math.round(o.H * K);
    const seed = RUN.act * 7919 + mapSeed(RUN.map);
    const nodes = [], segs = [], byKey = {};
    RUN.map.forEach((row, r) => row.forEach((n, i) => {
      const nd = { x: Math.round(o.X(n) * K), y: Math.round(o.Y(r, n) * K), r: o.land ? (n.type === 'boss' ? 16 : 11) : n.type === 'boss' ? 11 : 8, reach: o.isReach(r, i), done: n.done, cur: r === RUN.row && i === RUN.col,
        theme: n.theme ? THEMES[n.theme] : null, icon: n.theme || n.type, type: n.type, zone: n.zone, biome: n.theme === 'tide' ? 'water' : BIOME[n.zone] || 'farm' };
      nodes.push(nd); byKey[r + ',' + i] = nd;
    }));
    RUN.map.forEach((row, r) => row.forEach((n, i) => n.next.forEach(j => { const a = byKey[r + ',' + i], b = byKey[(r + 1) + ',' + j];
      segs.push([a.x, a.y, b.x, b.y, n.done && (RUN.map[r + 1][j].done || o.isReach(r + 1, j)), a.r, b.r]); })));
    const ck = seed + '@' + W, hit = o.land && paperCache.key === ck, paper = hit ? paperCache.cv : paintPaper(W, H, L, rng(seed), nodes, segs, o.land); window.MAP_PAPER = paper; window.MAP_NODES = nodes; // for the lab and debugging
    if (L.night && !hit) { const pc = paper.getContext('2d'), mask = document.createElement('canvas'); mask.width = W; mask.height = H; mask.getContext('2d').drawImage(paper, 0, 0); pc.globalCompositeOperation = 'multiply'; pc.fillStyle = o.land ? '#d8cce4' : L.night; pc.fillRect(0, 0, W, H); pc.globalCompositeOperation = 'destination-in'; pc.drawImage(mask, 0, 0); pc.globalCompositeOperation = 'source-over'; } // cool shadow over everything; the lights warm it back up
    if (o.land) { if (!hit) { paperCache.key = ck; paperCache.cv = paper; } } else paintRoads(paper.getContext('2d'), L, segs);
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.className = 'pixmap'; wrap.classList.add('pix'); wrap.prepend(cv);
    const c = cv.getContext('2d');
    const roads = o.land ? document.createElement('canvas') : null; if (roads) { roads.width = W; roads.height = H; paintRoads(roads.getContext('2d'), L, segs, true); } // kept apart, so the painted land can be reused as you walk
    let hover = null;
    wrap.querySelectorAll('.node').forEach(g => { const nd = byKey[g.dataset.r + ',' + g.dataset.i]; g.addEventListener('mouseenter', () => hover = nd); g.addEventListener('mouseleave', () => { if (hover === nd) hover = null; }); });
    const t0 = performance.now(), motes = Array.from({ length: 34 }, (_, i) => ({ x: 10 + Math.random() * (W - 20), y: Math.random() * H, v: 2 + Math.random() * 5, w: 1 + Math.random() * 2, p: Math.random() * 6, col: i % 3 ? '#ffb84a' : '#8af0c0' }));
    (function frame(now) {
      if (!cv.isConnected) return;
      const tt = (now - t0) / 1000; c.clearRect(0, 0, W, H); c.drawImage(paper, 0, 0); if (roads) c.drawImage(roads, 0, 0);
      c.globalCompositeOperation = 'lighter'; // warm candlelight on the places you can go, and lit windows in the castles
      for (const l of paper.lights) { const R0 = l.r * (1 + Math.sin(tt * 5 + l.x) * 0.06), gr = c.createRadialGradient(l.x, l.y, 0, l.x, l.y, R0);
        gr.addColorStop(0, l.red ? 'rgba(255,60,40,.32)' : 'rgba(255,170,60,.28)'); gr.addColorStop(1, 'rgba(255,120,40,0)'); c.fillStyle = gr; c.fillRect(l.x - R0, l.y - R0, R0 * 2, R0 * 2); }
      for (const n of nodes) if (n.reach || n.cur) { const R0 = n.r * (n.cur ? 2.2 : 2.6) * (1 + Math.sin(tt * 3 + n.x) * 0.08), gr = c.createRadialGradient(n.x, n.y, 0, n.x, n.y, R0), [a, b, d] = L.glow;
        gr.addColorStop(0, `rgba(${a},${b},${d},${n.cur ? 0.25 : 0.35})`); gr.addColorStop(1, `rgba(${a},${b},${d},0)`); c.fillStyle = gr; c.fillRect(n.x - R0, n.y - R0, R0 * 2, R0 * 2); }
      c.globalCompositeOperation = 'source-over'; (o.land ? paintPlaces : paintNodes)(c, L, nodes, tt, hover);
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
    { const mx = Math.round(W * 0.8), my = 34; for (let j = -15; j <= 15; j++) for (let i = -15; i <= 15; i++) { const d = Math.hypot(i, j); if (d < 10.5) px(mx + i, my + j, 1, 1, d > 9 ? '#d8c8a8' : (i + j * 0.6 > 3 ? '#c8b898' : '#f4ead0')); } // moon, no halo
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
