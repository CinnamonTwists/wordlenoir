// What every sound in the game is cut from. build-sounds.mjs turns this into public/assets/audio/ and public/js/audio/files.js.
//
// Effects and room tones: FSD50K clips by id (all CC0 or CC BY; the builder refuses any other licence). Music: Kevin MacLeod (CC BY 4.0).
//   A cut is [id, start s, length s, options]. Options: f (an ffmpeg filter chain), in / out (fades, s), rate (resampling: < 1 is slower and lower),
//   db and at (only inside a mix: level and start).
//   An effect is a list of variants; the game picks one at random, never the same twice running. A variant is a cut, or { mix: [cuts] }.
export const SFX = {
  // ---------- interface ----------
  key: [[99694, 2.50, .16], [99694, 2.67, .16], [99694, 2.96, .16], [99694, 1.50, .14], [99694, .48, .14], [99694, .87, .12]],   // one key of a 1936 Royal
  bell: [[353233, .1, 3.8], [353232, .34, 2.5]],
  ding: [[318687, 0, .92, { out: .2 }]],
  switch: [[64457, 0, .2], [64457, 3.16, .2]],
  vib: [[33188, 0, 4.5, { out: 1 }]],              // a vibraphone B4: the tile reveals are pitched from it (sfx.js)
  tile: [{ mix: [[84418, .69, .25, { f: 'lowpass=1100' }], [66397, 0, .16, { db: -8, f: 'lowpass=1600' }]] }],
  // ---------- impacts ----------
  thud: [[71136, 0, 1.5, { f: 'lowpass=700', out: .6 }]],
  boom: [[73538, .14, 5.2, { out: 1.4 }]],
  heart: [[248202, 0, 1.25, { out: .3 }]],
  stamp: [{ mix: [[13981, 0, .4], [84418, .02, .3, { db: -5, f: 'lowpass=900' }], [67352, .16, .5, { db: -12 }]] }],
  // ---------- paper and the typewriter ----------
  paper: [{ mix: [[47048, 0, .5], [10420, 0, .85, { at: .3, db: -7 }]] }],
  typing: [{ mix: [[240839, .38, 1.6], [318687, 0, .9, { at: 1.7, db: -6 }]] }, { mix: [[240839, 1.45, 1.4], [318687, 0, .9, { at: 1.5, db: -6 }]] }],
  rustle: [[332112, .05, 1.5], [332112, 2.68, .8], [382654, 6.75, .7], [10422, 1.98, 1.2, { out: .2 }]],
  drawer: [[85297, .6, 1.3, { out: .2 }], [85297, 3.4, 1.55, { out: .2 }]],    // a steel cabinet
  // ---------- the telephone ----------
  ring: [[20069, 6.2, 3], [25480, .08, 1.7], [78565, 0, 2.6, { out: .3 }]],      // the first is a real Bell System ringer
  hangup: [[64089, 0, 1.15], [87574, 1.72, 1.2, { out: .4 }]],
  pickup: [[29950, .4, .75, { out: .1 }], [76828, 1.2, .5, { out: .1 }]],
  dial: [[69652, 2.5, 2.1, { out: .1 }]],
  // ---------- the city ----------
  whistle: [[71778, .4, 2.75, { out: .4 }], [170464, 1.15, 3, { out: .6 }]],
  siren: [[46092, 1.6, 7, { in: 1.4, out: 2.5, f: 'lowpass=1500' }]],
  thunder: [[2689, .5, 6, { out: 2 }], [17057, 3.2, 6.6, { out: 1.5 }], [16782, 0, 5, { out: 1.5 }]],
  foghorn: [[371290, .2, 4.9, { out: .5, f: 'lowpass=1400' }], [99630, 0, 6.5, { out: 1.5, f: 'lowpass=1400' }]],
  gull: [[23707, 4.4, 3.1, { in: .05, out: .2 }]],
  car: [[3179, .8, 6.6, { in: .6, out: 1.2 }]],
  horn: [[58202, 0, 2, { out: .3 }], [32417, .07, .6]],
  gunshot: [[20352, .2, 2.3, { out: .5, f: 'lowpass=2600' }], [25037, .04, 1.2, { out: .3 }]],
  // ---------- close by ----------
  step: [[18169, .06, .46], [18169, .75, .46], [18169, 1.43, .46], [18169, 2.07, .46], [18169, 2.75, .46]],
  door: [[1005, .1, 3.4, { out: .3 }], [1005, 5.1, 3.8, { out: .3 }]],
  slam: [[98946, .1, 1.2, { out: .2 }], [48980, .02, 1.15, { out: .1 }]],
  match: [[17515, 2.42, 2, { out: .8 }], [17748, .04, 1.6, { out: .4 }]],
  lighter: [{ mix: [[171089, .13, .25], [171089, .99, .4, { at: .42, db: 6 }], [171089, 3.03, .3, { at: 1.15, db: -4 }]] }],
  clink: [[32918, .63, .55, { out: .15 }], [32918, 2.32, .7, { out: .15 }], [32918, 4.32, .45, { out: .1 }], [79599, 3.31, .6, { out: .1 }]],
  pour: [[69245, 1.95, 2.6, { out: .4 }], [108429, .56, 3, { out: .5 }]],
  cuffs: [{ mix: [[73265, 0, .34], [73265, 0, .34, { at: .46, db: -2 }], [94133, .05, .33, { at: .4 }], [79143, 3.97, .5, { at: .7, db: -12 }]] }],
  // ---------- somewhere in the room (the ambience beds scatter these) ----------
  cough: [[68034, 3.8, 1.05, { out: .15 }], [68034, 5.45, 1.2, { out: .15 }], [17167, .35, .65, { out: .1 }]],
  knock: [[68697, .08, .3, { out: .08 }], [68697, .42, .6, { out: .1 }], [68697, 1.05, .35, { out: .08 }]],   // a radiator
  steam: [[119741, 0, 6.6, { in: .4, out: 1.5 }]],
  creak: [[159645, .58, .42, { rate: .55 }], [159645, 1.25, .7, { rate: .5 }], [159645, 4.62, .62, { rate: .5 }], [159645, 5.42, .65, { rate: .55 }]],   // a wooden chair, slowed into a ship
  clang: [[48980, .02, 1.15, { rate: .75, out: .3 }], [83507, 0, 3, { out: .5 }]],
  drip: [[1013, 0, .25, { out: .05 }], [1013, .64, .2, { out: .05 }], [1013, 1.26, .2, { out: .05 }], [1013, 2.52, .24, { out: .05 }], [1013, 3.16, .22, { out: .05 }]],
  tick: [[52370, 2.15, .2, { out: .06 }], [52370, 3.14, .2, { out: .06 }], [52370, 3.95, .2, { out: .06 }], [52370, 4.93, .2, { out: .06 }]],
  pa: [[100632, .45, 4.5, { in: .1, out: .8, f: 'highpass=350,lowpass=2600' }]],
  crow: [[54973, 0, .5, { out: .1 }]],
  // ---------- music cues ----------
  piano: [[148501, 0, 5, { out: 1.6 }]],           // a grand piano's G2: a title card's note is pitched from it
  lament: [[29707, .7, 7.6, { rate: .8, out: 1.5 }]],   // four notes falling
  brassLow: [[69841, 0, 2]], brassDark: [[69843, 0, 2]], brassSag: [[69844, 0, 2]], brassShort: [[69852, 0, 2]],
  drums: [[45654, 0, 4.5, { out: 1.5 }]],          // basses and timpani: the versus screen
  swell: [{ mix: [[56067, .1, 5, { rate: .5, in: 1.6, out: 5 }], [56064, .1, 5, { rate: .5, in: 2.4, out: 5, db: -3 }]] }],   // tremolo strings a half-step apart, an octave down
  warm: [{ mix: [[120549, 0, 6, { out: 2 }], [120549, 0, 4, { rate: .5, db: -4, in: .2, out: 3 }]] }]
};

