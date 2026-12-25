// The people who stand (or sit) in the locations: Rocketbox avatars posed with a Rocketbox animation and frozen → .cache/fig/<key>.glb.
// Then `node build-models.mjs fig_dash …` shrinks them like any other model.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { serve, browser } from './cdp.mjs';
export const FIGS = {
  dash: { av: 'Male_Adult_07', clip: 'm_idle_neutral_01', hat: 'fedora', dark: .45 }, suspect: { av: 'Male_Adult_20', clip: 'm_sit_table_breathe_01', dark: .5 },
  woman: { av: 'Business_Female_04', clip: 'f_idle_neutral_01', hat: 'fedora', tilt: -.2, dark: .5 }, cop: { av: 'Security_Male_01', clip: 'm_idle_neutral_02', dark: .5 },
  sal: { av: 'Business_Male_07', clip: 'm_idle_breathe_02', dark: .7 }, fenn: { av: 'Medical_Male_03', clip: 'm_idle_neutral_02', dark: .8 }, worker: { av: 'Male_Adult_13', clip: 'm_idle_look_around_03', hat: 'cap', dark: .5 },
  ruth: { av: 'Business_Female_02', clip: 'f_sit_chair_breathe_01', dark: .6 }, word: { av: 'Business_Male_03', clip: 'm_idle_neutral_01', hat: 'fedora', dark: .08 }, man: { av: 'Male_Adult_02', clip: 'm_sit_chair_breathe_01', hat: 'fedora', dark: .5 }
};
const A = path.dirname(fileURLToPath(import.meta.url)); fs.mkdirSync(A + '/.cache/fig', { recursive: true });
const s = await serve([['/nm/', A + '/node_modules'], ['/cache/', A + '/.cache'], ['/pub/', path.join(A, '../../public')], ['/', A + '/pages']]), b = await browser({ w: 400, h: 400 });
const keys = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(FIGS); let i = 0;
await Promise.all([0, 1, 2].map(async () => { const p = await b.page(s.url + '/figures.html'); await p.until('window.ok'); while (i < keys.length) { const k = keys[i++], o = FIGS[k]; try { console.log(k, await p.ev(`bake(${JSON.stringify(k)},${JSON.stringify(o)},${JSON.stringify(fs.readdirSync(`${A}/.cache/av/${o.av}`))})`)); } catch (e) { console.log('FAIL', k, e.message.slice(0, 300)); } } }));
await b.close(); s.close();
