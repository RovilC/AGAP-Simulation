// Procedural galunggong (round scad). Lies flat on its side; head-to-tail runs along local Z.
// Drying is driven by a shared uniform so every fish updates in one go.
import * as THREE from 'three';

const L = 0.17;            // length (m)
const DEPTH = 0.048;       // belly-to-back (lies in the tray plane)
const THICK = 0.02;        // side-to-side (vertical when lying on a tray)

function buildBody() {
  const pts = [];
  for (let i = 0; i <= 28; i++) {
    const t = i / 28;
    let r = Math.pow(Math.sin(Math.PI * Math.pow(t, 0.85)), 0.9);
    if (t > 0.82) r *= Math.max(0.12, 1 - (t - 0.82) * 4);
    pts.push(new THREE.Vector2(Math.max(0.0005, r * 0.5), t * L - L / 2));
  }
  const g = new THREE.LatheGeometry(pts, 20);
  // Lathe axis is Y -> make it Z (length). Head at -Z, tail (thin end) at +Z.
  g.rotateX(Math.PI / 2);
  const pos = g.attributes.position;
  const fresh = [], dry = [];
  const F = { back: new THREE.Color('#1f5670'), mid: new THREE.Color('#7fa3b5'), belly: new THREE.Color('#e3eaee') };
  const D = { back: new THREE.Color('#5b3412'), mid: new THREE.Color('#a8622a'), belly: new THREE.Color('#d9a35a') };
  const pick = (P, k) => k > 0.5 ? P.mid.clone().lerp(P.back, Math.min(1, (k - 0.5) / 0.3))
                                 : P.belly.clone().lerp(P.mid, Math.pow(k / 0.5, 1.5));
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    // x = across the body (back/belly), y = thickness after rotation
    const k = (x + 0.5);                 // 0 = belly edge, 1 = back edge
    pos.setX(i, x * DEPTH);
    pos.setY(i, y * THICK);
    const a = pick(F, k), b = pick(D, k);
    fresh.push(a.r, a.g, a.b); dry.push(b.r, b.g, b.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(fresh, 3));
  g.setAttribute('colorDry', new THREE.Float32BufferAttribute(dry, 3));
  g.computeVertexNormals();
  return g;
}
function buildTail() {
  const sh = new THREE.Shape();
  sh.moveTo(0, 0); sh.lineTo(-0.024, -0.034); sh.quadraticCurveTo(0, -0.022, 0.024, -0.034); sh.lineTo(0, 0);
  const g = new THREE.ShapeGeometry(sh);
  g.rotateX(-Math.PI / 2);           // into the XZ plane, fork pointing +Z (tail end)
  g.translate(0, 0.001, 0.078);
  return g;
}

export function createFishKit() {
  const uDry = { value: 0 };
  const body = buildBody();
  const tail = buildTail();
  const mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.15, clearcoat: 0.35, clearcoatRoughness: 0.2 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uDry = uDry;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 colorDry;\nuniform float uDry;')
      .replace('#include <color_vertex>', '#include <color_vertex>\n vColor.xyz = mix(color.xyz, colorDry, uDry);');
  };
  const tailMat = new THREE.MeshStandardMaterial({ color: '#8fa9b8', roughness: 0.5, side: THREE.DoubleSide });
  const fishes = [];
  function make(seed = 0) {
    const g = new THREE.Group();
    const b = new THREE.Mesh(body, mat); b.castShadow = true; b.receiveShadow = true;
    const t = new THREE.Mesh(tail, tailMat);
    g.add(b, t);
    g.userData.seed = seed;
    fishes.push(g);
    return g;
  }
  const cFresh = new THREE.Color('#8fa9b8'), cDry = new THREE.Color('#8a5a2c');
  function setDryness(d) {
    d = THREE.MathUtils.clamp(d, 0, 1);
    uDry.value = Math.pow(d, 0.8);
    mat.roughness = 0.38 + 0.42 * d;
    mat.metalness = 0.15 * (1 - d);
    mat.clearcoat = 0.35 * (1 - d);
    tailMat.color.copy(cFresh).lerp(cDry, d);
    const s = 1 - 0.1 * d;
    for (const f of fishes) {
      f.scale.set(s * (1 - 0.06 * d), s * (1 - 0.25 * d), s);
      f.children[0].rotation.z = (f.userData.seed - 0.5) * 0.3 * d; // slight curl as it dries
    }
  }
  return { make, setDryness, uDry, mat };
}

// Lay fish on a tray node: 3 rows (front-to-back) x 9 columns = 27 fish, head-to-tail along Z.
export function populateTray(trayNode, kit, trayCenterX = 0.13) {
  const holder = new THREE.Group();
  holder.name = 'Fish_on_' + trayNode.name;
  let i = 0;
  for (let c = 0; c < 9; c++) for (let r = 0; r < 3; r++) {
    const rnd = (n) => { const x = Math.sin((i * 7.13 + n) * 12.9898) * 43758.5453; return x - Math.floor(x); };
    const f = kit.make(rnd(1));
    const x = -0.68 + 0.09 + c * 0.178 + (rnd(2) - 0.5) * 0.03;
    const z = -0.25 + r * 0.25 + (rnd(3) - 0.5) * 0.03;
    f.position.set(x - trayCenterX, 0.012, z);
    f.rotation.y = (r % 2 ? Math.PI : 0) + (rnd(4) - 0.5) * 0.25;
    holder.add(f);
    i++;
  }
  trayNode.add(holder);
  return holder;
}
