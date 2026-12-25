// The game's sound: recordings, played with Web Audio. init() must run from a user gesture. DOM-free at import.
// The recordings are listed in files.js and cut by tools/assets/build-sounds.mjs; who made them is in CREDITS.md.
//
// Everything is reached by name, so a recording can be swapped without touching a script:
//   AU.play(name, arg)   a one-shot cue from CUES (`~sfx name` in scripts). No-op before init and while a scene is skipped (AU.quiet).
//   AU.music(mode)       the background music (music.js): a mood (calm/tense/hope/dread, set by `@mood`), a loop by name, or 'off'.
//                        The bar, apartment and station have their own calm; AU.theme (an ending) replaces calm and hope.
//   AU.amb(name)         the ambience bed (beds.js), set by `@set` from the set's `ambience` key. Rain is separate (AU.setRain).
// Buses (each under master, scaled by the Settings sliders): sfx, ui (keys, typewriter ticks; follows the sfx slider), mus, ambBus (rain + beds).
//
// Beds schedule their scattered sounds a little ahead on AudioContext time: a timer calls AU.pump() every 60 ms, which fills up to now + 0.3 s
// (1.5 s while the tab is hidden, when browsers slow timers to once a second). So #speedN never stretches them. Beds and music are exempt
// from AU.quiet, so a skipped scene keeps its room and its music.
import { SFX } from './sfx.js';
export { SFX_WAIT } from './sfx.js';
import { BEDS, makeBed, loopsOf } from './beds.js';
import { makeLoop, pickLoop, unlock } from './music.js';
import { load, loop, effects, loops, db } from './bank.js';
import { SETS } from '../content/sets.js';
export { STINGS } from './stings.js';

// Every one-shot cue by name. Scripts may use any of them with `~sfx`.
export const CUES = SFX;
// The rain, by level: which recording, and how loud (dB). Indoors it's also muffled.
export const RAINS = { off: ['rainLight', -17], window: ['rainWindow', -21.5], light: ['rainLight', -3], heavy: ['rainHeavy', -5] };

