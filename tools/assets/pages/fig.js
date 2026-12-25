// Loads a Rocketbox avatar, dresses it (hat, glasses, pose) and lights it. Shared by the portrait and figure builders.
import * as T from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
export { T };
const fbx = new FBXLoader(), gltf = new GLTFLoader(); gltf.setMeshoptDecoder(MeshoptDecoder);
const tl = new T.TextureLoader();
export const model = async k => (await gltf.loadAsync(`/pub/assets/models/${k}.glb`)).scene;
const tex = async (u, srgb) => { try { const t = await tl.loadAsync(u); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; } catch { return null; } };

// `mono`: 0 keeps the avatar's colours, 1 is black and white (the coloured lights still tint it).
export function noirMat(m, mono, dark = 1) {
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    float nl = dot(diffuseColor.rgb, vec3(.299,.587,.114)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(nl), ${mono.toFixed(2)}) * ${dark.toFixed(2)};`); };
  return m;
}
export async function avatar(name, files, { mono = 1, dark = 1, skin = 1 } = {}) {
  const g = await fbx.loadAsync(`/cache/av/${name}/${name}.fbx`), find = re => files.find(f => re.test(f)), url = f => f && `/cache/av/${name}/${f}`;
  const maps = { head: await tex(url(find(/head_color\.png/)), true), body: await tex(url(find(/body_color\.png/)), true), op: await tex(url(find(/opacity_color\.png/)), true), hn: await tex(url(find(/head_normal\.png/))) };
  const one = (m) => {
    const n = m.name.toLowerCase();
    if (/opac/.test(n)) return noirMat(new T.MeshStandardMaterial({ name: 'op', map: maps.op, alphaTest: .5, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12, roughness: .8 }), mono, dark);
    if (/head/.test(n)) return noirMat(new T.MeshStandardMaterial({ name: 'head', map: maps.head, normalMap: maps.hn, roughness: .55 }), mono, skin);
    return noirMat(new T.MeshStandardMaterial({ name: 'body', map: maps.body, roughness: .85 }), mono, dark);
  };
  const meshes = [];
  g.traverse(o => { if (o.isMesh) { o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; meshes.push(o); if ([].concat(o.material).every(m => m.name === 'op')) o.castShadow = false; } });
  // hair and lashes are alpha cards in the same mesh as the skin: split them off so they don't throw blocky shadows
  for (const m of [...meshes]) { if (!Array.isArray(m.material)) continue; const op = i => m.material[i].name === 'op', G = m.geometry.groups; if (!G.some(x => op(x.materialIndex))) continue;
    const share = keep => { const c = new T.BufferGeometry(); c.index = m.geometry.index; for (const k in m.geometry.attributes) c.setAttribute(k, m.geometry.attributes[k]); for (const x of G) if (keep(x.materialIndex)) c.addGroup(x.start, x.count, x.materialIndex); return c; };
    const h = m.clone(); h.geometry = share(op); h.castShadow = h.receiveShadow = false; m.geometry = share(i => !op(i)); m.parent.add(h); meshes.push(h); }
  g.updateMatrixWorld(true);
  return { g, meshes, maps };
}
export async function pose(g, clip, t = .5) {
  const a = await fbx.loadAsync(`/cache/anim/${clip}.fbx`); const c = a.animations.sort((x, y) => y.tracks.length - x.tracks.length)[0];
  const mx = new T.AnimationMixer(g); mx.clipAction(c).play(); mx.setTime(c.duration * t); g.updateMatrixWorld(true);
  return c;
}
// World-space bounds of the vertices mostly owned by bones matching re.
export function bounds(meshes, re) {
  const b = new T.Box3(), v = new T.Vector3();
  for (const m of meshes) { const p = m.geometry.attributes.position, si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight; if (!si) continue;
    const ok = m.skeleton.bones.map(x => !re || re.test(x.name)); m.skeleton.update();
    for (let i = 0; i < p.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if (ok[si.getComponent(i, k)]) w += sw.getComponent(i, k); if (w < .6) continue; m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld); b.expandByPoint(v); } }
  return b;
}
