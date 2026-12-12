'use strict';
// ===== Dungeon Plunge — run layer (map, rewards, shop, events, rest) =====
let RUN = null;
const ROWS = 12, SAVE_KEY = 'dungeonPlungeSaveStable';
// The run's score: every table starts at zero and is added to RUN.score when it ends, won or lost. The best run is kept on this device.
const BEST_KEY = SAVE_KEY + '-best';
const bestRun = () => { try { return +localStorage.getItem(BEST_KEY) || 0; } catch (e) { return 0; } };
function runScoreLine() { // for the end of a run: the total, and whether it beats the best
  const s = RUN.score || 0, best = bestRun(); if (s > best) try { localStorage.setItem(BEST_KEY, s); } catch (e) { }
  return `<div class="px-board"><canvas class="pxscore" data-score="${s}" data-label="Run score"></canvas></div><p>${s > best ? (best ? `New best! The old one was ${fmt(best)}.` : 'Your first score to beat.') : `Best run: ${fmt(best)}`}</p>`;
}
for (const k of ['', 'Ach']) try { if (localStorage.getItem(SAVE_KEY + k) == null && localStorage.getItem('drainCrawlerSaveStable' + k) != null) localStorage.setItem(SAVE_KEY + k, localStorage.getItem('drainCrawlerSaveStable' + k)); } catch (e) { } /* carry saves over from the Drain Crawler name */
const lore = (a, n) => { const z = ZONES[n.zone]; return rnd(a).replace(/\{e\}/g, z.enemy.name).replace(/\{z\}/g, z.name).replace(/\{b\}/g, n.bossName || ''); };
const rnd = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const app = () => document.getElementById('app');
const save = () => { if (RUN && RUN.lab) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(RUN)); } catch (e) { } };
const clearSave = () => { try { localStorage.removeItem(SAVE_KEY); } catch (e) { } };

function gainRelic(id) { if (!RUN.relics.includes(id)) { RUN.relics.push(id); const r = RELICS[id]; if (r.onGain) r.onGain(RUN.stats, RUN); } return RELICS[id].name; }
// Rarer relics are stronger and turn up less often: within a pool, commons are weighted 6, uncommons 3, rares 1 (boss relics 1).
const RARITY_WEIGHT = { common: 6, uncommon: 3, rare: 1, boss: 1 };
function randomRelicId(rarities) { const pool = Object.keys(RELICS).filter(k => rarities.includes(RELICS[k].rarity) && !RUN.relics.includes(k)); if (!pool.length) return null;
  let t = Math.random() * pool.reduce((a, k) => a + (RARITY_WEIGHT[RELICS[k].rarity] || 1), 0); for (const k of pool) if ((t -= RARITY_WEIGHT[RELICS[k].rarity] || 1) < 0) return k; return pool[pool.length - 1]; }
function gainRandomRelic(rarities) { const id = randomRelicId(rarities); return id ? gainRelic(id) : '50 gold (nothing left)'; }
function givePotion(id) { if (RUN.potions.length >= RUN.stats.potionSlots) return null; id = id || rnd(Object.keys(POTIONS)); RUN.potions.push(id); return POTIONS[id].name; }
// what an upgrade changes, as [label, old, new], in the character sheet's words and numbers
function upgradeSteps(u) { const now = RUN.stats, next = { ...now }; u.apply(next); const rows = [...SHEET.flatMap(g => g[2]), ...SHEET_PARTS];
  return u.keys.map(k => { const r = rows.find(x => x[0] === k); return [r[1], r[2](now[k]), r[2](next[k])]; }); }
// three icons; pointing at one (or a first tap) explains it underneath, a click (or a second tap) takes it
function upgradePicks(el, ups, take) {
  const box = el.querySelector('.px-ups'), say = el.querySelector('.px-upsay'); let on = -1, touch = false;
  const show = i => { on = i; box.querySelectorAll('button').forEach((b, j) => b.classList.toggle('on', j === i)); const u = ups[i];
    say.innerHTML = `<b>${u.stat}</b><p>${u.what}</p>${upgradeSteps(u).map(([l, a, b]) => `<div class="step"><span>${l}</span> <s>${a}</s> <i aria-label="becomes">▶</i> <em>${b}</em></div>`).join('')}${touch ? '<small>Tap again to take it</small>' : ''}`; };
  box.querySelectorAll('button').forEach((b, i) => { b.onpointerdown = e => { touch = e.pointerType === 'touch'; }; b.onpointerenter = e => { if (e.pointerType !== 'touch') { touch = false; show(i); } }; b.onfocus = () => { if (!touch) show(i); };
    b.onclick = () => { if (touch && on !== i) return show(i); take(ups[i]); }; });
}
function randomUpgrades(n) { return shuffle(UPGRADES).slice(0, n); }
function price(p) { return Math.round(p * (RUN.relics.includes('lucky_coin') ? 0.8 : 1)); }

// ---------- map ----------
function pickType(r) {
  if (r === 0) return 'table';
  if (r === ROWS - 1) return 'boss';
  if (r === ROWS - 2) return 'rest';
  if (r === 6) return 'treasure';
  const w = [['table', 45], ['event', 22], ['shop', r >= 2 ? 12 : 0], ['elite', r >= 3 ? 13 : 0], ['rest', r >= 4 ? 8 : 0]];
  let t = Math.random() * w.reduce((a, b) => a + b[1], 0);
  for (const [k, v] of w) { if ((t -= v) < 0) return k; }
  return 'table';
}
function genMap(act) {
  const zones = ACT_ZONES[act - 1], rows = [];
  /* REALMS: 4 or 5 lands laid out on the map first (a forest here, a coast there), each node takes the land it stands in, so the map reads like a real one */
  const pickZ = zones.slice().sort(() => Math.random() - 0.5).slice(0, Math.min(zones.length, 4 + (Math.random() < 0.5 ? 1 : 0)));
  const realms = pickZ.map((z, k) => ({ z, x: 0.15 + Math.random() * 0.7, r: (k + 0.5) * ROWS / pickZ.length + (Math.random() - 0.5) * 1.5 }));
  const zoneAt = (x, r) => realms.reduce((b, R) => { const d = Math.hypot((x - R.x) * 7, r - R.r) + Math.random() * 0.8; return d < b.d ? { d, z: R.z } : b; }, { d: 1e9 }).z;
  for (let r = 0; r < ROWS; r++) {
    const n = r === ROWS - 1 ? 1 : r === 0 ? 3 : 2 + Math.floor(Math.random() * 3), row = [];
    for (let i = 0; i < n; i++) {
      const type = pickType(r), nx = n === 1 ? 0.5 : 0.12 + 0.76 * i / (n - 1) + (Math.random() - 0.5) * 0.05, zone = zoneAt(nx, r);
      const node = { type, zone, x: nx, next: [], done: false };
      if (type === 'table' || type === 'elite') node.layout = rnd(ZONE_LAYOUTS[zone]);
      if (type === 'table' && (act - 1) * ROWS + r >= THEME_FROM_FLOOR && Math.random() < THEME_CHANCE) node.theme = rnd(Object.keys(THEMES).filter(k => k !== 'tide' || WET_ZONES.includes(zone))); // an encounter theme (the rising tide only where there is water)
      if (type === 'elite') node.mods = [rnd(ELITE_MODS)];
      if (type === 'boss') { const b = rnd([].concat(BOSSES[act - 1])); Object.assign(node, { layout: b.layout, mods: b.mods, bossName: b.name, bossDesc: b.desc, bossKind: b.kind || null }); }
      row.push(node);
    }
    rows.push(row);
  }
  const noShopRuns = () => { for (let r = 0; r < ROWS - 1; r++) for (const a of rows[r]) if (a.type === 'shop') for (const j of a.next) { const b = rows[r + 1][j]; // never merchant → merchant
    if (b.type === 'shop') { b.type = 'table'; b.layout = rnd(ZONE_LAYOUTS[b.zone]); } } };
  for (let r = 0; r < ROWS - 1; r++) {
    const A = rows[r], B = rows[r + 1], has = new Set();
    A.forEach(a => {
      const sorted = B.map((b, j) => [Math.abs(b.x - a.x), j]).sort((p, q) => p[0] - q[0]);
      a.next.push(sorted[0][1]); has.add(sorted[0][1]);
      if (sorted[1] && Math.random() < 0.45) { a.next.push(sorted[1][1]); has.add(sorted[1][1]); }
    });
    B.forEach((b, j) => { if (!has.has(j)) { let bi = 0, bd = 9; A.forEach((a, i) => { const d = Math.abs(a.x - b.x); if (d < bd) { bd = d; bi = i; } }); A[bi].next.push(j); } });
  }
  noShopRuns();
  return rows;
}
function floorIndex(row) { return (RUN.act - 1) * ROWS + row; }
function tableTarget(node, row) {
  const f = floorIndex(row);
  let t = 15000 * Math.pow(1.15, f) * (node.type === 'elite' ? 1.5 : node.type === 'boss' ? 2.2 : 1);
  const mag = Math.pow(10, Math.floor(Math.log10(t)) - 1);
  return Math.round(t / mag) * mag;
}

