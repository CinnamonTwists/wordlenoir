import { SPEED, sleep } from '../core/timing.js';
import { $ } from '../core/dom.js';
import { AU } from '../audio/audio.js';
import { LIVE } from './live.js';

// Runs the camera in Dash's office (sets/hub.js), which is the main menu, the room behind the board, and where the Settings, Dossier and
// Chapter screens happen. The menu's buttons are the real ones from index.html: here they're pinned to the things they belong to, so the
// keyboard, touch and screen readers work exactly as they do on the flat menu, which takes over wherever there's no 3D.
//   HUB.go('menu' | 'board' | <menu button id>)   where the camera should be   ·   HUB.use(id)   reach for something: resolves when it's been done
//   HUB.board(g)   g guesses used: the lens creeps in on the desk   ·   HUB.mug(i)   which face on the corkboard to look at
const LEAN = .18;   // how far a hover leans in. Much more and the object slides out from under the mouse.
const SOUND = { mContinue: 'rustle', mNewGame: 'pickup', mRandom: 'typing', mChapters: 'drawer', mDossier: 'rustle', mSettings: 'switch' };
// where the panel goes, so the thing you came for stays in view next to it
const SIDE = { mSettings: 'left', mDossier: 'right', mChapters: 'right' };
const html = document.documentElement, menu = $('#menu');

let kit = null, view = 'menu', over = null, busy = false, guesses = 0, face = 0, cam = null, shift = { x: 0, y: 0 }, open = {}, toys = {}, snap = true;
const live = () => LIVE.on && !!kit && LIVE.engine?.cur === kit;
const items = () => kit?.items || {};
const tall = E => E.w / E.h < .9;

// ---------- where the lens wants to be ----------
function base(E) {
  if (view === 'board') { const p = Math.min(guesses, 6) / 6; return { from: [.0 + .1 * p, 1.62 - .1 * p, 2.2 - .75 * p], at: [.0 - .02 * p, 1.16 - .2 * p, -1.2 + .7 * p], fov: 48 - 5 * p }; }
  if (view === 'menu') return tall(E) ? { from: [-.05, 1.66, 2.35], at: [-.1, 1.12, -.6], fov: 48, hw: .40 } : { from: [-.05, 1.66, 2.3], at: [.05, 1.17, -1.2], fov: 48 };
  if (view === 'mDossier') { const m = kit.mugs[face].position, b = items().mDossier.pick.position; return { from: [b.x + m.x * .8 + .12, b.y + m.y * .6, b.z + 1.15], at: [b.x + m.x * .9, b.y + m.y * .8, b.z], fov: 44, hw: .34 }; }
  return { ...items()[view].cam, hw: .36 };
}
const T3 = () => kit.T;
function pose(v, dt, E) {
  const b = base(E), T = T3(), lean = over && view === 'menu' && !busy && !E.reduced ? items()[over]?.cam : null, w = LEAN;
  const from = new T.Vector3(...b.from), at = new T.Vector3(...b.at); let fov = b.fov;
  if (lean) { from.lerp(new T.Vector3(...lean.from), w); at.lerp(new T.Vector3(...lean.at), w); fov += (lean.fov - fov) * w * .5; }
  // a tall screen: the picture goes in the upper part, and the lens opens until the width that matters fits
  const a = E.w / E.h; if (a < 1.5) { const need = b.hw || .62, full = Math.tan(fov * Math.PI / 360) * 1.6; fov = Math.min(92, 2 * Math.atan(Math.max(Math.min(full, a < .9 ? need : full * .8) / a, Math.tan(fov * Math.PI / 360))) * 180 / Math.PI); }
  const side = SIDE[view], wide = E.w > 900 && a > 1.1, sx = side && wide ? (side === 'left' ? -.2 : .2) : 0, sy = tall(E) && view !== 'board' ? (view === 'menu' ? .19 : .24) : 0;
  const s = snap ? 1 : 1 - Math.exp(-dt * (busy ? 5.5 : lean ? 3.2 : 3.8)); snap = false;
  if (!cam) cam = { from: from.clone(), at: at.clone(), fov };
  cam.from.lerp(from, s); cam.at.lerp(at, s); cam.fov += (fov - cam.fov) * s; shift.x += (sx - shift.x) * s; shift.y += (sy - shift.y) * s;
  const near = cam.from.distanceTo(cam.at) * (E.reduced ? 0 : .02), t = kit.time.value, d = E.reduced ? 0 : 1;
  v.position.set(cam.from.x + E.pointer.sx * near + Math.sin(t * .11) * .02 * d, cam.from.y - E.pointer.sy * near * .6 + Math.sin(t * .17) * .008 * d, cam.from.z); v.lookAt(cam.at); v.userData.fov = cam.fov;
  if (Math.abs(shift.x) + Math.abs(shift.y) > .001) v.setViewOffset(E.w, E.h, shift.x * E.w, shift.y * E.h, E.w, E.h); else v.clearViewOffset();
}

