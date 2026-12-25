// models.mjs → public/assets/models/<key>.glb: download, normalise to metres (standing on y = 0, centred on x and z), simplify,
// WebP textures, meshopt compression. Raw downloads are cached in tools/assets/.cache (git-ignored).
//   node build-models.mjs            every missing model
//   node build-models.mjs desk radio rebuild these
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { NodeIO, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRMaterialsPBRSpecularGlossiness } from '@gltf-transform/extensions';
import { dedup, prune, weld, simplify, textureCompress, meshopt, flatten, join, metalRough, quantize, transformMesh, unpartition } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer'; import sharp from 'sharp';
import { Logger, Verbosity } from '@gltf-transform/core';
import { MODELS } from './models.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), CACHE = path.join(HERE, '.cache'), OUT = path.resolve(HERE, '../../public/assets/models');
const OBJA = JSON.parse(fs.readFileSync(path.join(HERE, 'objaverse.json')));
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
fs.mkdirSync(OUT, { recursive: true });
async function get(url, file) { if (fs.existsSync(file)) return; fs.mkdirSync(path.dirname(file), { recursive: true }); const r = await fetch(url, { headers: { 'User-Agent': 'open-asset-build/1.0' } }); if (!r.ok) throw new Error(`${r.status} ${url}`); fs.writeFileSync(file, Buffer.from(await r.arrayBuffer())); }
async function fetchRaw(src) {
  const [kind, id] = src.split(':');
  if (kind === 'ob') { const f = path.join(CACHE, 'ob', id + '.glb'); await get('https://huggingface.co/datasets/allenai/objaverse/resolve/main/' + OBJA[id].path, f); return f; }
  if (kind === 'fig') return path.join(CACHE, 'fig', id + '.glb');
  const dir = path.join(CACHE, 'ph', id), j = path.join(dir, 'files.json'); await get('https://api.polyhaven.com/files/' + id, j);
  const g = JSON.parse(fs.readFileSync(j)).gltf['1k'].gltf, f = path.join(dir, id + '.gltf'); await get(g.url, f);
  await Promise.all(Object.entries(g.include).map(([p, x]) => get(x.url, path.join(dir, p)))); return f;
}
// Some scans come with a crime scene painted on. Fill every red pixel from the clean cloth around it (grey where there's none near).
async function unstain(tex) {
  const { data: d, info: { width: W, height: H } } = await sharp(tex.getImage()).removeAlpha().raw().toBuffer({ resolveWithObject: true }), red = new Uint8Array(W * H), a = [0, 1, 2, 3].map(() => new Float64Array((W + 1) * (H + 1)));
  const k = Math.max(1, Math.round(W / 512)), clean = new Uint8Array(W * H).fill(1);
  for (let i = 0; i < W * H; i++) { const r = d[i * 3], m = Math.max(d[i * 3 + 1], d[i * 3 + 2]); red[i] = r - m > 8 + r * .03 ? 1 : 0; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (red[y * W + x]) for (let v = -2 * k; v <= 2 * k; v++) for (let u = -2 * k; u <= 2 * k; u++) if (y + v >= 0 && y + v < H && x + u >= 0 && x + u < W) clean[(y + v) * W + x + u] = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, q = (y + 1) * (W + 1) + x + 1; for (let c = 0; c < 4; c++) a[c][q] = a[c][q - 1] + a[c][q - W - 1] - a[c][q - W - 2] + (clean[i] ? (c < 3 ? d[i * 3 + c] : 1) : 0); }   // summed areas: the mean of any box in four reads
  const sum = (t, x0, y0, x1, y1) => t[y1 * (W + 1) + x1] - t[y0 * (W + 1) + x1] - t[y1 * (W + 1) + x0] + t[y0 * (W + 1) + x0];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (clean[i]) continue; let done = false;
    for (let r = 6 * k; r <= W / 2 && !done; r *= 2) { const b = [Math.max(0, x - r), Math.max(0, y - r), Math.min(W, x + r + 1), Math.min(H, y + r + 1)], n = sum(a[3], ...b); if (n > r * r * .12) { for (let c = 0; c < 3; c++) d[i * 3 + c] = sum(a[c], ...b) / n; done = true; } }
    if (!done) { const g = Math.min(255, (d[i * 3] + d[i * 3 + 1] + d[i * 3 + 2]) / 3 * 1.1); d[i * 3] = d[i * 3 + 1] = d[i * 3 + 2] = g; } }
  tex.setImage(await sharp(d, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer()).setMimeType('image/png');
}
const count = doc => doc.getRoot().listMeshes().flatMap(m => m.listPrimitives()).reduce((n, p) => n + (p.getIndices()?.getCount() || p.getAttribute('POSITION').getCount()) / 3, 0);
async function build(key) {
  const o = MODELS[key], doc = await io.read(await fetchRaw(o.src)); doc.setLogger(new Logger(Verbosity.ERROR)); const root = doc.getRoot(), scene = root.getDefaultScene() || root.listScenes()[0];
  for (const a of root.listAnimations()) a.dispose(); for (const c of root.listCameras()) c.dispose();
  for (const s of root.listScenes()) if (s !== scene) s.dispose();
  if (o.drop) for (const n of root.listNodes()) if (o.drop.test(n.getName())) n.dispose();
  if (root.listExtensionsUsed().some(e => e instanceof KHRMaterialsPBRSpecularGlossiness)) await doc.transform(metalRough());
  if (o.clean) for (const t of new Set(root.listMaterials().map(m => m.getBaseColorTexture()).filter(Boolean))) await unstain(t);
  // size and stand it up
  const wrap = doc.createNode('root'); for (const c of scene.listChildren()) wrap.addChild(c); scene.addChild(wrap);
  if (o.ry) wrap.setRotation([0, Math.sin(o.ry * Math.PI / 360), 0, Math.cos(o.ry * Math.PI / 360)]);
  let b = getBounds(scene), s = 1; for (const [k, i] of [['w', 0], ['h', 1], ['d', 2]]) if (o[k]) s = o[k] / (b.max[i] - b.min[i]);
  wrap.setScale([s, s, s]); b = getBounds(scene); wrap.setTranslation([-(b.min[0] + b.max[0]) / 2, -b.min[1], -(b.min[2] + b.max[2]) / 2]);
  await doc.transform(dedup(), prune({ keepAttributes: false }), weld());
  if (!o.keep) await doc.transform(flatten(), join({ keepNamed: false }));
  const n0 = count(doc), want = o.tris || 12000;
  if (n0 > want) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: want / n0, error: .004 }));
  const T = o.tex || 512;
  await doc.transform(prune(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [T, T], quality: 82, effort: 4 }), dedup(), unpartition(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const f = path.join(OUT, key + '.glb'); await io.write(f, doc); b = getBounds(scene);
  return `${key.padEnd(14)} ${Math.round(n0)} → ${Math.round(count(doc))} tris  ${(fs.statSync(f).size / 1024).toFixed(0)} KB  ${b.max.map((v, i) => (v - b.min[i]).toFixed(2)).join('×')} m`;
}
const args = process.argv.slice(2), keys = args.length ? args : Object.keys(MODELS).filter(k => !fs.existsSync(path.join(OUT, k + '.glb')));
let i = 0, bad = 0; await Promise.all(Array.from({ length: 6 }, async () => { while (i < keys.length) { const k = keys[i++]; try { console.log(await build(k)); } catch (e) { bad++; console.log(k, 'FAILED', e.message.slice(0, 200)); } } }));
if (bad) process.exitCode = 1;