// Steady sounds, cut so they repeat without a seam: [id, start, length, options]; x is the crossfade (s).
export const LOOPS = {
  city: [134953, .1, 13.6, { x: 2 }],
  crowd: [17118, 1, 22, { x: 2 }],                 // a café: voices, dishes
  hall: [17123, .3, 12.7, { x: 1.5 }],             // a small hall, people waiting
  water: [55041, .2, 19.5, { x: 2 }],              // boats moving at the dock in Genoa
  wind: [45642, 0, 11, { x: 2 }],
  engine: [55050, .05, 8.9, { x: 1 }],             // a ferry in the port of Genoa
  press: [98430, .01, 2.68, { x: .02 }],
  fridge: [145084, .05, 2.8, { x: .5 }],
  buzz: [18825, .02, .58, { x: .1 }],
  crackle: [102696, 2.6, 5.6, { x: .5 }],
  rainLight: [151875, .1, 25, { x: 2 }],
  rainHeavy: [50058, .1, 13.2, { x: 2 }],
  rainWindow: [54964, .1, 12.9, { x: 2 }]
};

// Kevin MacLeod's recordings. cut: [start, end] s (a fade goes on a cut end) · f: how it reaches us · mono.
// `riff` is a phrase of the title track.
export const MUSIC = {
  docks: { file: 'Night on the Docks - Sax', cut: [1, 0] },
  riff: { file: 'Night on the Docks - Sax', cut: [13.1, 21.2], fade: 1.8 },
  guy: { file: 'I Knew a Guy' }, walking: { file: 'Walking Along' }, dames: { file: 'Dances and Dames' }, hardboiled: { file: 'Hard Boiled', cut: [0, 165] },
  bass: { file: 'Bass Walker' }, vibes: { file: 'Cool Vibes', cut: [0, 165] }, aftermath: { file: 'Aftermath', cut: [0, 165] },
  layabout: { file: 'No Good Layabout', cut: [0, 165], f: 'highpass=110,lowpass=2600,lowpass=3400', mono: true },                          // a jukebox across the room
  venice: { file: 'Night in Venice', cut: [0, 165], f: 'highpass=330,highpass=250,lowpass=3000,equalizer=f=1300:t=q:w=1:g=5', mono: true },   // a kitchen radio
  swing: { file: 'Hot Swing', f: 'highpass=160,lowpass=3600,aecho=.8:.7:110|260:.32|.2' },                                          // a dance band under a station's roof
  justassoon: { file: 'Just As Soon', cut: [0, 165] }, heartbreaking: { file: 'Heartbreaking' }, covert: { file: 'Covert Affair', cut: [0, 165] }, mystery: { file: 'Comfortable Mystery', cut: [0, 165] }
};
