// Screenshots of 3D locations: node shot-sets.mjs <outDir> <name…>  [W=1600 H=900 Q=high EXT=jpg JOBS=2 CAM='x,y,z,x,y,z,fov']
// Each worker has its own browser (a background tab never finishes a screenshot), and one stuck location can't hold up the rest.
import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { serve, browser } from './cdp.mjs';
const A = path.dirname(fileURLToPath(import.meta.url)), [out, ...names] = process.argv.slice(2), { env } = process, W = +env.W || 1600, H = +env.H || 900, EXT = env.EXT || 'jpg', LIMIT = 30000;
const s = await serve([['/pub/', path.join(A, '../../public')], ['/', A + '/pages']]), cam = (env.CAM || '').split(',').map(Number), t0 = Date.now(); let i = 0, bad = 0;
const limit = (p, ms = LIMIT) => { let t; return Promise.race([p, new Promise((_, x) => { t = setTimeout(() => x(new Error('no answer in ' + ms / 1000 + ' s')), ms); })]).finally(() => clearTimeout(t)); };
await Promise.all(Array.from({ length: Math.min(+env.JOBS || 2, names.length) }, async () => {
  let b, p; const open = async () => { b = await browser({ w: W, h: H }); p = await b.page(`${s.url}/set.html?q=${env.Q || 'high'}`, { w: W, h: H }); await p.until('window.ok'); };
  await open();
  while (i < names.length) { const n = names[i++];
    try { const r = await limit(p.ev(`(async()=>{const r=await go('${n}');const c=${JSON.stringify(cam)};if(c.length>6){const K=E.cur.cam;K.from.set(c[0],c[1],c[2]);K.at.set(c[3],c[4],c[5]);K.fov=c[6];K.drift.set(0,0,0);delete E.cur.pose}E.draw(.01);return r})()`)); await limit(p.shot(`${out}/${n}.${EXT}`)); console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s', r); }
    catch (e) { bad++; console.log('FAIL', n, e.message.slice(0, 600)); await b.close(); await open(); }
    const L = p.logs.splice(0).filter(x => !/favicon/.test(x)); if (L.length) console.log([...new Set(L)].slice(0, 8).join('\n').slice(0, 1800)); }
  await b.close();
}));
s.close(); process.exit(bad ? 1 : 0);
