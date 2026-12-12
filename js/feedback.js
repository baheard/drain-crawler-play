'use strict';
// ===== Feedback box. Any 💬 Feedback button (.fb-top, .fb-title, .fb-pause) opens it; no account needed. =====
// Sends to the game's server (cloud/worker.js), from the live site, the GitHub copy and localhost alike.
// If sending fails, the note waits in localStorage 'dc-feedback-unsent' and goes out on the next visit.
// Self-contained on purpose: tools/build-site.mjs also adds this file to the stable build.
(() => {
  const SERVER = window.FEEDBACK_AT || 'https://plunge.lantern-if.com/feedback', WAIT = 'dc-feedback-unsent', NAME = 'dc-feedback-name';
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  const errors = []; addEventListener('error', e => { if (e.message) { errors.push(`${e.message} (${String(e.filename).split('/').pop()}:${e.lineno})`); if (errors.length > 5) errors.shift(); } });
  let box = null, paused = null;

  function context() { // what was going on, so a short note is enough
    const c = { time: new Date().toISOString(), build: window.BUILD || (typeof GAME_VERSION !== 'undefined' ? GAME_VERSION : '?'), page: location.host + location.pathname, view: innerWidth + 'x' + innerHeight, agent: navigator.userAgent, errors: errors.slice() };
    try { const r = typeof RUN !== 'undefined' && RUN; if (r) c.run = { hero: r.char, act: r.act, row: r.row, hp: r.hp + '/' + r.maxHp, gold: r.gold, balls: r.stats && r.stats.balls, relics: (r.relics || []).map(x => x && x.id || x), lab: !!r.lab }; } catch (e) { }
    try { const t = window.DC && DC.t; if (t && !t.stopped && document.querySelector('.tablescreen')) c.battle = { table: t.node.layout, land: t.node.zone, type: t.node.type, score: Math.round(t.score || 0), look: window.PIXEL_ON === false ? '2d' : 'pixel' }; } catch (e) { }
    return c;
  }
  async function post(item) { // true: done with it. false: keep it and try later
    try { const r = await fetch(SERVER, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(item) }); return r.ok || r.status === 400 || r.status === 413; } catch (e) { return false; }
  }
  window.FB = { context, post, name: () => read(NAME, ''), setName: v => write(NAME, v) }; // js/winscreen.js sends its ratings the same way
  let flushing = false;
  async function flush() {
    if (flushing) return; flushing = true;
    for (const item of read(WAIT, [])) { if (!await post(item)) break; write(WAIT, read(WAIT, []).slice(1)); }
    flushing = false;
  }

  // Talk instead of typing: the browser's own speech-to-text (Chrome, Edge, Safari; no button where it's missing). It writes into the note, so it can be fixed before sending.
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  const MIC_SAYS = { 'not-allowed': 'The microphone is blocked. Allow it in your browser, then try again.', 'service-not-allowed': 'This browser won\'t allow speech here.', 'audio-capture': 'No microphone found.', network: 'Speech needs an internet connection.', 'language-not-supported': 'Speech doesn\'t know your language.' };
  let mic = null; // { stop() } while listening
  function listen(note, btn, say) {
    const phone = /Android/i.test(navigator.userAgent), me = { on: true }; let rec = null, quick = 0;
    const look = on => { btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', on); btn.textContent = on ? '⏹ Stop' : '🎤 Speak'; };
    const end = text => { if (!me.on) return; me.on = false; if (mic === me) mic = null; look(false); say.textContent = text || ''; };
    me.stop = () => { end(); try { rec.stop(); } catch (e) { } };
    const start = () => { // the browser stops by itself after a silence, so start again until Stop is pressed
      const before = note.value.trimEnd(), at = Date.now(); rec = new Speech(); rec.lang = navigator.language || 'en-US'; rec.interimResults = true; rec.continuous = !phone; // Android repeats itself in continuous mode
      rec.onresult = e => { if (!me.on) return; const said = [...e.results].map(x => x[0].transcript.trim()).filter(Boolean).join(' '); note.value = (before + (before && said ? ' ' : '') + said).slice(0, 4000); note.scrollTop = note.scrollHeight; write(WAIT + '-draft', note.value); };
      rec.onerror = e => { if (e.error !== 'no-speech' && e.error !== 'aborted') end(MIC_SAYS[e.error] || 'The microphone stopped working.'); };
      rec.onend = () => { if (!me.on) return; quick = Date.now() - at < 500 ? quick + 1 : 0; if (quick > 3) return end('The microphone stopped working.'); start(); };
      try { rec.start(); } catch (e) { end('The microphone stopped working.'); }
    };
    mic = me; look(true); say.textContent = 'Listening…'; start();
  }

  function close() { if (!box) return; if (mic) mic.stop(); box.remove(); box = null; const t = paused; paused = null; if (t && t.paused && !t.stopped && !t.over) t.togglePause(); }
  function open() {
    if (box) return;
    const t = window.DC && DC.t; if (t && !t.paused && !t.stopped && !t.over && document.querySelector('.tablescreen')) { t.togglePause(); paused = t; }
    box = document.createElement('div'); box.id = 'fb-box'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Send feedback');
    box.innerHTML = `<style>
      #fb-box { position: fixed; inset: 0; z-index: 300; display: flex; align-items: flex-start; justify-content: center; padding: max(16px, 8vh) 12px 12px; background: rgba(10,4,18,.72); overflow: auto; touch-action: auto; }
      #fb-box form { width: 100%; max-width: 460px; box-sizing: border-box; background: #f3e2b8; color: #2a1608; border: 4px solid #14081f; border-radius: 14px; box-shadow: 0 6px 0 #14081f; padding: 16px; text-align: left; font: 500 16px "Fredoka", system-ui, sans-serif; }
      #fb-box h2 { margin: 0 0 10px; font-size: 22px; color: #2a1608; text-shadow: none; } #fb-box label { display: block; font-weight: 600; margin: 10px 0 4px; }
      #fb-box textarea, #fb-box input { width: 100%; box-sizing: border-box; font: inherit; color: #14081f; background: #fffaf0; border: 3px solid #14081f; border-radius: 10px; padding: 8px 10px; user-select: text; -webkit-user-select: text; } #fb-box textarea { resize: vertical; min-height: 110px; }
      #fb-box small { display: block; margin: 10px 0; font-size: 13px; } #fb-box .row { display: flex; gap: 10px; align-items: center; } #fb-box .say { flex: 1; font-size: 14px; font-weight: 600; }
      #fb-box button { font: 700 16px "Fredoka", system-ui, sans-serif; min-height: 44px; padding: 8px 18px; border: 3px solid #14081f; border-radius: 10px; background: #d8c08a; color: #14081f; cursor: pointer; } #fb-box button[type=submit] { background: #6a2fc0; color: #fff; } #fb-box button:disabled { opacity: .5; }
      #fb-box .mic { margin-top: 6px; } #fb-box .mic.on { background: #b3262e; color: #fff; }
    </style><form><h2>💬 Feedback</h2>
      <label for="fb-note" style="margin-top:0">What happened, or what do you think?</label><textarea id="fb-note" maxlength="4000"></textarea>${Speech ? '<div class="row"><button type="button" class="mic" aria-pressed="false">🎤 Speak</button><span class="say heard" role="status"></span></div>' : ''}
      <label for="fb-name">Your name (optional)</label><input id="fb-name" maxlength="40" autocomplete="off">
      <small>It also sends your hero, your table and what kind of browser you have.${Speech ? ' Speaking uses your browser\'s speech-to-text; only the words are sent to us.' : ''}</small>
      <div class="row"><button type="submit">Send</button><button type="button" class="no">Cancel</button><span class="say sent" role="status"></span></div></form>`;
    document.body.appendChild(box);
    const $ = s => box.querySelector(s), note = $('#fb-note'), name = $('#fb-name'), about = context();
    note.value = read(WAIT + '-draft', ''); name.value = read(NAME, '');
    note.oninput = () => { if (mic) mic.stop(); write(WAIT + '-draft', note.value); }; // closing by accident loses nothing
    if (Speech) $('.mic').onclick = () => { if (mic) mic.stop(); else listen(note, $('.mic'), $('.heard')); };
    $('.no').onclick = close;
    $('form').onsubmit = async e => {
      e.preventDefault(); if (mic) mic.stop(); const text = note.value.trim(); if (!text) { $('.sent').textContent = 'Write something first.'; note.focus(); return; }
      const me = box, item = { ...about, note: text, name: name.value.trim() }; write(NAME, item.name); $('[type=submit]').disabled = true; $('.sent').textContent = 'Sending…';
      const ok = await post(item); if (!ok) write(WAIT, [...read(WAIT, []), item].slice(-20));
      write(WAIT + '-draft', ''); if (box !== me) return;
      $('form').innerHTML = `<h2>${ok ? 'Sent. Thank you!' : 'Saved for later'}</h2><p>${ok ? 'It went straight to the people making the game.' : 'It couldn\'t be sent right now. It will go by itself next time you open the game.'}</p><button type="button">Close</button>`;
      const b = $('button'); b.onclick = close; b.focus();
    };
    // Nothing done in the box may reach the game (Space launches, G and V switch the look, touches flip).
    for (const ev of ['keydown', 'keyup', 'keypress', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'touchstart', 'touchmove', 'touchend', 'contextmenu', 'click'])
      box.addEventListener(ev, e => { e.stopPropagation(); if (ev === 'keydown' && e.key === 'Escape') close(); });
    note.focus();
  }

  for (const ev of ['keydown', 'keyup']) addEventListener(ev, e => { if (box && !box.contains(e.target)) { e.stopImmediatePropagation(); if (ev === 'keydown' && e.key === 'Escape') close(); } }, true);
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('.fb-top, .fb-title, .fb-pause')) { e.preventDefault(); e.stopImmediatePropagation(); open(); } }, true);
  addEventListener('online', flush); setTimeout(flush, 3000);
})();
