import { CAST } from '../content/cast.js';

// The cast's faces: rendered portraits and the eye strips used in cut-ins (tools/assets/build-portraits.mjs), one pair per CAST key.   [DOM-free]
const url = f => new URL(`../../assets/cast/${f}.webp`, import.meta.url).href;
export const portraitURL = key => url(CAST[key] ? key : 'WALT');
export const eyesURL = key => url((CAST[key] ? key : 'WALT') + '-eyes');
export const portrait = key => `<img src="${portraitURL(key)}" width="660" height="780" alt="" draggable="false">`;
export const eyes = key => `<img src="${eyesURL(key)}" width="1600" height="240" alt="" draggable="false">`;
