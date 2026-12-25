import * as T from '../../vendor/three.js';
import { Kit } from './kit.js';
import { track, trim, halve } from './assets.js';
import { BUILDERS } from './sets/index.js';

// The renderer behind every location: one WebGL canvas, moved between the backdrop and the cinema. It knows nothing about the game;
// three/live.js drives it. A location is built once by its set file, kept while it's recent, and thrown away after.
//   show(name, vars, { fade })  cross-fades to a location (it must have been load()ed)   ·   load(name)  builds one in the background
const KEEP = { high: 4, low: 2 };   // how many built locations stay in memory, besides the pinned one (the room behind the game)

// Tells f how much of what's been asked for has arrived (0 to 1).
export const progress = f => { T.DefaultLoadingManager.onProgress = (url, done, total) => f(done / total); };

export class Engine {
  constructor(canvas, { quality = 'high' } = {}) {
    this.canvas = canvas; this.low = quality === 'low'; this.sets = new Map(); this.cur = null; this.on = false; this.fade = 0; this.fadeLen = 1; this.pointer = { x: 0, y: 0, sx: 0, sy: 0 }; this.reduced = false; this.push = 0; this.pushTo = 0; this.stamp = 0; this.gain = this.gainTo = 1; this.flash = 0; this.cap = 0; this.pin = null; halve(this.low);
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false });
    r.toneMapping = T.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.info.autoReset = true;
    this.env = this.makeEnv();
    const rt = new T.WebGLRenderTarget(8, 8, { type: T.HalfFloatType, samples: this.low ? 0 : 4 });
    this.comp = new T.EffectComposer(r, rt); this.pass = new T.RenderPass(new T.Scene(), new T.PerspectiveCamera()); this.bloom = new T.UnrealBloomPass(new T.Vector2(8, 8), .5, .5, .85); this.out = new T.OutputPass();
    this.comp.addPass(this.pass); this.comp.addPass(this.bloom); this.comp.addPass(this.out);
    // the last frame of the outgoing location, laid over the new one while it fades
    this.hold = null; this.fadeMat = new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { m: { value: null }, a: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform sampler2D m;uniform float a;varying vec2 u;void main(){gl_FragColor=vec4(texture2D(m,u).rgb,a);}' });
    this.fadeScene = new T.Scene(); this.fadeScene.add(Object.assign(new T.Mesh(new T.PlaneGeometry(2, 2), this.fadeMat), { frustumCulled: false })); this.fadeCam = new T.Camera();
    this.mirrorCam = new T.PerspectiveCamera(); this.slow = 0; this.tired = 0; this.scale = 1;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.stop(); this.lost = true; this.onLost?.(); });
  }
  makeEnv() {   // a dark room with two lit panels: enough for metal and glass to have something to reflect
    const s = new T.Scene(), add = (c, k, w, h, x, y, z) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    s.background = new T.Color(0x0b0d13); add(0xffd9a0, 9, 2, 1, 2, 4, 2); add(0x8fa8d8, 7, 1.4, 3, -5, 1.5, -1); add(0xffffff, 3, 6, .4, 0, 1, -6); add(0x40485c, 1, 12, 12, 0, 8, 0);
    const p = new T.PMREMGenerator(this.r), t = p.fromScene(s, .03).texture; p.dispose(); return t;
  }
  size(w, h) {
    if (!w || !h) return; const cap = this.low ? 0.95e6 : 2.6e6, d = Math.min(devicePixelRatio || 1, this.low ? 1 : 1.5, Math.sqrt(cap / (w * h))) * this.scale;
    if (this.w === w && this.h === h && this.d === d) return; this.w = w; this.h = h; this.d = d;
    this.r.setPixelRatio(d); this.r.setSize(w, h, false); this.comp.setPixelRatio(d); this.comp.setSize(w, h); this.bloom.setSize(w * d / 2, h * d / 2);
    this.hold?.dispose(); this.hold = null; this.fade = 0;
  }
  // Builds a location (once). Resolves to its Kit, compiled and with textures on the card, so showing it doesn't hitch.
  load(name, vars) {
    let e = this.sets.get(name); if (e) { e.used = ++this.stamp; return e.p; }
    e = { used: ++this.stamp, keys: new Set() }; this.sets.set(name, e);
    e.p = (async () => {
      const build = await BUILDERS[name](), k = new Kit({ low: this.low, vars });
      track(e.keys); try { build(k); } finally { track(null); }
      k.name = name; k.root.environment = this.env; k.root.environmentIntensity = k.envI ?? .22; await k.ready();
      k.view = new T.PerspectiveCamera(k.cam.fov, 1.78, .05, 400); this.aim(k, 0);
      await this.compile(k);
      const seen = new Set(); k.root.traverse(o => { for (const m of [].concat(o.material || [])) for (const q in m) if (m[q]?.isTexture) seen.add(m[q]); });
      let n = 0; for (const t of seen) { if (this.lost) break; this.r.initTexture(t); if (++n % 4 === 0) await new Promise(r => setTimeout(r)); }
      e.k = k; this.evict(); return k;
    })().catch(err => { this.sets.delete(name); throw err; });
    return e.p;
  }
  // Prepares the shaders in the background. A shader depends on what it draws into, so this must match draw(): the composer's buffer, and the
  // clipped pass for a floor's reflection. Prepared for the screen instead, they'd all be built again on the first frame, freezing the page for seconds.
  async compile(k) {
    const r = this.r, into = (rt, planes) => { const was = r.getRenderTarget(), cl = r.clippingPlanes; r.setRenderTarget(rt); r.clippingPlanes = planes; try { return r.compileAsync(k.root, k.view); } finally { r.setRenderTarget(was); r.clippingPlanes = cl; } };
    await into(this.comp.renderTarget1, []); if (k.mirror && !this.low && !this.lost) await into(k.mirror.rt, [new T.Plane(new T.Vector3(0, 1, 0), 0)]);
  }
  ready(name) { return this.sets.get(name)?.k || null; }
  evict() {
    const done = [...this.sets].filter(([n, e]) => e.k && e.k !== this.cur && n !== this.pin).sort((a, b) => b[1].used - a[1].used); let cut = false;
    for (const [n, e] of done.slice(KEEP[this.low ? 'low' : 'high'] - 1)) { e.k.dispose(); this.sets.delete(n); cut = true; }
    if (cut && [...this.sets.values()].every(e => e.k)) { const used = new Set(); for (const e of this.sets.values()) for (const k of e.keys) used.add(k); trim(used); }
  }
  // Cross-fades to a loaded location over `ms` (0 cuts).
  show(name, vars, ms = 900) {
    const k = this.ready(name); if (!k) return false; this.sets.get(name).used = ++this.stamp;
    if (this.cur && ms > 0 && this.on && this.cur !== k) { this.grab(); this.fade = this.fadeLen = ms / 1000; } else this.fade = 0;
    this.cur = k; k.calm = this.reduced || this.calm; k.apply(vars); k.clock0 = 0; this.push = this.pushTo = 0; this.onShow?.(k); return true;
  }
  grab() { const w = this.r.domElement.width, h = this.r.domElement.height; if (!this.hold) this.hold = new T.FramebufferTexture(w, h); this.draw(0); this.r.copyFramebufferToTexture(this.hold); this.fadeMat.uniforms.m.value = this.hold; }
  // Holds the picture as it is and fades from it to whatever comes next.
  dissolve(s) { if (!this.on || !this.cur) return; this.grab(); this.fade = this.fadeLen = s; }
  dispose() { this.stop(); for (const e of this.sets.values()) e.k?.dispose(); this.sets.clear(); this.cur = null; this.lost = true; this.hold?.dispose(); this.comp.dispose(); this.env.dispose(); this.r.dispose(); this.r.forceContextLoss(); }
  start() { if (this.on || this.lost) return; this.on = true; this.last = performance.now(); const loop = t => { if (!this.on) return; this.raf = requestAnimationFrame(loop); this.tick(t); }; this.raf = requestAnimationFrame(loop); }
  stop() { this.on = false; cancelAnimationFrame(this.raf); }
  tick(now) {
    if (this.cap && now - this.last < 1000 / this.cap - 4) return;   // behind the board nobody needs sixty frames a second
    const gap = (now - this.last) / 1000; this.last = now; const dt = Math.min(.05, Math.max(0, gap)); if (!this.cur) return;
    // steady frames matter more than sharp ones: drop resolution a notch when the card can't keep up
    if (!this.fade && !this.cap && gap < .5) { this.slow = this.slow * .96 + (gap > .030 ? .04 : 0); if (this.slow > .7 && this.scale > .55) { this.scale *= .82; this.slow = 0; this.size(this.w, this.h); } else if (this.slow > .9 && this.scale <= .55) { this.slow = 0; if (++this.tired > 1) this.onSlow?.(); } }
    this.draw(dt); this.onFrame?.(this.cur, dt);
  }
  aim(k, dt) {
    const c = k.cam, v = k.view, a = v.aspect = (this.w || 16) / (this.h || 9); k.clock0 = (k.clock0 || 0) + dt;
    if (k.pose) k.pose(v, dt, this); else {
      const s = this.reduced ? 0 : .5 - .5 * Math.cos(k.clock0 * Math.PI / 34), P = this.push;
      v.position.copy(c.from).addScaledVector(c.drift, s * 2 - .3); const look = this._l ||= new T.Vector3(); look.copy(c.at);
      if (!this.reduced) { const q = c.from.distanceTo(c.at) * .02; v.position.x += this.pointer.sx * q; v.position.y -= this.pointer.sy * q * .6; }
      v.position.lerp(look, P * .2); v.lookAt(look);
    }
    // a tall screen keeps most of the picture's width by opening the lens
    let f = c.fov; if (!k.pose && a < 1.5) { const hw = Math.tan(c.fov * Math.PI / 360) * Math.min(1.6, 1.6 * (a < 1 ? .62 * c.wide : .9)); f = Math.max(c.fov, Math.min(88, Math.atan(hw / a) * 360 / Math.PI)); }
    if (k.pose) f = v.userData.fov ?? c.fov; v.fov = f; v.updateProjectionMatrix(); v.updateMatrixWorld();
  }
  mirror(k) {
    const m = k.mirror; if (!m || this.low) return; const v = k.view, c = this.mirrorCam, r = this.r, y = m.y;
    const d = this._d ||= new T.Vector3(); v.getWorldDirection(d); c.position.set(v.position.x, 2 * y - v.position.y, v.position.z); c.up.set(0, -1, 0); c.lookAt(c.position.x + d.x, c.position.y - d.y, c.position.z + d.z); c.projectionMatrix.copy(v.projectionMatrix); c.projectionMatrixInverse.copy(v.projectionMatrixInverse); c.updateMatrixWorld();
    m.mat4.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    m.floor.visible = false; const cl = r.clippingPlanes; r.clippingPlanes = this._p ||= [new T.Plane(new T.Vector3(0, 1, 0), 0)]; r.clippingPlanes[0].constant = -y + .01; const au = r.shadowMap.autoUpdate; r.setRenderTarget(m.rt); r.clear(); r.render(k.root, c); r.setRenderTarget(null); r.clippingPlanes = cl; r.shadowMap.autoUpdate = au; m.floor.visible = true;
  }
  draw(dt) {
    const k = this.cur; if (!k || !this.w) return; const p = this.pointer; p.sx += (p.x - p.sx) * Math.min(1, dt * 3); p.sy += (p.y - p.sy) * Math.min(1, dt * 3); this.push += (this.pushTo - this.push) * Math.min(1, dt * .55);
    k.update(dt); this.aim(k, dt); this.gain += (this.gainTo - this.gain) * Math.min(1, dt * 2.5); this.flash *= Math.exp(-dt * 5); this.r.toneMappingExposure = k.exposure * this.gain * (1 + this.flash * 2.4); this.mirror(k);
    this.pass.scene = k.root; this.pass.camera = k.view; const [s, r, t] = k.bloom; this.bloom.strength = s; this.bloom.radius = r; this.bloom.threshold = t; this.comp.render(dt);
    if (this.fade > 0 && dt > 0) { this.fade = Math.max(0, this.fade - dt); const x = this.fade / this.fadeLen; this.fadeMat.uniforms.a.value = x * x * (3 - 2 * x); const ac = this.r.autoClear; this.r.autoClear = false; this.r.setRenderTarget(null); this.r.render(this.fadeScene, this.fadeCam); this.r.autoClear = ac; }
  }
  // What's under a point of the canvas (−1…1)? Returns the first ancestor that was marked clickable.
  pick(x, y, targets) { const k = this.cur; if (!k) return null; const rc = this._rc ||= new T.Raycaster(); rc.setFromCamera(new T.Vector2(x, y), k.view); const h = rc.intersectObjects(targets, true)[0]; let o = h?.object; while (o && !o.userData.pick) o = o.parent; return o ? { id: o.userData.pick, hit: h } : null; }
  pickAny(x, y, targets) { const rc = this._rc ||= new T.Raycaster(); rc.setFromCamera(new T.Vector2(x, y), this.cur.view); return rc.intersectObjects(targets, true)[0]?.object || null; }
  project(v) { const q = (this._q ||= new T.Vector3()).copy(v).project(this.cur.view); return { x: (q.x + 1) / 2 * this.w, y: (1 - q.y) / 2 * this.h, front: q.z < 1 }; }
}
