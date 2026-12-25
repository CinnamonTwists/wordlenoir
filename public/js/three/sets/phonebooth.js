import { outside } from './outside.js';
import * as T from '../../../vendor/three.js';
// The only light on the block: a booth, a phone, and the rain on the glass.
export default k => {
  const O = outside(k); k.exposure = 1.2; k.envI = .12; k.bloom = [.55, .6, .85]; k.sky(0x04060c, 0x26304a, { fog: .024 }); k.hemi(0x46587f, 0x15151c, .8);
  k.wet(30, 24, k.mat('pavement', { size: 2.4, color: 0x5f5f62 }), [0, 0, -4], { puddle: .55 }); O.front(26, 13, [0, 0, -7.6], 0, { lit: .13, tint: 0x6f5a54, base: 4.2 }); O.shop(4.4, 2.1, [-7, .0, -7.55], 0, { name: 'LAUNDRY', k: .12 });
  const w = .98, h = 2.35, g = k.mat('panel', { size: .8, color: 0x5a2a20 }), X = 1.05, Z = -2.2, post = (x, z) => k.box(.09, h, .09, g, [X + x * w / 2, h / 2, Z + z * w / 2]);
  for (const a of [-1, 1]) for (const b of [-1, 1]) post(a, b); k.box(w + .16, .32, w + .16, g, [X, h + .1, Z]); k.box(w + .28, .06, w + .28, g, [X, h + .28, Z]); k.box(w, .5, .05, g, [X, .27, Z - w / 2]); for (const s of [-1, 1]) k.box(.05, .5, w, g, [X + s * w / 2, .27, Z]); k.box(w + .1, .08, w + .1, k.mat('concrete', { color: 0x888888 }), [X, .04, Z]);
  for (const y of [1.1, 1.65]) { k.box(w, .035, .035, g, [X, y, Z - w / 2]); for (const s of [-1, 1]) k.box(.035, .035, w, g, [X + s * w / 2, y, Z]); }
  k.glass(w, 1.65, [X, 1.35, Z - w / 2], 0, { alpha: .08 }); for (const s of [-1, 1]) k.glass(w, 1.65, [X + s * w / 2, 1.35, Z], 90, { alpha: .08, drops: .8 });
  for (const [x, z, y] of [[0, w / 2 + .085, 0], [w / 2 + .085, 0, 90], [-w / 2 - .085, 0, -90]]) k.sign('TELEPHONE', .2, [X + x, h + .1, Z + z], y, { font: '900 120px "Big Shoulders Display"', color: '#241208', bg: '#ffe0a0', lit: true, k: 1.5, spacing: 10 });
  k.box(.3, .5, .16, k.flat(0x101012, { metalness: .4, roughness: .3 }), [X, 1.42, Z - w / 2 + .12]); k.model('phone', [X, 1.02, Z - w / 2 + .2], 0, { scale: .9 }); k.box(.5, .04, .3, g, [X, 1.0, Z - w / 2 + .18]);
  const L = k.spot(0xffe0a6, 46, [X, h - .06, Z], [X, 0, Z], 74, { shadow: true, soft: .6, dist: 12, near: .08 }); k.bulb([X, h - .1, Z], 0xffe6b4, .07, 12, .7); k.point(0xffdca0, 7, [X, 1.7, Z + .1], 9);
  O.lamp([-5.4, 0, -4.8], { i: 90, shadow: false, cone: .07 }); O.car('buick', [-3.6, 0, -4.9], 82, { tint: 0x3a3a40 }); k.model('newsstack', [2.3, 0, -2.9], 40, { tint: 0x999999 }); k.neon('EAT', 1.1, [7.2, 4.4, -7.2], 0, { color: 0x36d0c0, light: 26, dist: 14, flick: .2, k: .7 });
  k.vapour([0, .5, -4], [16, 1, 8], { n: 18, size: 3.4, alpha: .035 }); k.rain([0, 0, -1.5], [14, 8, 10], 2600, .36);
  k.camera([-1.15, 1.35, 2.5], [.4, 1.5, -2.4], 46, { drift: [.35, .04, -.35] });
};