// ---------- every frame ----------
const glow = { v: null };
function frame(k, dt) {
  if (k !== kit) return; const E = LIVE.engine, I = items(), t = k.time.value;
  // whatever is being used opens; everything else closes
  for (const id in I) { const to = (busy ? over : view) === id ? 1 : 0, o = open[id] || 0, n = E.reduced ? to : o + Math.sign(to - o) * Math.min(Math.abs(to - o), dt / .7); if (n !== o || open[id] == null) { open[id] = n; I[id].act(n); } }
  if (I.mNewGame.buzz && over === 'mNewGame' && !busy && !k.calm && (t % 2.4) < .9) I.mNewGame.buzz(t);
  // a pool of light on the thing under the mouse
  const f = k.follow, on = view === 'menu' ? over && I[over] : view === 'mChapters' && I[view]; if (f) { f.intensity += ((on ? (view === 'menu' ? 16 : 30) : 0) - f.intensity) * Math.min(1, dt * 5); if (on) { glow.v ||= on.at.clone(); glow.v.lerp(on.at, Math.min(1, dt * 7)); f.target.position.copy(glow.v); f.position.set(glow.v.x * .7, 2.9, glow.v.z + 1.3); } }
  for (const id in toys) toys[id]?.(t, dt);
  if (html.classList.contains('hub') && !menu.hidden && !tall(E)) for (const id in I) { const p = E.project(I[id].at), b = $('#' + id); b.style.left = p.x.toFixed(1) + 'px'; b.style.top = p.y.toFixed(1) + 'px'; }
}

// ---------- the world tells us ----------
LIVE.onShow = k => { if (k.name !== 'hub') { kit = null; light(true); requestAnimationFrame(layout); return; } if (kit !== k) { kit = k; open = {}; toys = {}; } k.pose = pose; snap = true; cam = null; over = null; light(true); requestAnimationFrame(layout); };
LIVE.onFrame = frame;
const light = now => { const E = LIVE.engine; if (!E) return; E.gainTo = kit && view === 'board' ? .42 : 1; if (now) E.gain = E.gainTo; };
const layout = () => { const v = live(); html.classList.toggle('hub', v); if (!v) { for (const b of menu.querySelectorAll('.item')) b.style.left = b.style.top = ''; point(null); } HUB.onLayout?.(); };
LIVE.whenShown(() => requestAnimationFrame(layout)); LIVE.whenHidden(layout);

