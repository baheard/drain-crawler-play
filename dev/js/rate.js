'use strict';
// ===== Rate tab of the Test Lab: play a table or a quest, give it 1 to 10 and a note. Nothing else is asked (the owner, 2026-12-11: more was too many questions). =====
// Tables come from js/batches.js; quests are the game's own, all played on the same table so only the quest differs.
// Saved as you go in localStorage 'dc-ratings' on this browser. "Copy for Claude" puts it all on the clipboard as text.
const RATE = { now: null, form: null, what: 'tables' };
const RATE_KEY = 'dc-ratings';
const RATE_DB = (() => { try { return JSON.parse(localStorage.getItem(RATE_KEY)) || {}; } catch (e) { return {}; } })();
const rateSave = () => localStorage.setItem(RATE_KEY, JSON.stringify(RATE_DB));
const rateBatch = () => BATCHES[BATCHES.length - 1];
const rateEsc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- the quests ----------
const RATE_QUEST_TABLE = 'classic', RATE_QUEST_FLOOR = 5; // floor 5: themed quests still fit on one level
const ratePlain = (kind, n) => { const o = OBJECTIVES[kind]; n = n || o.n(RATE_QUEST_FLOOR); return { kind, n, icon: o.icon, label: o.label.replace('{n}', kind === 'score' ? fmt(n) : n).replace('{e}', ZONES.arcade.enemy.name) }; };
const RATE_QUESTS = {};
for (const k in THEMES) RATE_QUESTS['q_' + k] = { name: THEMES[k].name, icon: THEMES[k].icon, desc: THEMES[k].desc, theme: k,
  chapters: n => k === 'tide' ? [ratePlain('enemy'), ratePlain('bumper')] : genChapters(n) }; // the tide normally rolls random goals: fixed here so every try is the same
for (const k in OBJECTIVES) if (OBJECTIVES[k].need(LAYOUTS[RATE_QUEST_TABLE])) { const c = ratePlain(k, k === 'enemy' ? 8 : k === 'score' ? 20000 : 0); RATE_QUESTS['q_' + k] = { name: c.label, icon: c.icon, desc: '', chapters: () => [Object.assign({}, c)] }; }

const rateIsQuest = k => k in RATE_QUESTS, rateName = k => rateIsQuest(k) ? RATE_QUESTS[k].name : LAYOUTS[k].name;
const rateKeys = what => what === 'quests' ? Object.keys(RATE_QUESTS) : Object.keys(rateBatch().tables);
function rateGet(key) { const id = rateIsQuest(key) ? 'quests' : rateBatch().id, d = RATE_DB[id] = RATE_DB[id] || {}; d.tables = d.tables || {}; return d.tables[key] = d.tables[key] || {}; }
const rateNote = r => r.note != null ? r.note : [r.best, r.worst, r.more].filter(Boolean).join('. '); // notes typed into the first, longer form carry over

