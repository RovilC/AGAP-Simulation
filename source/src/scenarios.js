import { armAngleFor } from './person.js';
// Scenario timelines. Every beat sets absolute state from the state left by the previous beat,
// so any moment of the timeline can be recomputed (scrubbing, jumping, auto-tour).
// App steps drive the real updated AGAP app shown in the phone (see phone.js / appdriver.inline.js).

export const CART_Z = 2.58;
export const DRYER = { x: 0.13, z: 1.75 };
export const FISH_PER_TRAY = 27;
export const FISH_KG = 26.4 / (6 * FISH_PER_TRAY);   // so 6 full trays = 26.4 kg of raw fish
export const HOPPER = { x: 2.23, z: -1.3 };
export const WOODPILE = { x: 1.72, z: -1.62 };
const DUCT = { x: 1.12, z: 0.6 };
// stand beside the hopper (not under it) so the crouch never enters the stove
const AIRPORT = { x: 2.68, z: -0.9 }, AIR_ROT = Math.atan2(2.235 - 2.68, -0.51 + 0.9), ASH = { x: 2.21, z: 1.08 };
const ROUTE_TO_FURNACE = [[0.13, 1.75], [1.6, 1.75], [2.95, 1.3], [2.95, -1.3], [2.23, -1.3]];
const ROUTE_AIR_TO_DRYER = [[2.68, -0.9], [2.95, -0.6], [2.95, 1.3], [1.6, 1.75], [0.13, 1.75]];
const HOP_TO_AIR = [[HOPPER.x, HOPPER.z], [2.6, -1.3], [AIRPORT.x, AIRPORT.z]];
export const trayY = (k) => 0.52 + 0.1 * k;

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const seg = (u, a, b) => ease(clamp((u - a) / (b - a)));
const ramp = (s, key, to, u) => { s[key] = lerp(s[key], to, u); };

export function initState() {
  const trays = [];
  // the 6 trays start EMPTY inside the rack; fish are placed on them one tray at a time after the tare
  for (let k = 0; k < 6; k++) trays.push({ x: 0.13, y: trayY(k), z: 0, rot: 0, fish: 0 });
  // raw fish waiting on the cart rack outside the chamber, one level per chamber tray
  const cartFish = [27, 27, 27, 27, 27, 27];
  return {
    simH: 0, totalH: 4.43, startClock: 7.5, dry: 0, initW: 26.4, target: 17.2, weight: 0,
    temp: 29, hum: 82, batt: 76, grid: true, heat: 0, fans: 0, fire: 0, smoke: 0, steam: 0, damper: 0.15,
    doors: 0, lid: 0, ashDoor: 0, ashPan: 0, airport: 0, sun: 0, flame: 0, logFall: -1, fuel: 0, lcdMsg: null,
    trays, cartFish, person: { x: DRYER.x, z: DRYER.z, rot: Math.PI, anim: 'Idle', animU: undefined, animT: undefined, hold: null },
    app: { load: null, screen: '00', st: { loggedIn: false, connected: false }, tapSel: null, tap: null, tapU: 0, banner: null, notif: null, chip: '', chipWarn: false, modeKey: '', setTemp: 70, prep: null, refuel: false, heatState: 'on', stable: 0 },
    env: 'in', fade: 0, fadeLabel: '', clamp: 0, cap: 0, cam: 'overview', modeName: 'Electric', heatSrc: 'Heaters ×3', powerSrc: 'Grid', xray: null, hide: null,
  };
}

// ---------- movement ----------
function walkPath(s, pts, u, endRot) {
  const segs = []; let total = 0;
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segs.push(d); total += d; }
  let dist = clamp(u) * total, i = 0;
  while (i < segs.length - 1 && dist > segs[i]) { dist -= segs[i]; i++; }
  const t = segs[i] ? dist / segs[i] : 1;
  const a = pts[i], b = pts[i + 1];
  const p = s.person;
  p.x = lerp(a[0], b[0], t); p.z = lerp(a[1], b[1], t);
  p.rot = Math.atan2(b[0] - a[0], b[1] - a[1]);
  p.anim = u < 0.985 ? 'Walk' : 'Idle'; p.animT = clamp(u) * total * 0.94; p.animU = undefined;
  if (u >= 0.98 && endRot !== undefined) { p.rot = endRot; p.anim = 'Idle'; p.animT = undefined; }
}
export function pathLen(pts) { let t = 0; for (let i = 1; i < pts.length; i++) t += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return t; }

function trayCycle(s, k, uu, dir) {
  const u = dir === 'in' ? uu : 1 - uu;
  const p = s.person, T = s.trays[k], y = trayY(k);
  const crouch = clamp((1.44 - y - 0.42) / 0.42);
  const ang = armAngleFor(y + 0.02, crouch);
  p.x = DRYER.x; p.walk = 0; p.hold = null;
  const carried = (rot, pz) => { T.x = p.x + Math.sin(rot) * 0.83; T.z = pz + Math.cos(rot) * 0.83; T.rot = rot + Math.PI; T.y = y; };
  if (u < 0.22) { const v = seg(u, 0, 0.22); p.rot = lerp(Math.PI, 0, v); p.z = DRYER.z; p.crouch = crouch * v; p.arms = v; p.armAngle = ang; T.x = 0.13; T.z = CART_Z; T.rot = Math.PI; T.y = y; }
  else if (u < 0.32) { p.rot = 0; p.z = DRYER.z; p.crouch = crouch; p.arms = 1; p.armAngle = ang; carried(0, p.z); }
  else if (u < 0.58) { const v = seg(u, 0.32, 0.58); p.rot = lerp(0, Math.PI, v); p.z = DRYER.z; p.crouch = crouch; p.arms = 1; p.armAngle = ang; carried(p.rot, p.z); }
  else if (u < 0.92) { const v = seg(u, 0.58, 0.92); p.rot = Math.PI; p.z = lerp(DRYER.z, 1.3, v); p.crouch = crouch; p.arms = 1; p.armAngle = ang; T.x = 0.13; T.y = y; T.rot = 2 * Math.PI; T.z = lerp(DRYER.z - 0.83, 0, v); }
  else { const v = seg(u, 0.92, 1); p.rot = Math.PI; p.z = lerp(1.3, DRYER.z, v); p.crouch = crouch * (1 - v); p.arms = 1 - v; p.armAngle = ang; T.x = 0.13; T.y = y; T.rot = 0; T.z = 0; }
}

