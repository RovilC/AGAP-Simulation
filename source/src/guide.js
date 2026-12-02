// Walkthrough as a user guide for the real machine:
//  1. Nameplates fixed onto the machine's surfaces (like the labels on the fabricated unit), incl. every button.
//  2. Each step can point at the component it is about. Arrow / card colour:
//     blue = normal instruction · red = alert / warning · green = confirmation / done.
import * as THREE from 'three';

// v10: all step arrows are white; the card keeps its kind colour (blue / red alert / green done).
export const KIND_COLOR = { info: '#ffffff', alert: '#ffffff', ok: '#ffffff' };

// Arrows only on RED (alert) and GREEN (confirmation) cards, pointing at the sensor in charge of that event.
// Blue instruction cards never get an arrow.
// step title (regex) → { t: target object regex (optional), k: card kind }
const LCELL = /^Load_Cell_Weight_Sensor$/, MAINS = /^PROPOSED_AC_Mains_Detector$/, TC = /^Ktype_Thermocouple_Probe$/;
const LINKS = [
  [/^Target weight reached/, { t: LCELL, n: 'Load cell', k: 'ok' }],            // load cell: stable target weight → "Tuyo na ang isda!"
  [/^Batch complete/, { k: 'ok' }],
  [/^Alert: temperature dropping/, { t: TC, n: 'Thermocouple (chamber temp)', k: 'alert' }],      // thermocouple: temp below range → "Bumaba ang init"
  [/^Power cut/, { t: MAINS, n: 'AC mains detector', k: 'alert' }],                     // mains detector: grid lost
  [/^App: "Nawalan/, { t: MAINS, n: 'AC mains detector', k: 'alert' }],                 // mains detector → "Nawalan ng Kuryente"
  [/^Confirm in the app: HANDA NA/, { k: 'ok' }],
  [/^Grid power restored/, { t: MAINS, n: 'AC mains detector', k: 'ok' }],              // mains detector: grid back → "Bumalik na ang Kuryente"
];
export function stepLink(title) { const m = LINKS.find(([re]) => re.test(title)); return m ? m[1] : { k: 'info' }; }

// ---------------------------------------------------------------- nameplates
// [text, attach-to object name, centre [x,y,z] (world, assembled pose), normal axis, plate height (m), width (m, optional)]
const PLATES = [
  // front control panel (face +z): about 1.5x the v11 size, nudged so they clear the controls
  ['TOUCHSCREEN', 'Front_Panel_Plate', [-0.87, 1.106, 0.5172], 'z', 0.0135, 0.09],
  ['ON / OFF', 'Front_Panel_Plate', [-0.922, 0.768, 0.5172], 'z', 0.0135, 0.06],
  ['EMERGENCY STOP', 'Front_Panel_Plate', [-0.818, 0.752, 0.5172], 'z', 0.0135, 0.09],
  ['MAIN SWITCH', 'Front_Panel_Plate', [-0.87, 0.514, 0.5172], 'z', 0.0165, 0.105],
  ['AIR INTAKE', 'Front_Panel_Plate', [-0.87, 0.324, 0.5172], 'z', 0.0135, 0.09],
  // chamber door glass (face +z): one sticker, upper-left corner of the left door (moves with the door)
  ['CAUTION: HOT\nKeep closed while drying', 'Door_Leaf_Left', [-0.475, 1.013, 0.5105], 'z', 0.09, 0.3],
];

// Warning-sticker look: safety yellow, black edge, small hazard stripes in two corners, bold black text.
// "\n" in the text gives a two-line sticker (first line bold).
function plateTexture(text, aspect) {
  const H = 128, W = Math.round(H * aspect), c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); const r = 12;
  g.fillStyle = '#ffcc00'; g.beginPath(); g.roundRect(2, 2, W - 4, H - 4, r); g.fill();
  // hazard stripes in the top-left and bottom-right corners
  g.save(); g.beginPath(); g.roundRect(2, 2, W - 4, H - 4, r); g.clip();
  g.fillStyle = '#111111';
  const st = H * 0.13, len = H * 0.42;
  for (const [cx, cy, sx, sy] of [[0, 0, 1, 1], [W, H, -1, -1]]) {
    for (let k = 0; k < 3; k++) { const o = k * st * 1.9; g.beginPath(); g.moveTo(cx + sx * o, cy); g.lineTo(cx + sx * (o + st), cy); g.lineTo(cx, cy + sy * (o + st)); g.lineTo(cx, cy + sy * o); g.closePath(); if (o + st <= len) g.fill(); }
  }
  g.restore();
  g.strokeStyle = '#111111'; g.lineWidth = 6; g.beginPath(); g.roundRect(5, 5, W - 10, H - 10, r - 2); g.stroke();
  const lines = text.split('\n');
  g.fillStyle = '#111111'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const fitF = (t, max, wt) => { let fs = max; g.font = `${wt} ${fs}px Inter, Arial, sans-serif`; while (g.measureText(t).width > W - 56 && fs > 14) { fs -= 2; g.font = `${wt} ${fs}px Inter, Arial, sans-serif`; } };
  if (lines.length === 1) { fitF(lines[0], 70, 900); g.fillText(lines[0], W / 2, H / 2 + 4); }
  else { fitF(lines[0], 46, 900); g.fillText(lines[0], W / 2, H * 0.36); fitF(lines[1], 30, 700); g.fillText(lines[1], W / 2, H * 0.7); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const ROT = { z: [0, 0, 0], '-z': [0, Math.PI, 0], x: [0, Math.PI / 2, 0], '-x': [0, -Math.PI / 2, 0], y: [-Math.PI / 2, 0, 0] };
export function buildNameplates(model, N) {
  const plates = [];
  model.updateMatrixWorld(true);
  for (const [text, host, pos, ax, h, w0] of PLATES) {
    const w = w0 || h * (text.length * 0.62 + 1.2); // (width is given for every sticker)
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: plateTexture(text, w / h), roughness: 0.45, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.position.set(...pos); m.rotation.set(...ROT[ax]); m.name = 'Nameplate_' + text.split('\n')[0];
    const hostObj = N[host];
    if (hostObj) { model.parent.add(m); m.updateMatrixWorld(true); hostObj.attach(m); } else model.add(m);
    plates.push(m);
  }
  return plates;
}
