// End-to-end smoke test: `npm run e2e`. Zero dependencies (Node ≥ 22 for the global WebSocket).
// Starts the dev server, drives a local headless Chrome/Edge over the DevTools Protocol, and plays real cases at #speed400
// with real clicks and key presses. Fails on a wrong report, any console error or exception, or any unfilled {var} (NOIR.MISSING).
//
//   npm run e2e                      invalid word, a loss (informant every round), a win on guess 3
//   npm run e2e -- --cases 20        ...plus 20 random cases for scene coverage
//   npm run e2e -- --part story      one part (cases, scenes, story, campaign); by default they all run side by side
//   npm run e2e -- --only transfer   the scenarios whose name contains this text, in one browser
//   npm run e2e -- --headed          watch it (add --speed 4 to slow it down)
//   CHROME=/path/to/browser npm run e2e    use a specific Chromium-based browser
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findBrowser, freePort } from './browser.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : args[i + 1] === undefined || args[i + 1].startsWith('--') ? true : args[i + 1]; };
const CASES = +opt('cases', 0), SPEED = +opt('speed', 400), HEADED = !!opt('headed', false);
const WAIT = 60000 * Math.max(1, 400 / SPEED);   // per-step timeout, scaled for slow runs

if (typeof WebSocket === 'undefined') { console.error('e2e needs Node 22 or newer (global WebSocket).'); process.exit(1); }

const wait = ms => new Promise(r => setTimeout(r, ms));

