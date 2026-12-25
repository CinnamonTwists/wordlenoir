// Cuts, cleans, levels and encodes every sound in sounds.mjs: node build-sounds.mjs [names]. Needs ffmpeg.
// Sources are downloaded once into .cache/ (FSD50K from Hugging Face; the music is expected in .cache/music, from incompetech.com).
// Writes public/assets/audio/{sfx,loop,music}/*.mp3, public/js/audio/files.js, and sounds.json (who made what, for the credits).
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { SFX, LOOPS, MUSIC } from './sounds.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), CACHE = path.join(HERE, '.cache/fsd'), PUB = path.join(HERE, '../../public'), OUT = path.join(PUB, 'assets/audio');
const HF = 'https://huggingface.co/datasets/Fhrozen/FSD50k/resolve/main/', RATE = 44100, only = process.argv.slice(2), want = n => !only.length || only.includes(n);
for (const d of [path.join(CACHE, 'clips'), ...['sfx', 'loop', 'music'].map(x => path.join(OUT, x))]) fs.mkdirSync(d, { recursive: true });

const run = (args, input) => new Promise((ok, no) => {
  const p = spawn('ffmpeg', ['-v', 'error', '-y', ...args]), out = []; let err = '';
  p.stdout.on('data', d => out.push(d)); p.stderr.on('data', d => { err += d; }); p.on('error', no); p.on('close', c => c ? no(new Error(err.slice(0, 400))) : ok(Buffer.concat(out)));
  p.stdin.on('error', () => {}); p.stdin.end(input);
});
const floats = b => new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length - b.length % 4)), bytes = f => Buffer.from(f.buffer, f.byteOffset, f.byteLength);
async function pool(jobs, n = 6) { const q = [...jobs]; await Promise.all(Array.from({ length: n }, async () => { for (let j; (j = q.shift());) await j(); })); }

// ---------- sources ----------
const INFO = {};
for (const set of ['dev', 'eval']) {
  const f = path.join(CACHE, set + '.json'); if (!fs.existsSync(f)) fs.writeFileSync(f, Buffer.from(await (await fetch(`${HF}metadata/${set}_clips_info_FSD50K.json`)).arrayBuffer()));
  for (const [id, v] of Object.entries(JSON.parse(fs.readFileSync(f, 'utf8')))) INFO[id] = { set, title: v.title, by: v.uploader, licence: /zero/.test(v.license) ? 'CC0' : /licenses\/by\/3/.test(v.license) ? 'CC BY 3.0' : /licenses\/by\/4/.test(v.license) ? 'CC BY 4.0' : /licenses\/by\//.test(v.license) ? 'CC BY' : null, url: v.license };
}
async function clip(id) {
  const f = path.join(CACHE, 'clips', id + '.wav'), i = INFO[id]; if (!i?.licence) throw new Error(`${id}: not a CC0 or CC BY clip`);
  if (!fs.existsSync(f)) { const r = await fetch(`${HF}clips/${i.set}/${id}.wav`), b = Buffer.from(await r.arrayBuffer()); if (!r.ok || b.toString('latin1', 0, 4) !== 'RIFF') throw new Error(`${id}: download failed (${r.status})`); fs.writeFileSync(f, b); }
  return f;
}
async function cut([id, at, len, o = {}]) {
  const f = [o.rate && `asetrate=${RATE * o.rate},aresample=${RATE}`, o.f].filter(Boolean).join(','), x = floats(await run(['-ss', String(at), '-t', String(len), '-i', await clip(id), ...(f ? ['-af', f] : []), '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-']));
  const a = Math.round((o.in ?? .002) * RATE), z = Math.round((o.out ?? .02) * RATE);
  for (let i = 0; i < a && i < x.length; i++) x[i] *= i / a; for (let i = 0; i < z && i < x.length; i++) x[x.length - 1 - i] *= i / z; return x;
}

// ---------- levels ----------
const biq = (x, b, a) => { const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = b[0] * x[i] + b[1] * x1 + b[2] * x2 - a[1] * y1 - a[2] * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; };
const kw = x => biq(biq(x, [1.5308412, -2.6509799, 1.1690790], [1, -1.6636551, .7125954]), [1, -2, 1], [1, -1.9891696, .9891990]);   // BS.1770 at 44.1 kHz
function loudest(x) { const k = kw(x), W = Math.min(k.length, Math.round(RATE * .4)); let m = 0; for (let s = 0; s + W <= k.length; s += Math.max(1, W >> 2)) { let e = 0; for (let i = s; i < s + W; i++) e += k[i] * k[i]; m = Math.max(m, e / (RATE * .4)); } return -.691 + 10 * Math.log10(2 * m + 1e-12); }
const peak = x => x.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-6), scale = (x, g) => { for (let i = 0; i < x.length; i++) x[i] *= g; return x; };
// every effect to the same loudest moment (−20 LUFS) unless that would clip: the game's levels are then one number per cue (sfx.js, beds.js)
const level = (x, to = -20) => scale(x, Math.min(10 ** ((to - loudest(x)) / 20), .89 / peak(x)));
const mp3 = (x, file, q = 4, ch = 1) => run(['-f', 'f32le', '-ar', String(RATE), '-ac', String(ch), '-i', '-', '-c:a', 'libmp3lame', '-q:a', String(q), file], bytes(x));

