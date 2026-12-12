'use strict';
// ===== Test Lab: a searchable list of every table, relic, potion, hero, ability and enchantment, =====
// ===== with buttons to jump straight into any table and to give yourself any item.            =====
// A lab run is marked RUN.lab: it is never saved and never earns achievements, so it can't touch a real run.
const LAB = { hero: 'bruiser', enemies: true, type: 'table', act: 1, q: '', open: { tables: true }, stash: null };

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

function labRun(charId) {
  const c = CHARACTERS[charId], stats = BASE_STATS(); stats.hp = 75; c.setup(stats);
  RUN = { lab: true, char: charId, charIcon: c.icon, act: LAB.act, hp: stats.hp, maxHp: stats.hp, gold: 999, stats, relics: [], potions: [], gadget: c.gadget,
    paddleType: c.paddle || null, map: genMap(1), row: 0, col: 0, seenEvents: [], kills: 0, tables: 0 };
  delete stats.hp; c.relics.forEach(gainRelic); c.potions.forEach(p => givePotion(p));
}

function labBattle(zone, layout) {
  if (!RUN || !RUN.lab || RUN.char !== LAB.hero) labRun(LAB.hero);
  RUN.act = LAB.act; RUN.hp = RUN.maxHp;
  const boss = LAB.type === 'boss' ? [].concat(BOSSES[LAB.act - 1] || BOSSES[0])[0] : null; // the act's (first) boss
  const n = { lab: true, type: LAB.type, zone, layout, floor: (LAB.act - 1) * 4 + 1, act: LAB.act, target: 20000, skill: Math.random() < 0.5 ? 'power' : 'lane',
    bossName: boss ? boss.name : undefined, bossKind: boss && boss.kind || null,
    chapters: boss && boss.kind === 'glutton' ? [{ kind: 'glutton', n: 10, label: 'Pound The Glutton 10 times', icon: '👄' }] : [{ kind: 'enemy', n: 8, label: 'Slay 8 ' + ZONES[zone].enemy.name + 's', icon: '⚔' }] };
  RUN.stats.balls = Math.max(RUN.stats.balls, 6);
  playTable(n);
  if (!LAB.enemies && window.DC && DC.t) { DC.quiet = true; DC.t.enemies.length = 0; } else if (window.DC) DC.quiet = false;
}

