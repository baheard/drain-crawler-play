'use strict';
// ===== Two-player co-op: the Co-op tab of the Test Lab, and the battle it starts. Server: cloud/room.js =====
// Each player runs their own table. Shared, and owned by the room: health, the pouch of spare balls, the quest.
// A co-op battle is a normal PinTable with a few methods replaced on that one object (coopBattle), so solo play is untouched.
// What changed on my table goes out as differences (coopFlush); the room's numbers come back and are written over mine.
const COOP_V = 1, COOP_SEAT = 'dc-coop-seat', COOP_NAME = 'dc-feedback-name'; // same name as the feedback box
const COOP_SERVER = (() => { const q = new URLSearchParams(location.search).get('coopserver'); // ?coopserver=127.0.0.1:8799 for testing, only on this computer
  return q && /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /^(localhost|127\.0\.0\.1):\d+$/.test(q) ? 'ws://' + q : 'wss://plunge.lantern-if.com'; })();
const COOP = { ws: null, code: '', key: '', S: null, t: null, hp: 0, got: 0, out: false, asked: false, ended: false, played: 0, tries: 0, note: '', pal: null, leaving: false };

const coopEsc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const coopMe = () => COOP.S && COOP.S.players.find(p => p.slot === COOP.S.you), coopPal = () => COOP.S && COOP.S.players.find(p => p.slot !== COOP.S.you);
const coopHost = () => COOP.S && COOP.S.players.length && COOP.S.players[0].slot === COOP.S.you;
const coopOpen = () => COOP.ws && COOP.ws.readyState === 1;
const coopSend = m => { if (coopOpen()) COOP.ws.send(JSON.stringify(m)); return coopOpen(); };
const coopName = () => { try { return JSON.parse(localStorage.getItem(COOP_NAME)) || ''; } catch (e) { return ''; } };
const coopWho = () => { if (!RUN || !RUN.lab) kitLoad(LAB.kit); return { name: coopName(), hero: RUN.char, maxHp: COOP.t ? COOP.myMax : RUN.maxHp }; };
const coopDraw = () => { // redraw the tab without losing what is being typed, or the place on the page
  const sc = document.querySelector('.lab-screen'), a = document.activeElement; if (LAB.tab !== 'coop' || !sc) return;
  const typing = a && a.matches('#co-name, #co-code') ? [a.id, a.value, a.selectionStart] : null, top = sc.scrollTop; labScreen(); document.querySelector('.lab-screen').scrollTop = top;
  const b = typing && document.getElementById(typing[0]); if (b) { b.value = typing[1]; b.focus(); b.setSelectionRange(typing[2], typing[2]); }
};
const coopPick = p => p && LAYOUTS[p.l] && ZONES[p.z] ? p : { l: 'classic', z: 'arcade' };