export const AU = {
  ctx: null, offline: false, on: true, quiet: false, hidden: false, bed: null, bedName: null, timer: null, mode: null, place: null, theme: null, loop: null, vol: { master: 1, music: 1, sfx: 1, ambience: 1 }, lastSting: -1e9, lastSoft: false, lastLow: null, rain: null,
  // Builds the graph. `ctx` is for tools/audio-levels.mjs, which renders through the real chain into an OfflineAudioContext.
  init(ctx) {
    if (this.ctx && !ctx) { this.ctx.resume && this.ctx.resume(); return; }
    const offline = this.offline = !!ctx;
    if (!ctx) {
      const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return;
      try { ctx = new C(); } catch (e) { return; }
    }
    const c = this.ctx = ctx;
    this.bed = null; this.bedName = null; this.loop = null; this.rain = null;
    if (offline) this.mode = this.place = this.theme = null;
    this.lastSting = -1e9; this.lastSoft = false; this.lastLow = null; this.libLast = {};
    this.master = c.createGain(); this.master.connect(c.destination);
    this.comp = c.createDynamicsCompressor(); this.comp.connect(this.master);
    for (const k of ['sfx', 'ui', 'mus', 'ambBus']) { this[k] = c.createGain(); this[k].connect(this.comp); }
    this.applyVolumes(true);
    // the room reverb that beds send their distant sounds to: a dark 2.4 s tail
    this.ambVerb = c.createConvolver(); this.ambVerb.buffer = impulse(c, 2.4, 3.2);
    const vg = c.createGain(); vg.gain.value = .5; this.ambVerb.connect(vg); vg.connect(this.ambBus);
    // the same room for distant one-shots (a gunshot, the train whistle), on the effects bus
    this.sfxVerb = c.createConvolver(); this.sfxVerb.buffer = this.ambVerb.buffer;
    const sg = c.createGain(); sg.gain.value = .5; this.sfxVerb.connect(sg); sg.connect(this.sfx);
    this.rainLP = c.createBiquadFilter(); this.rainLP.type = 'lowpass'; this.rainLP.frequency.value = 9000; this.rainLP.connect(this.ambBus);
    // music: loops play into musIn, which ducks under on-screen text, plus a send to a warm 2 s room
    this.musIn = c.createGain(); this.musIn.connect(this.mus);
    this.musVerb = c.createConvolver(); this.musVerb.buffer = impulse(c, 2, 3.5);
    const mg = c.createGain(); mg.gain.value = .4; this.musVerb.connect(mg); mg.connect(this.musIn);
    if (!offline) { unlock(this); for (const f of effects()) load(c, f); }   // the effects are small: fetch them all now, so that they're there on cue
    this.applyMusic();
    if (!offline && !this.timer) this.timer = setInterval(() => this.pump(), 60);
  },
  // Schedules every active bed up to now + ahead (s). tools/audio-levels.mjs calls it with a long horizon.
  pump(ahead = this.hidden ? 1.5 : .3) { if (this.ctx) this.bed?.fill(this.now() + ahead); },
  now() { return this.ctx ? this.ctx.currentTime : 0; },
  // Fetches what a location will sound like before the scene cuts to it.
  prefetch(sets) { if (this.ctx) for (const s of sets) for (const f of [...loopsOf(SETS[s]?.ambience), ...(SETS[s] ? ['loop/' + RAINS[SETS[s].rain]?.[0]] : [])]) load(this.ctx, f); },
  // Everything that isn't music, loaded, plus the named tracks (for tools/audio-levels.mjs, whose renders can't wait for a download).
  ready(ctx, tracks = []) { return Promise.all([...effects(), ...loops(), ...tracks.map(t => 'music/' + t)].map(f => load(ctx, f))); },

  // ---------- named cues ----------
  play(name, arg) {
    if (!this.ctx || this.quiet) return;
    const cue = CUES[name]; if (cue) cue(this, arg);
  },
  // A short piece of music, once, on the music bus.
  phrase(name, vol) { const c = this.ctx, t = this.now(); load(c, 'music/' + name).then(b => { if (!b || this.now() - t > 1.5) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.value = vol; s.connect(g); g.connect(this.mus); s.start(); }); },
  music(mode) { this.mode = mode; this.applyMusic(); },
  // An ending's theme (music.js LOOPS: finale, elegy, lasttrain, mirror) replaces calm and hope until it's cleared (null).
  setTheme(name) { this.theme = name || null; this.applyMusic(); },
  // Crossfades to the loop the mood, the place and the theme call for. The same loop keeps playing undisturbed.
  applyMusic() {
    if (!this.ctx) return;
    const name = pickLoop(this.mode, this.place, this.theme);
    if (name === (this.loop?.name ?? null)) return;
    const t = this.now();
    this.loop?.stop(t, 2.5);
    this.loop = name ? makeLoop(this, name, this.musIn, t + .05, 2) : null;
    if (this.hidden && this.loop && this.ctx.state === 'suspended') this.loop.pause();
  },
  // Music dips about 3.5 dB while dialogue or narration is on screen.
  duck(on) { if (this.ctx) this.musIn.gain.setTargetAtTime(on ? .67 : 1, this.now(), on ? .25 : .8); },
  // The key the music is in (0 = C, or null), so a title card's piano note can agree with it.
  keyNow() { return this.loop?.key ?? null; },
  amb(name) {
    if (!this.ctx) return;
    if (!BEDS[name]) name = null;
    if (name === this.bedName) return;
    const t = this.now(); this.bedName = this.place = name;
    this.bed?.stop(t); this.bed = name ? makeBed(this, BEDS[name], t) : null;
    this.pump(); this.applyMusic();
  },
  // The rain crossfades between recordings; the same one only changes its level.
  setRain(level, indoor) {
    if (!this.ctx) return;
    const c = this.ctx, t = this.now(), [file, v] = RAINS[level] || RAINS.off;
    if (this.rain?.file !== file) {
      const old = this.rain; if (old) { old.g.gain.setTargetAtTime(0, t, .6); old.s.stop(t + 4); }
      const g = c.createGain(); g.gain.value = 0; g.connect(this.rainLP); this.rain = { file, g, s: loop(this, file, g) };
    }
    this.rain.g.gain.setTargetAtTime(db(v), t, .8);
    this.rainLP.frequency.setTargetAtTime(indoor ? 900 : 9000, t, .5);
  },

  // ---------- settings ----------
  toggle() { return this.setVolumes({ on: !this.on }); },
  // Settings → bus gains. v: { master, music, sfx, ambience } (0–1) and/or { on }. Safe before init (applied on init). Returns `on`.
  setVolumes(v) { if ('on' in v) this.on = !!v.on; for (const k of Object.keys(this.vol)) if (k in v) this.vol[k] = Math.max(0, Math.min(1, +v[k] || 0)); this.applyVolumes(); return this.on; },
  applyVolumes(now) {
    if (!this.ctx) return; const t = this.now(), V = this.vol;
    const set = (node, g) => now ? (node.gain.value = g) : node.gain.setTargetAtTime(g, t, .05);
    set(this.master, this.on ? .85 * V.master : 0); set(this.sfx, .8 * V.sfx); set(this.ui, .8 * V.sfx); set(this.mus, .55 * V.music); set(this.ambBus, V.ambience);
  },
  // Settings → "Mute when the tab is hidden": suspends the whole context, and the music's players, while the page isn't visible.
  setHidden(hidden, mute) { this.hidden = hidden; if (!this.ctx) return; if (hidden && mute) { this.ctx.suspend(); this.loop?.pause(); } else { this.ctx.resume(); this.loop?.resume(); } }
};

// A stereo reverb impulse: decaying noise that darkens as it fades.
function impulse(c, secs, decay) {
  const n = Math.floor(c.sampleRate * secs), b = c.createBuffer(2, n, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch); let lp = 0;
    for (let i = 0; i < n; i++) { const k = i / n, a = .15 + .8 * k; lp = lp * a + (Math.random() * 2 - 1) * (1 - a); d[i] = lp * Math.pow(1 - k, decay) * (1 + k * 2); }
  }
  return b;
}
