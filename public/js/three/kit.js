import * as T from '../../vendor/three.js';
import { model, textures, setPiece } from './assets.js';

// The construction kit every 3D location is built with. A set file (three/sets/<name>.js) gets a Kit and calls its methods; distances are
// metres, y is up, angles are degrees. Everything a Kit makes hangs off kit.root, so a location can be dropped in one go (dispose()).

const rad = d => d * Math.PI / 180;
const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}`;

export class Kit {
  constructor({ low = false, vars = {} } = {}) {
    this.low = low; this.vars = vars; this.root = new T.Scene(); this.jobs = []; this.late = []; this.ticks = []; this.own = []; this.mats = new Map(); this.time = { value: 0 }; this.rainAmt = { value: 1 }; this.shadows = 0;
    this.exposure = 1; this.bloom = [.55, .5, .82]; this.applyFns = []; this.shots = null; this.seed = 7;
    this.camera([0, 1.6, 4], [0, 1.4, 0], 42);
  }
  // ---------- plumbing ----------
  rnd() { let t = this.seed += 0x6D2B79F5; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  keep(x) { this.own.push(x); return x; }
  add(o, p, r) { if (p) o.position.set(...p); if (r) o.rotation.set(rad(r[0]), rad(r[1]), rad(r[2] || 0)); this.root.add(o); return o; }
  tick(fn) { this.ticks.push(fn); }
  onVars(fn) { this.applyFns.push(fn); }
  apply(vars) { this.vars = vars || {}; for (const f of this.applyFns) f(this.vars); }
  // from → where the lens starts, at → what it looks at. drift: how far it creeps over half a minute. wide: extra field of view on a portrait phone.
  camera(from, at, fov = 42, { drift = [.12, .03, -.1], wide = 1, portrait } = {}) { this.cam = { from: new T.Vector3(...from), at: new T.Vector3(...at), fov, drift: new T.Vector3(...drift), wide, portrait }; }
  update(dt) { this.time.value += dt; for (const f of this.ticks) f(this.time.value, dt); }
  async ready() { while (this.jobs.length) await Promise.all(this.jobs.splice(0)); for (const f of this.late.splice(0)) f(); this.apply(this.vars); }
  dispose() { for (const x of this.own) x.dispose?.(); this.root.traverse(o => { if (o.isLight) o.shadow?.map?.dispose(); if (o.isInstancedMesh) o.dispose(); }); this.root.clear(); this.ticks.length = 0; }

  // ---------- materials ----------
  // A photographed surface from assets/tex. Meshes made by this kit carry UVs in metres; `size` is how many metres one repeat covers.
  mat(key, o = {}) {
    const id = key + JSON.stringify(o); if (this.mats.has(id)) return this.mats.get(id);
    const { size = 2, color = 0xffffff, rough = 1, metal = 0, bump = 1, side = T.FrontSide } = o;
    const m = this.keep(new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal, side })); this.mats.set(id, m); m.userData.size = size;
    if (key) this.jobs.push(textures(key).then(t => { m.map = t.c; m.normalMap = t.n; m.roughnessMap = t.r; if (metal) m.metalnessMap = t.r; m.normalScale.setScalar(bump); m.needsUpdate = true; }));
    return m;
  }
  flat(color, o = {}) { const id = 'flat' + color + JSON.stringify(o); if (!this.mats.has(id)) this.mats.set(id, this.keep(new T.MeshStandardMaterial({ color, roughness: .7, ...o }))); return this.mats.get(id); }
  glow(color, k = 1) { const id = 'glow' + color + k; if (!this.mats.has(id)) this.mats.set(id, this.keep(new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(k) }))); return this.mats.get(id); }

  // ---------- geometry (UVs in metres ÷ size) ----------
  mesh(g, m, p, r, { cast = true, recv = true } = {}) { this.keep(g); const o = new T.Mesh(g, m); o.castShadow = cast; o.receiveShadow = recv; return this.add(o, p, r); }
  scaleUV(g, su, sv) { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * su, u.getY(i) * sv); return g; }
  floor(w, d, m, p = [0, 0, 0], o) { const s = m.userData.size || 2; return this.mesh(this.scaleUV(new T.PlaneGeometry(w, d), w / s, d / s), m, p, [-90, 0, 0], { cast: false, ...o }); }
  ceil(w, d, m, p) { const s = m.userData.size || 2; return this.mesh(this.scaleUV(new T.PlaneGeometry(w, d), w / s, d / s), m, p, [90, 0, 0], { cast: false }); }
  box(w, h, d, m, p, r, o) {
    const g = new T.BoxGeometry(w, h, d), s = m.userData.size || 1, u = g.attributes.uv, dim = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; u.setXY(k, u.getX(k) * dim[f][0] / s, u.getY(k) * dim[f][1] / s); }
    return this.mesh(g, m, p, r, o);
  }
  cyl(r1, r2, h, m, p, r, seg = 24) { return this.mesh(this.scaleUV(new T.CylinderGeometry(r1, r2, h, seg), Math.max(1, Math.PI * 2 * r1 / (m.userData.size || 1)), h / (m.userData.size || 1)), m, p, r); }
  // A wall standing on p (its bottom centre), facing +z before `yaw`. holes: [x, y, w, h] from the bottom-left corner.
  wall(w, h, m, p, yaw = 0, holes = [], depth = .18) {
    const sh = new T.Shape([[0, 0], [w, 0], [w, h], [0, h]].map(q => new T.Vector2(...q)));
    for (const [x, y, a, b] of holes) sh.holes.push(new T.Path([[x, y], [x, y + b], [x + a, y + b], [x + a, y]].map(q => new T.Vector2(...q))));
    const g = new T.ExtrudeGeometry(sh, { depth, bevelEnabled: false }), s = m.userData.size || 2; this.scaleUV(g, 1 / s, 1 / s); g.translate(-w / 2, 0, -depth);
    return this.mesh(g, m, p, [0, yaw, 0]);
  }
  // Four walls' worth of skirting, rails or beams: a box along x of length w at p.
  rail(w, h, d, m, p, yaw = 0) { return this.box(w, h, d, m, p, [0, yaw, 0]); }

  // ---------- models ----------
  // Puts a shipped model down. scale multiplies its real size; tint darkens or colours it. Returns a Group straight away; the mesh arrives before ready().
  model(key, p = [0, 0, 0], yaw = 0, { scale = 1, tint, rot, cast = true, recv = true, parts, rough, onLoad } = {}) {
    const g = new T.Group(); this.add(g, p, rot || [0, yaw, 0]); if (Array.isArray(scale)) g.scale.set(...scale); else g.scale.setScalar(scale);
    this.jobs.push(model(key).then(src => { const m = src.clone(true); m.traverse(o => { if (!o.isMesh) return; o.castShadow = cast; o.receiveShadow = recv; if (parts && !parts.test(o.name)) o.visible = false;
      if (tint != null || rough != null) { o.material = this.keep(o.material.clone()); if (tint != null) o.material.color.multiply(new T.Color(tint)); if (rough != null) { o.material.roughness = rough; o.material.roughnessMap = null; } } }); g.add(m); onLoad?.(m, g); }));
    return g;
  }
  // A person. They breathe: a slow rise of the shoulders.
  person(key, p, yaw = 0, o = {}) { const g = this.model('fig_' + key, p, yaw, { cast: true, ...o }), s = g.scale.y, ph = this.rnd() * 6; this.tick(t => { const b = Math.sin(t * 1.5 + ph); g.scale.y = s * (1 + b * .0022); g.rotation.z = Math.sin(t * .42 + ph) * .004; }); return g; }

  // ---------- light ----------
  hemi(sky, ground, i) { const l = new T.HemisphereLight(sky, ground, i); this.root.add(l); return l; }
  spot(color, i, p, at, angle = 30, { soft = .5, shadow = false, dist = 0, size = 1024, decay = 2, bias = -.0006, near = .2 } = {}) {
    const l = new T.SpotLight(color, i, dist, rad(angle), soft, decay); l.position.set(...p); l.target.position.set(...at); this.root.add(l, l.target);
    if (shadow) { this.shadows++; l.castShadow = true; const n = this.low ? size / 2 : size; l.shadow.mapSize.set(n, n); l.shadow.bias = bias; l.shadow.normalBias = .02; l.shadow.camera.near = near; l.shadow.camera.far = dist || 40; l.shadow.radius = 2.5; }
    return l;
  }
  point(color, i, p, dist = 0) { const l = new T.PointLight(color, i, dist, 2); l.position.set(...p); this.root.add(l); return l; }
  // Light you can see: dust and damp hanging in a lamp's cone.
  cone(p, at, angle, color, k = .35, len) {
    const a = new T.Vector3(...p), b = new T.Vector3(...at), L = len || a.distanceTo(b), r = Math.tan(rad(angle)) * L, g = new T.ConeGeometry(r, L, 48, 1, true); g.translate(0, -L / 2, 0);
    const m = this.keep(new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { c: { value: new T.Color(color).multiplyScalar(k) }, L: { value: L }, t: this.time },
      vertexShader: 'varying vec3 n,v;varying float y;varying vec3 w;void main(){vec4 q=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-q.xyz);y=-position.y;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*q;}',
      fragmentShader: `uniform vec3 c;uniform float L,t;varying vec3 n,v,w;varying float y;${NOISE}void main(){float e=pow(abs(dot(normalize(n),normalize(v))),1.7);float f=1.-y/L;f=f*f*.85+.15*f;float d=.6+.8*fbm(w.xy*1.3+vec2(w.z*.9,-t*.05));gl_FragColor=vec4(c*e*f*d*smoothstep(0.,.03,y/L),1.);}` }));
    this.keep(g); const o = new T.Mesh(g, m); o.position.copy(a); o.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), b.clone().sub(a).normalize()); o.renderOrder = 5; o.userData.fx = 1; this.root.add(o); return o;
  }
  // A lamp that shines through a window or a gap: parallel shafts on the air between a rectangle and the floor.
  shaft(corners, dir, len, color, k = .12) {
    const D = new T.Vector3(...dir).normalize().multiplyScalar(len), q = corners.map(c => new T.Vector3(...c)), pos = [], al = [], ix = [];
    q.forEach((a, i) => { const b = q[(i + 1) % q.length], n = pos.length / 3; for (const [x, e] of [[a, 1], [b, 1], [b.clone().add(D), 0], [a.clone().add(D), 0]]) { pos.push(x.x, x.y, x.z); al.push(e); } ix.push(n, n + 1, n + 2, n, n + 2, n + 3); });
    const g = this.keep(new T.BufferGeometry()); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('al', new T.Float32BufferAttribute(al, 1)); g.setIndex(ix);
    const m = this.keep(new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { c: { value: new T.Color(color).multiplyScalar(k) }, t: this.time }, vertexShader: 'attribute float al;varying float a;varying vec3 w;void main(){a=al;w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform vec3 c;uniform float t;varying float a;varying vec3 w;${NOISE}void main(){gl_FragColor=vec4(c*a*a*(.55+.9*fbm(w.xy*1.1+vec2(w.z,-t*.04))),1.);}` }));
    const o = new T.Mesh(g, m); o.renderOrder = 5; o.userData.fx = 1; this.root.add(o); return o;
  }
  // A bare bulb or any small glowing thing, with a halo.
  bulb(p, color = 0xffd9a0, r = .035, k = 14, halo = .35) { const o = this.mesh(new T.SphereGeometry(r, 16, 12), this.glow(color, k), p, null, { cast: false, recv: false }); if (halo) this.halo(p, color, halo); return o; }
  halo(p, color, size, k = .5) { const s = new T.Sprite(this.keep(new T.SpriteMaterial({ map: puff(), color: new T.Color(color).multiplyScalar(k), blending: T.AdditiveBlending, depthWrite: false, transparent: true }))); s.scale.setScalar(size * 2); s.position.set(...p); s.userData.fx = 1; this.root.add(s); return s; }
  flicker(l, amt = .15, speed = 9) { const b = l.intensity, s = this.rnd() * 99; this.tick(t => { l.intensity = b * (1 - amt * (.5 + .5 * Math.sin(t * speed + s) * Math.sin(t * speed * 2.3 + s * 2))); }); return l; }

  // ---------- air ----------
  // Billowing billboards. area: [w, h, d] around p. For smoke use rise > 0; for fog keep it flat and slow.
  vapour(p, area, { n = 24, size = 1, color = 0x8f9ab3, alpha = .06, rise = .1, drift = .05, add = false } = {}) {
    const N = this.low ? Math.ceil(n / 2) : n, g = new T.InstancedBufferGeometry(), q = this.keep(new T.PlaneGeometry(1, 1)); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    const s = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) s[i] = this.rnd(); g.setAttribute('s', new T.InstancedBufferAttribute(s, 4)); g.instanceCount = N; this.keep(g);
    const m = this.keep(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending, uniforms: { map: { value: puff() }, c: { value: new T.Color(color) }, a: { value: alpha * (this.low ? 1.6 : 1) }, t: this.time, ar: { value: new T.Vector3(...area) }, k: { value: new T.Vector3(size, rise, drift) } },
      vertexShader: `attribute vec4 s;uniform float t;uniform vec3 ar,k;varying vec2 u;varying float f;void main(){float life=fract(s.w+t*(k.y>0.?k.y/max(ar.y,.01):.02));vec3 p=vec3(s.x-.5,k.y>0.?life:s.y,s.z-.5)*ar;if(k.y>0.){p.xz*=.25+life;p.x+=sin(t*.6+s.x*20.+life*5.)*k.z*life*3.;}else p.x+=sin(t*k.z+s.x*30.)*ar.x*.12;f=sin(3.14159*life);float z=k.x*(k.y>0.?(.35+life*1.3):(.7+s.z*.8)),a=s.x*6.28+t*.05*(s.y-.5);vec2 q=mat2(cos(a),-sin(a),sin(a),cos(a))*position.xy*z;vec4 mv=modelViewMatrix*vec4(p,1.);mv.xy+=q;u=uv;f*=smoothstep(.3,1.6,-mv.z);gl_Position=projectionMatrix*mv;}`,
      fragmentShader: 'uniform sampler2D map;uniform vec3 c;uniform float a;varying vec2 u;varying float f;void main(){gl_FragColor=vec4(c,texture2D(map,u).r*a*f);}' }));
    const o = new T.Mesh(g, m); o.position.set(...p); o.frustumCulled = false; o.renderOrder = 6; o.userData.fx = 1; this.root.add(o); return o;
  }
  smoke(p, o = {}) { return this.vapour(p, [.05, .55, .05], { n: 26, size: .085, color: 0xc9c6bd, alpha: .13, rise: .1, drift: .012, ...o }); }
  // Falling rain in a box around p; it follows the scene's rain level.
  rain(p, area, n = 1400, k = .35) {
    const N = this.low ? n / 2 : n, a = new Float32Array(N * 6), e = new Float32Array(N * 2); for (let i = 0; i < N; i++) { const x = this.rnd(), y = this.rnd(), z = this.rnd(); a.set([x, y, z, x, y, z], i * 6); e[i * 2 + 1] = 1; }
    const g = this.keep(new T.BufferGeometry()); g.setAttribute('position', new T.BufferAttribute(a, 3)); g.setAttribute('e', new T.BufferAttribute(e, 1));
    const m = this.keep(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: this.time, ar: { value: new T.Vector3(...area) }, k: { value: k }, amt: this.rainAmt }, vertexShader: 'attribute float e;uniform float t,amt;uniform vec3 ar;varying float a;void main(){vec3 p=position;float v=9.+p.x*3.;p.y=1.-fract(p.y+t*v/ar.y);p=(p-vec3(.5,0.,.5))*ar;p.y+=e*(.28+position.z*.2);p.x-=p.y*.06;a=step(position.x*.999,amt)*(.12+.88*e)*(.35+.65*position.y);vec4 q=modelViewMatrix*vec4(p,1.);a*=smoothstep(.8,3.5,-q.z)*smoothstep(30.,8.,-q.z)*.55;gl_Position=projectionMatrix*q;}', fragmentShader: 'uniform float k;varying float a;void main(){gl_FragColor=vec4(vec3(.62,.7,.85)*k*a,1.);}' }));
    const o = new T.LineSegments(g, m); o.position.set(...p); o.frustumCulled = false; o.renderOrder = 7; o.userData.fx = 1; this.root.add(o); return o;
  }
  snow(p, area, n = 700) { const o = this.rain(p, area, n, 1); o.material.vertexShader = 'attribute float e;uniform float t;uniform vec3 ar;varying float a;void main(){vec3 p=position;p.y=1.-fract(p.y+t*(.5+p.x*.4)/ar.y);p=(p-vec3(.5,0.,.5))*ar;p.x+=sin(t*.7+position.z*40.)*.25;p.y+=e*.022;a=.8;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}'; return o; }
  // Wet pavement: the street's lights upside down in it. m: the dry material. puddle 0–1: how much of it is standing water.
  wet(w, d, m, p = [0, 0, 0], { puddle = .5, k = .9 } = {}) { const f = this.floor(w, d, m, p); this.late.push(() => this.wetten(f, m, { puddle, k })); return f; }
  wetten(f, m, { puddle, k }) {
    const M = this.keep(m.clone()); const RT = this.low ? 0 : 1, rt = this.keep(new T.WebGLRenderTarget(RT ? 960 : 4, RT ? 540 : 4, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter })), mat4 = new T.Matrix4(), cam = new T.PerspectiveCamera();
    M.onBeforeCompile = s => { Object.assign(s.uniforms, { rMap: { value: rt.texture }, rM: { value: mat4 }, rK: { value: RT ? k : 0 }, rP: { value: puddle }, rT: this.time, rA: this.rainAmt });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 rM;varying vec4 vR;varying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;vR=rM*vec4(vW,1.);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D rMap;uniform float rK,rP,rT,rA;varying vec4 vR;varying vec3 vW;${NOISE}\nfloat pud;vec2 rip;
        vec2 ripple(vec2 p){vec2 s=vec2(0.);for(int i=0;i<2;i++){vec2 q=p*(3.+float(i)*2.3)+float(i)*7.7;vec2 c=floor(q);float r=h21(c);vec2 o=fract(q)-.5-(vec2(h21(c+3.),h21(c+9.))-.5)*.4;float tt=fract(rT*.9+r),d=length(o);s+=o/max(d,.02)*sin((d-tt*.45)*48.)*smoothstep(.09,.0,abs(d-tt*.45))*(1.-tt);}return s;}`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\npud=smoothstep(1.-rP-.12,1.-rP+.16,fbm(vW.xz*.55)*1.25);rip=ripple(vW.xz)*rA*pud;roughnessFactor=mix(roughnessFactor*.62,.06,pud);diffuseColor.rgb*=mix(.62,.32,pud);')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nvec3 flatN=normalize(vNormal);normal=normalize(mix(normal,flatN,pud*.93));')
        .replace('#include <opaque_fragment>', `vec2 ru=vR.xy/vR.w;vec2 nd=(normal-normalize(vNormal)).xy;float fr=.05+.95*pow(1.-saturate(dot(normalize(vViewPosition),normalize(vNormal))),3.2);
          vec3 rc=textureLod(rMap,ru+nd*.05+rip*.012,mix(4.2,.6,pud)).rgb;outgoingLight+=rc*fr*rK*mix(.42,1.,pud);\n#include <opaque_fragment>`); };
    f.material = M;
    this.mirror = RT ? { y: f.position.y, rt, mat4, cam, floor: f } : null;
  }

  // ---------- windows ----------
  // Rain running down glass; what's behind shows through, smeared. Put it just in front of a lit backdrop.
  glass(w, h, p, yaw = 0, { tint = 0x0c1220, alpha = .35, drops = 1 } = {}) {
    const m = this.keep(new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { t: this.time, c: { value: new T.Color(tint) }, a: { value: alpha }, s: { value: new T.Vector2(w, h) }, d: { value: drops }, r: this.rainAmt }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform vec3 c;uniform float t,a,d,r;uniform vec2 s;varying vec2 u;${NOISE}void main(){vec2 p=u*s*vec2(9.,3.2);float col=floor(p.x),v=h21(vec2(col,3.));p.y+=t*(.25+.5*v)+v*9.;vec2 q=fract(p)-.5;float id=h21(vec2(col,floor(p.y)));float wob=sin(p.y*7.+id*6.)*.18;float dr=smoothstep(.16,.02,length((q-vec2(wob,.0))*vec2(1.,.38)))*step(.45,id);float tr=smoothstep(.09,.0,abs(q.x-wob))*smoothstep(.5,-.1,-q.y)*.25*step(.45,id);float sp=smoothstep(.62,.9,vn(u*s*62.))*.35;float w=(dr+tr+sp)*d;gl_FragColor=vec4(c+vec3(.5,.58,.72)*w*.55,a+w*.4);}` }));
    const o = this.mesh(new T.PlaneGeometry(w, h), m, p, [0, yaw, 0], { cast: false, recv: false }); o.renderOrder = 3; return o;
  }
  // Glazing bars around and across an opening w×h centred on p.
  sash(w, h, p, yaw = 0, { nx = 2, ny = 2, m = this.flat(0x17130f), t = .05, d = .07 } = {}) {
    const g = new T.Group(), bar = (a, b, x, y) => { const e = this.keep(new T.BoxGeometry(a, b, d)), o = new T.Mesh(e, m); o.position.set(x, y, 0); o.castShadow = o.receiveShadow = true; g.add(o); };
    bar(w + t, t * 1.6, 0, h / 2); bar(w + t, t * 1.6, 0, -h / 2); bar(t * 1.6, h, -w / 2, 0); bar(t * 1.6, h, w / 2, 0);
    for (let i = 1; i < nx; i++) bar(t, h, -w / 2 + w * i / nx, 0); for (let i = 1; i < ny; i++) bar(w, t, 0, -h / 2 + h * i / ny); return this.add(g, p, [0, yaw, 0]);
  }
  // Venetian blinds: the slats that stripe a room. tilt in degrees.
  slats(w, h, p, yaw = 0, { gap = .055, tilt = 38, m = this.flat(0x6d6658, { roughness: .6 }), missing = 0 } = {}) {
    const n = Math.floor(h / gap), g = this.keep(new T.BoxGeometry(w, .0022, .05)), o = new T.InstancedMesh(g, m, n), M = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
    for (let i = 0; i < n; i++) { const j = missing && this.rnd() < missing ? rad(4 - this.rnd() * 8) : 0; q.setFromEuler(e.set(rad(tilt + (this.rnd() - .5) * 4), 0, j)); M.compose(new T.Vector3(0, h / 2 - (i + .5) * gap, 0), q, new T.Vector3(1, 1, 1)); o.setMatrixAt(i, M); }
    o.castShadow = o.receiveShadow = true; const G = new T.Group(); G.add(o); for (const x of [-.36, .36]) { const c = new T.Mesh(this.keep(new T.BoxGeometry(.012, h, .004)), m); c.position.set(x * w, 0, .027); G.add(c); } const hd = new T.Mesh(this.keep(new T.BoxGeometry(w + .04, .06, .07)), m); hd.position.y = h / 2 + .02; hd.castShadow = true; G.add(hd);
    return this.add(G, p, [0, yaw, 0]);
  }
  // City blocks at night: boxes whose windows are lit at random. Rows from near to far.
  city(p, { w = 60, rows = 3, near = 0, step = 9, hmin = 6, hmax = 22, lit = .22, warm = 0xf3c66b, face = 0x0a0d15, haze = 0x1b2233, k = 1 } = {}) {
    const N = rows * 14, g = this.keep(new T.BoxGeometry(1, 1, 1)); g.translate(0, .5, 0); const s = this.rnd() * 50;
    const m = this.keep(new T.ShaderMaterial({ uniforms: { f: { value: new T.Color(face) }, w: { value: new T.Color(warm).multiplyScalar(k) }, l: { value: lit }, hz: { value: new T.Color(haze) } }, vertexShader: 'varying vec3 q;varying vec3 n;varying float z,id;void main(){vec4 a=instanceMatrix*vec4(position,1.);q=a.xyz;n=normal;id=instanceMatrix[3][0]*1.7+instanceMatrix[3][2];vec4 v=modelViewMatrix*a;z=-v.z;gl_Position=projectionMatrix*v;}',
      fragmentShader: `uniform vec3 f,w,hz;uniform float l;varying vec3 q,n;varying float z,id;${NOISE}void main(){vec2 u=vec2(abs(n.x)>.5?q.z:q.x,q.y)/vec2(.85,1.25);vec2 c=floor(u),r=fract(u);float on=step(1.-l,h21(c+floor(id*9.)))*step(abs(n.y),.5);float win=smoothstep(.2,.26,r.x)*smoothstep(.8,.74,r.x)*smoothstep(.2,.25,r.y)*smoothstep(.85,.8,r.y);vec3 col=f*(.6+.5*step(.5,abs(n.x)));col+=win*(on*w*(.35+.65*h21(c+7.))+(1.-on)*vec3(.008,.011,.018));gl_FragColor=vec4(mix(col,hz*.5,smoothstep(14.,90.,z)),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }));
    const o = new T.InstancedMesh(g, m, N), M = new T.Matrix4(), v = new T.Vector3(); let i = 0;
    for (let r = 0; r < rows; r++) for (let j = 0; j < 14; j++) { const bw = w / 14 * (.7 + this.rnd() * .6), h = hmin + (hmax - hmin) * (.25 + .75 * this.rnd()) * (.6 + .4 * r / rows + .2); v.set((j - 6.5) * w / 14 + (this.rnd() - .5) * 2, 0, -near - r * step - this.rnd() * 3); M.makeScale(bw, h, 5 + this.rnd() * 3).setPosition(v); o.setMatrixAt(i++, M); }
    o.frustumCulled = false; return this.add(o, p);
  }
  sky(top = 0x03040a, low = 0x232a40, { fog } = {}) { const g = this.keep(new T.SphereGeometry(180, 24, 16)); const m = this.keep(new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { a: { value: new T.Color(top) }, b: { value: new T.Color(low) }, t: this.time }, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform vec3 a,b;uniform float t;varying vec3 p;${NOISE}void main(){float h=clamp(p.y*1.6+.08,0.,1.);float c=fbm(p.xz/max(p.y+.25,.12)*1.4+t*.006);gl_FragColor=vec4(mix(b,a,pow(h,.6))*(.65+.8*c),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` })); const o = new T.Mesh(g, m); o.renderOrder = -10; this.root.add(o); if (fog) this.root.fog = new T.FogExp2(low, fog); return o; }
  moon(p, r = 3, k = 2.2) { const m = this.mesh(new T.CircleGeometry(r, 48), this.glow(0xe9e4d2, k), p, null, { cast: false, recv: false }); m.material.fog = false; m.lookAt(0, 1.6, 0); const h = this.halo(p, 0xaebbd8, r * 4.5, .22); h.material.fog = false; return m; }

  // ---------- signs ----------
  // Lettering painted on a canvas → a plane. style: { font, color, bg, size (px), pad, stroke }
  sign(text, h, p, yaw = 0, { font = '700 120px "Big Shoulders Display"', color = '#e8e1d1', bg = null, border = 0, lines = null, k = 1, mirror = false, rough = .8, spacing = 0, lit = false, rot, cast = false } = {}) {
    const g = new T.Group(); this.add(g, p, rot || [0, yaw, 0]);
    const draw = async () => { const f = font.match(/^(.*?)(\d+)px (.*)$/), px = +f[2]; await loadFont(font); const rows = lines || String(text).split('\n'), c = document.createElement('canvas'), x = c.getContext('2d'); x.font = font; x.letterSpacing = spacing + 'px'; const pad = px * .3, w = Math.max(...rows.map(r => x.measureText(r).width)) + pad * 2, H = px * 1.12 * rows.length + pad * 1.2; c.width = Math.ceil(w); c.height = Math.ceil(H);
      if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, H); } if (border) { x.strokeStyle = color; x.lineWidth = border; x.strokeRect(border * 1.5, border * 1.5, w - border * 3, H - border * 3); }
      x.font = font; x.letterSpacing = spacing + 'px'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = color; rows.forEach((r, i) => x.fillText(r, w / 2 + spacing / 2, pad * .6 + px * 1.12 * (i + .54)));
      const t = this.keep(new T.CanvasTexture(c)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; const M = this.keep(lit ? new T.MeshBasicMaterial({ map: t, color: new T.Color(k, k, k), transparent: !bg, depthWrite: !!bg }) : new T.MeshStandardMaterial({ map: t, transparent: !bg, roughness: rough, depthWrite: !!bg, polygonOffset: true, polygonOffsetFactor: -2 }));
      const m = new T.Mesh(this.keep(new T.PlaneGeometry(h * w / H, h)), M); if (mirror) m.scale.x = -1, M.side = T.DoubleSide; m.receiveShadow = !lit; m.castShadow = cast; g.add(m); };
    this.jobs.push(draw()); return g;
  }
  // Neon tubing: a hot core and a coloured glow, with a light to match. flick: how badly the transformer is going.
  neon(text, h, p, yaw = 0, { color = 0xff3355, font = '400 150px "Limelight"', light = 6, dist = 9, flick = 0, k = 1, mirror = false, back = true } = {}) {
    const g = new T.Group(); this.add(g, p, [0, yaw, 0]); const col = new T.Color(color), L = light ? new T.PointLight(col, light, dist, 2) : null; if (L) { L.position.set(0, 0, .5); g.add(L); } let mats = [];
    this.jobs.push((async () => { await loadFont(font); const px = +font.match(/(\d+)px/)[1], c = document.createElement('canvas'), x = c.getContext('2d'); x.font = font; x.letterSpacing = px * .05 + 'px'; const w = x.measureText(text).width + px, H = px * 1.9; c.width = Math.ceil(w); c.height = Math.ceil(H); x.font = font; x.letterSpacing = px * .05 + 'px'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
      const css = '#' + col.getHexString(); x.fillStyle = '#000'; x.fillRect(0, 0, w, H); x.strokeStyle = css; x.shadowColor = css; for (const [b, lw, a] of [[px * .42, px * .05, .55], [px * .14, px * .07, .9]]) { x.shadowBlur = b; x.lineWidth = lw; x.globalAlpha = a; x.strokeText(text, w / 2, H / 2); } x.shadowBlur = 0; x.globalAlpha = 1; x.lineWidth = px * .035; x.strokeStyle = '#fff'; x.globalAlpha = .85; x.strokeText(text, w / 2, H / 2);
      const t = this.keep(new T.CanvasTexture(c)); t.colorSpace = T.SRGBColorSpace; const m = this.keep(new T.MeshBasicMaterial({ map: t, blending: T.AdditiveBlending, transparent: true, depthWrite: false, side: T.DoubleSide, color: new T.Color(2.4 * k, 2.4 * k, 2.4 * k), fog: false })); mats.push([m, 2.4 * k]); const o = new T.Mesh(this.keep(new T.PlaneGeometry(h * w / H, h)), m); if (mirror) o.scale.x = -1; o.renderOrder = 4; g.add(o); })());
    if (flick) { const s = this.rnd() * 60; this.tick(t => { const q = Math.sin(t * 1.3 + s) * Math.sin(t * .37 + s * 2) > .74 - flick * .4 ? (Math.sin(t * 61) > -.2 ? 1 : .25) : 1, z = this.calm ? 1 : q; for (const [m, b] of mats) m.color.setScalar(b * z); if (L) L.intensity = light * z; }); }
    return g;
  }
  // A framed picture; tex: a canvas or an image URL.
  picture(w, h, src, p, yaw = 0, { rot, rough = .8, k = 1 } = {}) { const g = this.keep(new T.PlaneGeometry(w, h)), m = this.keep(new T.MeshStandardMaterial({ roughness: rough, color: new T.Color(k, k, k) })), o = this.add(new T.Mesh(g, m), p, rot || [0, yaw, 0]); o.receiveShadow = true;
    this.jobs.push((typeof src === 'string' ? setPiece(src) : Promise.resolve(Object.assign(new T.CanvasTexture(src), { colorSpace: T.SRGBColorSpace }))).then(t => { m.map = t; m.needsUpdate = true; if (typeof src !== 'string') this.keep(t); })); return o; }
  T = T;
}

const fonts = new Map();
function loadFont(f) { if (!fonts.has(f)) fonts.set(f, Promise.race([document.fonts.load(f, 'ABCabc').catch(() => {}), new Promise(r => setTimeout(r, 2500))])); return fonts.get(f); }
// A soft round puff with a little structure, shared by smoke, fog and halos.
let puffTex = null;
export function puff() {
  if (puffTex) return puffTex; const n = 128, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), d = x.createImageData(n, n);
  const h = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return s - Math.floor(s); }, vn = (a, b) => { const i = Math.floor(a), j = Math.floor(b); let u = a - i, v = b - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const r = Math.hypot(i - n / 2 + .5, j - n / 2 + .5) / (n / 2), f = .55 * vn(i / 18, j / 18) + .3 * vn(i / 8, j / 8) + .15 * vn(i / 4, j / 4), v = Math.max(0, 1 - r); const a = 255 * v * v * (.45 + .9 * f); d.data.set([a, a, a, a], (j * n + i) * 4); }
  x.putImageData(d, 0, 0); return puffTex = new T.CanvasTexture(c);
}
