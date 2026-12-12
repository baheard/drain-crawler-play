'use strict';
// ===== Rating batches: tables made for the owner to rate in the lab's Rate tab (js/rate.js). =====
// Each batch is pairs of tables. The two tables of a pair share everything except the one thing the pair asks about,
// so a preference says something. Loaded right after data.js; a table edited in editor.html still wins over the one here.
// `guess` is Claude's prediction, written before anyone rated, and shown only once the batch is finished.
//   again: 2 yes, 1 maybe, 0 no. difficulty / speed / space: -2 (too easy, slow, empty) .. 0 just right .. 2 (too hard, frantic, crowded). control / looks: 1 (bad) .. 5 (great).
// `ramps` names each ramp in the order it appears in the layout, so the game can say which shot was never made.
const BATCH_TABLES = {
  // Pair 1: is the middle better open or busy? Same hallway, same right side, same number of parts.
  b1_meadow: { name: 'Wolf Meadow', extend: 60, low: 45, lanes: [172, 222, 272], bumpers: [[318, 190, 18], [368, 205, 18], [338, 248, 18]],
    lamps: [[147, 482, '#fd4', 'ramp0'], [155, 502, '#fd4', 'ramp0'], [163, 522, '#fd4', 'ramp0']], standups: [[[415, 420], [415, 460]], [[415, 480], [415, 520]]], drops: [{ a: [250, 175], b: [250, 250], n: 3 }], hazards: [[222, 440, 45]],
    ramps: [{ flat: true, block: true, through: true, width: 22, carve: [8, 30], up: 380, ctrl: [[138, 455], [121, 408], [104, 360], [94, 310], [98, 256], [114, 212], [142, 174]] }] },
  b1_stones: { name: 'Standing Stones', extend: 60, low: 45, lanes: [172, 222, 272], bumpers: [[222, 300, 18], [270, 372, 18], [192, 392, 18]],
    lamps: [[147, 482, '#fd4', 'ramp0'], [155, 502, '#fd4', 'ramp0'], [163, 522, '#fd4', 'ramp0']], standups: [[[415, 420], [415, 460]], [[415, 480], [415, 520]]], drops: [{ a: [200, 480], b: [275, 480], n: 3 }], hazards: [[222, 440, 45]],
    ramps: [{ flat: true, block: true, through: true, width: 22, carve: [8, 30], up: 380, ctrl: [[138, 455], [121, 408], [104, 360], [94, 310], [98, 256], [114, 212], [142, 174]] }] },
  // Pair 2: one big raised ramp, or two hallways on the floor? Same bumpers and targets in the middle top.
  b1_stair: { name: "Eagle's Stair", lamps: [[160, 512, '#f6a', 'ramp0'], [168, 532, '#f6a', 'ramp0'], [176, 552, '#f6a', 'ramp0']], extend: 60, low: 45, bumpers: [[195, 215, 18], [255, 215, 18], [225, 265, 18]],
    standups: [[[30, 330], [30, 370]], [[30, 390], [30, 430]]], saucers: [[225, 160]], hazards: [[222, 440, 45]],
    ramps: [{ ctrl: [[150, 485], [128, 425], [102, 330], [104, 225], [140, 150], [222, 108], [305, 130], [358, 190], [384, 285], [392, 400], [388, 530], [372, 650]], up: 750, stands: [0.12, 0.35, 0.62, 0.8] }] },
  b1_hollows: { name: 'Twin Hollows', lamps: [[147, 482, '#fd4', 'ramp0'], [155, 502, '#fd4', 'ramp0'], [163, 522, '#fd4', 'ramp0'], [298, 482, '#7af', 'ramp1'], [290, 502, '#7af', 'ramp1'], [282, 522, '#7af', 'ramp1']], extend: 60, low: 45, bumpers: [[195, 215, 18], [255, 215, 18], [225, 265, 18]],
    standups: [[[30, 330], [30, 370]], [[30, 390], [30, 430]]], saucers: [[225, 160]], hazards: [[222, 440, 45]],
    ramps: [{ flat: true, block: true, through: true, width: 22, carve: [8, 26], up: 380, ctrl: [[138, 455], [121, 408], [104, 360], [94, 310], [96, 262], [110, 216]] },
      { flat: true, block: true, through: true, width: 22, carve: [26, 8], up: 380, ctrl: [[307, 455], [324, 408], [341, 360], [351, 310], [349, 262], [335, 216]] }] },
  // Pair 3: does the ball keep flowing, or stop and let you aim? Same bumpers up top.
  b1_river: { name: 'River Run', lamps: [[285, 512, '#f6a', 'ramp0'], [277, 532, '#f6a', 'ramp0'], [269, 552, '#f6a', 'ramp0']], extend: 60, low: 45, lanes: [197, 247], bumpers: [[196, 235, 18], [250, 235, 18], [223, 285, 18]],
    spinners: [[52, 330, 46], [393, 330, 46]], hazards: [[222, 440, 45]],
    ramps: [{ ctrl: [[295, 485], [317, 425], [343, 330], [341, 225], [300, 160], [222, 135], [140, 160], [98, 225], [86, 320], [84, 430], [80, 540], [75, 650]], up: 700, wire: true, stands: [0.12, 0.35, 0.62, 0.8] }] },
  b1_camp: { name: "Bandits' Camp", lamps: [[84, 486, '#6f6', 'saucer'], [94, 506, '#6f6', 'saucer'], [361, 486, '#6f6', 'saucer'], [351, 506, '#6f6', 'saucer'], [222, 376, '#6f6', 'saucer'], [222, 396, '#6f6', 'saucer']], extend: 60, low: 45, lanes: [197, 247], bumpers: [[150, 190, 18], [222, 170, 18], [294, 190, 18]],
    walls: [[[20, 380], [66, 418]], [[425, 380], [379, 418]], [[20, 502], [34, 520], [62, 520], [70, 504]], [[425, 502], [411, 520], [383, 520], [375, 504]], [[178, 350], [172, 285], [222, 255], [272, 285], [266, 350]]],
    saucers: [[48, 508, 203, -420], [397, 508, -203, -420], [222, 305, -75, 200]], drops: [{ a: [180, 356], b: [264, 356], n: 3 }], hazards: [[222, 480, 45]] },
};
const BATCHES = [{ id: 'b1', name: 'Batch 1', zone: 'arcade',
  tables: {
    b1_meadow: { ramps: ['the hallway on the left'], ask: [['Was there enough to do with the middle left open?', ['Yes', 'Almost', 'No, it felt empty']], ['Were the bumpers in the top right worth aiming for?', ['Yes', 'Not really', 'Never noticed them']]], guess: { again: 2, difficulty: 0, speed: 0, space: -1, control: 4, looks: 4 } },
    b1_stones: { ramps: ['the hallway on the left'], ask: [['The bumpers in the middle: fun, or in the way?', ['Fun', 'A bit of both', 'In the way']], ['Could you still get at the monsters?', ['Easily', 'Sometimes', 'Hardly']]], guess: { again: 1, difficulty: 1, speed: 1, space: 1, control: 2, looks: 2 } },
    b1_stair: { ramps: ['the big ramp'], ask: [['Was the big ramp worth shooting for?', ['Yes', 'Sometimes', 'No']], ['How did the ball coming back down on the right feel?', ['Good, ready to shoot', 'Fine', 'Awkward', 'Never saw it']]], guess: { again: 1, difficulty: 1, speed: 0, space: 0, control: 3, looks: 3 } },
    b1_hollows: { ramps: ['the left hallway', 'the right hallway'], saucers: ['the hole at the top'], ask: [['The two hallways: different shots, or the same one twice?', ['Different', 'A bit the same', 'Same one twice']], ['Did you ever aim for the hole at the top?', ['Yes', 'No', 'Never noticed it']]], guess: { again: 2, difficulty: 0, speed: 0, space: 0, control: 4, looks: 4 } },
    b1_river: { ramps: ['the wire loop'], ask: [['Did you try to make the loop again and again?', ['Yes, loved it', 'A few times', 'No']], ['Did you notice the spinners on both sides?', ['Yes, aimed for them', 'Saw them', 'No']]], guess: { again: 2, difficulty: 1, speed: 1, space: 0, control: 3, looks: 3 } },
    b1_camp: { ramps: [], saucers: ['the pocket on the left', 'the pocket on the right', 'the hole behind the yellow targets'], ask: [['When the ball stopped in a hole, how did it feel?', ['A good rest', 'Fine', 'Broke the fun', 'It never stopped']], ['Did you notice the hole behind the yellow targets?', ['Yes, aimed for it', 'Saw it', 'No']]], guess: { again: 1, difficulty: 0, speed: -1, space: 0, control: 3, looks: 2 } },
  },
  pairs: [
    { a: 'b1_meadow', b: 'b1_stones', q: 'Open middle or busy middle?', ifA: 'Keep the middle of the table open.', ifB: 'Put bumpers and targets in the middle.' },
    { a: 'b1_stair', b: 'b1_hollows', q: 'One big raised ramp, or two hallways on the floor?', ifA: 'Build the table around one big raised ramp.', ifB: 'Two floor hallways beat one big raised ramp.' },
    { a: 'b1_river', b: 'b1_camp', q: 'A ball that keeps moving, or one that stops and lets you aim?', ifA: 'Keep the ball flowing: loops and spinners.', ifB: 'Give the ball places to stop, so there is time to aim.' },
  ] }];
for (const k in BATCH_TABLES) { LAYOUTS_ORIG[k] = JSON.parse(JSON.stringify(BATCH_TABLES[k])); if (!LAYOUTS[k]) LAYOUTS[k] = BATCH_TABLES[k]; }
