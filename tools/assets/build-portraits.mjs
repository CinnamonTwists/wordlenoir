// Renders the speaking cast (cast.mjs) in headless Chrome: a bust and an eye strip each → public/assets/cast/<KEY>.webp, <KEY>-eyes.webp.
// node build-portraits.mjs [KEYS…]     Needs the avatars in .cache/av (get-avatars.mjs).
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { serve, browser } from './cdp.mjs'; import { PLAYERS } from './cast.mjs'; import { CAST } from '../../public/js/content/cast.js';
const A = path.dirname(fileURLToPath(import.meta.url)), PUB = path.join(A, '../../public'); fs.mkdirSync(path.join(PUB, 'assets/cast'), { recursive: true });
const s = await serve([['/nm/', A + '/node_modules'], ['/cache/', A + '/.cache'], ['/pub/', PUB], ['/', A + '/pages']]), b = await browser({ w: 800, h: 800 });
const keys = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(PLAYERS), lanes = Math.min(4, keys.length); let i = 0;
await Promise.all(Array.from({ length: lanes }, async () => { const p = await b.page(s.url + '/portraits.html'); await p.until('window.ok');
  while (i < keys.length) { const k = keys[i++], P = PLAYERS[k], files = fs.readdirSync(`${A}/.cache/av/${P.av}`);
    try { console.log(k.padEnd(8), await p.ev(`shoot(${JSON.stringify(k)},${JSON.stringify(P)},${JSON.stringify(files)},${JSON.stringify(CAST[k].color)},${k === 'WORD'})`)); } catch (e) { console.log('FAIL', k, e.message.slice(0, 300)); } } }));
await b.close(); s.close();
