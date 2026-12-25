// Pieces of the city at street level: brick fronts with windows, lamps that throw a cone, kerbs, cars with their lights on.
import * as T from '../../../vendor/three.js';
const rad = d => d * Math.PI / 180;
export function outside(k) {
  const frame = k.flat(0x15130f, { roughness: .8 }), stone = () => k.mat('concrete', { size: 2, color: 0x6f6c66 });
  const O = {
    // A building front w × h standing on p, facing +z before yaw. lit: how many of its windows are.
    front(w, h, p, yaw = 0, { floors = Math.floor((h - 3.4) / 3.1), cols = Math.max(1, Math.round(w / 2.6)), lit = .25, tint = 0x8a6a5e, mat = 'brick', ground = true, warm = 0xffc56b, k: glow = 1.5, sill = true, base = 3.9 } = {}) {
      const g = k.add(new T.Group(), p, [0, yaw, 0]), put = o => { g.add(o); return o; }, W = k.wall(w, h, k.mat(mat, { size: 2.4, color: tint }), [0, 0, 0], 0, [], .4); put(W);
      const ww = 1.15, wh = 1.75, dark = k.flat(0x0a0d14, { roughness: .12, metalness: .3 }), hot = [.55, 1, 1.5].map(x => k.glow(warm, glow * x * .5)), shade = k.glow(0x8a5a26, glow * .5), st = stone();
      const plane = k.keep(new T.PlaneGeometry(ww, wh)), unit = k.keep(new T.BoxGeometry(1, 1, 1)), half = k.keep(new T.PlaneGeometry(ww, wh * .45)), lots = new Map(), M = new T.Matrix4(), Q = new T.Quaternion(), one = new T.Vector3(1, 1, 1);
      const lay = (gm, mt, x, y, z, sc = one) => { const id = gm.uuid + mt.uuid; if (!lots.has(id)) lots.set(id, [gm, mt, []]); lots.get(id)[2].push(M.compose(new T.Vector3(x, y, z), Q, sc).clone()); };
      const bv = new T.Vector3(.05, wh, .06), bh = new T.Vector3(ww, .06, .06), sl = new T.Vector3(ww + .3, .12, .22);
      for (let fl = 0; fl < floors; fl++) for (let c = 0; c < cols; c++) { const x = (c + .5) * w / cols - w / 2, y = base + fl * 3.1 + wh / 2; if (y + wh / 2 > h - .2) continue; const on = k.rnd() < lit; lay(plane, on ? hot[Math.floor(k.rnd() * 3)] : dark, x, y, .012); if (on && k.rnd() < .6) lay(half, shade, x, y + wh * .275, .018);
        for (const [v, X, Y] of [[bv, 0, 0], [bh, 0, 0], [bv, -ww / 2, 0], [bv, ww / 2, 0], [bh, 0, wh / 2], [bh, 0, -wh / 2]]) lay(unit, frame, x + X, y + Y, .03, v); if (sill) for (const q of [-1, 1]) lay(unit, st, x, y + q * (wh / 2 + .09), .06, sl); }
      for (const [gm, mt, l] of lots.values()) { const im = new T.InstancedMesh(gm, mt, l.length); l.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = mt === st; im.receiveShadow = true; put(im); }
      if (ground) for (const [y, hh, d] of [[3.2, .35, .3], [h - .1, .5, .55]]) { const m = k.box(w, hh, d, st, [0, y, d / 2 - .05]); put(m); }
      g.userData.wall = W; return g;
    },
    // A shopfront: shelves in silhouette behind lit glass, the name in gold leaf across it.
    shop(w, h, p, yaw, { color = 0xffc98a, k: b = .5, name = '', font = '400 74px "Limelight"' } = {}) {
      const g = k.add(new T.Group(), p, [0, yaw, 0]), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 768; c.height = Math.round(768 * h / w); const H = c.height, css = '#' + new T.Color(color).getHexString();
      const m = k.keep(new T.MeshBasicMaterial({ color: new T.Color(b * 2, b * 2, b * 2) })); const pane = new T.Mesh(k.keep(new T.PlaneGeometry(w, h)), m); pane.position.set(0, h / 2 + .5, .03); g.add(pane); const R = Array.from({ length: 80 }, () => k.rnd());
      k.jobs.push(document.fonts.load(font, name || 'A').catch(() => {}).then(() => { const q = x.createRadialGradient(384, H * .1, 10, 384, H * .3, 520); q.addColorStop(0, css); q.addColorStop(.5, '#7a5a34'); q.addColorStop(1, '#0e0a07'); x.fillStyle = q; x.fillRect(0, 0, 768, H); x.fillStyle = 'rgba(10,7,5,.82)'; let i = 0; for (const y of [.5, .76, 1]) { x.fillRect(0, H * y - 7, 768, 7); for (let u = 12; u < 750;) { const bw = 14 + R[i++ % 80] * 40, bh = H * (.05 + R[i++ % 80] * .15); if (R[i++ % 80] < .75) { x.fillRect(u, H * y - 7 - bh, bw, bh); if (bw < 26) x.fillRect(u + bw * .35, H * y - 7 - bh * 1.35, bw * .3, bh * .4); } u += bw + 5; } }
        x.font = font; x.textAlign = 'center'; x.fillStyle = '#e8c878'; x.shadowColor = '#000'; x.shadowBlur = 8; x.fillText(name, 384, H * .27); const t = k.keep(new T.CanvasTexture(c)); t.colorSpace = T.SRGBColorSpace; m.map = t; m.needsUpdate = true; }));
      const add = o => g.add(o); for (const x of [-w / 2, w / 2]) add(k.box(.1, h, .16, frame, [x, h / 2 + .5, .06])); add(k.box(.05, h, .1, frame, [0, h / 2 + .5, .05])); for (const y of [.5, h + .5]) add(k.box(w + .1, .1, .18, frame, [0, y, .06])); add(k.box(w + .2, .5, .3, k.flat(0x1b2420), [0, .25, .1])); add(k.box(w + .4, .06, 1.1, k.flat(0x3a1512, { roughness: .95 }), [0, h + .85, .6], [22, 0, 0])); return g; },
    // A cast-iron street lamp with a visible cone. i in candela.
    lamp(p, { i = 90, h = 4.2, yaw = 0, color = 0xffd08a, cone = .1, shadow = true, model = 'lamppost' } = {}) { k.model(model, p, yaw, { tint: 0x555555 }); const y = p[1] + h * .93; k.halo([p[0], y, p[2]], color, 1.1, .5); if (cone) k.cone([p[0], y, p[2]], [p[0], p[1], p[2]], 32, color, cone); return k.spot(color, i, [p[0], y, p[2]], [p[0] + .01, p[1], p[2]], 62, { shadow, soft: .7, dist: 22, near: .5 }); },
    kerb(len, p, yaw = 0) { return k.box(.35, .16, len, stone(), p, [0, yaw, 0]); },
    // A car by its true heading: yaw 0 drives toward +z. lights: headlamp cones.
    car(key, p, yaw, { lights = false, tint = 0x4a4a4e, rough } = {}) { const fix = { sedan: 0, buick: 0, taxi: -90, coveredcar: 0 }[key]; const g = k.model(key, p, yaw + fix, { tint, rough });
      const f = [Math.sin(rad(yaw)), Math.cos(rad(yaw))], r = [f[1], -f[0]]; if (lights) for (const s of [-.62, .62]) { const a = [p[0] + f[0] * 2.45 + r[0] * s, p[1] + .78, p[2] + f[1] * 2.45 + r[1] * s], b = [a[0] + f[0] * 9, p[1] + .1, a[2] + f[1] * 9]; k.bulb(a, 0xffe9b8, .085, 9, .6); k.cone(a, b, 9, 0xffe2ac, .16); if (s > 0) k.spot(0xffe2ac, 130, [a[0] - r[0] * .62, a[1], a[2] - r[1] * .62], b, 17, { soft: .8, dist: 26 }); } return g; },
    // HOTEL down the side of a building.
    column(text, h, p, yaw, o = {}) { [...text].forEach((c, i) => k.neon(c, h, [p[0], p[1] - i * h * .56, p[2]], yaw, { ...o, light: i === 2 ? (o.light ?? 18) : 0 })); }
  }; return O;
}
