'use strict';
// ===== Test Lab: a searchable list of every table, relic, potion, hero, ability and enchantment, =====
// ===== with buttons to jump straight into any table and to give yourself any item.            =====
// A lab run is marked RUN.lab: it is never saved and never earns achievements, so it can't touch a real run.
const LAB = { hero: 'bruiser', enemies: true, type: 'table', act: 1, q: '', open: { tables: true }, stash: null, tab: 'play', levels: 1, theme: '', stack: [], lv: 0, last: null, kit: 'v:bruiser', pick: { l: 'groveHall', z: 'arcade' }, dirty: false };

// Floating 🧪 button on every screen. From a real run it parks the run (and stops a battle in progress);
// "← Back" in the lab puts it back exactly where it was (a battle restarts from its intro, like Continue).
function labOpen() {
  const t = window.DC && DC.t, inBattle = t && !t.stopped && !t.over && document.querySelector('.tablescreen');
  if (RUN && !RUN.lab) {
    if (inBattle && !RUN.lab) {
      const b = document.getElementById('lab-fab');
      if (!b.dataset.arm) { b.dataset.arm = 1; b.textContent = '🧪 Leave battle? Click again'; setTimeout(() => { delete b.dataset.arm; labFab(); }, 2500); return; }
    }
    LAB.stash = RUN;
  }
  if (inBattle) t.stop();
  labScreen();
}
function labBack() {
  const t = window.DC && DC.t; if (t && !t.stopped) t.stop();
  if (LAB.stash) { RUN = LAB.stash; LAB.stash = null;
    if (RUN.inBattle) { // restart the battle from the pre-battle save, like Continue, so HP/balls lost in the abandoned attempt come back
      try { const sv = JSON.parse(localStorage.getItem(SAVE_KEY)); if (sv && sv.inBattle) RUN = sv; } catch (e) { }
      return tableIntro(RUN.map[RUN.row][RUN.col], RUN.row); }
    return RUN.row >= 0 || RUN.map ? mapScreen() : titleScreen(); }
  RUN = null; titleScreen();
}
function labFab() {
  let b = document.getElementById('lab-fab');
  if (!b) { b = document.createElement('button'); b.id = 'lab-fab'; b.title = 'Test Lab: every table and item';
    b.style.cssText = 'position:fixed;right:10px;bottom:10px;z-index:50;font:700 14px "Fredoka",system-ui;padding:6px 10px;border:3px solid #14081f;border-radius:10px;background:#7a4ad0;color:#fff;box-shadow:0 3px 0 #14081f;cursor:pointer;opacity:.85';
    b.onclick = e => { e.stopPropagation(); labOpen(); b.blur(); }; document.body.appendChild(b); }
  delete b.dataset.arm; b.textContent = '🧪 Lab';
  b.style.display = document.querySelector('.lab') ? 'none' : '';
}
new MutationObserver(() => labFab()).observe(document.getElementById('app'), { childList: true });
labFab();
{ const q = new URLSearchParams(location.search); if (q.get('lab') && LAYOUTS[q.get('lab')]) { LAB.pick = { l: q.get('lab'), z: ZONES[q.get('zone')] ? q.get('zone') : 'arcade' }; LAB.last = { ...LAB.pick }; setTimeout(() => labBattle(LAB.pick.z, LAB.pick.l), 0); } } // editor.html "Play it in the game"

function labRun(charId) {
  const c = CHARACTERS[charId], stats = BASE_STATS(); stats.hp = 75; c.setup(stats);
  RUN = { lab: true, char: charId, charIcon: c.icon, act: LAB.act, hp: stats.hp, maxHp: stats.hp, gold: 999, stats, relics: [], potions: [], gadget: c.gadget,
    paddleType: c.paddle || null, map: genMap(1), row: 0, col: 0, seenEvents: [], kills: 0, tables: 0 };
  delete stats.hp; c.relics.forEach(gainRelic); c.potions.forEach(p => givePotion(p));
}

function labBattle(zone, layout) {
  if (!RUN || !RUN.lab) kitLoad(LAB.kit);
  RUN.act = LAB.act; RUN.hp = RUN.maxHp;
  const boss = LAB.type === 'boss' ? [].concat(BOSSES[LAB.act - 1] || BOSSES[0])[0] : null; // the act's (first) boss
  const n = { lab: true, type: LAB.type, zone, layout, floor: (LAB.act - 1) * 4 + 1, act: LAB.act, target: 20000, skill: 'power',
    bossName: boss ? boss.name : undefined, bossKind: boss && boss.kind || null,
    chapters: boss && boss.kind === 'glutton' ? [{ kind: 'glutton', n: 10, label: 'Pound The Glutton 10 times', icon: '👄' }] : [{ kind: 'enemy', n: 8, label: 'Slay 8 ' + ZONES[zone].enemy.name + 's', icon: '⚔' }] };
  n.side = genSideQuest(n); // the bonus word, as in a real run
  if (LAB.type !== 'boss') { // battle theme and stacked levels
    if (THEMES[LAB.theme]) { n.theme = LAB.theme; n.chapters = genChapters(n); }
    if (LAB.levels > 1) { n.screens = LAB.levels; n.stackKeys = [layout, ...LAB.stack.slice(1)]; }
  }
  RUN.stats.balls = Math.max(RUN.stats.balls, 6);
  playTable(n); labLevelBar();
  if (!LAB.enemies && window.DC && DC.t) { DC.quiet = true; DC.t.enemies.length = 0; } else if (window.DC) DC.quiet = false;
}