function labScreen() {
  if (!RUN || !RUN.lab) labRun(LAB.hero);
  const esc2 = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const item = (text, html) => `<div class="lab-item" data-text="${esc2(text.toLowerCase())}">${html}</div>`;
  const zonesFor = lk => Object.keys(ZONES).filter(z => (ZONE_LAYOUTS[z] || []).includes(lk));
  const owned = id => RUN.relics.includes(id);

  const sections = [
    ['tables', '🎯 Tables', Object.entries(LAYOUTS).map(([k, L]) => {
      const parts = ['bumpers', 'lanes', 'drops', 'standups', 'spinners', 'saucers', 'ramps', 'walls'].filter(p => L[p] && L[p].length).map(p => p + ' ' + L[p].length);
      const uses = zonesFor(k);
      return item(`${k} ${L.name} ${parts.join(' ')} ${uses.join(' ')}`, `<div class="lab-row"><b>${L.name}</b> <code>${k}</code> <small>${parts.join(' · ')}</small></div>
        <div class="lab-zones">${Object.entries(ZONES).map(([z, Z]) => `<button class="lab-go${uses.includes(z) ? ' used' : ''}" data-z="${z}" data-l="${k}" title="${uses.includes(z) ? 'This land rolls this table' : 'Not normally rolled here'}">${Z.name}</button>`).join('')}</div>`);
    })],
    ['lands', '🗺 Lands', Object.entries(ZONES).map(([k, Z]) => item(`${k} ${Z.name} ${Z.enemy.name} ${Z.hazard || ''} ${Z.desc}`,
      `<div class="lab-row"><b>${Z.name}</b> <code>${k}</code> <small>${Z.enemy.icon} ${Z.enemy.name} · hazard: ${Z.hazard || 'none'} · tables: ${(ZONE_LAYOUTS[k] || []).join(', ')}</small></div><p class="small">${Z.desc}</p>`))],
    ['heroes', '🦸 Heroes', Object.entries(CHARACTERS).map(([k, c]) => item(`${k} ${c.name} ${c.desc} ${GADGETS[c.gadget].name} ${c.relics.map(r => RELICS[r].name).join(' ')} ${c.paddle ? PADDLES[c.paddle].name : ''}`,
      `<div class="lab-row"><b>${c.icon} ${c.name}</b> <code>${k}</code> <button class="lab-hero${LAB.hero === k ? ' on' : ''}" data-h="${k}">${LAB.hero === k ? 'Playing' : 'Play as'}</button></div>
       <p class="small">${c.desc}<br>Ability: ${GADGETS[c.gadget].icon} ${GADGETS[c.gadget].name} · Relic: ${c.relics.map(r => RELICS[r].icon + ' ' + RELICS[r].name).join(', ') || 'none'}${c.paddle ? ' · Paddle: ' + PADDLES[c.paddle].icon + ' ' + PADDLES[c.paddle].name : ''}</p>`))],
    ['relics', '💎 Relics', Object.entries(RELICS).sort((a, b) => a[1].tag.localeCompare(b[1].tag) || a[1].name.localeCompare(b[1].name)).map(([k, r]) => item(`${k} ${r.name} ${r.rarity} ${r.tag} ${r.desc}`,
      `<div class="lab-row"><b>${r.icon} ${r.name}</b> <small class="r-${r.rarity}">${r.rarity} · ${r.tag}</small> <button class="lab-give" data-relic="${k}"${owned(k) ? ' disabled' : ''}>${owned(k) ? 'Have it' : 'Give'}</button></div><p class="small">${r.desc}</p>`))],
    ['potions', '🧪 Potions', Object.entries(POTIONS).map(([k, p]) => item(`${k} ${p.name} ${p.desc}`,
      `<div class="lab-row"><b>${p.icon} ${p.name}</b> <small>${p.price}g</small> <button class="lab-give" data-potion="${k}">Give</button></div><p class="small">${p.desc}</p>`))],
    ['abilities', '⚡ Abilities', Object.entries(GADGETS).map(([k, a]) => item(`${k} ${a.name} ${a.desc}`,
      `<div class="lab-row"><b>${a.icon} ${a.name}</b> <small>${a.cd}s cooldown</small> <button class="lab-give" data-gadget="${k}"${RUN.gadget === k ? ' disabled' : ''}>${RUN.gadget === k ? 'Equipped' : 'Equip'}</button></div><p class="small">${a.desc}</p>`))],
    ['paddles', '🏓 Paddles and enchantments', [
      ...Object.entries(PADDLES).map(([k, p]) => item(`${k} ${p.name} paddle ${p.desc}`, `<div class="lab-row"><b>${p.icon} ${p.name}</b> <small>paddle (hero)</small> <button class="lab-give" data-paddle="${k}"${RUN.paddleType === k ? ' disabled' : ''}>${RUN.paddleType === k ? 'Equipped' : 'Equip'}</button></div><p class="small">${p.desc}</p>`)),
      ...Object.entries(ENCHANTS).map(([k, e]) => item(`${k} ${e.name} enchantment ${e.desc}`, `<div class="lab-row"><b>${e.icon} ${e.name}</b> <small>enchantment</small> <button class="lab-give" data-ench="${k}" data-side="L">Left</button><button class="lab-give" data-ench="${k}" data-side="R">Right</button></div><p class="small">${e.desc}</p>`))]],
    ['upgrades', '⬆ Upgrades', UPGRADES.map(u => item(`${u.id} ${u.name} ${u.desc}`, `<div class="lab-row"><b>${u.name}</b> <button class="lab-give" data-up="${u.id}">Apply</button></div><p class="small">${u.desc}</p>`))],
  ];

  const kit = `${RUN.charIcon} ${CHARACTERS[RUN.char].name} · relics: ${RUN.relics.map(r => RELICS[r].icon).join(' ') || '—'} · potions: ${RUN.potions.map(p => POTIONS[p].icon).join(' ') || '—'} · ability: ${GADGETS[RUN.gadget].icon}`;
  const el = screen(`<style>
    .lab { max-width: 980px; margin: 0 auto; text-align: left; }
    .lab-bar { position: sticky; top: 0; z-index: 3; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; padding: 8px 0; background: inherit; }
    .lab-bar input[type=search] { flex: 1 1 240px; font: inherit; font-size: 16px; padding: 8px 12px; border: 3px solid var(--ink); border-radius: 10px; }
    .lab-bar select, .lab-bar label { font: inherit; font-size: 14px; }
    .lab details { margin: 8px 0; border: 3px solid var(--ink); border-radius: 12px; background: rgba(255,255,255,0.06); padding: 4px 10px; }
    .lab summary { cursor: pointer; font-weight: 700; font-size: 18px; padding: 6px 0; }
    .lab-item { padding: 6px 0; border-top: 1px solid rgba(255,255,255,0.1); }
    .lab-item .small { margin: 2px 0 0; opacity: .85; }
    .lab-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .lab-row code { opacity: .6; font-size: 12px; }
    .lab-zones { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }
    .lab button.lab-go, .lab button.lab-give, .lab button.lab-hero { font: inherit; font-size: 12px; padding: 3px 8px; border: 2px solid var(--ink); border-radius: 8px; background: #3a2a4a; color: #fff; cursor: pointer; }
    .lab button.lab-go.used { background: #2a6a3a; }
    .lab button.lab-hero.on, .lab button:disabled { background: #555; cursor: default; }
    .lab .kit { font-size: 14px; opacity: .9; }
  </style>
  <div class="lab">
    <h2>🧪 Test Lab</h2>
    <p class="small">Every table, land and item in the game. Click a land under a table to play it (green = that land normally rolls that table). Give yourself anything first. Lab runs are never saved and earn no achievements; finishing or quitting a battle comes back here.</p>
    <div class="lab-bar">
      <input type="search" id="lab-q" placeholder="Search everything (name, effect, tag, land…)" value="${esc2(LAB.q)}">
      <label>Battle <select id="lab-type"><option value="table">normal</option><option value="elite">elite</option><option value="boss">boss</option></select></label>
      <label>Act <select id="lab-act"><option>1</option><option>2</option><option>3</option></select></label>
      <label><input type="checkbox" id="lab-en"${LAB.enemies ? ' checked' : ''}> monsters</label>
      <button class="btn" id="lab-open">Expand all</button><button class="btn" id="lab-close">Collapse all</button>
      <button class="btn" id="lab-reset">Reset kit</button><button class="btn" id="lab-back">${LAB.stash ? '← Back to my run' : '← Title'}</button>
    </div>
    <p class="kit">Current kit: ${kit}</p>
    ${sections.map(([id, title, items]) => `<details data-sec="${id}"${LAB.open[id] ? ' open' : ''}><summary>${title} <small class="lab-count">(${items.length})</small></summary>${items.join('')}</details>`).join('')}
  </div>`, 'lab-screen');

  el.querySelector('#lab-type').value = LAB.type; el.querySelector('#lab-act').value = String(LAB.act);
  const q = el.querySelector('#lab-q');
  const filter = () => {
    LAB.q = q.value; const t = q.value.trim().toLowerCase();
    el.querySelectorAll('details[data-sec]').forEach(d => {
      let n = 0; d.querySelectorAll('.lab-item').forEach(it => { const show = !t || it.dataset.text.includes(t); it.style.display = show ? '' : 'none'; if (show) n++; });
      d.querySelector('.lab-count').textContent = `(${n})`; d.style.display = t && !n ? 'none' : ''; if (t && n) d.open = true;
    });
  };
  q.oninput = filter; filter(); if (LAB.q) q.focus();
  el.querySelectorAll('details[data-sec]').forEach(d => d.ontoggle = () => { if (!q.value.trim()) LAB.open[d.dataset.sec] = d.open; });
  el.querySelector('#lab-open').onclick = () => el.querySelectorAll('details[data-sec]').forEach(d => { d.open = true; LAB.open[d.dataset.sec] = true; });
  el.querySelector('#lab-close').onclick = () => el.querySelectorAll('details[data-sec]').forEach(d => { d.open = false; LAB.open[d.dataset.sec] = false; });
  el.querySelector('#lab-type').onchange = e => { LAB.type = e.target.value; };
  el.querySelector('#lab-act').onchange = e => { LAB.act = +e.target.value; RUN.act = LAB.act; };
  el.querySelector('#lab-en').onchange = e => { LAB.enemies = e.target.checked; };
  el.querySelector('#lab-reset').onclick = () => { labRun(LAB.hero); labScreen(); };
  el.querySelector('#lab-back').onclick = labBack;
  el.querySelectorAll('.lab-go').forEach(b => b.onclick = () => labBattle(b.dataset.z, b.dataset.l));
  el.querySelectorAll('.lab-hero').forEach(b => b.onclick = () => { LAB.hero = b.dataset.h; labRun(LAB.hero); labScreen(); });
  el.querySelectorAll('.lab-give').forEach(b => b.onclick = () => {
    const d = b.dataset;
    if (d.relic) gainRelic(d.relic);
    if (d.potion && !givePotion(d.potion)) return toast('Potion slots full (' + RUN.stats.potionSlots + ')');
    if (d.gadget) RUN.gadget = d.gadget;
    if (d.paddle) RUN.paddleType = d.paddle;
    if (d.ench) { RUN.paddles = RUN.paddles || { L: null, R: null }; RUN.paddles[d.side] = d.ench; }
    if (d.up) UPGRADES.find(u => u.id === d.up).apply(RUN.stats);
    toast('Given: ' + b.closest('.lab-item').querySelector('b').textContent.trim()); labScreen();
  });
}