// ---------- DevTools Protocol ----------
let ws, msgId = 0;
const pending = new Map(), problems = [];
const send = (method, params = {}) => new Promise((res, rej) => { const id = ++msgId; pending.set(id, { res, rej, method }); ws.send(JSON.stringify({ id, method, params })); });
const IGNORE = /\/cdn-cgi\/|cloudflareinsights|fonts\.(googleapis|gstatic)\.com/;   // analytics beacon (404s locally) and blocked fonts
function onMessage(e) {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(`${p.method}: ${m.error.message}`)) : p.res(m.result); return; }
  const P = m.params;
  if (m.method === 'Runtime.exceptionThrown') problems.push('exception: ' + (P.exceptionDetails.exception?.description || P.exceptionDetails.text));
  if (m.method === 'Runtime.consoleAPICalled' && (P.type === 'error' || P.type === 'assert')) problems.push(`console.${P.type}: ` + P.args.map(a => a.value ?? a.description).join(' '));
  if (m.method === 'Log.entryAdded' && P.entry.level === 'error' && !IGNORE.test(P.entry.url || '')) problems.push('log: ' + P.entry.text + (P.entry.url ? ' ' + P.entry.url : ''));
}
async function ev(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(`page threw evaluating ${expr}: ${r.exceptionDetails.exception?.description || r.exceptionDetails.text}`);
  return r.result.value;
}
async function until(expr, what, ms = WAIT) {
  const t = Date.now();
  while (Date.now() - t < ms) { if (await ev(expr)) return; if (problems.length) throw new Error(`page error while waiting for ${what}`); await wait(50); }
  throw new Error(`timed out waiting for ${what}`);
}
async function click(sel) {
  const r = await ev(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); el?.scrollIntoView({ block: 'center', inline: 'center' });
    const b = el?.getBoundingClientRect(); return b && b.width ? { x: b.x + b.width / 2, y: b.y + b.height / 2 } : null; })()`);
  if (!r) throw new Error(`${sel} is not visible`);
  for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: r.x, y: r.y, button: 'left', clickCount: 1 });
}
const KEYS = { Enter: [13, '\r'], Backspace: [8, ''], Escape: [27, ''] };
async function key(k) {
  const [vk, text] = KEYS[k] || [k.toUpperCase().charCodeAt(0), k];
  const code = KEYS[k] ? k : 'Key' + k.toUpperCase();
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, text, windowsVirtualKeyCode: vk });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk });
}
const type = async word => { for (const ch of word) await key(ch); };

// ---------- game helpers ----------
const READY = `!NOIR.S.busy && !NOIR.S.over && !document.querySelector('#board').hidden && document.querySelector('#modal').hidden && document.querySelector('#pause').hidden`;
const REPORT = `NOIR.S.over && !document.querySelector('#report').hidden`;
async function guess(word) {
  const n = await ev('NOIR.S.guesses.length');
  await until(READY, `the board to accept guess ${n + 1}`);
  await type(word); await key('Enter');
  await until(`NOIR.S.guesses.length === ${n + 1}`, `guess ${n + 1} (${word}) to register`);
}
async function checkReport(answer, won, n) {
  await until(REPORT, 'the case report');
  const r = await ev(`(() => { const f = document.querySelector('#reportFile');
    return { verdict: f.querySelector('.verdict')?.className, ans: [...f.querySelectorAll('.ans .tile')].map(t => t.textContent).join(''),
      rows: f.querySelectorAll('tr').length, won: NOIR.S.won, n: NOIR.S.guesses.length, newBtn: !!f.querySelector('#rNew'),
      menuBtn: !!f.querySelector('#rMenu'), record: !!f.querySelector('.record .dist') }; })()`);
  const bad = [];
  if (r.won !== won) bad.push(`S.won is ${r.won}`);
  if (r.n !== n) bad.push(`${r.n} guesses recorded, expected ${n}`);
  if (r.verdict !== `verdict ${won ? 'win' : 'lose'}`) bad.push(`verdict class "${r.verdict}"`);
  if (r.ans !== answer) bad.push(`report shows answer "${r.ans}", expected "${answer}"`);
  if (r.rows !== n) bad.push(`report table has ${r.rows} rows, expected ${n}`);
  if (!r.newBtn) bad.push('no "Open a new case" button');
  if (!r.menuBtn) bad.push('no "Main menu" button');
  if (!r.record) bad.push('no Random Case record on the report');
  if (bad.length) throw new Error('report: ' + bad.join('; '));
}
// Goes from wherever we are (title, menu, report) to the main menu.
async function toMenu() {
  if (await ev(`NOIR.screen === 'title'`)) { await click('#startBtn'); await until(`NOIR.screen === 'menu'`, 'the main menu'); return; }
  if (await ev(`!document.querySelector('#report').hidden`)) await click('#rMenu');
  else if (await ev(`NOIR.screen === 'game'`)) { await key('Escape'); await until(`!document.querySelector('#pause').hidden`, 'the in-game menu'); await click('#pMenu'); }
  await until(`NOIR.screen === 'menu'`, 'the main menu');
}
// Starts a Random Case with a forced answer: from the report's "Open a new case", or through the menu (dropping an open case).
async function openCase(answer, forceInf) {
  await ev(`NOIR.forceAnswer = ${JSON.stringify(answer)}; NOIR.forceInf = ${forceInf === undefined ? 'undefined' : forceInf}`);
  if (await ev(`NOIR.screen === 'game' && !document.querySelector('#report').hidden`)) await click('#rNew');
  else {
    await toMenu(); await click('#mRandom');
    await wait(50); if (await ev(`!document.querySelector('#modal').hidden`)) await click('#mDrop');
  }
  await until(`NOIR.S.answer === ${JSON.stringify(answer)} && NOIR.S.guesses.length === 0`, 'a new case');
}
// Reloads the page and waits for the new one to boot (a marker on the old window tells them apart).
async function reload() {
  await ev('window.__oldPage = 1'); await send('Page.reload');
  const t = Date.now();
  while (Date.now() - t < WAIT) { try { if (await ev('!window.__oldPage && !!(window.NOIR && NOIR.pack && NOIR.ANSWERS.length)')) return; } catch { /* mid-navigation */ } await wait(50); }
  throw new Error('timed out waiting for the page to reload');
}
// After a reload: title → menu → Continue.
async function continueCase(n) {
  await toMenu();
  if (await ev(`document.querySelector('#mContinue').disabled`)) throw new Error('Continue is disabled with a case open');
  const sub = await ev(`document.querySelector('#mContinueSub').textContent`);
  if (!sub.includes(`suspect ${n + 1} of 6`)) throw new Error(`Continue label is "${sub}"`);
  await click('#mContinue');
  await until(`NOIR.S.guesses?.length === ${n} && ${READY}`, 'the case to reopen');
}
const saved = () => ev(`(NOIR.save.flush(), JSON.parse(localStorage.getItem('wordlenoir.save')))`);
const randomWords = async (n, not) => ev(`(() => { const out = []; while (out.length < ${n}) { const w = NOIR.ANSWERS[Math.floor(Math.random() * NOIR.ANSWERS.length)]; if (w !== ${JSON.stringify(not)} && !out.includes(w)) out.push(w); } return out; })()`);
const toastSays = re => until(`${re}.test(document.querySelector('#toast').textContent)`, `a toast matching ${re}`);

// ---------- story helpers ----------
const STORY_READY = ch => `NOIR.S.caseVars?.chapterNo === '${ch}' && ${READY}`;
const storySeen = (doc, ch) => Object.keys(doc.seen).filter(k => k.startsWith(`c0${ch}.`));
// A chapter's report: verdict, answer, one row per guess, the chapter in the header, and the mode's next step on the main button.
async function checkStoryReport(answer, won, n, next) {
  await until(REPORT, 'the chapter report');
  const r = await ev(`(() => { const f = document.querySelector('#reportFile');
    return { verdict: f.querySelector('.verdict')?.className, ans: [...f.querySelectorAll('.ans .tile')].map(t => t.textContent).join(''),
      rows: f.querySelectorAll('tr').length, next: f.querySelector('#rNew')?.textContent, meta: f.querySelector('.meta')?.textContent, menu: !!f.querySelector('#rMenu') }; })()`);
  const bad = [];
  if (r.verdict !== `verdict ${won ? 'win' : 'lose'}`) bad.push(`verdict class "${r.verdict}"`);
  if (r.ans !== answer) bad.push(`answer "${r.ans}", expected "${answer}"`);
  if (r.rows !== n) bad.push(`${r.rows} rows, expected ${n}`);
  if (r.next !== next) bad.push(`main button "${r.next}", expected "${next}"`);
  if (!/^CHAPTER \d+ · CASE No\./.test(r.meta || '')) bad.push(`header "${r.meta}"`);
  if (!r.menu) bad.push('no "Main menu" button');
  if (bad.length) throw new Error('chapter report: ' + bad.join('; '));
}

// ---------- scenarios ----------
const tests = [];
let group = 'cases';
const part = name => { group = name; };   // the scenarios after this belong to a part: its own browser and a clean save, run side by side with the others
const test = (name, fn) => tests.push({ name, fn, group });

test('title → menu → first case, invalid word is refused', async () => {
  await until('window.NOIR && NOIR.ANSWERS.length > 0 && NOIR.pack', 'the word lists and the Random Case pack to load');
  if (!await ev(`NOIR.pack.id === 'rnd' && NOIR.scene('rnd.tail') === NOIR.pack.tail`)) throw new Error('scene registry: rnd pack or id lookup is wrong');
  await toMenu();
  const m = await ev(`({ cont: document.querySelector('#mContinue').disabled, locked: [...document.querySelectorAll('#menu .item.locked, #menu .item:disabled')].map(b => b.id) })`);
  if (!m.cont || m.locked.join() !== 'mContinue') throw new Error(`fresh menu looks wrong: ${JSON.stringify(m)}`);
  const answer = (await randomWords(1, ''))[0];
  await openCase(answer);
  await until(READY, 'the intro to finish');
  await type('zzzzz'); await key('Enter');
  await toastSays('/No record of ZZZZZ/');
  const s = await ev(`({ n: NOIR.S.guesses.length, cur: NOIR.S.cur, busy: NOIR.S.busy })`);
  if (s.n !== 0 || s.cur !== 'zzzzz' || s.busy) throw new Error(`invalid word was not refused cleanly: ${JSON.stringify(s)}`);
  for (let i = 0; i < 5; i++) await key('Backspace');
  if (await ev('NOIR.S.cur') !== '') throw new Error('Backspace did not clear the row');
  await guess(answer); await checkReport(answer, true, 1);
  const st = (await saved()).random.stats;
  if (st.played !== 1 || st.won !== 1 || st.dist[0] !== 1 || st.streak !== 1) throw new Error(`stats not recorded: ${JSON.stringify(st)}`);
  return answer;
});
test('loss, informant every round', async () => {
  const [answer, ...wrong] = await randomWords(7, '');
  await openCase(answer, true);
  for (const w of wrong.slice(0, 6)) await guess(w);
  await checkReport(answer, false, 6);
  const inf = await ev('NOIR.S.infLog.length');
  if (inf < 1) throw new Error('forceInf was on but no informant appeared');
  if ((await saved()).random.stats.streak !== 0) throw new Error('a loss did not end the streak');
  return `${answer}, ${inf} informants`;
});
test('win on guess 3', async () => {
  const [answer, ...wrong] = await randomWords(3, '');
  await openCase(answer, false);
  await guess(wrong[0]); await guess(wrong[1]); await guess(answer);
  await checkReport(answer, true, 3);
  return answer;
});
test('save: reopen a case after reload', async () => {
  const [answer, ...wrong] = await randomWords(3, '');
  await openCase(answer, false);
  await guess(wrong[0]); await guess(wrong[1]);
  await until(READY, 'the round to finish');
  const doc = await saved();
  if (doc?.random?.active?.guesses?.length !== 2) throw new Error(`checkpoint missing: ${JSON.stringify(doc?.random?.active)}`);
  if (JSON.stringify(doc).includes(`"${answer}"`)) throw new Error('the answer is readable in the save');
  if (!doc.seen['rnd.tail'] || Object.keys(doc.seen).filter(k => k.startsWith('rnd.core.')).length < 2) throw new Error(`seen marks missing: ${Object.keys(doc.seen)}`);
  await reload();
  await continueCase(2);
  const s = await ev(`({ painted: document.querySelectorAll('#grid .tile[data-s]').length, memo: document.querySelector('#memo').textContent, answer: NOIR.S.answer, counts: NOIR.S.counts.length })`);
  if (s.painted !== 10 || !/reopened/i.test(s.memo) || s.answer !== answer || s.counts !== 2) throw new Error(`bad resume: ${JSON.stringify(s)}`);
  await guess(answer); await checkReport(answer, true, 3);
  if ((await saved()).random.active !== null) throw new Error('finished case was not cleared from the save');
  return answer;
});
test('save: reload mid-scene keeps the guess', async () => {
  const [answer, ...wrong] = await randomWords(3, '');
  await openCase(answer, false);
  await until(READY, 'the intro to finish');
  await ev('NOIR.speed = 2');   // slow the next scene down so the reload lands inside it (the reload restores #speed400)
  await type(wrong[0]); await key('Enter');
  await until('NOIR.S.pending?.length > 0', 'the round scene to start', 20000);
  const pending = await ev('[...NOIR.S.pending]');
  await reload();
  await continueCase(1);
  const doc = await saved();
  if (!pending.every(id => doc.seen[id])) throw new Error(`interrupted scene not marked seen: ${pending}`);
  if (doc.random.active.pending.length) throw new Error('pending scenes left in the checkpoint');
  await guess(wrong[1]); await guess(answer); await checkReport(answer, true, 3);
  return `${answer}, interrupted ${pending.join(' + ')}`;
});
test('menu: in-game menu → main menu → Continue, then dropping the case counts as a loss', async () => {
  const [answer, other, ...wrong] = await randomWords(4, '');
  await openCase(answer, false);
  await guess(wrong[0]);
  await until(READY, 'the round to finish');
  await key('Escape');
  await until(`!document.querySelector('#pause').hidden`, 'Esc to open the in-game menu');
  if (!/SUSPECT 2 OF 6/.test(await ev(`document.querySelector('#pauseMeta').textContent`))) throw new Error('in-game menu shows the wrong suspect');
  await key('Escape');
  await until(`document.querySelector('#pause').hidden && NOIR.screen === 'game'`, 'Esc to close the in-game menu');
  await click('#menuBtn'); await click('#pMenu');
  await until(`NOIR.screen === 'menu'`, 'the main menu');
  await continueCase(1);
  const before = (await saved()).random.stats;
  await toMenu(); await click('#mRandom');
  await until(`!document.querySelector('#modal').hidden`, 'the "drop this case?" dialog');
  await ev(`NOIR.forceAnswer = ${JSON.stringify(other)}`);
  await click('#mDrop');
  await toastSays(`/It was ${answer.toUpperCase()}/`);
  await until(`NOIR.S.answer === ${JSON.stringify(other)}`, 'a new case after dropping');
  const after = (await saved()).random.stats;
  if (after.played !== before.played + 1 || after.won !== before.won || after.streak !== 0) throw new Error(`drop not recorded as a loss: ${JSON.stringify({ before, after })}`);
  await guess(other); await checkReport(other, true, 1);
  return `${answer} dropped`;
});
test('settings: saved, applied, and survive a reload; hard mode enforces clues', async () => {
  await toMenu(); await click('#mSettings');
  await until(`NOIR.screen === 'settings'`, 'the settings screen');
  await click('#set-highContrast'); await click('#set-hardMode');
  await click('input[name="set-textSpeed"][value="fast"]');
  await click('input[name="set-motion"][value="reduced"]');
  await key('Escape');
  await until(`NOIR.screen === 'menu'`, 'Esc to leave settings');
  await reload();
  const p = await ev(`({ s: NOIR.save.get('settings'), hc: document.documentElement.hasAttribute('data-hc'), motion: document.documentElement.dataset.motion,
    green: getComputedStyle(document.documentElement).getPropertyValue('--t-green').trim() })`);
  if (!p.s.highContrast || !p.s.hardMode || p.s.textSpeed !== 'fast' || p.s.motion !== 'reduced' || !p.hc || p.motion !== 'reduced' || p.green !== '#85c0f9')
    throw new Error(`settings not kept or applied: ${JSON.stringify(p)}`);
  // hard mode: find a first guess sharing a letter with the answer, then break the rule
  const answer = (await randomWords(1, ''))[0];
  const first = await ev(`NOIR.ANSWERS.find(w => w !== ${JSON.stringify(answer)} && NOIR.score(w, ${JSON.stringify(answer)}).some(v => v === 2))`);
  const bad = await ev(`(() => { const fb = NOIR.score(${JSON.stringify(first)}, ${JSON.stringify(answer)}); const i = fb.indexOf(2);
    return NOIR.ANSWERS.find(w => w[i] !== ${JSON.stringify(first)}[i] && w !== ${JSON.stringify(answer)}); })()`);
  await openCase(answer, false);
  if (!await ev(`NOIR.S.hard && /HARD/.test(document.querySelector('#caseNo').textContent)`)) throw new Error('hard mode not on for the new case');
  await guess(first);
  await until(READY, 'the round to finish');
  await type(bad); await key('Enter');
  await toastSays('/Hard case/');
  if (await ev('NOIR.S.guesses.length') !== 1) throw new Error('hard mode let a rule-breaking guess through');
  for (let i = 0; i < 5; i++) await key('Backspace');
  await guess(answer); await checkReport(answer, true, 2);
  return `${answer} (${first} then refused ${bad})`;
});
test('audio: sets and moods drive the beds and music; a skipped scene is silent; every cue, loop and bed plays', async () => {
  await toMenu();   // AU needs the title gesture
  const r = await ev(`(async () => {
    const AU = NOIR.AU, A = await import('/js/audio/audio.js'), M = await import('/js/audio/music.js'), B = await import('/js/audio/beds.js');
    const menu = { ctx: !!AU.ctx, loop: AU.loop?.name, bed: AU.bedName };
    const at = [], rings = [];
    const ring = A.CUES.ring; A.CUES.ring = (...a) => { rings.push(1); return ring(...a); };
    const segs = [{ id: 'X', src: '@set bar!\\n@mood noir\\n> In the bar.' }, { id: 'Y', src: '@set station!\\n> At the station.' },
                  { id: 'Z', src: '@set precinct!\\n@mood red\\n> Trouble.' }, { id: 'S', src: '@set docks!\\n@mood noir\\n~sfx ring\\n> Skipped.' },
                  { id: 'H', src: '@set street!\\n~sfx ring\\n> Heard.' },
                  { id: 'Q', src: '@set office!\\n~music radio\\n~amb vault\\n> Quiet.' }, { id: 'W', src: '~sting word\\n@mood gold\\n> Hope.' }];
    await NOIR.play(segs, { vars: {}, flags: {} }, { skip: id => id === 'S' || id === 'Q' ? 'auto' : false, onSegment: id => at.push([id, AU.bedName, AU.loop?.name, rings.length]) });
    A.CUES.ring = ring;
    const after = { bed: AU.bedName };
    for (const k of Object.keys(A.CUES)) AU.play(k, k === 'flip' ? 2 : undefined);
    for (const k of Object.keys(M.LOOPS)) { AU.music(k); AU.pump(1); }
    for (const k of Object.keys(B.BEDS)) { AU.amb(k); AU.pump(1); }
    AU.music('title'); AU.amb('street');
    return { menu, at, after };
  })()`);
  if (!r.menu.ctx || r.menu.loop !== 'title' || r.menu.bed !== 'office') throw new Error(`menu sound: ${JSON.stringify(r.menu)}`);
  const want = [['X', 'bar', 'jukebox', 0], ['Y', 'station', 'bigband', 0], ['Z', 'precinct', 'dread', 0], ['S', 'docks', 'calm', 0], ['H', 'street', 'calm', 1],
    ['Q', 'vault', 'radio', 1], ['W', 'vault', 'hope', 1]];   // ~music and ~amb apply even when skipped; @mood takes over from ~music
  if (JSON.stringify(r.at) !== JSON.stringify(want)) throw new Error(`bed/loop per segment ${JSON.stringify(r.at)}, expected ${JSON.stringify(want)}`);
  if (r.after.bed !== 'board') throw new Error(`after a scene the bed is ${r.after.bed}, expected the board's`);
  return 'bar → jukebox, station → bigband, red → dread, skipped ring silent, ~music/~amb';
});
test('settings: clear all data', async () => {
  await toMenu(); await click('#mSettings');
  await click('#clearBtn');
  if (!await ev(`document.querySelector('#clearGo').disabled`)) throw new Error('"Burn them" enabled before typing DESTROY');
  await click('#clearType'); await type('destroy');
  if (await ev(`document.querySelector('#clearGo').disabled`)) throw new Error('"Burn them" still disabled after typing DESTROY');
  await ev('window.__oldPage = 1');
  await click('#clearGo');
  const t = Date.now();
  while (Date.now() - t < WAIT) { try { if (await ev('!window.__oldPage && !!(window.NOIR && NOIR.ANSWERS.length)')) break; } catch { /* reloading */ } await wait(50); }
  const doc = await saved();
  if (doc.random.stats.played !== 0 || Object.keys(doc.seen).length || doc.settings.highContrast || doc.settings.hardMode) throw new Error(`data not cleared: ${JSON.stringify(doc).slice(0, 200)}`);
  if (await ev(`document.documentElement.hasAttribute('data-hc')`)) throw new Error('high contrast still applied after clearing');
});
part('scenes');
test('skip: a seen segment can be skipped without losing its flags; the unseen one after it still plays', async () => {
  await toMenu();   // AU and the cinema need the title gesture first
  const r = await ev(`(async () => {
    NOIR.speed = 10;
    const shown = [], done = [], ctx = { vars: {}, flags: {} };
    const mo = new MutationObserver(() => { const t = document.querySelector('#narr').textContent; if (t && !shown.includes(t)) shown.push(t); });
    mo.observe(document.querySelector('#narr'), { childList: true, subtree: true, characterData: true });
    const segs = [{ id: 'A', src: '@set office!\\n> Alpha line one, long enough to take a while to type out.\\n~flag fa\\n> Alpha line two.' },
                  { id: 'B', src: '> Bravo line.\\n~flag fb' }];
    const p = NOIR.play(segs, ctx, { skip: id => id === 'A' ? 'ask' : false, onSegment: id => done.push(id) });
    while (document.querySelector('#skipBtn').hidden) await new Promise(r => setTimeout(r, 20));
    await new Promise(r => setTimeout(r, 120));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await p; mo.disconnect(); NOIR.speed = 400;
    // auto: never shown at all
    const shown2 = [], ctx2 = { vars: {}, flags: {} };
    const mo2 = new MutationObserver(() => { const t = document.querySelector('#narr').textContent; if (t && !shown2.includes(t)) shown2.push(t); });
    mo2.observe(document.querySelector('#narr'), { childList: true, subtree: true, characterData: true });
    await NOIR.play([{ id: 'C', src: '> Charlie line.\\n~flag fc' }, { id: 'D', src: '> Delta line.' }], ctx2, { skip: id => id === 'C' ? 'auto' : false });
    mo2.disconnect();
    return { shown, done, flags: ctx.flags, shown2, flags2: ctx2.flags, quiet: NOIR.save && !document.querySelector('#skipBtn').hidden };
  })()`);
  if (!r.flags.fa || !r.flags.fb) throw new Error(`flags lost by skipping: ${JSON.stringify(r.flags)}`);
  if (r.done.join() !== 'A,B') throw new Error(`segments reported ${r.done}`);
  if (r.shown.some(t => t.startsWith('Alpha line two'))) throw new Error('the rest of the skipped segment was shown');
  if (!r.shown.some(t => t.startsWith('Bravo'))) throw new Error('the unseen segment after a skip did not play');
  if (r.shown2.some(t => t.startsWith('Charlie')) || !r.shown2.some(t => t.startsWith('Delta')) || !r.flags2.fc) throw new Error(`auto-skip wrong: ${JSON.stringify(r)}`);
  if (r.quiet) throw new Error('skip button left showing');
});
test('skip: Never hides the button, Always skips the seen briefing, Replay brings it back', async () => {
  const watch = `(() => { window.__sk = { btn: false, legend: false };
    window.__skObs?.disconnect(); window.__skObs = new MutationObserver(() => { if (!document.querySelector('#skipBtn').hidden) __sk.btn = true; if (document.querySelector('#fx .legend')) __sk.legend = true; });
    __skObs.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden'] }); })()`;
  const intro = async (setting, answer) => {
    await ev(`NOIR.setting('skipSeen', '${setting}')`); await ev(watch);
    await openCase(answer, false); await until(READY, 'the intro to finish');
    return ev('({ ...window.__sk })');
  };
  const [a, b, c, d] = await randomWords(4, '');
  const never = await intro('never', a);   // plays the briefing in full (and marks it seen if it wasn't)
  if (never.btn || !never.legend) throw new Error(`Never: ${JSON.stringify(never)}`);
  if (!(await saved()).seen['rnd.tail']) throw new Error('the briefing was not marked seen');
  const always = await intro('always', b);
  if (always.btn || always.legend) throw new Error(`Always should skip the seen briefing silently: ${JSON.stringify(always)}`);
  await toMenu(); await click('#mSettings'); await click('#replayBtn'); await toastSays('/briefing will play/'); await key('Escape');
  if ((await saved()).seen['rnd.tail']) throw new Error('Replay the briefing did not un-see it');
  const replay = await intro('always', c);
  if (!replay.legend) throw new Error('after Replay the briefing, the legend should play even on Always');
  // Ask: the button shows for the (now seen again) briefing, and Esc skips it
  await ev(`NOIR.setting('skipSeen', 'ask')`); await ev(watch);
  await ev('NOIR.speed = 20'); await ev(`NOIR.forceAnswer = ${JSON.stringify(d)}`);
  await toMenu(); await click('#mRandom'); await wait(50); if (await ev(`!document.querySelector('#modal').hidden`)) await click('#mDrop');
  await until(`!document.querySelector('#skipBtn').hidden`, 'the SKIP button on a seen scene', 30000);
  await key('Escape');
  await until(READY, 'the board after skipping', 15000);
  await ev('NOIR.speed = 400');
  return 'never / always / replay / ask';
});
test('notes: an informant clue goes into the case notes and survives a reload', async () => {
  const [answer, ...wrong] = await randomWords(3, '');
  await openCase(answer, true);
  await guess(wrong[0]);
  await until(READY, 'the round to finish');
  const n = await ev(`({ btn: document.querySelector('#notesBtn').textContent, dis: document.querySelector('#notesBtn').disabled, notes: NOIR.S.notes.length, inf: NOIR.S.infLog.length })`);
  if (n.inf && (n.notes !== n.inf || n.dis || !/Notes \(1\)/.test(n.btn))) throw new Error(`notes not recorded: ${JSON.stringify(n)}`);
  if (!n.inf) return `${answer}: no informant was possible this round (skipped)`;
  await click('#notesBtn');
  await until(`!document.querySelector('#notes').hidden && document.querySelectorAll('#notesList li .big').length === 1`, 'the case notes');
  await key('Escape');
  await until(`document.querySelector('#notes').hidden`, 'Esc to close the notes');
  await reload(); await continueCase(1);
  if (await ev('NOIR.S.notes.length') !== 1) throw new Error('notes lost across a reload');
  await guess(answer); await checkReport(answer, true, 2);
  return answer;
});
part('story');
test('story: New Game → chapter 1 won on suspect 2 → the "kept" interlude → chapter 2', async () => {
  const [a1, w1, a2] = await randomWords(3, '');
  await ev(`NOIR.forceAnswer = ${JSON.stringify(a1)}; NOIR.forceInf = false`);
  await toMenu();
  if (await ev(`!!NOIR.save.get('campaign')`)) throw new Error('a campaign exists before New Game');
  await click('#mNewGame');
  await until(STORY_READY(1), 'chapter 1 to begin');
  const head = await ev(`document.querySelector('#caseNo').textContent`);
  if (!/^CHAPTER 1 · CASE No\./.test(head)) throw new Error(`case header: ${head}`);
  let doc = await saved();
  const at = doc.campaign?.attempt;
  if (at?.chapter !== 1 || at.n !== 1 || !at.pendingSeen.includes('c01.tail') || !at.pendingSeen.some(k => k.startsWith('c01.intro.'))) throw new Error(`attempt: ${JSON.stringify(at)}`);
  if (storySeen(doc, 1).length) throw new Error('chapter scenes were marked seen before the chapter was won (D1)');
  if (doc.story.reached !== 1) throw new Error(`story.reached is ${doc.story.reached}`);
  await guess(w1); await guess(a1);
  await checkStoryReport(a1, true, 2, 'Next: Chapter 2');
  doc = await saved();
  const r = doc.campaign.results[0];
  if (doc.campaign.chapter !== 2 || r?.chapter !== 1 || r.guesses !== 2 || r.attempts !== 1 || doc.campaign.pendingInterlude !== 1) throw new Error(`result not recorded: ${JSON.stringify(doc.campaign)}`);
  if (JSON.stringify(doc).includes(`"${a1}"`)) throw new Error('the answer is readable in the save');
  const seen = storySeen(doc, 1);
  if (!seen.includes('c01.tail') || !seen.some(k => k.startsWith('c01.win.epi.2.')) || !seen.some(k => k.startsWith('c01.beat.fast.'))) throw new Error(`seen marks not committed on the win: ${seen}`);
  if (doc.dossier[1]?.status !== 'apprehended') throw new Error(`dossier: ${JSON.stringify(doc.dossier)}`);
  await ev(`NOIR.forceAnswer = ${JSON.stringify(a2)}`);
  await click('#rNew');
  await until(STORY_READY(2), 'chapter 2 to begin after the interlude');
  doc = await saved();
  if (!doc.seen['c01.inter.kept'] || doc.seen['c01.inter.late'] || doc.seen['c01.inter.missed']) throw new Error(`wrong interlude: ${storySeen(doc, 1).filter(k => k.includes('inter'))}`);
  if (doc.campaign.pendingInterlude !== null || doc.campaign.attempt?.chapter !== 2) throw new Error(`campaign after the interlude: ${JSON.stringify(doc.campaign)}`);
  return `${a1} on suspect 2 → kept`;
});
test('story: a lost chapter is retold (attempt 2 avoids its scenes), Continue resumes it, and the retry costs the interlude a step', async () => {
  const a2 = await ev('NOIR.S.answer');
  const [ans, ...wrong] = await randomWords(8, a2);
  for (const w of wrong.slice(0, 6)) await guess(w);
  await checkStoryReport(a2, false, 6, 'Tell it again');
  let doc = await saved();
  const used = doc.campaign.usedScenes[2] || [];
  if (doc.campaign.chapter !== 2 || doc.campaign.attempt?.n !== 2 || doc.campaign.results.length !== 1) throw new Error(`no rollback: ${JSON.stringify(doc.campaign)}`);
  for (const slot of ['c02.intro.', 'c02.core.5-', 'c02.loss.climax.', 'c02.beat.escaped.']) if (!used.some(k => k.startsWith(slot))) throw new Error(`usedScenes is missing ${slot}*: ${used}`);
  if (storySeen(doc, 2).length) throw new Error(`a lost attempt left seen marks: ${storySeen(doc, 2)}`);
  if (doc.dossier[2]?.status !== 'escaped') throw new Error(`dossier: ${JSON.stringify(doc.dossier[2])}`);
  await ev(`NOIR.forceAnswer = ${JSON.stringify(ans)}`);
  await click('#rNew');
  await until(`NOIR.S.answer === ${JSON.stringify(ans)} && ${STORY_READY(2)}`, 'the retold chapter 2');
  await guess(wrong[6]);
  await until(READY, 'the round to finish');
  doc = await saved();
  const again = doc.campaign.attempt.pendingSeen.filter(k => k !== 'c02.tail' && used.includes(k));
  if (again.length) throw new Error(`the retry replayed scenes from the failed attempt: ${again}`);
  await reload();
  await continueCase(1);
  await guess(ans);
  await checkStoryReport(ans, true, 2, 'Next: Chapter 3');
  doc = await saved();
  const r = doc.campaign.results.find(x => x.chapter === 2);
  if (r?.guesses !== 2 || r.attempts !== 2 || doc.dossier[2]?.status !== 'apprehended') throw new Error(`result: ${JSON.stringify(r)}`);
  await click('#rNew');
  await until(STORY_READY(3), 'chapter 3 to begin after the interlude');
  doc = await saved();
  if (!doc.seen['c02.inter.late'] || doc.seen['c02.inter.kept']) throw new Error(`a retried 2-suspect win should play "late": ${storySeen(doc, 2).filter(k => k.includes('inter'))}`);
  await toMenu();
  const sub = await ev(`document.querySelector('#mContinueSub').textContent`);
  if (doc.campaign.chapter !== 3 || !/^Chapter 3: Dead Man's Sentence · suspect 1 of 6/.test(sub)) throw new Error(`after chapter 2: chapter ${doc.campaign.chapter}, Continue "${sub}"`);
  return `${a2} escaped, ${ans} on attempt 2 → late`;
});
test('story: Chapter Select replays without touching the run; the dossier shows who was caught', async () => {
  await toMenu();
  const before = JSON.stringify((await saved()).campaign);
  await click('#mChapters');
  await until(`NOIR.screen === 'chapters'`, 'Chapter Select');
  const locked = await ev(`[...document.querySelectorAll('#chList .item')].map(b => b.classList.contains('locked'))`);
  if (locked.join() !== 'false,false,false,true,true,true,true,true,true,true') throw new Error(`chapter locks: ${locked}`);
  const ans = (await randomWords(1, ''))[0];
  await ev(`NOIR.forceAnswer = ${JSON.stringify(ans)}`);
  await click('#chList .item[data-ch="1"]');
  await until(`NOIR.S.answer === ${JSON.stringify(ans)} && ${STORY_READY(1)}`, 'the chapter 1 replay');
  await guess(ans);
  await checkStoryReport(ans, true, 1, 'Play it again');
  const doc = await saved();
  if (JSON.stringify(doc.campaign) !== before) throw new Error('a replay changed the campaign (D2)');
  if (doc.story.best[1] !== 1 || doc.dossier[1]?.guesses !== 1) throw new Error(`best/dossier not updated: ${JSON.stringify({ best: doc.story.best, d: doc.dossier[1] })}`);
  await toMenu(); await click('#mDossier');
  await until(`NOIR.screen === 'dossier'`, 'the dossier');
  const page = () => ev(`({ h: document.querySelector('#doPage h3').textContent, st: document.querySelector('#doPage .status').textContent, idx: document.querySelector('#doIdx').textContent })`);
  const pages = [await page()];
  for (let i = 0; i < 3; i++) { await click('#doNext'); pages.push(await page()); }
  const [p1, p2, p3, p4] = pages;
  if (p1.h !== 'Linus Pell' || p1.st !== 'Apprehended · 1 suspect' || p1.idx !== 'Chapter 1 of 10') throw new Error(`dossier page 1: ${JSON.stringify(p1)}`);
  if (p2.h !== 'Della Marsh' || p2.st !== 'Apprehended · 2 suspects') throw new Error(`dossier page 2: ${JSON.stringify(p2)}`);
  if (p3.h !== 'Augustin Fairweather' || p3.st !== 'At large') throw new Error(`dossier page 3 (reached, not caught): ${JSON.stringify(p3)}`);
  if (p4.st !== 'Classified' || /Avery/.test(p4.h)) throw new Error(`dossier page 4 should be redacted: ${JSON.stringify(p4)}`);
  await key('Escape');
  await until(`NOIR.screen === 'menu'`, 'Esc back to the menu');
  return ans;
});
test('story: New Game asks before replacing a run; every ending plays from forced results', async () => {
  await toMenu(); await click('#mNewGame');
  await until(`!document.querySelector('#modal').hidden`, 'the "Start over?" dialog');
  const runId = await ev(`NOIR.save.get('campaign.runId')`);
  await click('#mKeep');
  await until(`document.querySelector('#modal').hidden`, 'the dialog to close');
  if (await ev(`NOIR.save.get('campaign.runId')`) !== runId || await ev('NOIR.screen') !== 'menu') throw new Error('"Keep my run" did not keep the run');
  const runs = { egg: Array(10).fill(1), A: [2, 2, 3, 2, 2, 3, 2, 2, 3, 2], B: Array(10).fill(3), C: Array(10).fill(4), D: Array(10).fill(5), bad: Array(10).fill(6) };
  for (const [want, gs] of Object.entries(runs)) {
    const got = await ev(`(async () => {
      NOIR.save.update(d => { Object.assign(d.campaign, { chapter: 11, finished: null, pendingInterlude: null, attempt: null,
        results: ${JSON.stringify(gs)}.map((g, i) => ({ chapter: i + 1, guesses: g, attempts: 1, answer: '', at: 0 })) }); });
      return NOIR.campaign.playEnding(); })()`);
    if (got !== want) throw new Error(`results ${gs} gave ending ${got}, expected ${want}`);
    await toastSays(`/Ending found/`);
  }
  const doc = await saved();
  if (Object.keys(doc.story.endings).sort().join() !== 'A,B,C,D,bad,egg' || doc.story.fastest !== 10) throw new Error(`endings record: ${JSON.stringify(doc.story)}`);
  if (await ev(`/Chapter/.test(document.querySelector('#mContinueSub').textContent)`)) throw new Error('a finished run is still offered by Continue');
  await click('#mChapters');
  if (!await ev(`/6 of 6/.test(document.querySelector('#chNote').textContent)`)) throw new Error('Chapter Select does not list the endings found');
  for (const id of ['end.a', 'end.b', 'end.c', 'end.d', 'end.bad', 'end.egg', 'end.close']) if (!doc.seen[id]) throw new Error(`ending scene ${id} was not marked seen`);
  if (Object.keys(doc.seen).filter(k => k.startsWith('end.coda.')).length < 4) throw new Error('codas were not marked seen');
  if (await ev(`document.querySelectorAll('#chEndings button').length`) !== 6) throw new Error('Chapter Select should offer six ending replays');
  await ev(`(() => { window.__cine = false; const c = document.querySelector('#cinema');
    new MutationObserver(() => { if (!c.hidden) window.__cine = true; }).observe(c, { attributes: true, attributeFilter: ['hidden'] }); })()`);
  await click('#chEndings button[data-end="A"]');
  await until(`window.__cine && NOIR.screen === 'chapters' && document.querySelector('#cinema').hidden`, 'the ending replay to play and return to Chapter Select');
  await key('Escape');
  return 'egg, A, B, C, D, bad; replayed A';
});
// A whole campaign at speed: New Game → ten chapters, each won on suspect winAt → every interlude → the ending. Returns the save.
async function playRun(winAt) {
  await ev(`NOIR.save.update(d => { for (const k of Object.keys(d.seen)) if (k.startsWith('end.')) delete d.seen[k]; })`);   // so we can see which ending scenes this run played
  let [ans] = await randomWords(1, '');
  await ev(`NOIR.forceAnswer = ${JSON.stringify(ans)}; NOIR.forceInf = false`);
  await toMenu(); await click('#mNewGame');
  await wait(50); if (await ev(`!document.querySelector('#modal').hidden`)) await click('#mDrop');   // "Start over?"
  for (let n = 1; n <= 10; n++) {
    await until(`NOIR.S.answer === ${JSON.stringify(ans)} && ${STORY_READY(n)}`, `chapter ${n} to begin`);
    for (const w of await randomWords(winAt - 1, ans)) await guess(w);
    await guess(ans);
    await checkStoryReport(ans, true, winAt, n < 10 ? `Next: Chapter ${n + 1}` : 'The verdict');
    if (n < 10) { [ans] = await randomWords(1, ''); await ev(`NOIR.forceAnswer = ${JSON.stringify(ans)}`); }
    await click('#rNew');
  }
  await until(`NOIR.screen === 'menu'`, 'the menu after the ending');
  await toastSays('/Ending found/');
  return saved();
}
const FLAGS_CATCH = ['index_half', 'records_saved', 'lola_caught'], FLAGS_NEAR = ['notary_free', 'dooley_hurt', 'briggs_out', 'penny_free', 'vera_saved_herself'];
part('campaign');
test('campaign: all ten chapters on the first suspect → every interlude kept, the catch flags, and the easter egg', async () => {
  const doc = await playRun(1);
  const flags = Object.keys(doc.campaign.storyFlags).sort();
  if (flags.join() !== [...FLAGS_CATCH].sort().join()) throw new Error(`story flags: ${flags}`);
  if (doc.campaign.finished !== 'egg' || !doc.story.endings.egg || !doc.seen['end.egg']) throw new Error(`ending: ${doc.campaign.finished}`);
  for (let n = 1; n <= 9; n++) if (!doc.seen[`c0${n}.inter.kept`]) throw new Error(`chapter ${n}'s kept interlude did not play`);
  if (doc.campaign.results.length !== 10 || doc.campaign.results.some(r => r.guesses !== 1 || r.attempts !== 1)) throw new Error(`results: ${JSON.stringify(doc.campaign.results)}`);
  const ends = Object.keys(doc.seen).filter(k => k.startsWith('end.'));
  if (ends.join() !== 'end.egg') throw new Error(`the egg should play alone (no codas, no close): ${ends}`);
  return 'egg; flags ' + flags.join(', ');
});
test('campaign: all ten chapters at dawn (suspect 6) → every interlude missed, the near-miss flags, and the bad ending', async () => {
  const doc = await playRun(6);
  const flags = Object.keys(doc.campaign.storyFlags).sort();
  if (flags.join() !== [...FLAGS_NEAR].sort().join()) throw new Error(`story flags: ${flags}`);
  if (doc.campaign.finished !== 'bad' || !doc.seen['end.bad'] || !doc.seen['end.close']) throw new Error(`ending: ${doc.campaign.finished}`);
  for (let n = 1; n <= 9; n++) if (!doc.seen[`c0${n}.inter.missed`]) throw new Error(`chapter ${n}'s missed interlude did not play`);
  const ends = Object.keys(doc.seen).filter(k => k.startsWith('end.')).sort().join();
  const want = ['end.bad', 'end.close', ...['pop', 'vera', 'nora', 'bottle'].map(t => `end.coda.${t}.worst`)].sort().join();
  if (ends !== want) throw new Error(`ending scenes played: ${ends}; expected ${want}`);
  return 'bad; flags ' + flags.join(', ');
});
part('story');
test('transfer: export → clear all data → import gives back the same files; a bad paste is refused', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wordlenoir-dl-'));
  try {
    await send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: dir });
    const before = await saved();
    await toMenu(); await click('#mSettings');
    await click('#exportBtn');
    let file; for (let i = 0; i < 400 && !file; i++) { await wait(50); file = fs.readdirSync(dir).find(f => /^wordle-noir-save-\d{4}-\d\d-\d\d\.json$/.test(f)); }
    if (!file) throw new Error(`no export file downloaded (the folder holds: ${fs.readdirSync(dir).join(', ') || 'nothing'})`);
    const exported = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
    const strip = d => { const { app, exportedAt, updatedAt, ...rest } = d; return JSON.stringify(rest); };
    if (exported.app !== 'wordle-noir' || strip(exported) !== strip(before)) throw new Error('export does not match the save');
    // bad paste
    await click('#pasteBtn'); await click('#pasteText');
    await send('Input.insertText', { text: '{"app":"wordle-noir", nope' });
    await click('#pasteGo');
    await until(`!document.querySelector('#importErr').hidden && /JSON/.test(document.querySelector('#importErr').textContent)`, 'the bad paste to be refused');
    // clear everything
    await click('#clearBtn'); await click('#clearType'); await type('destroy');
    await ev('window.__oldPage = 1'); await click('#clearGo');
    for (let i = 0; i < 200; i++) { try { if (await ev('!window.__oldPage && !!(window.NOIR && NOIR.ANSWERS.length)')) break; } catch { /* reloading */ } await wait(50); }
    if ((await saved()).random.stats.played !== 0) throw new Error('clear did not clear');
    // import the file
    await toMenu(); await click('#mSettings');
    const { result } = await send('Runtime.evaluate', { expression: `document.querySelector('#importFile')` });
    await send('DOM.setFileInputFiles', { files: [path.join(dir, file)], objectId: result.objectId });
    await until(`!document.querySelector('#importConfirm').hidden`, 'the import summary');
    const summary = await ev(`document.querySelector('#importSummary').textContent`);
    if (!summary.includes(`${before.random.stats.played} random case`)) throw new Error(`import summary: ${summary}`);
    await ev('window.__oldPage = 1'); await click('#importGo');
    for (let i = 0; i < 200; i++) { try { if (await ev('!window.__oldPage && !!(window.NOIR && NOIR.ANSWERS.length)')) break; } catch { /* reloading */ } await wait(50); }
    const after = await saved();
    if (strip(after) !== strip(before)) throw new Error('imported save differs from the exported one');
    return `${file}: ${summary.split('.')[0]}`;
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
part('scenes');
test('mobile: the versus fits a portrait phone; a landscape phone shows the whole keyboard', async () => {
  const phone = (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
  try {
    await phone(412, 915); await toMenu();
    // the versus at real speed, measured once it has slid in
    const vs = await ev(`(async () => {
      NOIR.speed = 1; const p = NOIR.play('%%DASH | THE WORD', { vars: {}, flags: {} });
      await new Promise(r => setTimeout(r, 2600));   // 1.3 s fading in from black, then the slide
      const out = [...document.querySelectorAll('.vs-half img')].map(s => { const b = s.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom }; });
      NOIR.speed = 400; await p; return { out, w: innerWidth, h: innerHeight };
    })()`);
    for (const [i, b] of vs.out.entries()) if (b.r - b.l > vs.w * 1.1 || b.t < 0 || b.b > vs.h + 1) throw new Error(`versus bust ${i} doesn't fit a ${vs.w}×${vs.h} screen: ${JSON.stringify(b)}`);
    await phone(915, 412);
    const [answer] = await randomWords(1, '');
    await openCase(answer, false);
    await until(READY, 'the board');
    const kb = await ev(`(() => { const b = document.querySelector('#kb').getBoundingClientRect(), g = document.querySelector('#grid').getBoundingClientRect(); return { kb: b.bottom, grid: g.bottom, h: innerHeight }; })()`);
    if (kb.kb > kb.h + 1 || kb.grid > kb.h + 1) throw new Error(`landscape board runs off the screen: ${JSON.stringify(kb)}`);
    await guess(answer); await checkReport(answer, true, 1);
    return `busts ${vs.out.map(b => Math.round(b.r - b.l)).join('/')} px wide on 412; keyboard ends at ${Math.round(kb.kb)} of 412`;
  } finally { await send('Emulation.clearDeviceMetricsOverride'); }
});
test('save: blocked storage warns and still plays', async () => {
  const { identifier } = await send('Page.addScriptToEvaluateOnNewDocument', { source: `Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError'); } });` });
  try {
    await reload();
    if (await ev('NOIR.save.status.reason') !== 'blocked') throw new Error('store did not notice storage is blocked');
    await toMenu();
    await toastSays(`/isn't keeping/`);
    const answer = (await randomWords(1, ''))[0];
    await openCase(answer);
    await guess(answer); await checkReport(answer, true, 1);
  } finally {
    await send('Page.removeScriptToEvaluateOnNewDocument', { identifier }); await reload();
  }
});
test('3D: the office at normal speed: tags sit on their objects, clicking an object works, scenes go live, Still pictures turns it all off, and the 3D switch and the slow question work', async () => {
  await ev(`NOIR.speed = 1; NOIR.LIVE.home('street')`);
  for (let i = 0; i < 400 && !await ev('NOIR.LIVE.on'); i++) { await wait(50); if (await ev(`NOIR.LIVE.quality() === 'still'`)) { await ev('NOIR.speed = 400'); return 'SKIPPED: no graphics card here'; } }
  await ev(`NOIR.setting('graphics', 'high'), 0`);   // Automatic drops to still pictures on a slow frame rate, and the other parts are running beside this one
  await until(`NOIR.LIVE.name === 'street'`, 'the title street in 3D'); await toMenu();
  await until(`!document.querySelector('#v3dLoad').hidden || NOIR.HUB.live`, 'the menu to say the office is loading');
  await until(`NOIR.HUB.live && document.documentElement.classList.contains('hub')`, 'the office in 3D'); await wait(1500);
  const tags = await ev(`[...document.querySelectorAll('#menu .item')].map(b => { const r = b.getBoundingClientRect(); return { id: b.id, x: r.x, y: r.y, r: r.right, b: r.bottom, w: r.width }; })`);
  for (const t of tags) if (!t.w || t.x < 0 || t.y < 0 || t.r > 1280 || t.b > 800) throw new Error(`tag off screen: ${JSON.stringify(t)}`);
  // the radio itself, not its label
  const at = await ev(`(() => { const E = NOIR.LIVE.engine, o = E.cur.items.mSettings.pick, p = E.project(o.position.clone().setY(o.position.y + .12)); return { x: p.x, y: p.y }; })()`);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...at }); await wait(300);
  if (!await ev(`document.querySelector('#mSettings').classList.contains('hot')`)) throw new Error('pointing at the radio did not light its tag');
  for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, ...at, button: 'left', clickCount: 1 });
  await until(`NOIR.screen === 'settings'`, 'Settings to open from the radio'); await wait(600); await click('#setBack');
  await until(`NOIR.screen === 'menu' && !NOIR.HUB.busy`, 'the menu again');
  await ev(`window.__p = NOIR.play('@set vault\\n~wait 6000', { vars: {}, flags: {} })`.replace('window.__p = ', 'void (window.__p = ') + ')');
  await until(`NOIR.LIVE.name === 'vault' && document.querySelector('.bgs').contains(NOIR.LIVE.engine.canvas)`, 'the vault in 3D, in the cinema');
  await ev('NOIR.speed = 20, 0'); await until(`document.querySelector('#cinema').hidden`, 'the scene to end'); await ev('NOIR.speed = 1');
  await until(`NOIR.HUB.live`, 'the office to come back'); const fps = await ev('NOIR.LIVE.engine.scale');
  await ev(`NOIR.setting('graphics', 'still')`); await until(`!NOIR.LIVE.on && !document.documentElement.classList.contains('hub') && !document.querySelector('#live')`, 'the flat menu');
  await click('#mDossier'); await until(`NOIR.screen === 'dossier'`, 'the dossier from the flat menu'); await click('#doBack');
  // the switch on the menu, and the question when it's too slow (3D is never turned off without asking)
  await click('#v3dBtn'); await until(`NOIR.LIVE.status === 'loading' && !document.querySelector('#v3dLoad').hidden && getComputedStyle(document.querySelector('.folder')).visibility === 'hidden'`, 'the wait for the office');
  await until('NOIR.HUB.live', 'the office after switching 3D on');
  await ev(`NOIR.setting('graphics', 'auto'); (async () => { for (let i = 0; i < 200 && !NOIR.LIVE.engine?.low; i++) { NOIR.LIVE.engine?.onSlow(); await new Promise(r => setTimeout(r, 50)); } NOIR.LIVE.engine.onSlow(); })()`);
  await until(`!document.querySelector('#slow3d').hidden`, 'the question about slow 3D'); await click('#slowOff');
  await until(`!NOIR.LIVE.on && NOIR.LIVE.status === 'off' && document.querySelector('#slow3d').hidden && document.querySelector('#v3dBtn').getAttribute('aria-checked') === 'false'`, '3D to be off');
  await ev(`NOIR.speed = 400; NOIR.setting('graphics', 'auto')`);
  return `resolution scale ${fps}`;
});
for (let i = 1; i <= CASES; i++) test(`random case ${i}/${CASES}`, async () => {
  const [answer, ...wrong] = await randomWords(7, '');
  const winAt = Math.floor(Math.random() * 7) + 1;   // 7 = never: a loss
  await openCase(answer, Math.random() < .5 ? undefined : Math.random() < .5);
  for (let g = 1; g <= 6; g++) { if (g === winAt) { await guess(answer); break; } await guess(wrong[g - 1]); }
  await checkReport(answer, winAt <= 6, Math.min(winAt, 6));
  return `${answer} ${winAt <= 6 ? 'won on ' + winAt : 'lost'}`;
});

