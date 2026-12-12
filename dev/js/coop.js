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
  coopDrop(); COOP.invite = ''; { const u = new URL(location); if (u.searchParams.has('coop')) { u.searchParams.delete('coop'); history.replaceState(null, '', u); } } // the invite is used up: a reload must not bring it back
  const key = [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');
  Object.assign(COOP, { code, key, note: create ? 'Making a room…' : 'Joining…', tries: 0, S: null }); coopConnect(create); coopDraw();
}
function coopCreate() { const A = 'BCDFGHJKLMNPQRSTVWXZ'; coopJoin([...crypto.getRandomValues(new Uint8Array(4))].map(b => A[b % 20]).join(''), true); } // no vowels, so no accidental words
function coopConnect(create) {
  clearTimeout(COOP.again); const ws = COOP.ws = new WebSocket(`${COOP_SERVER}/room/${COOP.code}`);
  ws.onopen = () => { if (ws === COOP.ws) { const w = coopWho(); COOP.who = JSON.stringify(w); COOP.waiting = false; ws.send(JSON.stringify({ t: 'hello', v: COOP_V, key: COOP.key, create: !!create, ...w })); } };
  ws.onmessage = e => { if (ws !== COOP.ws) return; COOP.waiting = false; if (e.data === 'pong') return; let m; try { m = JSON.parse(e.data); } catch (x) { return; } coopGot(m, create); };
  ws.onclose = e => { if (ws !== COOP.ws) return; COOP.ws = null; if (!COOP.code) return;
    if (e && e.code === 4001) return coopDrop('You opened this room in another tab, so it stopped here.'); // coming back would only throw the other tab out; anything else is lost, not left: keep trying with the same seat
    if (!COOP.S && COOP.tries > 2) return coopDrop('Could not reach the server. Check your connection and try again.');
    if (COOP.t && !COOP.t.over && !COOP.lost) { COOP.lost = true; COOP.t.banner('CONNECTION LOST. RECONNECTING…'); }
    COOP.note = 'Connection lost. Trying again…'; COOP.again = setTimeout(() => coopConnect(create && !COOP.S), Math.min(8000, 700 * 2 ** COOP.tries++)); coopDraw(); };
}
function coopDrop(note) { // leave for good
  clearTimeout(COOP.again); const ws = COOP.ws; COOP.ws = null; if (ws) { if (ws.readyState === 1) ws.send('{"t":"bye"}'); ws.close(); }
  const t = COOP.t; if (t && RUN && RUN.lab) RUN.hp = RUN.maxHp = COOP.myMax; // my own health again, not the shared bar
  Object.assign(COOP, { code: '', key: '', S: null, t: null, played: 0, ended: false, out: false, asked: false, lost: false, pal: null, note: note || '' }); sessionStorage.removeItem(COOP_SEAT);
  if (t && !t.stopped) { t.stop(); LAB.tab = 'coop'; labScreen(); } else coopDraw(); coopPanel();
}
const COOP_NO = { none: 'No room with that code. Check the letters, or ask for a new code.', full: 'That room already has two players.', playing: 'They are in the middle of a battle. Try again when it ends.',
  version: 'You two have different versions of the game. Reload the page on both devices.', gone: 'You were away too long, so your place in the room was given up.' };

