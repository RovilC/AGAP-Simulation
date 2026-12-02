import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createFishKit, populateTray } from './fish.js';
import { createPerson } from './person.js';
import { buildIndoor, buildOutdoor, ENV_LOOK } from './env.js';
import { buildNameplates, stepLink, KIND_COLOR } from './guide.js';
import { SCENARIOS, evaluate, duration, beatStarts, CART_Z, trayY, WOODPILE, FISH_PER_TRAY } from './scenarios.js';
import { renderPhone, appScreenId, currentAppTitle } from './phone.js';
import { INFO, infoFor, GROUPS, extraOffset } from './explode.js';
import { MGROUPS, CLUSTERS, groupOf, clusterOf, partName, layoutClusters } from './groups.js';
import { DIMS, DIM_GROUPS, buildDims , fmtDim, UNITS } from './measure.js';
import { icon } from './icons.js';

// ---------------- renderer / scene ----------------
const canvas = document.getElementById('view');
const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.85;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;
const SKY_DAY = new THREE.Color('#e7f0fb'), SKY_SOLAR = new THREE.Color('#cfe3fb');
scene.background = SKY_DAY.clone();
const hemi = new THREE.HemisphereLight('#ffffff', '#b9c8da', 0.75); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff7ec', 1.8); sun.position.set(2.5, 5, 4); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 16 }); sun.shadow.bias = -0.0004;
scene.add(sun, sun.target);
const ground = new THREE.Mesh(new THREE.CircleGeometry(30, 64), new THREE.MeshStandardMaterial({ color: '#e6ecf3', roughness: 1 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
const grid = new THREE.GridHelper(24, 96, '#cfdbea', '#dde6f1'); grid.position.y = 0.002; scene.add(grid);
// ---------------- environments (studio for Exploded/Measure, shed indoors, open field for solar) ----------------
const envIn = buildIndoor(), envOut = buildOutdoor(); envIn.visible = envOut.visible = false; scene.add(envIn, envOut);
let envName = '';
function setEnv(name) {
  if (envName === name) return; envName = name;
  const L = ENV_LOOK[name];
  envIn.visible = name === 'in'; envOut.visible = name === 'out' || name === 'in'; // the open shed sits in the same field
  const pad = envOut.getObjectByName('Env_Pad'); if (pad) pad.visible = name === 'out'; ground.visible = grid.visible = name === 'studio';
  scene.fog = L.fog ? new THREE.Fog(L.fog[0], L.fog[1], L.fog[2]) : null;
  hemi.color.set(L.hemi[0]); hemi.groundColor.set(L.hemi[1]); hemi.intensity = L.hemi[2];
  renderer.toneMappingExposure = 0.85 * L.exposure;
}
setEnv('studio');
const STOVE_RE = /^(Heater_(?!Terminal)|Front_Plaster|Front_Brick|Front_Angle|Front_Ash|Front_Tube|Hopper_|HX_|Chimn|Joint_Flange_Duct_Side|Duct_Collar)/;
const camera = new THREE.PerspectiveCamera(38, 1, 0.03, 400);
camera.position.set(3.5, 2.3, 4.4);
const controls = new OrbitControls(camera, canvas);
controls.target.set(0.7, 0.55, 0); controls.enableDamping = true; controls.maxPolarAngle = Math.PI * 0.495; controls.minDistance = 0.3; controls.maxDistance = 14;

// CSS zoom of the whole UI (large TVs / 4K screens get bigger panels and text; see styles.css)
const uiZoom = () => parseFloat(getComputedStyle(document.getElementById('app')).zoom) || 1;
let lowGfx = false;
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  if (w < 2 || h < 2) return; // stage collapsed (never draw into a 0-size canvas: the browser would drop the WebGL context)
  const pr = lowGfx ? Math.min(1.5, Math.min(1, window.devicePixelRatio) * uiZoom()) : Math.min(window.devicePixelRatio * uiZoom(), 2);
  renderer.setPixelRatio(pr);
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  fitPhone();
}
window.addEventListener('resize', resize);

// ---------------- UI shell ----------------
const $ = (id) => document.getElementById(id);
const left = $('left'), right = $('right'), bot = $('bot'), ovl = $('ovl');
let TAB = 'walk', scIdx = 0, playT = 0, playing = true, speed = 1, autoCam = true, manualUntil = 0, lastInput = performance.now(), tourOn = true, tour = null;
const N = {}; // model nodes by name
let model, person, kit, cart, dims, ready = false, fishHolders = [], cartHolders = [], heldFish = null;

const SC_ICON = { electric: 'zap', biomass: 'flame', solar: 'sun', brownout: 'plug-zap' };
const TIMES = { electric: '≈70 °C · 4 h 26 m', biomass: '≈78 °C · 8 h', solar: '≈50 °C · ~9 h', brownout: 'auto-switch' };
const RESTORE_BTN = `<div class="btn restoreb" data-restore>${icon('minimize-2', 15)}Show panels</div>`;
function bindRestore() { bot.querySelectorAll('[data-restore]').forEach((b) => b.onclick = () => { userInput(); setFull(false); }); }

// static icons in the header

$('tgPhone').innerHTML = icon('smartphone', 15) + '<span>Phone</span>';
$('tgFull').innerHTML = icon('maximize', 15) + '<span>Full view</span>';
$('tgCam').innerHTML = icon('video', 15) + '<span>Auto-camera</span>';
$('tgTour').innerHTML = icon('repeat', 15) + '<span>Idle auto-tour</span>';
$('tgLow').innerHTML = icon('gauge', 15) + '<span>Low graphics</span>';
$('tgReset').innerHTML = icon('rotate-ccw', 15) + '<span>Reset</span>';
document.querySelectorAll('.tab').forEach((el) => { el.innerHTML = icon(el.dataset.ico, 16) + '<span>' + el.textContent + '</span>'; });

function buildWalkUI() {
  const sc = SCENARIOS[scIdx];
  left.innerHTML = `<h4>Drying scenario</h4>` + SCENARIOS.map((s, i) => `<div class="sc ${i === scIdx ? 'on' : ''}" data-sc="${i}"><div><span class="ic">${icon(SC_ICON[s.id], 15)}</span>${s.name}</div><span>${TIMES[s.id]}</span></div>`).join('') +
    `<div class="steps"><h4>Steps · ${sc.short}</h4>${sc.beats.map((b, i) => `<div class="st" data-b="${i}"><span class="n">${i + 1}</span><div>${b.title}</div><span class="ck">${icon('check', 12, 'currentColor', 3)}</span></div>`).join('')}</div>`;
  left.querySelectorAll('.sc').forEach((el) => el.onclick = () => { userInput(); loadScenario(+el.dataset.sc); });
  left.querySelectorAll('.st').forEach((el) => el.onclick = () => { userInput(); playT = beatStarts(SCENARIOS[scIdx])[+el.dataset.b] + 0.01; });
  right.innerHTML = `<h4>AGAP app · live mirror</h4><div class="phwrap"><div class="phone" id="phone"><div class="scr" id="scr"></div></div></div>`;
  const starts = beatStarts(sc), D = duration(sc);
  bot.innerHTML = `<div class="r1"><div class="sb2" id="bPrev" title="Previous step">${icon('skip-back', 15)}</div><div class="pb" id="bPlay"></div><div class="sb2" id="bNext" title="Next step">${icon('skip-forward', 15)}</div>
    <div class="clk"><div class="a">Simulated time · drying duration</div><div class="b" id="clk">0h 00m</div></div>
    <div class="spd" id="spd">${[0.5, 1, 2, 4, 8].map((v) => `<div data-v="${v}" class="${v === speed ? 'on' : ''}">${v}×</div>`).join('')}</div>
    <div class="chips" id="chips"></div>${RESTORE_BTN}</div>
    <div class="trk" id="trk"><div class="rail"></div><div class="fill" id="fill"></div>${starts.map((a) => `<div class="mk" style="left:${100 * a / D}%"></div>`).join('')}<div class="head" id="head"></div></div>`;
  bindRestore();
  $('bPlay').onclick = () => { userInput(); playing = !playing; if (playT >= D - 0.05) playT = 0; };
  $('bPrev').onclick = () => { userInput(); const st = beatStarts(SCENARIOS[scIdx]); const i = curBeat(); playT = st[Math.max(0, (playT - st[i] < 1 ? i - 1 : i))] + 0.01; };
  $('bNext').onclick = () => { userInput(); const st = beatStarts(SCENARIOS[scIdx]); const i = curBeat(); playT = (st[i + 1] ?? D) + 0.01; };
  $('spd').querySelectorAll('div').forEach((el) => el.onclick = () => { userInput(); speed = +el.dataset.v; $('spd').querySelectorAll('div').forEach((d) => d.classList.toggle('on', d === el)); });
  $('trk').onclick = (e) => { userInput(); const r = $('trk').getBoundingClientRect(); playT = (e.clientX - r.left) / r.width * D; };
  ovl.innerHTML = `<svg class="steparrow" id="sarrow"></svg><div class="badge" id="badge"></div><div class="hud" id="hud"></div><div class="cap" id="cap"></div>`;
  playIcon = null; hudLast = ''; lastBeat = -1; fitPhone();
}
let playIcon = null;
function fitPhone() {
  const ph = $('phone'); if (!ph) return;
  const stacked = getComputedStyle(document.getElementById('app')).display !== 'grid';
  const avail = stacked ? 820 : right.clientHeight - 70; const s = Math.max(0.3, Math.min(1, avail / 820, (right.clientWidth - 20) / 380));
  ph.style.transform = `scale(${s})`; ph.style.marginBottom = `${-820 * (1 - s)}px`;
}
let lastBeat = -1;
function curBeat() { const st = beatStarts(SCENARIOS[scIdx]); let i = 0; while (i + 1 < st.length && playT >= st[i + 1]) i++; return i; }

function loadScenario(i) { scIdx = i; playT = 0; playing = true; lastBeat = -1; setTab('walk', true); }
function setTab(t, force) {
  if (TAB === t && !force) return;
  TAB = t;
  document.querySelectorAll('.tab').forEach((el) => el.classList.toggle('on', el.dataset.tab === t));
  clearHighlight(); clearXray(); $('tags').innerHTML = ''; $('tags')._l = '';
  if (t === 'walk') buildWalkUI();
  if (model) { unlockCam(); setFades(null); } xMode = 'assemble'; viewSub = null; explodeAmt = 0; explodeTarget = 0; viewAmt = 0; document.body.classList.toggle('noleft', t === 'explode'); setTimeout(resize, 0);
  if (t === 'explode') { buildExplodeUI(); flyTo = [PRESETS.explode[0].clone(), PRESETS.explode[1].clone()]; }
  if (t === 'measure') { buildMeasureUI(); flyTo = [PRESETS.measure[0].clone(), PRESETS.measure[1].clone()]; }
  const w = t === 'walk';
  person && (person.root.visible = w); cart && (cart.visible = w); woodpile && (woodpile.visible = w);
  dims && (dims.group.visible = t === 'measure'); human && (human.visible = t === 'measure');
  manualUntil = 0;
}
document.querySelectorAll('.tab').forEach((el) => el.onclick = () => { userInput(); setTab(el.dataset.tab); });
$('tgCam').onclick = () => { autoCam = !autoCam; $('tgCam').classList.toggle('on', autoCam); manualUntil = 0; };
$('tgTour').onclick = () => { tourOn = !tourOn; $('tgTour').classList.toggle('on', tourOn); tour = null; };
function setFull(on) { document.body.classList.toggle('full', on); document.body.classList.remove('barshow'); $('tgFull').classList.toggle('on', on); setTimeout(resize, 30); }
function setPhone(on) { document.body.classList.toggle('nophone', !on); $('tgPhone').classList.toggle('on', on); setTimeout(resize, 30); }
$('tgFull').onclick = () => { userInput(); setFull(true); };
$('tgPhone').onclick = () => { userInput(); setPhone(document.body.classList.contains('nophone')); };
window.addEventListener('keydown', (e) => { if (e.target.tagName === 'INPUT' || e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === 'p' || e.key === 'P') setPhone(document.body.classList.contains('nophone')); if (e.key === 'f' || e.key === 'F') setFull(!document.body.classList.contains('full')); if (e.key === 'Escape') setFull(false); });
// in full view the control bar (with Show panels) floats and appears when the mouse nears the bottom
window.addEventListener('mousemove', (e) => { if (!document.body.classList.contains('full')) return; document.body.classList.toggle('barshow', window.innerHeight - e.clientY < 150); });
window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' || !document.body.classList.contains('full')) return; if (window.innerHeight - e.clientY < 150) document.body.classList.add('barshow'); else if (!e.target.closest('.bot')) document.body.classList.remove('barshow'); });
function setLow(on, auto) {
  lowGfx = on; renderer.shadowMap.enabled = !on;
  scene.traverse((o) => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.needsUpdate = true; }); });
  $('tgLow').classList.toggle('on', on); resize();
  if (!auto) { try { localStorage.setItem('agapLowGfx', on ? '1' : '0'); } catch (e) { /* storage blocked */ } }
}
$('tgLow').onclick = () => { userInput(); setLow(!lowGfx); };
function toast(html) { const t = $('toast'); if (!t) return; t.innerHTML = html; t.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('on'), 6500); }
$('tgReset').onclick = () => { userInput(); explodeAmt = 0; explodeTarget = 0; if (TAB === 'walk') loadScenario(scIdx); else setTab(TAB, true); };
function userInput() { lastInput = performance.now(); if (tour) { tour = null; speed = 1; } }
['pointerdown', 'wheel', 'keydown'].forEach((ev) => window.addEventListener(ev, () => { lastInput = performance.now(); if (tour) { tour = null; speed = 1; if (TAB === 'walk') buildWalkUI(); } }, true));
controls.addEventListener('start', () => { manualUntil = performance.now() + 6000; flyTo = null; });
canvas.addEventListener('wheel', () => { flyTo = null; }, { passive: true });
window.addEventListener('keydown', (e) => { if (e.code === 'Space' && TAB === 'walk' && !e.target.closest('[tabindex]:not(canvas), input, button')) { playing = !playing; e.preventDefault(); } });
// L3: every clickable control can be reached with Tab and pressed with Enter / Space
const KBD = '.tab,.tg,.sc,.st,.btn,.sb2,.pb,.spd div,.vlab,.ml-row,.mk-none';
new MutationObserver(() => document.querySelectorAll(KBD).forEach((el) => { if (!el.hasAttribute('tabindex')) { el.setAttribute('tabindex', '0'); el.setAttribute('role', 'button'); } })).observe(document.getElementById('app'), { childList: true, subtree: true });
document.querySelectorAll(KBD).forEach((el) => { el.setAttribute('tabindex', '0'); el.setAttribute('role', 'button'); });
window.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches(KBD)) { e.preventDefault(); e.stopPropagation(); e.target.click(); } }, true);

