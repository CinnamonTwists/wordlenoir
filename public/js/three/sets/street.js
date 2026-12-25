import { outside } from './outside.js';
// The boulevard after midnight: wet road, one lamp, a parked car and somebody waiting by it.
export default k => {
  const O = outside(k); k.exposure = 1.15; k.envI = .12; k.bloom = [.55, .6, .85];
  k.sky(0x04060d, 0x2b3552, { fog: .016 }); k.moon([-9, 21, -60], 2.6, 1.6); k.hemi(0x4a5a80, 0x14151e, .8);
  k.wet(9.4, 70, k.mat('asphalt', { size: 3.5, color: 0x5a5c62 }), [0, 0, -22], { puddle: .55 });
  const pave = k.mat('pavement', { size: 2.2, color: 0x6e6c68, rough: .6 }); for (const s of [-1, 1]) { k.box(3.6, .16, 70, pave, [s * 6.5, .08, -22]); O.kerb(70, [s * 4.72, .08, -22]); }
  O.front(13, 15, [-8.2, 0, -2], 90, { lit: .3 }); O.front(14, 20, [-8.2, 0, -16], 90, { lit: .22, tint: 0x6f5a55 }); O.front(16, 17, [-8.2, 0, -31.5], 90, { lit: .3 });
  O.front(12, 18, [8.2, 0, -5], -90, { lit: .25, tint: 0x75605a }); O.front(15, 14, [8.2, 0, -19], -90, { lit: .35 }); O.front(16, 22, [8.2, 0, -35], -90, { lit: .2 });
  k.city([0, 0, -52], { w: 90, rows: 3, hmin: 12, hmax: 34, lit: .24 });
  O.shop(4.2, 2.1, [8.15, .16, -6.5], -90, { name: 'PAWN & LOAN', k: .55 }); O.shop(3.6, 2.1, [-8.15, .16, -13], 90, { name: 'DRUGS', color: 0xa9d8c8, k: .4 }); k.point(0xffc98a, 14, [6.4, 1.8, -6.5], 8);
  O.column('HOTEL', 1.5, [6.4, 9.6, -12.2], 0, { color: 0xff2f3f, light: 90, dist: 24, flick: .2, k: .8 }); k.neon('BAR', .8, [-6.7, 4.3, -20], 0, { color: 0x3fa9ff, light: 26, dist: 14, k: .8 });
  O.lamp([-4.95, .16, -4.6], { i: 210, cone: .1 }); O.lamp([4.95, .16, -17], { i: 150, shadow: false }); O.lamp([-4.95, .16, -30], { i: 120, shadow: false });
  O.car('sedan', [3.3, 0, -9], 3, { lights: true, tint: 0x33353a }); O.car('buick', [-3.5, 0, -15], 180, { tint: 0x555560 });
  k.person('dash', [-3.75, .16, -4.1], 58, { tint: 0x9a9a9a }); k.model('hydrant', [5.2, .16, -2.6], 0, { tint: 0x777777, scale: .8 }); k.model('trashcan', [-7.2, .16, -5.8], 30, { tint: 0x888888 });
  for (const z of [-7, -13, -22]) k.vapour([(k.rnd() - .5) * 3, .05, z], [.8, 2.4, .8], { n: 10, size: .9, rise: .35, alpha: .05, color: 0xaab4c8, drift: .2 });
  k.vapour([0, .8, -18], [16, 1.4, 34], { n: 26, size: 5, alpha: .035 }); k.rain([0, 0, -8], [18, 9, 24], 3200, .34);
  k.camera([.9, 1.25, 4.6], [-.35, 2.2, -10], 46, { drift: [-.5, .12, -.7] });
};