// Fill tray k with fish: slide the chamber tray out, turn to the cart rack and take that level's fish,
// turn back and lay them on the tray one by one (fast), then slide the tray back in.
const PULL_Z = 0.62, STAND_Z = 1.55;
function fillCycle(s, k, u) {
  const p = s.person, T = s.trays[k], y = trayY(k), N = FISH_PER_TRAY;
  const crouch = clamp((1.44 - y - 0.42) / 0.42);
  p.x = DRYER.x; p.walk = 0; p.anim = 'Idle'; p.animT = undefined; p.animU = undefined; p.hold = null; p.held = 0;
  T.x = 0.13; T.y = y; T.rot = 0;
  const hands = (yy, zz) => { p.arms = 1; p.holdY = yy; p.holdZ = zz; p.armAngle = armAngleFor(yy, p.crouch); };
  if (u < 0.12) {                       // step in, slide the chamber tray out
    const v = seg(u, 0, 0.12); p.z = lerp(DRYER.z, STAND_Z, v); p.rot = Math.PI; p.crouch = crouch * v; hands(y + 0.03, 0.55);
    T.z = PULL_Z * seg(u, 0.05, 0.12); T.fish = 0; s.cartFish[k] = N;
  } else if (u < 0.24) {                // turn to the cart
    const v = seg(u, 0.12, 0.24); p.z = STAND_Z; p.rot = lerp(Math.PI, 2 * Math.PI, v); p.crouch = crouch; hands(y + 0.05, 0.5);
    T.z = PULL_Z; T.fish = 0; s.cartFish[k] = N;
  } else if (u < 0.36) {                // gather that level's fish into his hands
    const v = (u - 0.24) / 0.12; p.z = STAND_Z; p.rot = 0; p.crouch = crouch; hands(y + 0.05 + 0.03 * Math.sin(v * Math.PI * 4), 0.58);
    T.z = PULL_Z; T.fish = 0; s.cartFish[k] = Math.round(N * (1 - clamp(v * 1.1))); p.held = N - s.cartFish[k];
  } else if (u < 0.46) {                // turn back to the tray, carrying the fish
    const v = seg(u, 0.36, 0.46); p.z = STAND_Z; p.rot = lerp(0, Math.PI, v); p.crouch = crouch; hands(y + 0.1, 0.4);
    T.z = PULL_Z; T.fish = 0; s.cartFish[k] = 0; p.held = N;
  } else if (u < 0.88) {                // lay them on the tray one by one
    const v = (u - 0.46) / 0.42; p.z = STAND_Z; p.rot = Math.PI; p.crouch = crouch;
    T.z = PULL_Z; T.fish = Math.min(N, v * N * 1.04); s.cartFish[k] = 0; p.held = N - Math.floor(T.fish);
    hands(y + 0.08 + 0.04 * Math.abs(Math.sin(v * N * Math.PI)), 0.5);
  } else {                              // slide it back in
    const v = seg(u, 0.88, 1); p.z = STAND_Z; p.rot = Math.PI; p.crouch = crouch; hands(y + 0.03, 0.55);
    T.z = PULL_Z * (1 - v); T.fish = N; s.cartFish[k] = 0;
  }
  return T.fish;
}

// Wood loading: pick a log from the woodpile, carry it to the hopper, drop it in. n logs over u = 0..1.
const PILE_ROT = Math.atan2(WOODPILE.x - HOPPER.x, WOODPILE.z - HOPPER.z);
function loadWood(s, u, n) {
  const p = s.person; p.walk = 0;
  s.lid = seg(u, 0, 0.06) * (1 - seg(u, 0.94, 1));
  const k = Math.min(n - 1, Math.floor(u * n)), v = u * n - k;
  const step = 0.18; // lean toward the pile
  const toward = (f) => { p.x = HOPPER.x + Math.sin(PILE_ROT) * step * f; p.z = HOPPER.z + Math.cos(PILE_ROT) * step * f; };
  if (v < 0.18) { const w = seg(v, 0, 0.18); p.rot = lerp(0, PILE_ROT, w); toward(w); p.arms = 0.3 * w; }
  else if (v < 0.36) { const w = seg(v, 0.18, 0.36); p.rot = PILE_ROT; toward(1); p.crouch = Math.sin(w * Math.PI) * 0.95 + (w > 0.5 ? 0 : 0); p.crouch = w < 0.5 ? w * 2 : 1 - (w - 0.5) * 2 * 0.6;
    p.arms = 1; p.hold = w > 0.45 ? 'log' : null; p.holdY = lerp(0.3, 0.75, clamp((w - 0.45) / 0.55)); p.holdZ = 0.42; p.armAngle = armAngleFor(p.holdY, p.crouch); }
  else if (v < 0.58) { const w = seg(v, 0.36, 0.58); p.rot = lerp(PILE_ROT, 0, w); toward(1 - w); p.crouch = 0.4 * (1 - w); p.arms = 1; p.hold = 'log'; p.holdY = lerp(0.75, 1.0, w); p.holdZ = lerp(0.42, 0.36, w); p.armAngle = armAngleFor(p.holdY, p.crouch); }
  else if (v < 0.76) { const w = seg(v, 0.58, 0.76); p.rot = 0; toward(0); p.arms = 1; p.hold = 'log'; p.holdY = 1.02; p.holdZ = lerp(0.36, 0.6, w); p.armAngle = lerp(armAngleFor(1.0, 0), 1.5, w); }
  else { const w = clamp((v - 0.76) / 0.24); p.rot = 0; toward(0); p.arms = 1 - w * 0.7; p.armAngle = 1.5; p.hold = null; s.logFall = w; }
  s.fuel = Math.min(6, s.fuel0 + k + (v > 0.95 ? 1 : 0));
}

const beat = (title, desc, dur, cam, fn, extra = {}) => ({ title, desc, dur, cam, fn, ...extra });
const tap = (s, id, u, a, b) => { if (u >= a && u <= b) { s.app.tap = id; s.app.tapU = (u - a) / (b - a); } };
// standing straight with the floating phone (clears any crouch / lean / reach left over from loading the trays)
function usePhone(s) { const p = s.person; Object.assign(p, { hold: 'phone', anim: 'Phone_Use', animT: undefined, animU: undefined, crouch: 0, lean: 0, arms: 0, walk: 0 }); }
// keypad entry on a Figma keypad screen: one tap per character, then I-save
function keypad(s, u, value) {
  const n = value.length + 1, i = Math.min(n - 1, Math.floor(u * n)), v = u * n - i;
  if (i < value.length) { tap(s, 'k' + value[i], v, 0.1, 0.8); s.app.kp = value.slice(0, i + (v > 0.55 ? 1 : 0)); }
  else { s.app.kp = value; tap(s, 'save', v, 0.1, 0.85); }
}
// run app screens in order: steps = [[uStart, screen, tapId, tapFrom, tapTo], ...]
function flow(s, u, steps) {
  let cur = steps[0];
  for (const st of steps) if (u >= st[0]) cur = st;
  s.app.screen = cur[1];
  if (cur[2]) tap(s, cur[2], u, cur[3], cur[4]);
}