// ---------------- camera presets ----------------
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const PRESETS = {
  overview: [V(3.5, 2.3, 4.4), V(0.7, 0.55, 0)], overview2: [V(-2.4, 1.9, 3.6), V(0.4, 0.6, 0.1)],
  panel: [V(-1.95, 1.3, 1.75), V(-0.87, 0.82, 0.45)], mains: [V(-1.55, 1.3, 1.75), V(-0.82, 0.62, 0.4)], loadcell: [V(1.12, 0.62, 1.18), V(0.86, 0.4, 0.34)], tare: [V(1.55, 1.45, 1.95), V(0.13, 0.62, 0.15)], screen: [V(-0.6, 1.14, 1.02), V(-0.87, 0.98, 0.5)], fill: [V(2.55, 2.05, 4.1), V(0.2, 0.8, 1.55)],
  personFront: [V(1.9, 1.7, 3.7), V(0.13, 0.8, 1.0)], loadSide: [V(2.9, 2.0, 2.9), V(0.13, 0.75, 1.35)],
  heaters: [V(0.62, 0.62, 1.32), V(0.0, 0.37, 0.15)],
  roofFans: [V(0.75, 2.2, 0.95), V(0.13, 1.2, -0.25)], fishTop: [V(0.55, 1.62, 0.95), V(0.18, 1.0, 0.05)],
  fishTop2: [V(-0.35, 1.58, 0.9), V(0.05, 1.0, 0.0)], exhaust: [V(2.45, 1.55, 1.45), V(1.25, 1.15, 0)],
  furnace: [V(3.6, 1.35, 2.3), V(2.0, 0.5, 0.3)], hopper: [V(4.5, 2.5, 0.5), V(2.25, 0.8, -1.3)],
  airport: [V(1.15, 1.25, -2.6), V(2.45, 0.3, -0.75)], duct: [V(2.75, 1.65, 1.75), V(1.3, 0.62, 0.0)], ashdoor: [V(3.3, 0.95, 2.4), V(2.2, 0.25, 0.7)],
  solar: [V(2.8, 1.5, 4.8), V(0.3, 1.3, -0.5)], solarWide: [V(-3.3, 2.5, 3.7), V(0.3, 0.8, -0.3)],
  explode: [V(4.6, 3.6, 6.4), V(0.45, 1.0, 0.2)], measure: [V(2.9, 3.3, 7.3), V(0.35, 0.85, -0.1)],
};
function camFor(name, s, time) {
  if (name === 'shoulder') {
    const r = person.root; r.updateMatrixWorld(true);
    // pulled back and raised: head and shoulder low in the frame, floating phone and machine clearly visible
    const eye = r.localToWorld(V(0.62, 2.12, -0.34)), ph = person.phone.getWorldPosition(new THREE.Vector3());
    const look = r.localToWorld(V(0.05, 1.0, 0.9));
    return [eye, ph.lerp(look, 0.18)];
  }
  if (name === 'person') {
    const p = s.person, tgt = V(p.x, 0.9, p.z);
    const dir = V(p.x - 0.7, 0, p.z - 0.1); if (dir.lengthSq() < 0.01) dir.set(0, 0, 1); dir.normalize();
    return [tgt.clone().add(dir.multiplyScalar(2.6)).add(V(0.6, 1.3, 0.6)), tgt];
  }
  const P = PRESETS[name] || PRESETS.overview;
  const drift = (name.startsWith('fish') || name === 'solarWide') ? V(Math.sin(time * 0.15) * 0.12, 0, Math.cos(time * 0.13) * 0.06) : V(0, 0, 0);
  return [P[0].clone().add(drift), P[1]];
}

// ---------------- load models ----------------
function b64ToBuf(b64) { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; }
function loadGlb(b64, url) {
  const loader = new GLTFLoader();
  if (b64) return new Promise((res, rej) => loader.parse(b64ToBuf(b64), '', res, rej));
  return loader.loadAsync(url);
}

const heaterMats = [], ledMats = {}, base = new Map(), glowMats = [], partInfo = new Map();
let layout = new Map(), plates = [], stepLk = { k: 'info' };
let woodpile, fuelBed, capMesh;
const plume = [];
let lcdCtx, lcdTex, fireSprite, fireLight, ashGlow, flameSprite, logMesh, ashPan, steamPts, airPts, smokeSprites = [], suctionImp = null;

