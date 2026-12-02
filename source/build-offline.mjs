// Offline build: same output as build.mjs (dist/index.html), but needs NO npm install of three / lucide-static.
// three.js r170 (+ GLTFLoader, OrbitControls, RoomEnvironment) comes pre-bundled from assets/vendor/three-r170-vendor.js
// and the Lucide icons from assets/vendor/lucide-icons.json. Only esbuild is needed (npm i -D esbuild, or a global copy).
//   node build-offline.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { buildProto } from './build-proto.mjs';

let esbuild;
try { esbuild = await import('esbuild'); } catch { esbuild = await import('/opt/npm-tools/node_modules/esbuild/lib/main.js'); }
const build = esbuild.build || esbuild.default.build;

buildProto();

const ICONS = JSON.parse(readFileSync('assets/vendor/lucide-icons.json', 'utf8'));
const V = 'window.__AGAP_VENDOR';
const shims = {
  'three': `module.exports = ${V}.THREE;`,
  'three/addons/loaders/GLTFLoader.js': `export const GLTFLoader = ${V}.GLTFLoader;`,
  'three/addons/controls/OrbitControls.js': `export const OrbitControls = ${V}.OrbitControls;`,
  'three/addons/environments/RoomEnvironment.js': `export const RoomEnvironment = ${V}.RoomEnvironment;`,
};
const vendorPlugin = {
  name: 'agap-vendor',
  setup(b) {
    b.onResolve({ filter: /^three(\/|$)|^lucide-static\// }, (a) => ({ path: a.path, namespace: 'vendor' }));
    b.onLoad({ filter: /.*/, namespace: 'vendor' }, (a) => {
      if (shims[a.path]) return { contents: shims[a.path], loader: 'js' };
      const m = a.path.match(/^lucide-static\/icons\/(.+)\.svg$/);
      if (m) { if (!(m[1] in ICONS)) throw new Error('icon not in assets/vendor/lucide-icons.json: ' + m[1]); return { contents: `export default ${JSON.stringify(ICONS[m[1]])};`, loader: 'js' }; }
      throw new Error('no offline shim for ' + a.path);
    });
  },
};
const r = await build({ entryPoints: ['src/main.js'], bundle: true, format: 'iife', minify: true, write: false, target: 'es2020', legalComments: 'none', plugins: [vendorPlugin] });
const vendor = readFileSync('assets/vendor/three-r170-vendor.js', 'utf8');
const js = vendor + '\n' + r.outputFiles[0].text;
const css = readFileSync('src/styles.css', 'utf8');
const model = readFileSync('assets/ProjectAGAP.glb').toString('base64');
let html = readFileSync('src/index.template.html', 'utf8');
const logo = 'data:image/webp;base64,' + readFileSync('assets/brand/agap-logo-512.webp').toString('base64');
const favicon = 'data:image/png;base64,' + readFileSync('assets/brand/agap-logo-64.png').toString('base64');
html = html.split('%%LOGO%%').join(logo).split('%%FAVICON%%').join(favicon);
html = html.replace('/*CSS*/', () => css).replace('/*MODEL*/', () => `window.AGAP_MODEL_B64="${model}";window.AGAP_LOGO="${logo}";`).replace('/*JS*/', () => js.replace(/<\/script/g, '<\\/script'));
mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', html);
console.log('dist/index.html', (html.length / 1048576).toFixed(1), 'MB');