// ---------- chrome ----------
function paddleChips() {
  const p = RUN.paddles || {}; if (!p.L && !p.R) return '';
  const chip = (side, id) => id ? `<span class="potslot enchant" data-tip="${esc((side === 'L' ? 'Left' : 'Right') + ' flipper · ' + tipFor.enchant(id))}">${ENCHANTS[id].icon}<kbd>${side}</kbd></span>` : `<span class="potslot empty" data-tip="${side === 'L' ? 'Left' : 'Right'} flipper: no enchantment"><kbd>${side}</kbd></span>`;
  return `<span class="pots">${chip('L', p.L)}${chip('R', p.R)}</span>`;
}
// Pick which flipper gets an enchantment. Replaces whatever was there.
function enchantScreen(id, done) {
  if (!RUN.paddles) RUN.paddles = { L: null, R: null };
  const E = ENCHANTS[id], cur = s => RUN.paddles[s] ? `replaces ${ENCHANTS[RUN.paddles[s]].icon} ${ENCHANTS[RUN.paddles[s]].name}` : 'empty';
  const el = screen(`<h2>${E.icon} ${E.name}</h2><p class="story">${kw(E.desc)}</p><h3>Bind it to which flipper?</h3>
    <div class="cards"><div class="card icard" data-s="L"><div class="icon">⟋</div><b>Left flipper</b><small>${cur('L')}</small></div>
    <div class="card icard" data-s="R"><div class="icon">⟍</div><b>Right flipper</b><small>${cur('R')}</small></div></div>`);
  el.querySelectorAll('.card[data-s]').forEach(c => c.onclick = () => { RUN.paddles[c.dataset.s] = id; save(); done(); });
}
// The box itself, and where it goes, is js/feedback.js.
const GAME_VERSION = 'after v0.29'; // the published site sets its own label (window.BUILD, tools/build-site.mjs)
const feedbackBtn = cls => `<a class="${cls}" href="#" data-tip="Send feedback">💬 Feedback</a>`;
function topbar() {
  const r = RUN;
  const relics = r.relics.map(id => `<span class="relic r-${RELICS[id].rarity}" data-tip="${esc(tipFor.relic(id))}">${RELICS[id].icon}</span>`).join('');
  const pots = Array.from({ length: r.stats.potionSlots }, (_, i) => { const id = r.potions[i]; return id ? `<span class="potslot" data-tip="${esc(tipFor.potion(id))}">${POTIONS[id].icon}</span>` : '<span class="potslot empty" data-tip="Empty potion slot"></span>'; }).join('');
  const bts = (r.ballTypes || []).map(k => `<span class="potslot btype" data-tip="${esc(ballTip(k))}">${window.pixIcon && pixIcon('ball_' + k, 3) ? `<img class="pxi" src="${pixIcon('ball_' + k, 3)}" alt="">` : BALL_TYPES[k].icon}</span>`).join('');
  const gd = r.gadget ? `<span class="potslot gadget" data-tip="${esc(tipFor.gadget(r.gadget))}">${GADGETS[r.gadget].icon}</span>` : '';
  return `<div class="topbar"><span class="who">${r.charIcon} ${CHARACTERS[r.char].name}</span><button class="sheetbtn" data-tip="Character sheet: your stats and what they do (C)">📜</button>
    <span class="hp">❤ ${r.hp}/${r.maxHp}</span><span class="gold">◉ ${r.gold}</span><span>Act ${r.act}</span>${r.lab ? '' : `<span class="runscore" data-tip="Run score: the score of every table you have finished this run, added up. An extra ball every ${fmt(EXTRA_BALL_EVERY)}: the next at ${fmt((Math.floor((r.score || 0) / EXTRA_BALL_EVERY) + 1) * EXTRA_BALL_EVERY)}">★ ${fmt(r.score || 0)}</span>`}${wizBadge(r)}
    <span>⚪ ${r.stats.balls} balls · Mult ×${+r.stats.mult.toFixed(2)}</span>
    <span class="pots">${pots}${gd}${bts}</span>${paddleChips()}<span class="relics">${relics}</span>${feedbackBtn('fb-top')}</div>`;
}
// Tooltips: hover any [data-tip] to see it; right-click (or long-press on touch) pins it until you click elsewhere.
const esc = t => String(t).replace(/"/g, '&quot;');
const tipFor = { relic: id => `${RELICS[id].name} (${RELICS[id].rarity} · ${RELICS[id].tag}): ${RELICS[id].desc}`, potion: id => `${POTIONS[id].name} (potion, one use): ${POTIONS[id].desc}`,
  gadget: id => `${GADGETS[id].name} (hero ability, ${GADGETS[id].cd}s cooldown): ${GADGETS[id].desc}`, enchant: id => `${ENCHANTS[id].name} (paddle enchantment): ${ENCHANTS[id].desc}`, mod: id => `${MODS[id].name} (curse): ${MODS[id].desc || ''}` };
// Wrap glossary keywords in highlighted spans (each hoverable on its own).
function kw(text) {
  text = String(text); let out = '', i = 0;
  while (i < text.length) {
    let best = null;
    for (const g of GLOSSARY) { g.re.lastIndex = 0; const m = new RegExp(g.re.source, 'i').exec(text.slice(i)); if (m && (!best || m.index < best.m.index)) best = { g, m }; }
    if (!best) { out += text.slice(i); break; }
    out += text.slice(i, i + best.m.index) + `<span class="kw" data-kwname="${best.g.name}">${best.m[0]}</span>`;
    i += best.m.index + best.m[0].length;
  }
  return out;
}
function keywordsIn(text) { const seen = []; for (const g of GLOSSARY) if (g.re.test(text) && !seen.includes(g)) seen.push(g); return seen; }
(function initTips() {
  const tip = document.createElement('div'); tip.id = 'tip'; document.body.appendChild(tip);
  let pinned = false, pressT = null;
  const show = (el, x, y) => {
    let main, kws;
    if (el.dataset.kwname) { const g = GLOSSARY.find(g => g.name === el.dataset.kwname); main = ''; kws = g ? [g] : []; }
    else { main = `<div class="tmain">${kw(el.dataset.tip)}</div>`; kws = keywordsIn(el.dataset.tip); }
    tip.innerHTML = main + kws.map(g => `<div class="tkw"><b>${g.name}</b>${g.text}</div>`).join('');
    if (!tip.innerHTML) return;
    tip.style.display = 'block';
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(6, Math.min(innerWidth - w - 6, x + 14)) + 'px';
    tip.style.top = (y + h + 20 > innerHeight ? y - h - 10 : y + 16) + 'px';
  };
  const hide = () => { tip.style.display = 'none'; pinned = false; };
  document.addEventListener('mouseover', e => { const el = e.target.closest('[data-tip],[data-kwname]'); if (el && !pinned) show(el, e.clientX, e.clientY); });
  document.addEventListener('mousemove', e => { const el = e.target.closest('[data-tip],[data-kwname]'); if (el && !pinned) show(el, e.clientX, e.clientY); else if (!el && !pinned) tip.style.display = 'none'; });
  document.addEventListener('contextmenu', e => { const el = e.target.closest('[data-tip],[data-kwname]'); if (el) { e.preventDefault(); show(el, e.clientX, e.clientY); pinned = true; } });
  document.addEventListener('mousedown', e => { if (pinned && e.button === 0 && !e.target.closest('#tip')) hide(); });
  // press and hold shows the tip; letting go after a hold doesn't also tap the thing (so holding a map node reads it without entering it)
  let held = false;
  document.addEventListener('touchstart', e => { held = false; const el = e.target.closest('[data-tip],[data-kwname]'); if (!el) { hide(); return; } const t = e.touches[0]; pressT = setTimeout(() => { show(el, t.clientX, t.clientY); pinned = true; held = true; }, 450); }, { passive: true });
  document.addEventListener('touchmove', () => clearTimeout(pressT), { passive: true });
  document.addEventListener('touchend', e => { clearTimeout(pressT); if (held && e.cancelable) e.preventDefault(); });
  document.addEventListener('click', e => { if (held) { held = false; e.stopPropagation(); e.preventDefault(); } }, true);
  document.addEventListener('contextmenu', e => { if (held) e.preventDefault(); }, true);
})();
function wireTips() {}
function toast(msg) {
  let t = document.getElementById('toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
  t.textContent = msg; t.className = 'show'; clearTimeout(t._h); t._h = setTimeout(() => t.className = '', 2600);
}
function screen(html, cls = '') {
  app().innerHTML = (RUN ? topbar() : '') + `<div class="screen ${cls}">${html}</div>`;
  wireTips(app()); if (window.pixMount) pixMount(app());
  return app().querySelector('.screen');
}
const pixScene = el => { if (window.drawTitleScene) { const cv = document.createElement('canvas'); cv.className = 'titlebg'; el.prepend(cv); drawTitleScene(cv); } }; // the castle at night, dimmed, behind a page
function relicCard(id, extra = '') { const r = RELICS[id]; return `<div class="card icard r-${r.rarity}" data-id="${id}" data-tip="${esc(tipFor.relic(id))}"><div class="icon">${r.icon}</div><b>${r.name}</b><small>${r.rarity} · ${r.tag}</small>${extra}</div>`; }

// ---------- achievements (permanent, across runs) ----------
const ACH_KEY = SAVE_KEY + 'Ach';
function achState() { let a = null; try { a = JSON.parse(localStorage.getItem(ACH_KEY)); } catch (e) { } return a || { got: {}, life: { kills: 0, wins: {} } }; }
function achSave(a) { if (RUN && RUN.lab) return; try { localStorage.setItem(ACH_KEY, JSON.stringify(a)); } catch (e) { } }
function achCheck(ev, ctx) {
  const a = achState(); ctx.life = a.life; ctx.hero = RUN.char; const fresh = [];
  for (const x of ACHIEVEMENTS) {
    if (x.ev !== ev || a.got[x.id] || (x.hero && x.hero !== RUN.char)) continue;
    let ok = false; try { ok = !!x.check(ctx); } catch (e) { }
    if (ok) { a.got[x.id] = Date.now(); fresh.push(x); }
  }
  achSave(a); fresh.forEach((x, i) => setTimeout(() => achToast(x), 300 + i * 2200));
}
function achToast(x) {
  const t = document.createElement('div'); t.className = 'achtoast'; t.innerHTML = `<span class="ai">${x.icon}</span><span><small>Achievement unlocked</small><b>${esc(x.name)}</b><i>${esc(x.desc)}</i></span>`;
  document.body.appendChild(t); requestAnimationFrame(() => t.classList.add('show')); setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 400); }, 3200);
}
function achBattle(n, info) {
  const a = achState(); a.life.kills = (a.life.kills || 0) + (info.kills || 0); achSave(a);
  const hpLost = Math.max(0, (n._hp0 ?? RUN.hp) - RUN.hp);
  RUN.flawlessStreak = hpLost === 0 ? (RUN.flawlessStreak || 0) + 1 : 0;
  achCheck('table', { n, info, run: RUN, hpLost });
}
function achRunWon() { const a = achState(); a.life.wins = a.life.wins || {}; a.life.wins[RUN.char] = (a.life.wins[RUN.char] || 0) + 1; achSave(a); achCheck('run', { n: {}, info: {}, run: RUN, hpLost: 0 }); }
function achScreen() {
  const a = achState(), total = ACHIEVEMENTS.length, got = ACHIEVEMENTS.filter(x => a.got[x.id]).length;
  const card = x => `<div class="ach ${a.got[x.id] ? 'got' : ''}" data-tip="${esc(x.desc)}"><span class="ai">${a.got[x.id] ? x.icon : '🔒'}</span><span><b>${esc(x.name)}</b><i>${esc(x.desc)}</i></span></div>`;
  const groups = [['General', ACHIEVEMENTS.filter(x => !x.hero)], ...Object.entries(CHARACTERS).filter(([, c]) => !c.hidden).map(([h, c]) => [c.icon + ' ' + c.name, ACHIEVEMENTS.filter(x => x.hero === h)])];
  const el = screen(`<h2>Achievements</h2><p class="small">${got} / ${total} unlocked · ${a.life.kills || 0} enemies slain across all runs</p>
    ${groups.map(([g, xs]) => `<h3>${esc(g)} <small>${xs.filter(x => a.got[x.id]).length}/${xs.length}</small></h3><div class="achs">${xs.map(card).join('')}</div>`).join('')}
    <button class="btn big" id="back">Back</button>`, 'achscreen');
  el.querySelector('#back').onclick = titleScreen;
}

