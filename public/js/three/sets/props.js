// Small things made in code where no scanned model fits: a banker's lamp, a manila folder, a corkboard, a glass of whiskey, drawers of files…
import * as T from '../../../vendor/three.js';
const rad = d => d * Math.PI / 180;
export function smallprops(k) {
  const brass = k.flat(0xb08a45, { metalness: 1, roughness: .32 }), black = k.flat(0x0c0c0d, { roughness: .4 }), G = (p, y = 0) => k.add(new T.Group(), p, [0, y, 0]);
  const M = (g, geo, m, p, r) => { k.keep(geo); const o = new T.Mesh(geo, m); if (p) o.position.set(...p); if (r) o.rotation.set(rad(r[0]), rad(r[1]), rad(r[2])); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const lathe = (pts, n = 40) => new T.LatheGeometry(pts.map(q => new T.Vector2(...q)), n);
  return {
    M, G, brass, black, lathe,
    bankersLamp(p, yaw) {
      const g = G(p, yaw); M(g, lathe([[0, 0], [.092, 0], [.092, .012], [.075, .022], [.03, .032], [.014, .05], [.011, .06]]), brass); M(g, new T.CylinderGeometry(.008, .008, .32, 16), brass, [0, .21, 0]); M(g, new T.SphereGeometry(.013, 16, 12), brass, [0, .385, 0]);
      for (const s of [-1, 1]) M(g, new T.CylinderGeometry(.004, .004, .1, 8), brass, [s * .1, .345, .02], [30, 0, 0]);
      const sh = new T.CylinderGeometry(.072, .072, .27, 40, 1, true, -Math.PI * .5, Math.PI); sh.rotateZ(Math.PI / 2); const gm = k.keep(new T.MeshPhysicalMaterial({ color: 0x0f5a34, emissive: 0x1f8a4a, emissiveIntensity: .75, roughness: .12, clearcoat: 1, side: T.FrontSide })), inn = k.keep(new T.MeshBasicMaterial({ color: new T.Color(3.4, 2.7, 1.7), side: T.BackSide }));
      const s1 = M(g, sh, gm, [0, .325, .03], [-68, 0, 0]), s2 = M(g, sh.clone(), inn, [0, .325, .03], [-68, 0, 0]); s1.castShadow = s2.castShadow = false; for (const s of [-1, 1]) { const c = M(g, new T.CircleGeometry(.072, 32, 0, Math.PI), brass, [s * .135, .325, .03], [0, 90, 0]); c.material = k.flat(0x9a7a3c, { metalness: 1, roughness: .35, side: T.DoubleSide }); c.rotation.set(0, Math.PI / 2, 0); c.castShadow = false; }
      M(g, new T.SphereGeometry(.004, 8, 8), brass, [.05, .22, .05]); M(g, new T.CylinderGeometry(.0012, .0012, .09, 6), brass, [.05, .265, .05]);
      g.userData.parts = { shade: gm, inner: inn }; return g;
    },
    // A manila case file; g.userData.cover turns on its spine (rotation.z from 0 to about 170°).
    folder(p, yaw, { label = 'CASE FILE', w = .245, d = .325 } = {}) {
      const g = G(p, yaw), man = k.flat(0xc9a45f, { roughness: .92 }), sheet = k.flat(0xe9e2cf, { roughness: .95 });
      const back = new T.Shape([[-w, -d / 2], [0, -d / 2], [0, d / 2], [-w, d / 2]].map(q => new T.Vector2(...q))); M(g, new T.BoxGeometry(w, .002, d), man, [w / 2, .001, 0]); const tab = M(g, new T.BoxGeometry(.085, .0018, .02), man, [w * .72, .001, -d / 2 - .009]);
      for (let i = 0; i < 6; i++) M(g, new T.BoxGeometry(w * .93, .0011, d * .93), sheet, [w / 2 + (k.rnd() - .5) * .008, .003 + i * .0012, (k.rnd() - .5) * .008], [0, (k.rnd() - .5) * 2.4, 0]);
      const cover = new T.Group(); cover.position.set(0, .0105, 0); g.add(cover); M(cover, new T.BoxGeometry(w, .002, d), man, [w / 2, 0, 0]); const red = k.flat(0x8f1219, { roughness: .9 });
      const lab = k.sign(label, .036, [w / 2, .0016, -.075], 0, { font: '400 64px "Special Elite"', color: '#2a2118', bg: '#c4b896', border: 3, rot: [-90, 0, 0] }); cover.add(lab); const st = k.sign('CLASSIFIED', .03, [w / 2 + .01, .0018, .055], 0, { font: '900 80px "Big Shoulders Display"', color: '#a3101a', border: 7, rot: [-90, 0, 11] }); cover.add(st);
      M(g, new T.BoxGeometry(.001, .001, .001), red); g.userData.cover = cover; return g;
    },
    whiskey(p, { fill = .45, r = .036, h = .085 } = {}) {
      const g = G(p), gl = k.keep(new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: .03, metalness: 0, transparent: true, opacity: .2, envMapIntensity: 5, side: T.DoubleSide, depthWrite: false })), liq = k.keep(new T.MeshStandardMaterial({ color: 0xa85410, emissive: 0x6a2a04, emissiveIntensity: .35, roughness: .08, transparent: true, opacity: .86 }));
      const w = M(g, lathe([[0, .004], [r * .9, .004], [r, h], [r * .93, h], [r * .84, .014], [0, .014]]), gl); w.castShadow = false; w.renderOrder = 2; M(g, new T.CylinderGeometry(r * .9, r * .84, h * fill, 32), liq, [0, .014 + h * fill / 2, 0]).castShadow = false; return g;
    },
    // A cigarette burning in an ashtray, smoke and all.
    ashtray(p, { smoke = true } = {}) {
      const g = k.model('ashtray', p, 20), a = [p[0] + .03, p[1] + .034, p[2] + .02]; const c = G(a, 205); c.rotation.z = -.14; M(c, new T.CylinderGeometry(.0038, .0038, .055, 12), k.flat(0xe9e3d6), [.03, 0, 0], [0, 0, 90]); M(c, new T.CylinderGeometry(.0039, .0039, .018, 12), k.flat(0xb98a4a), [.066, 0, 0], [0, 0, 90]); M(c, new T.SphereGeometry(.0041, 10, 8), k.glow(0xff5a18, 5), [0, 0, 0]);
      if (smoke) k.smoke([a[0], a[1], a[2]]); return g;
    },
    // a wall clock showing h:m (or now)
    clock(p, yaw = 0, s = 1, when) { return k.model('wallclock', p, yaw, { scale: s, onLoad: m => { let H, N, S; m.traverse(o => { if (/hours_hand/.test(o.name)) H = o; if (/minute_hand/.test(o.name)) N = o; if (/second_hand/.test(o.name)) S = o; }); clockHands(k, H, N, S, when); } }); }
  };
}
// Poly Haven's clock is modelled at about ten past ten: work out each hand's own angle, then drive it.
function clockHands(k, H, N, S, when) {
  const list = [[H, 0], [N, 1], [S, 2]].filter(x => x[0]); for (const [o] of list) { o.updateMatrixWorld(true); const b = new T.Box3().setFromObject(o); o.userData.q0 = o.quaternion.clone(); }
  const set = (h, m, s) => { for (const [o, i] of list) { const a = i === 0 ? (h % 12 + m / 60) / 12 : i === 1 ? (m + s / 60) / 60 : s / 60; o.quaternion.identity(); o.rotation.set(0, 0, -a * Math.PI * 2 + (o.userData.a0 || 0)); } };
  k.clocks = (k.clocks || []).concat([{ list, set }]); let last = -1; const now = () => { const d = when ? null : new Date(); const v = when ? when(k.vars) : [d.getHours(), d.getMinutes(), d.getSeconds()]; const id = v.join(); if (id !== last) { last = id; set(v[0], v[1], v[2] || 0); } }; now(); k.tick(now);
}