// ---------- the updated AGAP app (real prototype in the phone) ----------
// seqApp: steps = [[uStart, screen, statePatch, tapSelector, tapFrom, tapTo], ...]; the last step that has started wins.
function seqApp(s, u, steps) {
  let cur = steps[0];
  for (const st of steps) if (u >= st[0]) cur = st;
  s.app.screen = cur[1]; s.app.st = cur[2] || null; s.app.tapSel = null;
  if (cur[3] && u >= cur[4] && u <= cur[5]) { s.app.tapSel = cur[3]; s.app.tapU = (u - cur[4]) / (cur[5] - cur[4]); }
}
// typing on a keypad: one tap per character; returns steps
function typeSteps(u0, u1, screen, chars, mk, keySel) {
  const out = [], n = chars.length, d = (u1 - u0) / n;
  for (let i = 0; i < n; i++) out.push([u0 + i * d, screen, mk(chars.slice(0, i)), keySel(chars[i]), u0 + i * d, u0 + (i + 0.85) * d], [u0 + (i + 0.6) * d, screen, mk(chars.slice(0, i + 1)), keySel(chars[i]), u0 + i * d, u0 + (i + 0.85) * d]);
  return out;
}
const NOT_IN = { loggedIn: false, connected: false };
function bConnect(mode) {
  return beat('Connect the AGAP app', 'Start → log in (Samahan SUBAD + PIN) → find AGAP-001 on Wi-Fi → Ikonekta → Dashboard.', 11, 'shoulder', (s, u) => {
    usePhone(s);
    const L = (x) => Object.assign({}, NOT_IN, x);
    seqApp(s, u, [
      [0, '00', L({}), '[data-act="startApp"]', 0.03, 0.09],
      ...typeSteps(0.1, 0.22, '02', 'SUBAD', (t) => L({ samahanTyped: t }), () => '#samIn'),
      [0.23, '02', L({ samahanTyped: 'SUBAD', samahan: 'SUBAD' }), '[data-act="openPin"]', 0.23, 0.28],
      ...typeSteps(0.29, 0.43, 'L03', '123456', (t) => L({ samahanTyped: 'SUBAD', samahan: 'SUBAD', pin: t }), (c) => `[data-act="pinKey"][data-arg="${c}"]`),
      [0.44, 'L03', L({ samahanTyped: 'SUBAD', samahan: 'SUBAD', pin: '123456' }), '[data-act="pinDone"]', 0.44, 0.48],
      [0.49, 'L01', L({ samahanTyped: 'SUBAD', samahan: 'SUBAD', pin: '123456', remember: true }), '[data-act="doLogin"]', 0.5, 0.54],
      [0.55, 'L06', L({ samahanTyped: 'SUBAD', pin: '123456' })],
      [0.59, 'L08', L({ samahanTyped: 'SUBAD', pin: '123456' })],
      [0.63, '03', { loggedIn: true, connected: false, scanDone: true, selectedMachine: false }, '[data-act="pickMachine"]', 0.65, 0.69],
      [0.7, '03', { loggedIn: true, connected: false, scanDone: true, selectedMachine: true }, '[data-act="connectGo"]', 0.7, 0.74],
      [0.75, 'S02', { loggedIn: true, connected: false, selectedMachine: true }],
      [0.82, '04', { loggedIn: true, connected: true }, '[data-act="toDash"]', 0.86, 0.91],
      [0.92, '05', { loggedIn: true, connected: true }],
    ]);
    s.lcdMsg = ['AGAP-001', mode, u > 0.8 ? 'APP CONNECTED' : 'WAITING FOR APP', u > 0.8 ? 'WI-FI' : ''];
  });
}
function bTare(mode) {
  return beat('Measure the empty trays', 'The 6 empty trays are already in the rack. In the app: + (Bagong Batch) → "Ihanda ang makina" → Sukatin ang tray. The four load cells under the rack weigh the empty trays (2.52 kg) and the app sets that as zero, so from now on only the fish are counted. (Heaters hidden.)', 7, 'tare', (s, u) => {
    seqApp(s, u, [[0, '05', null, '[data-act="navNew"]', 0.05, 0.16], [0.18, 'S11a'], [0.82, 'S11b']]);
    if (u < 0.18) usePhone(s);
    const tared = u > 0.68;
    s.weight = tared ? 2.52 * (1 - seg(u, 0.68, 0.8)) : 2.52 * seg(u, 0.22, 0.5);
    s.app.load = { tray: 0, w: 0, phase: tared ? 'zero' : 'tare' };
    s.lcdMsg = ['MEASURING TRAYS', u < 0.68 ? `TRAYS  ${s.weight.toFixed(2)} kg` : 'TARE  2.52 kg', u > 0.8 ? 'SCALE  0.00 kg' : u > 0.68 ? 'ZEROING...' : 'MEASURING...', mode];
  }, { xray: /^(Door_Leaf|Coil_Cover|Chamber_Door_Jamb)/, hide: /^(Finned_Tubular|Heater_Terminal)/ });
}
function bOpenDoors() {
  return beat('Open the chamber doors', 'The scale reads 0.00 kg with the empty trays inside. The app moves to "Ilagay ang isda" and the operator opens both glass doors.', 2.5, 'personFront', (s, u) => {
    s.doors = seg(u, 0.1, 0.9); s.app.screen = 'S11b'; s.weight = 0; s.app.load = { tray: 0, w: 0, phase: 'zero' };
    s.lcdMsg = ['SCALE  0.00 kg', 'PLACE THE FISH', '', ''];
    const p = s.person; p.rot = Math.PI; p.anim = 'Open_Doors'; p.animU = u;
  });
}
function bLoadTrays() {
  return beat('Place the fish on the trays', 'The raw galunggong wait on the cart rack outside the chamber, one level per tray. Top to bottom: the operator slides a tray out, takes that level\'s fish from the cart, lays them on the tray one by one and slides it back in. The scale and the app count only the fish (the empty trays were zeroed).', 24, 'fill', (s, u) => {
    const per = 1 / 6, i = Math.min(5, Math.floor(u / per)), k = 5 - i;
    for (let q = 0; q < i; q++) { const T = s.trays[5 - q]; T.z = 0; T.fish = FISH_PER_TRAY; s.cartFish[5 - q] = 0; }
    fillCycle(s, k, (u - i * per) / per);
    const n = s.trays.reduce((a, T) => a + Math.floor(T.fish || 0), 0);
    s.weight = n * FISH_KG;
    s.app.screen = 'S11b'; s.app.load = { tray: i + 1, w: s.weight, phase: 'load' };
    s.lcdMsg = ['PLACING FISH', `TRAY ${i + 1} OF 6`, `FISH  ${s.weight.toFixed(1)} kg`, ''];
  });
}
function bCloseDetect(modeLabel, power) {
  return beat('Close doors · initial weight', `Doors closed, the operator taps "Nailagay na". The app reads the initial weight (26.4 kg of fish) and detects the power source by itself (${power}).`, 6, 'shoulder', (s, u) => {
    s.doors = 1 - seg(u, 0, 0.28);
    if (u > 0.28) usePhone(s);
    seqApp(s, u, [[0, 'S11b', null, '[data-act="fishIn"]', 0.32, 0.42], [0.43, 'S11c'], [0.72, 'S11d']]);
    s.weight = 26.4; s.app.modeKey = modeLabel; s.app.load = u < 0.43 ? { tray: 6, w: 26.4, phase: 'done' } : null;
    s.lcdMsg = ['MODE: ' + modeLabel.toUpperCase(), `INIT WT  26.4 kg`, u > 0.72 ? 'READY' : 'WEIGHING...', ''];
  });
}
function bNewBatch(target, temp, liveScreen) {
  return beat('Create the batch in the app', 'Magpatuloy → Bagong Batch: choose Galunggong, key in the target weight and the temperature, Susunod → check the summary → KUMPIRMA.', 14, 'shoulder', (s, u) => {
    usePhone(s);
    const F = (x) => ({ form: Object.assign({ fish: 'Galunggong', target: 17.2, temp: temp }, x) });
    const T = String(target), C = String(temp);
    seqApp(s, u, [
      [0, 'S11d', null, '[data-act="prepDone"]', 0.01, 0.06],
      [0.07, '11', F({}), '[data-act="pickFish"][data-arg="Galunggong"]', 0.08, 0.13],
      [0.14, '11', F({}), '[data-act="editField"][data-arg="target"]', 0.15, 0.19],
      ...typeSteps(0.2, 0.36, 'KPT', T, (t) => Object.assign(F({}), { kp: { field: 'target', val: t, from: '11' } }), (c) => `[data-act="kpKey"][data-arg="${c}"]`),
      [0.37, 'KPT', Object.assign(F({}), { kp: { field: 'target', val: T, from: '11' } }), '[data-act="kpSave"]', 0.37, 0.41],
      [0.42, '11', F({ target }), '[data-act="editField"][data-arg="temp"]', 0.43, 0.47],
      ...typeSteps(0.48, 0.58, 'KPI', C, (t) => Object.assign(F({ target }), { kp: { field: 'temp', val: t, from: '11' } }), (c) => `[data-act="kpKey"][data-arg="${c}"]`),
      [0.59, 'KPI', Object.assign(F({ target }), { kp: { field: 'temp', val: C, from: '11' } }), '[data-act="kpSave"]', 0.59, 0.63],
      [0.64, '11', F({ target, temp }), '[data-act="formNext"]', 0.66, 0.71],
      [0.72, 'S09', F({ target, temp }), '[data-act="confirmStart"]', 0.8, 0.86],
      [0.87, 'ST_KINUKUHA', F({ target, temp })],
      [0.96, liveScreen, null],
    ]);
    s.target = target; s.app.setTemp = temp;
    if (u > 0.87) s.lcdMsg = null; // batch confirmed: the touchscreen shows the live dashboard
  });
}
// target reached → (Kuryente) Paglamig / (Biomass) Tapos na, with the app's own notification
function doneNotif(s, u) {
  const bio = s.app.modeKey !== 'Electric';
  s.app.screen = bio ? 'tapos_bio' : 'paglamig';
  s.app.notif = u < 0.9 ? { id: 'done', icon: 'circle-check', tone: 'good', title: 'Tuyo na ang isda!', desc: 'Naabot ang target na 17.2 kg. Palamigin muna bago alisin.' } : null;
}
// batch complete: save to Rekord
function appComplete(s, u) {
  const bio = s.app.modeKey !== 'Electric';
  s.app.screen = u < 0.35 ? (bio ? 'tapos_bio' : 'tuyo') : 'tahanan'; s.app.tapSel = null;
  s.lcdMsg = ['BATCH SAVED', '26.4 kg → 17.2 kg', 'READY FOR THE NEXT BATCH', ''];
  if (u < 0.35 && u > 0.08) { s.app.tapSel = '[data-act="saveDone"]'; s.app.tapU = (u - 0.08) / 0.25; }
}
function bUnload(extra) {
  return beat('Unload the dried fish', 'After cooling, the operator opens the doors and moves the trays back onto the cart.', 15, 'loadSide', (s, u) => {
    s.fans = 1 - seg(u, 0, 0.1); s.doors = seg(u, 0, 0.08); s.steam = 0;
    const uu = clamp((u - 0.08) / 0.92); const per = 1 / 6; const k = Math.min(5, Math.floor(uu / per));
    for (let j = 0; j < k; j++) { const T = s.trays[j]; T.x = 0.13; T.z = CART_Z; T.rot = Math.PI; T.y = trayY(j); }
    if (u > 0.08) trayCycle(s, k, (uu - k * per) / per, 'out');
    s.app.screen = s.app.modeKey !== 'Electric' ? 'tapos_bio' : 'tuyo';
    s.lcdMsg = ['UNLOADING', 'DRIED FISH 17.2 kg', 'FANS OFF · DOORS OPEN', ''];
    extra && extra(s, u);
  });
}
const X_FURNACE = /^(Heater_Brick_Masonry|Front_Plaster|Front_Brick|Heater_Arched_Roof|Front_Angle|Heater_Back_Panel|Heater_Plastered_Baffle|Front_Ash_Door|Front_Tube|Heater_Angle_Iron)/;
const X_HOPPER = /^(Hopper_Wedge|Heater_Arched_Roof|Heater_Brick_Masonry|Heater_Back_Panel|Heater_Plastered_Baffle)/;