// ---------- the connection ----------
function coopJoin(code, create) {
  coopDrop(); const key = [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');
  Object.assign(COOP, { code, key, note: create ? 'Making a room…' : 'Joining…', tries: 0, S: null }); coopConnect(create); coopDraw();
}
function coopCreate() { const A = 'BCDFGHJKLMNPQRSTVWXZ'; coopJoin([...crypto.getRandomValues(new Uint8Array(4))].map(b => A[b % 20]).join(''), true); } // no vowels, so no accidental words
function coopConnect(create) {
  clearTimeout(COOP.again); const ws = COOP.ws = new WebSocket(`${COOP_SERVER}/room/${COOP.code}`);
  ws.onopen = () => { if (ws === COOP.ws) { const w = coopWho(); COOP.who = JSON.stringify(w); COOP.waiting = false; ws.send(JSON.stringify({ t: 'hello', v: COOP_V, key: COOP.key, create: !!create, ...w })); } };
  ws.onmessage = e => { if (ws !== COOP.ws) return; COOP.waiting = false; if (e.data === 'pong') return; let m; try { m = JSON.parse(e.data); } catch (x) { return; } coopGot(m, create); };
  ws.onclose = () => { if (ws !== COOP.ws) return; COOP.ws = null; if (!COOP.code) return; // lost, not left: keep trying with the same seat
    if (!COOP.S && COOP.tries > 2) return coopDrop('Could not reach the server. Check your connection and try again.');
    if (COOP.t && !COOP.t.over && !COOP.lost) { COOP.lost = true; COOP.t.banner('CONNECTION LOST. RECONNECTING…'); }
    COOP.note = 'Connection lost. Trying again…'; COOP.again = setTimeout(() => coopConnect(create && !COOP.S), Math.min(8000, 700 * 2 ** COOP.tries++)); coopDraw(); };
}
function coopDrop(note) { // leave for good
  clearTimeout(COOP.again); const ws = COOP.ws; COOP.ws = null; if (ws) { if (ws.readyState === 1) ws.send('{"t":"bye"}'); ws.close(); }
  const t = COOP.t; Object.assign(COOP, { code: '', key: '', S: null, t: null, lost: false, pal: null, note: note || '' }); sessionStorage.removeItem(COOP_SEAT);
  if (t && !t.stopped) { t.stop(); LAB.tab = 'coop'; labScreen(); } else coopDraw(); coopPanel();
}
const COOP_NO = { none: 'No room with that code. Check the letters, or ask for a new code.', full: 'That room already has two players.', playing: 'They are in the middle of a battle. Try again when it ends.',
  version: 'You two have different versions of the game. Reload the page on both devices.', gone: 'You were away too long, so your place in the room was given up.' };

function coopGot(m, create) {
  if (m.t === 'no') { if (m.why === 'taken' && create) return coopCreate(); return coopDrop(COOP_NO[m.why] || 'The room closed.'); }
  if (m.t === 'pos') { COOP.pal = m; return; }
  const t = COOP.t;
  if (m.t === 'ball') { if (t && !COOP.ended) { COOP.asked = false; t.reserve = m.pouch + 1; PinTable.prototype.newBall.call(t); } return; }
  if (m.t !== 'state') return;
  coopFlush(); // my own changes first, or the room's older numbers would wipe them
  const was = COOP.S; COOP.S = m; COOP.tries = 0; COOP.note = ''; if (COOP.lost) { COOP.lost = false; if (t) t.banner('CONNECTED AGAIN'); if (COOP.asked) coopSend({ t: 'ball' }); }
  sessionStorage.setItem(COOP_SEAT, JSON.stringify({ code: COOP.code, key: COOP.key }));
  if (m.phase === 'play') {
    const me = coopMe(); if (COOP.played !== m.battle && !me.quit) { COOP.played = m.battle; coopBattle(); }
    if (COOP.t) { coopApply(); coopNews(was); }
  } else if (t && !COOP.ended && m.last && m.last.battle === COOP.played) { // the battle is over, for both
    COOP.ended = true; t.run.hp = m.last.hp; t.reserve = m.last.pouch; t.won = m.last.win; t.banners.length = 0; if (m.last.win && !t.wonScore) t.wonScore = t.score; delete t.finish; t.finish(m.last.win); // the real finish
  }
  coopPanel(); coopDraw();
}

// ---------- the battle ----------
function coopBattle() {
  const S = COOP.S, P = coopPick(S.pick), me = coopMe(); if (!RUN || !RUN.lab) kitLoad(LAB.kit);
  if (window.DC && DC.t && !DC.t.stopped) DC.t.stop();
  COOP.myMax = me.maxHp; RUN.act = 1; RUN.maxHp = S.maxHp; RUN.hp = S.hp; RUN.stats.balls = S.pouch + 1; LAB.tab = 'coop'; if (window.DC) DC.quiet = false;
  playTable({ lab: true, type: 'table', zone: P.z, layout: P.l, floor: 2, act: 1, target: 20000, skill: 'power', chapters: [{ kind: 'enemy', n: S.n, label: `Slay ${S.n} ${ZONES[P.z].enemy.name}s together`, icon: '⚔' }] });
  const t = DC.t; Object.assign(COOP, { t, hp: S.hp, got: S.got, out: false, asked: false, ended: false, pal: null }); t.chapters[0].got = S.got; t.reserve = S.pouch;
  if (me.out) { t.balls.length = 0; COOP.out = true; } // came back after a reload, with no ball to come back to
  const update = t.update, end = t.onEnd;
  t.update = function (dt) {
    if (COOP.out && !COOP.ended) { if (t.paused) return; // no ball: the monsters wait, the table is still
      t.time += dt; for (const f of t.floats) { f.life -= dt; f.y -= 40 * dt; } t.floats = t.floats.filter(f => f.life > 0);
      if (t.banners.length && (t.banners[0].life -= dt) <= 0) t.banners.shift();
      if (t.cashing > 0) { t.cashing -= dt; if (t.cashing <= 0) t.finish(true); }
    } else update.call(t, dt);
    coopFlush();
  };
  t.newBall = () => { if (COOP.asked || COOP.ended) return; COOP.asked = true; coopFlush(); coopSend({ t: 'ball' }); }; // the room hands them out, so two players can't both take the last one
  t.finish = escaped => { coopFlush(); if (t.run.hp > 0) escaped ? coopSend({ t: 'leave' }) : t.newBall(); }; // at 0 health the room ends it for both
  t.onEnd = info => { if (COOP.t !== t) return; /* the next battle has already started */ RUN.maxHp = COOP.myMax; RUN.hp = RUN.maxHp; COOP.t = null; coopPanel(); end(info); };
  const win = document.getElementById('hwin'); if (win) win.style.display = 'none';
  coopPanel();
}
function coopFlush() { // what happened on my table since last time. Nothing is dropped while the connection is down: it goes out later
  const t = COOP.t; if (!t || COOP.ended || !coopOpen() || !COOP.S || COOP.S.phase !== 'play') return;
  const c = t.chapters[0], d = t.run.hp - COOP.hp, k = c.got - COOP.got;
  if (k > 0) { COOP.got = c.got; coopSend({ t: 'kill', n: k }); } if (d) { COOP.hp = t.run.hp; coopSend({ t: 'hp', d }); }
}
function coopApply() {
  const t = COOP.t, S = COOP.S, me = coopMe(), c = t.chapters[0]; if (COOP.ended) return;
  t.run.hp = COOP.hp = S.hp; t.run.maxHp = S.maxHp; t.reserve = S.pouch;
  c.got = COOP.got = S.got; if (S.got >= c.n && !t.won) t.progress('enemy', 0); // the last kill may be my partner's: this completes the quest here too
  if (me.out && !COOP.out) { COOP.out = true; COOP.asked = false; t.banner(t.won ? 'NO BALLS LEFT: PRESS C TO ESCAPE' : 'NO BALLS LEFT. YOUR PARTNER FIGHTS ON!'); }
}
function coopNews(was) { // what my partner just did
  const t = COOP.t, p = coopPal(), o = was && was.phase === 'play' && p && was.players.find(x => x.slot === p.slot); if (!o) return; const n = p.name.toUpperCase();
  if (p.kills > o.kills) t.float(`${n} +${p.kills - o.kills} ⚔`, 222, 330, '#9cf');
  if (p.out && !o.out) t.banner(p.quit ? n + ' LEFT THE BATTLE' : n + ' IS OUT OF BALLS'); else if (p.lost > o.lost) t.banner(n + ' LOST A BALL');
  if (p.on !== o.on) t.banner(n + (p.on ? ' IS BACK' : ' LOST CONNECTION'));
}

// ---------- the partner's table, small, over the top corner of mine ----------
function coopPanel() {
  let el = document.getElementById('coop-pal'); const p = coopPal(), wrap = document.querySelector('.tablescreen .cvwrap'); // fixed to the page, so it sits over the 2D and the pixel table alike
  if (!COOP.t || COOP.t.stopped || !wrap || !p) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'coop-pal'; el.style.cssText = 'position:fixed;z-index:40;pointer-events:none;text-align:center;font:700 11px "Fredoka",system-ui;color:#fff;text-shadow:0 1px 2px #000';
    el.innerHTML = '<canvas width="132" height="252" style="display:block;width:66px;height:126px;border:2px solid #14081f;border-radius:8px;background:rgba(16,8,28,.82);box-shadow:none"></canvas><div></div><div></div>'; document.body.appendChild(el); }
  { const r = wrap.getBoundingClientRect(); el.style.left = r.left + 5 + 'px'; el.style.top = r.top + 44 + 'px'; }
  const [cv, name, what] = el.children; name.textContent = p.name; name.style.cssText = 'max-width:70px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
  what.textContent = !p.on ? 'reconnecting' : p.quit ? 'left' : p.out ? 'out of balls' : COOP.pal && COOP.pal.p ? 'paused' : `${p.kills} slain`; what.style.color = p.on && !p.out ? '#9f9' : '#fa8';
  const c = cv.getContext('2d'), t = COOP.t, k = Math.min(132 / TW, 252 / TH), m = COOP.pal; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 132, 252); c.setTransform(k, 0, 0, k, (132 - TW * k) / 2, 0); c.lineCap = 'round';
  c.strokeStyle = '#8a7a9a'; c.lineWidth = 5; c.beginPath(); for (const w of t.walls) if (w.ax !== undefined) { c.moveTo(w.ax, w.ay); c.lineTo(w.bx, w.by); } c.stroke(); // we play the same table, so mine will do for the walls
  const dots = (list, r, col) => { c.fillStyle = col; for (const q of Array.isArray(list) ? list.slice(0, 20) : []) if (Array.isArray(q)) { c.beginPath(); c.arc(+q[0] || 0, +q[1] || 0, r, 0, 7); c.fill(); } };
  if (!m) return; dots(m.e, 14, '#e05555'); if (!p.out) dots(m.b, 15, '#fff');
  c.strokeStyle = '#ffd24a'; c.lineWidth = 12; t.flippers.slice(0, 2).forEach((f, i) => { const a = m.f && +m.f[i] || 0; c.beginPath(); c.moveTo(f.px, f.py); c.lineTo(f.px + Math.cos(a) * 62 * f.side, f.py + Math.sin(a) * 62); c.stroke(); });
}
setInterval(() => { // five times a second in a battle: where my ball is, for my partner's small view
  const t = COOP.t; if (!t) return;
  if (t.stopped && !COOP.ended) { COOP.t = null; RUN && RUN.lab && (RUN.maxHp = COOP.myMax); coopSend({ t: 'quit' }); coopPanel(); return; } // left through the Lab button
  if (t.over) return; const r = Math.round;
  coopSend({ t: 'pos', b: t.balls.slice(0, 6).map(b => [r(b.x), r(b.y)]), e: t.enemies.filter(e => !e.dead).slice(0, 12).map(e => [r(e.x), r(e.y)]), f: t.flippers.slice(0, 2).map(f => r(f.a * 100) / 100), p: t.paused ? 1 : 0 });
  coopPanel();
}, 200);
setInterval(() => { // a connection can die without saying so: no answer in 10 seconds means start again
  const ws = COOP.ws; if (!coopOpen()) return; if (COOP.waiting) { COOP.waiting = false; ws.close(); return ws.onclose(); } COOP.waiting = true; ws.send('ping');
}, 10000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && COOP.code && !COOP.ws) { COOP.tries = 0; coopConnect(false); } }); // a phone that was locked: reconnect at once

