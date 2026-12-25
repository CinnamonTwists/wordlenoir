// Ambience beds: one per kind of place, chosen by the set's `ambience` key (content/sets.js) on every `@set`. DOM-free.
// A bed is a level (dB) and a few layers on the ambience bus (with the rain, which stays separate):
//   loop   a steady recording (files.js), with its own level, colour (lp, hp) and pan; drift makes it come and go, like wind or traffic
//   every  a sound scattered at random gaps, panned, softened by distance (lp) and sent to the room reverb (verb)
// Beds crossfade over ~1.5 s. Their scattered events are scheduled ahead on AudioContext time by AU.pump() (audio.js), so #speedN
// never changes them, and AU.quiet (a skipped scene) doesn't silence them.
import { shot, loop, pan, db } from './bank.js';

const R = (a, b) => a + Math.random() * (b - a);
const rr = x => Array.isArray(x) ? R(x[0], x[1]) : x;

// ---------- layers ----------
function steady(au, bed, o) {
  const c = au.ctx, g = c.createGain(), v = db(o.vol); let into = pan(au, bed.dry, o.pan || 0); g.gain.value = v;
  for (const [type, f] of [['lowpass', o.lp], ['highpass', o.hp]]) if (f) { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = .6; b.connect(into); into = b; }
  g.connect(into); if (o.verb) { const w = c.createGain(); w.gain.value = o.verb; g.connect(w); w.connect(bed.wet); }
  const s = loop(au, o.file, g, { at: bed.t0, rate: o.rate }); let next = bed.t0;
  return {
    stop: t => s.stop(t),
    fill(until) { if (o.drift) while (next < until) { const d = R(...o.drift); g.gain.setTargetAtTime(v * R(.45, 1.35), next, d / 3); next += d; } }
  };
}
function every(au, bed, o) {
  const c = au.ctx, node = c.createGain(); let into = node;
  if (o.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; node.connect(f); into = f; }
  into.connect(bed.dry); if (o.verb) { const w = c.createGain(); w.gain.value = o.verb; into.connect(w); w.connect(bed.wet); }
  let next = bed.t0 + (o.first !== undefined ? rr(o.first) : R(0, rr(o.gap))), n = 0; const play = typeof o.play === 'string' ? one(o.play) : o.play, on = new Set();
  return {
    stop(t) { for (const s of on) try { s.stop(t); } catch { /* already over */ } },
    fill(until) {
      while (next < until) {
        if (next > au.now() - .05) { const s = play(au, pan(au, node, o.pan === undefined ? R(-.7, .7) : rr(o.pan)), next, db(rr(o.vol)), n++); if (s) { on.add(s); s.onended = () => on.delete(s); } }
        next += rr(o.gap);
      }
    }
  };
}

// ---------- event patterns: (au, out, time, volume, count) ----------
const one = name => (au, out, at, vol) => shot(au, name, { at, vol, out, rate: R(.96, 1.04) });
const typing = (au, out, t, vol) => { let x = t; const n = Math.floor(R(6, 18)); for (let i = 0; i < n; i++) { shot(au, 'key', { at: x, vol: vol * R(.6, 1), out }); x += R(.08, .17) + (Math.random() < .15 ? R(.2, .4) : 0); } if (Math.random() < .25) shot(au, 'ding', { at: x + .1, vol: vol * .6, out }); };
const steno = (au, out, t, vol) => { let x = t; const n = Math.floor(R(3, 8)); for (let i = 0; i < n; i++) { shot(au, 'key', { at: x, vol: vol * R(.6, 1), out, rate: R(.6, .7) }); x += R(.16, .35); } };
const clock = (au, out, at, vol, n) => shot(au, 'tick', { at, out, n: 1 + n % 2, vol: vol * (n % 2 ? .8 : 1) });
const steps = (au, out, t, vol) => { const n = Math.floor(R(4, 9)), gap = R(.46, .58); for (let i = 0; i < n; i++) shot(au, 'step', { at: t + i * gap, out, vol: vol * (1 - Math.abs(i - n / 2) / n) }); };
const crows = (au, out, t, vol) => { const n = Math.floor(R(2, 5)); for (let i = 0; i < n; i++) shot(au, 'crow', { at: t + i * R(.55, .7), out, vol, rate: R(.93, 1) }); };

