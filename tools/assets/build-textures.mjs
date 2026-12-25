// PBR surface textures from Poly Haven (CC0) → public/assets/tex/<key>_{c,n,r}.webp (colour, normal, occlusion/roughness/metal).
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import sharp from 'sharp';
export const TEXTURES = { woodfloor: 'old_wooden_floor_02', plaster: 'worn_plaster_wall', brick: 'dark_brick_wall', asphalt: 'asphalt_02', cobble: 'cobblestone_floor_08', concfloor: 'concrete_floor_worn_001',
  concrete: 'concrete_wall_006', whitetile: 'long_white_tiles', tilefloor: 'floor_tiles_06', panel: 'dark_paneled_wood', wallpaper: 'decrepit_wallpaper', granite: 'granite_wall', marble: 'marble_tiles',
  snow: 'snow_02', planks: 'wood_planks_dirt', metal: 'blue_metal_plate', charred: 'black_painted_planks', grass: 'leafy_grass', pavement: 'pavement_02', felt: 'denim_fabric' };
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.resolve(HERE, '../../public/assets/tex'), CACHE = path.join(HERE, '.cache/tex'); fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(CACHE, { recursive: true });
const get = async u => { const f = path.join(CACHE, path.basename(new URL(u).pathname)); if (!fs.existsSync(f)) { const r = await fetch(u, { headers: { 'User-Agent': 'open-asset-build/1.0' } }); if (!r.ok) throw new Error(r.status + ' ' + u); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); } return f; };
if (process.argv[1] === fileURLToPath(import.meta.url)) await Promise.all(Object.entries(TEXTURES).map(async ([k, id]) => { try {
  const j = await (await fetch('https://api.polyhaven.com/files/' + id)).json(), pick = re => { const m = Object.keys(j).find(x => re.test(x)); return m && (j[m]['1k'].jpg || j[m]['1k'].png).url; };
  await sharp(await get(pick(/^diff|^col/i))).resize(1024).webp({ quality: 78 }).toFile(path.join(OUT, k + '_c.webp'));
  await sharp(await get(pick(/^nor_gl/i))).resize(512).webp({ quality: 85 }).toFile(path.join(OUT, k + '_n.webp'));
  await sharp(await get(pick(/^arm$/i))).resize(512).webp({ quality: 78 }).toFile(path.join(OUT, k + '_r.webp')); console.log(k); } catch (e) { console.log(k, id, 'FAILED', e.message); } }));
