'use strict';
// ===== The act-end dungeon, played (see .tome/dungeon.md, "Building it into the game") =====
// A battle whose node has dunMap (a map from DUNGEON.makeDungeon) is a dungeon: every lit cell is a room, one very simple table
// (DUN_ROOMS), and the stacked screens (swapScreen, the slide) carry the ball from room to room. Doors are open table parts, no keys:
//   L / R  a gap in the side wall (y DUN_DOOR). Through it the ball slides sideways into the next room and comes in at the matching
//          door, keeping its speed. The right door crosses the shooter lane; only a ball from the playfield (b.field) goes through.
//   U      the trapdoor (the stacked-screen hatch), always open. Roll over it and the ball comes up from the bottom of the room above.
//   D      no part: a drain in a room you climbed into drops the ball to the top of the room below. Never lost, never costs HP.
// A drain in a room with nothing below is a real drain. The boss lair is sealed once you are in (its door shuts behind you): the
// quest's first chapter (Find the Boss Lair) is done and the act's boss battle starts there. Monsters only come out in the lair.
// Treasure rooms pay gold the first time you get in. The minimap (rooms seen, doors, where you are) is drawn by drawDunMap here (2D)
// and in js/pixel.js.
const DUN_DOOR = [292, 372]; // the side-door gap: top and bottom of the opening in the side walls (table units)
const DUN_ROOMS = ['dunHall', 'dunCrypt', 'dunWell'];
const DUN_LAIR = 'arena', DUN_TREASURE_GOLD = 25;
const DUN_DIR = { L: [-1, 0], R: [1, 0], U: [0, -1], D: [0, 1] };

// which table a room is: x + 2y mod 3, so rooms side by side and rooms one above the other are always different tables
function dunRoomKey(d, i) { const c = d.cells[i]; return DUN_ROOMS[(c.x + 2 * c.y + (d.seed >>> 0)) % DUN_ROOMS.length]; }
// a dungeon battle's node: the map, the quest (find the lair, then the act's boss), the lair layout
function dunNode(base, opt = {}) {
  const d = DUNGEON.makeDungeon({ w: opt.w || 4, h: opt.h || 3, seed: opt.seed }), boss = base.bossKind === 'glutton';
  const fight = boss ? { kind: 'glutton', n: 10, label: 'Pound The Glutton 10 times', icon: '👄' } : { kind: 'enemy', n: 8, label: 'Slay 8 ' + ZONES[base.zone].enemy.name + 's', icon: '⚔' };
  return Object.assign(base, { dunMap: d, layout: dunRoomKey(d, d.start), lairLayout: base.lairLayout || DUN_LAIR,
    chapters: [{ kind: 'lair', n: 1, label: 'Find the Boss Lair ☠', icon: '🗝' }, fight] });
}

