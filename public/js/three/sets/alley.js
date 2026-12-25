import { outside } from './outside.js';
// Between two buildings that never see the sun: fire escape, bins, one lamp over a service door, someone at the far end.
export default k => {
  const O = outside(k); k.exposure = 1.2; k.envI = .1; k.bloom = [.55, .6, .85]; k.spot(0x9db6ea, 700, [3, 24, 9], [-1.5, 1, -9], 22, { shadow: true, size: 2048, near: 6, dist: 50 }); k.sky(0x04050a, 0x25304a, { fog: .03 }); k.hemi(0x44557c, 0x14141a, .9);
  k.wet(5, 40, k.mat('cobble', { size: 2, color: 0x6a6a6e }), [0, 0, -14], { puddle: .6 });
  O.front(20, 17, [-2.4, 0, -6], 90, { lit: .12, ground: false, tint: 0x7a6058, base: 4.4 }); O.front(20, 17, [-2.4, 0, -26], 90, { lit: .1, ground: false }); O.front(20, 19, [2.4, 0, -6], -90, { lit: .1, ground: false, tint: 0x6d5a55, base: 4.4 }); O.front(20, 14, [2.4, 0, -26], -90, { lit: .15, ground: false });
  k.city([0, 0, -44], { w: 60, rows: 2, hmin: 14, hmax: 30 }); k.neon('LOANS', 1.0, [.2, 6.2, -33], 0, { color: 0xff3a3a, light: 40, dist: 20, flick: .3, k: .7 });
  k.box(.08, 2.2, 1.1, k.mat('metal', { size: 1.4, color: 0x5a4a44, metal: .4 }), [-2.36, 1.1, -4.2]); k.box(.3, .12, 1.5, k.mat('concrete', { color: 0x777777 }), [-2.3, .06, -4.2]);
  k.model('securitylight', [-2.12, 2.75, -4.2], 90, { tint: 0x777777 }); k.bulb([-2.0, 2.68, -4.2], 0xffd08a, .07, 11, .8); k.cone([-2.0, 2.7, -4.2], [-1.75, 0, -4.2], 36, 0xffd08a, .2); k.spot(0xffcf88, 90, [-2.0, 2.7, -4.2], [-1.2, 0, -4.2], 66, { shadow: true, soft: .8, dist: 14 });
  const iron = k.flat(0x1c1a19, { metalness: .5, roughness: .6 }), F = (y, z) => { k.box(1.15, .05, 4.6, iron, [1.78, y, z]); for (let i = 0; i <= 10; i++) k.box(.025, 1, .025, iron, [1.22, y + .5, z - 2.3 + i * .46]); for (const h of [.5, 1]) k.box(.035, .035, 4.6, iron, [1.22, y + h, z]); };
  for (const [y, z] of [[4.1, -7], [7.2, -7], [10.3, -7]]) { F(y, z); for (let i = 0; i < 11; i++) k.box(.6, .03, .22, iron, [1.75, y - 2.9 + i * .28, z - 1.7 + i * .27]); k.box(.04, 4.1, .1, iron, [1.45, y - 1.55, z - .3], [43, 0, 0]); } k.model('ladder', [1.3, 1.9, -4.75], 90, { scale: 1.2, tint: 0x333333 });
  k.model('trashcan', [1.55, 0, -4.6], 20, { tint: 0x9a9a9a }); k.model('trashbag', [1.75, 0, -3.1], 60, { tint: 0x777777 }); k.model('crate', [-1.7, 0, -7.2], 14, { tint: 0x99887a }); k.model('crate2', [-1.75, 0, -8.1], 60); k.model('trashcan', [-1.6, 0, -11], 160, { tint: 0x777777, scale: .9 }); k.model('newsstack', [1.5, 0, -2.4], 30, { tint: 0x999999 });
  O.lamp([.9, 0, -24], { i: 260, shadow: false, cone: .09 }); k.person('word', [-.3, 0, -17], 6); for (const s of [-1, 1]) k.bulb([-.3 + s * .034, 1.683, -16.86], 0xff2030, .011, 12, .11);
  k.vapour([-1.1, .05, -9.5], [.9, 3.4, .9], { n: 22, size: 1.2, rise: .5, alpha: .085, color: 0xb8c0d0, drift: .2 }); k.vapour([0, .5, -15], [5, 1, 22], { n: 20, size: 3, alpha: .05 }); k.rain([0, 0, -7], [5, 11, 16], 1600, .32);
  k.camera([.35, 1.35, 1.7], [-.15, 2.1, -9], 48, { drift: [-.2, .1, -.8] });
};