// ---------- title & character ----------
function titleScreen() {
  RUN = null;
  let saved = null; try { saved = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { }
  const el = screen(`${feedbackBtn('fb-title')}<h1 class="logo">DUNGEON<br>PLUNGE</h1><p class="sub">an epic saga of steel, sorcery, and flippers</p><p class="small lore">${LORE.title}</p>${bestRun() ? `<p class="gold">★ Best run ${fmt(bestRun())}</p>` : ''}
    <button class="btn big" id="new">New Run</button>${saved ? '<button class="btn" id="cont">Continue Run</button>' : ''}<button class="btn" id="labbtn">🧪 Test Lab</button><button class="btn" id="achbtn">🏆 Achievements <small>${(() => { const a = achState(); return ACHIEVEMENTS.filter(x => a.got[x.id]).length + '/' + ACHIEVEMENTS.length; })()}</small></button>
    <details class="how"><summary><b>How it works</b></summary> Journey across a branching map. Every battle is a pinball table (this is normal). Complete each battle's quest. Your health AND your pouch of balls carry across the whole run: run out of either and the saga ends.
    Enemies run onto the table, wind up, and fire at your pilot capsule — smash them with the ball. Drains hurt too.
    Win tables for gold, upgrades, potions and relics that stack into builds: kickbacks, multipliers, extra balls, last-ball martyr, elemental.</details>`, 'title');
  if (window.drawTitleScene) { const cv = document.createElement('canvas'); cv.className = 'titlebg'; el.prepend(cv); drawTitleScene(cv); } // pixel castle at night behind the menu
  el.querySelector('#new').onclick = charScreen; el.querySelector('#achbtn').onclick = achScreen; el.querySelector('#labbtn').onclick = () => labScreen();
  if (saved) el.querySelector('#cont').onclick = () => {
    RUN = saved;
    RUN.relics = (RUN.relics || []).filter(id => RELICS[id]); /* basketball was removed: drop the old Sharpshooter relic and hoop tables from saved runs */
    for (const row of RUN.map || []) for (const n of row || []) if (n) { if (n.layout && !LAYOUTS[n.layout]) n.layout = 'gauntlet'; if (n.chapters) n.chapters = n.chapters.filter(c => c.kind !== 'hoop'); }
    // A battle left partway through restarts from its intro, with the pre-battle HP/balls that were saved on entering it.
    if (RUN.inBattle) return tableIntro(RUN.map[RUN.row][RUN.col], RUN.row);
    mapScreen();
  };
}
function charScreen() {
  const el = screen(`<h2>Choose your hero</h2><div class="cards">${Object.entries(CHARACTERS).filter(([, c]) => !c.hidden).map(([id, c]) => `<div class="card" data-id="${id}" style="border-color:${c.color}"><div class="icon">${c.icon}</div><b data-tip="${esc(LORE.chars[id])}">${c.name}</b><p class="small">${kw(c.desc)}</p><div class="kit">
      ${c.relics.map(r => `<div data-tip="${esc(tipFor.relic(r))}">${RELICS[r].icon} ${RELICS[r].name} <span class="k">relic</span></div>`).join('')}
      ${c.paddle ? `<div data-tip="${esc(PADDLES[c.paddle].name + ' (paddle): ' + PADDLES[c.paddle].desc)}">${PADDLES[c.paddle].icon} ${PADDLES[c.paddle].name} <span class="k">paddle</span></div>` : ''}
      <div data-tip="${esc(tipFor.gadget(c.gadget))}">${GADGETS[c.gadget].icon} ${GADGETS[c.gadget].name} <span class="k">ability</span></div>
      ${c.potions.map(p => `<div data-tip="${esc(tipFor.potion(p))}">${POTIONS[p].icon} ${POTIONS[p].name} <span class="k">potion</span></div>`).join('')}
    </div></div>`).join('')}</div>
    <p class="small">Hover anything to see what it does.</p>`);
  el.querySelectorAll('.card').forEach(c => c.onclick = () => startRun(c.dataset.id));
}
// ball types: a card, and taking one
function ballCard(k, foot) { const t = BALL_TYPES[k], love = (CHARACTERS[RUN.char] || {}).ballLove === k;
  return `<div class="card icard ballcard" style="--bc:${t.color}" data-tip="${esc(ballTip(k))}"><div class="icon">${window.pixIcon && pixIcon('ball_' + k, 4) ? `<img class="pxi big" src="${pixIcon('ball_' + k, 4)}" alt="">` : t.icon}</div><b>${t.name}</b><small>${love ? '♥ your hero\'s favourite · ' : ''}ball type</small>${foot}</div>`; }
function ballTip(k) { const t = BALL_TYPES[k]; return `${t.name} (ball type: your balls take turns being each type you own): ${t.desc} Edge in: ${t.edge.map(e => THEMES[e].name).join(', ')}.`; }
function gainBallType(k) { RUN.ballTypes = RUN.ballTypes || []; if (!RUN.ballTypes.includes(k)) RUN.ballTypes.push(k); toast(BALL_TYPES[k].name + ' added: your balls now take turns being ' + RUN.ballTypes.map(x => BALL_TYPES[x].name).join(', ')); save(); }
function startRun(charId) {
  const c = CHARACTERS[charId], stats = BASE_STATS(); stats.hp = 75;
  c.setup(stats);
  RUN = { char: charId, charIcon: c.icon, ballTypes: [], act: 1, hp: stats.hp, maxHp: stats.hp, gold: 60, stats, relics: [], potions: [], gadget: c.gadget, paddleType: c.paddle || null, map: genMap(1), row: -1, col: -1, seenEvents: [], kills: 0, tables: 0, score: 0 };
  delete stats.hp;
  c.relics.forEach(gainRelic); c.potions.forEach(p => givePotion(p));
  save(); mapScreen();
}

// ---------- map screen ----------
const NODE_ICON = { table: '⚔', elite: '☠', shop: '$', event: '?', rest: '♨', treasure: '◆', boss: '♛' };
const NODE_NAME = { table: 'Monster', elite: 'Champion', shop: 'Merchant', event: 'Unknown', rest: 'Campfire', treasure: 'Treasure', boss: 'Boss' };
function reachable() {
  if (RUN.row === -1) return RUN.map[0].map((_, i) => [0, i]);
  if (RUN.row >= ROWS - 1) return [];
  return RUN.map[RUN.row][RUN.col].next.map(j => [RUN.row + 1, j]);
}
const pxIco = (key, emoji) => window.pixIcon && pixIcon(key) ? `<img class="pxi" src="${pixIcon(key)}" alt="">` : emoji;
function mapScreen() {
  save();
  const land = feat('landMap') && window.landLayout ? landLayout(RUN.map) : null; // the island map: nodes wander from the bottom left to the top right
  const RH = 70, W = land ? land.W : 400, H = land ? land.H : ROWS * RH + 80, Y = (r, n) => land ? land.at.get(n).y : H - 40 - r * RH, X = n => land ? land.at.get(n).x : 30 + n.x * (W - 60);
  const reach = reachable(), isReach = (r, i) => reach.some(([a, b]) => a === r && b === i);
  let edges = '', nodes = '';
  RUN.map.forEach((row, r) => row.forEach((n, i) => {
    n.next.forEach(j => { const m = RUN.map[r + 1][j]; edges += `<line x1="${X(n)}" y1="${Y(r, n)}" x2="${X(m)}" y2="${Y(r + 1, m)}" class="${n.done && (m.done || isReach(r + 1, j)) ? 'trail' : ''}"/>`; });
    const z = ZONES[n.zone], cur = r === RUN.row && i === RUN.col;
    nodes += `<g class="node ${n.type} ${isReach(r, i) ? 'reach' : ''} ${n.done ? 'done' : ''} ${cur ? 'cur' : ''}" data-r="${r}" data-i="${i}" data-tip="${esc(n.theme ? THEMES[n.theme].name + ': ' + THEMES[n.theme].desc + ' (' + z.name + ')' + (RUN.ballTypes || []).filter(k => BALL_TYPES[k].edge.includes(n.theme)).map(k => ' Your ' + BALL_TYPES[k].name + ' has an edge here.').join('') : NODE_NAME[n.type] + ' (' + z.name + ')' + (n.type === 'table' || n.type === 'elite' || n.type === 'boss' ? ' ' + z.desc : ''))}">
      ${n.theme ? `<circle cx="${X(n)}" cy="${Y(r, n)}" r="21" class="themering" style="stroke:${THEMES[n.theme].color}"/>` : ''}
      <circle cx="${X(n)}" cy="${Y(r, n)}" r="${land ? (n.type === 'boss' ? 36 : 25) : n.type === 'boss' ? 24 : 16}" style="stroke:${z.color}"/>
      ${n.theme ? `<circle cx="${X(n)}" cy="${Y(r, n)}" r="13" class="themefill" style="fill:${THEMES[n.theme].color}"/>` : ''}
      <text x="${X(n)}" y="${Y(r, n) + 6}"${n.theme ? ` class="themeicon" style="fill:${THEMES[n.theme].color}"` : ''}>${n.theme ? THEMES[n.theme].icon : NODE_ICON[n.type]}</text>
      </g>`; // map shows icons only: the name and what it means come on hover, or press and hold on touch
  }));
  const el = screen(`<div class="maphead"><h2>Act ${RUN.act}</h2></div>
    <div class="mapwrap${land ? ' land' : ''}"><svg viewBox="0 0 ${W} ${H}" class="map">${edges}${nodes}</svg></div>`, 'mapscreen');
  el.querySelectorAll('.node.reach').forEach(g => g.onclick = () => enterNode(+g.dataset.r, +g.dataset.i));
  if (window.drawPixelMap) drawPixelMap(el.querySelector('.mapwrap'), { W, H, X, Y, isReach, land: !!land }); // the pixel art map (js/pixmap.js) under the invisible SVG
  const cur = el.querySelector('.node.reach') || el.querySelector('.node.cur'); if (cur) cur.scrollIntoView({ block: 'center', inline: 'center' });
}
function enterNode(r, i) {
  RUN.row = r; RUN.col = i; const n = RUN.map[r][i]; n.done = true;
  const battle = n.type === 'table' || n.type === 'elite' || n.type === 'boss';
  if (battle) RUN.inBattle = true;
  save();
  if (battle) return tableIntro(n, r);
  if (n.type === 'shop') return shopScreen(n);
  if (n.type === 'event') return eventScreen();
  if (n.type === 'rest') return restScreen();
  if (n.type === 'treasure') return treasureScreen();
}

// ---------- table ----------
const PERFECT_HINT = { lane: 'Roll the ball through the gold ★ lane on launch (flip to move it).', orbit: 'Launch hard enough to orbit the top arch.', power: 'Release the plunger while the charge is inside the gold band.' };
const plural = w => /(ch|sh|s|x)$/.test(w) ? w + 'es' : w + 's';
function genChapters(n) {
  const L = LAYOUTS[n.layout], z = ZONES[n.zone], f = n.floor;
  if (n.bossKind === 'glutton') return [{ kind: 'glutton', n: 10 + Math.round(f / 2), icon: '👄', label: `Pound The Glutton ${10 + Math.round(f / 2)} times` }];
  const th = n.theme && THEMES[n.theme], tc = th && th.chapters(f);
  if (tc) return tc.map(c => Object.assign({}, c, { label: c.label.replace('{n}', c.n).replace('{e}s', 'monsters').replace('{e}', 'monster') }));
  if (n.type === 'table' && f < SIMPLE_FLOORS) { const k = rnd(SIMPLE_QUESTS.filter(q => OBJECTIVES[q].need(L))) || 'enemy', o = OBJECTIVES[k], num = o.n(f); // a simple table: one plain quest
    return [{ kind: k, n: num, icon: o.icon, label: o.label.replace('{n}', num).replace('{e}s', 'monsters').replace('{e}', 'monster') }]; }
  const pool = shuffle(Object.keys(OBJECTIVES).filter(k => k !== 'score' && OBJECTIVES[k].need(L)));
  const count = n.type === 'boss' ? 2 : n.type === 'elite' || n.theme === 'tide' ? 2 : 1;
  const kinds = pool.slice(0, count);
  if (n.type === 'boss') kinds.push('score'); else if (n.type === 'table' && Math.random() < 0.25) kinds[0] = 'score';
  return kinds.map(k => {
    const o = OBJECTIVES[k], num = k === 'score' ? n.target : o.n(f);
    return { kind: k, n: num, icon: o.icon, label: o.label.replace('{n}', k === 'score' ? fmt(num) : num).replace('{e}s', 'monsters').replace('{e}', 'monster').replace('{z}', z.name) };
  });
}
const SIDE_REWARDS = [
  { id: 'gold', label: '+30 gold', give: g => g.addGold(30) },
  { id: 'potion', label: 'a random potion', give: g => { const p = givePotion(); g.float(p ? 'Got ' + p : 'Potions full', 222, 560, '#8ff'); g.hudBuilt = false; } },
  { id: 'ball', label: '+1 ball', give: g => { g.s.balls++; g.reserve++; g.float('+1 BALL', 222, 560, '#fff'); } },
  { id: 'heal', label: 'heal 12 HP', give: g => g.heal(12) },
  { id: 'mult', label: '+1 Mult this battle', give: g => g.addMult(1) },
];
function genSideQuest(n) {
  const L = LAYOUTS[n.layout], z = ZONES[n.zone], used = n.chapters.map(c => c.kind);
  /* spell a word: each letter lights from one aimed shot, in order; longer words deeper in the run */
  const f = n.floor || 0, word = rnd(SPELL_WORDS[f >= 12 ? 2 : f >= 4 ? 1 : 0]), rw = rnd(SIDE_REWARDS); /* the table puts each letter on one of its parts (PinTable.spellSetup) */
  return { spell: true, word, n: word.length, icon: '🔤', reward: rw.id, rewardLabel: rw.label, label: 'Spell ' + word };
}
function genSigil(n) { // the table's wizard sigil shot: a different objective from its chapters and side quest, at the full chapter count
  const L = LAYOUTS[n.layout], f = n.floor || 0, past = Math.max(0, (RUN.wizards || 0) - (WIZ_MAX - WIZ_NEED)); // wizard modes earned beyond the need cap make it longer
  { /* an exact-order chain of aimed shots, mostly orbits with other shots between (a shot never repeats back to back, except orbits) */
    const others = Object.keys(WIZ_SEQ).filter(k => k !== 'orbit' && WIZ_SEQ[k].need(L, f)), len = Math.min(WIZ_SEQ_MAX, WIZ_SEQ_LEN + (f >= 12 ? 1 : 0) + past), steps = [];
    for (let i = 0; i < len; i++) { const prev = steps[i - 1], opts = others.filter(k => k !== prev), orbitRun = prev === 'orbit' && steps[i - 2] === 'orbit';
      steps.push(opts.length && (orbitRun || Math.random() < 0.45) ? rnd(opts) : 'orbit'); }
    return { seq: true, steps, n: steps.length, icon: '✦', label: 'Exact order: ' + steps.map(k => WIZ_SEQ[k].name).join(', ') }; }
  const o = OBJECTIVES[k], num = Math.max(2, Math.ceil(o.n(n.floor) * (WIZ_SIGIL_K + WIZ_SIGIL_UP * past)));
  return { kind: k, n: num, icon: o.icon, label: o.label.replace('{n}', num).replace('{e}s', 'monsters').replace('{e}', 'monster') };
}
function wizBadge(r) { // how close the run is to wizard mode at this act's boss
  const got = r.sigils || 0, need = r.wizNeed || WIZ_NEED;
  return `<span class="wiz${got >= need ? ' ready' : ''}" data-tip="Wizard mode: earn a sigil on each table (its ✦ Sigil shot). With ${need} at the act boss, WIZARD MODE opens the fight: monsters stunned, ×2 damage and points, multiball, for ${WIZ_T}s. Fewer sigils give a short spark. Each wizard mode makes the next one harder: one more sigil (up to ${WIZ_MAX}), then longer sigil shots.">✦ ${'◆'.repeat(Math.min(got, need))}${'◇'.repeat(Math.max(0, need - got))}${got > need ? '+' + (got - need) : ''} ${got >= need ? 'WIZARD READY' : got + '/' + need}</span>`;
}
function tableIntro(n, r) {
  n.target = tableTarget(n, r); n.floor = floorIndex(r); n.act = RUN.act;
  if (!n.chapters) {
    n.chapters = genChapters(n);
    if (RUN.act >= CHAOS_FROM_ACT && n.type !== 'boss') { const extra = rnd(ELITE_MODS.filter(m => !(n.mods || []).includes(m))); n.mods = (n.mods || []).concat(extra); }
    const simple = n.type === 'table' && n.floor < SIMPLE_FLOORS; // the first tables are plain pinball: no side quest, no sigil
    n.side = simple ? null : genSideQuest(n);
    n.sigil = n.type === 'boss' || simple ? null : genSigil(n);
    save(); // keep the same quest if this battle is restarted
  }
  const z = ZONES[n.zone], foe = n.type === 'boss' ? n.bossName : (n.type === 'elite' ? 'Champion ' : '') + z.enemy.name;
  const line = lore(n.type === 'boss' ? LORE.boss : n.type === 'elite' ? LORE.elite : LORE.encounter, n);
  const el = screen(`<div class="splash" style="--zc:${z.color}">
    <div class="foe">${n.type === 'boss' ? '♛' : z.enemy.icon}</div>
    <div class="vs">${RUN.charIcon} <span>VS</span> ${n.type === 'boss' ? '♛' : z.enemy.icon}</div>
    <h2>${foe.toUpperCase()}</h2>
    <p class="zone">${z.name}</p>${n.theme ? `<p class="theme" style="color:${THEMES[n.theme].color}">${THEMES[n.theme].icon} ${THEMES[n.theme].name.toUpperCase()}: ${THEMES[n.theme].desc}</p>` : ''}
    <p class="story">${line}</p>
    ${n.bossDesc ? `<p>${n.bossDesc}</p>` : ''}${(n.mods || []).map(m => `<span class="mod" data-tip="${esc(tipFor.mod(m))}">${MODS[m].name}</span>`).join(' ')}
    <div class="quest"><h3>The Quest</h3>${n.chapters.map((c, i) => `<div><b>Chapter ${['I', 'II', 'III', 'IV'][i]}:</b> ${c.icon} ${c.label}</div>`).join('')}<div class="side">${kw('Perfect Start')}: rolled each launch — see the hint by the plunger.</div>${n.side ? `<div class="side"><b>Side quest (optional):</b> ${n.side.icon} ${n.side.label} → <i>${n.side.rewardLabel}</i></div>` : ''}${n.floor < PROVING_GROUNDS ? '<div class="good" style="font-size:14px">🛡 PROVING GROUNDS: drains cost nothing. Just score.</div>' : ''}${RUN.act <= SEALED_ACTS ? '<div style="color:#7f7">The outlanes are sealed in this land. Balls can only fall down the center.</div>' : ''}<small>Finish the chapters, then cash out — or keep going: points scored after the quest is complete become gold. Pouch: ${RUN.stats.balls} balls for the whole run.</small></div>
    <p class="small">${kw(z.desc)} Its minions will wind up (⚠ timer) and strike your hero. Strike them first. Each lost ball costs ${RUN.stats.drainDmg} HP.</p>
    <button class="btn big" id="go">⚔ Do Battle</button><button class="btn quick" id="skipb" data-tip="Debug: win this battle instantly without playing.">⏭ Skip (auto-win)</button></div>`, 'intro');
  el.querySelector('#skipb').onclick = () => tableDone(n, { win: true, dead: false, score: n.target, target: n.target, unused: RUN.stats.balls, gold: 0, kills: 0, chapter: n.chapters.length, chapters: n.chapters.length, glory: 0, quick: true, skipped: true, notes: ['Skipped'] });
  el.querySelector('#go').onclick = () => { el.querySelector('.splash').classList.add('flash'); setTimeout(() => playTable(n), 450); };
}
function playTable(n) {
  app().innerHTML = topbar() + `<div class="tablescreen"><div class="playcol"><div id="scorebar" class="scorebar"></div><div class="cvwrap"><canvas></canvas></div></div><div class="hud"></div></div>`;
  wireTips(app());
  n._hp0 = RUN.hp;
  const t = new PinTable(RUN, n, info => tableDone(n, info));
  t.start(app().querySelector('canvas'), app().querySelector('.hud'));
}
function tableDone(n, info) {
  if (n.lab) return labScreen(); // Test Lab battles go straight back to the lab
  RUN.kills += info.kills; RUN.tables++; if (!info.skipped) RUN.score = (RUN.score || 0) + Math.round(info.score);
  if (info.dead || !info.win) return gameOver((info.dead ? 'Your hero has fallen in battle.' : `Your pouch is empty — the quest ended at Chapter ${info.chapter + 1} of ${info.chapters}.`) + '<br><i>' + lore(LORE.lose, n) + '</i>');
  const f = floorIndex(RUN.row);
  const base = (18 + f * 1.5) * (n.type === 'elite' ? 1.8 : n.type === 'boss' ? 3 : 1);
  info.scoreGold = info.skipped ? 0 : scoreGold(info.score);
  const gold = Math.round((base + info.gold + info.scoreGold) * RUN.stats.goldMult); RUN.gold += gold; // Gold Mult covers the win reward and all gold earned during the battle
  const ballGain = (WIN_BALLS[n.type] || 0) + (RUN.relics.includes('spare_tire') ? 1 : 0); RUN.stats.balls += ballGain; info.ballGain = ballGain;
  if (RUN.relics.includes('bulwark')) RUN.hp = Math.min(RUN.maxHp, RUN.hp + 10);
  const rewards = { upgrades: randomUpgrades(3), potion: Math.random() < 0.35 || (RUN.relics.includes('alchemist') && Math.random() < 0.5) ? rnd(Object.keys(POTIONS)) : null,
    relics: n.type === 'boss' ? [randomRelicId(['boss']), randomRelicId(['rare']), randomRelicId(['rare', 'uncommon'])].filter((v, i, a) => v && a.indexOf(v) === i) : n.type === 'elite' ? [randomRelicId(['common', 'uncommon', 'rare'])].filter(Boolean) : [] };
  if (n.type === 'elite' || n.type === 'boss') rewards.enchant = rnd(Object.keys(ENCHANTS));
  { const left = Object.keys(BALL_TYPES).filter(k => !(RUN.ballTypes || []).includes(k)); if (left.length && Math.random() < (n.type === 'boss' ? 1 : n.type === 'elite' ? 0.6 : 0.25)) rewards.ball = rnd(left); } // a new ball type, sometimes
  achBattle(n, info);
  delete RUN.inBattle; save();
  rewardScreen(n, info, gold, rewards);
}
function rewardScreen(n, info, gold, rw) {
  const el = screen(`<h2>${n.type === 'boss' ? n.bossName + ' Is Slain!' : 'Victory!'}</h2>
    <div class="px-board"><canvas class="pxscore" data-score="${Math.round(info.score)}"${info.counted ? ' data-still="1"' : ''}></canvas></div>${pxRun(RUN.score)}<p class="story">${info.lore = info.lore || lore(LORE.win, n)}</p>
    <div class="px-loot"><span>${pxUiImg('coin')}+${gold} gold</span><span>${pxUiImg('ball')}${info.ballGain ? `+${info.ballGain} ball${info.ballGain > 1 ? 's' : ''}, now ${RUN.stats.balls}` : `${RUN.stats.balls} ball${RUN.stats.balls === 1 ? '' : 's'}`}</span><span>${pxUiImg('skull')}${info.kills} slain</span></div>
    ${info.scoreGold || info.glory ? `<p class="small">Included: ${[info.scoreGold && `${kw('Score gold')} +${info.scoreGold}`, info.glory && `${kw('Glory gold')} +${info.glory}`].filter(Boolean).join(' · ')}</p>` : ''}${info.notes && info.notes.length ? `<p class="small">${info.notes.join(' · ')}</p>` : ''}
    <div class="px-picks">${rw.relics.length ? `<section><h3>${n.type === 'boss' ? 'Choose a boss relic' : 'Relic'}</h3><div class="cards" id="rel">${rw.relics.map(id => relicCard(id)).join('')}</div></section>` : ''}
    ${rw.enchant ? `<section><h3>Paddle Enchantment</h3><div class="cards" id="ench"><div class="card icard r-rare" data-tip="${esc(tipFor.enchant(rw.enchant))}"><div class="icon">${ENCHANTS[rw.enchant].icon}</div><b>${ENCHANTS[rw.enchant].name}</b><small>click to bind to a flipper</small></div></div></section>` : ''}
    ${rw.potion ? `<section><h3>Potion</h3><div class="cards"><div class="card icard" id="pot" data-tip="${esc(tipFor.potion(rw.potion))}"><div class="icon">${POTIONS[rw.potion].icon}</div><b>${POTIONS[rw.potion].name}</b><small>click to take it</small></div></div></section>` : ''}
    ${rw.ball ? `<section><h3>A new ball</h3><div class="cards" id="btype">${ballCard(rw.ball, '<small>click to take it</small>')}</div></section>` : ''}</div>
    ${rw.upgrades.length ? `<h3>Choose an upgrade</h3><div class="px-ups">${rw.upgrades.map(u => `<button type="button" aria-label="${esc(u.stat + ': ' + u.desc)}">${pxUiImg('up_' + u.id)}</button>`).join('')}</div><div class="px-upsay" aria-live="polite"><p class="hint">Point at one to see what it does.</p></div>` : ''}
    <button class="btn big" id="skip">Continue</button>`, 'px-ui'); info.counted = true; pixScene(el); // the score counts up once, not again after each pick
  el.querySelectorAll('#rel .card').forEach(c => c.onclick = () => { gainRelic(c.dataset.id); rw.relics = []; rewardScreen(n, info, gold, rw); });
  const en = el.querySelector('#ench .card'); if (en) en.onclick = () => { const id = rw.enchant; rw.enchant = null; enchantScreen(id, () => rewardScreen(n, info, gold, rw)); };
  const bt = el.querySelector('#btype .card'); if (bt) bt.onclick = () => { gainBallType(rw.ball); rw.ball = null; rewardScreen(n, info, gold, rw); };
  const p = el.querySelector('#pot'); if (p) p.onclick = () => { if (givePotion(rw.potion)) { rw.potion = null; rewardScreen(n, info, gold, rw); } else toast('Potion slots full'); };
  if (rw.upgrades.length) upgradePicks(el, rw.upgrades, u => { u.apply(RUN.stats); rw.upgrades = []; afterReward(n); });
  el.querySelector('#skip').onclick = () => afterReward(n);
}
function afterReward(n) {
  if (n.type !== 'boss') return mapScreen();
  if (RUN.act >= 3) return victory();
  RUN.act++; RUN.map = genMap(RUN.act); RUN.row = -1; RUN.col = -1; RUN.hp = RUN.maxHp;
  toast('Act ' + RUN.act + '! HP fully restored.'); mapScreen();
}

// ---------- shop / event / rest / treasure ----------
function shopScreen(n) {
  if (!n.stock) n.stock = {
    relics: [randomRelicId(['common']), randomRelicId(['uncommon']), randomRelicId(['uncommon', 'rare'])].filter((v, i, a) => v && a.indexOf(v) === i),
    potions: shuffle(Object.keys(POTIONS)).slice(0, 3), ball: rnd(Object.keys(BALL_TYPES).filter(k => !(RUN.ballTypes || []).includes(k))) || null, upgrades: randomUpgrades(2).map(u => u.id), gadget: Math.random() < 0.5 ? rnd(FOUND_GADGETS.filter(g => g !== RUN.gadget)) : null, heal: true, enchant: rnd(Object.keys(ENCHANTS)),
  };
  const S = n.stock, rp = { common: 80, uncommon: 120, rare: 180, boss: 250 };
  const el = screen(`<h2>The Merchant</h2><p class="story">${LORE.shop}</p>
    <h3>Relics</h3><div class="cards">${S.relics.map(id => relicCard(id, `<button class="btn buy" data-k="relic" data-id="${id}">${price(rp[RELICS[id].rarity])}g</button>`)).join('')}</div>
    <h3>Potions</h3><div class="cards">${S.potions.map((id, i) => `<div class="card icard" data-tip="${esc(tipFor.potion(id))}"><div class="icon">${POTIONS[id].icon}</div><b>${POTIONS[id].name}</b><small>potion</small><button class="btn buy" data-k="potion" data-i="${i}">${price(POTIONS[id].price)}g</button></div>`).join('')}
      ${S.gadget ? `<div class="card icard gadget" data-tip="${esc(tipFor.gadget(S.gadget))}"><div class="icon">${GADGETS[S.gadget].icon}</div><b>${GADGETS[S.gadget].name}</b><small>gadget (replaces yours)</small><button class="btn buy" data-k="gadget">${price(GADGETS[S.gadget].price || 90)}g</button></div>` : ''}</div>
    ${S.enchant ? `<h3>Paddle Enchantment</h3><div class="cards"><div class="card icard r-rare" data-tip="${esc(tipFor.enchant(S.enchant))}"><div class="icon">${ENCHANTS[S.enchant].icon}</div><b>${ENCHANTS[S.enchant].name}</b><small>binds to one flipper</small><button class="btn buy" data-k="enchant">${price(ENCHANTS[S.enchant].price)}g</button></div></div>` : ''}
    ${S.ball ? `<h3>Ball Smith</h3><div class="cards">${ballCard(S.ball, `<button class="btn buy" data-k="btype">${price(BALL_TYPES[S.ball].price)}g</button>`)}</div>` : ''}
    <h3>Services</h3><div class="cards">${S.upgrades.map((uid, i) => { const u = UPGRADES.find(x => x.id === uid); return `<div class="card"><b>${u.name}</b><p>${kw(u.desc)}</p><button class="btn buy" data-k="up" data-i="${i}">${price(60)}g</button></div>`; }).join('')}
      <div class="card"><b>Steel Ball</b><p>+1 ball to your pouch</p><button class="btn buy" data-k="ball">${price(35)}g</button></div>
      ${S.heal ? `<div class="card"><b>Healing Salve</b><p>Heal 30 HP</p><button class="btn buy" data-k="heal">${price(50)}g</button></div>` : ''}</div>
    <button class="btn big" id="leave">Leave</button>`);
  el.querySelectorAll('.buy').forEach(b => b.onclick = () => {
    const k = b.dataset.k; let cost;
    if (k === 'relic') cost = price(rp[RELICS[b.dataset.id].rarity]);
    else if (k === 'potion') cost = price(POTIONS[S.potions[+b.dataset.i]].price);
    else if (k === 'gadget') cost = price(GADGETS[S.gadget].price || 90);
    else if (k === 'enchant') cost = price(ENCHANTS[S.enchant].price);
    else if (k === 'btype') cost = price(BALL_TYPES[S.ball].price);
    else if (k === 'up') cost = price(60); else if (k === 'ball') cost = price(35); else cost = price(50);
    if (RUN.gold < cost) return toast('Not enough gold');
    if (k === 'potion' && RUN.potions.length >= RUN.stats.potionSlots) return toast('Potion slots full');
    RUN.gold -= cost;
    if (k === 'relic') { gainRelic(b.dataset.id); S.relics = S.relics.filter(x => x !== b.dataset.id); }
    else if (k === 'potion') { givePotion(S.potions[+b.dataset.i]); S.potions.splice(+b.dataset.i, 1); }
    else if (k === 'gadget') { RUN.gadget = S.gadget; S.gadget = null; }
    else if (k === 'btype') { gainBallType(S.ball); S.ball = null; }
    else if (k === 'enchant') { const id = S.enchant; S.enchant = null; save(); return enchantScreen(id, () => shopScreen(n)); }
    else if (k === 'up') { UPGRADES.find(x => x.id === S.upgrades[+b.dataset.i]).apply(RUN.stats); S.upgrades.splice(+b.dataset.i, 1); }
    else if (k === 'ball') RUN.stats.balls++;
    else { RUN.hp = Math.min(RUN.maxHp, RUN.hp + 30); S.heal = false; }
    save(); shopScreen(n);
  });
  el.querySelector('#leave').onclick = mapScreen;
}
function eventScreen() {
  let pool = EVENTS.filter(e => !RUN.seenEvents.includes(e.id)); if (!pool.length) { RUN.seenEvents = []; pool = EVENTS; }
  const ev = rnd(pool); RUN.seenEvents.push(ev.id);
  const el = screen(`<h2>${ev.title}</h2><p class="story">${ev.text}</p><div class="choices">${ev.choices.map((c, i) => `<button class="btn" data-i="${i}" ${c.cond && !c.cond(RUN) ? 'disabled' : ''}>${c.label}</button>`).join('')}</div>`);
  el.querySelectorAll('.choices .btn').forEach(b => b.onclick = () => {
    const msg = ev.choices[+b.dataset.i].act(RUN); save();
    const e2 = screen(`<h2>${ev.title}</h2><p class="story">${msg}</p><button class="btn big" id="ok">Continue</button>`);
    e2.querySelector('#ok').onclick = mapScreen;
  });
}
// Campfire: like a Slay the Spire fire. Rest heals; Scavenge finds +2 balls; Upgrade offers three random permanent upgrades, one of each
// kind where it can (flipper training, a flipper enchantment, a new ball element that joins every launch from now on).
function restScreen() {
  const heal = Math.round(RUN.maxHp * 0.3), scav = RUN.relics.includes('satchel') ? 4 : 2;
  const el = screen(`<h2>🔥 Campfire</h2><p class="story">${LORE.rest}</p>
    <div class="cards"><div class="card" id="heal"><div class="icon">❤</div><b>Rest</b><p>Heal ${heal} HP</p></div>
    <div class="card" id="upg"><div class="icon">🔨</div><b>Upgrade</b><p>Choose 1 of 3 permanent upgrades: train or enchant a flipper, or forge a new ball element</p></div>
    <div class="card" id="scav"><div class="icon">⚪</div><b>Scavenge</b><p>Search the camp: +${scav} balls</p></div></div>`);
  el.querySelector('#heal').onclick = () => { RUN.hp = Math.min(RUN.maxHp, RUN.hp + heal); mapScreen(); };
  el.querySelector('#upg').onclick = () => campUpgrades();
  el.querySelector('#scav').onclick = () => { RUN.stats.balls += scav; mapScreen(); };
}
function campUpgrades() {
  const train = shuffle(UPGRADES).map(u => ({ icon: '🔧', name: 'Train: ' + u.name, desc: u.desc, take: () => { u.apply(RUN.stats); mapScreen(); } }));
  const ench = shuffle(Object.keys(ENCHANTS)).map(id => ({ icon: ENCHANTS[id].icon, name: 'Enchant a flipper: ' + ENCHANTS[id].name, desc: ENCHANTS[id].desc, take: () => enchantScreen(id, mapScreen) }));
  const balls = shuffle(Object.keys(BALL_TYPES).filter(k => !(RUN.ballTypes || []).includes(k))).map(k => ({ img: pxIco('ball_' + k, BALL_TYPES[k].icon), name: 'Forge: ' + BALL_TYPES[k].name, desc: BALL_TYPES[k].desc + ' It joins your launches for the rest of the run.', take: () => { gainBallType(k); save(); mapScreen(); } }));
  const want = RUN.relics.includes('toolkit') ? 5 : 3, pick = [train[0], ench[0], balls[0]].filter(Boolean);
  for (const o of shuffle([...train.slice(1), ...ench.slice(1), ...balls.slice(1)])) if (pick.length < want) pick.push(o);
  const el = screen(`<h2>🔨 Upgrade</h2><p class="story">Choose one. It lasts the whole run.</p>
    <div class="cards">${pick.map((u, i) => `<div class="card up" data-i="${i}"><div class="icon">${u.img || u.icon}</div><b>${u.name}</b><p>${kw(u.desc)}</p></div>`).join('')}</div>
    <button class="btn" id="back">Back</button>`);
  el.querySelectorAll('.up').forEach(c => c.onclick = () => pick[+c.dataset.i].take());
  el.querySelector('#back').onclick = restScreen;
}
function treasureScreen() {
  const id = randomRelicId(['uncommon', 'rare']); if (id) gainRelic(id); else RUN.gold += 50;
  const el = screen(`<h2>◆ Treasure</h2>${id ? `<div class="cards">${relicCard(id)}</div>` : '<p>+50 gold</p>'}<button class="btn big" id="ok">Continue</button>`);
  el.querySelector('#ok').onclick = mapScreen;
}
function gameOver(why) {
  clearSave();
  const el = screen(`<h2 class="bad">THE SAGA ENDS</h2><p>${why}</p><p>Act ${RUN.act}, floor ${RUN.row + 1} · ${RUN.tables} tables · ${RUN.kills} enemies defeated</p>${runScoreLine()}
    <div class="relics big">${RUN.relics.map(id => RELICS[id].icon).join(' ')}</div><button class="btn big" id="again">Try Again</button>`, 'px-ui'); pixScene(el);
  el.querySelector('#again').onclick = titleScreen;
}
function victory() {
  clearSave(); achRunWon();
  const el = screen(`<h2 class="good">THE DARKNESS IS DRAINED</h2><p>The realm is saved. The bards will sing of your flipper technique for generations. ${RUN.kills} enemies defeated.</p>${runScoreLine()}
    <div class="relics big">${RUN.relics.map(id => RELICS[id].icon).join(' ')}</div><button class="btn big" id="again">New Run</button>`, 'px-ui'); pixScene(el);
  el.querySelector('#again').onclick = titleScreen;
}

titleScreen();