// ---------- ELECTRIC ----------
function electric() {
  const H = 4.433;
  return {
    id: 'electric', name: 'Electrical drying', short: 'Electric', totalH: H, startClock: 7.5,
    init(s) { s.totalH = H; s.startClock = 7.5; s.modeName = 'Electric'; s.heatSrc = 'Heaters ×3'; s.powerSrc = 'Grid'; s.app.modeKey = 'Electric'; },
    beats: [
      beat('Electrical drying', 'Grid power runs three 1.5 kW finned tubular heaters at about 70 °C. Expected time for 26.4 kg of galunggong: about 4 h 26 min.', 4, 'overview', (s) => {}),
      beat('Plug in and switch on', 'The 7-inch touchscreen lights up and the Raspberry Pi starts its Wi-Fi link.', 3.5, 'panel', (s, u) => { s.grid = true; s.lcdMsg = ['AGAP-001', 'STARTING...', '', '']; }),
      bConnect('GRID POWER'),
      bTare('ELECTRIC'), bOpenDoors(), bLoadTrays(), bCloseDetect('Electric', 'grid power present'), bNewBatch(17.2, 70, 'mon_k'),
      beat('Heaters switch on', 'Each heater has its own solid-state relay. The chamber climbs to 70 °C. (Coil cover and doors shown see-through; load cells hidden.)', 6, 'heaters', (s, u) => {
        s.app.screen = 'mon_k'; s.app.chip = 'Umiinit'; ramp(s, 'heat', 1, seg(u, 0, 0.5)); s.temp = lerp(29, 70, seg(u, 0.2, 1)); s.simH = lerp(0, 0.35, u);
      }, { xray: /^(Door_Leaf|Coil_Cover|Chamber_Door_Jamb)/, hide: /^(Load_Cell|Cable_LoadCell)/ }),
      beat('Fans move the hot air', 'The three 12 V fans (two roof fans and the suction fan) push heated air across every tray and out through the exhaust. (Roof shown see-through.)', 5, 'roofFans', (s, u) => {
        s.app.screen = 'mon_k'; s.fans = seg(u, 0, 0.3); s.simH = lerp(0.35, 0.5, u); s.app.chip = 'Nagpapatuyo'; s.steam = seg(u, 0.3, 1);
      }, { xray: /^(Chamber_Metal_Roof|Chamber_Roof_Frame|Chamber_Glass_Roof)/ }),
      beat('Fish drying (time-lapse)', 'Watch the fish turn from silver to golden as water leaves them. Weight falls, humidity falls, and moisture is vented out.', 22, 'fishTop', (s, u) => {
        s.app.screen = 'mon_k'; s.simH = lerp(0.5, 3.95, u); s.dry = lerp(0, 0.9, u); s.steam = 1 - 0.5 * u; s.hum = lerp(80, 41, u);
        s.weight = lerp(26.4, 18.1, Math.pow(u, 0.8)); s.damper = lerp(0.3, 0.55, u);
      }),
      beat('Moist air out of the exhaust', 'The SHT31 reads the humidity, and the servo damper opens wider to let the moist air out. The K-type thermocouples (MAX31855) hold 70 °C.', 6, 'exhaust', (s, u) => {
        s.app.screen = 'mon_k'; s.simH = lerp(3.95, 4.1, u); s.dry = lerp(0.9, 0.95, u); s.weight = lerp(18.1, 17.5, u); s.hum = lerp(41, 37, u); s.damper = lerp(0.55, 0.9, seg(u, 0, 0.4)); s.steam = 0.55;
      }),
      beat('Endpoint check: weight stable 30 min', 'AGAP stops only when the weight is at or below target and has changed by less than a set amount over 30 minutes.', 5, 'fishTop2', (s, u) => {
        s.app.screen = 'mon_k'; s.simH = lerp(4.1, H, u); s.dry = lerp(0.95, 1, u); s.weight = lerp(17.5, 17.2, u); s.app.stable = u; s.app.chip = 'Sinusuri'; s.steam = 0.4 * (1 - u);
      }),
      beat('Target weight reached', 'The app shows "Tuyo na ang isda!" and the touchscreen shows DONE. The heaters switch off.', 6, 'shoulder', (s, u) => {
        usePhone(s); doneNotif(s, u);
        ramp(s, 'heat', 0, seg(u, 0.1, 0.6)); s.lcdMsg = ['** DRYING DONE **', 'WT 17.2 / TGT 17.2', 'TIME 4h26m', ''];
      }),
      beat('Cooling down', 'The app shows "Palamigin muna": the fans keep running until the chamber is safe to handle.', 4, 'overview2', (s, u) => {
        s.app.screen = 'paglamig'; s.temp = lerp(70, 41, u); s.simH = H + 0.2 * u; s.lcdMsg = ['COOLING...', `TEMP ${s.temp.toFixed(0)} °C`, 'SAFE TO OPEN SOON', ''];
      }),
      bUnload(),
      beat('Batch complete', 'Saved to Rekord: 26.4 → 17.2 kg in 4 h 26 min on grid power.', 4, 'overview', (s, u) => appComplete(s, u)),
    ],
  };
}