// ---------- effects ----------
const used = {}, use = (id, name) => (used[id] ??= new Set()).add(name), files = { sfx: {}, loop: {}, music: {} }, jobs = [];
for (const [name, vs] of Object.entries(SFX)) { files.sfx[name] = vs.length; vs.forEach((v, n) => {
  const cuts = v.mix || [v]; for (const c of cuts) use(c[0], name);
  if (want(name)) jobs.push(async () => {
    let x; if (!v.mix) x = await cut(v); else {
      const parts = await Promise.all(cuts.map(async c => ({ x: await cut(c), at: Math.round((c[3]?.at || 0) * RATE), g: 10 ** ((c[3]?.db || 0) / 20) }))); x = new Float32Array(Math.max(...parts.map(p => p.at + p.x.length)));
      for (const p of parts) { const g = p.g / peak(p.x); p.x.forEach((s, i) => { x[p.at + i] += s * g; }); }
    }
    await mp3(level(x), path.join(OUT, 'sfx', `${name}-${n + 1}.mp3`));
  });
}); }

// ---------- loops: the tail is folded over the head, and a little of the loop is repeated outside its ends, so that whatever padding a
// decoder leaves, playing [PAD, PAD + length] has no seam ----------
const PAD = .1;
for (const [name, [id, at, len, o]] of Object.entries(LOOPS)) {
  use(id, name); files.loop[name] = +(len - o.x).toFixed(3);
  if (want(name)) jobs.push(async () => {
    const x = await cut([id, at, len, { ...o, in: 0, out: 0 }]), X = Math.round(o.x * RATE), L = Math.round((len - o.x) * RATE), P = PAD * RATE, y = new Float32Array(L), z = new Float32Array(L + 2 * P);
    for (let i = 0; i < L; i++) y[i] = i < X ? x[i] * Math.sin(i / X * Math.PI / 2) + (x[L + i] || 0) * Math.cos(i / X * Math.PI / 2) : x[i];
    level(y); for (let i = 0; i < z.length; i++) z[i] = y[((i - P) % L + L) % L]; await mp3(z, path.join(OUT, 'loop', name + '.mp3'), 5);
  });
}