// ---------- the beds ----------
// Levels were set with `npm run levels -- beds` (DEVELOPMENT.md): busy rooms around −40 LUFS, quiet ones around −46, before rain.
const L = (file, vol, o) => ({ loop: { file, vol, ...o } }), E = (play, gap, vol, o) => ({ every: { play, gap, vol, ...o } });
const outside = (vol, lp = 320) => L('city', vol, { lp, drift: [4, 9] });   // the city through a wall
export const BEDS = {
  // Dash's office, and the board between scenes: a radiator, a clock, the street through the glass.
  office: { db: -11, layers: [outside(-6), E('knock', [18, 40], [-9, -4], { lp: 1800, verb: .25 }), E('car', [25, 55], -8, { lp: 500 }), E(clock, 1, -13, { pan: .35, first: 0 })] },
  board: { db: -12, layers: [outside(-6), E('knock', [25, 60], [-9, -4], { lp: 1800, verb: .25 }), E('car', [30, 70], -9, { lp: 500 })] },
  // the last suspect: the office clock comes up
  'board.last': { db: -16, layers: [outside(-8), E(clock, 1, 0, { pan: .25, first: 0, verb: .15 })] },
  // The precinct: a big room, typewriters and phones somewhere, men talking low.
  precinct: { db: -11, layers: [L('hall', 0, { lp: 1500, verb: .3 }), E(typing, [5, 14], [-10, -5], { lp: 3000, verb: .5 }), E('ring', [28, 60], -11, { lp: 2000, verb: .7, first: [6, 20] }), E('cough', [30, 70], -10, { lp: 1500, verb: .6 })] },
  // The street at night: traffic somewhere, a car going by, now and then a horn.
  street: { db: -16, layers: [L('city', 0, { lp: 1400, drift: [3, 8] }), E('car', [12, 28], [-10, -4], { first: [2, 8], lp: 2600 }), E('horn', [40, 90], -14, { lp: 1200, verb: .6 }), E('siren', [70, 150], -12, { lp: 900, verb: .6, first: [30, 80] })] },
  // The Last Word: a room full of low talk and glasses. (Its music is the jukebox, music.js.)
  bar: { db: -11.5, layers: [L('crowd', 0, { lp: 2600, verb: .2 }), L('buzz', -22, { hp: 200, pan: .4 }), E('clink', [5, 13], [-9, -4], { lp: 5000, verb: .4 }), E('cough', [40, 90], -11, { lp: 1500, verb: .5 })] },
  // The hearing room: a big hushed room, Ruth's stenotype, the clock on the wall, someone in the gallery.
  hearing: { db: -8, layers: [L('hall', -11, { lp: 900, verb: .8 }), E(steno, [4, 10], [-8, -4], { lp: 2500, verb: .5, pan: [-.3, .1] }), E(clock, 1, -13, { pan: .5, first: 0, verb: .6 }), E('cough', [25, 55], -8, { lp: 1600, verb: .8 }), E('rustle', [15, 35], -10, { lp: 4000, verb: .4 })] },
  // Dash's apartment: the icebox, a kitchen clock, pipes. (Its music is the radio, music.js.)
  apartment: { db: -15.5, layers: [L('fridge', -8, { lp: 700 }), outside(-12), E(clock, 1, -13, { pan: -.4, first: 0 }), E('knock', [20, 45], [-9, -4], { lp: 1500, verb: .3 }), E('car', [30, 70], -8, { lp: 500 })] },
  // Union Station: a huge hall, a crowd, the PA, steam from the platforms, a bell.
  station: { db: -11.5, layers: [L('hall', -2, { verb: .9 }), E(steps, [6, 14], [-10, -5], { lp: 3000, verb: .6 }), E('pa', [35, 70], -9, { lp: 2000, verb: 1.2, first: [8, 20] }), E('steam', [18, 40], -13, { lp: 3500, verb: .8 }), E('bell', [50, 110], -12, { lp: 2500, verb: 1 })] },
  // The Gazette's press room: the presses running next door, paper.
  pressroom: { db: -11.5, layers: [L('press', 0, { lp: 1300, verb: .3 }), outside(-10), E('rustle', [6, 15], -8, { verb: .3 }), E(typing, [12, 25], -8, { lp: 3000, verb: .4 })] },
  // An alley: dripping gutters, the city on the other side of the wall.
  alley: { db: -15.5, layers: [L('city', -2, { lp: 600, drift: [4, 9] }), E('drip', [.6, 2.6], [-14, -6], { verb: .7 }), E('car', [25, 50], -7, { lp: 500 }), E('siren', [80, 160], -12, { lp: 800, verb: .6, first: [30, 90] })] },
  // The morgue: refrigeration, a cold drip.
  morgue: { db: -19, layers: [L('fridge', -2, { lp: 900 }), E('drip', [3, 8], [-10, -5], { verb: .8 }), E(steps, [30, 60], -12, { lp: 2000, verb: 1 })] },
  // A phone booth on the street: the street, closer and muffled by the glass.
  phonebooth: { db: -13, layers: [L('city', 0, { lp: 450, drift: [3, 8] }), E('car', [12, 30], [-6, -2], { lp: 900, first: [3, 10] })] },
  // A rooftop: wind, the whole city below.
  rooftop: { db: -13.5, layers: [L('wind', 0, { drift: [2, 5] }), L('city', -6, { lp: 700 }), E('siren', [50, 120], -9, { lp: 1000, verb: .6, first: [15, 50] }), E('horn', [40, 80], -14, { lp: 900, verb: .8 })] },
  // The docks: water against the pilings, ropes and wood, a foghorn out in the bay, a gull that can't sleep.
  docks: { db: -9.5, layers: [L('water', 0, { lp: 2400 }), E('creak', [6, 15], [-12, -6], { lp: 1500, verb: .4 }), E('foghorn', [35, 70], -8, { verb: .8, lp: 900, first: [10, 25] }), E('gull', [40, 90], -14, { lp: 3500, verb: .6 })] },
  // A ship's gangway: the docks, closer to the water.
  gangway: { db: -6.5, layers: [L('water', 0, { lp: 3400 }), E('creak', [4, 10], [-11, -5], { lp: 1800, verb: .3 }), E('foghorn', [30, 60], -8, { verb: .8, lp: 1000, first: [8, 20] }), E('bell', [40, 80], -14, { lp: 2500, verb: .8 })] },
  // A warehouse: a big empty dark, water dripping somewhere high up, the building settling.
  warehouse: { db: -16, layers: [outside(-4, 500), E('drip', [1.5, 5], [-9, -4], { verb: 1.2 }), E('creak', [14, 32], [-13, -8], { lp: 1200, verb: 1 }), E('clang', [40, 90], -14, { lp: 1000, verb: 1.2 })] },
  // The Hall of Records: quiet, a clock, someone turning pages.
  records: { db: -12, layers: [outside(-8), E(clock, 1, -12, { pan: -.3, first: 0, verb: .5 }), E('rustle', [8, 20], -8, { lp: 5000, verb: .4 }), E(steps, [30, 70], -10, { lp: 2500, verb: .8 })] },
  // WKRN: equipment hum, a relay clicking, the studio's dead air.
  studio: { db: -17, layers: [L('fridge', -6, { lp: 420 }), L('crackle', -14, { hp: 400 }), E('switch', [6, 18], -10, { lp: 4000 })] },
  // The penitentiary: long hard halls, doors far away, a guard's steps.
  penitentiary: { db: -11, layers: [outside(-6), E('clang', [14, 32], [-13, -8], { lp: 1200, verb: 1.3 }), E(steps, [12, 28], [-9, -5], { lp: 2500, verb: 1 }), E('cough', [30, 60], -12, { lp: 1200, verb: 1 })] },
  // The ferry: the engine under the deck, water along the hull, the bell.
  ferry: { db: -14, layers: [L('engine', -2, { lp: 260 }), L('water', -5, { lp: 3000 }), E('creak', [8, 18], -10, { lp: 1500, verb: .3 }), E('bell', [30, 70], -12, { verb: .6 })] },
  // The bank vault: almost nothing. The time lock ticking.
  vault: { db: -16, layers: [outside(-8, 220), E(clock, .5, -9, { pan: .2, first: 0, verb: .3 })] },
  // ---------- interludes ----------
  hospital: { db: -16.5, layers: [L('fridge', -10, { lp: 400 }), outside(-10), E(clock, 1, -12, { pan: .4, first: 0 }), E(steps, [20, 45], -8, { lp: 2500, verb: .8 })] },
  restaurant: { db: -13, layers: [L('crowd', 0, { lp: 3500 }), E('clink', [8, 20], [-12, -7], { lp: 5000, verb: .3 })] },
  kitchen: { db: -19.5, layers: [L('fridge', -8, { lp: 600 }), outside(-10), E(clock, 1, -10, { pan: -.3, first: 0 }), E('drip', [6, 15], -8, { verb: .2 })] },
  ballpark: { db: -13.5, layers: [L('wind', 0, { lp: 1800, drift: [2, 6] }), L('city', -8, { lp: 500 }), E('creak', [18, 40], -12, { lp: 1200, verb: .8 })] },
  ruins: { db: -16, layers: [L('wind', 0, { lp: 1600, drift: [2, 5] }), E('drip', [1, 4], [-12, -6], { verb: .6 }), E('creak', [10, 25], -10, { lp: 1000, verb: .8 }), E(crows, [40, 90], -15, { lp: 2500, verb: .8, first: [15, 40] })] },
  cemetery: { db: -17, layers: [L('wind', 0, { lp: 1300, drift: [2, 6] }), E('bell', [45, 90], -12, { lp: 1500, verb: 1.2, first: [10, 30] }), E(crows, [30, 70], -14, { lp: 3000, verb: .8, first: [4, 20] })] }
};
// What a place needs, so that it can be fetched before the scene cuts there.
export const loopsOf = name => (BEDS[name]?.layers || []).filter(l => l.loop).map(l => 'loop/' + l.loop.file);

// Builds a bed at time t: everything into its own gain on the ambience bus (plus a send to the room reverb), fading in.
export function makeBed(au, spec, t, fade = 1.5) {
  const c = au.ctx, out = c.createGain(), send = c.createGain(), v = db(spec.db);   // the dry mix and the reverb send, faded together
  for (const g of [out, send]) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + fade); }
  out.connect(au.ambBus); send.connect(au.ambVerb);
  const bed = { t0: t, dry: out, wet: send }, layers = spec.layers.map(l => l.loop ? steady(au, bed, l.loop) : every(au, bed, l.every));
  return {
    fill: until => layers.forEach(l => l.fill(until)),
    stop(at, f = 1.5) {
      for (const g of [out, send]) { g.gain.cancelScheduledValues(at); g.gain.setValueAtTime(g.gain.value, at); g.gain.linearRampToValueAtTime(0, at + f); }
      layers.forEach(l => l.stop(at + f + .1));
    }
  };
}
