'use strict';
// ===== Win screen: finishing the main quest freezes the table at once and opens this. =====
// Shows what you finished and your score, asks for 1 to 5 stars and optional notes, then: leave (the Quick Escape) or keep playing.
// The game opens it with winScreen(table) (PinTable.progress in js/table.js, feature 'winScreen').
//
// Where ratings go: the same server and table as feedback (js/feedback.js), marked kind: 'rating'.
//   Sent at once, from a website and from localhost alike. If that fails it waits in this browser and goes later.
const STARS = { open: null };
(() => {
  const WAIT = 'dc-stars-unsent';
  const SAYS = ['', 'Not fun', 'Meh', 'Fine', 'Fun', 'Loved it'];
  const read = () => { try { return JSON.parse(localStorage.getItem(WAIT)) || []; } catch (e) { return []; } };
  const write = a => { try { localStorage.setItem(WAIT, JSON.stringify(a.slice(-300))); } catch (e) { } };
  // Who is rating, without asking: a random code kept in this browser. The server adds its own scrambled form of the address (sender).
  const player = () => { try { let p = localStorage.getItem('dc-player'); if (!p) localStorage.setItem('dc-player', p = Math.random().toString(36).slice(2, 8)); return p; } catch (e) { return undefined; } };
  const clean = s => esc(String(s == null ? '' : s).replace(/\s*\(.*?\)/g, ''));

  // ---------- sending ----------
  async function send() {
    for (let item; window.FB && (item = read()[0]);) {
      if (!await FB.post(item)) break; // no connection, or too many this hour: the rest wait
      write(read().filter(x => x.id !== item.id)); if (read().some(x => x.id === item.id)) break; // storage is stuck: never send the same one over and over
    }
  }
  let busy = null;
  const flush = () => busy || (busy = (navigator.locks ? navigator.locks.request('dc-stars', send) : send()).catch(() => { }).finally(() => { busy = null; })); // one tab at a time, so nothing goes twice
  STARS.flush = flush; STARS.waiting = read;
  addEventListener('online', flush); document.addEventListener('visibilitychange', () => { if (!document.hidden) flush(); });
  setTimeout(flush, 4000); setInterval(flush, 60000); // does nothing when none are waiting

  // ---------- what the rating is about ----------
  function about(t) {
    const n = t.node, sq = t.side, sg = t.sigil, goal = g => ({ kind: g.kind, label: String(g.label || '').replace(/\s*\(.*?\)/g, ''), n: g.n });
    return { table: n.layout, tableName: t.L && t.L.name, land: n.zone, type: n.type, theme: n.theme || null, act: n.act || t.run.act, floor: n.floor, quest: t.chapters.map(goal),
      side: sq ? { word: sq.spell ? sq.word : undefined, ...goal(sq), got: sq.got, done: !!sq.done } : null, sigil: sg ? { got: sg.got, n: sg.n, done: !!sg.done } : null,
      secs: Math.round(t.time), score: Math.round(t.score), kills: t.enemyKills, perfects: t.skill ? t.skill.perfects : 0, hpLost: n._hp0 != null ? Math.round(n._hp0 - t.run.hp) : undefined, ballsLeft: t.reserve, coop: !!(typeof COOP !== 'undefined' && COOP.t === t) };
  }

  // ---------- the screen ----------
  window.winScreen = t => {
    if (STARS.open || t.over || t.stopped) return;
    t.paused = true; t.winOpen = true; t.press('left', false); t.press('right', false); if (window.gameRollStop) gameRollStop();
    const level = about(t), context = window.FB ? FB.context() : {}, rating = !(typeof RATE !== 'undefined' && RATE.now); // the lab's Rate tab asks its own question
    const goal = (done, text, small) => `<li class="${done ? 'done' : ''}">${pxUiImg(done ? 'check' : 'box')}<span><span class="sr">${done ? 'Done: ' : 'Not done: '}</span>${text}${small ? ` <small>${small}</small>` : ''}</span></li>`;
    const count = g => g.kind === 'score' ? fmt(Math.min(g.got, g.n)) + '/' + fmt(g.n) : Math.min(g.got, g.n) + '/' + g.n;
    const sq = t.side, sg = t.sigil, th = THEMES[t.node.theme];
    const el = STARS.open = document.createElement('div'); el.id = 'winscreen'; el.className = 'px-ui early'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'ws-title'); el.tabIndex = -1;
    el.innerHTML = `<div class="ws-box"><h2 id="ws-title">Quest complete!</h2>
      <div class="px-board"><canvas class="pxscore" data-score="${Math.round(t.score)}"></canvas></div>
      <p class="ws-where">${clean(t.L && t.L.name || 'This table')}${th ? ` · ${esc(th.name)}` : ''}</p>
      ${t.node.lab ? '' : pxRun((t.run.score || 0) + Math.round(t.score)) + `<p class="ws-gold">${pxUiImg('coin')} +${scoreGold(t.score)} gold from score${scoreGold(t.score) >= SCORE_GOLD.max ? ' (the most)' : ''}</p>`}
      <ul class="ws-goals">${t.chapters.map(c => goal(true, clean(c.label))).join('')}
        ${sq ? goal(sq.done, sq.spell ? 'Bonus word: ' + esc(sq.word) : 'Bonus: ' + clean(sq.label), count(sq)) : ''}
        ${sg ? goal(sg.done, 'Wizard sigil', count(sg)) : ''}</ul>
      ${rating ? `<div class="ws-rate"><div id="ws-q">How fun was this level?</div>
        <div class="ws-stars" role="group" aria-labelledby="ws-q">${[1, 2, 3, 4, 5].map(i => `<button type="button" data-star="${i}" aria-pressed="false" aria-label="${i} star${i > 1 ? 's' : ''}: ${SAYS[i]}">${pxUiImg('star', true)}</button>`).join('')}</div>
        <div class="ws-say" role="status"></div>
        <textarea id="ws-note" maxlength="2000" rows="2" aria-label="Notes (optional)" placeholder="Optional: what would make this level better? What dragged, felt unfair or confusing?"></textarea></div>` : ''}
      <div class="ws-go"><button type="button" class="ws-leave"><b>Leave</b><small>+${QUICK_REWARD.gold} gold, +${QUICK_REWARD.heal} HP</small></button>
        <button type="button" class="ws-stay"><b>Keep playing</b><small>Earn glory gold, but lose 1 HP every ${+(LINGER_DRAIN_EVERY / t.lingerRate).toFixed(1)}s</small></button></div></div>`;
    document.body.appendChild(el); pixMount(el); el.focus({ preventScroll: true });
    const $ = s => el.querySelector(s), note = $('#ws-note'); let stars = 0;
    const pick = i => { stars = i === stars ? 0 : i; el.querySelectorAll('[data-star]').forEach(b => { b.firstChild.src = pxUi('star', +b.dataset.star > stars); b.classList.toggle('on', +b.dataset.star <= stars); b.setAttribute('aria-pressed', +b.dataset.star === stars); }); $('.ws-say').textContent = SAYS[stars]; };
    el.querySelectorAll('[data-star]').forEach(b => b.onclick = () => pick(+b.dataset.star));

    const done = kept => {
      if (STARS.open !== el) return; clearInterval(watch); removeEventListener('keydown', keys, true); STARS.open = null; el.remove(); t.winOpen = false;
      const text = note ? note.value.trim() : '';
      if (window.FB && (stars || text)) {
        const item = { ...context, kind: 'rating', id: Math.random().toString(36).slice(2) + Date.now().toString(36), time: new Date().toISOString(), stars: stars || null, note: text || '(no note)', name: FB.name(), player: player(), level: { ...level, keptPlaying: kept } };
        write([...read(), item]); flush().then(() => { if (read().some(x => x.id === item.id)) toast('Couldn\'t send your rating now. It\'s saved and will go by itself later.'); });
      }
      if (t.over || t.stopped) return;
      t.paused = false;
      if (kept) t.wonAt = t.time - QUICK_ESCAPE_WINDOW; // staying gives up the Quick Escape
      else t.cashOut();
    };
    $('.ws-leave').onclick = () => done(false); $('.ws-stay').onclick = () => done(true);
    // In co-op a partner can end the battle while you write: your rating stays open, with one way out.
    const watch = setInterval(() => { if (!t.over && !t.stopped) return; clearInterval(watch); $('.ws-stay').remove(); $('.ws-leave').innerHTML = '<b>Done</b>'; }, 300);

    // You were just playing: for a moment nothing here can be pressed by accident. Space only presses a button you moved to yourself.
    setTimeout(() => el.classList.remove('early'), 700);
    const keys = e => {
      const typing = /^(TEXTAREA|INPUT)$/.test(e.target.tagName) && el.contains(e.target);
      if (document.getElementById('fb-box')) return;
      e.stopImmediatePropagation(); // the game must not hear it; key releases still reach it, so no flipper sticks
      if (typing || e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab') return;
      const onButton = el.contains(e.target) && e.target.tagName === 'BUTTON';
      if (el.classList.contains('early') || e.repeat || !(onButton && (e.key === 'Enter' || e.key === ' '))) e.preventDefault();
      if (!el.classList.contains('early') && !e.repeat && rating && /^[1-5]$/.test(e.key)) pick(+e.key);
    };
    addEventListener('keydown', keys, true);
    for (const ev of ['mousedown', 'pointerdown', 'touchstart', 'contextmenu']) el.addEventListener(ev, e => e.stopPropagation());
  };
})();