Promise.all([loadGlb(window.AGAP_MODEL_B64, '../assets/ProjectAGAP.glb')]).then(([gltf]) => {
  model = gltf.scene; scene.add(model);
  model.traverse((o) => {
    N[o.name] = o;
    if (o.isMesh) {
      o.castShadow = true; o.receiveShadow = true;
      const m = o.material;
      if (m.name === 'Firebrick_Masonry') { o.material = m.clone(); o.material.color.set('#a5522f'); o.material.roughness = 0.9; }
      if (m.name === 'Ground_White') o.visible = false;
      if (m.name === 'Glass_LowIron') { o.material = m.clone(); o.material.opacity = 0.08; o.material.envMapIntensity = 0.3; o.castShadow = false; }
      if (m.name === 'Heater_Sheath_Hot') { o.material = m.clone(); o.material.emissive = new THREE.Color('#ff5a14'); heaterMats.push(o.material); }
      if (/^LED_(Red|Yellow|Green)$/.test(m.name)) { o.material = m.clone(); o.material.emissive = m.color.clone(); o.material.color.multiplyScalar(0.25); (ledMats[m.name] = ledMats[m.name] || []).push(o.material); }
    }
  });
  if (N.Ground) N.Ground.visible = false;
  // the brick window band and cleanout door glow with the fire (seen from outside, no X-ray)
  for (const nm of ['Front_Brick_Window', 'Front_Tube_Cleanout_Door']) N[nm] && N[nm].traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.emissive = new THREE.Color('#ff6a1f'); o.material.emissiveIntensity = 0; glowMats.push(o.material); } });
  model.children.forEach((o) => base.set(o, { p: o.position.clone(), r: o.rotation.clone(), s: o.scale.clone() }));
  // exploded-view layout per part (bbox centre + size at the assembled pose)
  const parts = [];
  model.children.forEach((o) => { if (/^(Ground|Aim_Target)$/.test(o.name)) return; const bb = new THREE.Box3().setFromObject(o); if (bb.isEmpty()) return;
    const q = { o, base: base.get(o), c0: bb.getCenter(new THREE.Vector3()), size: bb.getSize(new THREE.Vector3()) }; parts.push(q); partInfo.set(o, q); });
  layout = layoutClusters(THREE, parts);

  kit = createFishKit();
  fishHolders = []; for (let k = 1; k <= 6; k++) fishHolders.push(populateTray(N['Mesh_Tray_' + k], kit));

  // fish-prep cart (trays wait here before loading)
  cart = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: '#b8c3cc', metalness: 0.6, roughness: 0.35 });
  for (const [x, z] of [[-0.72, CART_Z - 0.42], [0.98, CART_Z - 0.42], [-0.72, CART_Z + 0.42], [0.98, CART_Z + 0.42]]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.12, 0.03), steel); post.position.set(x, 0.62, z); post.castShadow = true; cart.add(post);
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 14), new THREE.MeshStandardMaterial({ color: '#1b1f24' })); wh.rotation.z = Math.PI / 2; wh.position.set(x, 0.04, z); cart.add(wh);
  }
  for (let k = 0; k < 6; k++) for (const z of [CART_Z - 0.42, CART_Z + 0.42]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.015, 0.02), steel); rail.position.set(0.13, trayY(k) - 0.012, z); cart.add(rail); }
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.02, 0.86), steel); shelf.position.set(0.13, 0.1, CART_Z); cart.add(shelf);
  // raw fish waiting on the cart rack: one perforated sheet + 27 fish per level (one level per chamber tray)
  const sheetMat = new THREE.MeshStandardMaterial({ color: '#c9d2da', metalness: 0.5, roughness: 0.45 });
  cartHolders = [];
  for (let k = 0; k < 6; k++) {
    const lvl = new THREE.Group(); lvl.name = 'Cart_Level_' + (k + 1); lvl.position.set(0.13, trayY(k), CART_Z); lvl.rotation.y = Math.PI;
    const sheet = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.008, 0.8), sheetMat); sheet.position.y = -0.002; sheet.receiveShadow = true; lvl.add(sheet);
    cartHolders.push(populateTray(lvl, kit)); cart.add(lvl);
  }
  scene.add(cart);

  person = createPerson(); scene.add(person.root);
  // the handful of fish the operator carries from the cart to the tray
  heldFish = new THREE.Group(); heldFish.name = 'Held_Fish';
  for (let i = 0; i < 9; i++) { const f = kit.make(((i * 0.37) % 1)); f.position.set(((i % 3) - 1) * 0.07, 0.015 * Math.floor(i / 3), ((Math.floor(i / 3) % 2) - 0.5) * 0.05); f.rotation.y = (i % 2 ? 0.3 : -0.3) + Math.PI / 2; heldFish.add(f); }
  person.anchor.add(heldFish); heldFish.visible = false;

  // Touchscreen (Raspberry Pi Touch Display 2, 7", landscape): a live UI canvas laid over the model's display.
  // The model's placeholder UI tiles are hidden; the canvas moves with the touchscreen in the exploded views.
  const lc = document.createElement('canvas'); lc.width = 1024; lc.height = 580; lcdCtx = lc.getContext('2d');
  lcdTex = new THREE.CanvasTexture(lc); lcdTex.colorSpace = THREE.SRGBColorSpace; lcdTex.anisotropy = 4;
  const lcd = new THREE.Mesh(new THREE.PlaneGeometry(0.1554, 0.088), new THREE.MeshBasicMaterial({ map: lcdTex, toneMapped: false }));
  lcd.name = 'Touchscreen_Live_UI'; lcd.position.set(-0.87, 1.03, 0.5134); scene.add(lcd);
  const TS = N.Touchscreen_7in_Pi_Touch_Display_2;
  if (TS) { model.updateMatrixWorld(true); TS.attach(lcd); TS.traverse((o) => { if (o.isMesh && /Touchscreen_UI_/.test(o.material.name)) o.visible = false; }); }
  drawLCD({ lcdMsg: ['HANDA NA', 'AGAP-001 · Galunggong / Dilis', 'Tap + Bagong Batch to start', ''], temp: 29, hum: 82, weight: 0, target: 17.2, initW: 26.4, totalH: 0, simH: 0, modeName: '', grid: true, batt: 100, heat: 0, fire: 0 }); // idle screen until a walkthrough drives it
  plates = buildNameplates(model, N);

  // fire glow (front window band + cleanout door + ash door), lighter flame, falling log, ash pan, smoke, steam, airflow
  const glowTex = radialTex(['rgba(255,240,170,1)', 'rgba(255,140,40,.85)', 'rgba(255,60,10,0)']);
  fireSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  fireSprite.position.set(2.17, 0.63, 0.56); fireSprite.scale.set(0.75, 0.36, 1); scene.add(fireSprite);
  ashGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  ashGlow.position.set(2.21, 0.17, 0.56); ashGlow.scale.set(0.3, 0.22, 1); scene.add(ashGlow);
  fireLight = new THREE.PointLight('#ff7a2a', 0, 3); fireLight.position.set(2.1, 0.6, 0.9); scene.add(fireLight);
  flameSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  flameSprite.scale.set(0.09, 0.14, 1); scene.add(flameSprite);
  logMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.38, 10), new THREE.MeshStandardMaterial({ color: '#7a4a26' })); logMesh.rotation.z = Math.PI / 2; scene.add(logMesh);
  ashPan = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.34), new THREE.MeshStandardMaterial({ color: '#6f7377', roughness: 0.9 }));
  const ash = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 0.32), new THREE.MeshStandardMaterial({ color: '#9a9a96', roughness: 1 })); ash.position.y = 0.03; ashPan.add(ash); scene.add(ashPan);
  const smokeTex = radialTex(['rgba(120,124,128,.75)', 'rgba(150,155,160,.35)', 'rgba(170,175,180,0)']);
  for (let i = 0; i < 18; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false })); smokeSprites.push(sp); scene.add(sp); }
  const dotTex = radialTex(['rgba(255,255,255,1)', 'rgba(255,255,255,.6)', 'rgba(255,255,255,0)']);
  steamPts = makePoints(160, dotTex, '#ffffff', 0.05); scene.add(steamPts);
  airPts = makePoints(520, dotTex, '#ffb36b', 0.022); scene.add(airPts);
  if (N.Suction_Fan_Impeller) { const bb = new THREE.Box3().setFromObject(N.Suction_Fan_Impeller); const c = bb.getCenter(new THREE.Vector3()); const w = N.Suction_Fan_Impeller.getWorldPosition(new THREE.Vector3()); if (c.distanceTo(w) < 0.02) suctionImp = N.Suction_Fan_Impeller; }
  // blanking cap for the suction-fan stub (solar mode)
  capMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.02, 28), new THREE.MeshStandardMaterial({ color: '#2b2f36', roughness: 0.5, metalness: 0.3 }));
  capMesh.rotation.z = Math.PI / 2; capMesh.castShadow = true; capMesh.visible = false; scene.add(capMesh);
  // woodpile beside the hopper
  woodpile = new THREE.Group();
  const logMat = new THREE.MeshStandardMaterial({ color: '#7a4a26', roughness: 0.9 }), endMat = new THREE.MeshStandardMaterial({ color: '#c99a63', roughness: 0.9 });
  for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) {
    const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.4, 10), [logMat, endMat, endMat]); lg.rotation.z = Math.PI / 2;
    lg.position.set(0, 0.045 + r * 0.075, (i - (3 - r) / 2) * 0.085); lg.castShadow = true; woodpile.add(lg);
  }
  woodpile.position.set(WOODPILE.x, 0, WOODPILE.z); woodpile.rotation.y = 0.5; scene.add(woodpile);
  // exhaust steam plume
  const steamTex = radialTex(['rgba(214,226,242,.95)', 'rgba(226,236,248,.6)', 'rgba(235,242,250,0)']);
  for (let i = 0; i < 46; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamTex, transparent: true, depthWrite: false })); plume.push(sp); scene.add(sp); }
  // dimension lines (Measurements tab)
  dims = buildDims(scene); dims.group.visible = false;
  // size reference = the walkthrough operator, scaled so the top of the head is at 1.65 m (salakot sits above)
  const ref = createPerson(); ref.apply({ x: 0, z: 0, rot: 0.35, anim: 'Idle' }, 0);
  human = new THREE.Group(); human.name = 'Human_Reference'; human.add(ref.root);
  human.scale.setScalar(1.65 / 1.74); human.position.set(-1.75, 0, 0.75); human.visible = false; scene.add(human);

  ready = true; lastInput = performance.now(); $('loading').style.display = 'none';
  const h = new URLSearchParams(location.hash.slice(1));
  const tab0 = ['walk', 'explode', 'measure'].includes(h.get('tab')) ? h.get('tab') : 'walk';
  setTab(tab0, true);
  const sc0 = SCENARIOS.findIndex((s) => s.id === h.get('sc')); if (sc0 >= 0 && tab0 === 'walk') { scIdx = sc0; buildWalkUI(); }
  if (h.get('t') && isFinite(+h.get('t'))) playT = Math.max(0, +h.get('t'));
  if (h.get('pause') !== null) playing = false;
  if (h.has('full')) setFull(true);
  if (h.has('bar')) document.body.classList.add('barshow');
  if (h.has('nophone')) setPhone(false);
  if (h.has('notour')) { tourOn = false; $('tgTour').classList.remove('on'); }
  if (h.get('xmode') === 'explode') { explodeTarget = 1; setMode('explode'); if (SNAP) explodeAmt = 1; }
  if (h.get('xmode') === 'view') { setMode('view'); if (h.get('sub')) { enterSub(h.get('sub')); if (SNAP) viewAmt = 1; } }
  if (h.get('sel') && INFO[+h.get('sel')]) selectInfo(INFO[+h.get('sel')]);
  if (h.get('dim') && isFinite(+h.get('dim'))) selectDim(+h.get('dim'));
  let low0 = null; try { low0 = localStorage.getItem('agapLowGfx'); } catch (e) { /* storage blocked */ }
  if (h.has('low') || low0 === '1') setLow(true, true);
  fpsProbe = low0 === null && !h.has('low') ? { t0: performance.now() + 3000, n: 0 } : null;
  resize();
  requestAnimationFrame(loop);
}).catch((e) => { $('loading').innerHTML = 'Could not load the model: ' + e; console.error(e); });

function radialTex(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, stops[0]); r.addColorStop(0.45, stops[1]); r.addColorStop(1, stops[2]);
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function makePoints(n, tex, color, size) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ map: tex, color, size, transparent: true, depthWrite: false, opacity: 0 }));
  p.frustumCulled = false; return p;
}
const rnd = (i) => { const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };

// ---------------- apply simulation state to the 3D scene ----------------
let fanAngle = 0, lcdLast = '', phoneScreenKey = '';
const handLogo = new Image(); if (window.AGAP_LOGO) handLogo.src = window.AGAP_LOGO;
function handScreen(title) {
  const c = document.createElement('canvas'); c.width = 240; c.height = 520; const g = c.getContext('2d');
  g.fillStyle = '#f4f8ff'; g.fillRect(0, 0, 240, 520);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 240, 64); g.fillStyle = '#cddef4'; g.fillRect(0, 64, 240, 2);
  try { g.drawImage(handLogo, 14, 16, 34, 34); } catch (e) {}
  g.fillStyle = '#0a2a66'; g.font = '800 24px Inter, Arial'; g.fillText('AGAP', 56, 42);
  g.fillStyle = '#0a2a66'; g.font = '800 22px Inter, Arial'; g.textAlign = 'center';
  const words = title.split(' '); let line = '', y = 130; const lines = [];
  for (const w of words) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > 200) { lines.push(line); line = w; } else line = t; } lines.push(line);
  lines.slice(0, 4).forEach((l, i) => g.fillText(l, 120, y + i * 30));
  g.fillStyle = '#ffffff'; g.strokeStyle = '#cddef4'; g.lineWidth = 2;
  for (let i = 0; i < 3; i++) { g.beginPath(); g.roundRect(18, 270 + i * 62, 204, 50, 12); g.fill(); g.stroke(); }
  g.fillStyle = '#0b5ed7'; g.beginPath(); g.roundRect(18, 456, 204, 46, 12); g.fill();
  return c;
}
function applyState(s, time, dt) {
  for (const [o, b] of base) { o.position.copy(b.p); o.rotation.copy(b.r); o.scale.copy(b.s); o.visible = true; }
  const env = s.env || 'in'; setEnv(env); if (N.Ground) N.Ground.visible = false;
  // outdoors (solar): the furnace, its duct collar and the woodpile stay behind in the shed
  if (env === 'out') model.children.forEach((o) => { if (STOVE_RE.test(o.name)) o.visible = false; });
  woodpile.visible = env !== 'out'; if (fuelBed) fuelBed.visible = env !== 'out' && fuelBed.visible;
  // V-band clamp released and carried off; cap pressed onto the stub flange
  const vb = N.VBand_Quick_Release_Clamp;
  if (vb && s.clamp > 0) {
    const c = s.clamp, w = person.anchor.getWorldPosition(new THREE.Vector3());
    vb.position.lerp(vb.position.clone().set(vb.position.x + (w.x - 1.3) * c, vb.position.y + (w.y - 0.62) * c, vb.position.z + (w.z) * c), 1);
    vb.rotation.z += c * 1.2; vb.visible = c < 0.98;
  }
  capMesh.visible = s.cap > 0.001;
  if (capMesh.visible) { const w = person.anchor.getWorldPosition(new THREE.Vector3()); capMesh.position.set(THREE.MathUtils.lerp(w.x, 1.31, s.cap), THREE.MathUtils.lerp(w.y, 0.62, s.cap), THREE.MathUtils.lerp(w.z, 0, s.cap)); }
  $('fade').style.opacity = s.fade || 0; $('fade').textContent = s.fadeLabel || '';
  // parts hidden for this step (keeps heaters and load cells distinct)
  if (s.hide) model.children.forEach((o) => { if (s.hide.test(o.name)) o.visible = false; });
  s.trays.forEach((T, k) => { const n = N['Mesh_Tray_' + (k + 1)]; n.position.set(T.x, T.y, T.z); n.rotation.y = T.rot; });
  // fish on each tray: whole number = fish already lying there, fraction = the next fish dropping in
  // fish left on the cart rack (they leave from the front of each level, row by row)
  if (s.cartFish) cartHolders.forEach((h, k) => { const n = s.cartFish[k] ?? 0; h.children.forEach((c, i) => { c.visible = i >= FISH_PER_TRAY - n; }); });
  if (heldFish) { const m = s.person.held ? Math.max(1, Math.ceil(s.person.held / FISH_PER_TRAY * 9)) : 0; heldFish.children.forEach((c, i) => { c.visible = i < m; }); heldFish.visible = m > 0; }
  s.trays.forEach((T, k) => { const h = fishHolders[k]; if (!h) return; const f = T.fish ?? FISH_PER_TRAY, n = Math.floor(f), fr = f - n;
    h.children.forEach((c, i) => { if (c.userData.y0 === undefined) c.userData.y0 = c.position.y;
      c.visible = i < n || (i === n && fr > 0.05); c.position.y = c.userData.y0 + (i === n ? 0.16 * (1 - fr) * (1 - fr) : 0); }); });
  N.Door_Leaf_Left.rotation.y = -1.75 * s.doors; N.Door_Leaf_Right.rotation.y = 1.75 * s.doors;
  if (N.Hopper_Lid) N.Hopper_Lid.rotation.x = 1.2 * s.lid;
  if (N.Front_Ash_Door) { N.Front_Ash_Door.position.z += 0.06 * s.ashDoor; N.Front_Ash_Door.position.x += 0.3 * s.ashDoor; }
  if (N.Heater_Primary_Air_Port_Ring) N.Heater_Primary_Air_Port_Ring.rotation.z = s.airport * 1.2;
  ashPan.visible = s.ashPan > 0.001; ashPan.position.set(2.21, 0.06, 0.32 + 0.55 * s.ashPan);
  const flick = 0.85 + 0.15 * Math.sin(time * 23) * Math.sin(time * 7.3);
  heaterMats.forEach((m) => m.emissiveIntensity = 2.4 * s.heat);
  (ledMats.LED_Green || []).forEach((m) => m.emissiveIntensity = s.grid ? 3 : 0);
  (ledMats.LED_Red || []).forEach((m) => m.emissiveIntensity = s.grid ? 0 : 2.5 * (0.6 + 0.4 * Math.sin(time * 5)));
  (ledMats.LED_Yellow || []).forEach((m) => m.emissiveIntensity = (s.heat > 0.1 || s.fire > 0.1) ? 2.5 : 0);
  const spin = dt * 28 * s.fans; fanAngle += spin;
  if (N.Chamber_Fan_1) N.Chamber_Fan_1.rotation.y = fanAngle; if (N.Chamber_Fan_2) N.Chamber_Fan_2.rotation.y = -fanAngle;
  if (suctionImp) suctionImp.rotateOnWorldAxis(V(1, 0, 0), spin);
  if (N.Exhaust_Damper_Servo) N.Exhaust_Damper_Servo.rotation.x = -s.damper * 0.8;
  kit.setDryness(s.dry);
  // fire seen from outside: glowing brick band, cleanout door and ash door, warm light, chimney smoke
  fireSprite.material.opacity = 0.9 * s.fire * flick; fireSprite.visible = s.fire > 0.01;
  ashGlow.material.opacity = 0.8 * s.fire * flick; ashGlow.visible = s.fire > 0.01;
  glowMats.forEach((m) => m.emissiveIntensity = 0.55 * s.fire * flick);
  fireLight.intensity = 2.6 * s.fire * flick;
  smokeSprites.forEach((sp, i) => {
    const ph = ((time * 0.18 + i / smokeSprites.length) % 1);
    sp.position.set(1.695 + Math.sin(i * 3.1 + time * 0.4) * 0.05 * ph + ph * 0.35, 2.25 + ph * 1.6, -0.305 + Math.cos(i * 2.3) * 0.08 * ph);
    const sc = 0.12 + ph * 0.6; sp.scale.set(sc, sc, 1); sp.material.opacity = s.smoke * 0.55 * (1 - ph); sp.visible = s.smoke > 0.01;
  });
  flameSprite.visible = s.flame > 0;
  if (s.flame > 0) { const w = person.anchor.getWorldPosition(new THREE.Vector3()); flameSprite.position.set(w.x, w.y + 0.06, w.z); }
  // falling log: from the hands into the open hopper, then out of sight
  logMesh.visible = s.logFall >= 0 && s.logFall < 0.95;
  if (logMesh.visible) { const u = s.logFall; logMesh.position.set(2.23, 1.02 - 0.42 * u * u, -0.72 + 0.04 * u); logMesh.rotation.set(0, 0, Math.PI / 2 + u * 0.4); }
  const traysIn = s.trays.filter((T) => Math.abs(T.z) < 0.02).length;
  const sp = steamPts.geometry.attributes.position;
  if (s.steam > 0.001 && traysIn === 6) for (let i = 0; i < sp.count; i++) { const ph = (time * 0.12 + rnd(i)) % 1; const k = Math.floor(rnd(i + 3) * 6); sp.setXYZ(i, -0.6 + rnd(i + 1) * 1.5 + ph * 0.25, trayY(k) + 0.02 + ph * 0.08, -0.3 + rnd(i + 2) * 0.6); }
  sp.needsUpdate = true; steamPts.material.opacity = 0.55 * s.steam * (traysIn === 6 ? 1 : 0) * (1 - s.dry * 0.6);
  const ap = airPts.geometry.attributes.position;
  if (s.fans > 0.001) for (let i = 0; i < ap.count; i++) { const ph = (time * 0.35 * (0.6 + rnd(i) * 0.6) + rnd(i + 9)) % 1; const k = Math.floor(rnd(i + 5) * 6); ap.setXYZ(i, -0.68 + ph * 1.66, trayY(k) + 0.05 + Math.sin(ph * 12 + i) * 0.01, -0.36 + rnd(i + 7) * 0.72); }
  ap.needsUpdate = true; airPts.material.opacity = 0.9 * s.fans * (traysIn ? 1 : 0.4);
  airPts.material.color.set(s.heat > 0.3 || s.fire > 0.3 ? '#ffae63' : '#ffd59a');
  // sun position (solar mode moves the sun across the sky; no extra effects)
  const sunT = s.startClock + s.simH;
  const LK = ENV_LOOK[env];
  if (env === 'out' && s.sun > 0) { const a = THREE.MathUtils.clamp((sunT - 6) / 12, 0, 1) * Math.PI; sun.position.set(Math.cos(a) * 6, 1.5 + Math.sin(a) * 6, 2.5); sun.intensity = 1.6 + 0.9 * s.sun; sun.color.set('#fff3dc'); }
  else { sun.position.set(...LK.sun[2]); sun.intensity = LK.sun[1]; sun.color.set(LK.sun[0]); }
  scene.background.set(LK.bg);
  // exhaust plume
  const plumeK = THREE.MathUtils.clamp(s.steam * s.fans * (0.55 + 0.45 * s.damper) * (1 - 0.35 * s.dry) * 1.6, 0, 1);
  plume.forEach((p, i) => {
    const ph = (time * 0.32 + i / plume.length) % 1;
    p.position.set(1.13 + ph * 0.6 + Math.sin(i * 1.7 + time) * 0.04 * ph, 0.98 + ph * ph * 0.75, Math.sin(i * 2.9) * 0.09 * (0.3 + ph));
    const sc = 0.08 + ph * 0.42; p.scale.set(sc, sc, 1); p.material.opacity = plumeK * Math.sin(Math.PI * Math.min(1, ph * 1.2)); p.visible = plumeK > 0.02;
  });
  // small phone in the operator's hand: a simple AGAP screen showing the current app page's title
  const pk = appScreenId() + '|' + currentAppTitle();
  if (pk !== phoneScreenKey && currentAppTitle()) { phoneScreenKey = pk; person.setScreen(handScreen(currentAppTitle())); }
  person.apply(s.person, time, dt);
  drawLCD(s);
}
let tsLogo = null;
function drawLCD(s) {
  // Raspberry Pi Touch Display 2 (7", landscape) — live status screen drawn on a canvas over the model's display
  const W = 1024, H = 580, now = performance.now() / 1000;
  const rem = Math.max(0, s.totalH - s.simH);
  const msg = s.lcdMsg;
  const off = !msg && !(s.weight > 0);
  const alert = !!(msg && /^!!/.test(msg[0]));
  const warn = !alert && !!(msg && /^! /.test(msg[0])); // acknowledged / minor warning: amber, no flashing
  const done = !!(msg && /DONE/.test(msg[0]));
  const flash = alert ? (Math.floor(now * 4) % 2) : 0; // 2 Hz flash (WCAG 2.3.1: at most 3 per second)
  const fmtT = (h) => `${Math.floor(h)}h ${String(Math.round((h % 1) * 60)).padStart(2, '0')}m`;
  const key = [off, flash, msg ? msg.join('|') : '', s.temp.toFixed(1), s.hum.toFixed(0), s.weight.toFixed(1), s.target, fmtT(rem), s.modeName, s.grid, s.batt.toFixed(0), s.heat > 0.1, s.fire > 0.1].join('|');
  if (key === lcdLast) return; lcdLast = key;
  const g = lcdCtx;
  if (!tsLogo && window.AGAP_LOGO) { tsLogo = new Image(); tsLogo.onload = () => { lcdLast = ''; }; tsLogo.src = window.AGAP_LOGO; }
  const logo = tsLogo && tsLogo.complete && tsLogo.naturalWidth ? tsLogo : null;
  const fit = (txt, w, max, weight) => { let px = max; g.font = F(weight, px); while (px > 18 && g.measureText(txt).width > w) { px -= 2; g.font = F(weight, px); } return px; };
  const F = (w, px) => `${w} ${px}px Inter, "Segoe UI", Roboto, Arial, sans-serif`;
  const rr = (x, y, w, h, r, fill) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill(); };
  if (off) { g.fillStyle = '#05080d'; g.fillRect(0, 0, W, H); const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, 'rgba(255,255,255,0.06)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); lcdTex.needsUpdate = true; return; }
  // background + header
  g.fillStyle = alert ? (flash ? '#8f1010' : '#d62828') : '#eef3f9'; g.fillRect(0, 0, W, H);
  g.fillStyle = alert ? 'rgba(0,0,0,0.25)' : '#0a2a66'; g.fillRect(0, 0, W, 92);
  if (logo) { rr(20, 14, 64, 64, 14, '#ffffff'); g.drawImage(logo, 24, 18, 56, 56); }
  g.fillStyle = '#ffffff'; g.font = F(800, 38); g.textBaseline = 'middle'; g.fillText('AGAP-001', logo ? 100 : 28, 46);
  // power pill (right) and mode chip
  const pw = s.grid ? 'AC' : `BATT ${s.batt.toFixed(0)}%`;
  g.font = F(700, 28); let pwW = g.measureText(pw).width + 44;
  rr(W - 24 - pwW, 24, pwW, 44, 22, s.grid ? '#1f9d55' : '#e0a100'); g.fillStyle = '#ffffff'; g.fillText(pw, W - 24 - pwW + 22, 47);
  const md = (s.modeName || '').toUpperCase();
  if (md) { g.font = F(700, 26); const mw = g.measureText(md).width + 40; rr(W - 40 - pwW - mw, 24, mw, 44, 22, 'rgba(255,255,255,0.16)'); g.fillStyle = '#ffffff'; g.fillText(md, W - 40 - pwW - mw + 20, 47); }
  g.textBaseline = 'alphabetic';
  if (msg) {
    // status / prompt screen (same messages the old LCD carried)
    const lines = msg.filter((l) => l);
    const title = lines[0].replace(/^[*!\s]+|[*!\s]+$/g, '');
    if (alert) {
      // warning triangle
      g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(W / 2, 128); g.lineTo(W / 2 + 70, 248); g.lineTo(W / 2 - 70, 248); g.closePath(); g.fill();
      g.fillStyle = flash ? '#8f1010' : '#d62828'; g.font = F(900, 80); g.textAlign = 'center'; g.fillText('!', W / 2, 236);
      g.fillStyle = '#ffffff'; fit(title, W - 80, 60, 800); g.fillText(title, W / 2, 330);
      lines.slice(1).forEach((l, i) => { fit(l, W - 80, 38, 600); g.fillText(l, W / 2, 392 + i * 52); });
      g.textAlign = 'left';
    } else {
      const accent = done ? '#1f9d55' : warn ? '#c77700' : '#0b5ed7';
      const tw0 = done ? W - 330 : W - 150;
      rr(48, 128, W - 96, H - 176, 28, warn ? '#fff6e5' : '#ffffff');
      rr(48, 128, 16, H - 176, 8, accent);
      if (warn) { g.fillStyle = '#e89a00'; g.beginPath(); g.moveTo(W - 150, 190); g.lineTo(W - 90, 296); g.lineTo(W - 210, 296); g.closePath(); g.fill(); g.fillStyle = '#ffffff'; g.font = F(900, 64); g.textAlign = 'center'; g.fillText('!', W - 150, 286); g.textAlign = 'left'; }
      g.fillStyle = accent; fit(title, warn ? W - 330 : tw0, done ? 64 : 58, 800); g.fillText(title, 100, 220);
      g.fillStyle = '#0a2a66'; lines.slice(1).forEach((l, i) => { fit(l, warn ? W - 330 : tw0, 40, 600); g.fillText(l, 100, 296 + i * 60); });
      if (done) { g.fillStyle = '#1f9d55'; g.beginPath(); g.arc(W - 150, 300, 70, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = 16; g.lineCap = 'round'; g.beginPath(); g.moveTo(W - 185, 302); g.lineTo(W - 160, 330); g.lineTo(W - 112, 270); g.stroke(); }
    }
  } else {
    // live monitoring dashboard (Filipino labels, as in the app)
    const st = s.heat > 0.1 ? 'Umiinit' : s.fire > 0.1 ? 'Biomass' : 'Pinapatuyo';
    g.fillStyle = '#0a2a66'; g.font = F(800, 34); g.fillText('Subaybayan', 40, 142);
    g.font = F(700, 24); const sw = g.measureText(st).width + 36; rr(W - 40 - sw, 112, sw, 40, 20, '#dbe8fb'); g.fillStyle = '#0b5ed7'; g.fillText(st, W - 40 - sw + 18, 140);
    const tiles = [['Temperatura', s.temp.toFixed(1), '°C', '#e8590c'], ['Halumigmig', s.hum.toFixed(0), '%', '#0b8fd7'], ['Timbang', s.weight.toFixed(1), 'kg', '#0b5ed7'], ['Natitira', fmtT(rem), '', '#1f9d55']];
    const tw = (W - 80 - 3 * 20) / 4;
    tiles.forEach(([lab, val, unit, col], i) => {
      const x = 40 + i * (tw + 20), y = 172;
      rr(x, y, tw, 200, 22, '#ffffff'); rr(x, y, tw, 10, 5, col);
      g.fillStyle = '#5b6b82'; g.font = F(600, 24); g.fillText(lab, x + 20, y + 52);
      g.fillStyle = '#0a2a66'; g.font = F(800, val.length > 5 ? 50 : 62); g.fillText(val, x + 20, y + 132);
      if (unit) { const vw = g.measureText(val).width; g.fillStyle = '#5b6b82'; g.font = F(700, 28); g.fillText(unit, x + 26 + vw, y + 132); }
      if (i === 2) { g.fillStyle = '#5b6b82'; g.font = F(600, 22); g.fillText(`Target ${Number(s.target).toFixed(1)} kg`, x + 20, y + 178); }
    });
    // weight-loss progress toward the target
    const init = s.initW || 26.4, p = s.weight > 0 ? Math.max(0, Math.min(1, (init - s.weight) / Math.max(0.1, init - s.target))) : 0;
    g.fillStyle = '#0a2a66'; g.font = F(700, 26); g.fillText('Pag-usad ng pagpapatuyo', 40, 432);
    g.textAlign = 'right'; g.fillText(`${Math.round(p * 100)}%`, W - 40, 432); g.textAlign = 'left';
    rr(40, 452, W - 80, 30, 15, '#d5deea'); if (p > 0.005) rr(40, 452, Math.max(30, (W - 80) * p), 30, 15, '#0b5ed7');
    g.fillStyle = '#5b6b82'; g.font = F(500, 22); g.fillText(`Simula ${init.toFixed(1)} kg  →  Target ${Number(s.target).toFixed(1)} kg`, 40, 530);
  }
  lcdTex.needsUpdate = true;
}
function resetFx() {
  heaterMats.forEach((m) => m.emissiveIntensity = 0); glowMats.forEach((m) => m.emissiveIntensity = 0);
  fireSprite.visible = false; ashGlow.visible = false; fireLight.intensity = 0; smokeSprites.forEach((x) => x.visible = false); plume.forEach((x) => x.visible = false);
  steamPts.material.opacity = 0; airPts.material.opacity = 0; ashPan.visible = false; logMesh.visible = false; flameSprite.visible = false;
  setEnv('studio'); scene.background.copy(SKY_DAY); sun.position.set(2.5, 5, 4); sun.intensity = 1.8; sun.color.set('#fff7ec'); kit.setDryness(0);
  capMesh.visible = false; $('fade').style.opacity = 0;
}

// ---------------- X-ray: only the planned panels for fans, heaters and load cells ----------------
const xr = new Map();
function updateXray(s, dt) {
  const want = new Set();
  if (s && s.xray && model) model.children.forEach((o) => { if (s.xray.test(o.name)) o.traverse((c) => c.isMesh && want.add(c)); });
  // the operator can also be made see-through (used when a sensor sits behind him)
  if (s && s.xray && s.xray.test('Operator') && person) person.root.traverse((c) => c.isMesh && want.add(c));
  const k = 1 - Math.exp(-dt * 6);
  want.forEach((mh) => {
    if (!xr.has(mh)) { const mat = mh.material.clone(); mat.transparent = true; mat.depthWrite = false; xr.set(mh, { orig: mh.material, mat }); mh.material = mat; }
    const e = xr.get(mh); e.mat.opacity += (0.13 - e.mat.opacity) * k;
  });
  for (const [mh, e] of xr) {
    if (want.has(mh)) continue;
    e.mat.opacity += (e.orig.opacity - e.mat.opacity) * k;
    if (Math.abs(e.mat.opacity - e.orig.opacity) < 0.02) { mh.material = e.orig; xr.delete(mh); }
  }
}
function clearXray() { for (const [mh, e] of xr) mh.material = e.orig; xr.clear(); }

// ---------------- component card ----------------
function infoCard(info, objs) {
  const all = [['Electric', 'zap'], ['Biomass', 'flame'], ['Solar', 'sun']];
  return `<div class="ic-card">
    <div class="ic-head"><div class="ic-tile">${icon(info.icon || 'box', 26, '#0b5ed7', 1.75)}</div><div><div class="ic-name">${info.name}</div><div class="ic-cat">${info.cat}</div></div></div>
    ${(info.chips || []).filter(([k, v]) => !/cost|price/i.test(k) && !/₱/.test(String(v))).length ? `<div class="ic-chips">${info.chips.filter(([k, v]) => !/cost|price/i.test(k) && !/₱/.test(String(v))).map(([k, v]) => `<div class="ic-chip"><span>${k}</span><b>${v}</b></div>`).join('')}</div>` : ''}
    <div class="ic-sec">${icon('info', 14)}Function</div><p class="ic-fn">${info.fn}</p>
    <div class="ic-sec">${icon('layers', 14)}Used in</div><div class="ic-modes">${all.map(([m, ic]) => `<div class="${info.modes.includes(m) ? 'on' : ''}">${icon(ic, 14)}${m}</div>`).join('')}</div>
    ${info.links.length ? `<div class="ic-sec">${icon('cable', 14)}Connected to</div><div class="ic-links">${info.links.map((l) => `<div>${icon('chevron-right', 14, '#0b5ed7')}<span>${l}</span></div>`).join('')}</div>` : ''}
    <div class="ic-sec">${icon('hash', 14)}In the model</div><div class="ic-objs">${objs.slice(0, 5).map((o) => `<code>${o.name}</code>`).join('')}${objs.length > 5 ? `<code>+${objs.length - 5} more</code>` : ''}</div>
  </div>`;
}

// ---------------- exploded view ----------------
// Exploded View, v7: three modes.
//   ASSEMBLE (default)  machine assembled; the slider sets the explode distance and switches to EXPLODE.
//   EXPLODE             the whole machine at once; each group's function clusters sit in their own zone.
//   VIEW COMPONENTS     click Control Panel / Drying Chamber / Biomass Stove on the machine to inspect it:
//                       panels move or the shell fades, key parts get labels with arrows and thumbnails,
//                       and the slider zooms the camera.
let explodeAmt = 0, explodeTarget = 0, hovered = null, selected = null, flyTo = null, hoverGroup = null;
let xMode = 'assemble', viewSub = null, viewAmt = 0, zoomV = 50, viewLock = null, lockPending = false;
let activeGroup = null, selPart = null; // activeGroup kept for older code paths; always null in v7
const ZONE = { cp: [-4.4, 0, 0], ch: [0, 0, 0], st: [3.1, 0, 0] };
const EXPLODE_CAM = [V(4.9, 3.9, 6.9), V(0.45, 1.0, 0.2)];
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
const hiMats = new Map(), faded = new Set();
function topOf(o) { while (o && o.parent !== model) o = o.parent; return o; }
function setHighlight(objs, color, k) {
  objs.forEach((root) => root.traverse((m) => {
    if (!m.isMesh || /^Nameplate_/.test(m.name)) return;
    if (!hiMats.has(m)) hiMats.set(m, { orig: m.material, hi: m.material.clone() });
    const h = hiMats.get(m);
    if (color === 'fade') { h.hi.transparent = true; h.hi.opacity = 0.13; h.hi.depthWrite = false; h.hi.emissive = new THREE.Color(0); h.hi.emissiveIntensity = 0; }
    else { h.hi.transparent = h.orig.transparent; h.hi.opacity = h.orig.opacity; h.hi.depthWrite = h.orig.depthWrite; h.hi.emissive = new THREE.Color(color); h.hi.emissiveIntensity = k; }
    m.material = h.hi;
  }));
}
// restore materials, then put the View Components see-through shell back on
function clearHighlight(only) {
  for (const [m, h] of hiMats) { if (!only || only.has(m)) m.material = h.orig; }
  faded.forEach((o) => { let touch = !only; if (only) o.traverse((m) => { if (only.has(m)) touch = true; }); if (touch) setHighlight([o], 'fade'); });
}
function objsForInfo(info) { return model ? model.children.filter((o) => info.re.test(o.name)) : []; }
const groupObjs = (id) => model.children.filter((o) => groupOf(o.name) === id);
// View Components → Control Panel: the touchscreen floats on its own in front of the open compartment (it would
// otherwise leave the view with the front panel), and every wire / harness / conduit / cable is hidden
// so the components themselves read clearly. Wires stay everywhere else (walkthrough, Explode, Assemble).
const SCREEN_FLOAT = [-0.3, -0.13, 0.2];
const CP_WIRES = /^(W_|Panel_Wire_|Panel_Harness_|Conduit_|Sensor_Power_Conduit|Cable_|Suction_Fan_Lead)/;
const SUBS = {
  cp: { name: 'Control Panel', icon: 'circuit-board', hide: CP_WIRES, cam: [[-1.5, 0.98, 1.3], [-0.87, 0.62, 0.12]],
    move: [[/^(Front_Panel|Button_|Emergency_Stop|Main_Isolator_Handle|Panel_Harness_Socket)/, [0.42, 0, 0.32]], [/^Touchscreen_7in/, SCREEN_FLOAT], [/^(Compartment_Left_Side_Panel|Side_Panel|AC_Power_Inlet)/, [-0.5, 0, -0.35]]],
    fade: null,
    labels: [[/^Raspberry_Pi/, 'Raspberry Pi 4B controller'], [/^AGAP_Mainboard/, 'AGAP mainboard'], [/^Touchscreen_7in/, '7-inch touchscreen'], [/^SSR_Heater_1/, 'Solid-state relays (heaters)'], [/^AC_RCBO/, 'RCBO 30 A / 30 mA'], [/^AC_MCB/, 'Heater MCB 25 A'], [/^Battery_12V/, 'LiFePO4 battery bank'], [/^AC_DC_Supply_Charger/, 'LiFePO4 charger 14.6 V'], [/^DC_Fuse_Distribution/, 'DC fuse distribution'], [/^MPPT/, 'MPPT solar charge controller'], [/^Main_Isolator_Body/, 'Main isolator switch']] },
  ch: { name: 'Drying Chamber', icon: 'layers', cam: [[1.55, 1.75, 2.55], [0.1, 0.72, 0.0]], move: [],
    fade: /^(Chamber_Back_Wall|Chamber_Left_Divider_Wall|Chamber_Right_Wall|Chamber_Roof_Frame|Chamber_Glass_Roof|Chamber_Metal_Roof|Chamber_Door_Jamb|Door_Leaf|Chamber_Heat_Shield|Coil_Cover|Exhaust_Hood|Mesh_Tray)/,
    labels: [[/^Chamber_Fan_1/, 'Roof circulation fans'], [/^SHT31/, 'SHT31 humidity sensor'], [/^Ktype/, 'K-type thermocouple'], [/^Load_Cell_/, 'Load cells (×4)'], [/^Finned_Tubular_Heater_2/, 'Finned tubular heaters'], [/^Exhaust_Damper_Servo/, 'Exhaust damper servo'], [/^Suction_Fan_Casing/, 'Suction fan'], [/^Drying_Rack_Frame/, 'Drying rack']] },
  st: { name: 'Biomass Stove', icon: 'flame', cam: [[2.75, 1.25, 2.05], [2.05, 0.42, 0.0]], move: [],
    fade: /^(Front_Plaster|Front_Brick|Front_Angle|Front_Ash_Door|Front_Tube_Cleanout)/,
    labels: [[/^Heater_Inclined_Grate_Plate/, 'Inclined grate'], [/^Heater_Plastered_Baffle/, 'Standing baffle'], [/^HX_Tube_Bank/, 'Heat-exchanger tubes'], [/^Hopper_Wedge/, 'Fuel hopper'], [/^Heater_Primary_Air_Port$/, 'Primary air port'], [/^Heater_Ash_Trap_Tray/, 'Ash-trap tray']] },
};
const setSlider = (v, label) => { if ($('exs')) { $('exs').value = Math.round(v); $('exv').textContent = label; } };
function hint(msg) {
  const el = $('xhint'); if (!el) return; el.innerHTML = `${icon('pointer', 15, '#0b5ed7')}${msg}`; el.classList.add('on');
  clearTimeout(hint._t); hint._t = setTimeout(() => el.classList.remove('on'), 3200);
}
function badge(html) { const b = $('xbadge'); if (b) b.innerHTML = html; }
function modeButtons() { ['assemble', 'explode', 'view'].forEach((m) => { const b = $('xm_' + m); b && b.classList.toggle('on', xMode === m); }); }
function unlockCam() {
  viewLock = null; lockPending = false;
  controls.minAzimuthAngle = -Infinity; controls.maxAzimuthAngle = Infinity; controls.minPolarAngle = 0; controls.maxPolarAngle = Math.PI * 0.495;
  controls.enablePan = true; controls.enableZoom = true;
}
function setFades(re) {
  faded.clear(); clearHighlight();
  if (re) model.children.forEach((o) => { if (re.test(o.name)) faded.add(o); });
  clearHighlight();
}
function setMode(m) {
  xMode = m; viewSub = null; selected = null; hovered = null; hoverGroup = null; unlockCam(); setFades(null); modeButtons();
  $('tags').innerHTML = ''; $('tags')._l = ''; $('tags')._v = null; selPart = null;
  if (m === 'assemble') {
    explodeTarget = 0; setSlider(0, 'Explode 0%'); right.innerHTML = emptyCard();
    flyTo = [PRESETS.explode[0].clone(), PRESETS.explode[1].clone()];
    badge(`${icon('box', 15)} Assembled<small>Hover a part for its name · drag the slider to explode</small>`);
  } else if (m === 'explode') {
    if (explodeTarget < 0.05) explodeTarget = 1; setSlider(explodeTarget * 100, `Explode ${Math.round(explodeTarget * 100)}%`); right.innerHTML = emptyCard();
    flyTo = [EXPLODE_CAM[0].clone(), EXPLODE_CAM[1].clone()];
    badge(`${icon('expand', 15)} Exploded<small>The whole machine apart at once · hover any part to see its name</small>`);
  } else {
    explodeTarget = 0; zoomV = 50; setSlider(50, 'Zoom'); right.innerHTML = viewCard();
    flyTo = [PRESETS.explode[0].clone(), PRESETS.explode[1].clone()];
    badge(`${icon('eye', 15)} View components<small>Click Control Panel, Drying Chamber or Biomass Stove on the machine</small>`);
    hint('Click Control Panel, Drying Chamber or Biomass Stove');
  }
}
function enterSub(id) {
  const S = SUBS[id]; if (!S) return;
  viewSub = id; viewAmt = 0; selected = null; hovered = null; hoverGroup = null; zoomV = 50; setSlider(50, 'Zoom');
  setFades(S.fade);
  flyTo = [V(...S.cam[0]), V(...S.cam[1])]; lockPending = id === 'cp';
  right.innerHTML = viewCard(S);
  badge(`${icon(S.icon, 15)} ${S.name}<small>Click a label for details · the slider zooms · ASSEMBLE to leave</small>`);
  thumbsFor(id);
}
function buildExplodeUI() {
  explodeTarget = 0; explodeAmt = 0; xMode = 'assemble'; viewSub = null;
  left.innerHTML = '';
  bot.innerHTML = `<div class="r1" style="height:76px"><div class="slw"><input type="range" id="exs" min="0" max="100" value="0"><span id="exv" class="lbl3">Explode 0%</span></div>
    <div class="btn xm" id="xm_assemble">${icon('box', 15)}Assemble</div><div class="btn xm" id="xm_explode">${icon('expand', 15)}Explode</div><div class="btn xm" id="xm_view">${icon('eye', 15)}View components</div>
    <div class="chips"><div>Model: <b>ProjectAGAP.glb</b></div><div>Parts: <b>470</b></div></div>${RESTORE_BTN}</div>`;
  bindRestore();
  $('exs').oninput = (e) => {
    userInput(); const v = +e.target.value;
    if (xMode === 'view') { zoomV = v; return; }
    if (xMode === 'assemble' && v > 0) { xMode = 'explode'; modeButtons(); right.innerHTML = emptyCard(); flyTo = [EXPLODE_CAM[0].clone(), EXPLODE_CAM[1].clone()]; badge(`${icon('expand', 15)} Exploded<small>The whole machine apart at once · hover any part to see its name</small>`); }
    explodeTarget = v / 100; $('exv').textContent = `Explode ${v}%`;
  };
  $('xm_assemble').onclick = () => { userInput(); setMode('assemble'); };
  $('xm_explode').onclick = () => { userInput(); explodeTarget = 1; setMode('explode'); };
  $('xm_view').onclick = () => { userInput(); setMode('view'); };
  ovl.innerHTML = `<div class="badge" id="xbadge"></div><div class="tip" id="tip" style="display:none"></div><div class="xhint" id="xhint"></div>`;
  setMode('assemble');
}
const emptyCard = () => `<div class="ic-empty">${icon('pointer', 30, '#0b5ed7', 1.5)}<b>Components information</b><span>Hover any part to see its name and click it for details. Use <b>Explode</b> to take the whole machine apart, or <b>View components</b> to look inside the control panel, the drying chamber or the biomass stove.</span><span class="hint">Drag to orbit · scroll to zoom</span></div>`;
function viewCard(S) {
  if (!S) return `<div class="ic-empty">${icon('eye', 30, '#0b5ed7', 1.5)}<b>View components</b><span>Click <b>Control Panel</b>, <b>Drying Chamber</b> or <b>Biomass Stove</b> on the machine. The main parts get labels; click a label to see the part here.</span></div>`;
  return `<div class="ic-empty">${icon(S.icon, 30, '#0b5ed7', 1.5)}<b>${S.name}</b><span>Click any label to see the part, its function and its size here. The slider zooms in and out${viewSub === 'cp' ? '; the camera keeps this angle until you press ASSEMBLE' : ''}.</span></div>`;
}
// ---- component thumbnails rendered from the 3D model (offscreen, once per part)
let thumbR = null; const thumbCache = new Map();
function thumbOf(o) {
  if (!o) return null; if (thumbCache.has(o)) return thumbCache.get(o);
  try {
    if (!thumbR) { thumbR = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); thumbR.setSize(240, 180); thumbR.outputColorSpace = THREE.SRGBColorSpace; thumbR.toneMapping = THREE.ACESFilmicToneMapping; thumbR.toneMappingExposure = 1.0; }
    const ts = new THREE.Scene(); ts.add(new THREE.HemisphereLight('#ffffff', '#b9c8da', 1.6)); const dl = new THREE.DirectionalLight('#ffffff', 2.2); dl.position.set(2, 3, 4); ts.add(dl);
    const c = o.clone(true); c.traverse((m) => { if (m.isMesh && hiMats.has(m)) m.material = hiMats.get(m).orig; if (/^Nameplate_/.test(m.name)) m.visible = false; });
    // the clone shares materials with the scene; re-map highlighted meshes by walking both trees in step
    const src = [], dst = []; o.traverse((m) => src.push(m)); c.traverse((m) => dst.push(m));
    src.forEach((m, i) => { if (m.isMesh && hiMats.has(m)) dst[i].material = hiMats.get(m).orig; });
    c.visible = true; c.position.copy(base.get(o).p); c.rotation.copy(base.get(o).r); c.scale.copy(base.get(o).s); ts.add(c);
    const bb = new THREE.Box3().setFromObject(c), ctr = bb.getCenter(new THREE.Vector3()), r = Math.max(0.02, bb.getSize(new THREE.Vector3()).length() / 2);
    const tc = new THREE.PerspectiveCamera(30, 240 / 180, 0.001, 50); tc.position.copy(ctr).add(new THREE.Vector3(0.75, 0.55, 1).normalize().multiplyScalar(r / Math.sin(THREE.MathUtils.degToRad(15)) * 1.05)); tc.lookAt(ctr);
    thumbR.render(ts, tc); const url = thumbR.domElement.toDataURL('image/png'); thumbCache.set(o, url); return url;
  } catch (e) { thumbCache.set(o, null); return null; }
}
function thumbsFor(id) { const S = SUBS[id]; S.labels.forEach(([re]) => thumbOf(model.children.find((o) => re.test(o.name)))); }
function selectInfo(info, fly, obj) {
  selected = info; clearHighlight();
  if (!info) return;
  const objs = objsForInfo(info); setHighlight(objs, '#1f6fff', 1.1);
  right.innerHTML = infoCard(info, objs);
  const th = thumbOf(obj || objs[0]);
  if (th) { const h = right.querySelector('.ic-head'); h && h.insertAdjacentHTML('afterend', `<div class="ic-shot"><img src="${th}" alt="${info.name}"></div>`); }
  if (fly && objs.length) {
    const bb = new THREE.Box3(); objs.forEach((o) => bb.expandByObject(o)); const c = bb.getCenter(new THREE.Vector3()); const r = Math.max(0.35, bb.getSize(new THREE.Vector3()).length());
    flyTo = [c.clone().add(camera.position.clone().sub(controls.target).normalize().multiplyScalar(r * 1.8 + 0.6)), c];
  }
}
function partCard(o) { // a part with no info entry
  const C = clusterOf(o.name), th = thumbOf(o);
  right.innerHTML = `<div class="ic-card"><div class="ic-head"><div class="ic-tile">${icon((C && C.icon) || 'box', 26, '#0b5ed7', 1.75)}</div><div><div class="ic-name">${partName(o.name)}</div><div class="ic-cat">${C ? C.name : 'Part'}</div></div></div>${th ? `<div class="ic-shot"><img src="${th}"></div>` : ''}</div>`;
}
function pickTop(e) {
  const r = canvas.getBoundingClientRect(); mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(mouse, camera);
  const hit = ray.intersectObjects(model.children, true).find((h) => { const t = topOf(h.object); return t && t.visible && t.name !== 'Ground' && !faded.has(t) && h.object.visible && !/^Nameplate_/.test(h.object.name) && h.object.material && ((hiMats.get(h.object) || {}).orig || h.object.material).opacity > 0.2; });
  return hit && topOf(hit.object);
}
canvas.addEventListener('pointermove', (e) => {
  if (TAB !== 'explode' || !model) return;
  const tip = $('tip'); if (!tip) return;
  const top = pickTop(e);
  const place = () => { const z = uiZoom(), sr = stage.getBoundingClientRect(); tip.style.display = ''; tip.style.left = (e.clientX - sr.left) / z + 'px'; tip.style.top = (e.clientY - sr.top) / z + 'px'; canvas.style.cursor = 'pointer'; };
  if (xMode === 'view' && !viewSub) {
    const g = top && groupOf(top.name);
    if (g !== hoverGroup) { clearHighlight(); hoverGroup = g; if (g) setHighlight(groupObjs(g), '#e8930c', 0.45); }
    if (g) { const G = MGROUPS.find((x) => x.id === g); place(); tip.innerHTML = `<span class="tip-ic">${icon(G.icon, 16, '#a5600a')}</span><div>${G.name}<small>Click to view its components</small></div>`; }
    else { tip.style.display = 'none'; canvas.style.cursor = ''; }
    return;
  }
  if (hovered && hovered !== top) { const set = new Set(); hovered.traverse((m) => m.isMesh && set.add(m)); clearHighlight(set); if (selected && selected.re.test(hovered.name)) setHighlight([hovered], '#1f6fff', 1.1); }
  hovered = top;
  if (top) {
    setHighlight([top], '#e8930c', 0.7);
    const C = clusterOf(top.name), info = infoFor(top.name);
    place(); tip.innerHTML = `<span class="tip-ic">${icon((info && info.icon) || (C && C.icon) || 'box', 16, '#a5600a')}</span><div>${partName(top.name)}<small>${C ? C.name : ''}${info ? ' · click for details' : ''}</small></div>`;
  } else { tip.style.display = 'none'; canvas.style.cursor = ''; }
});
let downAt = null;
canvas.addEventListener('pointerdown', (e) => downAt = [e.clientX, e.clientY]);
canvas.addEventListener('pointerup', (e) => {
  if (TAB !== 'explode' || !downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 5) return;
  userInput();
  if (xMode === 'view' && !viewSub) { const top = pickTop(e); const g = top && groupOf(top.name); if (g) enterSub(g); return; }
  if (e.pointerType !== 'mouse') { const top = pickTop(e); if (hovered && hovered !== top) { const set = new Set(); hovered.traverse((m) => m.isMesh && set.add(m)); clearHighlight(set); } hovered = top; if (top) setHighlight([top], '#e8930c', 0.7); }
  if (!hovered) return;
  const info = infoFor(hovered.name); if (info) selectInfo(info, false, hovered); else { selected = null; clearHighlight(); partCard(hovered); }
});
// labels in View Components are clickable
$('tags').addEventListener('click', (e) => {
  const el = e.target.closest('.vlab'); if (!el) return; userInput();
  const o = model.children.find((x) => x.name === el.dataset.n); if (!o) return;
  selPart = o; const info = infoFor(o.name); if (info) selectInfo(info, false, o); else partCard(o);
});
const _tmpV = new THREE.Vector3(), _tmpZ = new THREE.Vector3();
function applyExplode(dt, amt) {
  const k1 = 1 - Math.exp(-dt * 2.6);
  if (amt === undefined) { explodeAmt += (explodeTarget - explodeAmt) * k1; amt = explodeAmt; }
  viewAmt += ((TAB === 'explode' && xMode === 'view' && viewSub ? 1 : 0) - viewAmt) * k1;
  const k = amt * amt * (3 - 2 * Math.min(1, amt)), kv = viewAmt * viewAmt * (3 - 2 * viewAmt);
  const S = viewSub && SUBS[viewSub];
  for (const [o, b] of base) {
    o.position.copy(b.p); o.rotation.copy(b.r); o.scale.copy(b.s); o.visible = true;
    if (TAB !== 'explode' || o.name === 'Ground') continue;
    if (k > 0.0005) {
      // whole-machine explode (v5 style): every part moves out along its group's direction at the same time
      const G = GROUPS.find((g) => g.re.test(o.name));
      if (G) { const ex = extraOffset(o.name); o.position.x += (G.off[0] + ex[0]) * k; o.position.y += (G.off[1] + ex[1]) * k; o.position.z += (G.off[2] + ex[2]) * k; }
    }
    if (S && kv > 0.0005) { const mv = S.move.find(([re]) => re.test(o.name)); if (mv) o.position.add(_tmpZ.set(mv[1][0] * kv, mv[1][1] * kv, mv[1][2] * kv)); }
    if (S && S.hide && kv > 0.25 && S.hide.test(o.name)) o.visible = false;
  }
  if (N.Ground) N.Ground.visible = false;
  resetFx();
}
// slider zoom + camera lock for View Components
function viewCamera(dt) {
  if (TAB !== 'explode' || xMode !== 'view' || !viewSub || flyTo) return;
  const S = SUBS[viewSub];
  if (lockPending) {
    lockPending = false;
    const sph = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    viewLock = { r0: sph.radius };
    controls.minAzimuthAngle = sph.theta - 0.35; controls.maxAzimuthAngle = sph.theta + 0.35;
    controls.minPolarAngle = Math.max(0.05, sph.phi - 0.3); controls.maxPolarAngle = Math.min(Math.PI * 0.495, sph.phi + 0.3);
    controls.enablePan = false;
  }
  controls.enableZoom = false;
  const r0 = viewLock ? viewLock.r0 : V(...S.cam[0]).distanceTo(V(...S.cam[1]));
  const want = r0 * Math.pow(2, (50 - zoomV) / 40); // slider 0 → ~2.4× farther, 100 → ~0.42× closer
  const off = camera.position.clone().sub(controls.target); const d = off.length();
  camera.position.copy(controls.target).add(off.multiplyScalar((d + (want - d) * (1 - Math.exp(-dt * 6))) / d));
}
// live centre of a part (follows its exploded move and scale)
function partCenter(o) { const q = partInfo.get(o), b = base.get(o); return q.c0.clone().sub(b.p).multiplyScalar(o.scale.x / b.s.x).add(o.position); }
function updateExplodeLabels() {
  const el = $('tags');
  const W = stage.clientWidth, H = stage.clientHeight;
  const proj = (p) => { const v = p.clone().project(camera); return v.z > 1 ? null : [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };
  if (xMode === 'view' && viewSub && viewAmt > 0.5 && !flyTo) { viewLabels(el, proj, W, H); return; }
  let out = '';
  // EXPLODE shows no standing labels: a part's name appears only when it is hovered
  if (el._l !== out) { el.innerHTML = out; el._l = out; el._v = null; }
}
function clusterLabels(proj, W, H) {
  const cls = CLUSTERS.map((c) => {
    const mem = model.children.filter((o) => clusterOf(o.name) === c && partInfo.has(o)); if (!mem.length) return null;
    const cen = new THREE.Vector3(); mem.forEach((o) => cen.add(partCenter(o))); cen.divideScalar(mem.length);
    return { c, mem, p: proj(cen) };
  }).filter((x) => x && x.p);
  if (!cls.length) return '';
  const mid = [W / 2, H / 2];
  const rects = [], svg = [], html = [];
  const hit = (r) => rects.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]);
  for (const x of cls) {
    let dx = x.p[0] - mid[0], dy = x.p[1] - mid[1]; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
    const w = 14 + x.c.name.length * 7 + 30, h = 30;
    let bx = Math.min(W - w / 2 - 8, Math.max(w / 2 + 8, x.p[0] + dx * 60)), by = Math.min(H - h - 8, Math.max(46, x.p[1] + dy * 45 - 16));
    let r = [bx - w / 2, by - h / 2, bx + w / 2, by + h / 2];
    for (let t = 0; t < 8 && hit(r); t++) { by += (dy >= 0 ? 1 : -1) * (h + 4); r = [bx - w / 2, by - h / 2, bx + w / 2, by + h / 2]; }
    rects.push(r);
    svg.push(`<line x1="${x.p[0].toFixed(0)}" y1="${x.p[1].toFixed(0)}" x2="${bx.toFixed(0)}" y2="${by.toFixed(0)}"/><circle cx="${x.p[0].toFixed(0)}" cy="${x.p[1].toFixed(0)}" r="3.5"/>`);
    html.push(`<div class="xcl sm" style="left:${bx.toFixed(0)}px;top:${by.toFixed(0)}px">${icon(x.c.icon || 'box', 13, '#ffffff')}<span>${x.c.name}</span></div>`);
  }
  return `<svg class="xlines" width="${W}" height="${H}">${svg.join('')}</svg>${html.join('')}`;
}
// View Components labels: DOM nodes are kept and only moved, so clicks land reliably
function viewLabels(el, proj, W, H) {
  const S = SUBS[viewSub];
  const items = S.labels.map(([re, name]) => { const o = model.children.find((x) => re.test(x.name)); if (!o) return null;
    const p = proj(partCenter(o)); if (!p) return null;
    return { o, p, name };
  }).filter(Boolean);
  const LW = 272, LH = 68, GAP = 8;
  const byX = [...items].sort((a, b) => a.p[0] - b.p[0]), half = Math.ceil(byX.length / 2);
  byX.forEach((it, i) => { it.side = i < half ? -1 : 1; });
  for (const side of [-1, 1]) {
    const col = items.filter((it) => it.side === side).sort((a, b) => a.p[1] - b.p[1]);
    const need = col.length * (LH + GAP) - GAP, avg = col.reduce((a, it) => a + it.p[1], 0) / Math.max(1, col.length);
    let y = Math.max(56, Math.min(H - need - 10, avg - need / 2));
    for (const it of col) {
      it.ly = y; y += LH + GAP;
      it.lx = side < 0 ? Math.max(10, Math.min(it.p[0] - 90 - LW, W * 0.32 - LW)) : Math.min(W - LW - 10, Math.max(it.p[0] + 90, W * 0.68));
    }
  }
  const key = viewSub + ':' + items.map((it) => it.o.name).join(',');
  if (el._v !== key) {
    el._v = key; el._l = null;
    el.innerHTML = `<svg class="xlines vl" width="${W}" height="${H}"></svg>` + items.map((it) => `<div class="vlab" data-n="${it.o.name}" style="width:${LW}px">${thumbOf(it.o) ? `<img src="${thumbOf(it.o)}">` : `<i>${icon('box', 18, '#0b5ed7')}</i>`}<span>${it.name}</span></div>`).join('');
  }
  const svg = el.querySelector('svg'); svg.setAttribute('width', W); svg.setAttribute('height', H);
  let lines = `<defs><marker id="vah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#0b5ed7"/></marker></defs>`;
  for (const it of items) {
    const node = el.querySelector(`.vlab[data-n="${it.o.name}"]`); if (!node) continue;
    node.style.left = it.lx.toFixed(0) + 'px'; node.style.top = it.ly.toFixed(0) + 'px';
    node.classList.toggle('on', !!(selected && selected.re.test(it.o.name)) || node.dataset.n === (selPart && selPart.name));
    const ax = it.side < 0 ? it.lx + LW : it.lx, ay = it.ly + LH / 2;
    lines += `<path d="M${ax.toFixed(0)},${ay.toFixed(0)} L${it.p[0].toFixed(0)},${it.p[1].toFixed(0)}" marker-end="url(#vah)"/><circle cx="${it.p[0].toFixed(0)}" cy="${it.p[1].toFixed(0)}" r="3"/>`;
  }
  if (svg._o !== lines) { svg.innerHTML = lines; svg._o = lines; }
}

