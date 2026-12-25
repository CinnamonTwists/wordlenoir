// The office itself, shared by the `office` location, the board's backdrop and the menu (hub.js). Back wall (−z): the corkboard on the left,
// the big window on the right. Desk in the middle, filing cabinets in the left corner, the safe with the radio on it in the right one.
import { smallprops } from './props.js';
export const TOP = .782;   // height of the desktop
export function officeRoom(k, { lamp = 1 } = {}) {
  const wallM = k.mat('plaster', { size: 2.4, color: 0x7d765c }), wood = k.mat('panel', { size: 1.6, color: 0x5a4030 }), dark = k.mat('panel', { size: 1.2, color: 0x3d2c20 }), P = smallprops(k), parts = {};
  k.exposure = 1.1; k.envI = .2; k.bloom = [.42, .5, .9];
  k.floor(7.4, 7, k.mat('woodfloor', { size: 1.8, color: 0x9a7656, rough: .7 }), [0, 0, .4]); k.ceil(7.4, 7, k.mat('plaster', { size: 3, color: 0x4a4840 }), [0, 3.1, .4]);
  const WX = 1.35, WY = .92, WW = 2.35, WH = 1.75;
  k.wall(7.4, 3.1, wallM, [0, 0, -2.6], 0, [[3.7 + WX - WW / 2, WY, WW, WH]]); k.wall(7, 3.1, wallM, [-3.2, 0, .4], 90); k.wall(7, 3.1, wallM, [3.2, 0, .4], -90); k.wall(7.4, 3.1, wallM, [0, 0, 3.9], 180);
  for (const [w, x, z, y] of [[7.4, 0, -2.585, 0], [7, -3.185, .4, 90], [7, 3.185, .4, -90]]) { k.rail(w, .18, .035, dark, [x, .09, z], y); k.rail(w, .06, .03, dark, [x, 2.78, z], y); }
  k.box(WW + .34, .06, .26, dark, [WX, WY - .03, -2.5]); k.box(WW + .28, .12, .06, dark, [WX, WY + WH + .06, -2.57]); for (const s of [-1, 1]) k.box(.11, WH, .06, dark, [WX + s * (WW / 2 + .055), WY + WH / 2, -2.57]);
  k.sash(WW, WH, [WX, WY + WH / 2, -2.68], 0, { nx: 3, ny: 2 }); k.glass(WW, WH, [WX, WY + WH / 2, -2.71], 0, { alpha: .1, drops: .55 });
  k.slats(WW - .06, WH * .62, [WX, WY + WH * .69, -2.52], 0, { tilt: 20, gap: .062, missing: .04 });
  // the city outside, and the hotel sign that never sleeps
  k.sky(0x070a16, 0x34406a); k.city([0, -22, -26], { w: 90, rows: 4, hmin: 14, hmax: 44, lit: .2, k: 1.2 }); k.rain([1, -2, -5.2], [9, 8, 4], 600, .3);
  k.neon('HOTEL', .8, [2.35, 1.62, -5.4], 0, { color: 0xff2f3f, light: 12, dist: 10, flick: .25 });
  // streetlight through the blinds, across the desk and the floor
  k.spot(0xa9bff0, 110, [4.0, 4.7, -7.4], [-.3, .4, .4], 14, { shadow: true, size: 2048, soft: .15, near: 3, dist: 17 });
  k.shaft([[WX - WW / 2, WY, -2.5], [WX + WW / 2, WY, -2.5], [WX + WW / 2, WY + WH, -2.5], [WX - WW / 2, WY + WH, -2.5]], [-.52, -.5, 1], 3.2, 0x8fa8d8, .02);
  // the desk: the model is too tall for its width, so its lamp and papers are lowered onto a shorter carcass
  parts.desk = k.model('desk', [0, 0, 0], 180, { scale: [1, .68, 1], rough: .62, onLoad: m => m.traverse(o => { if (o.isMesh && o.material.name === 'props') o.visible = false; }) });
  const L = parts.lamp = P.bankersLamp([-.74, TOP, -.18], 18);
  const lights = parts.lights = []; if (lamp) { lights.push(k.spot(0xffcf8a, 1.5 * lamp, [-.70, TOP + .37, -.13], [-.52, 0, .16], 62, { soft: .75, shadow: true, size: 1024, near: .06, dist: 5 }), k.point(0xffb866, .22 * lamp, [-.7, TOP + .30, -.05], 2.2)); }
  parts.ceiling = k.spot(0xffd9a6, 26 * lamp, [-.2, 3.0, .9], [0, .7, -.1], 26, { soft: 1, dist: 6 });   // the ceiling light, turned low
  // furniture
  parts.cab = k.model('filecab', [-2.72, 0, -2.18], 8, { tint: 0xc9c6b0 }); k.model('filecab2', [-3.0, 0, -1.45], 90, { tint: 0x9a9a8c });
  k.model('safe', [2.72, 0, -2.0], -28, { scale: .86, tint: 0x8c8c88 });
  k.model('coatrack', [2.85, 0, 1.55], 0, { tint: 0x8a7460 }); k.model('bookcase', [2.9, 0, .1], -90, { tint: 0xab9580 });
  k.hemi(0x6a789c, 0x2a1c12, .75);
  return { ...parts, L, P, win: { x: WX, y: WY, w: WW, h: WH } };
}