function coopGot(m, create) {
  if (m.t === 'no') { if (m.why === 'taken' && create) return coopCreate(); return coopDrop(COOP_NO[m.why] || 'The room closed.'); }
  if (m.t === 'pos') { COOP.pal = m; coopSideFeed(); return; }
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
  coopSide(!!COOP.t && !COOP.t.stopped && !!wrap && !!p);
  if (!COOP.t || COOP.t.stopped || !wrap || !p || coopBoth()) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'coop-pal'; el.style.cssText = 'position:fixed;z-index:40;pointer-events:none;text-align:center;font:700 11px "Fredoka",system-ui;color:#fff;text-shadow:0 1px 2px #000';
    el.innerHTML = '<canvas width="132" height="252" style="display:block;width:66px;height:126px;border:2px solid #14081f;border-radius:8px;background:rgba(16,8,28,.82);box-shadow:none"></canvas><div></div><div></div>'; document.body.appendChild(el); }
  { const r = wrap.getBoundingClientRect(); el.style.left = r.left + 5 + 'px'; el.style.top = r.top + 44 + 'px'; }
  const [cv, name, what] = el.children; name.textContent = p.name; name.style.cssText = 'max-width:70px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
  what.textContent = coopDoing(p); what.style.color = p.on && !p.out ? '#9f9' : '#fa8';
  const c = cv.getContext('2d'), t = COOP.t, k = Math.min(132 / TW, 252 / TH), m = COOP.pal; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 132, 252); c.setTransform(k, 0, 0, k, (132 - TW * k) / 2, 0); c.lineCap = 'round';
  c.strokeStyle = '#8a7a9a'; c.lineWidth = 5; c.beginPath(); for (const w of t.walls) if (w.ax !== undefined) { c.moveTo(w.ax, w.ay); c.lineTo(w.bx, w.by); } c.stroke(); // we play the same table, so mine will do for the walls
  const dots = (list, r, col) => { c.fillStyle = col; for (const q of Array.isArray(list) ? list.slice(0, 20) : []) if (Array.isArray(q)) { c.beginPath(); c.arc(+q[0] || 0, +q[1] || 0, r, 0, 7); c.fill(); } };
  if (!m) return; dots(m.e, 14, '#e05555'); if (!p.out) dots(m.b, 15, '#fff');
  c.strokeStyle = '#ffd24a'; c.lineWidth = 12; t.flippers.slice(0, 2).forEach((f, i) => { const a = m.f && +m.f[i] || 0; c.beginPath(); c.moveTo(f.px, f.py); c.lineTo(f.px + Math.cos(a) * 62 * f.side, f.py + Math.sin(a) * 62); c.stroke(); });
}
let coopTick = 0; const coopIds = new WeakMap(); let coopIdN = 0; const coopId = o => { if (!coopIds.has(o)) coopIds.set(o, ++coopIdN); return coopIds.get(o); };
const COOP_STATES = ['run', 'aim', 'enter', 'climb', 'fall'], COOP_SHOTS = ['', 'hex', 'shrink', 'pearl'];
setInterval(() => { // 15 times a second in a battle: what is on my table, for my partner's view of it
  const t = COOP.t; if (!t) return;
  if (t.stopped && !COOP.ended) { COOP.t = null; RUN && RUN.lab && (RUN.maxHp = COOP.myMax); coopSend({ t: 'quit' }); coopPanel(); return; } // left through the Lab button
  if (t.over) return; const r = Math.round, r2 = v => Math.round(v * 100) / 100;
  coopSend({ t: 'pos', p: t.paused ? 1 : 0, c: r(t.score), f: t.flippers.slice(0, 4).map(f => r2(f.a)),
    b: t.balls.slice(0, 6).map(b => [r(b.x), r(b.y), coopId(b), r(b.z || 0), b.ramp ? 1 : 0]),
    e: t.enemies.filter(e => !e.dead).slice(0, 10).map(e => [r(e.x), r(e.y), coopId(e), Math.max(0, COOP_STATES.indexOf(e.state)), r2(e.hp / e.maxHp), e.dir < 0 ? -1 : 1, r2(e.state === 'aim' ? e.aim / (e.windup || 1) : e.state === 'enter' ? e.enterT : 0), r(e.z || 0), e.how === 'rise' ? 1 : 0]),
    h: t.shots.slice(0, 10).map(s => [r(s.x), r(s.y), r(s.vx), r(s.vy), s.hex ? 1 : s.shrink ? 2 : s.pearl ? 3 : 0]) });
  if (++coopTick % 3 === 0) coopPanel();
}, 66);

