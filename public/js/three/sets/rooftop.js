import { outside } from './outside.js';
// Above it all: a water tower, a tar roof, searchlights looking for somebody.
export default k => {
  const O = outside(k); k.exposure = 1.15; k.envI = .12; k.bloom = [.5, .6, .85]; k.sky(0x05070f, 0x37456b, { fog: .006 }); k.moon([15, 31, -80], 4.2, 1.8); k.hemi(0x5a6c98, 0x1c1e28, 1.0);
  k.wet(26, 18, k.mat('asphalt', { size: 3, color: 0x54565c }), [0, 0, -4], { puddle: .55 });
  const br = k.mat('brick', { size: 2, color: 0x6d5850 }), cp = k.mat('concrete', { color: 0x8a8780 }); k.box(26, 1.0, .35, br, [0, .5, -11]); k.box(26, .14, .55, cp, [0, 1.05, -11]); for (const s of [-1, 1]) { k.box(.35, 1, 18, br, [s * 12, .5, -3]); k.box(.55, .14, 18, cp, [s * 12, 1.05, -3]); }
  k.model('watertower', [-5.2, 0, -7.6], 20, { tint: 0x8a7a6c }); k.box(3.2, 2.7, 3, br, [6.4, 1.35, -7.4]); k.box(3.6, .16, 3.4, cp, [6.4, 2.75, -7.4]); k.box(1.0, 2.1, .08, k.mat('metal', { color: 0x5b5a58, metal: .4 }), [6.1, 1.05, -5.87]); k.bulb([6.1, 2.42, -5.72], 0xffd08a, .06, 12, .7); k.spot(0xffcf88, 60, [6.1, 2.4, -5.65], [5.6, 0, -3.8], 60, { shadow: true, soft: .8, dist: 12 }); k.cone([6.1, 2.4, -5.65], [6.0, 0, -5.0], 38, 0xffcf88, .13);
  for (const [x, z, h] of [[1.7, -8.6, 1.6], [2.5, -9.2, 1.1], [-9.2, -5, 1.8]]) { k.cyl(.14, .14, h, k.mat('metal', { color: 0x777777, metal: .6 }), [x, h / 2, z]); k.cyl(.02, .24, .22, k.mat('metal', { color: 0x777777, metal: .6 }), [x, h + .16, z]); }
  k.vapour([1.7, 1.7, -8.6], [.4, 3, .4], { n: 16, size: .9, rise: .4, alpha: .07, color: 0xb8c0d0, drift: .3 });
  k.city([0, -34, -26], { w: 130, rows: 5, step: 13, hmin: 20, hmax: 52, lit: .26, k: 1.3 }); k.neon('EMPIRE', 3.4, [16, 7.5, -46], -8, { color: 0xffa52f, light: 0, k: .8 }); k.neon('GAZETTE', 2.4, [-19, 5.5, -40], 8, { color: 0xff4a3a, light: 0, k: .7 });
  for (const [x, z, a, s] of [[-26, -70, .3, .13], [10, -80, -.2, .1], [34, -76, .4, .16]]) { const c = k.cone([x, -10, z], [x + 10, 60, z - 10], 3.2, 0xbfd0ff, .5); k.tick(t => { if (!k.calm) { c.rotation.z += Math.cos(t * s + x) * s * .004; } }); }
  k.person('dash', [-.9, 0, -8.9], 168, { tint: 0xaaaaaa }); k.spot(0xaec4f2, 2600, [14, 20, -26], [-1, 1, -8], 20, { shadow: true, size: 2048, near: 4, dist: 40 }); k.rain([0, 0, -6], [22, 11, 18], 2400, .3);
  k.camera([2.2, 1.7, 1.6], [-1.1, 2.6, -11], 50, { drift: [-.8, .2, -.5] });
};
