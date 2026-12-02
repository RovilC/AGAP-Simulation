// Measurements tab: major dimensions from "Project AGAP — Fabrication Dimensions & Component Updates" (Nov 11, 2026).
// Each dimension is drawn between two points on the model (metres, model coordinates) and shifted by `off`
// so the line sits beside the part, with extension lines back to it. Labels use the document's values.
import * as THREE from 'three';

export const DIM_GROUPS = [
  { id: 'body', name: 'Overall body' },
  { id: 'chamber', name: 'Chamber + trays' },
  { id: 'stove', name: 'Compartment + stove' },
  { id: 'setup', name: 'Chimney, solar, full set-up' },
  { id: 'person', name: 'Human scale reference' },
];

export const DIMS = [
  // human scale reference (a 1.65 m adult standing beside the compartment)
  { g: 'person', name: 'Operator height (to top of head)', v: '165 cm', a: [-1.75, 0, 0.75], b: [-1.75, 1.65, 0.75], off: [-0.34, 0, 0] },
  // overall body
  { g: 'body', name: 'Body length (compartment + chamber)', v: '200 cm', a: [-1, 0, 0.5], b: [1, 0, 0.5], off: [0, 0.01, 0.55] },
  { g: 'body', name: 'Body depth', v: '100 cm', a: [-1, 0, -0.5], b: [-1, 0, 0.5], off: [-0.42, 0.01, 0] },
  { g: 'body', name: 'Height at front (top from ground)', v: '115 cm', a: [-1, 0, 0.5], b: [-1, 1.15, 0.5], off: [-0.22, 0, 0.18] },
  { g: 'body', name: 'Height at back (sloped roof)', v: '130 cm', a: [-1, 0, -0.5], b: [-1, 1.3, -0.5], off: [-0.22, 0, -0.18] },
  { g: 'body', name: 'Floor height (legs 17 + casters 13)', v: '30 cm', a: [-0.4, 0, 0.5], b: [-0.4, 0.3, 0.5], off: [0, 0, 0.3] },
  // chamber + trays
  { g: 'chamber', name: 'Door opening / interior length', v: '170 cm', a: [-0.74, 1.15, 0.5], b: [1.0, 1.15, 0.5], off: [0, 0.16, 0.12] },
  { g: 'chamber', name: 'Door opening / interior height (front)', v: '83 cm', a: [1.0, 0.32, 0.5], b: [1.0, 1.15, 0.5], off: [0.16, 0, 0.18] },
  { g: 'chamber', name: 'Interior depth', v: '96 cm', a: [0.98, 1.32, -0.48], b: [0.98, 1.32, 0.48], off: [0.12, 0.16, 0] },
  { g: 'chamber', name: 'Tray 1 (bottom) from ground', v: '52 cm', a: [-0.62, 0, 0.36], b: [-0.62, 0.52, 0.36], off: [0, 0, 0.36] },
  { g: 'chamber', name: 'Tray 6 (top) from ground', v: '102 cm', a: [-0.42, 0, 0.36], b: [-0.42, 1.02, 0.36], off: [0, 0, 0.36] },
  { g: 'chamber', name: 'Tray spacing (centre to centre)', v: '10 cm', a: [-0.2, 0.92, 0.36], b: [-0.2, 1.02, 0.36], off: [0, 0, 0.36] },
  // compartment + stove
  { g: 'stove', name: 'Power/control compartment width', v: '26 cm', a: [-1, 1.15, 0.5], b: [-0.74, 1.15, 0.5], off: [0, 0.3, 0.12] },
  { g: 'stove', name: 'Gap: chamber wall → stove', v: '54 cm', a: [1.0, 0.25, 0.5], b: [1.528, 0.25, 0.5], off: [0, 0, 0.45] },
  { g: 'stove', name: 'Stove width (floor slab)', v: '96.4 cm', a: [1.528, 0, 0.5], b: [2.492, 0, 0.5], off: [0, 0.01, 0.55] },
  { g: 'stove', name: 'Stove height to roof', v: '82 cm', a: [2.492, 0, 0.5], b: [2.492, 0.82, 0.5], off: [0.32, 0, 0.12] },
  { g: 'stove', name: 'Stove height to top of arch', v: '91 cm', a: [2.13, 0, 0.52], b: [2.13, 0.91, 0.52], off: [0, 0, 0.32] },
  { g: 'stove', name: 'Stove + hopper depth', v: '137.4 cm', a: [2.492, 0, -0.874], b: [2.492, 0, 0.5], off: [0.5, 0.01, 0] },
  { g: 'stove', name: 'Hot-air line height (pipe centre)', v: '62 cm', a: [1.3, 0, 0], b: [1.3, 0.62, 0], off: [0, 0, 0.42] },
  // chimney, solar, full set-up
  { g: 'setup', name: 'Chimney top (with cap)', v: '220 cm', a: [1.695, 0, -0.305], b: [1.695, 2.2, -0.305], off: [-0.32, 0, -0.1] },
  { g: 'setup', name: 'Solar panel width', v: '148 cm', a: [-0.74, 1.15, -1.62], b: [0.74, 1.15, -1.62], off: [0, 0.18, -0.05] },
  { g: 'setup', name: 'Solar panel lower edge (35° tilt)', v: '75 cm', a: [0.74, 0, -1.09], b: [0.74, 0.75, -1.09], off: [0.25, 0, 0] },
  { g: 'setup', name: 'Whole set-up length (left end → intake face)', v: '360 cm*', a: [-1, 0, 0.5], b: [2.604, 0, 0.5], off: [0, 0.01, 1.0], note: true },
];

