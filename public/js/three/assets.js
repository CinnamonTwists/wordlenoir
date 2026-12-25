import * as T from '../../vendor/three.js';

// Loads and shares models and textures. Everything is fetched once; the engine calls trim() to drop what no loaded location uses.
const BASE = new URL('../../assets/', import.meta.url).href;
const gltf = new T.GLTFLoader(); gltf.setMeshoptDecoder(T.MeshoptDecoder);
const tl = new T.TextureLoader();
const models = new Map(), tex = new Map();
let log = null;   // the keys asked for while a location is being built

// Phones: every picture at half size (a quarter of the memory).
let half = false;
export const halve = on => { half = on; };
const shrink = t => { const i = t?.image; if (!half || !i || i.width <= 256) return t; const c = document.createElement('canvas'); c.width = i.width / 2; c.height = i.height / 2; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); t.image = c; t.needsUpdate = true; return t; };

export const track = set => { log = set; };
export function model(key) {
  log?.add('m:' + key);
  if (!models.has(key)) models.set(key, gltf.loadAsync(`${BASE}models/${key}.glb`).then(g => { g.scene.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) { for (const k in m) if (m[k]?.isTexture && !m[k].userData.fit) { m[k].userData.fit = 1; shrink(m[k]); } if (m.map) m.map.anisotropy = 4; if (m.transmission) { m.transmission = 0; m.transparent = true; m.opacity = Math.min(m.opacity, .35); } } }); return g.scene; }).catch(e => { models.delete(key); throw e; }));
  return models.get(key);
}
const one = (url, srgb, wrap = true) => tl.loadAsync(url).then(t => { if (srgb) t.colorSpace = T.SRGBColorSpace; if (wrap) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return shrink(t); });
export function textures(key) {
  log?.add('t:' + key);
  if (!tex.has(key)) tex.set(key, Promise.all([one(`${BASE}tex/${key}_c.webp`, true), one(`${BASE}tex/${key}_n.webp`), one(`${BASE}tex/${key}_r.webp`)]).then(([c, n, r]) => ({ c, n, r })).catch(e => { tex.delete(key); throw e; }));
  return tex.get(key);
}
export function setPiece(path) { const id = 'p:' + path; log?.add('t:' + id); if (!tex.has(id)) tex.set(id, one(BASE + path, true, false).then(c => ({ c })).catch(e => { tex.delete(id); throw e; })); return tex.get(id).then(x => x.c); }

const freeMat = m => { for (const k in m) if (m[k]?.isTexture) m[k].dispose(); m.dispose(); };
// used: a Set of keys ('m:desk', 't:brick') to keep.
export async function trim(used) {
  for (const [k, p] of models) if (!used.has('m:' + k)) { models.delete(k); p.then(s => s.traverse(o => { if (o.isMesh) { o.geometry.dispose(); [].concat(o.material).forEach(freeMat); } })).catch(() => {}); }
  for (const [k, p] of tex) if (!used.has('t:' + k)) { tex.delete(k); p.then(t => Object.values(t).forEach(x => x.dispose())).catch(() => {}); }
}
