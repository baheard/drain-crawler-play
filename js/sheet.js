'use strict';
// ===== Character sheet: 📜 in the top bar. Your stats in the 8 headline groups (see tome item-roles-and-score), =====
// ===== each with its value, the starting value, and a hover tip that says what it does in real numbers.        =====
const fmtN = v => Math.round(v).toLocaleString('en-US');
const SHEET = [
  ['💪 Power', 'How hard you hit.', [
    ['flipPower', 'Flipper power', v => '×' + v.toFixed(2), v => `Flippers launch the ball at ${Math.round(v * 100)}% of normal speed. Faster shots climb ramps and orbits more easily.`],
    ['damage', 'Hit damage', v => '×' + v.toFixed(2), v => `A monster hit at normal ball speed deals ${Math.max(1, Math.round(DMG_UNIT * v))} damage; slow hits deal less (down to ${Math.max(1, Math.round(DMG_UNIT * v * DMG_MIN_F))}), fast hits more (up to ${Math.round(DMG_UNIT * v * DMG_MAX_F)}).`]]],
  ['🛡 Guard', 'How much a drain hurts.', [
    ['ballSave', 'Ball save', v => v + 's', v => v > 0 ? `For the first ${v} seconds of each ball, a drain gives the ball back for free.` : 'No ball save.'],
    ['drainDmg', 'Drain damage', v => v + ' HP', v => `Losing a ball costs ${v} HP.`],
    ['noSave', 'Ball save allowed', v => v ? 'no (curse)' : 'yes', v => v ? 'A curse has turned off ball save.' : 'Ball save works normally.']]],
  ['🌀 Spring', 'Kickbacks: the left outlane kicker.', [
    ['kickCharges', 'Kickback charges', v => String(v), v => `Each new ball starts with ${v} kickback charge${v === 1 ? '' : 's'}. A charge saves a ball that falls down the left outlane.`],
    ['kickback', 'Kickback points', v => fmtN(v), v => `Each kickback scores ${fmtN(v)} points.`]]],
  ['◉ Fortune', 'Gold.', [
    ['goldMult', 'Gold', v => '×' + v.toFixed(2), v => `Gold rewards are multiplied by ${v.toFixed(2)}.`]]],
  ['✨ Flair', 'Score.', [
    ['mult', 'Base Mult', v => '×' + v.toFixed(2), v => `Every point you score is ×${v.toFixed(2)}, before combos. 1,000 points from a bumper chain becomes ${fmtN(Math.round(1000 * v))}.`],
    ['multReq', 'Mult bonus targets', v => '×' + v.toFixed(2), v => `Hit-count targets for Mult bonuses are ${Math.round(v * 100)}% of normal${v < 1 ? ' (easier; a lane set also needs one lane fewer)' : ''}.`],
    ['bumper', 'Bumper', fmtN, v => `${fmtN(v)} points per bumper hit.`], ['sling', 'Slingshot', fmtN, v => `${fmtN(v)} points per slingshot hit.`],
    ['lane', 'Top lane', fmtN, v => `${fmtN(v)} points per lane.`], ['laneSet', 'Lane set', fmtN, v => `${fmtN(v)} points for lighting every top lane.`],
    ['standup', 'Standup target', fmtN, v => `${fmtN(v)} points per standup hit.`], ['drop', 'Drop target', fmtN, v => `${fmtN(v)} points per drop target.`],
    ['dropBank', 'Drop bank', fmtN, v => `${fmtN(v)} points for clearing a whole bank.`], ['spinner', 'Spinner', fmtN, v => `${fmtN(v)} points per spin.`],
    ['orbit', 'Orbit', fmtN, v => `${fmtN(v)} points per orbit.`], ['saucer', 'Saucer', fmtN, v => `${fmtN(v)} points when the saucer catches the ball.`],
    ['enemy', 'Monster hit', fmtN, v => `${fmtN(v)} points per monster hit.`], ['hoop', 'Hoop', fmtN, v => `${fmtN(v)} points per basket.`]]],
  ['🎯 Precision', 'Skill shots.', [
    ['skillBand', 'Skill-shot window', v => '×' + v.toFixed(2), v => `The plunger's Perfect Start band is ${Math.round(0.14 * v * 100)}% of the plunger's travel wide (base 14%).`],
    ['perfect', 'Perfect Start reward', fmtN, v => `A Perfect Start scores ${fmtN(v)} points.`]]],
  ['❤ Vigour', 'Health.', [
    ['_hp', 'HP', v => v, v => `You have ${v} HP. At 0 the run ends.`]]],
  ['🎒 Gear', 'What you carry.', [
    ['balls', 'Balls', v => String(v), v => `${v} balls in your pouch for the whole run. Each battle is played with these.`],
    ['potionSlots', 'Potion slots', v => String(v), v => `You can carry ${v} potions.`]]],
];

