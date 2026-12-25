import { SPEED, MOTION, FLASH } from '../core/timing.js';
import { $ } from '../core/dom.js';
import { RAIN } from '../fx/rain.js';

// What the game sees of the 3D world. Every location has a still picture (assets/stills) which is always put up first; when the 3D build of
// that place is ready, one WebGL canvas fades in over it. Nothing in the game ever waits for 3D, and without WebGL (or with Settings →
// 3D graphics → 3D off, or at #speed21 and up) the stills are the whole show. LIVE.status says which, and ui/view3d.js tells the player.
//   LIVE.scene(name, vars, { ms, cut })   a cutscene location     ·   LIVE.home(name, vars)   the place behind the screens and the board
//   LIVE.enter(el) / LIVE.leave()         moves the canvas into the cinema and back   ·   LIVE.prefetch(names)   builds what's coming up
const RAINING = { off: 0, window: .75, light: .5, heavy: 1 };
export const stillURL = name => new URL(`../../assets/stills/${name}.webp`, import.meta.url).href;
export const still = name => `<img class="still" src="${stillURL(name)}" alt="" draggable="false">`;

let E = null, booting = null, canvas = null, fallen = null, losses = 0, turn = 0, setting = 'auto', queue = Promise.resolve(), watch = null, stopper = 0;
let why = null, trouble = false, tries = 0, far = 0, asked = false;   // why there's no 3D; a download failed; how much has arrived; slowness reported
let want = null, home = null, away = false;   // want: what should be on screen; home: what to return to after a cutscene
const shown = new Set(), hidden = new Set();

const small = () => matchMedia('(pointer:coarse)').matches || (navigator.deviceMemory || 8) <= 4;
export const quality = () => fallen === 'still' ? 'still' : setting !== 'auto' ? setting : navigator.connection?.saveData ? 'still' : fallen || (small() ? 'low' : 'high');
const allowed = () => quality() !== 'still' && SPEED <= 20;
const tell = () => LIVE.onStatus?.();

async function boot() {
  if (E) return E;
  return booting ||= (async () => {
    const { Engine, progress } = await import('./engine.js'), q = quality(); progress(p => { if (p > far) LIVE.onProgress?.(far = p); });
    canvas = document.createElement('canvas'); canvas.id = 'live'; canvas.setAttribute('aria-hidden', 'true'); place();
    const e = new Engine(canvas, { quality: q }), gl = e.r.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info');
    // a renderer that runs on the processor would crawl
    if (setting === 'auto' && info && /swiftshader|llvmpipe|softpipe|basic render/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))) { e.dispose(); throw new Error('no graphics card'); }
    e.onLost = () => { drop(); if (++losses > 1) { fallen = 'still'; why = 'lost'; tell(); } else if (want) scene(want.name, want.vars); };
    // too slow: Auto drops to Low by itself, but turning 3D off is the player's call
    e.onSlow = () => { if (setting !== 'auto') return; if (e.low) { if (!asked) { asked = true; LIVE.onSlow?.(); } return; } fallen = 'low'; drop(); if (want) scene(want.name, want.vars); };
    e.onFrame = (k, dt) => { const r = RAINING[RAIN.name] ?? 0; k.rainAmt.value += (r - k.rainAmt.value) * Math.min(1, dt * 1.5); LIVE.onFrame?.(k, dt); };
    e.onShow = k => { k.rainAmt.value = RAINING[RAIN.name] ?? 0; LIVE.onShow?.(k); };
    watch = new ResizeObserver(() => e.size(canvas.clientWidth, canvas.clientHeight)); watch.observe(canvas);
    E = e; tune(); return e;
  })().catch(err => { console.info('3D is off:', err.message); fallen = 'still'; why = /graphics card/.test(err.message) ? 'software' : 'failed'; drop(); tell(); throw err; }).finally(() => { booting = null; });
}
function drop() { const c = canvas; if (E && !E.lost) E.dispose(); else E?.stop(); E = null; watch?.disconnect(); canvas = null; c?.remove(); on(false); }
function place() { (away ? $('.bgs') : $('#backdrop')).append(canvas); }
function tune() { if (!E) return; E.reduced = MOTION.reduced; E.calm = FLASH.reduced; E.pin = home?.name || null; if (E.cur) E.cur.calm = E.reduced || E.calm; }

