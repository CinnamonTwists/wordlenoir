// Vendors three.js (MIT) and the few addons the game uses into one minified ES module: public/vendor/three.js. Run it after bumping `three` in package.json.
import { build } from 'esbuild'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const A = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(A, '../../public/vendor'); fs.mkdirSync(OUT, { recursive: true });
await build({ stdin: { resolveDir: A, contents: `export * from 'three';
export { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'; export { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
export { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'; export { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
export { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'; export { OutputPass } from 'three/addons/postprocessing/OutputPass.js';` },
  bundle: true, minify: true, format: 'esm', target: 'es2022', legalComments: 'none', banner: { js: `/* three.js ${JSON.parse(fs.readFileSync(A + '/node_modules/three/package.json')).version} | MIT | https://threejs.org | bundled by tools/assets/build-three.mjs, licence in three.LICENSE */` }, outfile: path.join(OUT, 'three.js') });
fs.copyFileSync(A + '/node_modules/three/LICENSE', path.join(OUT, 'three.LICENSE')); console.log((fs.statSync(OUT + '/three.js').size / 1024).toFixed(0), 'KB');