// ---------- both tables side by side ----------
// My partner's table is a second copy of this page in a frame (?coopview=1), where the game runs as a puppet: coopPuppet (at the end) puts everything where they say it is.
const COOP_BOTH = 'dc-coop-both', coopBoth = () => localStorage.getItem(COOP_BOTH) !== '0';
function coopSide(on) {
  let btn = document.getElementById('coop-both'); if (!on) { if (btn) btn.remove(); return; } // the frame went with the battle screen
  if (!btn) { btn = document.createElement('button'); btn.id = 'coop-both'; btn.className = 'lookbtn'; btn.style.cssText = 'bottom:56px'; document.body.appendChild(btn);
    btn.onclick = () => { localStorage.setItem(COOP_BOTH, coopBoth() ? '0' : '1'); btn.blur(); coopPanel(); }; }
  btn.textContent = coopBoth() ? '▫ Small view' : '👥 Both tables';
  const wrap = document.querySelector('.tablescreen .cvwrap'); let row = document.getElementById('coop-row');
  if (coopBoth() && !row) {
    row = document.createElement('div'); row.id = 'coop-row'; row.style.cssText = 'flex:1 1 0;min-width:0;min-height:0;display:flex';
    wrap.replaceWith(row); row.append(wrap); wrap.style.padding = '0';
    const pane = document.createElement('div'); pane.style.cssText = 'flex:1 1 0;min-width:0;position:relative;pointer-events:none';
    pane.innerHTML = '<iframe tabindex="-1" aria-hidden="true" title="Your partner\'s table" style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe><div id="coop-cap" style="position:absolute;left:0;right:0;top:0;text-align:center;font:700 15px Fredoka,system-ui;color:#fff;text-shadow:0 1px 3px #000,0 0 3px #000"></div>';
    pane.firstChild.src = location.pathname + '?coopview=1'; pane.firstChild.onload = coopSideFeed; row.append(pane);
  } else if (!coopBoth() && row) { row.replaceWith(wrap); wrap.style.padding = ''; row = null; }
  { const sb = document.getElementById('scorebar'); if (sb) sb.style.display = document.getElementById('coop-row') && window.PIXEL_ON !== false ? 'none' : ''; // the pixel tables show the score themselves; without the bar the two line up
    const now = wrap.getBoundingClientRect(), key = [now.left, now.top, now.width, now.height, window.PIXEL_ON].map(String).join(); if (wrap.dataset.at !== key) { wrap.dataset.at = key; window.dispatchEvent(new Event('resize')); } }
  const cap = document.getElementById('coop-cap'), p = coopPal(); if (cap && p) { cap.textContent = p.name + ' · ' + coopDoing(p); coopSideFeed();
    const d = row && row.querySelector('iframe').contentDocument, b = d && d.querySelector(window.PIXEL_ON !== false ? '#scr' : '.cvwrap canvas'), r = b && b.getBoundingClientRect(); if (r && r.height) cap.style.top = r.top + r.height * 0.13 + 'px'; } // on the dark strip behind the table
}
const coopDoing = p => !p.on ? 'reconnecting' : p.quit ? 'left' : p.out ? 'out of balls' : COOP.pal && COOP.pal.p ? 'paused' : `${p.kills} slain`;
function coopSideFeed() {
  const fr = document.querySelector('#coop-row iframe'), w = fr && fr.contentWindow, S = COOP.S, p = coopPal(); if (!w || !w.coopPuppet || !S || !p) return;
  w.coopPuppet({ battle: S.battle, pick: S.pick, hp: S.hp, maxHp: S.maxHp, pouch: S.pouch, got: S.got, n: S.n, out: p.out, pixel: window.PIXEL_ON !== false, pos: COOP.pal });
}
{ // touch, with both tables up: the whole width is mine, left half and right half, or every tap would land on my table's side of the screen and work the left flipper
  const held = {}, take = e => { if (e.pointerType === 'mouse' || !COOP.t || COOP.t.stopped || COOP.t.paused) return; const row = document.getElementById('coop-row'); if (!row || !(row.contains(e.target) || e.target.id === 'scr')) return;
    e.preventDefault(); e.stopImmediatePropagation(); const r = row.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    const a = x > 0.7 && y > 0.65 && COOP.t.balls.some(b => b.inLane()) ? 'plunge' : x < 0.5 ? 'left' : 'right'; held[e.pointerId] = [COOP.t, a]; COOP.t.press(a, true); };
  const drop = e => { const h = held[e.pointerId]; if (h) { delete held[e.pointerId]; h[0].press(h[1], false); } };
  addEventListener('pointerdown', take, true); addEventListener('pointerup', drop, true); addEventListener('pointercancel', drop, true);
}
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
      <form class="lab-bar2" id="co-form"><label for="co-code">Go to another room</label><input id="co-code" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" style="${inp};width:90px;text-transform:uppercase;letter-spacing:3px"><button class="btn">Join</button></form>
      <p class="small">When a ball drains you take the next one from the shared pouch. If it's empty you sit out, and your partner can still win it for both of you. Pausing or slowing time only affects your own table. When the quest is done, the first of you to escape takes you both out.</p>`;
  }
  const $ = s => el.querySelector(s), on = (s, ev, f) => { if ($(s)) $(s)[ev] = f; };
  el.querySelectorAll('input').forEach(i => i.onkeydown = i.onkeyup = e => e.stopPropagation()); // typing must not press the game's keys
  on('#co-name', 'onchange', e => { try { localStorage.setItem(COOP_NAME, JSON.stringify(e.target.value.trim())); } catch (x) { } coopDraw(); });
  on('#co-make', 'onclick', coopCreate); on('#co-stop', 'onclick', () => coopDrop());
  on('#co-form', 'onsubmit', e => { e.preventDefault(); const c = $('#co-code').value.trim().toUpperCase(); if (!/^[A-Z]{4}$/.test(c)) return toast('The code is four letters'); if (c === COOP.code) return toast('You are already in that room'); coopJoin(c, false); });
  on('#co-link', 'onclick', async () => { const url = `${location.origin}${location.pathname}?coop=${COOP.code}`; try { if (navigator.share && matchMedia('(pointer: coarse)').matches) return await navigator.share({ title: 'Dungeon Plunge co-op', url }); await navigator.clipboard.writeText(url); toast('Link copied. Send it to the other player.'); } catch (x) { if (x.name !== 'AbortError') prompt('Send them this link:', url); } });
  const pick = () => coopSend({ t: 'pick', l: $('#co-l').value, z: $('#co-z').value }); on('#co-l', 'onchange', pick); on('#co-z', 'onchange', pick);
  on('#co-go', 'onclick', () => { pick(); coopSend({ t: 'start' }); });
}
{ const c = new URLSearchParams(location.search).get('coop'); // an invite link opens the tab with the code filled in
  if (c && /^[a-z]{4}$/i.test(c)) addEventListener('load', () => { COOP.invite = c.toUpperCase();
    try { if (JSON.parse(sessionStorage.getItem(COOP_SEAT)).code !== COOP.invite) sessionStorage.removeItem(COOP_SEAT); } catch (e) { } // a new invite beats the seat I had in an older room
    LAB.tab = 'coop'; labScreen(); }); } // 'load', not sooner: over the internet the later scripts are still on their way