Object.assign(PinTable.prototype, {
  dunSetup() { const d = this.node.dunMap, N = this.node;
    this.dun = { d, seen: new Set([d.start]), lair: false, loot: new Set() };
    this.screens = d.cells.map((c, i) => c.on ? { key: i === d.boss ? N.lairLayout || DUN_LAIR : dunRoomKey(d, i), climb: CLIMB_NEED, open: true, cell: c, land: N.zone,
      name: i === d.boss ? 'Boss Lair' : c.kind === 'start' ? 'Entrance' : c.kind === 'treasure' ? 'Treasure Room' : 'Room ' + (c.x + 1) + '-' + (d.h - c.y) } : null);
    this.level = d.start; const S = this.screens[d.start]; this.L = LAYOUTS[S.key]; this.layoutKey = S.key;
    this.build(); S.hatch = this.dunHatch(); },
  dunCell() { return this.dun.d.cells[this.level]; },
  dunDoors() { return this.dun && this.level !== this.dun.d.boss ? this.dunCell().exits : {}; }, // the lair is sealed
  dunHatch() { return this.dunDoors().U ? { x: 222, y: 150 } : null; },
  // a ball at a door: through the side-door gap, or over the open trapdoor
  dunSense(b) { if (this.trans || this.over || b.ramp || b.heldBy || b.captured > 0) return false;
    if (b.x < 424) b.field = true; // came out of the shooter lane: now it can take the right door (a ball still in the lane never can)
    const ex = this.dunDoors(), band = b.y > DUN_DOOR[0] - 6 && b.y < DUN_DOOR[1] + 6;
    if (ex.L && band && b.x < 12) return this.dunGo('L', b);
    if (ex.R && band && b.field && b.x > 428) return this.dunGo('R', b);
    const h = this.screens[this.level].hatch; if (ex.U && h && !b.inLane() && Math.hypot(b.x - h.x, b.y - h.y) <= 13) return this.dunGo('U', b);
    return false; },
  dunFall(b) { // a drain: with a room below and no other ball still in play, the ball falls into it
    if (!this.dun || this.over || this.dun.lair || !this.dunCell().exits.D || this.balls.some(x => x !== b && !x.inLane())) return false;
    if (!this.trans) this.dunGo('D', b); return true; },
  dunGo(dir, b) { if (this.trans) return true; const d = this.dun.d, c = this.dunCell(), [dx, dy] = DUN_DIR[dir], to = (c.y + dy) * d.w + c.x + dx;
    const sp = Math.hypot(b.vx, b.vy), vx = b.vx, vy = b.vy, y = Math.max(DUN_DOOR[0] + 12, Math.min(DUN_DOOR[1] - 12, b.y)), x = b.x;
    if (dir === 'R') b.x = 424; if (dir === 'L') b.x = Math.max(b.x, 12); // held in the doorway while the rooms slide
    const go = [b, ...this.balls.filter(o => o !== b && !o.inLane())]; // multiball: every ball in play goes through with it
    this.goScreen(to, () => {
      go.forEach((o, i) => { const k = i * 18; Object.assign(o, { ramp: null, heldBy: null, captured: 0, frozen: 0, z: 0, stuck: null, field: true });
        if (dir === 'L') Object.assign(o, { x: 414 - k, y, vx, vy }); // in at the right-hand door of the room on the left, still moving left
        else if (dir === 'R') Object.assign(o, { x: 31 + k, y, vx, vy });
        else if (dir === 'U') Object.assign(o, { x: 222 + (i % 2 ? k : -k), y: 690, vx: vx * 0.3, vy: -Math.max(1000, Math.min(1500, sp)) }); // up through the floor of the room above
        else Object.assign(o, { x: Math.max(60, Math.min(380, x)) + (i % 2 ? k : -k), y: 70, vx: Math.max(-200, Math.min(200, vx * 0.4)), vy: 150 }); }); // a fall: in at the top of the room below
      this.saveUntil = Math.max(this.saveUntil || 0, this.time + (dir === 'U' ? 3 : 1.5));
      this.dunEnter(to, dir); }, dir);
    return true; },
  dunEnter(i, dir) { const D = this.dun, c = D.d.cells[i], first = !D.seen.has(i); D.seen.add(i);
    this.sfx('piece', 0.5, 222);
    if (i === D.d.boss) return this.dunLair();
    this.banner((dir === 'D' ? 'DOWN TO ' : first ? '' : 'BACK IN ') + this.screens[i].name.toUpperCase());
    if (c.kind === 'treasure' && !D.loot.has(i)) { D.loot.add(i); this.addGold(DUN_TREASURE_GOLD); this.banner('💰 TREASURE! +' + DUN_TREASURE_GOLD + ' GOLD'); } },
  dunLair() { const D = this.dun; D.lair = true; this.shake = Math.max(this.shake || 0, 0.4);
    this.banners.length = 0; this.banner('THE BOSS LAIR! THE DOOR SLAMS SHUT'); this.progress('lair', 1);
    if (this.node.bossKind === 'glutton' && !this.glut) this.gluttonSetup();
    this.enemyT = Math.min(this.enemyT, 1.5); },
  // 2D: the door openings, then the minimap in the top-left corner (outside the arch)
  drawDun(ctx) { const ex = this.dunDoors(), [y0, y1] = DUN_DOOR, t = this.time, gl = 0.55 + 0.35 * Math.sin(t * 5);
    for (const [k, x, w, dx] of [['L', 2, 18, -1], ['R', 425, 35, 1]]) { if (!ex[k]) continue;
      ctx.fillStyle = '#0c0812'; ctx.fillRect(x, y0, w, y1 - y0); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(x, y0, w, y1 - y0);
      const n = this.dunNext(k), ax = k === 'L' ? 11 : 443, ay = (y0 + y1) / 2;
      ctx.fillStyle = `rgba(255,216,74,${gl})`; ctx.beginPath(); ctx.moveTo(ax + dx * 7, ay); ctx.lineTo(ax - dx * 5, ay - 9); ctx.lineTo(ax - dx * 5, ay + 9); ctx.closePath(); ctx.fill();
      if (n != null && n === this.dun.d.boss && this.dun.seen.has(n)) { ctx.fillStyle = '#ff6a6a'; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center'; ctx.fillText('☠', ax, y0 - 6); } }
    const h = this.screens[this.level].hatch; if (h) { ctx.fillStyle = `rgba(255,210,70,${0.6 + 0.3 * Math.sin(t * 6)})`; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(h.x, h.y, 14, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK; ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('↑', h.x, h.y + 1); ctx.textBaseline = 'alphabetic'; }
    this.drawDunMap(ctx, 6, 6, 16);
    ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'right'; ctx.fillText(this.screens[this.level].name, 414, 250); ctx.textAlign = 'left';
    if (this.screenFade > 0) { ctx.fillStyle = `rgba(0,0,0,${this.screenFade / 0.35})`; ctx.fillRect(-20, -20, TW + 40, TH + 40); } },
  dunNext(dir) { const d = this.dun.d, c = this.dunCell(), [dx, dy] = DUN_DIR[dir]; return c.exits[dir] ? (c.y + dy) * d.w + c.x + dx : null; },
  // what the minimap shows: rooms seen (and the doors out of them), rooms you know are there (behind a door of a room seen), the room you are in
  dunMapInfo() { const D = this.dun, d = D.d, known = new Set();
    for (const i of D.seen) for (const k of Object.keys(d.cells[i].exits)) { const [dx, dy] = DUN_DIR[k], c = d.cells[i]; known.add((c.y + dy) * d.w + c.x + dx); }
    return d.cells.map((c, i) => ({ c, i, cur: i === this.level, seen: D.seen.has(i), known: !D.seen.has(i) && known.has(i), boss: i === d.boss, loot: c.kind === 'treasure' && !D.loot.has(i), start: c.kind === 'start' })); },
  drawDunMap(ctx, ox, oy, step) { const d = this.dun.d, cs = step - 5, blink = Math.floor(this.time * 3) % 2;
    ctx.fillStyle = 'rgba(12,8,18,.82)'; ctx.fillRect(ox - 3, oy - 3, d.w * step + 3, d.h * step + 3);
    for (const m of this.dunMapInfo()) { if (!m.seen && !m.known) continue; const x = ox + m.c.x * step, y = oy + m.c.y * step;
      ctx.fillStyle = m.cur ? (blink ? '#ffd84a' : '#ffb830') : m.seen ? '#8a7a90' : '#2a2230'; ctx.fillRect(x, y, cs, cs);
      ctx.strokeStyle = m.seen ? '#d8c8e0' : '#5a4a60'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, cs - 1, cs - 1);
      if (m.seen) { ctx.fillStyle = '#d8c8e0'; const e = m.c.exits; // doors: little bridges to the next room
        if (e.R) ctx.fillRect(x + cs, y + cs / 2 - 1.5, step - cs, 3); if (e.D) ctx.fillRect(x + cs / 2 - 1.5, y + cs, 3, step - cs); }
      const icon = m.boss ? '☠' : m.loot && m.seen ? '$' : m.start ? '▶' : ''; if (icon) { ctx.fillStyle = m.boss ? '#ff6a6a' : m.loot ? '#ffd84a' : '#9af0a8'; ctx.font = 'bold 9px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(icon, x + cs / 2, y + cs / 2 + 0.5); ctx.textBaseline = 'alphabetic'; } } },
});