// The act-end dungeon (js/dunplay.js): a random map of very simple rooms with the act's boss in the lair. seed: repeat a map (DC tests).
function labDungeon(zone, seed) {
  if (!RUN || !RUN.lab) kitLoad(LAB.kit);
  RUN.act = LAB.act; RUN.hp = RUN.maxHp; zone = ZONES[zone] ? zone : 'arcade';
  const boss = [].concat(BOSSES[LAB.act - 1] || BOSSES[0])[0], [w, h] = (LAB.dunSize || '4x3').split('x').map(Number);
  const n = dunNode({ lab: true, type: 'boss', zone, floor: (LAB.act - 1) * 4 + 1, act: LAB.act, target: 20000, skill: 'power', bossName: boss.name, bossKind: boss.kind || null,
    lairLayout: boss.layout || 'arena' }, { w, h, seed });
  RUN.stats.balls = Math.max(RUN.stats.balls, 6);
  playTable(n); labLevelBar(); if (window.DC) DC.quiet = false;
}

// Stacked levels in a lab battle: buttons and keys to open the door or change level without earning it.
const labT = () => RUN && RUN.lab && window.DC && DC.t && !DC.t.stopped && !DC.t.over && DC.t.screens && !DC.t.dun ? DC.t : null; // not in a dungeon: its doors are the way round
function labLevel(d) {
  const t = labT(); if (!t || t.trans) return; const to = t.level + d;
  if (to < 0 || to >= t.screens.length) return toast(d > 0 ? 'Already on the top level' : 'Already on the bottom level');
  if (d > 0) return t.climb();
  t.goScreen(to, () => { t.balls.filter(b => !b.inLane()).forEach((b, i) => Object.assign(b, { x: 222 + i * 16, y: 70, vx: 40, vy: 150, ramp: null, heldBy: null, captured: 0, frozen: 0, z: 0 })); t.banner('DOWN TO ' + t.screens[to].name.toUpperCase()); });
}
function labDoor() {
  const t = labT(); if (!t) return; const S = t.screens[t.level];
  if (t.level >= t.screens.length - 1) return toast('This is the top level: no door here');
  if (!S.hatch) return toast('This battle has no door up (Defend only pushes you down)');
  S.climb = CLIMB_NEED; S.open = true; t.banner('DOOR OPENED (LAB)');
}
function labLevelBar() { // three small buttons beside the lab button, shown only in a stacked lab battle
  let b = document.getElementById('lab-levels');
  if (!b) {
    b = document.createElement('div'); b.id = 'lab-levels'; document.body.appendChild(b);
    b.style.cssText = 'position:fixed;right:100px;bottom:10px;z-index:50;gap:4px;display:none';
    const acts = [['▲ Up', 'PageUp', () => labLevel(1)], ['▼ Down', 'PageDown', () => labLevel(-1)], ['🚪 Open door', 'O', labDoor]];
    acts.forEach(([label, key, f]) => { const x = document.createElement('button'); x.textContent = label; x.dataset.tip = 'Lab only. Key: ' + key;
      x.style.cssText = 'font:700 13px Fredoka,system-ui;padding:6px 8px;border:3px solid #14081f;border-radius:10px;background:#2a5a8a;color:#fff;cursor:pointer';
      x.onclick = () => { f(); x.blur(); }; b.appendChild(x); });
  }
  b.style.display = labT() && document.querySelector('.tablescreen') ? 'flex' : 'none';
}
new MutationObserver(() => labLevelBar()).observe(document.getElementById('app'), { childList: true });
addEventListener('keydown', e => {
  if (e.repeat || !labT() || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
  if (e.code === 'PageUp') { e.preventDefault(); labLevel(1); } else if (e.code === 'PageDown') { e.preventDefault(); labLevel(-1); } else if (e.code === 'KeyO') labDoor();
});

// The lab is six tabs in a header, so you can jump between them at any time:
//   Features - every feature with its state, an on/off switch, and an (i) that shows more.
//   Play     - tables (click a land to launch), the hero, act, battle type and monsters.
//   Rate     - play a batch of new tables, answer quick questions, compare them (js/rate.js).
//   Co-op    - two players, a table each, sharing health, balls and the quest (js/coop.js).
//   Sounds   - hear and tune every sound, and what plays it (js/soundlab.js).
//   Kit      - give yourself relics, potions, abilities, paddles, enchantments, upgrades.
// A sticky strip under the header always shows the hero, the features on, the last table played and a Play again button.
// Kits: a hero plus everything given to them. Vanilla kits are each hero's start ('v:heroId'); custom kits are saved
// in localStorage 'dc-lab-kits' ('c:name'). The current lab RUN is the kit being edited/played.
const LAB_KITS = (() => { try { return JSON.parse(localStorage.getItem('dc-lab-kits')) || []; } catch (e) { return []; } })();
function kitStore() { localStorage.setItem('dc-lab-kits', JSON.stringify(LAB_KITS)); }
function kitOf(name) { return { name, hero: RUN.char, relics: [...RUN.relics], potions: [...RUN.potions], gadget: RUN.gadget, paddleType: RUN.paddleType || null, paddles: RUN.paddles ? { ...RUN.paddles } : null, ups: [...(RUN.labUps || [])] }; }
function kitLoad(key) {
  const c = key.startsWith('c:') ? LAB_KITS.find(k => k.name === key.slice(2)) : null;
  if (!c && !CHARACTERS[key.slice(2)]) key = 'v:bruiser';
  LAB.kit = key; LAB.hero = c ? c.hero : key.slice(2); LAB.dirty = false; labRun(LAB.hero);
  if (!c) return;
  c.relics.filter(r => RELICS[r] && !RUN.relics.includes(r)).forEach(gainRelic);
  RUN.potions = []; c.potions.forEach(p => POTIONS[p] && givePotion(p));
  if (GADGETS[c.gadget]) RUN.gadget = c.gadget; RUN.paddleType = c.paddleType; if (c.paddles) RUN.paddles = { ...c.paddles };
  RUN.labUps = []; c.ups.forEach(id => { const u = UPGRADES.find(x => x.id === id); if (u) { u.apply(RUN.stats); RUN.labUps.push(id); } });
}
function kitSelect() {
  const esc2 = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  return `<label>Kit <select id="lab-kit"><optgroup label="Vanilla heroes">${Object.entries(CHARACTERS).map(([k, c]) => `<option value="v:${k}" title="${esc2(c.desc)}"${LAB.kit === 'v:' + k ? ' selected' : ''}>${c.icon} ${c.name}</option>`).join('')}</optgroup>
    ${LAB_KITS.length ? `<optgroup label="Custom kits">${LAB_KITS.map(k => `<option value="c:${esc2(k.name)}"${LAB.kit === 'c:' + k.name ? ' selected' : ''}>${CHARACTERS[k.hero] ? CHARACTERS[k.hero].icon : ''} ${esc2(k.name)}</option>`).join('')}</optgroup>` : ''}</select></label>`;
}

const LAB_TABS = [['play', '🕹 Play'], ['rate', '⭐ Rate'], ['kit', '🎒 Kit'], ['features', '🧩 Features'], ['coop', '🤝 Co-op'], ['sounds', '🔊 Sounds']];

function labScreen() {
  if (!RUN || !RUN.lab) kitLoad(LAB.kit);
  const esc2 = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const item = (text, html) => `<div class="lab-item" data-text="${esc2(text.toLowerCase())}">${html}</div>`;
  const zonesFor = lk => Object.keys(ZONES).filter(z => (ZONE_LAYOUTS[z] || []).includes(lk));
  const owned = id => RUN.relics.includes(id);
  const tab = LAB.tab;
  const secs = list => list.map(([id, title, items]) => `<details data-sec="${id}"${LAB.open[id] ? ' open' : ''}><summary>${title} <small class="lab-count">(${items.length})</small></summary>${items.join('')}</details>`).join('');

  let body = '';
  if (tab === 'features') {
    body = `<p class="small">The switch turns a feature on or off in the lab only. Real runs use every <b>Stable</b> feature and nothing else: drag a feature to another group, or use its dropdown, to change that. Hover ⓘ for a summary, click it for more. Each one has an entry in the tome (.tome/features.md) that Claude can tell you about.</p>
    <div class="lab-bar2"><button class="btn" id="lab-fdef">Lab defaults</button>${Object.keys(FEAT_STATE).length ? `<button class="btn" id="lab-fcopy" data-tip="Moves are saved on this browser only. Copy them and paste to Claude to make them the default for everyone.">Copy my moves</button><button class="btn" id="lab-fundo">Undo my moves</button>` : ''}</div>
    ${Object.entries(FEATURE_STATES).map(([sk, S]) => { const fs = Object.entries(FEATURES).filter(([k]) => featState(k) === sk);
      return `<div class="lab-fgroup" data-state="${sk}"><h3><span class="lab-state" style="background:${S.color}">${S.name}</span> <small>${S.desc}</small></h3>${fs.length ? fs.map(([k, f]) => `<div class="lab-feat" draggable="${k !== 'pixelView'}" data-fid="${k}"><span class="lab-grip" aria-hidden="true"${k === 'pixelView' ? ' style="visibility:hidden"' : ''}>⠿</span>
        <label class="lab-sw"><input type="checkbox" data-feat="${k}"${feat(k) ? ' checked' : ''}><span></span></label>
        <b><span data-tip="${esc2(f.name + ': ' + f.desc)}">${f.icon}</span> ${f.name}</b> <button class="lab-info" data-info="${k}" data-tip="${esc2(f.desc)}">ⓘ</button>
        <span class="grow"></span>${FEAT_STATE[k] ? `<small class="lab-dirty" data-tip="Moved by you, on this browser only. In the code it is ${FEATURE_STATES[f.state].name}.">● moved</small>` : ''}<select class="lab-fst" data-st="${k}"${k === 'pixelView' ? ' disabled title="This one is a setting of this device (G in battle), so it has no state to change"' : ''} aria-label="State of ${esc2(f.name)}">${Object.entries(FEATURE_STATES).map(([s, T]) => `<option value="${s}"${s === sk ? ' selected' : ''}>${T.name}</option>`).join('')}</select>
        <div class="lab-more" id="more-${k}" hidden><p class="small">${esc2(f.desc)}</p><p class="small">${esc2(f.more || '')}</p><p class="small"><code>feat('${k}')</code> · tome: features.md → ${esc2(f.name)}</p></div></div>`).join('') : '<p class="small lab-none">None right now.</p>'}</div>`; }).join('')}`;
  } else if (tab === 'rate') {
    body = '<div id="lab-rate"></div>'; // filled by rateLab() below (js/rate.js)
  } else if (tab === 'coop') {
    body = '<div id="lab-coop"></div>'; // filled by coopLab() below (js/coop.js)
  } else if (tab === 'sounds') {
    body = '<div id="lab-sounds"></div>'; // filled by soundLab() below
  } else if (tab === 'play') {
    const P = LAB.pick, lv = LAB.lv = Math.min(LAB.lv, LAB.levels - 1), cur = lv ? LAB.stack[lv] : P.l, rolls = zonesFor(P.l), boss = LAB.type === 'boss', stacked = LAB.levels > 1 && !boss;
    const lvOf = k => Array.from({ length: LAB.levels }, (_, i) => i).filter(i => (i ? LAB.stack[i] : P.l) === k).map(i => 'L' + (i + 1));
    const q2 = (t) => `<span class="lab-q" data-tip="${esc2(t)}">?</span>`;
    body = `<div class="lab-bar2">${kitSelect()}
      <label>Battle <select id="lab-type"><option value="table">normal</option><option value="elite">elite</option><option value="boss">boss</option></select></label>
      <label>Act <select id="lab-act"><option>1</option><option>2</option><option>3</option></select></label>
      <label data-tip="${esc2(LAB.theme ? THEMES[LAB.theme].desc : 'A battle theme changes the goal: Siege, Heist and so on.')}">Theme <select id="lab-theme"${boss ? ' disabled' : ''}><option value="">none</option>${Object.entries(THEMES).map(([k, T]) => `<option value="${k}"${LAB.theme === k ? ' selected' : ''}>${T.icon} ${T.name}</option>`).join('')}</select></label>
      <label data-tip="Stacked levels: climb from one table to the next through a door">Levels <select id="lab-levels-n"${boss ? ' disabled' : ''}>${[1, 2, 3, 4].map(i => `<option${LAB.levels === i ? ' selected' : ''}>${i}</option>`).join('')}</select></label>
      <label title="Off is for table design: the table with nothing on it"><input type="checkbox" id="lab-en"${LAB.enemies ? ' checked' : ''}> monsters</label>
      <button class="btn" id="lab-dun" data-tip="The act-end dungeon: a random map of very simple rooms. Go out the side doors, up through the trapdoor, fall when you drain, and find the boss lair (the act's boss is there). Uses the land, hero and act picked here. Never saved.">🏰 Dungeon</button><select id="lab-dun-size" data-tip="Dungeon size (rooms across × floors)">${['4x3', '4x4', '5x4'].map(z => `<option${LAB.dunSize === z ? ' selected' : ''}>${z}</option>`).join('')}</select>
      <input type="search" id="lab-q" placeholder="Search tables and lands" value="${esc2(LAB.q)}"><a class="btn" href="editor.html?t=${encodeURIComponent(cur || P.l)}&zone=${P.z}" target="dc-editor" data-tip="Open this table in the table editor (a separate page)">✏ Edit table</a></div>
    ${stacked ? `<div class="lab-bar2"><b>Pick a table for level:</b>${Array.from({ length: LAB.levels }, (_, i) => { const k = i ? LAB.stack[i] : P.l; return `<button class="lab-lv${lv === i ? ' on' : ''}" data-lv="${i}">${i + 1} · ${k && LAYOUTS[k] ? LAYOUTS[k].name : '🎲 random'}</button>`; }).join('')}${lv && LAB.stack[lv] ? '<button class="lab-lv" id="lab-lv-rnd">🎲 Make it random</button>' : ''}</div>
    <p class="small">Level 1 is the bottom${LAB.theme === 'defend' ? ' (Defend starts you at the top)' : ''}. In the battle: PageUp and PageDown change level, O opens the door.</p>` : ''}
    <div class="lab-pick">
      <div class="lab-list"><h3>🎯 Table</h3>${Object.entries(LAYOUTS).map(([k, L]) => {
        const parts = ['bumpers', 'lanes', 'drops', 'standups', 'spinners', 'saucers', 'ramps', 'walls', 'hazards'].filter(p => L[p] && L[p].length).map(p => p + ' ' + L[p].length);
        if (L.foe) parts.push('foe: ' + L.foe.name); if (L.extend) parts.push(840 + L.extend + ' tall');
        const lands = zonesFor(k).map(z => ZONES[z].name);
        return `<button class="lab-opt${cur === k ? ' on' : ''}" data-l="${k}" data-text="${esc2((k + ' ' + L.name + ' ' + parts.join(' ')).toLowerCase())}"><span>${L.name}${stacked ? lvOf(k).map(x => ` <small class="lab-badge">${x}</small>`).join('') : ''}</span>${q2(`${parts.join(' · ')}\nRolled in: ${lands.join(', ') || 'no land (lab only)'}`)}</button>`; }).join('')}</div>
      <div class="lab-list"><h3>🗺 Land <small>(theme, monster, hazard)</small></h3>${Object.entries(ZONES).map(([k, Z]) =>
        `<button class="lab-opt${P.z === k ? ' on' : ''}" data-z="${k}" data-text="${esc2((k + ' ' + Z.name + ' ' + Z.enemy.name + ' ' + (Z.hazard || '') + ' ' + Z.desc).toLowerCase())}"><span>${Z.name} <small>${Z.enemy.icon}${Z.hazard ? ' · ' + Z.hazard : ''}${rolls.includes(k) ? ' · <i class="rolls">rolls this table</i>' : ''}</small></span>${q2(`${Z.desc}\nMonster: ${Z.enemy.name}. Hazard: ${Z.hazard || 'none'}.`)}</button>`).join('')}</div>
    </div>`;
  } else {
    const K = LAB.kit, custom = K.startsWith('c:');
    body = `<div class="lab-bar2">${kitSelect()}${LAB.dirty ? '<b class="lab-dirty">● changed</b>' : ''}
      ${custom ? '<button class="btn" id="kit-save">Save</button>' : ''}<button class="btn" id="kit-new">Save as new kit…</button>
      ${custom ? '<button class="btn" id="kit-del">Delete kit</button>' : ''}<button class="btn" id="lab-reset">Undo changes</button></div>
    <p class="small">A kit is a hero plus everything you give them. Each hero's starting kit is listed as <b>vanilla</b>; pick one, add things below, then <b>Save as new kit</b>. Saved kits show up in the kit list on the Play tab.</p>
    <p class="kit">In this kit: ${RUN.charIcon} ${CHARACTERS[RUN.char].name} · relics ${RUN.relics.map(r => `<span data-tip="${esc2(tipFor.relic(r))}">${RELICS[r].icon}</span>`).join('') || '—'} · potions ${RUN.potions.map(p => `<span data-tip="${esc2(tipFor.potion(p))}">${POTIONS[p].icon}</span>`).join('') || '—'} · ability ${GADGETS[RUN.gadget].icon} ${GADGETS[RUN.gadget].name}${RUN.paddleType ? ' · paddle ' + PADDLES[RUN.paddleType].icon : ''}${(RUN.labUps || []).length ? ' · upgrades ' + RUN.labUps.length : ''}</p>
    <div class="lab-bar2"><input type="search" id="lab-q" placeholder="Search items (name, effect, tag…)" value="${esc2(LAB.q)}">
      <button class="btn" id="lab-open">Expand all</button><button class="btn" id="lab-close">Collapse all</button></div>
    ${secs([
      ['relics', '💎 Relics', Object.entries(RELICS).sort((a, b) => a[1].tag.localeCompare(b[1].tag) || a[1].name.localeCompare(b[1].name)).map(([k, r]) => item(`${k} ${r.name} ${r.rarity} ${r.tag} ${r.desc}`,
        `<div class="lab-row"><b><span data-tip="${esc2(tipFor.relic(k))}">${r.icon}</span> ${r.name}</b> <small class="r-${r.rarity}">${r.rarity} · ${r.tag}</small> <button class="lab-give" data-relic="${k}"${owned(k) ? ' disabled' : ''}>${owned(k) ? 'Have it' : 'Give'}</button></div><p class="small">${r.desc}</p>`))],
      ['potions', '🧪 Potions', Object.entries(POTIONS).map(([k, p]) => item(`${k} ${p.name} ${p.desc}`,
        `<div class="lab-row"><b><span data-tip="${esc2(tipFor.potion(k))}">${p.icon}</span> ${p.name}</b> <small>${p.price}g</small> <button class="lab-give" data-potion="${k}">Give</button></div><p class="small">${p.desc}</p>`))],
      ['abilities', '⚡ Abilities', Object.entries(GADGETS).map(([k, a]) => item(`${k} ${a.name} ${a.desc}`,
        `<div class="lab-row"><b>${a.icon} ${a.name}</b> <small>${a.cd}s cooldown</small> <button class="lab-give" data-gadget="${k}"${RUN.gadget === k ? ' disabled' : ''}>${RUN.gadget === k ? 'Equipped' : 'Equip'}</button></div><p class="small">${a.desc}</p>`))],
      ['paddles', '🏓 Paddles and enchantments', [
        ...Object.entries(PADDLES).map(([k, p]) => item(`${k} ${p.name} paddle ${p.desc}`, `<div class="lab-row"><b>${p.icon} ${p.name}</b> <small>paddle (hero)</small> <button class="lab-give" data-paddle="${k}"${RUN.paddleType === k ? ' disabled' : ''}>${RUN.paddleType === k ? 'Equipped' : 'Equip'}</button></div><p class="small">${p.desc}</p>`)),
        ...Object.entries(ENCHANTS).map(([k, e]) => item(`${k} ${e.name} enchantment ${e.desc}`, `<div class="lab-row"><b>${e.icon} ${e.name}</b> <small>enchantment</small> <button class="lab-give" data-ench="${k}" data-side="L">Left</button><button class="lab-give" data-ench="${k}" data-side="R">Right</button></div><p class="small">${e.desc}</p>`))]],
      ['upgrades', '⬆ Upgrades', UPGRADES.map(u => item(`${u.id} ${u.name} ${u.desc}`, `<div class="lab-row"><b>${u.name}</b> <button class="lab-give" data-up="${u.id}">Apply</button></div><p class="small">${u.desc}</p>`))]])}`;
  }

  const on = Object.entries(FEATURES).filter(([k]) => feat(k));
  const last = LAYOUTS[LAB.pick.l] && ZONES[LAB.pick.z] ? `${LAYOUTS[LAB.pick.l].name} in ${ZONES[LAB.pick.z].name}` : null;
  const kit = `${RUN.charIcon} ${LAB.kit.startsWith('c:') ? esc2(LAB.kit.slice(2)) : CHARACTERS[RUN.char].name + ' (vanilla)'}${LAB.dirty ? ' ●' : ''} · act ${LAB.act} · ${LAB.type}${LAB.theme && LAB.type !== 'boss' ? ' ' + THEMES[LAB.theme].name.toLowerCase() : ''}${LAB.levels > 1 && LAB.type !== 'boss' ? ' · ' + LAB.levels + ' levels' : ''} · monsters ${LAB.enemies ? 'on' : 'off'} · relics ${RUN.relics.map(r => `<span data-tip="${esc2(tipFor.relic(r))}">${RELICS[r].icon}</span>`).join('') || '—'} · potions ${RUN.potions.map(p => `<span data-tip="${esc2(tipFor.potion(p))}">${POTIONS[p].icon}</span>`).join('') || '—'} · ${GADGETS[RUN.gadget].icon}`;
  const el = screen(`<style>
    .screen.lab-screen { overflow-x: hidden; padding-top: 0; }
    .lab { max-width: 980px; margin: 0 auto; text-align: left; }
    .lab-head { position: sticky; top: 0; z-index: 4; background: #1a1026; margin: 0 calc(50% - 50vw); padding: 6px calc(50vw - 50%) 6px; box-shadow: 0 4px 10px rgba(0,0,0,.5); border-bottom: 3px solid var(--ink); }
    .lab-title { display: flex; align-items: center; gap: 10px; } .lab-title h2 { margin: 0; flex: 1; }
    .lab-tabs { display: flex; gap: 4px; margin-top: 6px; }
    .lab-tabs button { font: inherit; font-weight: 700; font-size: 15px; padding: 6px 14px; border: 3px solid var(--ink); border-bottom: 0; border-radius: 10px 10px 0 0; background: #3a2a4a; color: #ccc; cursor: pointer; white-space: nowrap; }
    @media (max-width: 640px) { .lab-tabs { display: grid; grid-template-columns: repeat(3, 1fr); } .lab-tabs button { padding: 5px 4px; font-size: 14px; border: 2px solid var(--ink); border-radius: 8px; } }
    .lab-tabs button.on { background: #7a4ad0; color: #fff; }
    .lab-now { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-size: 13px; padding: 6px 0 0; opacity: .95; }
    .lab-now .chip { padding: 1px 6px; border-radius: 6px; background: rgba(255,255,255,.1); }
    .lab-now .grow { flex: 1; }
    .lab-bar2 { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin: 10px 0; }
    .lab-bar2 input[type=search] { flex: 1 1 220px; font: inherit; font-size: 15px; padding: 6px 10px; border: 3px solid var(--ink); border-radius: 10px; }
    .lab-bar2 select, .lab-bar2 label { font: inherit; font-size: 14px; }
    .lab details { margin: 8px 0; border: 3px solid var(--ink); border-radius: 12px; background: rgba(255,255,255,0.06); padding: 4px 10px; }
    .lab summary { cursor: pointer; font-weight: 700; font-size: 18px; padding: 6px 0; }
    .lab-item { padding: 6px 0; border-top: 1px solid rgba(255,255,255,0.1); }
    .lab-item .small, .lab-more .small { margin: 2px 0 0; opacity: .85; }
    .lab-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .lab code { opacity: .6; font-size: 12px; }
    .lab-zones { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }
    .lab button.lab-go, .lab button.lab-give, .lab button.lab-hero { font: inherit; font-size: 12px; padding: 3px 8px; border: 2px solid var(--ink); border-radius: 8px; background: #3a2a4a; color: #fff; cursor: pointer; }
    .lab button.lab-go.used { background: #2a6a3a; } .lab button.lab-go.last { outline: 3px solid #ffd24a; }
    .lab button.lab-hero.on, .lab button:disabled { background: #555; cursor: default; }
    .lab-pick { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    @media (max-width: 640px) { .lab-pick { grid-template-columns: 1fr; } }
    .lab-list { border: 3px solid var(--ink); border-radius: 12px; background: rgba(255,255,255,0.06); padding: 6px; max-height: 60vh; overflow-y: auto; }
    .lab-list h3 { margin: 2px 4px 6px; font-size: 16px; } .lab-list h3 small { font-weight: 400; opacity: .7; }
    .lab-opt { display: flex; width: 100%; align-items: center; gap: 8px; font: inherit; font-size: 14px; text-align: left; padding: 6px 8px; margin: 2px 0; border: 2px solid transparent; border-radius: 8px; background: none; color: #fff; cursor: pointer; }
    .lab-opt span:first-child { flex: 1; } .lab-opt small { opacity: .7; } .lab-opt .rolls { color: #7d7; font-style: normal; }
    .lab-opt:hover { background: rgba(255,255,255,.08); } .lab-opt.on { background: #5a3aa0; border-color: var(--ink); }
    .lab-q { display: inline-grid; place-items: center; width: 18px; height: 18px; border-radius: 50%; background: rgba(255,255,255,.15); font-size: 12px; font-weight: 700; cursor: help; }
    .lab button.lab-lv { font: inherit; font-size: 13px; padding: 4px 10px; border: 2px solid var(--ink); border-radius: 8px; background: #3a2a4a; color: #fff; cursor: pointer; } .lab button.lab-lv.on { background: #7a4ad0; }
    .lab-badge { background: #2a5a8a; border-radius: 5px; padding: 0 5px; opacity: 1 !important; }
    .lab-dirty { color: #fd6; font-size: 13px; }
    .lab-fgroup { margin: 14px 0; } .lab-fgroup h3 { margin: 0 0 6px; font-size: 16px; } .lab-fgroup h3 small { font-weight: 400; opacity: .75; }
    .lab-state { padding: 2px 8px; border-radius: 6px; color: #fff; border: 2px solid var(--ink); }
    .lab-feat { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 6px 0; border-top: 1px solid rgba(255,255,255,0.1); }
    .lab-feat .grow { flex: 1; } .lab-grip { cursor: grab; opacity: .5; } .lab-feat.drag { opacity: .4; } .lab-fgroup.over { outline: 3px dashed #ffd24a; outline-offset: 4px; border-radius: 8px; } .lab-fst { font: inherit; font-size: 13px; }
    .lab-more { flex-basis: 100%; padding-left: 52px; }
    .lab-info { font: inherit; font-size: 14px; border: 0; background: none; color: #9cf; cursor: pointer; padding: 0 4px; }
    .lab-none { opacity: .5 !important; }
    .lab-sw { position: relative; width: 40px; height: 22px; display: inline-block; }
    .lab-sw input { opacity: 0; width: 0; height: 0; }
    .lab-sw span { position: absolute; inset: 0; border-radius: 11px; background: #555; border: 2px solid var(--ink); cursor: pointer; transition: .15s; }
    .lab-sw span::after { content: ''; position: absolute; width: 14px; height: 14px; left: 2px; top: 2px; border-radius: 50%; background: #fff; transition: .15s; }
    .lab-sw input:checked + span { background: #2a8a4a; } .lab-sw input:checked + span::after { left: 20px; }
  </style>
  <div class="lab">
    <div class="lab-head">
      <div class="lab-title"><h2>🧪 Test Lab</h2><button class="btn" id="lab-back">${LAB.stash ? '← Back to my run' : '← Title'}</button></div>
      <div class="lab-tabs">${LAB_TABS.map(([k, n]) => `<button data-tab="${k}"${tab === k ? ' class="on"' : ''}>${n}</button>`).join('')}</div>
      <div class="lab-now"><span class="chip">${kit}</span><span class="chip" title="${esc2(on.map(([, f]) => f.name).join(', '))}">Features: ${on.map(([, f]) => `<span data-tip="${esc2(f.name + ': ' + f.desc)}">${f.icon}</span>`).join(' ') || 'none'}</span><span class="grow"></span>${last && tab !== 'rate' && tab !== 'coop' ? `<button class="btn" id="lab-again">▶ Play: ${esc2(last)}</button>` : ''}</div>
    </div>
    ${body}
    <p class="small" style="opacity:.6;margin-top:20px">Lab runs are never saved and earn no achievements; finishing or quitting a battle comes back here.</p>
  </div>`, 'lab-screen');

  const $ = s => el.querySelector(s), $$ = s => el.querySelectorAll(s);
  $$('.lab-tabs button').forEach(b => b.onclick = () => { LAB.tab = b.dataset.tab; LAB.q = ''; labScreen(); window.scrollTo(0, 0); });
  $('#lab-back').onclick = labBack;
  if ($('#lab-rate')) rateLab($('#lab-rate'));
  if ($('#lab-coop')) coopLab($('#lab-coop'));
  if ($('#lab-sounds')) soundLab($('#lab-sounds'));
  if ($('#lab-again')) $('#lab-again').onclick = () => { LAB.last = { ...LAB.pick }; labBattle(LAB.pick.z, LAB.pick.l); };
  $$('[data-feat]').forEach(c => c.onchange = () => { setFeat(c.dataset.feat, c.checked); labScreen(); });
  $$('.lab-info').forEach(b => b.onclick = () => { const m = el.querySelector('#more-' + b.dataset.info); m.hidden = !m.hidden; });
  const move = (id, st) => { if (featState(id) === st) return; const was = featState(id) === 'stable'; setFeatState(id, st); const now = st === 'stable';
    toast(FEATURES[id].name + (now ? ' is now in real runs on this browser' : was ? ' is out of real runs on this browser' : ': ' + FEATURE_STATES[st].name)); labScreen(); };
  $$('[data-st]').forEach(s => s.onchange = () => move(s.dataset.st, s.value));
  $$('.lab-feat').forEach(r => { r.ondragstart = e => { LAB.drag = r.dataset.fid; e.dataTransfer.setData('text/plain', LAB.drag); e.dataTransfer.effectAllowed = 'move'; r.classList.add('drag'); }; r.ondragend = () => { LAB.drag = null; r.classList.remove('drag'); $$('.lab-fgroup').forEach(g => g.classList.remove('over')); }; });
  $$('.lab-fgroup').forEach(g => { g.ondragover = e => { if (!LAB.drag) return; e.preventDefault(); $$('.lab-fgroup').forEach(x => x.classList.toggle('over', x === g)); }; g.ondrop = e => { if (!LAB.drag) return; e.preventDefault(); const id = LAB.drag; LAB.drag = null; g.classList.remove('over'); move(id, g.dataset.state); }; });
  if ($('#lab-fcopy')) $('#lab-fcopy').onclick = async () => { const s = 'Feature states: ' + JSON.stringify(FEAT_STATE); try { await navigator.clipboard.writeText(s); toast('Copied. Paste it to Claude to make it the default.'); } catch (e) { prompt('Copy this:', s); } };
  if ($('#lab-fundo')) $('#lab-fundo').onclick = () => { Object.keys(FEAT_STATE).forEach(id => setFeatState(id, FEATURES[id] ? FEATURES[id].state : '')); localStorage.removeItem('dc-feat-states'); labScreen(); };
  if ($('#lab-fdef')) $('#lab-fdef').onclick = () => { resetFeats(); labScreen(); };
  const q = $('#lab-q');
  if (q) {
    const filter = () => {
      LAB.q = q.value; const t = q.value.trim().toLowerCase();
      $$('details[data-sec]').forEach(d => {
        let n = 0; d.querySelectorAll('.lab-item').forEach(it => { const show = !t || it.dataset.text.includes(t); it.style.display = show ? '' : 'none'; if (show) n++; });
        d.querySelector('.lab-count').textContent = `(${n})`; d.style.display = t && !n ? 'none' : ''; if (t && n) d.open = true;
      });
    };
    const f0 = filter; const filter2 = () => { f0(); const t = q.value.trim().toLowerCase(); $$('.lab-opt').forEach(o => o.style.display = !t || o.dataset.text.includes(t) || o.classList.contains('on') ? '' : 'none'); }; q.oninput = filter2; filter2(); filter(); if (LAB.q) q.focus();
  }
  $$('details[data-sec]').forEach(d => d.ontoggle = () => { if (!q || !q.value.trim()) LAB.open[d.dataset.sec] = d.open; });
  if ($('#lab-open')) $('#lab-open').onclick = () => $$('details[data-sec]').forEach(d => { d.open = true; LAB.open[d.dataset.sec] = true; });
  if ($('#lab-close')) $('#lab-close').onclick = () => $$('details[data-sec]').forEach(d => { d.open = false; LAB.open[d.dataset.sec] = false; });
  if ($('#lab-type')) { $('#lab-type').value = LAB.type; $('#lab-type').onchange = e => { LAB.type = e.target.value; labScreen(); }; }
  if ($('#lab-act')) { $('#lab-act').value = String(LAB.act); $('#lab-act').onchange = e => { LAB.act = +e.target.value; RUN.act = LAB.act; labScreen(); }; }
  if ($('#lab-theme')) $('#lab-theme').onchange = e => { LAB.theme = e.target.value; labScreen(); };
  if ($('#lab-levels-n')) $('#lab-levels-n').onchange = e => { LAB.levels = +e.target.value; LAB.stack.length = Math.min(LAB.stack.length, LAB.levels); labScreen(); };
  $$('[data-lv]').forEach(b => b.onclick = () => { LAB.lv = +b.dataset.lv; labScreen(); });
  if ($('#lab-lv-rnd')) $('#lab-lv-rnd').onclick = () => { LAB.stack[LAB.lv] = null; labScreen(); };
  if ($('#lab-en')) $('#lab-en').onchange = e => { LAB.enemies = e.target.checked; labScreen(); };
  if ($('#lab-dun')) $('#lab-dun').onclick = () => labDungeon(LAB.pick.z);
  if ($('#lab-dun-size')) $('#lab-dun-size').onchange = e => { LAB.dunSize = e.target.value; };
  if ($('#lab-kit')) $('#lab-kit').onchange = e => { kitLoad(e.target.value); labScreen(); };
  $$('.lab-opt').forEach(b => b.onclick = () => { if (b.dataset.l) { if (LAB.lv) LAB.stack[LAB.lv] = b.dataset.l; else LAB.pick.l = b.dataset.l; } if (b.dataset.z) LAB.pick.z = b.dataset.z; labScreen(); });
  if ($('#kit-new')) $('#kit-new').onclick = () => { const n = (prompt('Name for this kit:', CHARACTERS[RUN.char].name + ' + ') || '').trim(); if (!n) return;
    const i = LAB_KITS.findIndex(k => k.name === n); if (i >= 0 && !confirm('Replace the kit "' + n + '"?')) return;
    if (i >= 0) LAB_KITS[i] = kitOf(n); else LAB_KITS.push(kitOf(n)); kitStore(); LAB.kit = 'c:' + n; LAB.dirty = false; toast('Saved kit: ' + n); labScreen(); };
  if ($('#kit-save')) $('#kit-save').onclick = () => { const n = LAB.kit.slice(2), i = LAB_KITS.findIndex(k => k.name === n); LAB_KITS[i] = kitOf(n); kitStore(); LAB.dirty = false; toast('Saved kit: ' + n); labScreen(); };
  if ($('#kit-del')) $('#kit-del').onclick = () => { const n = LAB.kit.slice(2); if (!confirm('Delete the kit "' + n + '"?')) return; LAB_KITS.splice(LAB_KITS.findIndex(k => k.name === n), 1); kitStore(); kitLoad('v:' + RUN.char); labScreen(); };
  if ($('#lab-reset')) $('#lab-reset').onclick = () => { kitLoad(LAB.kit); labScreen(); };
  $$('.lab-go').forEach(b => b.onclick = () => { LAB.last = { z: b.dataset.z, l: b.dataset.l }; labBattle(b.dataset.z, b.dataset.l); });
  $$('.lab-give').forEach(b => b.onclick = () => {
    const d = b.dataset;
    if (d.relic) gainRelic(d.relic);
    if (d.potion && !givePotion(d.potion)) return toast('Potion slots full (' + RUN.stats.potionSlots + ')');
    if (d.gadget) RUN.gadget = d.gadget;
    if (d.paddle) RUN.paddleType = d.paddle;
    if (d.ench) { RUN.paddles = RUN.paddles || { L: null, R: null }; RUN.paddles[d.side] = d.ench; }
    if (d.up) { UPGRADES.find(u => u.id === d.up).apply(RUN.stats); (RUN.labUps = RUN.labUps || []).push(d.up); }
    LAB.dirty = true;
    toast('Given: ' + b.closest('.lab-item').querySelector('b').textContent.trim()); labScreen();
  });
}