// ---------------- step card ----------------
// Every step card sits at the bottom centre. Red (warning) and green (result) steps only change the card's
// colour and add a chip with the component's name: no arrow and no moving card. (The v9 arrow card projected
// and ray-cast the whole model several times a second, which dropped the frame rate on red/green steps.)
function updateStepArrow() {
  const svg = $('sarrow');
  if (svg && svg._o !== '') { svg.innerHTML = ''; svg._o = ''; }
}

// ---------------- measurements ----------------
let dimSel = -1, human = null, mUnit = 'cm';
const dimOn = { body: true, chamber: true, stove: true, setup: true, person: true };
function buildMeasureUI() {
  left.innerHTML = `<h4>Dimension groups</h4>` + DIM_GROUPS.map((g) => `<label class="dg"><input type="checkbox" data-g="${g.id}" ${dimOn[g.id] ? 'checked' : ''}><span>${g.name}</span><b>${DIMS.filter((d) => d.g === g.id).length}</b></label>`).join('') +
    `<div class="mnote">${icon('info', 14)}<span>Values from <b>Fabrication Dimensions &amp; Component Updates</b> (updated model). Heights are from the ground. The operator figure is 1.65 m to the top of the head (the salakot sits above).</span></div>`;
  left.querySelectorAll('input[data-g]').forEach((el) => el.onchange = () => { dimOn[el.dataset.g] = el.checked; refreshDims(); buildDimList(); });
  buildDimList();
  bot.innerHTML = `<div class="r1" style="height:76px"><div class="btn" id="mAll">${icon('ruler', 15)}Show all</div><div class="btn" id="mFit">${icon('maximize', 15)}Fit whole set-up</div>
    <div class="useg"><span>Units</span>${Object.keys(UNITS).map((u) => `<button class="${u === mUnit ? 'on' : ''}" data-u="${u}">${u}</button>`).join('')}</div><div class="chips"><div>Source: <b>Fabrication doc (Nov 11, 2026)</b></div></div>${RESTORE_BTN}</div>`;
  bindRestore();
  bot.querySelectorAll('.useg button').forEach((b) => b.onclick = () => { userInput(); mUnit = b.dataset.u; bot.querySelectorAll('.useg button').forEach((x) => x.classList.toggle('on', x === b)); buildDimList(); $('tags')._l = null; });
  $('mAll').onclick = () => { Object.keys(dimOn).forEach((k) => dimOn[k] = true); buildMeasureUI(); refreshDims(); };
  $('mFit').onclick = () => { dimSel = -1; refreshDims(); buildDimList(); flyTo = [PRESETS.measure[0].clone(), PRESETS.measure[1].clone()]; };
  ovl.innerHTML = `<div class="badge">${icon('ruler', 15)} Measurements<small>Click a row on the right to fly to it</small></div>`;
  refreshDims();
}
function buildDimList() {
  right.innerHTML = `<div class="ml-head">${icon('ruler', 20, '#0b5ed7')}<div><b>Major dimensions</b><span>Project AGAP · shown in ${({ mm: 'millimetres', cm: 'centimetres', m: 'metres', in: 'inches' })[mUnit]}</span></div></div>` +
    DIM_GROUPS.filter((g) => dimOn[g.id]).map((g) => `<div class="ml-g">${g.name}</div>` + DIMS.map((d, i) => d.g === g.id ? `<div class="ml-row ${i === dimSel ? 'on' : ''}" data-d="${i}"><span>${d.name}</span><b>${fmtDim(d.v, mUnit)}</b></div>` : '').join('')).join('') +
    `<p class="ml-note">* The document lists the whole set-up as 2.56 m, but its own parts add up to 3.60 m (200 + 54 + 96.4 + 10 cm), which matches the model. Please confirm.</p>`;
  right.querySelectorAll('.ml-row').forEach((el) => el.onclick = () => { userInput(); selectDim(+el.dataset.d); });
}
function selectDim(i) {
  dimSel = i; refreshDims(); buildDimList();
  const it = dims.items[i]; if (!it) return;
  const c = it.mid.clone(), L = Math.max(0.6, it.a2.distanceTo(it.b2));
  const dir = V(0.55, 0.45, 0.7).normalize();
  flyTo = [c.clone().addScaledVector(dir, L * 1.5 + 0.8), c];
}
function refreshDims() {
  dims.items.forEach((it, i) => { it.g.visible = dimOn[it.d.g]; it.mat.color.set(i === dimSel ? '#0b5ed7' : '#0a2a66'); it.g.scale.setScalar(1); });
}
function updateDimTags() {
  let h = '';
  dims.items.forEach((it, i) => { if (!it.g.visible) return; h += tagAt(it.mid, fmtDim(it.d.v, mUnit), 'dim' + (i === dimSel ? ' on' : ''), true); });
  const el = $('tags'); if (el._l !== h) { el.innerHTML = h; el._l = h; }
}

