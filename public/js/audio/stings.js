// Stings: low brass hits for cut-ins, and the sting library. DOM-free. Scripts play any of them with `~sting name`.
// play: [recording, level dB, options for shot()] layered together. lp: a lowpass over the lot. lib: a library sting (see below).
import { shot, db } from './bank.js';
export const STINGS = {
  brass:  { play: [['brassLow', -7]], lp: 1800 },
  minor:  { play: [['brassDark', -6]], lp: 1400 },
  sag:    { play: [['brassSag', -8, { slide: .9439 }]], lp: 1600 },                     // sinks a half-step
  soft:   { play: [['brassDark', -13]], lp: 420 },                                      // cooldown repeat
  versus: { play: [['drums', -4], ['brassLow', -9, { rate: .75 }]], lp: 3200 },         // basses and timpani, its own hit
  // the library. These don't go soft on a repeat: inside the cooldown they simply don't play.
  word:   { play: [['swell', -10]], lp: 900, lib: 20 },                                 // the Editor: tremolo strings a half-step apart, swelling in under his voice
  hope:   { play: [['warm', -11]], lp: 5000, lib: 8 },                                  // a warm vibraphone chord (CASE CLOSED)
  stamp:  { play: [['brassShort', -8]], lp: 1500, lib: 8 }                              // a short dark hit (COLD CASE, SUSPENDED)
};
const LOW = ['brass', 'minor', 'sag'];
const COOLDOWN = 8;   // s of AudioContext time: a sting this soon after another plays `soft`, and a third plays nothing

// Cut-in sting. `name` picks a STINGS variant (e.g. from CAST[key].sting); otherwise a random low one, never the same twice running.
// A library sting (`lib`) plays only if no sting has sounded within the cooldown and it hasn't played itself within `lib` seconds
// (the Editor's comes in whenever he starts talking, so it's held to once every 20 s); it counts toward the cut-in cooldown.
export function sting(au, name) {
  const t = au.now(), recent = t - au.lastSting < COOLDOWN, L = STINGS[name]?.lib;
  if (name === 'versus') return versusHit(au);
  if (L) {
    au.libLast ??= {};
    if (recent || t - (au.libLast[name] ?? -1e9) < L) return;
    au.libLast[name] = au.lastSting = t; au.lastSoft = false;
    return hit(au, STINGS[name]);
  }
  if (recent && au.lastSoft) return;
  if (!recent && !STINGS[name]) { const opts = LOW.filter(k => k !== au.lastLow); name = opts[Math.floor(Math.random() * opts.length)]; }
  if (!recent && LOW.includes(name)) au.lastLow = name;
  au.lastSting = t; au.lastSoft = recent;
  hit(au, STINGS[recent ? 'soft' : name]);
}
// The versus screen's heavier hit. Always plays, and restarts the cooldown so a cut-in right after it comes in soft.
export function versusHit(au) { au.lastSting = au.now(); au.lastSoft = false; hit(au, STINGS.versus); }

function hit(au, v) {
  const c = au.ctx, f = c.createBiquadFilter(), s = c.createGain(); f.type = 'lowpass'; f.Q.value = .5; f.frequency.value = v.lp; f.connect(au.sfx);
  s.gain.value = .5; f.connect(s); s.connect(au.sfxVerb);   // the hits are short and dry: the room gives them a tail
  for (const [name, level, o] of v.play) shot(au, name, { vol: db(level), out: f, ...o });
}
