// The recordings: loading, and playing one from a buffer. DOM-free at import. What exists is listed in files.js (generated).
// Everything here was levelled by the builder to the same loudest moment (−20 LUFS), so a volume is one number wherever a sound is used.
import { FILES, PAD } from './files.js';
const BASE = '/assets/audio/', buffers = new Map(), busy = new Map(), last = {};

// Fetches and decodes one file ('sfx/ring-1', 'loop/crowd', 'music/docks') once. Resolves to its AudioBuffer, or null if it can't be had.
export function load(ctx, name) {
  if (buffers.has(name)) return Promise.resolve(buffers.get(name));
  if (!busy.has(name)) busy.set(name, (async () => {
    try { const r = await fetch(BASE + name + '.mp3'); if (!r.ok) throw 0; const b = await ctx.decodeAudioData(await r.arrayBuffer()); buffers.set(name, b); return b; }
    catch { return null; } finally { busy.delete(name); }   // offline, or a dropped connection: the next play tries again
  })());
  return busy.get(name);
}
export const url = name => BASE + name + '.mp3';
export const effects = () => Object.entries(FILES.sfx).flatMap(([k, n]) => Array.from({ length: n }, (_, i) => `sfx/${k}-${i + 1}`));
export const loops = () => Object.keys(FILES.loop).map(k => 'loop/' + k);
export const forget = name => buffers.delete(name);

// Plays one variant of an effect (never the same twice running) at time `at` into `out`. vol: linear · rate: speed and pitch · n: a given
// variant · from / dur: only part of it (s) · fade: how long that part takes to die away. A sound that hasn't loaded yet still plays if it
// arrives within a third of a second; after that the moment has gone. Returns the source node, or null.
export function shot(au, name, { at = au.now(), vol = 1, rate = 1, out = au.sfx, n, from = 0, dur, fade = .05, slide } = {}) {
  const N = FILES.sfx[name]; if (!N) return null;
  if (n === undefined) { do n = 1 + Math.floor(Math.random() * N); while (N > 1 && n === last[name]); last[name] = n; }
  const file = `sfx/${name}-${n}`, buf = buffers.get(file);
  if (!buf) { load(au.ctx, file).then(b => { if (b && au.now() - at < .35 && !au.quiet) shot(au, name, { at: Math.max(at, au.now()), vol, rate, out, n, from, dur, fade, slide }); }); return null; }
  const c = au.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; s.playbackRate.setValueAtTime(rate, at); if (slide) s.playbackRate.setTargetAtTime(rate * slide, at + .08, .15);
  g.gain.setValueAtTime(vol, at); s.connect(g); g.connect(out); s.start(at, from);
  if (dur) { g.gain.setValueAtTime(vol, at + dur); g.gain.linearRampToValueAtTime(0, at + dur + fade); s.stop(at + dur + fade); }
  return s;
}

// A steady sound that repeats without a seam. It starts as soon as it has loaded. Returns { stop(at) }.
export function loop(au, name, out, { at = au.now(), rate = 1 } = {}) {
  let s = null, end = null;
  const go = b => {
    if (!b || end !== null) return; s = au.ctx.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = PAD; s.loopEnd = PAD + FILES.loop[name]; s.playbackRate.value = rate;
    s.connect(out); s.start(Math.max(at, au.now()), PAD + Math.random() * FILES.loop[name]);
  };
  const b = buffers.get('loop/' + name); if (b) go(b); else load(au.ctx, 'loop/' + name).then(go);
  return { stop(t) { end = t; s?.stop(t); } };
}
export function pan(au, out, p) { const c = au.ctx, n = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); if (n.pan) n.pan.value = p; n.connect(out); return n; }
export const db = v => 10 ** (v / 20);