// ---------- the mouse ----------
let label = null;
function point(id) { if (over === id || busy) return; over = id; label?.classList.remove('hot'); label = id && $('#' + id); label?.classList.add('hot'); }
const enabled = id => id && !$('#' + id)?.disabled;
function under(e) {
  const E = LIVE.engine; if (!live()) return null; const r = E.canvas.getBoundingClientRect();
  return E.pick((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2, [...Object.values(items()).map(i => i.pick), ...Object.values(kit.toys)])?.id || null;
}
let moved = 0;
menu.addEventListener('pointermove', e => {
  if (!live() || busy || e.pointerType !== 'mouse') return; const now = performance.now(); if (now - moved < 40) return; moved = now;
  const b = e.target.closest?.('.item'), id = b ? b.id : e.target.closest?.('button') ? null : under(e), toy = id?.startsWith('toy:');
  menu.style.cursor = toy || enabled(id) ? 'pointer' : ''; point(toy ? null : id);
});
menu.addEventListener('pointerleave', () => point(null));
menu.addEventListener('click', e => { if (!live() || busy || e.target.closest('button,a')) return; const id = under(e); if (id?.startsWith('toy:')) toy(id.slice(4)); else if (enabled(id)) $('#' + id).click(); });
menu.addEventListener('focusin', e => { const b = e.target.closest('.item'); if (b?.matches(':focus-visible')) point(b.id); });
menu.addEventListener('focusout', () => { if (!menu.matches(':hover')) point(null); });
// a face on the corkboard turns the dossier to its page
$('#dossier').addEventListener('click', e => { if (!live() || e.target.closest('.folder')) return; const E = LIVE.engine, r = E.canvas.getBoundingClientRect(), i = E.pickAny((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2, kit.mugs)?.userData.mug; if (i != null) HUB.onMug?.(i); });

// ---------- things that are only there because he is ----------
let dark = false;
function toy(id) {
  const g = kit.toys[id];
  if (id === 'lamp') { dark = !dark; AU.play('switch'); const { shade, inner } = g.userData.parts; for (const l of [...kit.lamp, kit.ceiling]) { l.userData.full ??= l.intensity; l.intensity = l.userData.full * (dark ? 0 : 1); } shade.emissiveIntensity = dark ? 0 : .75; g.userData.lit ??= inner.color.clone(); inner.color.copy(g.userData.lit).multiplyScalar(dark ? .02 : 1); }
  else if (id === 'fan') { const was = g.userData.go; g.userData.go = !was; AU.play('switch'); g.userData.y ??= g.rotation.y; toys.fan ||= (t, dt) => { g.userData.a = (g.userData.a || 0) + (g.userData.go ? dt : 0); g.rotation.y = g.userData.y + Math.sin(g.userData.a * .9) * .5; }; }
  else { AU.play({ glass: 'clink', bottle: 'pour', hat: 'rustle', clock: 'bell' }[id] || 'tick'); if (LIVE.engine.reduced) return; const y = g.userData.y0 ??= g.position.y, r = g.rotation.z; let a = 0; toys[id] = (t, dt) => { a += dt / .5; const s = Math.max(0, 1 - a); g.position.y = y + Math.abs(Math.sin(a * 6.3)) * s * .035; g.rotation.z = r + Math.sin(a * 14) * s * .05; if (a >= 1) { g.position.y = y; g.rotation.z = r; toys[id] = null; } }; }
}

let turn = 0;
const at = v => { view = v; html.dataset.at = v; };
export const HUB = {
  get live() { return live(); }, get busy() { return busy; }, onMug: null, onLayout: null,
  go(v) {
    turn++; busy = false; menu.classList.remove('using'); point(null); const E = LIVE.engine;
    if (E) E.cap = v === 'board' ? 30 : 0; if (view === v) return; if (live() && E.reduced) { E.dissolve(.35); snap = true; } at(v); light();
  },
  board(g) { guesses = g; },
  mug(i) { face = i; if (live() && LIVE.engine.reduced && view === 'mDossier') { LIVE.engine.dissolve(.3); snap = true; } },
  // Leans all the way in and does the thing (opens the file, lifts the receiver…). Resolves to a turn number, or 0 if the player is already
  // on the way somewhere. At once when there's no 3D.
  async use(id) {
    if (busy) return 0; const n = ++turn; if (!live() || SPEED > 20) return n;
    point(id); busy = true; menu.classList.add('using'); AU.play(SOUND[id]); if (LIVE.engine.reduced) { LIVE.engine.dissolve(.3); snap = true; } at(id);
    await sleep(760); return n;
  },
  done(n) { if (n === turn) this.go('menu'); }
};
at('menu');
