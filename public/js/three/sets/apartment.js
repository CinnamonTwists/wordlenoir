import { smallprops } from './props.js'; import { outside } from './outside.js';
// A furnished room by the week. The sign across the street does the lighting.
export default k => {
  const P = smallprops(k), O = outside(k); k.exposure = 1.15; k.envI = .15; k.bloom = [.5, .6, .88]; const pap = k.mat('wallpaper', { size: 1.5, color: 0x8a7a62 }), tr = k.mat('panel', { size: 1.2, color: 0x4a3626 });
  k.floor(6.4, 6, k.mat('woodfloor', { size: 1.8, color: 0x7a5c44, rough: .75 })); k.ceil(6.4, 6, k.mat('plaster', { size: 2.6, color: 0x5a564c }), [0, 2.9, 0]); k.wall(6.4, 2.9, pap, [0, 0, -2.6], 0, [[2.3, .8, 1.5, 1.65]]); k.wall(6, 2.9, pap, [-3, 0, 0], 90); k.wall(6, 2.9, pap, [3, 0, 0], -90); for (const [w, x, z, y] of [[6.4, 0, -2.585, 0], [6, -2.985, 0, 90], [6, 2.985, 0, -90]]) k.rail(w, .16, .03, tr, [x, .08, z], y);
  const X = -.15, Y = 1.625; k.sash(1.5, 1.65, [X, Y, -2.68], 0, { nx: 2, ny: 2 }); k.glass(1.5, 1.65, [X, Y, -2.72], 0, { alpha: .1, drops: .6 }); k.box(1.8, .05, .2, tr, [X, .78, -2.52]); for (const s of [-1, 1]) k.box(.09, 1.75, .05, tr, [X + s * .8, Y, -2.57]); k.box(1.7, .1, .05, tr, [X, 2.5, -2.57]); k.slats(1.46, .7, [X, 2.1, -2.55], 0, { tilt: 30, missing: .1 });
  k.sky(0x060814, 0x2c3350); O.front(16, 15, [0, -7, -9.5], 0, { lit: .2, ground: false }); O.column('HOTEL', 1.15, [-.35, 3.0, -6.4], 0, { color: 0xff2430, light: 0, k: .9 }); k.rain([0, -1, -5.4], [7, 7, 4], 500, .3);
  const R = k.spot(0xff2a34, 1100, [1.0, 3.0, -8.6], [-.4, .9, 0], 17, { shadow: true, size: 2048, soft: .2, near: 4, dist: 16 }); k.tick(t => { R.intensity = k.calm ? 900 : 1100 * (Math.sin(t * 1.7) > -.55 ? 1 : .16); });
  k.model('bed', [-2.05, 0, -1.3], 0, { tint: 0xb0a48e }); k.model('nightstand', [-1.2, 0, -2.2], 0, { tint: 0x7a6450 }); k.model('radio', [-1.2, .62, -2.25], 10, { scale: .72 });
  k.model('armchair', [1.75, 0, -1.55], -32, { tint: 0x7a5a48 }); k.model('suitcase', [.75, 0, -.9], 24, { tint: 0x9a8a76 }); k.model('sink', [2.72, .62, -.2], -90, {}); k.model('woodchair', [-.25, 0, -1.75], 200, { tint: 0x5a4636 }); k.model('frame', [1.75, 1.55, -2.57], 0, { scale: .8 }); k.model('fedora', [1.72, .47, -1.45], 20, { tint: 0x4a443c });
  k.cyl(.004, .004, .7, P.black, [.55, 2.55, -.7]); k.bulb([.55, 2.15, -.7], 0xffd9a0, .045, 8, .4); k.spot(0xffc98a, 26, [.55, 2.15, -.7], [.55, 0, -.7], 80, { shadow: true, soft: 1, dist: 7, near: .1 }); k.point(0xffc98a, 4, [.55, 2.05, -.7], 6);
  k.hemi(0x52607e, 0x3a2c20, 1.3); k.camera([.85, 1.5, 1.75], [-.35, 1.2, -2.4], 50, { drift: [-.35, .03, -.3] });
};
