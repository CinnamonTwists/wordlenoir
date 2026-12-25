import { outside } from './outside.js';
import * as T from '../../../vendor/three.js';
// The Hall of Records: granite steps, six columns, one window still lit.
export default k => {
  const O = outside(k); k.exposure = 1.15; k.envI = .12; k.bloom = [.5, .6, .85]; k.sky(0x04060c, 0x2e3a5c, { fog: .008 }); k.hemi(0x566a96, 0x2a2e3c, 1.3);
  const st = k.mat('granite', { size: 2.4, color: 0x8b8e96 }), pl = k.mat('concrete', { size: 3, color: 0x8f9198 }); k.wet(50, 16, k.mat('pavement', { size: 2.6, color: 0x5d5e62 }), [0, 0, 4], { puddle: .5 });
  for (let i = 0; i < 9; i++) k.box(20 - i * .1, .17, .42, st, [0, .085 + i * .17, -3.6 - i * .4]); k.box(20, 1.53, 8, st, [0, .765, -11.1]);
  for (let i = 0; i < 6; i++) { const x = -7.25 + i * 2.9; k.cyl(.44, .52, 6.6, pl, [x, 4.95, -8.4], null, 28); k.box(1.25, .28, 1.25, pl, [x, 1.67, -8.4]); k.box(1.2, .24, 1.2, pl, [x, 8.32, -8.4]); k.cyl(.62, .46, .26, pl, [x, 8.1, -8.4]); }
  k.box(17.4, 1.3, 2, pl, [0, 9.1, -8.6]); k.sign('HALL OF RECORDS', 1.15, [0, 9.1, -7.57], 0, { font: '700 120px "Cormorant Garamond"', color: '#f0dfb0', spacing: 26, rough: .5 }); k.spot(0xffdca8, 240, [0, 5.4, -4.6], [0, 9.2, -7.6], 62, { soft: 1, dist: 12 });
  { const s = new T.Shape([[-9, 0], [9, 0], [0, 2.9]].map(q => new T.Vector2(...q))), g = new T.ExtrudeGeometry(s, { depth: 2, bevelEnabled: false }); k.scaleUV(g, 1 / 3, 1 / 3); k.mesh(g, pl, [0, 9.75, -9.6]); }
  k.wall(17, 7.4, st, [0, 1.5, -10.6], 0, [[7.6, 0, 1.8, 3.9], [11.0, 2.6, 1.2, 2.2], [13.8, 2.6, 1.2, 2.2], [4.8, 2.6, 1.2, 2.2], [2.0, 2.6, 1.2, 2.2]]); k.box(1.8, 3.9, .1, k.mat('metal', { color: 0x4a4034, metal: .6 }), [0, 3.45, -10.75]);
  for (const [x, on] of [[3.1, 1], [5.9, 0], [-3.1, 0], [-5.9, 0]]) { k.box(1.2, 2.2, .04, on ? k.glow(0xffc56b, 1.3) : k.flat(0x0a0d14, { roughness: .1 }), [x, 5.2, -10.75], null, { cast: false }); k.sash(1.2, 2.2, [x, 5.2, -10.62], 0, { nx: 2, ny: 3 }); } k.point(0xffc56b, 26, [3.1, 5, -9.7], 8);
  for (const s of [-1, 1]) { k.box(1.6, 2.2, 3.6, st, [s * 10.6, 1.1, -5.2]); O.lamp([s * 10.6, 2.2, -4.3], { i: 170, h: 4.2, cone: .1, shadow: s < 0, model: 'lamppost' }); }
  k.spot(0xaec4f2, 5200, [-16, 17, 10], [1, 3.5, -8], 24, { shadow: true, size: 2048, near: 6, dist: 50 }); k.city([0, 0, -30], { w: 90, rows: 2, hmin: 13, hmax: 30, lit: .15 });
  k.person('dash', [-1.3, .17 * 3, -4.35], 172, { tint: 0x999999 }); k.rain([0, 0, 0], [22, 11, 14], 2600, .3); k.vapour([0, .8, -2], [22, 1.4, 6], { n: 16, size: 4, alpha: .03 });
  k.camera([-2.6, .95, 5.4], [.2, 4.2, -8], 50, { drift: [.7, .15, -.6] });
};