function on(v) {
  if (LIVE.on === v) return; LIVE.on = RAIN.thin = v; for (const f of v ? shown : hidden) f();
}
function hide(cut) {
  if (!canvas) return; canvas.style.transition = cut ? 'none' : ''; canvas.classList.remove('on'); on(false);
  clearTimeout(stopper); stopper = setTimeout(() => { if (!LIVE.on) E?.stop(); }, 1000);
}
function reveal(ms) {
  const e = E, fresh = !LIVE.on; clearTimeout(stopper); e.size(canvas.clientWidth, canvas.clientHeight);
  if (!e.show(want.name, want.vars, fresh ? 0 : ms)) return false;
  e.start(); if (fresh) e.draw(0);
  canvas.style.transition = ms ? '' : 'none'; canvas.classList.add('on'); on(true); return true;
}
async function scene(name, vars = {}, { ms = 900, cut = false } = {}) {
  const id = ++turn; want = { name, vars };
  if (!allowed()) { hide(cut); tell(); return; }
  if (E?.ready(name) && reveal(cut ? 0 : ms)) return;
  hide(cut); tell();
  try { await (await boot()).load(name, vars); } catch {   // the still stays up. A download that failed gets a second chance.
    if (id !== turn || fallen === 'still') return; if (++tries < 3) setTimeout(() => { if (id === turn) scene(name, vars, { ms }); }, 2000 * tries); else { trouble = true; tell(); } return;
  }
  tries = 0; trouble = false; if (id === turn && allowed() && E?.ready(name)) reveal(ms); tell();
}

export const LIVE = {
  quality, on: false, onShow: null, onFrame: null, onStatus: null, onSlow: null, onProgress: null,
  // on, loading, off (the player's choice), none (fast-forward: it never comes), or why it isn't there: software, failed, lost, offline, data
  get status() { return setting === 'still' ? 'off' : SPEED > 20 ? 'none' : fallen === 'still' ? why : quality() === 'still' ? 'data' : this.on ? 'on' : trouble ? 'offline' : 'loading'; },
  retry() { fallen = null; why = null; trouble = false; tries = losses = 0; },
  get engine() { return E; }, get name() { return this.on ? E?.cur?.name : null; },
  scene,
  home(name, vars) { home = { name, vars }; tune(); if (!away) scene(name, vars); },
  enter() { away = true; if (canvas) { hide(true); place(); } if (E) E.cap = 0; },
  leave() { away = false; if (canvas) { hide(true); place(); } if (home) scene(home.name, home.vars, { cut: true }); },
  // Builds locations one after another, in the background, in the order they'll be needed.
  prefetch(names) { for (const n of names) new Image().src = stillURL(n); if (!allowed()) return; for (const n of names) queue = queue.then(async () => { if (allowed()) await (await boot()).load(n); }).catch(() => {}); },
  push() { if (E) E.pushTo = 1; },
  lightning() { if (E && !FLASH.reduced) E.flash = 1; },
  // Settings changed: apply them now, rebuilding the renderer if the quality is different.
  configure(graphics) {
    const was = quality(); setting = graphics; if (graphics !== 'auto') { fallen = null; losses = 0; } const again = !E && !LIVE.on; tune();
    if (E && quality() !== was) { drop(); } if (want && !LIVE.on && allowed() && (again || E || was !== quality())) scene(want.name, want.vars);
  },
  whenShown(f) { shown.add(f); }, whenHidden(f) { hidden.add(f); }
};
addEventListener('pointermove', e => { if (E && e.pointerType === 'mouse') { E.pointer.x = e.clientX / innerWidth * 2 - 1; E.pointer.y = 1 - e.clientY / innerHeight * 2; } }, { passive: true });
