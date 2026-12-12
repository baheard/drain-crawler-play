'use strict';
// ===== Rate tab of the Test Lab: play a batch of tables (js/batches.js), rate each one, then compare them. =====
// Everything is kept in localStorage 'dc-ratings' on this browser. "Copy for Claude" puts it on the clipboard as text.
// "Would you play it again?" never changes between batches; the five quick ratings (RATE_Q) may.
const RATE = { now: null, form: null };
const RATE_KEY = 'dc-ratings';
const RATE_DB = (() => { try { return JSON.parse(localStorage.getItem(RATE_KEY)) || {}; } catch (e) { return {}; } })();
const rateSave = () => localStorage.setItem(RATE_KEY, JSON.stringify(RATE_DB));
const rateBatch = () => BATCHES[BATCHES.length - 1];
const rateOf = b => { const d = RATE_DB[b.id] = RATE_DB[b.id] || {}; d.tables = d.tables || {}; d.pairs = d.pairs || {}; d.agree = d.agree || {}; return d; };
const RATE_AGAIN = [[2, '👍 Yes'], [1, '🤷 Maybe'], [0, '👎 No']];
const RATE_Q = [ // mid: the middle answer is the good one (values -2..2). Otherwise 1 (bad) .. 5 (great).
  { id: 'difficulty', name: 'Difficulty', mid: true, a: ['Way too easy', 'A bit easy', 'Just right', 'A bit hard', 'Way too hard'] },
  { id: 'speed', name: 'Speed', mid: true, a: ['Way too slow', 'A bit slow', 'Just right', 'A bit fast', 'Too frantic'] },
  { id: 'space', name: 'Space', mid: true, a: ['Way too empty', 'A bit empty', 'Just right', 'A bit crowded', 'Too crowded'] },
  { id: 'control', name: 'Control', hint: 'Could you hit what you aimed at?', a: ['Never', 'Rarely', 'Sometimes', 'Often', 'Nearly always'] },
  { id: 'looks', name: 'Looks', hint: 'Does it feel like a real place?', a: ['Parts plopped down', 'Mostly plopped', 'In between', 'Mostly a place', 'A real place'] },
];
const rateVal = (q, i) => q.mid ? i - 2 : i + 1, rateWord = (q, v) => v == null ? '-' : q.a[q.mid ? v + 2 : v - 1];
const rateAgainWord = v => v == null ? '-' : ['No', 'Maybe', 'Yes'][v];
const rateEsc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- playing a table, and quietly counting what happens ----------
function rateBattle(key) {
  const b = rateBatch(); kitLoad(LAB.kit); RUN.act = 1; RUN.hp = RUN.maxHp; RUN.stats.balls = 5; LAB.tab = 'rate'; if (window.DC) DC.quiet = false;
  const foe = ZONES[b.zone].enemy.name;
  playTable({ lab: true, type: 'table', zone: b.zone, layout: key, floor: 2, act: 1, target: 20000, allRamps: true, skill: 'power', chapters: [{ kind: 'enemy', n: 15, label: 'Slay 15 ' + foe + 's', icon: '⚔' }] });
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
function rateFab() { // the button in the battle that ends it and opens the questions
  let b = document.getElementById('rate-fab');
  if (!b) { b = document.createElement('button'); b.id = 'rate-fab'; b.textContent = '⭐ Rate this table'; b.dataset.tip = 'Stop playing and answer the questions';
    b.style.cssText = 'position:fixed;right:100px;bottom:10px;z-index:50;font:700 14px "Fredoka",system-ui;padding:6px 10px;border:3px solid #14081f;border-radius:10px;background:#d08a1a;color:#fff;box-shadow:0 3px 0 #14081f;cursor:pointer';
    b.onclick = e => { e.stopPropagation(); b.blur(); rateDone(); }; document.body.appendChild(b); }
  b.style.display = RATE.now && document.querySelector('.tablescreen') ? '' : 'none';
}
function rateDone() { const n = RATE.now; if (!n) return; if (!n.t.stopped) n.t.stop(); LAB.tab = 'rate'; labScreen(); }
new MutationObserver(() => rateFab()).observe(document.getElementById('app'), { childList: true });

// ---------- the tab ----------
function rateLab(el) {
  const b = rateBatch(), D = rateOf(b), keys = Object.keys(b.tables);
  if (RATE.now) { RATE.form = { key: RATE.now.key, S: RATE.now.S }; RATE.now = null; rateFab(); } // a battle just ended, by any route
  const css = `<style>
    #lab-rate p.small { max-width: none; margin: 8px 0; text-align: left; }
    .rt-card { display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: center; padding: 10px 12px; margin: 8px 0; border: 3px solid var(--ink); border-radius: 12px; background: rgba(255,255,255,.06); }
    .rt-card .grow { flex: 1; } .rt-card b { font-size: 17px; } .rt-done { color: #7d7; font-weight: 700; } .rt-card small { opacity: .75; }
    .rt-q { margin: 16px 0; } .rt-q h3 { margin: 0 0 6px; font-size: 17px; } .rt-q h3 small { font-weight: 400; opacity: .75; }
    .rt-opts { display: flex; flex-wrap: wrap; gap: 6px; }
    .lab .rt-opts button { font: inherit; font-size: 14px; min-height: 38px; padding: 6px 12px; border: 2px solid var(--ink); border-radius: 9px; background: #3a2a4a; color: #fff; cursor: pointer; }
    .lab .rt-opts button:hover { background: #4d3a63; } .lab .rt-opts button.on { background: #7a4ad0; outline: 2px solid #ffd24a; }
    .rt-again button { font-size: 18px !important; padding: 10px 20px !important; }
    .rt-q textarea { width: 100%; box-sizing: border-box; font: inherit; font-size: 15px; padding: 8px 10px; border: 3px solid var(--ink); border-radius: 10px; margin-top: 6px; resize: vertical; }
    .rt-table { width: 100%; border-collapse: collapse; font-size: 14px; } .rt-table td, .rt-table th { text-align: left; padding: 6px 8px; border-top: 1px solid rgba(255,255,255,.12); }
    .rt-scroll { overflow-x: auto; } .rt-hit { color: #7d7; } .rt-miss { color: #fb8; }
  </style>`;
  if (RATE.form) return rateForm(el, b, D, css);
  const left = keys.filter(k => !D.tables[k]), all = !left.length;
  el.innerHTML = css + `<p class="small">${all ? 'All ' + keys.length + ' rated. The last step is below.' : 'Play each table for a few minutes, then press <b>⭐ Rate this table</b> (bottom right). Losing or winning also brings you to the questions. The goal is the same on every table: slay 15 goblins with 5 balls.'}</p>
    ${keys.map((k, i) => { const r = D.tables[k]; return `<div class="rt-card"><span>${i + 1}</span><b>${LAYOUTS[k].name}</b>${r ? `<span class="rt-done">✓ ${rateAgainWord(r.again)}</span>` : '<small>not rated yet</small>'}<span class="grow"></span>
      <button class="btn" data-rplay="${k}">▶ ${r ? 'Play again' : 'Play'}</button>${r ? `<button class="btn" data-redit="${k}">Change answers</button>` : ''}</div>`; }).join('')}
    ${all ? rateWrap(b, D) : ''}
    <div class="lab-bar2" style="margin-top:16px"><button class="btn" id="rt-copy"${keys.length === left.length ? ' disabled' : ''}>📋 Copy for Claude</button><small>${all ? 'Paste it into the chat when you are done below.' : `${keys.length - left.length} of ${keys.length} rated. You can copy and paste part-way too.`}</small></div>`;
  const $$ = s => el.querySelectorAll(s);
  $$('[data-rplay]').forEach(x => x.onclick = () => rateBattle(x.dataset.rplay));
  $$('[data-redit]').forEach(x => x.onclick = () => { RATE.form = { key: x.dataset.redit, S: D.tables[x.dataset.redit].stats }; labScreen(); });
  el.querySelector('#rt-copy').onclick = async () => { const s = rateText(b, D); try { await navigator.clipboard.writeText(s); toast('Copied. Paste it to Claude.'); } catch (e) { prompt('Copy this:', s); } };
  $$('[data-set]').forEach(x => x.onclick = () => { const [g, k] = x.dataset.set.split(':'), v = x.dataset.v; if (g === 'pairs' || g === 'agree') D[g][k] = v; else D[g] = v; rateSave(); if (g === 'pairs') delete D.agree[k]; rateSave(); rateLab(el); });
}

// ---------- the questions about one table ----------
function rateAsk(b, key, S) { // this table's own questions, plus one about a shot that was never made
  const T = b.tables[key], out = T.ask.map(a => ({ q: a[0], o: a[1] })); if (!S || S.secs < 45) return out;
  const i = S.ramps.findIndex(r => !r.made);
  if (i >= 0 && T.ramps[i]) out.push({ q: `You never made ${T.ramps[i]}${S.ramps[i].short ? ` (${S.ramps[i].short} nearly)` : ''}. Why?`, o: ['Too hard', 'Never noticed it', 'Didn\'t want to', 'Bad luck'] });
  else if (T.saucers) { const j = S.saucers.findIndex(n => !n); if (j >= 0) out.push({ q: `You never hit ${T.saucers[j]}. Why?`, o: ['Too hard', 'Never noticed it', 'Didn\'t want to', 'Bad luck'] }); }
  return out;
}
function rateForm(el, b, D, css) {
  const { key, S } = RATE.form, R = JSON.parse(JSON.stringify(D.tables[key] || { q: {}, asks: {} })), asks = rateAsk(b, key, S);
  const opts = (id, list, cur) => `<div class="rt-opts${id === 'again' ? ' rt-again' : ''}">${list.map(([v, n]) => `<button data-id="${rateEsc(id)}" data-v="${rateEsc(v)}" aria-pressed="${String(v) === String(cur)}"${String(v) === String(cur) ? ' class="on"' : ''}>${n}</button>`).join('')}</div>`;
  el.innerHTML = css + `<h2 style="margin:12px 0 0">⭐ ${LAYOUTS[key].name}</h2>${S ? `<p class="small">You had the ball moving for ${Math.floor(S.secs / 60)} min ${Math.round(S.secs % 60)} s and lost ${S.lost} ball${S.lost === 1 ? '' : 's'}.</p>` : ''}
    <div class="rt-q"><h3>Would you play it again?</h3>${opts('again', RATE_AGAIN, R.again)}</div>
    ${RATE_Q.map(q => `<div class="rt-q"><h3>${q.name}${q.hint ? ` <small>${q.hint}</small>` : ''}</h3>${opts('q.' + q.id, q.a.map((a, i) => [rateVal(q, i), a]), R.q[q.id])}</div>`).join('')}
    ${asks.map((a, i) => `<div class="rt-q"><h3>${a.q}</h3>${opts('a.' + i, a.o.map(x => [x, x]), (R.asks[a.q] || ''))}</div>`).join('')}
    ${[['best', 'Best thing?'], ['worst', 'Worst thing?'], ['more', 'Anything else?']].map(([k, n]) => `<div class="rt-q"><h3><label for="rt-${k}">${n}</label> <small>optional, a few words is plenty</small></h3><textarea id="rt-${k}" rows="2">${rateEsc(R[k])}</textarea></div>`).join('')}
    <div class="lab-bar2"><button class="btn" id="rt-save">Save</button><button class="btn" id="rt-play">▶ Play it more first</button><button class="btn" id="rt-skip">Back without saving</button></div>`;
  el.querySelectorAll('[data-id]').forEach(x => x.onclick = () => { const [g, k] = x.dataset.id.split('.'), same = x.classList.contains('on'), v = same ? undefined : g === 'a' ? x.dataset.v : +x.dataset.v;
    if (g === 'again') R.again = v; else if (g === 'q') R.q[k] = v; else R.asks[asks[k].q] = v;
    x.parentElement.querySelectorAll('button').forEach(y => { y.classList.toggle('on', y === x && !same); y.setAttribute('aria-pressed', y === x && !same); }); });
  el.querySelectorAll('textarea').forEach(x => { x.onkeydown = x.onkeyup = e => e.stopPropagation(); x.oninput = () => { R[x.id.slice(3)] = x.value; }; }); // typing must not trigger the game's keys (G, V, C…)
  el.querySelector('#rt-save').onclick = () => { if (R.again == null) { toast('Just one needed: would you play it again?'); el.querySelector('.rt-again').scrollIntoView({ block: 'center' }); return; }
    if (S) R.stats = S; R.at = new Date().toISOString().slice(0, 10); R.hero = RUN.char; D.tables[key] = R; rateSave(); RATE.form = null; toast('Saved: ' + LAYOUTS[key].name); labScreen(); };
  el.querySelector('#rt-play').onclick = () => rateBattle(key);
  el.querySelector('#rt-skip').onclick = () => { RATE.form = null; labScreen(); };
  const sc = document.querySelector('.lab-screen'); if (sc) sc.scrollTop = 0;
}

// ---------- after the whole batch: compare, check what I think I learned, and see my guesses ----------
function rateWrap(b, D) {
  const keys = Object.keys(b.tables), nm = k => LAYOUTS[k].name, pick = (set, list, cur) => `<div class="rt-opts">${list.map(([v, n]) => `<button data-set="${set}" data-v="${rateEsc(v)}" aria-pressed="${cur === v}"${cur === v ? ' class="on"' : ''}>${n}</button>`).join('')}</div>`;
  const learned = b.pairs.map((p, i) => [i, D.pairs[i] === 'a' ? p.ifA : D.pairs[i] === 'b' ? p.ifB : null]).filter(x => x[1]);
  const ready = D.fav && D.least && b.pairs.every((_, i) => D.pairs[i]);
  return `<h2 style="margin:24px 0 0">Now compare them</h2>
    <div class="rt-q"><h3>Your favourite?</h3>${pick('fav:', keys.map(k => [k, nm(k)]), D.fav)}</div>
    <div class="rt-q"><h3>Your least favourite?</h3>${pick('least:', keys.map(k => [k, nm(k)]), D.least)}</div>
    ${b.pairs.map((p, i) => `<div class="rt-q"><h3>${nm(p.a)} or ${nm(p.b)}? <small>${p.q}</small></h3>${pick('pairs:' + i, [['a', nm(p.a)], ['b', nm(p.b)], ['same', 'No real difference']], D.pairs[i])}</div>`).join('')}
    ${ready && learned.length ? `<h2 style="margin:24px 0 0">What I think I learned</h2><p class="small">These only become rules if you agree.</p>${learned.map(([i, s]) => `<div class="rt-q"><h3>${s}</h3>${pick('agree:' + i, [['yes', 'Right'], ['depends', 'Depends on the table'], ['no', 'No, that\'s not why']], D.agree[i])}</div>`).join('')}` : ''}
    ${ready ? rateGuesses(b, D) : ''}`;
}
function rateGuesses(b, D) {
  let hit = 0, n = 0; const cell = (g, r, w) => { if (r == null) return '<td>-</td>'; n++; const ok = Math.abs(g - r) < 1; if (ok) hit++; return `<td class="${ok ? 'rt-hit' : 'rt-miss'}">${ok ? '✓ ' + w(r) : `${w(r)}<br><small>guessed ${w(g)}</small>`}</td>`; };
  const rows = Object.keys(b.tables).map(k => { const r = D.tables[k], g = b.tables[k].guess; return `<tr><td><b>${LAYOUTS[k].name}</b></td>${cell(g.again, r.again, rateAgainWord)}${RATE_Q.map(q => cell(g[q.id], r.q[q.id], v => rateWord(q, v))).join('')}</tr>`; }).join('');
  return `<h2 style="margin:24px 0 0">My guesses against your answers</h2><p class="small">I wrote these before you played. I got ${hit} of ${n} exactly right. If that number doesn't climb from batch to batch, I'm not learning your taste.</p>
    <div class="rt-scroll"><table class="rt-table"><tr><th>Table</th><th>Play again</th>${RATE_Q.map(q => `<th>${q.name}</th>`).join('')}</tr>${rows}</table></div>`;
}
function rateText(b, D) {
  const nm = k => LAYOUTS[k] ? LAYOUTS[k].name : k, out = [`TABLE RATINGS, ${b.name} (${b.id})`];
  for (const k in b.tables) { const r = D.tables[k]; if (!r) { out.push(`\n${nm(k)} (${k}): not rated`); continue; } const S = r.stats, g = b.tables[k].guess;
    out.push(`\n${nm(k)} (${k}): play again ${rateAgainWord(r.again)} [guess ${rateAgainWord(g.again)}]`, '  ' + RATE_Q.map(q => `${q.name}: ${rateWord(q, r.q[q.id])} [guess ${rateWord(q, g[q.id])}]`).join('; '));
    for (const q in r.asks) if (r.asks[q]) out.push(`  ${q} ${r.asks[q]}`);
    for (const [f, n] of [['best', 'Best'], ['worst', 'Worst'], ['more', 'Notes']]) if (r[f] && r[f].trim()) out.push(`  ${n}: ${r[f].trim()}`);
    if (S) out.push(`  Played ${Math.round(S.secs)}s, lost ${S.lost}, drains L${S.drains.left} M${S.drains.middle} R${S.drains.right}; ramps ${S.ramps.map(x => x.made + ' made/' + x.short + ' short').join(', ') || 'none'}; saucers ${S.saucers.join(',') || 'none'}; ${Object.entries(S.hits).map(([h, n]) => h + ' ' + n).join(', ')}`); }
  if (D.fav) out.push('\nFavourite: ' + nm(D.fav)); if (D.least) out.push('Least favourite: ' + nm(D.least));
  b.pairs.forEach((p, i) => { const v = D.pairs[i]; if (v) out.push(`${p.q} ${v === 'a' ? nm(p.a) : v === 'b' ? nm(p.b) : 'No real difference'}${D.agree[i] ? ` -> "${v === 'a' ? p.ifA : p.ifB}" ${D.agree[i]}` : ''}`); });
  return out.join('\n');
}
