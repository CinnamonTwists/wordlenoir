import * as T from '../../../vendor/three.js';
import { officeRoom, TOP } from './office-room.js';

// The main menu, in the round: Dash's office, where every menu entry is a thing you can reach for. k.items (by menu button id) is what
// three/hub.js needs: { pick: what the mouse can hit, at: where the label hangs, cam: how the lens leans in, act(t): the object's move, 0 → 1 }.
const FACES = [['PELL', 'L. PELL'], ['DELLA', 'D. MARSH'], ['GUS', 'G. FAIRWEATHER'], ['CELESTE', 'C. AVERY'], ['BRANDT', 'T. BRANDT'], ['PIKE', 'W. PIKE'], ['QUIST', 'M. QUIST'], ['GREY', 'S. GREY'], ['LOLA', 'L. VANCE'], ['THORNE', 'E. THORNE']];
const ease = t => t * t * (3 - 2 * t);

export default k => {
  const R = officeRoom(k, { lamp: 1.25 }), P = R.P, V = (...a) => new T.Vector3(...a), items = k.items = {};
  k.camera([-.05, 1.66, 2.3], [.05, 1.17, -1.2], 48, { drift: [.1, .02, -.05], portrait: true });
  k.bloom = [.4, .5, .95];

  // ---- Continue: the open case file under the lamp ----
  const file = P.folder([-.33, TOP, .10], -7, { label: 'CASE FILE' }); file.userData.pick = 'mContinue';
  items.mContinue = { pick: file, at: V(-.2, TOP + .05, .3), cam: { from: [-.2, 1.52, .95], at: [-.2, TOP, .06], fov: 40 }, act: t => { file.userData.cover.rotation.z = ease(t) * 2.9; } };
  // ---- New Game: the telephone. It rings when you lean in ----
  const phone = k.model('phone', [-.62, TOP, .24], 24, { scale: 1.02, onLoad: m => m.traverse(o => { if (o.isMesh && /phone/.test(o.material.name)) items.mNewGame.hand = o; }) }); phone.userData.pick = 'mNewGame';
  items.mNewGame = { pick: phone, at: V(-.66, TOP + .19, .24), cam: { from: [-.42, 1.32, 1.12], at: [-.6, TOP + .06, .22], fov: 38 }, act: t => { const h = items.mNewGame.hand; if (h) { h.position.y = (h.userData.y ??= h.position.y) + ease(t) * .16; h.rotation.z = ease(t) * .5; } }, buzz: t => { const h = items.mNewGame.hand; if (h) h.rotation.y = Math.sin(t * 95) * .012; phone.rotation.z = Math.sin(t * 80) * .006; } };
  // ---- Random Case: the typewriter, a fresh sheet in it ----
  const type = k.model('typewriter', [.42, TOP, .02], -14, { scale: 1.0 }); type.userData.pick = 'mRandom';
  const sheet = new T.Group(); type.add(sheet); sheet.position.set(.02, .235, -.135); sheet.rotation.x = -.22; const pm = k.flat(0xb8af9a, { roughness: .95, side: T.DoubleSide }); P.M(sheet, new T.PlaneGeometry(.2, .17), pm, [0, .075, 0]); const txt = k.sign('', .1, [0, .09, .0015], 0, { font: '400 44px "Special Elite"', color: '#26211a', lines: ['RANDOM CASE', '_ _ _ _ _', 'six suspects'] }); sheet.add(txt);
  items.mRandom = { pick: type, at: V(.46, TOP + .42, -.12), cam: { from: [.36, 1.36, .98], at: [.42, TOP + .14, 0], fov: 38 }, act: t => { sheet.position.x = .02 - .05 * ease(t); type.position.y = TOP + Math.abs(Math.sin(t * 40)) * .0016 * (1 - t); } };
  // ---- Chapter Select: the filing cabinet ----
  const cab = R.cab; cab.userData.pick = 'mChapters'; let drawer = null, dz = 0; const inside = new T.Group();
  cab.children; k.late.push(() => cab.traverse(o => { if (/_D_/.test(o.name) && !drawer) { drawer = o; dz = o.position.z; o.add(inside); const inv = o.matrixWorld.clone(); } }));
  const man = k.flat(0xc4a05e, { roughness: .92 }), files = new T.Group(); cab.add(files); for (let i = 0; i < 11; i++) P.M(files, new T.BoxGeometry(.335, .22, .004), man, [0, 1.235 + (i % 3) * .006, .16 - i * .035], [-6 - k.rnd() * 5, 0, 0]);
  for (const [i, x] of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].entries()) P.M(files, new T.BoxGeometry(.062, .026, .004), man, [-.125 + (i % 5) * .062, 1.36, .15 - i * .037], [-7, 0, 0]);
  items.mChapters = { pick: cab, at: V(-2.62, 1.62, -1.95), cam: { from: [-1.62, 1.86, -.35], at: [-2.62, 1.18, -2.0], fov: 44 }, act: t => { const s = ease(t) * .36; if (drawer) drawer.position.z = dz + s; files.position.z = s - .02; files.visible = t > .02; } };
  // ---- Dossier: the corkboard, ten faces and a lot of red string ----
  const BX = -1.44, BY = 1.72, BW = 1.95, BH = 1.12, board = P.G([BX, BY, -2.56]); board.userData.pick = 'mDossier'; const frame = k.mat('panel', { size: .8, color: 0x6a4a30 });
  P.M(board, new T.BoxGeometry(BW, BH, .02), k.mat('concrete', { size: .7, color: 0xb57a42, bump: 1.4 })); for (const s of [-1, 1]) { P.M(board, new T.BoxGeometry(BW + .1, .05, .045), frame, [0, s * (BH / 2 + .02), .008]); P.M(board, new T.BoxGeometry(.05, BH, .045), frame, [s * (BW / 2 + .02), 0, .008]); }
  const pins = [], redM = k.flat(0xc0141c, { roughness: .35, emissive: 0x400408 }), str = k.flat(0xb3121b, { roughness: .8, emissive: 0x3a0306 }); k.mugs = [];
  FACES.forEach(([key, name], i) => { const x = -.76 + (i % 5) * .38 + (k.rnd() - .5) * .04, y = (i < 5 ? .29 : -.29) + (k.rnd() - .5) * .05, c = document.createElement('canvas'); c.width = 220; c.height = 270; const t = k.keep(new T.CanvasTexture(c)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    const m = k.keep(new T.MeshStandardMaterial({ map: t, roughness: .55 })), o = P.M(board, new T.PlaneGeometry(.235, .288), m, [x, y, .016 + .004], [0, 0, (k.rnd() - .5) * 9]); o.userData.mug = i; k.mugs.push(o); const pin = [x + .01, y + .128, .034]; pins.push(pin); P.M(board, new T.SphereGeometry(.0095, 12, 10), redM, pin);
    const draw = (img, open) => { const g = c.getContext('2d'); g.fillStyle = '#ddd5c0'; g.fillRect(0, 0, 220, 270); const q = g.createLinearGradient(0, 10, 0, 222); q.addColorStop(0, '#8d8778'); q.addColorStop(1, '#3f3b34'); g.fillStyle = q; g.fillRect(12, 12, 196, 206); g.save(); g.beginPath(); g.rect(12, 12, 196, 206); g.clip(); if (img) { g.filter = open ? 'grayscale(1) contrast(1.1)' : 'brightness(0)'; g.drawImage(img, 14, 6, 192, 227); } g.restore(); g.filter = 'none'; g.fillStyle = '#26211a'; g.font = '400 21px "Special Elite"'; g.textAlign = 'center'; g.fillText(open ? name : '— ? —', 110, 250); t.needsUpdate = true; };
    let img = null, was = null; const im = new Image(); k.jobs.push(new Promise(r => { im.onload = () => { img = im; r(); }; im.onerror = r; im.src = new URL(`../../../assets/cast/${key}.webp`, import.meta.url).href; })); k.onVars(v => { const open = (v.reached || 0) > i; if (was !== open) { was = open; draw(img, open); } }); });
  const link = (a, b) => { const p = V(...a), q = V(...b), n = p.distanceTo(q), m = p.clone().lerp(q, .5); m.y -= n * .035; m.z += .006; P.M(board, new T.TubeGeometry(new T.QuadraticBezierCurve3(p, m, q), 10, .0021, 5), str); }; const hubPin = [.01, .005, .036];
  for (const p of pins) link(p, hubPin); link(pins[0], pins[1]); link(pins[3], pins[8]); P.M(board, new T.SphereGeometry(.012, 12, 10), redM, hubPin); const card = P.G([0, 0, 0]); board.add(card); P.M(card, new T.BoxGeometry(.2, .1, .002), k.flat(0xe6dcc4, { roughness: .95 }), [0, -.03, .017], [0, 0, -3]); const q5 = k.sign('_ _ _ _ _ ?', .06, [0, -.035, .02], 0, { font: '900 70px "Big Shoulders Display"', color: '#8f1219' }); q5.rotation.z = -.05; card.add(q5);
  items.mDossier = { pick: board, at: V(BX, BY + BH / 2 + .1, -2.5), cam: { from: [-1.0, 1.72, -.78], at: [BX + .1, BY, -2.56], fov: 48 }, act: () => {} };
  k.model('indlamp', [BX, 2.62, -2.35], 0, { scale: .5, rot: [28, 0, 0] }); k.spot(0xffdfae, 6, [BX, 2.72, -1.62], [BX, 1.62, -2.56], 50, { soft: .8, dist: 3.4 });
  // ---- Settings: the radio on the safe ----
  const radio = k.model('radio', [2.60, .775, -1.86], -26, { onLoad: m => m.traverse(o => { if (!o.isMesh) return; if (/Glass/.test(o.name)) { o.material = k.keep(new T.MeshBasicMaterial({ color: new T.Color(1.5, .86, .26), transparent: true, opacity: .3, blending: T.AdditiveBlending, depthWrite: false })); items.mSettings.dial = o; } if (/Dial_(Volume|Tone|Band_)/.test(o.name)) (items.mSettings.knobs ||= []).push(o); }) }); radio.userData.pick = 'mSettings';
  const glow = k.point(0xffa540, .35, [2.42, .92, -1.55], 1.4); items.mSettings = { pick: radio, at: V(2.55, 1.13, -1.84), cam: { from: [1.72, 1.32, -.62], at: [2.62, .9, -1.9], fov: 38 }, act: t => { glow.intensity = .3 + .25 * ease(t); for (const o of items.mSettings.knobs || []) o.rotation.z = ease(t) * 2.2; } };

  // ---- things that are only there because he is ----
  k.lamp = R.lights; k.ceiling = R.ceiling; k.toys = {}; const toy = (id, g) => { g.userData.pick = 'toy:' + id; k.toys[id] = g; return g; };
  toy('lamp', R.lamp); toy('glass', P.whiskey([.12, TOP, -.2])); toy('bottle', k.model('whisky', [.04, TOP, -.32], 30)); P.ashtray([.06, TOP, .32]); toy('fan', k.model('fan', [-2.95, 1.4, -1.45], 60)); toy('hat', k.model('fedora', [.80, TOP, .20], 40, { tint: 0x5a5148 }));
  k.model('newspaper', [.74, TOP, -.24], 24); k.model('revolver', [-.05, TOP + .003, -.05], 160, { scale: .85, rot: [0, 160, 0] }); k.model('lighter', [.17, TOP, .36], 40);
  toy('clock', P.clock([-.17, 2.2, -2.59], 0, 1.05));
  k.model('deskchair', [.05, 0, -.95], 10); k.model('trashcan', [1.45, 0, -.5], 0, { scale: .3, tint: 0x777777 }); k.model('armchair', [2.25, 0, .95], -125, { tint: 0x8a6d58 });
  // light that follows what you're looking at
  k.follow = k.spot(0xffe2b8, 0, [0, 2.9, .9], [0, TOP, 0], 16, { soft: .9, dist: 7 });
  k.vapour([0, 1.5, -.5], [5, 1.4, 3], { n: 14, size: 1.7, color: 0x9fb0d8, alpha: .016 });
};
