// One-shot sound effects, each a function (au, arg) → void. DOM-free.
// They are reached only through AU.play(name), which no-ops before init and while a scene is skipped (AU.quiet).
// Scripts play them by name with `~sfx name`; `npm run check` validates the name against CUES in audio.js.
import { shot, db } from './bank.js';
import { sting, versusHit } from './stings.js';

const R = (a, b) => a + Math.random() * (b - a);
// How loud each cue is (dB). The recordings are all levelled alike, so this table is the mix. Set with `npm run levels -- sfx`.
export const LEVEL = { tick: -19, key: -14, type: -18.5, flip0: -9, flip1: -10, flip2: -8, thud: -3, boom: 5, heart: 0, stamp: -3, paper: -20, ding: -13, typing: -13, rustle: -14, ring: -11, hangup: -9, pickup: -12, dial: -14,
  whistle: -2, siren: -10, thunder: 0, telegraph: -16, foghorn: -8, bell: -9, gull: -7, car: -8, horn: -8, steps: -14, door: -15, slam: -6, match: -6.5, lighter: -14, clink: -7, pour: -14, cuffs: -11, gunshot: -6, switch: -12.5, drawer: -13,
  crow: -12, card: -1.5, lament: -1.5, riff: -6 };
const V = k => db(LEVEL[k]);
// Somewhere off: a lowpass (lp Hz) into the sfx bus, plus a send (wet) to the shared room reverb. Returns the input.
function far(au, lp, wet) {
  const c = au.ctx, f = c.createBiquadFilter(), s = c.createGain(); f.type = 'lowpass'; f.frequency.value = lp; f.connect(au.sfx);
  s.gain.value = wet; f.connect(s); s.connect(au.sfxVerb); return f;
}
const near = (k, o) => au => shot(au, k, { vol: V(k), ...o });
const away = (k, lp, wet) => au => shot(au, k, { vol: V(k), out: far(au, lp, wet) });
const semi = n => 2 ** (n / 12);

// How long `~sfx name` holds the script (ms at speed 1) so the next line doesn't talk over it. Default 400.
export const SFX_WAIT = { ring: 2600, hangup: 900, whistle: 1600, telegraph: 1500, typing: 1900, steps: 2400, door: 1800, slam: 600, match: 900,
  lighter: 1400, pour: 1700, car: 2600, gunshot: 1000, cuffs: 900, rustle: 700, siren: 2200, foghorn: 2000, dial: 1900, pickup: 600, drawer: 900 };

export const SFX = {
  // ---------- interface ----------
  tick: au => shot(au, 'key', { vol: V('tick') * R(.7, 1.1), rate: R(1.05, 1.3), out: au.ui, dur: .05, fade: .03 }),   // the blip under typed dialogue
  key: au => shot(au, 'key', { vol: V('key'), rate: R(.8, .95), out: au.ui }),
  // tile reveal: a gray thunk / a yellow fourth / a green major chord on the vibraphone (the recording is a B)
  flip: (au, v) => {
    const t = au.now(), vib = (n, d, g) => shot(au, 'vib', { at: t + d, vol: V('flip' + v) * g, rate: semi(n), dur: .9, fade: .5 });
    if (v === 0) shot(au, 'tile', { vol: V('flip0') }); else if (v === 1) { vib(-4, 0, 1); vib(3, .03, .5); } else { vib(1, 0, 1); vib(5, .06, .9); vib(8, .12, .9); }
  },
  // ---------- impacts ----------
  thud: near('thud'), boom: near('boom'), heart: near('heart'), stamp: near('stamp'),
  sting: (au, name) => sting(au, name), versus: au => versusHit(au), versusHit: au => versusHit(au),
  // ---------- paper and the typewriter ----------
  paper: near('paper'),                                               // a sheet goes into the typewriter
  type: au => shot(au, 'key', { vol: V('type'), out: au.ui }),        // one typewriter key (~paper types with these)
  ding: near('ding'), typing: near('typing'),
  rustle: near('rustle'), drawer: near('drawer'), switch: near('switch'),
  // ---------- the telephone ----------
  ring: near('ring'), hangup: near('hangup'), pickup: near('pickup'), dial: near('dial'),
  // ---------- the world ----------
  whistle: away('whistle', 3600, .5), siren: near('siren'), thunder: near('thunder'), foghorn: away('foghorn', 1400, .5), bell: away('bell', 4500, .5),
  gull: away('gull', 4500, .4), car: near('car'), horn: away('horn', 2600, .4), gunshot: away('gunshot', 2400, .9), crow: away('crow', 4000, .6),
  // a telegraph sounder is two clicks to a letter's mark, down and up: a relay's, in Morse
  telegraph: au => { let t = au.now(); for (const d of '.-..-.--.-...-') { const len = d === '.' ? .055 : .16; shot(au, 'switch', { at: t, n: 1, vol: V('telegraph'), rate: 1.7, dur: .04, fade: .03 }); shot(au, 'switch', { at: t + len, n: 2, vol: V('telegraph') * .6, rate: 2, dur: .03, fade: .03 }); t += len + .065; } },
  steps: au => { const t = au.now(), n = 6; for (let i = 0; i < n; i++) shot(au, 'step', { at: t + i * .47 + R(-.02, .02), vol: V('steps') * (.4 + .75 * i / n), rate: R(.94, 1.04) }); },   // coming closer
  door: away('door', 6000, .3), slam: away('slam', 6000, .4), match: near('match'), lighter: near('lighter'), clink: near('clink'), pour: near('pour'),
  cuffs: near('cuffs'),                                               // handcuffs closing (every win)
  // ---------- music cues (one-shot phrases on the music bus) ----------
  // a title card's single low piano note: the keynote of the music that's on (the recording is a G2)
  card: au => { const k = au.keyNow?.() ?? 7; shot(au, 'piano', { vol: V('card'), rate: semi((k - 7 + 18) % 12 - 6), out: au.mus }); },
  lament: au => shot(au, 'lament', { vol: V('lament'), out: au.mus }),   // a lost case: four notes falling
  riff: au => au.phrase('riff', V('riff'))                               // a win: a phrase of the title track
};