// ---------- BIOMASS ----------
function biomass() {
  const H = 8;
  const toF = pathLen(ROUTE_TO_FURNACE);
  return {
    id: 'biomass', name: 'Alternative · Biomass', short: 'Biomass', totalH: H, startClock: 6.5,
    init(s) { s.totalH = H; s.startClock = 6.5; s.modeName = 'Biomass'; s.heatSrc = 'Biomass furnace'; s.powerSrc = 'Battery / DC'; s.grid = false; s.batt = 92; s.app.modeKey = 'Biomass'; },
    beats: [
      beat('Alternative drying: biomass', 'No grid power. Wood burns in the brick furnace; clean hot air reaches the fish through the sealed heat-exchanger tubes. Electronics run on battery. Estimated time: about 8 h.', 4, 'overview', (s) => {}),
      beat('Walk to the woodpile and hopper', 'Biomass needs the operator: fuel loading, ignition and air control are manual.', toF / 1.1, 'person', (s, u) => walkPath(s, ROUTE_TO_FURNACE, u, 0)),
      beat('Load wood into the hopper', 'Pick up a log from the woodpile, lift it over the hopper and drop it in; it slides down onto the inclined grate inside.', 10, 'hopper', (s, u) => { s.fuel0 = 0; loadWood(s, u, 3); }),
      beat('Ignite at the primary air port', 'The operator lights the fuel and opens the air port. The fire builds up and smoke leaves through the chimney.', 7, 'airport', (s, u) => {
        const p = s.person; s.fuel = 3;
        if (u < 0.25) walkPath(s, HOP_TO_AIR, seg(u, 0, 0.25), AIR_ROT); else { p.x = AIRPORT.x; p.z = AIRPORT.z; p.rot = AIR_ROT; p.anim = 'Crouch_Ignite'; p.animT = undefined; p.hold = u < 0.7 ? 'lighter' : null; }
        s.flame = u > 0.42 && u < 0.7 ? 1 : 0; s.fire = seg(u, 0.5, 1) * 0.8; s.smoke = seg(u, 0.55, 1); s.airport = seg(u, 0.75, 0.95);
      }),
      beat('Fire builds up', 'The fire glows through the brick window band; inside, it heats the heat-exchanger tubes. Smoke goes up the chimney, never into the chamber.', 4, 'furnace', (s, u) => {
        const p = s.person; p.x = AIRPORT.x; p.z = AIRPORT.z; p.rot = AIR_ROT; s.fuel = 3; s.fire = lerp(0.8, 1, u); s.smoke = 1; s.airport = 1; s.temp = lerp(29, 36, u);
      }),
      beat('Back to the dryer', 'Electronics run on battery (DC mode); the heaters stay off.', 6, 'person', (s, u) => { walkPath(s, ROUTE_AIR_TO_DRYER, u, Math.PI); s.temp = lerp(36, 52, u); s.fuel = 3; s.fire = 1; s.smoke = 1; s.lcdMsg = ['AGAP-001  BATT 92%', 'NO GRID - DC MODE', '', '']; }),
      bConnect('DC MODE - BATT 92%'),
      bTare('BIOMASS'), bOpenDoors(), bLoadTrays(), bCloseDetect('Biomass', 'no grid; furnace hot'), bNewBatch(17.2, 78, 'mon_b'),
      beat('Hot air from the furnace', 'The suction fan pulls air through the heat-exchanger tubes; smoke never touches the fish. The chamber reaches about 78 °C.', 6, 'furnace', (s, u) => {
        s.app.screen = 'mon_b'; s.app.chip = 'Umiinit'; s.fans = seg(u, 0, 0.3); s.temp = lerp(52, 78, u); s.simH = lerp(0, 0.5, u); s.steam = seg(u, 0.4, 1);
      }),
      beat('Drying (time-lapse)', 'Fish dry while the fire slowly burns down.', 12, 'fishTop', (s, u) => {
        s.app.screen = 'mon_b'; s.app.chip = 'Nagpapatuyo'; s.simH = lerp(0.5, 2.6, u); s.dry = lerp(0, 0.32, u); s.weight = lerp(26.4, 23.3, u); s.hum = lerp(80, 66, u); s.steam = 1;
        s.fire = lerp(1, 0.45, seg(u, 0.4, 1)); s.temp = lerp(78, 71.5, seg(u, 0.5, 1)); s.batt = lerp(92, 84, u); s.fuel = lerp(3, 1, u);
      }),
      beat('Alert: temperature dropping', 'The app warns that the temperature fell below the set range and shows the tip: add fuel, adjust the air.', 4, 'shoulder', (s, u) => {
        usePhone(s); s.app.screen = 'mon_b'; s.simH = lerp(2.6, 2.65, u); s.temp = 71.2; s.app.chip = 'Bumababa ang init'; s.app.chipWarn = true;
        s.lcdMsg = ['! TEMPERATURE DROPPING', 'CHAMBER 71.2 °C', 'ADD FUEL · ADJUST THE AIR PORT', ''];
        s.app.notif = u < 0.85 ? { id: 'drop1', icon: 'thermometer', tone: 'warning', title: 'Bumaba ang init', desc: 'Magdagdag ng panggatong at ayusin ang hangin ng apoy.' } : null; tap(s, 'banner', u, 0.6, 0.85);
      }),
      beat('Refuel #1', 'The operator walks to the woodpile and loads two more logs. The fire recovers.', 13, 'person', (s, u) => {
        s.app.screen = 'mon_b'; s.app.chip = 'Bumababa ang init'; s.app.chipWarn = u < 0.7; s.app.refuel = u > 0.98;
        s.lcdMsg = u < 0.7 ? ['! TEMPERATURE DROPPING', 'CHAMBER 71.2 °C', 'ADD FUEL · ADJUST THE AIR PORT', ''] : null;
        if (u > 0.9) { usePhone(s); s.app.tapSel = '[data-act="refuel"]'; s.app.tapU = (u - 0.9) / 0.1; }
        if (u < 0.4) walkPath(s, ROUTE_TO_FURNACE, seg(u, 0, 0.4), 0); else { s.fuel0 = 1; loadWood(s, seg(u, 0.4, 1), 2); }
        s.fire = lerp(0.45, 1, seg(u, 0.7, 1)); s.temp = lerp(71.2, 77, seg(u, 0.75, 1)); s.simH = lerp(2.65, 2.8, u);
      }),
      beat('Drying continues (time-lapse)', '', 12, 'fishTop2', (s, u) => {
        s.app.screen = 'mon_b'; s.app.chip = 'Nagpapatuyo'; s.simH = lerp(2.8, 5.4, u); s.dry = lerp(0.32, 0.68, u); s.weight = lerp(23.3, 19.6, u); s.hum = lerp(66, 49, u); s.steam = 0.8;
        s.fire = lerp(1, 0.45, seg(u, 0.4, 1)); s.temp = lerp(78, 71.5, seg(u, 0.5, 1)); s.batt = lerp(84, 71, u); s.fuel = lerp(3, 1, u);
      }),
      beat('Refuel #2', 'Same alert, same routine. The app logs each refuel.', 9, 'hopper', (s, u) => {
        s.app.screen = 'mon_b'; s.app.chip = 'Bumababa ang init'; s.app.chipWarn = u < 0.7; usePhone(s);
        s.app.notif = u < 0.2 ? { id: 'drop2', icon: 'thermometer', tone: 'warning', title: 'Bumaba ang init', desc: 'Magdagdag ng panggatong at ayusin ang hangin ng apoy.' } : null; tap(s, 'banner', u, 0.08, 0.2);
        if (u >= 0.22) { s.person.hold = null; s.fuel0 = 1; loadWood(s, seg(u, 0.22, 1), 2); }
        s.fire = lerp(0.45, 1, seg(u, 0.7, 1)); s.temp = lerp(71.5, 78, seg(u, 0.75, 1)); s.simH = lerp(5.4, 5.55, u);
      }),
      beat('Adjust the air port', 'Opening or closing the primary air port controls how hot the fire burns.', 5, 'airport', (s, u) => {
        s.app.screen = 'mon_b'; s.app.chip = 'Nagpapatuyo'; s.fuel = 3;
        if (u < 0.35) walkPath(s, HOP_TO_AIR, seg(u, 0, 0.35), AIR_ROT); else { const p = s.person; p.x = AIRPORT.x; p.z = AIRPORT.z; p.rot = AIR_ROT; p.anim = u < 0.9 ? 'Turn_Knob' : 'Idle'; p.animT = undefined; }
        s.airport = lerp(1, 0.6, seg(u, 0.5, 0.85)); s.simH = lerp(5.55, 5.6, u);
      }),
      beat('Final drying (time-lapse)', '', 12, 'fishTop', (s, u) => {
        s.app.screen = 'mon_b'; walkPath(s, ROUTE_AIR_TO_DRYER, seg(u, 0, 0.5), Math.PI);
        s.simH = lerp(5.6, 7.6, u); s.dry = lerp(0.68, 0.96, u); s.weight = lerp(19.6, 17.45, u); s.hum = lerp(49, 38, u); s.steam = 0.5; s.batt = lerp(71, 62, u); s.damper = 0.7; s.fuel = lerp(3, 1, u);
      }),
      beat('Endpoint check: weight stable 30 min', '', 5, 'exhaust', (s, u) => { s.app.screen = 'mon_b'; s.simH = lerp(7.6, H, u); s.dry = lerp(0.96, 1, u); s.weight = lerp(17.45, 17.2, u); s.app.stable = u; s.app.chip = 'Sinusuri'; s.fire = lerp(1, 0.5, u); s.steam = 0.35; }),
      beat('Target weight reached', 'The app shows "Tuyo na ang isda!" (Tapos na • Biomass). Stop adding fuel and let the fire burn out.', 6, 'shoulder', (s, u) => {
        usePhone(s); doneNotif(s, u);
        s.fire = lerp(0.5, 0.15, u); s.smoke = lerp(1, 0.3, u); s.lcdMsg = ['** DRYING DONE **', 'WT 17.2 / TGT 17.2', 'TIME 8h00m', 'BATT ' + s.batt.toFixed(0) + '%'];
      }),
      bUnload((s, u) => { s.fire = 0.1 * (1 - u); s.smoke = 0.3 * (1 - u); s.temp = lerp(70, 40, u); s.fuel = 0; }),
      beat('Collect the ash', 'Once the furnace has cooled, the ash pan is pulled out from behind the front ash door and emptied.', 9, 'ashdoor', (s, u) => {
        s.doors = 1 - seg(u, 0, 0.1); s.fire = 0; s.smoke = 0; s.app.screen = 'tapos_bio';
        const p = s.person;
        if (u < 0.45) walkPath(s, [[0.13, 1.75], [1.6, 1.75], [ASH.x, ASH.z]], seg(u, 0, 0.45), Math.PI);
        // stand a little to the side of the ash door and step back as the pan slides out (it never reaches the feet)
        else { p.x = ASH.x - 0.16; p.z = ASH.z + 0.06 + 0.42 * seg(u, 0.68, 0.95); p.rot = Math.PI; p.anim = 'Pull_Ashpan'; p.animU = seg(u, 0.45, 0.95); }
        s.ashDoor = seg(u, 0.55, 0.68); s.ashPan = seg(u, 0.7, 0.95);
      }),
      beat('Batch complete', 'Saved to Rekord: 26.4 → 17.2 kg in 8 h on biomass, 2 refuels.', 4, 'overview', (s, u) => appComplete(s, u)),
    ],
  };
}