// ---------- the tab ----------
function coopLab(el) {
  if (!COOP.code) { const s = (() => { try { return JSON.parse(sessionStorage.getItem(COOP_SEAT)); } catch (e) { return null; } })(); // the page was reloaded: take my seat again
    if (s && s.code && s.key) { Object.assign(COOP, { code: s.code, key: s.key, note: 'Joining again…', tries: 0 }); coopConnect(false); } }
  { const w = coopWho(), s = JSON.stringify(w); if (COOP.S && coopOpen() && COOP.who !== s) { COOP.who = s; coopSend({ t: 'me', ...w }); } } // a new name or kit
  const S = COOP.S, big = 'font:700 34px/1 ui-monospace,monospace;letter-spacing:6px;color:#ffd24a;user-select:all;-webkit-user-select:all', inp = 'font:inherit;font-size:16px;padding:8px 10px;border:3px solid var(--ink);border-radius:10px;min-width:0';
  const nameBox = `<label>Your name <input id="co-name" maxlength="20" autocomplete="off" style="${inp};width:150px" value="${coopEsc(coopName())}"></label>`;
  if (!S) {
    el.innerHTML = `<p>Two players, each on your own device and your own table. You share one health bar, one pouch of spare balls and one quest.</p>
      <div class="lab-bar2">${nameBox}</div>
      ${COOP.note ? `<p role="status"><b style="color:#fd6">${coopEsc(COOP.note)}</b></p>` : ''}
      ${COOP.code ? '<button class="btn" id="co-stop">Cancel</button>' : `<div class="lab-bar2"><button class="btn" id="co-make">Make a room</button></div>
      <form class="lab-bar2" id="co-form"><label for="co-code">or join with a code</label><input id="co-code" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" style="${inp};width:90px;text-transform:uppercase;letter-spacing:3px" value="${coopEsc(COOP.invite || '')}"><button class="btn">Join</button></form>`}`;
  } else {
    const host = coopHost(), P = coopPick(S.pick), L = S.last, both = S.players.length === 2 && S.players.every(p => p.on), hero = h => CHARACTERS[h] ? `${CHARACTERS[h].icon} ${CHARACTERS[h].name}` : '';
    const sel = (id, list, v) => `<select id="${id}" style="font:inherit;font-size:15px;max-width:100%"${host && S.phase === 'lobby' ? '' : ' disabled'}>${list.map(([k, n]) => `<option value="${k}"${k === v ? ' selected' : ''}>${coopEsc(n)}</option>`).join('')}</select>`;
    el.innerHTML = `${COOP.note ? `<p role="status"><b style="color:#fd6">${coopEsc(COOP.note)}</b></p>` : ''}
      ${L ? `<div style="padding:10px 14px;border:3px solid var(--ink);border-radius:12px;background:${L.win ? '#1f5a34' : '#5a2430'};margin:10px 0"><b style="font-size:20px">${L.win ? '🏆 You won together!' : L.hp <= 0 ? '💀 Your shared health ran out.' : '⚪ You both ran out of balls.'}</b><br>Quest ${L.got}/${L.n} · ${L.hp} health and ${L.pouch} spare balls left<br>${L.players.map(p => `${coopEsc(p.name)}: ${p.kills} slain, ${p.lost} ball${p.lost === 1 ? '' : 's'} lost`).join('<br>')}</div>` : ''}
      <div class="lab-bar2"><span>Room</span><span style="${big}">${COOP.code}</span>${S.players.length < 2 ? '<button class="btn" id="co-link">Send invite link</button>' : ''}<button class="btn" id="co-stop">Leave room</button></div>
      ${S.players.map(p => `<p style="margin:6px 0"><b>${coopEsc(p.name)}</b>${p.slot === S.you ? ' (you)' : ''} · ${hero(p.hero)} · ${p.maxHp} health${p.on ? '' : ' · <span style="color:#fa8">reconnecting…</span>'}</p>`).join('')}
      ${S.players.length < 2 ? '<p class="small">Waiting for the other player. They open the Test Lab, go to Co-op and type the code, or just open your link.</p>' : ''}
      ${S.phase === 'play' ? '<p><b style="color:#fd6">Your partner is still fighting. You can start again together when it ends.</b></p>' : ''}
      <div class="lab-bar2"><label>Table ${sel('co-l', Object.entries(LAYOUTS).map(([k, x]) => [k, x.name]), P.l)}</label><label>Land ${sel('co-z', Object.entries(ZONES).map(([k, x]) => [k, x.name]), P.z)}</label></div>
      <div class="lab-bar2">${host ? `<button class="btn big" id="co-go"${both && S.phase === 'lobby' ? '' : ' disabled'}>⚔ Start the battle</button>` : `<b>${coopEsc(S.players[0].name)} picks the table and starts the battle.</b>`}</div>
      <div class="lab-bar2">${nameBox}${kitSelect()}</div>
      <p class="small">When a ball drains you take the next one from the shared pouch. If it's empty you sit out, and your partner can still win it for both of you. Pausing or slowing time only affects your own table. When the quest is done, the first of you to escape takes you both out.</p>`;
  }
  const $ = s => el.querySelector(s), on = (s, ev, f) => { if ($(s)) $(s)[ev] = f; };
  el.querySelectorAll('input').forEach(i => i.onkeydown = i.onkeyup = e => e.stopPropagation()); // typing must not press the game's keys
  on('#co-name', 'onchange', e => { try { localStorage.setItem(COOP_NAME, JSON.stringify(e.target.value.trim())); } catch (x) { } coopDraw(); });
  on('#co-make', 'onclick', coopCreate); on('#co-stop', 'onclick', () => coopDrop());
  on('#co-form', 'onsubmit', e => { e.preventDefault(); const c = $('#co-code').value.trim().toUpperCase(); if (!/^[A-Z]{4}$/.test(c)) return toast('The code is four letters'); COOP.invite = ''; coopJoin(c, false); });
  on('#co-link', 'onclick', async () => { const url = `${location.origin}${location.pathname}?coop=${COOP.code}`; try { if (navigator.share && matchMedia('(pointer: coarse)').matches) return await navigator.share({ title: 'Dungeon Plunge co-op', url }); await navigator.clipboard.writeText(url); toast('Link copied. Send it to the other player.'); } catch (x) { if (x.name !== 'AbortError') prompt('Send them this link:', url); } });
  const pick = () => coopSend({ t: 'pick', l: $('#co-l').value, z: $('#co-z').value }); on('#co-l', 'onchange', pick); on('#co-z', 'onchange', pick);
  on('#co-go', 'onclick', () => { pick(); coopSend({ t: 'start' }); });
}
{ const c = new URLSearchParams(location.search).get('coop'); // an invite link opens the tab with the code filled in
  if (c && /^[a-z]{4}$/i.test(c)) addEventListener('load', () => { COOP.invite = c.toUpperCase(); LAB.tab = 'coop'; labScreen(); }); } // 'load', not sooner: over the internet the later scripts are still on their way
