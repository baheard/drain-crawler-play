'use strict';
// ===== Rating batches: tables made for the owner to rate in the lab's Rate tab (js/rate.js). =====
// Each batch is pairs of tables. The two tables of a pair share everything except the one thing the pair asks about,
// so a preference says something. Loaded right after data.js; a table edited in editor.html still wins over the one here.
// `guess` is Claude's prediction of the score (1 to 10), written before anyone rated. `guess` and `pairs` are for Claude only: the tab never shows them.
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
  tables: { b1_meadow: { guess: 8 }, b1_stones: { guess: 5 }, b1_stair: { guess: 6 }, b1_hollows: { guess: 8 }, b1_river: { guess: 8 }, b1_camp: { guess: 5 } },
  pairs: [['b1_meadow', 'b1_stones', 'open middle or busy middle'], ['b1_stair', 'b1_hollows', 'one big raised ramp or two floor hallways'], ['b1_river', 'b1_camp', 'ball keeps moving, or stops and lets you aim']] }];
for (const k in BATCH_TABLES) { LAYOUTS_ORIG[k] = JSON.parse(JSON.stringify(BATCH_TABLES[k])); if (!LAYOUTS[k]) LAYOUTS[k] = BATCH_TABLES[k]; }