// ---------- music: −20 LUFS over the whole piece, 96 kbit/s; and the key, so that a title card's piano note agrees with it ----------
const KEYS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], MAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], MIN = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
async function key(src) {
  const x = floats(await run(['-i', src, '-t', '100', '-ac', '1', '-ar', '4000', '-f', 'f32le', '-'])), c = new Float64Array(12), W = 2048;
  for (let s = 0; s + W <= x.length; s += W) for (let m = 36; m < 84; m++) { const w = 2 * Math.PI * 440 * 2 ** ((m - 69) / 12) / 4000, k = 2 * Math.cos(w); let a = 0, b = 0; for (let i = 0; i < W; i++) { const t = x[s + i] * (.5 - .5 * Math.cos(2 * Math.PI * i / W)) + k * a - b; b = a; a = t; } c[m % 12] += Math.sqrt(Math.max(0, a * a + b * b - k * a * b)); }
  const corr = (p, r) => { const ma = c.reduce((a, b) => a + b) / 12, mb = p.reduce((a, b) => a + b) / 12; let n = 0, d = 0, e = 0; for (let i = 0; i < 12; i++) { const u = c[(i + r) % 12] - ma, v = p[i] - mb; n += u * v; d += u * u; e += v * v; } return n / Math.sqrt(d * e); };
  let best = [-2]; for (let r = 0; r < 12; r++) for (const [p, n] of [[MAJ, 'major'], [MIN, 'minor']]) { const q = corr(p, r); if (q > best[0]) best = [q, r, n]; } return best;
}
const META = path.join(HERE, 'sounds.json'), old = fs.existsSync(META) ? JSON.parse(fs.readFileSync(META, 'utf8')) : { music: {} }, tracks = {};
for (const [name, m] of Object.entries(MUSIC)) jobs.push(async () => {
  if (!want(name) && old.music[name]) { tracks[name] = old.music[name]; return; }
  const src = path.join(CACHE, '../music', m.file + '.mp3'), [a, b] = m.cut || [0, 0], fade = m.fade || 6, cutArgs = ['-ss', String(a), ...(b ? ['-t', String(b - a)] : []), '-i', src], tail = b ? `,afade=t=out:st=${b - a - fade}:d=${fade}` : '', f = (m.f ? m.f + ',' : '') + 'anull';
  const x = floats(await run([...cutArgs, '-af', f + tail, '-ac', '2', '-ar', String(RATE), '-f', 'f32le', '-'])), L = new Float32Array(x.length / 2), R = new Float32Array(x.length / 2); for (let i = 0; i < L.length; i++) { L[i] = x[2 * i]; R[i] = x[2 * i + 1]; }
  // gated loudness (BS.1770), then a gain; a limiter catches the few peaks that would clip
  const kl = kw(L), kr = kw(R), W = Math.round(.4 * RATE), bl = []; for (let s = 0; s + W <= kl.length; s += W >> 2) { let e = 0; for (let i = s; i < s + W; i++) e += kl[i] * kl[i] + kr[i] * kr[i]; bl.push(e / W); }
  const mean = q => q.reduce((p, v) => p + v, 0) / q.length, lu = e => -.691 + 10 * Math.log10(e + 1e-12), g1 = bl.filter(e => lu(e) > -70), rel = lu(mean(g1)) - 10, I = lu(mean(g1.filter(e => lu(e) > rel))), gain = -20 - I;
  await run(['-f', 'f32le', '-ar', String(RATE), '-ac', '2', '-i', '-', '-af', `volume=${gain.toFixed(2)}dB,alimiter=limit=.85:level=false`, ...(m.mono ? ['-ac', '1', '-b:a', '64k'] : ['-b:a', '96k']), '-c:a', 'libmp3lame', '-metadata', `title=${m.file}`, '-metadata', 'artist=Kevin MacLeod (incompetech.com), CC BY 4.0', path.join(OUT, 'music', name + '.mp3')], bytes(x));
  const k = await key(src); tracks[name] = { title: m.file, len: +(L.length / RATE).toFixed(1), key: k[1], keyName: `${KEYS[k[1]]} ${k[2]}`, gain: +gain.toFixed(1) };
});
await pool(jobs);

for (const n of Object.keys(MUSIC)) files.music[n] = { len: tracks[n].len, key: tracks[n].key };
const row = o => Object.entries(o).map(([k, v]) => `${k}: ${typeof v === 'object' ? `{ len: ${v.len}, key: ${v.key} }` : v}`).join(', ');
fs.writeFileSync(path.join(PUB, 'js/audio/files.js'), `// Generated by tools/assets/build-sounds.mjs from sounds.mjs: the recordings in /assets/audio/. Don't edit.\n// sfx: how many variants of each (sfx/<name>-<n>.mp3) · loop: seconds between the loop points, which start ${PAD} s in · music: length (s) and key (0 = C)\nexport const PAD = ${PAD};\nexport const FILES = {\n  sfx: { ${row(files.sfx)} },\n  loop: { ${row(files.loop)} },\n  music: { ${row(files.music)} }\n};\n`);
fs.writeFileSync(META, JSON.stringify({ music: Object.fromEntries(Object.keys(MUSIC).map(n => [n, tracks[n]])), clips: Object.fromEntries(Object.entries(used).map(([id, s]) => [id, { title: INFO[id].title, by: INFO[id].by, licence: INFO[id].licence, url: INFO[id].url, for: [...s] }])) }, null, 1) + '\n');
const size = d => fs.readdirSync(path.join(OUT, d)).reduce((n, f) => n + fs.statSync(path.join(OUT, d, f)).size, 0) / 1e6;
console.log(['sfx', 'loop', 'music'].map(d => `${d} ${fs.readdirSync(path.join(OUT, d)).length} files ${size(d).toFixed(2)} MB`).join(' · ')); for (const [n, t] of Object.entries(tracks)) console.log(`${n}: ${t.len}s ${t.keyName} ${t.gain > 0 ? '+' : ''}${t.gain} dB`);
