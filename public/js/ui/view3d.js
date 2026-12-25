import { $ } from '../core/dom.js';
import { LIVE } from '../three/live.js';
import { HUB } from '../three/hub.js';
import { store } from '../save/store.js';
import { screen } from './screens.js';
import { setSetting, onChange } from './settings.js';

// What the player is told about 3D, and the switch for it. The game is in 3D wherever it can be, so:
//   loading   the menu waits for the office (with a bar, and a way out) instead of showing the flat folder first
//   the switch (#v3dBtn)   always on the menu: 3D on / off. It's the same setting as Settings → 3D graphics.
//   a note    why 3D is off when the player didn't turn it off, and how to get it
//   slow      asks before giving up on 3D (#slow3d); nothing is switched off behind the player's back
const ACCEL = 'Turn on “graphics acceleration” (or “hardware acceleration”) in the browser\'s settings, then restart the browser.';
const NOTES = {
  software: `3D is off because this browser isn't using your graphics card. ${ACCEL}`,
  failed: `3D couldn't start in this browser. If it keeps happening: ${ACCEL[0].toLowerCase()}${ACCEL.slice(1)}`,
  lost: '3D stopped because the graphics card reset.',
  offline: 'The 3D pictures didn\'t arrive. Check your connection, then turn 3D on again.',
  data: '3D is off because this browser is set to save data.',
  off: 'The game is better in 3D: a room to explore, and scenes that move.'
};
const btn = $('#v3dBtn'), note = $('#v3dNote'), load = $('#v3dLoad'), slow = $('#slow3d'), html = document.documentElement;
let hint = null;   // the same note under the setting

function turnOn() {
  const s = LIVE.status; LIVE.retry();
  setSetting('graphics', s === 'software' || s === 'data' ? 'low' : 'auto');   // Auto would decide against it again
}
const turnOff = () => { slow.hidden = true; setSetting('graphics', 'still'); };

function refresh() {
  const s = LIVE.status, on = s === 'on' || s === 'loading', wait = on && screen() === 'menu' && !HUB.live, was = html.classList.contains('load3d');
  html.classList.toggle('load3d', wait); load.hidden = !wait;
  btn.hidden = s === 'none' || wait; btn.setAttribute('aria-checked', on); btn.querySelector('b').textContent = on ? 'On' : 'Off';
  const text = NOTES[s] || ''; if (note.textContent !== text) note.textContent = text; note.hidden = !text;
  if (!on) slow.hidden = true;
  if (!hint) { const f = $('#setForm input[data-k="graphics"]')?.closest('fieldset'); if (f) { hint = document.createElement('small'); hint.className = 'why'; f.append(hint); } }
  if (hint) { hint.textContent = s === 'off' ? '' : text; hint.hidden = !hint.textContent; }
  // the folder can't hold the focus while it's hidden
  const at = document.activeElement;
  if (wait && !was && (at === document.body || $('#menu').contains(at))) $('#v3dSkip').focus({ preventScroll: true });
  if (!wait && was && screen() === 'menu' && (at === document.body || load.contains(at))) $('#menu .item:not(:disabled)')?.focus({ preventScroll: true });
}

export function initView3d() {
  btn.onclick = () => { if (btn.getAttribute('aria-checked') === 'true') turnOff(); else turnOn(); refresh(); btn.focus(); };
  $('#v3dSkip').onclick = () => { turnOff(); refresh(); };
  $('#slowOff').onclick = turnOff;
  $('#slowKeep').onclick = () => { slow.hidden = true; setSetting('graphics', 'low'); };   // chosen now, so it's not asked again
  LIVE.onSlow = () => { slow.hidden = false; };
  // the last stretch is the graphics card getting ready, which doesn't report
  LIVE.onProgress = p => load.style.setProperty('--p', Math.round(4 + p * 86) + '%');
  LIVE.onStatus = HUB.onLayout = refresh; onChange(k => { if (k === 'graphics') refresh(); });
  refresh();
}
export const refreshView3d = refresh;
