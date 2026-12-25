// The music: recordings by Kevin MacLeod, streamed. DOM-free at import. A loop is one or more tracks (files.js) and a level (dB).
// A track plays to its end, there's a breath, and the next one starts: these are performances with endings, not loops of bars. Where a track
// was left is remembered, so a mood that comes back carries on from there and doesn't start its tune again.
import { FILES } from './files.js';
import { load, url, db } from './bank.js';

export const LOOPS = {
  calm: { tracks: ['guy', 'walking', 'dames', 'hardboiled'], db: -5 },
  tense: { tracks: ['bass'], db: -6 },
  hope: { tracks: ['vibes'], db: -5 },
  dread: { tracks: ['aftermath'], db: -5 },
  title: { tracks: ['docks'], db: -5, from: 10.9 },        // the first time, straight in at the saxophone
  jukebox: { tracks: ['layabout'], db: -10, room: .15 },
  radio: { tracks: ['venice'], db: -10 },
  bigband: { tracks: ['swing'], db: -8, room: .5 },
  // ending themes
  finale: { tracks: ['justassoon'], db: -4 }, elegy: { tracks: ['heartbreaking'], db: -5 }, lasttrain: { tracks: ['covert'], db: -5 }, mirror: { tracks: ['mystery'], db: -6 }
};

// Which loop plays for a mood: an ending theme replaces calm and hope; the bar, the apartment and the station have their own calm.
export const MOODS = ['calm', 'tense', 'hope', 'dread'];
const PLACE = { bar: 'jukebox', apartment: 'radio', station: 'bigband' };
export function pickLoop(mode, place, theme) {
  if (mode === 'off' || !mode) return null;
  if (!MOODS.includes(mode)) return LOOPS[mode] ? mode : null;   // a loop by name (~music jukebox)
  if (theme && (mode === 'calm' || mode === 'hope')) return theme;
  if (mode === 'calm' && PLACE[place]) return PLACE[place];
  return mode;
}

// ---------- players ----------
// Tracks stream through <audio> elements, reused, so that a phone never holds minutes of decoded sound. iOS lets an element play later only
// if it first played inside a tap: AU.init() (a tap) calls unlock().
const SILENCE = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQIAAACAgA==';
const free = []; let owner = null;
function player(au) {
  if (owner !== au.ctx) { owner = au.ctx; free.length = 0; }
  if (free.length) return free.pop();
  const el = new Audio(); el.preload = 'auto'; el.dataset.music = ''; const node = au.ctx.createMediaElementSource(el); return { el, node };
}
export function unlock(au) { const ps = Array.from({ length: 3 }, () => player(au)); for (const p of ps) { p.el.src = SILENCE; p.el.play().then(() => p.el.pause(), () => {}); free.push(p); } }

const place = {}, turn = {};   // where each track was left (s) · which track of a loop is next
const GAP = 1.6;

// Starts a loop at time t (fading in), into `dest`. Returns { name, stop(at, fade), pause(), resume(), key }.
export function makeLoop(au, name, dest, t, fade = 2) {
  const L = LOOPS[name], c = au.ctx, out = c.createGain(), V = db(L.db); let p = null, track, over = false, paused = false, timer = 0;
  out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(V, t + fade); out.connect(dest);
  if (L.room) { const s = c.createGain(); s.gain.value = L.room; out.connect(s); s.connect(au.musVerb); }
  turn[name] ??= Math.floor(Math.random() * L.tracks.length);
  const start = () => {
    if (over) return; track = L.tracks[turn[name] % L.tracks.length]; const at = place[track] ?? L.from ?? 0;
    if (au.offline) { load(c, 'music/' + track).then(b => { if (!b) return; const s = c.createBufferSource(); s.buffer = b; s.connect(out); s.start(t, 20); }); return; }   // tools/audio-levels.mjs
    p ||= player(au); const el = p.el; p.node.connect(out); el.onended = next; el.onloadedmetadata = () => { if (at && at < el.duration - 8) el.currentTime = at; }; el.src = url('music/' + track);
    if (!paused) el.play().catch(() => {});   // not loaded, or the browser won't yet: the game goes on without it
  };
  const next = () => { delete place[track]; place[track] = 0; turn[name]++; timer = setTimeout(start, GAP * 1000); };
  start();
  return {
    name, get key() { return FILES.music[track].key; }, get track() { return track; },
    pause() { paused = true; p?.el.pause(); }, resume() { paused = false; if (!over) p?.el.play().catch(() => {}); },
    stop(at, f = 2.5) {
      if (over) return; over = true; clearTimeout(timer);
      out.gain.cancelScheduledValues(at); out.gain.setValueAtTime(out.gain.value, at); out.gain.linearRampToValueAtTime(0, at + f);
      if (!p) return; const el = p.el; if (el.duration && !el.ended) place[track] = el.currentTime;
      setTimeout(() => { el.onended = el.onloadedmetadata = null; el.pause(); p.node.disconnect(); out.disconnect(); if (owner === c) free.push(p); }, f * 1000 + 100);
    }
  };
}
