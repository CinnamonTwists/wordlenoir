// Who made what → CREDITS.md and public/credits.html, from the manifests the assets are built from. node build-credits.mjs
// Run it after changing models.mjs, sounds.mjs (build the sounds first), the textures or the cast. CC BY asks for the author, the licence and what was changed.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { MODELS } from './models.mjs'; import { TEXTURES } from './build-textures.mjs';
const A = path.dirname(fileURLToPath(import.meta.url)), read = f => JSON.parse(fs.readFileSync(path.join(A, f), 'utf8')), OBJ = read('objaverse.json'), SND = read('sounds.json');
const by = (a, b) => a[0].localeCompare(b[0]), BY4 = 'https://creativecommons.org/licenses/by/4.0/', tidy = s => String(s).replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const src = Object.values(MODELS).map(m => m.src), models = [...new Set(src.filter(s => s.startsWith('ob:')).map(s => s.slice(3)))].map(id => OBJ[id]).map(o => [tidy(o.name), o.url, tidy(o.author), o.license]).sort(by);
const poly = [...new Set([...src.filter(s => s.startsWith('ph:')).map(s => s.slice(3)), ...Object.values(TEXTURES)])].sort().map(id => [id.replace(/_/g, ' '), 'https://polyhaven.com/a/' + id]);
const music = [...new Set(Object.values(SND.music).map(m => m.title))].sort(), clips = Object.entries(SND.clips).map(([id, c]) => [tidy(c.title), 'https://freesound.org/s/' + id, tidy(c.by), c.licence, c.for.join(', '), c.url]).sort(by);
const S = [
  ['Music', `By [Kevin MacLeod](https://incompetech.com), licensed under [CC BY 4.0](${BY4}). Edited for the game: trimmed, levelled, and some filtered to sound like a radio, a jukebox or a band in a hall.`, music.map(t => `“${t}”`)],
  ['Sound', `Clips from [FSD50K](https://zenodo.org/records/4060432) (Fonseca et al., Universitat Pompeu Fabra), recorded by the people of [Freesound](https://freesound.org). Cut, filtered, layered and levelled for the game.`, clips.map(([t, u, b, l, f, lu]) => `[${t}](${u}) by ${b}, [${l}](${lu}) (${f})`)],
  ['Models', `From Sketchfab, through [Objaverse](https://objaverse.allenai.org), licensed under [CC BY 4.0](${BY4}). Simplified, resized, and some retextured or with brand names removed.`, models.map(([t, u, b, l]) => `[${t}](${u}) by ${b}${l === 'CC BY 4.0' ? '' : `, ${l}`}`)],
  ['Models and surfaces', 'From [Poly Haven](https://polyhaven.com), public domain (CC0).', [poly.map(([t, u]) => `[${t}](${u})`).join(' · ')]],
  ['People', 'The cast and the figures in the rooms are [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) avatars, © Microsoft Corporation, MIT licence. Dressed, lit and photographed for the game.', []],
  ['Code and type', '[three.js](https://threejs.org), © three.js authors, and [meshoptimizer](https://github.com/zeux/meshoptimizer), © Arseny Kapoulkine, both MIT licence. The fonts come from [Google Fonts](https://fonts.google.com) under the SIL Open Font License.', []]
];
fs.writeFileSync(path.join(A, '../../CREDITS.md'), `# Credits\n\nWordle Noir is a fan game. It isn't affiliated with or endorsed by The New York Times.\nThis page is generated from the asset manifests by \`tools/assets/build-credits.mjs\`; the game links to the same list from Settings → Credits.\n\n${S.map(([h, p, l]) => `## ${h}\n\n${p}\n${l.length ? '\n' + l.map(x => `- ${x}`).join('\n') + '\n' : ''}`).join('\n')}`);
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;'), html = s => esc(s).replace(/\[((?:[^\[\]]|\[[^\]]*\])*)\]\((https?:[^)\s]+)\)/g, '<a href="$2">$1</a>');
fs.writeFileSync(path.join(A, '../../public/credits.html'), `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Wordle Noir: Credits</title>
<link rel="icon" type="image/png" href="/images/icon-512.png">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@900&family=Special+Elite&display=swap">
<style>
body{margin:0;background:#08080c url(/assets/stills/office.webp) center/cover fixed;color:#2b2318;font:15px/1.55 "Special Elite","Courier New",monospace}
main{max-width:760px;margin:6vh auto;padding:36px clamp(20px,5vw,56px) 48px;background:#e2c98f;box-shadow:0 20px 60px #000c}
h1,h2{font-family:"Big Shoulders Display",Impact,sans-serif;text-transform:uppercase;letter-spacing:.06em;margin:0}h1{font-size:40px}h2{font-size:22px;margin-top:34px;border-bottom:1px solid #2b231866}
a{color:#7d0a12}ul{padding-left:20px}li{margin:4px 0;overflow-wrap:anywhere}
</style>
</head>
<body>
<main>
<h1>Credits</h1>
<p>Wordle Noir is a fan game. It isn't affiliated with or endorsed by The New York Times.</p>
${S.map(([h, p, l]) => `<h2>${h}</h2>\n<p>${html(p)}</p>${l.length ? `\n<ul>\n${l.map(x => `<li>${html(x)}</li>`).join('\n')}\n</ul>` : ''}`).join('\n')}
<p><a href="/">Back to the game</a></p>
</main>
</body>
</html>
`);
console.log(`${music.length} pieces of music, ${clips.length} sounds, ${models.length} models, ${poly.length} from Poly Haven`);