// ---------- playing a table, and quietly counting what happens ----------
function rateBattle(key) {
  const q = RATE_QUESTS[key], b = rateBatch(); kitLoad(LAB.kit); RUN.act = 1; RUN.hp = RUN.maxHp; RUN.stats.balls = 5; LAB.tab = 'rate'; if (window.DC) DC.quiet = false;
  const n = { lab: true, type: 'table', zone: q ? 'arcade' : b.zone, layout: q ? RATE_QUEST_TABLE : key, floor: q ? RATE_QUEST_FLOOR : 2, act: 1, target: 20000, allRamps: true, skill: 'power' };
  if (q && q.theme) n.theme = q.theme;
  n.chapters = q ? q.chapters(n) : [{ kind: 'enemy', n: 15, label: 'Slay 15 ' + ZONES[b.zone].enemy.name + 's', icon: '⚔' }];
  playTable(n);
  const t = DC.t, S = { secs: 0, lost: 0, drains: { left: 0, middle: 0, right: 0 }, hits: {}, ramps: t.ramps.map(() => ({ made: 0, short: 0 })), saucers: t.saucers.map(() => 0) };
  RATE.now = { key, t, S }; RATE.form = null;
  const up = t.update, prog = t.progress, ride = t.rideRamp, dr = t.drain, hit = t.hit;
  t.update = function (dt) { if (!t.paused && !t.over && t.balls.some(x => !x.inLane())) S.secs += Math.min(dt, 0.05); return up.call(t, dt); };
  t.progress = function (k, n) { if (k !== 'score') S.hits[k] = (S.hits[k] || 0) + (n || 1); return prog.call(t, k, n); };
  t.rideRamp = function (x, dt) { const i = t.ramps.indexOf(x.ramp.rp), rp = x.ramp.rp; ride.call(t, x, dt); if (!x.ramp && S.ramps[i]) S.ramps[i][rp.flash === 0.8 ? 'made' : 'short']++; };
  t.hit = function (k, base, x, y) { if (k === 'saucer') { const i = t.saucers.findIndex(s => s.x === x); if (i >= 0) S.saucers[i]++; } return hit.apply(t, arguments); };
  t.drain = function (x) { const n = t.reserve, o = t.over; S.drains[x.x < 100 ? 'left' : x.x > 345 ? 'right' : 'middle']++; const r = dr.call(t, x); if (t.reserve < n || t.over && !o) S.lost++; /* a saved ball is not a lost one */ return r; };
  rateFab();
}
function rateFab() { // the button in the battle that ends it and opens the score
  let b = document.getElementById('rate-fab');
  if (!b) { b = document.createElement('button'); b.id = 'rate-fab'; b.textContent = '⭐ Rate it'; b.dataset.tip = 'Stop playing and give it a score';
    b.style.cssText = 'position:fixed;right:100px;bottom:10px;z-index:50;font:700 14px "Fredoka",system-ui;padding:6px 10px;border:3px solid #14081f;border-radius:10px;background:#d08a1a;color:#fff;box-shadow:0 3px 0 #14081f;cursor:pointer';
    b.onclick = e => { e.stopPropagation(); b.blur(); rateDone(); }; document.body.appendChild(b); }
  b.style.display = RATE.now && document.querySelector('.tablescreen') ? '' : 'none';
}
function rateDone() { const n = RATE.now; if (!n) return; n.S.won = !!n.t.won; if (!n.t.stopped) n.t.stop(); LAB.tab = 'rate'; labScreen(); }
new MutationObserver(() => rateFab()).observe(document.getElementById('app'), { childList: true });

// ---------- the tab ----------
function rateLab(el) {
  if (RATE.now) { const n = RATE.now, r = rateGet(n.key); n.S.won = !!(n.S.won || n.t.won); r.stats = n.S; r.at = new Date().toISOString().slice(0, 10); r.hero = RUN && RUN.char; rateSave(); RATE.what = rateIsQuest(n.key) ? 'quests' : 'tables'; RATE.form = n.key; RATE.now = null; rateFab(); } // a battle just ended, by any route
  const css = `<style>
    #lab-rate p.small { max-width: none; margin: 8px 0; text-align: left; }
    .rt-card { display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: center; padding: 10px 12px; margin: 8px 0; border: 3px solid var(--ink); border-radius: 12px; background: rgba(255,255,255,.06); }
    .rt-card .what { flex: 1 1 220px; text-align: left; } .rt-card b { font-size: 17px; } .rt-card small { display: block; opacity: .75; } .rt-score { color: #ffd24a; font-size: 20px; font-weight: 700; }
    .rt-opts { display: flex; flex-wrap: wrap; gap: 6px; margin: 10px 0; }
    .lab .rt-opts button { font: inherit; font-size: 18px; min-width: 46px; min-height: 46px; padding: 6px 12px; border: 2px solid var(--ink); border-radius: 9px; background: #3a2a4a; color: #fff; cursor: pointer; }
    .lab .rt-opts button:hover { background: #4d3a63; } .lab .rt-opts button.on { background: #7a4ad0; outline: 2px solid #ffd24a; }
    #rt-note { width: 100%; box-sizing: border-box; font: inherit; font-size: 15px; padding: 8px 10px; border: 3px solid var(--ink); border-radius: 10px; margin: 6px 0 12px; resize: vertical; }
  </style>`;
  if (RATE.form) return rateForm(el, RATE.form, css);
  const keys = rateKeys(RATE.what), quests = RATE.what === 'quests', any = ['tables', 'quests'].some(w => rateKeys(w).some(k => rateGet(k).score));
  el.innerHTML = css + `<div class="rt-opts">${[['tables', 'Tables'], ['quests', 'Quests']].map(([v, n]) => `<button data-what="${v}" aria-pressed="${v === RATE.what}"${v === RATE.what ? ' class="on"' : ''}>${n}</button>`).join('')}</div>
    <p class="small">${quests ? 'Every quest is on the same table, ' + rateEsc(LAYOUTS[RATE_QUEST_TABLE].name) + ', so you are only judging the quest.' : 'Every table has the same goal, so you are only judging the table.'} Play as many or as few as you like, then press <b>⭐ Rate it</b>.</p>
    ${keys.map(k => { const r = rateGet(k), q = RATE_QUESTS[k], note = rateNote(r); return `<div class="rt-card"><div class="what"><b>${q ? q.icon + ' ' : ''}${rateEsc(rateName(k))}</b>${note ? `<small>“${rateEsc(note)}”</small>` : q && q.desc ? `<small>${q.desc}</small>` : ''}</div>${r.score ? `<span class="rt-score">${r.score}/10</span>` : ''}
      <button class="btn" data-rplay="${k}">▶ Play</button><button class="btn" data-redit="${k}">⭐ ${r.score ? 'Change' : 'Rate'}</button></div>`; }).join('')}
    <div class="lab-bar2" style="margin-top:16px"><button class="btn" id="rt-copy"${any ? '' : ' disabled'}>📋 Copy for Claude</button><small>Copies your scores and notes for tables and quests.</small></div>`;
  const $$ = s => el.querySelectorAll(s);
  $$('[data-what]').forEach(x => x.onclick = () => { RATE.what = x.dataset.what; rateLab(el); });
  $$('[data-rplay]').forEach(x => x.onclick = () => rateBattle(x.dataset.rplay));
  $$('[data-redit]').forEach(x => x.onclick = () => { RATE.form = x.dataset.redit; labScreen(); });
  el.querySelector('#rt-copy').onclick = async () => { const s = rateText(); try { await navigator.clipboard.writeText(s); toast('Copied. Paste it to Claude.'); } catch (e) { prompt('Copy this:', s); } };
}