// ---------- SOLAR ----------
function solar() {
  const H = 9;
  return {
    id: 'solar', name: 'Alternative · Solar', short: 'Solar', totalH: H, startClock: 7,
    init(s) { s.outAfter = 3; s.totalH = H; s.startClock = 7; s.modeName = 'Solar'; s.heatSrc = 'Sun through glass roof'; s.powerSrc = 'Battery + 150 W panel'; s.grid = false; s.batt = 70; s.sun = 0.4; s.app.modeKey = 'Solar'; },
    beats: [
      beat('Alternative drying: solar', 'No grid power and no furnace: the dryer is unhooked from the stove and moved into the open. Same heat source as traditional sun-drying, but the fish stay enclosed under tempered glass, away from rain, dust and flies. The 150 W panel charges the battery for the fans and sensors. Time depends on the weather; this is a sunny-day estimate.', 5, 'solar', (s) => {}),
      beat('Disconnect the furnace duct', 'Solar drying needs no furnace. The operator releases the V-band quick-release clamp between the suction-fan stub and the furnace duct, then slides the duct collar apart.', 7, 'duct', (s, u) => {
        const p = s.person;
        if (u < 0.3) walkPath(s, [[DRYER.x, DRYER.z], [1.25, 1.75], [DUCT.x, DUCT.z]], seg(u, 0, 0.3), Math.PI);
        else { p.x = DUCT.x; p.z = DUCT.z; p.rot = Math.PI; p.anim = 'Unclamp'; p.animU = seg(u, 0.3, 1); }
        s.clamp = seg(u, 0.4, 0.9);
      }),
      beat('Cap the fan inlet', 'A cap goes on the stub flange so the suction fan only moves chamber air. The furnace stays in the shed.', 4, 'duct', (s, u) => {
        const p = s.person; p.x = DUCT.x; p.z = DUCT.z; p.rot = Math.PI; p.anim = 'Unclamp'; p.animU = 1 - 0.5 * Math.sin(u * Math.PI); s.clamp = 1; s.cap = seg(u, 0.15, 0.8);
      }),
      beat('Move the dryer outside', 'The dryer rolls out on its casters into full sun. Drying continues outdoors.', 3.5, 'solar', (s, u) => {
        s.clamp = 1; s.cap = 1; s.fade = u < 0.5 ? seg(u, 0, 0.4) : 1 - seg(u, 0.6, 1); s.fadeLabel = 'Moved outside';
        s.env = u < 0.5 ? 'in' : 'out'; s.sun = u < 0.5 ? 0.4 : 0.55;
        // outside, the operator starts again in front of the dryer (not at the duct side where he was in the shed)
        if (u >= 0.5) Object.assign(s.person, { x: DRYER.x, z: DRYER.z, rot: Math.PI, anim: 'Idle', animU: undefined, animT: undefined, hold: null, crouch: 0, lean: 0, arms: 0, walk: 0 });
      }),
      beat('Electronics on battery', 'Battery/DC mode: the heaters are off; the sensors, Raspberry Pi, touchscreen and fans run from the battery, charged by the 150 W panel.', 4, 'panel', (s, u) => { s.sun = lerp(0.4, 0.6, u); s.lcdMsg = ['AGAP-001  BATT 70%', 'NO GRID - DC MODE', 'SOLAR CHARGING', '']; }),
      bConnect('SOLAR CHARGING'),
      bTare('SOLAR'), bOpenDoors(), bLoadTrays(), bCloseDetect('Solar', 'no grid, no furnace heat'), bNewBatch(17.2, 50, 'mon_b'),
      beat('Sunlight heats the chamber', 'Sunlight through the glass roof warms the chamber to about 45–55 °C. The fans spread the heat.', 6, 'fishTop', (s, u) => {
        s.app.screen = 'mon_b'; s.app.chip = 'Nagpapatuyo'; s.fans = seg(u, 0, 0.4); s.sun = lerp(0.6, 0.85, u); s.temp = lerp(31, 46, u); s.simH = lerp(0, 1, u); s.steam = seg(u, 0.3, 1);
      }),
      beat('Drying through the day (time-lapse)', 'The sun moves across the sky while the fish dry; the panel keeps the battery charged.', 22, 'solarWide', (s, u) => {
        s.app.screen = 'mon_b'; s.simH = lerp(1, 8.4, u); s.sun = 0.85 + 0.15 * Math.sin(Math.PI * u); s.temp = 46 + 8 * Math.sin(Math.PI * u); s.dry = lerp(0, 0.95, u);
        s.weight = lerp(26.4, 17.6, Math.pow(u, 0.85)); s.hum = lerp(80, 40, u); s.steam = 0.8; s.batt = lerp(70, 88, u); s.damper = 0.5;
      }),
      beat('Moist air out of the exhaust', '', 5, 'exhaust', (s, u) => { s.app.screen = 'mon_b'; s.simH = lerp(8.4, 8.6, u); s.steam = 0.6; s.damper = 0.8; }),
      beat('Endpoint check: weight stable 30 min', '', 5, 'fishTop2', (s, u) => { s.app.screen = 'mon_b'; s.simH = lerp(8.6, H, u); s.dry = lerp(0.95, 1, u); s.weight = lerp(17.6, 17.2, u); s.app.stable = u; s.app.chip = 'Sinusuri'; s.sun = lerp(0.85, 0.6, u); }),
      beat('Target weight reached', '', 6, 'shoulder', (s, u) => {
        usePhone(s); doneNotif(s, u); s.lcdMsg = ['** DRYING DONE **', 'WT 17.2 / TGT 17.2', 'TIME 9h00m', 'BATT 88%'];
      }),
      bUnload((s) => { s.sun = 0.5; }),
    ],
  };
}

