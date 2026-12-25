import { outside } from './outside.js';
import * as T from '../../../vendor/three.js';
// Hand-painted columns: the innings, five of them played.
function scoreboard(k, p, w, h) {
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 1400; c.height = 560; const F = '700 128px "Big Shoulders Display"';
  k.jobs.push(document.fonts.load(F, 'GUEST 0123').catch(() => {}).then(() => {
    x.fillStyle = '#23573a'; x.fillRect(0, 0, 1400, 560); x.fillStyle = '#f0ead6'; x.textBaseline = 'middle'; const cx = i => 470 + i * 82;
    [['', '123456789', 'R'], ['GUEST', '00102', '3'], ['HOME', '10020', '3']].forEach(([n, s, r], j) => { const y = 96 + j * 184; x.font = j ? F : F.replace('128', '84'); x.textAlign = 'left'; x.fillText(n, 50, y); x.textAlign = 'center';
      for (let i = 0; i < 9; i++) { if (j) { x.fillStyle = '#173d29'; x.fillRect(cx(i) - 34, y - 70, 68, 140); x.fillStyle = '#f0ead6'; } if (s[i]) x.fillText(s[i], cx(i), y + 4); } if (j) { x.fillStyle = '#173d29'; x.fillRect(1250, y - 70, 100, 140); x.fillStyle = '#f0ead6'; } x.fillText(r, 1300, y + 4); });
    const t = k.keep(new T.CanvasTexture(c)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; m.map = t; m.needsUpdate = true; }));
  const m = k.keep(new T.MeshStandardMaterial({ roughness: .9 })); k.mesh(new T.PlaneGeometry(w, h), m, p, null, { cast: false });
}
// Day game, nobody in the seats yet. Bleachers, a hand-turned scoreboard, more green than the city ought to have.
export default k => {
  k.exposure = 1.0; k.envI = .5; k.bloom = [.3, .7, .95]; k.sky(0x7aa4d0, 0xe8e2cc, { fog: .004 }); k.hemi(0xdce8ff, 0x6a7a4a, 1.5); k.spot(0xfff0cc, 26000, [40, 60, 30], [0, 0, -18], 34, { shadow: true, size: 2048, near: 20, dist: 160, bias: -.001, soft: .3 });
  const gr = k.mat('grass', { size: 3, color: 0x9ac070 }), dirt = k.mat('concfloor', { size: 4, color: 0xb88a5c }), wd = k.flat(0x7a9a7c, { roughness: .9 }), gw = k.flat(0x2f6a48, { roughness: .8 }); k.floor(140, 120, gr, [0, 0, -40]); const ring = k.mesh(k.scaleUV(new T.CircleGeometry(15, 64), 7, 7), dirt, [0, .012, -8], [-90, 0, 0], { cast: false }); { const d = k.floor(15, 15, gr, [0, .022, -8]); d.rotation.set(-Math.PI / 2, 0, Math.PI / 4); } k.mesh(new T.CircleGeometry(1.6, 40), dirt, [0, .035, -8], [-90, 0, 0], { cast: false });
  const chalk = k.flat(0xe8e6de, { roughness: 1 }); for (const s of [-1, 1]) k.box(.1, .01, 60, chalk, [s * 21, .03, -18.5], [0, -s * 45, 0]); for (const [x, z] of [[-10.6, -8], [10.6, -8], [0, -18.6], [0, 2.4]]) k.box(.45, .1, .45, chalk, [x, .06, z], [0, 45, 0]);
  k.box(74, 3.4, .4, gw, [0, 1.7, -44]); for (let i = 0; i < 11; i++) { k.box(26, .12, .6, wd, [-23, 3.2 + i * .5, -46 - i * .85]); k.box(22, .12, .6, wd, [26, 3.2 + i * .5, -46 - i * .85]); } k.box(26, 6, .3, gw, [-23, 6, -56]); k.box(22, 6, .3, gw, [26, 6, -56]);
  k.box(15, 8.4, 1, gw, [2, 8.4, -46]); k.box(15.5, .5, 1.2, wd, [2, 12.8, -46]); for (const x of [-4.5, 8.5]) k.box(.5, 5, .5, wd, [x, 2.5, -46]); scoreboard(k, [2, 7.7, -45.4], 14, 5.6); k.sign('MUNICIPAL PARK', 1.2, [2, 11.6, -45.4], 0, { font: '400 120px "Limelight"', color: '#f0ead6' }); k.cyl(.07, .09, 7, k.flat(0xd8d8d0), [2, 16, -46]); k.box(2.6, 1.5, .03, k.flat(0xb03a34), [3.4, 18.6, -46], [0, 12, 0]);
  for (const x of [-32, 34]) { for (const s of [-1.6, 1.6]) k.box(.35, 22, .35, k.flat(0x4a5450), [x + s, 11, -50]); for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) k.cyl(.42, .3, .3, k.flat(0xc8ccc8, { metalness: .4 }), [x - 2.5 + c, 21 + r * 1.0, -49.6], [70, 0, 0], 14); k.box(6.6, 3.4, .2, k.flat(0x4a5450), [x, 22, -50]); }
  k.city([0, 0, -90], { w: 200, rows: 2, hmin: 10, hmax: 28, lit: 0, face: 0xb8c2d0, haze: 0xdce8f8 }); const rl = k.flat(0x35503e, { roughness: .6 }); k.box(9, .09, .12, rl, [0, 1.0, 3.6]); for (let i = 0; i < 7; i++) k.box(.07, 1, .07, rl, [-3.6 + i * 1.2, .5, 3.6]); k.box(9, .5, .06, gw, [0, .32, 3.6]); k.model('baseball', [.75, 1.045, 3.6], 30, { scale: 1.1 }); k.model('bat', [-.9, .05, 3.42], 0, { rot: [-10, 0, 8], scale: 1.1 }); k.model('fedora', [1.25, 1.045, 3.6], 30, { tint: 0x9a8a78 });
  k.camera([.3, 1.62, 6.0], [.7, 4.6, -30], 46, { drift: [.35, .05, -.4] });
};