// ---------- run ----------
// Without --part, every part runs at once, each in its own copy of this script (its own server, browser and save).
const ONLY = opt('only', null); if (ONLY) tests.splice(0, tests.length, ...tests.filter(t => t.name.toLowerCase().includes(ONLY.toLowerCase())));
const PART = opt('part', null), parts = [...new Set(tests.map(t => t.group))];
if (!PART && !HEADED && !ONLY) {
  const t = Date.now(), codes = await Promise.all(parts.map(p => new Promise(done => {
    const c = spawn(process.execPath, [fileURLToPath(import.meta.url), ...args, '--part', p], { stdio: ['ignore', 'pipe', 'inherit'] }); let out = '';
    c.stdout.on('data', d => { out += d; }); c.on('close', code => { process.stdout.write(`\n[${p}] ${out}`); done(code); });
  })));
  const bad = codes.filter(Boolean).length;
  console.log(bad ? `\ne2e FAILED in ${bad} of ${parts.length} parts.` : `\ne2e passed: ${tests.length} scenarios, ${parts.length} parts at once, ${((Date.now() - t) / 1000).toFixed(1)}s.`); process.exit(bad ? 1 : 0);
}
if (PART) tests.splice(0, tests.length, ...tests.filter(t => t.group === PART));
if (!tests.length) { console.error('Nothing to run: unknown part or no matching scenario. Parts: ' + parts.join(', ')); process.exit(1); }
const browser = findBrowser();
if (!browser) { console.error('No Chrome, Edge or Chromium found. Set CHROME=/path/to/browser.'); process.exit(1); }
const port = await freePort(), base = `http://localhost:${port}`;
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'wordlenoir-e2e-'));
const server = spawn(process.execPath, [path.join(ROOT, 'tools/dev-server.mjs')], { env: { ...process.env, PORT: port }, stdio: 'ignore' });
const chrome = spawn(browser, [...(HEADED ? [] : ['--headless=new']), '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--window-size=1280,800',
  '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--mute-audio', '--ignore-gpu-blocklist', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', 'about:blank'], { stdio: 'ignore' });
let failed = 0;
const t0 = Date.now();
try {
  let devPort;
  for (let i = 0; i < 100 && !devPort; i++) { await wait(100); try { devPort = +fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch {} }
  if (!devPort) throw new Error('browser did not open a DevTools port');
  for (let i = 0; i < 100; i++) { try { if ((await fetch(base + '/')).ok) break; } catch {} await wait(100); }
  const page = (await (await fetch(`http://127.0.0.1:${devPort}/json/list`)).json()).find(t => t.type === 'page');
  ws = new WebSocket(page.webSocketDebuggerUrl); ws.onmessage = onMessage;
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('could not connect to the browser')); });
  await send('Runtime.enable'); await send('Log.enable'); await send('Network.enable'); await send('Page.enable');
  await send('Network.setBlockedURLs', { urls: ['*cloudflareinsights.com*', '*fonts.googleapis.com*', '*fonts.gstatic.com*', '*/cdn-cgi/*'] });
  await send('Page.navigate', { url: `${base}/#speed${SPEED}` });
  console.log(`e2e: ${path.basename(browser)} · ${base}/#speed${SPEED}`);
  for (let i = 0; i < 400; i++) { try { if (await ev('!!(window.NOIR && NOIR.pack && NOIR.ANSWERS.length)')) break; } catch { /* still loading */ } await wait(50); }
  for (const { name, fn } of tests) {
    const t = Date.now();
    try {
      const note = await fn();
      if (problems.length) throw new Error(problems.splice(0).join('\n       '));
      const missing = await ev('[...NOIR.MISSING]');
      if (missing.length) throw new Error(`scripts referenced unfilled {vars}: ${missing.join(', ')}`);
      console.log(`  ok    ${name}${note ? ` (${note})` : ''}  ${((Date.now() - t) / 1000).toFixed(1)}s`);
    } catch (e) {
      failed++;
      const at = await Promise.race([ev(`JSON.stringify({ screen: NOIR.screen, graphics: NOIR.LIVE.quality(), live: NOIR.LIVE.name, cinema: !document.querySelector('#cinema').hidden, speed: NOIR.speed })`), wait(3000)]).catch(err => err.message);
      console.log(`  FAIL  ${name}  ${((Date.now() - t) / 1000).toFixed(1)}s\n       ${e.message}\n       game: ${at}${problems.length ? '\n       ' + problems.splice(0).join('\n       ') : ''}`);
      break;   // later scenarios depend on the page being in a sane state
    }
  }
  if (problems.length) { failed++; console.log('  FAIL  ' + problems.join('\n        ')); }
} catch (e) {
  failed++; console.log('  FAIL  ' + e.message);
} finally {
  try { await Promise.race([send('Browser.close'), wait(2000)]); } catch {}
  ws?.close(); chrome.kill(); server.kill();
  await wait(300);
  try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {}
}
console.log(failed ? `\ne2e failed (${((Date.now() - t0) / 1000).toFixed(1)}s).` : `\ne2e passed: ${tests.length} scenarios in ${((Date.now() - t0) / 1000).toFixed(1)}s.`);
process.exit(failed ? 1 : 0);
