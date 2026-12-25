// Every 3D location as a picture → public/assets/stills/<name>.webp (1600×900). The game shows a still first, keeps it where there's no
// WebGL, and uses nothing else when it runs fast (#speed400). Falling rain is left out: the game draws its own over a still.
//   node build-stills.mjs            all of them        node build-stills.mjs hub vault   just these
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import sharp from 'sharp'; import { serve, browser } from './cdp.mjs';
const A = path.dirname(fileURLToPath(import.meta.url)), OUT = path.resolve(A, '../../public/assets/stills'), all = [...fs.readFileSync(path.resolve(A, '../../public/js/three/sets/index.js'), 'utf8').split('fromEntries(')[1].matchAll(/'([a-z]+)'/g)].map(m => m[1]), names = process.argv.length > 2 ? process.argv.slice(2) : all;
fs.mkdirSync(OUT, { recursive: true }); const s = await serve([['/pub/', path.join(A, '../../public')], ['/', A + '/pages']]); let i = 0, bad = 0;
const limit = p => { let t; return Promise.race([p, new Promise((_, x) => { t = setTimeout(() => x(new Error('no answer in 30 s')), 30000); })]).finally(() => clearTimeout(t)); };
await Promise.all([0, 1].slice(0, names.length).map(async () => {
  let b, p; const open = async () => { b = await browser({ w: 1600, h: 900 }); p = await b.page(`${s.url}/set.html`, { w: 1600, h: 900 }); await p.until('window.ok'); }; await open();
  while (i < names.length) { const n = names[i++];
    try { await limit(p.ev(`(async()=>{await E.load('${n}',{});E.ready('${n}').rainAmt.value=0;await go('${n}');E.draw(.01)})()`)); const { data } = await limit(p.send('Page.captureScreenshot', { format: 'png' })); const r = await sharp(Buffer.from(data, 'base64')).webp({ quality: 80, effort: 6 }).toFile(`${OUT}/${n}.webp`); console.log(n, (r.size / 1024 | 0) + ' KB'); }
    catch (e) { bad++; console.log('FAIL', n, e.message.slice(0, 300)); await b.close(); await open(); } }
  await b.close();
}));
s.close(); process.exit(bad ? 1 : 0);
