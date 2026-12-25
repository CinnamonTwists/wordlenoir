import { T, noirMat } from './fig.js';
const V = (x, y, z) => new T.Vector3(x, y, z);
// a newsboy cap in units of the head's half-width: a soft eight-gore crown over a band, and a stiff peak
function sheet(nu, nv, fn) { const p = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) p.push(...fn(i / nu, j / nv)); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; }
export function cap() {
  const g = new T.Group(), mat = (c) => noirMat(new T.MeshStandardMaterial({ color: c, roughness: 1, side: T.DoubleSide }), 1), Z = 1.24;
  const prof = new T.CatmullRomCurve3([[0, .74], [.45, .72], [.85, .6], [1.12, .36], [1.16, .2], [1.02, .06], [1.0, -.06]].map(([r, y]) => V(r, y, 0)));
  g.add(new T.Mesh(sheet(96, 28, (u, v) => { const q = prof.getPoint(v), an = u * Math.PI * 2, seam = 1 - .035 * Math.pow(Math.abs(Math.cos(an * 4)), 24) * Math.min(1, q.x) - .02 * Math.sin(an * 3 + 1) * q.x; const z = Math.cos(an) * q.x * Z * seam; return [Math.sin(an) * q.x * seam, q.y * (1 - .10 * z) - .16 * z * v * (1 - v) * 2, z + .05 * q.y]; }), mat(0x57524a)));
  const bt = new T.Mesh(new T.SphereGeometry(.07, 16, 8), mat(0x57524a)); bt.scale.y = .5; bt.position.y = .75; g.add(bt);
  const peak = up => sheet(40, 10, (u, v) => { const an = (u - .5) * Math.PI * .82, w = Math.cos((u - .5) * Math.PI) ** .6 * .62 * v; return [Math.sin(an) * (1.0 + .06 * v), -.02 + up - .22 * w - .10 * Math.sin(an) ** 2 * v, Math.cos(an) * Z + w]; });
  g.add(new T.Mesh(peak(.03), mat(0x57524a)), new T.Mesh(peak(-.01), mat(0x2a2824)));
  g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return g;
}