function sheetOpen() {
  if (!RUN) return;
  const s = RUN.stats, base = BASE_STATS(), c = CHARACTERS[RUN.char];
  const row = ([k, label, show, tip]) => {
    const v = k === '_hp' ? `${RUN.hp}/${RUN.maxHp}` : s[k], b = k === '_hp' ? null : base[k];
    const shown = k === '_hp' ? v : show(v), diff = b != null && v !== b ? (v > b) === (k !== 'drainDmg' && k !== 'multReq') ? 'up' : 'down' : '';
    const tipText = (k === '_hp' ? tip(RUN.hp) : tip(v)) + (diff ? ` (Start: ${show(b)}.)` : '');
    return `<div class="sh-row ${diff}" data-tip="${esc(tipText)}"><span>${label}</span><b>${shown}</b>${diff ? `<small>${diff === 'up' ? '▲' : '▼'} from ${show(b)}</small>` : ''}</div>`;
  };
  const kit = [...RUN.relics.map(id => `<span class="relic r-${RELICS[id].rarity}" data-tip="${esc(tipFor.relic(id))}">${RELICS[id].icon}</span>`),
    ...RUN.potions.map(id => `<span class="potslot" data-tip="${esc(tipFor.potion(id))}">${POTIONS[id].icon}</span>`),
    RUN.gadget ? `<span class="potslot gadget" data-tip="${esc(tipFor.gadget(RUN.gadget))}">${GADGETS[RUN.gadget].icon}</span>` : ''].join('');
  sheetClose();
  const el = document.createElement('div'); el.id = 'sheet';
  el.innerHTML = `<style>
    #sheet { position: fixed; inset: 0; z-index: 60; background: rgba(10,4,20,.72); display: flex; align-items: flex-start; justify-content: center; overflow: auto; padding: 40px 12px; }
    #sheet .sh { background: #2a1a3e; color: #fff; border: 4px solid #14081f; border-radius: 16px; box-shadow: 0 6px 0 #14081f; max-width: 760px; width: 100%; padding: 16px 20px; text-align: left; }
    #sheet h2 { margin: 0 0 2px; } #sheet .sub { opacity: .8; margin: 0 0 10px; font-size: 14px; }
    #sheet .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 10px; }
    #sheet .grp { background: rgba(255,255,255,.06); border-radius: 10px; padding: 8px 10px; }
    #sheet .grp h3 { margin: 0; font-size: 16px; } #sheet .grp p { margin: 0 0 4px; font-size: 12px; opacity: .7; }
    #sheet .sh-row { display: flex; gap: 6px; align-items: baseline; font-size: 14px; padding: 2px 0; cursor: help; }
    #sheet .sh-row span { flex: 1; } #sheet .sh-row small { font-size: 11px; }
    #sheet .sh-row.up b, #sheet .sh-row.up small { color: #8f8; } #sheet .sh-row.down b, #sheet .sh-row.down small { color: #f99; }
    #sheet .kit { margin: 10px 0 0; display: flex; flex-wrap: wrap; gap: 4px; align-items: center; }
    #sheet .x { float: right; font: inherit; font-size: 18px; background: none; border: 0; color: #fff; cursor: pointer; }
  </style><div class="sh"><button class="x" title="Close (Esc)">✕</button>
    <h2>${RUN.charIcon} ${c.name}</h2><p class="sub">Act ${RUN.act} · ◉ ${RUN.gold} gold. Hover any stat to see what it does. Green = better than your start, red = worse.</p>
    <div class="grid">${SHEET.map(([name, blurb, rows]) => `<div class="grp"><h3>${name}</h3><p>${blurb}</p>${rows.map(row).join('')}</div>`).join('')}</div>
    <div class="kit"><b>Kit:</b> ${kit || '—'}</div></div>`;
  el.onclick = e => { if (e.target === el || e.target.classList.contains('x')) sheetClose(); };
  document.body.appendChild(el);
}
function sheetClose() { const el = document.getElementById('sheet'); if (el) el.remove(); }
document.addEventListener('keydown', e => { if (e.key === 'Escape') sheetClose(); if ((e.key === 'c' || e.key === 'C') && !e.ctrlKey && !e.metaKey && !/INPUT|TEXTAREA/.test(document.activeElement.tagName) && !document.querySelector('.tablescreen')) document.getElementById('sheet') ? sheetClose() : sheetOpen(); });
document.addEventListener('click', e => { if (e.target.closest('.sheetbtn')) sheetOpen(); });