// ---------------- HUD / captions ----------------
const fmtH = (h) => { const m = Math.max(0, Math.round(h * 60)); return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`; };
const clock = (h) => { const m = Math.round(((h % 24) + 24) % 24 * 60); let hh = Math.floor(m / 60), mm = m % 60; const ap = hh >= 12 ? 'PM' : 'AM'; hh = hh % 12 || 12; return `${hh}:${String(mm).padStart(2, '0')} ${ap}`; };
let hudLast = '';
function updateWalkUI(s) {
  const sc = SCENARIOS[scIdx], D = duration(sc), b = sc.beats[s.beatIndex];
  if (s.beatIndex !== lastBeat) {
    lastBeat = s.beatIndex;
    left.querySelectorAll('.st').forEach((el, i) => { el.classList.toggle('done', i < s.beatIndex); el.classList.toggle('now', i === s.beatIndex); });
    // keep the current step in view inside the step list only (scrollIntoView would also scroll the whole page on phones)
    const now = left.querySelector('.st.now');
    if (now && left.scrollHeight > left.clientHeight + 2) { const d = now.getBoundingClientRect().top - left.getBoundingClientRect().top; if (d < 40 || d > left.clientHeight - 60) left.scrollTo({ top: left.scrollTop + d - left.clientHeight / 2, behavior: 'smooth' }); }
    stepLk = stepLink(b.title);
    $('cap').className = 'cap k-' + stepLk.k;
    $('cap').innerHTML = `<div class="k">STEP ${s.beatIndex + 1} OF ${sc.beats.length} · ${sc.name.toUpperCase()}</div><div class="t">${b.title}</div>${stepLk.n ? `<div class="cn">${icon('cpu', 13)}${stepLk.n}</div>` : ''}${b.desc ? `<div class="d">${b.desc}</div>` : ''}`;
  }
  const man = !autoCam || performance.now() < manualUntil;
  const badge = man ? `${icon('hand', 15)} Manual camera<small>${autoCam ? 'Auto-camera resumes in a few seconds' : 'Auto-camera is off'}</small>` : `${icon('video', 15)} Auto-camera<small>Following: ${b.title}</small>`;
  const hud = `<div class="${s.temp > 60 ? 'hot' : ''}">${icon('thermometer', 13)}Temp<b>${s.temp.toFixed(1)} °C</b></div><div>${icon('droplets', 13)}Humidity<b>${s.hum.toFixed(0)}%</b></div><div class="bl">${icon('scale', 13)}Weight<b>${Math.abs(s.weight) > 0.05 || s.app.load ? s.weight.toFixed(1) + ' kg' : '—'}</b></div><div>${icon('flame', 13)}Heat source<b>${s.heatSrc}</b></div><div class="${s.grid ? 'gr' : 'rd'}">${icon(s.grid ? 'plug' : 'battery-charging', 13)}Power<b>${s.grid ? 'Grid' : 'Battery ' + s.batt.toFixed(0) + '%'}</b></div>`;
  const key = badge + hud + man;
  if (key !== hudLast) { hudLast = key; $('badge').innerHTML = badge; $('badge').classList.toggle('man', man); $('hud').innerHTML = hud; }
  $('clk').innerHTML = `${fmtH(s.simH)} <small>/ est. ${fmtH(s.totalH)} · ${clock(s.startClock + s.simH)}</small>`;
  $('fill').style.width = (100 * playT / D) + '%'; $('head').style.left = (100 * playT / D) + '%';
  if (playIcon !== playing) { playIcon = playing; $('bPlay').innerHTML = icon(playing ? 'pause' : 'play', 18, '#fff', 2.5); }
  const chips = `<div>Mode: <b>${s.modeName}</b></div><div>Speed: <b>${speed}×</b>${tour ? ' · tour' : ''}</div>`;
  if ($('chips')._l !== chips) { $('chips').innerHTML = chips; $('chips')._l = chips; }
  renderPhone($('scr'), s);
  updateTags(s);
}
function tagAt(p3, html, cls = '') {
  const v = p3.clone().project(camera); if (v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) return '';
  const x = (v.x + 1) / 2 * stage.clientWidth, y = (1 - v.y) / 2 * stage.clientHeight;
  return `<div class="tag3 ${cls}" style="left:${x.toFixed(0)}px;top:${y.toFixed(0)}px">${html}</div>`;
}
function updateTags(s) {
  let h = '';
  const plumeK = Math.min(1, s.steam * s.fans * (0.55 + 0.45 * s.damper) * (1 - 0.35 * s.dry) * 1.6);
  if (plumeK > 0.08) h += tagAt(V(1.6, 1.42, 0.05), `<i>${icon('droplets', 14, '#0b5ed7')}Moist air out</i><b>${s.hum.toFixed(0)}% RH</b><small>damper ${Math.round(s.damper * 100)}% open</small>`, 'hum');
  if (s.fire > 0.3 && /furnace|airport|hopper|ashdoor/.test(s.cam)) h += tagAt(V(2.17, 0.98, 0.5), `<i>${icon('flame', 14, '#c4501a')}Fire burning</i><b>Glow at the brick band</b><small>heats the 7 HX tubes inside</small>`, 'fire');
  const el = $('tags'); if (el._l !== h) { el.innerHTML = h; el._l = h; }
}

// ---------------- idle auto-tour ----------------
const TOUR = [{ tab: 'walk', sc: 0 }, { tab: 'explode', dur: 32 }, { tab: 'measure', dur: 20 }, { tab: 'walk', sc: 1 }, { tab: 'walk', sc: 2 }, { tab: 'walk', sc: 3 }];
function tourStep(i) {
  tour = { i: i % TOUR.length, t0: performance.now() };
  const st = TOUR[tour.i];
  if (st.tab === 'walk') { scIdx = st.sc; playT = 0; playing = true; speed = 2; setTab('walk', true); }
  else if (st.tab === 'measure') setTab('measure', true);
  else { setTab('explode', true); tour.grp = -1; }
  $('tgTour').classList.add('on');
}

// ---------------- main loop ----------------
let prev = performance.now(), simTime = 0;
const SNAP = /snap/.test(location.hash);
const DBGCAM = (new URLSearchParams(location.hash.slice(1)).get('cam') || '').split(',').map(Number).filter((x) => !isNaN(x)); if (DBGCAM.length !== 6) DBGCAM.length = 0;
const DBG = DBGCAM.length ? DBGCAM : null;
let fpsProbe = null;
function loop(now) {
  requestAnimationFrame(loop);
  const raw = Math.max(0, (now - prev) / 1000), dt = Math.min(0.05, raw), pdt = Math.min(0.25, raw); prev = now; simTime += dt;
  if (!ready) return;
  // first run on this PC: if it renders slower than ~22 fps, switch to Low graphics once and say so
  if (fpsProbe && now > fpsProbe.t0) { fpsProbe.n++; const el = now - fpsProbe.t0; if (el > 5000) { if (fpsProbe.n / (el / 1000) < 22 && !lowGfx) { setLow(true, true); toast(`${icon('gauge', 16, '#0b5ed7')}<span><b>Low graphics</b> turned on for smoother playback on this computer. Turn it off with the button at the top.</span>`); } fpsProbe = null; } }
  if (tourOn && !tour && now - lastInput > 60000 && (TAB !== 'walk' || playT >= duration(SCENARIOS[scIdx]) - 0.05)) tourStep(0);
  if (tour) {
    const st = TOUR[tour.i];
    if (st.tab === 'explode') { const ph = Math.min(3, Math.floor((now - tour.t0) / 1000 / (st.dur / 4))); if (ph !== tour.grp) { tour.grp = ph; if (ph === 0) { explodeTarget = 1; setMode('explode'); } else { setMode('view'); enterSub(['cp', 'ch', 'st'][ph - 1]); } } }
    const done = (st.tab === 'walk' && playT >= duration(SCENARIOS[scIdx]) - 0.05) || (st.tab !== 'walk' && (now - tour.t0) / 1000 > st.dur);
    if (done) tourStep(tour.i + 1);
  }
  let goal = null;
  if (TAB === 'walk') {
    const sc = SCENARIOS[scIdx], D = duration(sc);
    if (playing) { playT = Math.min(D, playT + pdt * speed); if (playT >= D) playing = false; }
    const s = evaluate(sc, playT);
    applyState(s, simTime, dt);
    goal = camFor(s.cam, s, simTime);
    updateXray(s, dt);
    updateWalkUI(s);
  } else {
    applyExplode(dt, TAB === 'measure' ? 0 : undefined);
    if (tour && TAB === 'measure') { const a = simTime * 0.12, P = PRESETS[TAB]; goal = [V(P[1].x + Math.cos(a) * 7.2, 3.6, P[1].z + Math.sin(a) * 7.2), P[1]]; }
    if (flyTo) { goal = flyTo; if (camera.position.distanceTo(flyTo[0]) < 0.03 && controls.target.distanceTo(flyTo[1]) < 0.03) flyTo = null; }
  }
  if (DBG) goal = [V(DBGCAM[0], DBGCAM[1], DBGCAM[2]), V(DBGCAM[3], DBGCAM[4], DBGCAM[5])];
  const auto = DBG ? true : TAB === 'walk' ? (autoCam && performance.now() >= manualUntil) : !!(flyTo || tour);
  if (auto && goal) { const k = SNAP ? 1 : 1 - Math.exp(-dt * 2.0); camera.position.lerp(goal[0], k); controls.target.lerp(goal[1], k); }
  viewCamera(dt);
  controls.update();
  if (TAB === 'measure') updateDimTags();
  if (TAB === 'explode') updateExplodeLabels();
  for (const pl of plates) pl.visible = TAB === 'walk';
  if (TAB === 'walk') updateStepArrow();
  renderer.render(scene, camera);
}
if (/debug/.test(location.hash)) window.__agap = { THREE, scene, camera, controls, get playT() { return playT; }, set playT(v) { playT = v; }, pause() { playing = false; }, setTab, loadScenario, selectInfo, selectDim, INFO, get ready() { return ready; }, person: () => person };