export function buildDims(scene) {
  const group = new THREE.Group(); group.name = 'Dimensions'; scene.add(group);
  const items = [];
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 8, 1);
  const cone = new THREE.ConeGeometry(1, 1, 12);
  const Y = new THREE.Vector3(0, 1, 0);
  for (const d of DIMS) {
    const a = new THREE.Vector3(...d.a), b = new THREE.Vector3(...d.b), o = new THREE.Vector3(...d.off);
    const a2 = a.clone().add(o), b2 = b.clone().add(o);
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: '#0a2a66', transparent: true, opacity: 0.95, depthTest: false });
    const extMat = new THREE.MeshBasicMaterial({ color: '#4a5b7a', transparent: true, opacity: 0.55, depthTest: false });
    const bar = (p, q, r, m) => {
      const len = p.distanceTo(q); if (len < 1e-4) return;
      const c = new THREE.Mesh(cyl, m); c.scale.set(r, len, r); c.position.copy(p).add(q).multiplyScalar(0.5);
      c.quaternion.setFromUnitVectors(Y, q.clone().sub(p).normalize()); c.renderOrder = 10; g.add(c);
    };
    const dir = b2.clone().sub(a2).normalize(), L = a2.distanceTo(b2), ah = Math.min(0.05, L * 0.25);
    bar(a2.clone().addScaledVector(dir, ah * 0.6), b2.clone().addScaledVector(dir, -ah * 0.6), 0.0045, mat);
    bar(a, a2.clone().addScaledVector(o.clone().normalize(), 0.03), 0.002, extMat);
    bar(b, b2.clone().addScaledVector(o.clone().normalize(), 0.03), 0.002, extMat);
    for (const [p, s] of [[a2, -1], [b2, 1]]) {
      const c = new THREE.Mesh(cone, mat); c.scale.set(0.014, ah, 0.014);
      c.position.copy(p).addScaledVector(dir, -s * ah * 0.5); c.quaternion.setFromUnitVectors(Y, dir.clone().multiplyScalar(s)); c.renderOrder = 10; g.add(c);
    }
    group.add(g);
    items.push({ d, g, mat, mid: a2.clone().add(b2).multiplyScalar(0.5), a, b, a2, b2 });
  }
  return { group, items };
}

// unit conversion for the labels (the model itself is always in true metres)
export const UNITS = { mm: { k: 10, d: 0 }, cm: { k: 1, d: 1 }, m: { k: 0.01, d: 2 }, in: { k: 1 / 2.54, d: 1 } };
export function fmtDim(v, unit) {
  const n = parseFloat(v), star = /\*/.test(v) ? '*' : '', U = UNITS[unit] || UNITS.cm;
  let x = (n * U.k).toFixed(U.d); if (U.d && unit !== 'm') x = x.replace(/\.0$/, '');
  return `${x} ${unit}${star}`;
}