// ---------- the puppet: this page as my partner's table, inside the frame made by coopSide ----------
if (window !== window.parent && /[?&]coopview=1/.test(location.search)) {
  Storage.prototype.setItem = Storage.prototype.removeItem = Storage.prototype.clear = () => { }; window.fetch = () => new Promise(() => { }); // looks only: it saves nothing, sends nothing, makes no sound
  const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => raf(() => raf(f)); // every other frame: half the work, so my own table stays smooth
  const css = document.createElement('style'); css.textContent = 'body > *:not(#app):not(#scr), #app .topbar, #app .hud, #app #scorebar { display: none !important; } html, body { background: transparent !important; overflow: hidden !important; } #app .cvwrap { position: fixed !important; inset: 0; }'; document.head.appendChild(css);
  let t = null, M = null, buf = []; const balls = new Map(), foes = new Map();
  const lerp = (a, b, k, far) => Math.abs(b - a) > far ? b : a + (b - a) * k;
  const now = () => { // where things were a tenth of a second ago, between two messages: smooth, whatever the connection does
    const at = performance.now() - 100; while (buf.length > 2 && buf[1].at <= at) buf.shift(); const A = buf[0], B = buf[1] || A; if (!A) return null;
    const k = B === A ? 1 : Math.max(0, Math.min(1, (at - A.at) / (B.at - A.at || 1)));
    const mix = key => (B.m[key] || []).map(b => { const a = (A.m[key] || []).find(q => q[2] === b[2]) || b, o = b.slice(); o[0] = lerp(a[0], b[0], k, 160); o[1] = lerp(a[1], b[1], k, 160); return o; });
    return { b: mix('b'), e: mix('e'), h: B.m.h || [], f: (B.m.f || []).map((v, i) => lerp((A.m.f || [])[i] ?? v, v, k, 9)), c: B.m.c || 0, p: B.m.p }; };
  const begin = () => {
    const P = coopPick(M.pick), quiet = () => { }; kitLoad('v:bruiser'); RUN.maxHp = M.maxHp; RUN.hp = M.hp; window.gameSfx = window.gameRoll = quiet;
    playTable({ lab: true, type: 'table', zone: P.z, layout: P.l, floor: 2, act: 1, target: 20000, skill: 'power', chapters: [{ kind: 'enemy', n: M.n, label: `Slay ${M.n} ${ZONES[P.z].enemy.name}s together`, icon: '⚔' }] });
    t = DC.t; requestAnimationFrame(() => window.dispatchEvent(new Event('resize'))); const step = t.update; for (const k of ['press', 'newBall', 'finish', 'progress', 'togglePause', 'banner', 'cashOut', 'usePotion', 'useGadget']) t[k] = quiet; t.banners.length = 0; if (t.golf) t.golf.done = true;
    t.update = dt => {
      const s = now(); t.run.hp = M.hp; t.run.maxHp = M.maxHp; t.reserve = M.pouch; t.chapters[0].got = M.got; if (!s || s.p) return;
      t.balls = []; t.enemies = []; step.call(t, dt); // lights, sparks and blood run on by themselves; balls and monsters come from the other side
      t.score = s.c; s.f.forEach((a, i) => { const f = t.flippers[i]; if (f) { f.prev = f.a; f.a = a; } });
      const live = new Set(); t.balls = M.out ? [] : s.b.map(([x, y, id, z, ramp]) => { let b = balls.get(id); if (!b) balls.set(id, b = new Ball(x, y)); b.auto = 1; live.add(b); if (dt > 0) { b.vx = (x - b.x) / dt; b.vy = (y - b.y) / dt; } b.x = x; b.y = y; b.z = z; b.ramp = ramp ? (t.ramps || [])[0] && { r: t.ramps[0], d: 0 } : null;
        for (const c of t.circles) if (c.kind === 'bumper' && !ramp && !(c.flash > 0) && Math.hypot(c.x - x, c.y - y) < c.r + 15) { c.flash = 0.15; c.pop = 0.4; } return b; });
      for (const [id, b] of balls) if (!live.has(b)) balls.delete(id);
      const seen = new Set(); t.enemies = s.e.map(([x, y, id, st, hp, dir, k, z, rise]) => { let e = foes.get(id);
        if (!e) { t.spawnEnemy(); e = t.enemies.pop(); foes.set(id, e); Object.assign(e, { hp: 100, maxHp: 100, side: x < 222 ? -1 : 1, how: rise ? 'rise' : 'rail', t: 0, flash: 0, hitT: 0 }); }
        seen.add(e); if (hp * 100 < e.hp - 0.5) { e.flash = 0.15; e.hitT = 0.4; } e.flash -= dt; if (e.hitT > 0) e.hitT -= dt; e.t += dt;
        Object.assign(e, { x, y, y0: y, dir, z, hp: hp * 100, state: COOP_STATES[st] || 'run' }); if (e.state === 'aim') e.aim = k * e.windup; if (e.state === 'enter') e.enterT = k; if (e.state === 'climb') e.climbT = (e.climbT || 0) + dt; if (e.state === 'fall') e.fallT = (e.fallT || 0) + dt; return e; });
      for (const [id, e] of foes) if (!seen.has(e)) foes.delete(id);
      t.shots = s.h.map(([x, y, vx, vy, kind]) => ({ x, y, vx, vy, life: 9, dmg: 0, [COOP_SHOTS[kind] || 'plain']: true }));
    };
  };
  window.coopPuppet = m => { const fresh = !t || !M || M.battle !== m.battle; M = m; if (fresh) { buf = []; begin(); }
    if (m.pos && (!buf.length || buf[buf.length - 1].m !== m.pos)) buf.push({ at: performance.now(), m: m.pos });
    if (window.toggleLook && window.PIXEL_ON !== m.pixel) toggleLook(); };
}