// ---------- BROWNOUT DRILL ----------
function brownout() {
  return {
    id: 'brownout', name: 'Brownout → Biomass', short: 'Brownout', totalH: 4.9, startClock: 9,
    init(s) {
      s.totalH = 4.9; s.startClock = 9; s.modeName = 'Electric'; s.heatSrc = 'Heaters ×3'; s.powerSrc = 'Grid';
      s.trays.forEach((T, k) => { T.z = 0; T.rot = 0; T.y = trayY(k); T.fish = FISH_PER_TRAY; }); s.cartFish = [0, 0, 0, 0, 0, 0];
      Object.assign(s, { simH: 1.3, dry: 0.28, weight: 23.8, temp: 70, hum: 68, heat: 1, fans: 1, steam: 1 });
      Object.assign(s.app, { screen: 'mon_k', chip: 'Nagpapatuyo', modeKey: 'Electric', form: { target: '17.2', temp: '70' }, setTemp: 70 });
    },
    beats: [
      beat('Brownout drill', 'A batch is drying on grid power. What happens when the electricity cuts out mid-batch?', 4, 'overview', (s) => {}),
      beat('Drying on grid power', '', 5, 'heaters', (s, u) => { s.simH = lerp(1.3, 1.6, u); s.dry = lerp(0.28, 0.33, u); s.weight = lerp(23.8, 23.3, u); }, { xray: /^(Door_Leaf|Coil_Cover|Chamber_Door_Jamb)/, hide: /^(Load_Cell|Cable_LoadCell)/ }),
      beat('Power cut!', 'Grid power is lost. The heaters go cold. The LiFePO4 battery is always connected to the low-voltage bus, so the Raspberry Pi, touchscreen, sensors and fans keep running without a break.', 5, 'screen', (s, u) => {
        s.grid = u < 0.15; s.heat = 1 - seg(u, 0.1, 0.5); s.powerSrc = u < 0.2 ? 'Grid' : 'Battery / DC'; s.heatSrc = u < 0.2 ? 'Heaters ×3' : 'None';
        s.lcdMsg = u < 0.15 ? null : ['!! AC POWER LOST !!', 'ON BATTERY', 'HEATERS OFF', 'BATT 76%']; s.temp = lerp(70, 64, u);
        s.app.screen = u < 0.35 ? 'mon_k' : 'nawalan'; s.app.heatState = u < 0.15 ? 'on' : 'paused';
        s.app.notif = u > 0.15 && u < 0.35 ? { id: 'cut', icon: 'unplug', tone: 'critical', title: 'Nagbago ang Pinagkukunan ng Kuryente', desc: 'Nawalan ng kuryente. Huminto ang pag-init; baterya ang gamit sa pagsubaybay. Kailangan ng inyong pasya.' } : null;
        tap(s, 'banner', u, 0.24, 0.34);
      }, { xray: /^Operator/ }),
      beat('App: "Nawalan ng Kuryente"', 'The weight and temperature stay visible. The operator asks "Ano ang susunod?" and chooses to keep drying with biomass.', 7, 'mains', (s, u) => {
        usePhone(s); s.temp = lerp(64, 60, u); s.app.heatState = 'paused';
        // acknowledged in the app ("Ano ang susunod?"): the touchscreen stops flashing and keeps an amber notice
        s.lcdMsg = u < 0.3 ? ['!! AC POWER LOST !!', 'ON BATTERY', 'HEATERS OFF', 'BATT 76%'] : ['! AC POWER LOST', 'ON BATTERY · HEATERS OFF', u < 0.88 ? 'CONTINUE WITH BIOMASS?' : 'BIOMASS: YES', ''];
        flow(s, u, [[0, 'nawalan', 'next', 0.15, 0.35], [0.38, 'pagpili', 'yes', 0.68, 0.88], [0.92, 'ihanda_bio']]);
      }, { xray: /^(Front_Panel|Operator)/ }),
      beat('App: prepare the biomass furnace', 'The app does not assume the furnace is ready: prepare the fuel, light the fire, attach the furnace, then tap HANDA NA.', 3, 'shoulder', (s, u) => { usePhone(s); s.app.screen = 'ihanda_bio'; s.app.heatState = 'paused'; s.app.prep = [false, false, false]; s.lcdMsg = ['PREPARE THE BIOMASS FURNACE', 'FUEL · FIRE · ATTACH THE FURNACE', 'THEN TAP HANDA NA', '']; }),
      beat('Load wood', 'Walk to the woodpile and load the hopper.', 4 + 7, 'person', (s, u) => {
        s.app.screen = 'ihanda_bio'; s.temp = lerp(60, 55, u); s.app.heatState = 'paused'; s.app.prep = [u > 0.97, false, false];
        s.lcdMsg = ['PREPARE THE BIOMASS FURNACE', u > 0.97 ? '✓ FUEL LOADED' : 'LOAD THE FUEL', 'THEN TAP HANDA NA', ''];
        if (u < 0.4) walkPath(s, ROUTE_TO_FURNACE, seg(u, 0, 0.4), 0); else { s.fuel0 = 0; loadWood(s, seg(u, 0.4, 1), 2); }
      }),
      beat('Ignite', '', 6, 'airport', (s, u) => {
        const p = s.person; s.app.screen = 'ihanda_bio'; s.fuel = 2; s.app.heatState = 'paused'; s.app.prep = [true, u > 0.97, false];
        s.lcdMsg = ['PREPARE THE BIOMASS FURNACE', '✓ FUEL LOADED', u > 0.97 ? '✓ FIRE LIT' : 'LIGHT THE FIRE', ''];
        if (u < 0.2) walkPath(s, HOP_TO_AIR, seg(u, 0, 0.2), AIR_ROT); else { p.x = AIRPORT.x; p.z = AIRPORT.z; p.rot = AIR_ROT; p.anim = 'Crouch_Ignite'; p.animT = undefined; p.hold = u < 0.65 ? 'lighter' : null; }
        s.flame = u > 0.38 && u < 0.65 ? 1 : 0; s.fire = seg(u, 0.45, 1); s.smoke = seg(u, 0.5, 1); s.airport = seg(u, 0.7, 0.9);
      }),
      beat('Confirm in the app: HANDA NA', '', 3, 'shoulder', (s, u) => {
        const p = s.person; p.x = AIRPORT.x; p.z = AIRPORT.z; p.rot = AIR_ROT; usePhone(s); s.fuel = 2; s.fire = 1; s.smoke = 1; s.airport = 1;
        flow(s, u, [[0, 'ihanda_bio', 'tick3', 0.05, 0.25], [0.3, 'ihanda_bio', 'ready', 0.45, 0.75], [0.8, 'mon_b']]); s.app.prep = [true, true, u > 0.2];
        s.app.heatState = u < 0.8 ? 'paused' : 'on'; if (u >= 0.8) { s.app.modeKey = 'Biomass'; s.modeName = 'Biomass'; s.heatSrc = 'Biomass furnace'; } s.app.chip = 'Umiinit';
        s.lcdMsg = u < 0.8 ? ['PREPARE THE BIOMASS FURNACE', '✓ FUEL LOADED · ✓ FIRE LIT', u > 0.2 ? '✓ FURNACE ATTACHED: HANDA NA' : 'ATTACH THE FURNACE', ''] : null;
        s.app.notif = u >= 0.8 ? { id: 'bioOn', icon: 'flame', tone: 'info', title: 'Umiinit gamit ang biomass', desc: 'Ituloy ang pagbabantay sa apoy. Aabisuhan kayo kapag bumaba ang init.' } : null;
      }),
      beat('Drying continues on biomass', 'Heat now comes from the furnace while the fans and sensors run on battery.', 10, 'furnace', (s, u) => {
        s.app.screen = 'mon_b'; s.app.chip = 'Nagpapatuyo'; s.heatSrc = 'Biomass furnace'; s.app.modeKey = 'Biomass'; s.modeName = 'Biomass'; s.lcdMsg = null; s.fuel = 2; s.fire = 1; s.smoke = 1; s.airport = 1;
        s.simH = lerp(1.65, 3.1, u); s.temp = lerp(55, 77, seg(u, 0, 0.4)); s.dry = lerp(0.33, 0.62, u); s.weight = lerp(23.3, 20.2, u); s.batt = lerp(76, 66, u);
        walkPath(s, ROUTE_AIR_TO_DRYER, seg(u, 0, 0.6), Math.PI);
      }),
      beat('Grid power restored', 'Electricity returns. The app asks "Bumalik na ang Kuryente: gamitin ang pampainit na de-kuryente?" and the operator says yes. Biomass is reduced and the heaters come back on.', 7, 'mains', (s, u) => {
        usePhone(s); s.grid = true; s.powerSrc = 'Grid'; s.heatSrc = u < 0.5 ? 'Biomass → Heaters' : 'Heaters ×3';
        flow(s, u, [[0, 'mon_b', 'banner', 0.12, 0.24], [0.25, 'bumalik', 'yes', 0.5, 0.7], [0.75, 'mon_k']]); s.app.modeKey = u < 0.75 ? 'Biomass' : 'Electric'; s.modeName = u < 0.75 ? 'Biomass' : 'Electric';
        s.app.notif = u < 0.25 ? { id: 'back', icon: 'plug-zap', tone: 'good', title: 'Bumalik na ang Kuryente', desc: 'Gagamitin na ba ang pampainit na de-kuryente? Hihintayin ang inyong sagot.' } : null;
        s.heat = seg(u, 0.6, 1); s.fire = lerp(1, 0.25, u); s.smoke = lerp(1, 0.4, u); s.simH = lerp(3.1, 3.2, u); s.fuel = lerp(2, 1, u);
        s.lcdMsg = ['AC POWER RESTORED', u < 0.7 ? 'USE THE ELECTRIC HEATERS?' : 'HEATERS ON', 'BATT CHARGING', ''];
      }, { xray: /^(Front_Panel|Operator)/ }),
      beat('Finish on grid power (time-lapse)', '', 10, 'fishTop', (s, u) => {
        s.app.screen = 'mon_k'; s.simH = lerp(3.2, 4.9, u); s.dry = lerp(0.62, 1, u); s.weight = lerp(20.2, 17.2, u); s.fire = lerp(0.25, 0, u); s.smoke = lerp(0.4, 0, u); s.temp = lerp(64, 70, seg(u, 0, 0.3)); s.batt = lerp(66, 80, u); s.fuel = 0;
        s.lcdMsg = null;
      }),
      beat('Target weight reached', 'The batch finished despite the brownout: no spoiled fish and no restart from zero (1 h 30 min of it on biomass).', 6, 'shoulder', (s, u) => {
        usePhone(s); doneNotif(s, u); s.heat = 1 - u;
        s.lcdMsg = ['** DRYING DONE **', 'WT 17.2 / TGT 17.2', 'TIME 4h54m', '1h30m ON BIOMASS'];
      }),
    ],
  };
}

