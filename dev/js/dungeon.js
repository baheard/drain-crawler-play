// The act-end dungeon: a Metroidvania map for pinball (the owner, 2026-12-12). See .tome/dungeon.md.
// A grid of rooms; each room is a pinball table. The ball leaves a room out of the LEFT or RIGHT wall (side doors) or UP through the top (a ramp/hatch).
// Draining in a room you climbed into drops the ball back down to the room below ("fall"), never off the map; draining in a room with nothing below is a real drain.
// Every map is random, and every map is checked: makeDungeon() only returns a map that passes checkDungeon(), so it can never be impossible.
// Works in the browser (global DUNGEON) and in node (require) for the tests in tools/dungeon-test.mjs.
(function () {
  const DIRS = { L: [-1, 0], R: [1, 0], U: [0, -1], D: [0, 1] }, BACK = { L: 'R', R: 'L', U: 'D', D: 'U' };
  const rng = seed => { let a = seed >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  // the owner (2026-12-12): the dungeon is a series of very simple pinball rooms you travel through to reach the boss: no themes, no slice jobs, no complex objectives.
  // So by default a map is an entrance, plain rooms, 1-2 treasure rooms off the main route (the owner: a reason to explore), and the boss. Seal shards and a shrine are options (shards: n, extras: true), off by default; treasure: 0 turns treasure off.
  const ROOM = { // room kinds
    start: { icon: '▶', name: 'Entrance' }, boss: { icon: '☠', name: 'Boss Lair' }, key: { icon: '🗝', name: 'Seal Room', note: 'holds a seal shard; an elite guards it' },
    treasure: { icon: '💰', name: 'Treasure', note: 'a relic or gold' }, shrine: { icon: '✚', name: 'Shrine', note: 'heal, or refill the pouch' }, room: { icon: '·', name: 'Room' } };

  function makeDungeon(opt = {}) {
    const W = opt.w || 4, H = opt.h || 4, seeds = opt.seed ?? Math.floor(Math.random() * 1e9);
    for (let tries = 0; tries < 200; tries++) { const d = build(W, H, seeds + tries * 7919, opt); const bad = checkDungeon(d); if (!bad.length) { d.tries = tries + 1; return d; } }
    throw new Error('dungeon: no valid map in 200 tries');
  }

  function build(W, H, seed, opt) {
    const r = rng(seed), ri = n => Math.floor(r() * n), id = (x, y) => y * W + x;
    const cells = Array.from({ length: W * H }, (_, i) => ({ x: i % W, y: Math.floor(i / W), on: false, exits: {}, kind: 'room', depth: -1 }));
    const at = (x, y) => x >= 0 && y >= 0 && x < W && y < H ? cells[id(x, y)] : null;
    const link = (a, d) => { const [dx, dy] = DIRS[d], b = at(a.x + dx, a.y + dy); a.exits[d] = true; b.exits[BACK[d]] = true; b.on = true; return b; };

    // 1. The main route: from the bottom row up to the top, moving only LEFT, RIGHT and UP, so it can always be climbed without falling.
    let c = at(ri(W), H - 1); c.on = true; c.kind = 'start'; const path = [c];
    while (c.y > 0) {
      const steps = ri(W), dir = r() < 0.5 ? 'L' : 'R'; // wander sideways along this floor, then climb
      for (let i = 0; i < steps; i++) { const [dx] = DIRS[dir], n = at(c.x + dx, c.y); if (!n || n.on) break; c = link(c, dir); path.push(c); }
      c = link(c, 'U'); path.push(c);
    }
    { const steps = ri(W - 1), dir = r() < 0.5 ? 'L' : 'R'; for (let i = 0; i < steps; i++) { const [dx] = DIRS[dir], n = at(c.x + dx, c.y); if (!n || n.on) break; c = link(c, dir); path.push(c); } } // a walk along the top floor
    c.kind = 'boss'; path.forEach((p, i) => { p.onPath = true; p.depth = i; });
    const bossDoor = path[path.length - 2], bossDir = Object.keys(DIRS).find(d => { const [dx, dy] = DIRS[d]; return at(bossDoor.x + dx, bossDoor.y + dy) === c; });

    // 2. Side branches grow off rooms already on the map until it is about FILL full; the rest is solid rock (gives each map its shape).
    const fill = opt.fill ?? 0.8, want = Math.round(W * H * fill);
    for (let guard = 0; cells.filter(x => x.on).length < want && guard < 500; guard++) {
      const on = cells.filter(x => x.on && x.kind !== 'boss'), a = on[ri(on.length)], ds = Object.keys(DIRS).filter(d => { const [dx, dy] = DIRS[d], b = at(a.x + dx, a.y + dy); return b && !b.on; });
      if (!ds.length) continue; const d = ds[ri(ds.length)], b = link(a, d); b.depth = a.depth + 1; b.from = a;
    }
    // 3. A few shortcuts between neighbouring rooms make loops (never into the boss lair: it has one door).
    for (let i = 0, n = opt.loops ?? 1 + ri(3); i < n * 6 && n > 0; i++) {
      const on = cells.filter(x => x.on && x.kind !== 'boss'), a = on[ri(on.length)], d = ['L', 'R', 'U'][ri(3)], [dx, dy] = DIRS[d], b = at(a.x + dx, a.y + dy);
      if (b && b.on && b.kind !== 'boss' && !a.exits[d]) { link(a, d); n--; }
    }
    // 4. The boss door is sealed. Its seal shards sit in the dead ends farthest from the main route; dead ends that are left get treasure, and one room gets a shrine.
    const dist = bfs(cells, W, H, c0 => c0.kind === 'start', { noFall: false, lockedAt: null });
    const dd = { cells, w: W, h: H }, climbFromStart = reach(dd, id(path[0].x, path[0].y), { noFall: true }), toDoor = id(bossDoor.x, bossDoor.y);
    const fair = x => climbFromStart.has(id(x.x, x.y)) && reach(dd, id(x.x, x.y), { noFall: true }).has(toDoor); // a shard room you can climb to, and climb back out of towards the boss
    const deadEnds = cells.filter(x => x.on && !x.onPath && Object.keys(x.exits).length === 1 && fair(x)).sort((a, b) => dist[id(b.x, b.y)] - dist[id(a.x, a.y)]);
    const shards = opt.shards ? Math.min(opt.shards, Math.max(1, deadEnds.length)) : 0;
    const side = cells.filter(x => x.on && !x.onPath && fair(x)).sort((a, b) => dist[id(b.x, b.y)] - dist[id(a.x, a.y)]);
    const keyRooms = (deadEnds.length ? deadEnds : side).slice(0, shards); keyRooms.forEach(k => k.kind = 'key');
    const treasure = opt.treasure ?? (1 + ri(2)); // the owner (2026-12-12): treasure in some rooms, a reason to explore beyond the straight run to the boss. In the dead ends farthest off the main route
    deadEnds.filter(x => x.kind === 'room').slice(0, treasure).forEach(x => x.kind = 'treasure');
    if (treasure && !cells.some(x => x.kind === 'treasure')) { const sr = cells.filter(x => x.on && !x.onPath && x.kind === 'room' && fair(x)), sr2 = cells.filter(x => x.on && !x.onPath && x.kind === 'room'), pick = sr.length ? sr : sr2.length ? sr2 : cells.filter(x => x.on && x.kind === 'room'); if (pick.length) pick[ri(pick.length)].kind = 'treasure'; } // every map has loot to find
    if (opt.extras) { const mid = cells.filter(x => x.on && x.kind === 'room'); if (mid.length) mid[ri(mid.length)].kind = 'shrine'; }
    cells.forEach(x => { delete x.from; });
    return { w: W, h: H, seed, cells, start: id(path[0].x, path[0].y), boss: id(c.x, c.y), lock: { room: id(bossDoor.x, bossDoor.y), dir: bossDir, need: keyRooms.length }, path: path.map(p => id(p.x, p.y)) };
  }

  // Moves from a room: L and R both ways; U climbs; D is a fall (drain in a room you climbed into drops you to the room below).
  function moves(d, i, { noFall, lockedAt, keys }) {
    const c = d.cells[i], out = [];
    for (const dir of Object.keys(c.exits)) {
      if (dir === 'D' && noFall) continue;
      if (lockedAt && i === lockedAt.room && dir === lockedAt.dir && (keys || 0) < lockedAt.need) continue;
      const [dx, dy] = DIRS[dir]; out.push((c.y + dy) * d.w + c.x + dx);
    }
    return out;
  }
  function bfs(cells, W, H, isStart, o) { const d = { cells, w: W, h: H }, dist = cells.map(() => Infinity), q = [];
    cells.forEach((c, i) => { if (c.on && isStart(c)) { dist[i] = 0; q.push(i); } });
    while (q.length) { const i = q.shift(); for (const j of moves(d, i, o)) if (dist[j] === Infinity) { dist[j] = dist[i] + 1; q.push(j); } } return dist; }
  const reach = (d, from, o) => { const seen = new Set([from]), q = [from]; while (q.length) { const i = q.shift(); for (const j of moves(d, i, o)) if (!seen.has(j)) { seen.add(j); q.push(j); } } return seen; };

  // The rules every map must pass. Returns a list of what is wrong ([] = a good map).
  function checkDungeon(d) {
    const bad = [], on = d.cells.map((c, i) => c.on ? i : -1).filter(i => i >= 0), lock = d.lock;
    for (const i of on) { const c = d.cells[i]; // 1. doors match on both sides and never lead off the map or into rock
      if (!Object.keys(c.exits).length) bad.push(`room ${i} has no door`);
      for (const dir of Object.keys(c.exits)) { const [dx, dy] = DIRS[dir], x = c.x + dx, y = c.y + dy, n = x >= 0 && y >= 0 && x < d.w && y < d.h ? d.cells[y * d.w + x] : null;
        if (!n || !n.on) bad.push(`room ${i} door ${dir} leads nowhere`); else if (!n.exits[BACK[dir]]) bad.push(`room ${i} door ${dir} is one-sided`); } }
    if (d.cells[d.start].y !== d.h - 1) bad.push('the entrance is not on the bottom floor');
    if (d.cells[d.boss].y !== 0) bad.push('the boss is not on the top floor');
    if (Object.keys(d.cells[d.boss].exits).length !== 1) bad.push('the boss lair must have exactly one door');
    // 2. Every seal shard can be reached from the entrance without passing the sealed door.
    const free = reach(d, d.start, { noFall: true, lockedAt: lock, keys: 0 }), keys = on.filter(i => d.cells[i].kind === 'key');
    if (keys.length !== lock.need) bad.push('shard count does not match the seal');
    if (lock.need) {
    for (const k of keys) { if (!free.has(k)) bad.push(`shard room ${k} cannot be climbed to before the seal`);
      if (!reach(d, k, { noFall: true, lockedAt: lock, keys: lock.need }).has(d.boss)) bad.push(`from shard room ${k} you cannot climb on to the boss`); }
    if (free.has(d.boss)) bad.push('the boss can be reached without the shards'); }
    // 3. With the shards, the boss can be reached by CLIMBING alone (left, right, up; no falls needed).
    if (!reach(d, d.start, { noFall: true, lockedAt: lock, keys: lock.need }).has(d.boss)) bad.push('the boss cannot be reached by climbing');
    // 4. Nothing is a trap: from every room you can still get to the boss (falls allowed), so no room ever strands the ball.
    for (const i of on) if (i !== d.boss && !reach(d, i, { lockedAt: lock, keys: lock.need }).has(d.boss)) bad.push(`room ${i} is a trap`);
    // 5. Every room on the map can be reached from the entrance.
    const all = reach(d, d.start, { lockedAt: lock, keys: lock.need }); for (const i of on) if (!all.has(i)) bad.push(`room ${i} cannot be reached`);
    return bad;
  }

  function asciiDungeon(d) { // for tests and the console: [▶] rooms, = and | doors, ### rock
    const icon = { start: 'S', boss: 'B', key: 'K', treasure: 'T', shrine: '+', room: ' ' }; let s = '';
    for (let y = 0; y < d.h; y++) { let row = '', below = '';
      for (let x = 0; x < d.w; x++) { const c = d.cells[y * d.w + x];
        row += c.on ? `[${icon[c.kind]}]` : '###'; row += x < d.w - 1 ? (c.exits.R ? '=' : ' ') : '';
        below += (c.on && c.exits.D ? ' | ' : '   ') + (x < d.w - 1 ? ' ' : ''); }
      s += row + '\n' + (y < d.h - 1 ? below + '\n' : ''); }
    return s;
  }

  const API = { makeDungeon, checkDungeon, asciiDungeon, ROOM };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else window.DUNGEON = API;
})();
