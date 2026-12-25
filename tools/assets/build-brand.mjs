// The small pictures: the cigarettes on the desk, the share image and the icon. node build-brand.mjs
//   public/assets/ui/cig-{fresh,lit,burnt}.webp · public/images/og-image.png (the live title street) · public/images/icon-512.png
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import sharp from 'sharp'; import { serve, browser } from './cdp.mjs';
const A = path.dirname(fileURLToPath(import.meta.url)), PUB = path.join(A, '../../public'), UI = path.join(PUB, 'assets/ui'); fs.mkdirSync(UI, { recursive: true });
const s = await serve([['/nm/', A + '/node_modules'], ['/tool/', A + '/pages'], ['/', PUB]]), b = await browser({ w: 1200, h: 630 }), grab = async p => Buffer.from((await p.send('Page.captureScreenshot', { format: 'png' })).data, 'base64');
const cigs = (async () => { const p = await b.page(s.url + '/tool/brand.html'); await p.until('window.ok'); for (const k of ['fresh', 'lit', 'burnt']) await sharp(Buffer.from(await p.ev(`cig('${k}')`), 'base64')).resize(192, 48).webp({ quality: 88, alphaQuality: 90 }).toFile(`${UI}/cig-${k}.webp`); })();
await cigs;
// the title screen as it is in the game, without its button and small print
const og = await b.page(s.url + '/', { w: 1200, h: 630 }); await og.until('window.NOIR && NOIR.LIVE.on && document.fonts.status === "loaded"');
await og.ev(`document.head.insertAdjacentHTML('beforeend','<style>#title>*:not(.logo){display:none!important}#title .logo{transform:scale(1.36)}</style>');new Promise(r=>setTimeout(r,2500))`);
await sharp(await grab(og)).png({ palette: true, quality: 92 }).toFile(path.join(PUB, 'images/og-image.png'));
// the N of the logo as a lit plate on the wet street
const ic = await b.page(s.url + '/', { w: 512, h: 512 }); await ic.until('window.NOIR && document.fonts.status === "loaded"');
await ic.ev(`document.body.innerHTML='<style>html,body{margin:0;height:100%;overflow:hidden;background:#08080c}#i{position:fixed;inset:0;background:#08080c url(/assets/stills/street.webp) 22% 40%/auto 190%;filter:brightness(.9) blur(2px)}#p{position:fixed;inset:60px 66px;transform:rotate(-4deg) skewX(-9deg);background:linear-gradient(165deg,#e3232e 0%,#bb121c 45%,#7d0a12 100%);box-shadow:inset 0 3px 0 rgba(255,190,170,.55),inset 0 -6px 14px rgba(0,0,0,.45),14px 16px 0 #050507,0 30px 60px 10px rgba(0,0,0,.8),0 0 90px rgba(255,40,50,.45);display:grid;place-items:center}#p b{font:900 430px/1 var(--f-impact);color:#fff6e6;transform:translateY(-6px) skewX(-3deg);text-shadow:0 3px 0 #cdbfa6,0 6px 0 #a79a82,8px 14px 18px rgba(0,0,0,.6)}</style><div id=i></div><div id=p><b>N</b></div>';document.fonts.load('900 430px '+getComputedStyle(document.documentElement).getPropertyValue('--f-impact'),'N').then(()=>new Promise(r=>setTimeout(r,500)))`);
await sharp(await grab(ic)).png({ palette: true, quality: 95 }).toFile(path.join(PUB, 'images/icon-512.png'));
for (const f of [...['fresh', 'lit', 'burnt'].map(k => `${UI}/cig-${k}.webp`), path.join(PUB, 'images/og-image.png'), path.join(PUB, 'images/icon-512.png')]) console.log(path.basename(f), (fs.statSync(f).size / 1024).toFixed(1) + ' KB');
await b.close(); s.close(); process.exit(0);