export const SCENARIOS = [electric(), biomass(), solar(), brownout()];

export function evaluate(sc, t) {
  const s = initState(); sc.init(s); s.fuel0 = 0;
  let acc = 0, idx = 0;
  for (let i = 0; i < sc.beats.length; i++) {
    const b = sc.beats[i];
    s.app.tap = null; s.app.tapSel = null; s.app.tapU = 0; s.app.banner = null; s.app.notif = null; s.app.chipWarn = false; s.app.st = null; s.flame = 0; s.logFall = -1;
    Object.assign(s.person, { hold: null, anim: 'Idle', animU: undefined, animT: undefined });
    if (s.outAfter !== undefined && i > s.outAfter) { s.env = 'out'; s.clamp = 1; s.cap = 1; s.fade = 0; }
    if (t >= acc + b.dur && i < sc.beats.length - 1) { b.fn(s, 1); acc += b.dur; continue; }
    const u = clamp((t - acc) / b.dur); b.fn(s, u); idx = i; s.beatU = u; break;
  }
  s.beatIndex = idx; s.cam = sc.beats[idx].cam; s.xray = sc.beats[idx].xray || null; s.hide = sc.beats[idx].hide || null;
  return s;
}
export function duration(sc) { return sc.beats.reduce((a, b) => a + b.dur, 0); }
export function beatStarts(sc) { const r = []; let a = 0; for (const b of sc.beats) { r.push(a); a += b.dur; } return r; }