// ---------- 1 to 10, and notes ----------
function rateForm(el, key, css) {
  const r = rateGet(key);
  el.innerHTML = css + `<h2 style="margin:12px 0 0">${rateEsc(rateName(key))}</h2>
    <div class="rt-opts" role="group" aria-label="Score from 1 to 10">${Array.from({ length: 10 }, (_, i) => i + 1).map(v => `<button data-score="${v}" aria-pressed="${v === r.score}"${v === r.score ? ' class="on"' : ''}>${v}</button>`).join('')}</div>
    <label for="rt-note">Notes</label><textarea id="rt-note" rows="4">${rateEsc(rateNote(r))}</textarea>
    <div class="lab-bar2"><button class="btn" id="rt-done">Done</button><button class="btn" id="rt-play">▶ Play it again</button></div>`;
  const btns = el.querySelectorAll('[data-score]'), note = el.querySelector('#rt-note');
  btns.forEach(x => x.onclick = () => { r.score = r.score === +x.dataset.score ? undefined : +x.dataset.score; rateSave(); btns.forEach(y => { const on = +y.dataset.score === r.score; y.classList.toggle('on', on); y.setAttribute('aria-pressed', on); }); });
  note.onkeydown = note.onkeyup = e => e.stopPropagation(); note.oninput = () => { r.note = note.value; rateSave(); }; // typing must not trigger the game's keys (G, V, C…)
  el.querySelector('#rt-done').onclick = () => { RATE.form = null; labScreen(); };
  el.querySelector('#rt-play').onclick = () => rateBattle(key);
  const sc = document.querySelector('.lab-screen'); if (sc) sc.scrollTop = 0;
}
function rateText() {
  const out = [];
  for (const w of ['tables', 'quests']) { const done = rateKeys(w).filter(k => rateGet(k).score || rateNote(rateGet(k)).trim()); if (!done.length) continue;
    out.push(`${w === 'quests' ? 'QUEST' : 'TABLE'} RATINGS${w === 'tables' ? ', ' + rateBatch().name : ''}`);
    for (const k of done.sort((a, b) => (rateGet(b).score || 0) - (rateGet(a).score || 0))) { const r = rateGet(k), S = r.stats, note = rateNote(r).trim();
      out.push(`${r.score ? r.score + '/10' : 'no score'}  ${rateName(k)} (${k})${note ? ': ' + note : ''}`);
      if (S) out.push(`    [${Math.round(S.secs)}s, ${S.won ? 'finished' : 'not finished'}, lost ${S.lost}, drains L${S.drains.left} M${S.drains.middle} R${S.drains.right}; ramps ${S.ramps.map(x => x.made + ' made/' + x.short + ' short').join(', ') || 'none'}; saucers ${S.saucers.join(',') || 'none'}; ${Object.entries(S.hits).map(([h, n]) => h + ' ' + n).join(', ')}]`); }
    out.push(''); }
  return out.join('\n').trim();
}
