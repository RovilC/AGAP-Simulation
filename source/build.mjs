// Builds ONE self-contained file: dist/index.html (three.js + code + CSS + 3D model + app screens inlined).
// It opens by double-click (file://) with no server and no internet.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { buildProto } from './build-proto.mjs';
buildProto();
// 2) bundle
const r = await build({ entryPoints: ['src/main.js'], bundle: true, format: 'iife', minify: true, write: false, target: 'es2020', legalComments: 'none', loader: { '.svg': 'text' } });
const js = r.outputFiles[0].text;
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
