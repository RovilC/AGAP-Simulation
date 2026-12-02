// Surroundings for the walkthroughs, rebuilt as light low-poly geometry from the user's reference photos:
//  - 'in'  : open-sided fish-drying shed (concrete floor, pillars, roof and trusses, no walls,
//            woodpile, stacked basins, tubs). Used by Electric, Biomass and Brownout.
//  - 'out' : open grass field with coconut palms, treeline, a few buildings and a cloudy sky. Used by Solar
//            after the dryer is moved outside.
// The Exploded / Measurements tabs keep the clean studio built in main.js.
import * as THREE from 'three';

const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.9, ...o });
function box(w, h, d, mat, x, y, z, shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z);
  m.castShadow = shadow; m.receiveShadow = true; return m;
}

// ---------------------------------------------------------------- indoor shed
function concreteTex() {
  return canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#8c7a63'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { // trowel swirls + grit
      const x = rnd(i) * w, y = rnd(i + 7) * h, r = 6 + rnd(i + 3) * 26;
      g.strokeStyle = `rgba(${rnd(i + 1) > 0.5 ? '255,240,220' : '40,30,20'},${0.03 + rnd(i + 2) * 0.05})`;
      g.lineWidth = 1 + rnd(i + 4) * 2; g.beginPath(); g.arc(x, y, r, rnd(i + 5) * 6, rnd(i + 5) * 6 + 2.4); g.stroke();
    }
    for (let i = 0; i < 26; i++) { // damp patches
      const x = rnd(i + 50) * w, y = rnd(i + 80) * h, r = 40 + rnd(i + 90) * 140;
      const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(60,45,30,0.28)'); gr.addColorStop(1, 'rgba(60,45,30,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  }, [5, 5]);
}

export function buildIndoor() {
  const G = new THREE.Group(); G.name = 'Env_Indoor';
  const X0 = -4.6, X1 = 6.6, Z0 = -4.3, Z1 = 6.8, H = 3.5;
  // floor (shed slab) + yard outside the shed
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0), std({ map: concreteTex(), roughness: 0.55, metalness: 0.05 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set((X0 + X1) / 2, 0.001, (Z0 + Z1) / 2); floor.receiveShadow = true; G.add(floor);
  const yard = new THREE.Mesh(new THREE.CircleGeometry(10.5, 48), std({ color: '#a8977a', roughness: 1 })); // packed-earth apron around the shed yard.rotation.x = -Math.PI / 2; yard.position.y = -0.005; yard.receiveShadow = true; G.add(yard);

  // v6: open-sided shed. No walls; roof, trusses and pillars keep the house-like look.
  // pillars along the open sides + a middle row left of the work area
  const pil = std({ color: '#b8b3a8', roughness: 0.95 });
  for (const [x, z] of [[X0, Z1], [-1.2, Z1], [2.4, Z1], [X1, Z1], [X1, 2.2], [X1, -1.2], [X0, Z0], [-1.2, Z0], [2.4, Z0], [X1, Z0], [X0, 2.2], [X0, -1.2]]) G.add(box(0.34, H, 0.34, pil, x, H / 2, z));
  // roof: dark corrugated sheet on timber trusses (no shadow, so daylight still reaches the floor)
  const roofM = std({ color: '#3a3836', side: THREE.DoubleSide, roughness: 1 });
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0 + 0.8, Z1 - Z0 + 0.8), roofM); roof.rotation.x = Math.PI / 2; roof.position.set((X0 + X1) / 2, H + 0.05, (Z0 + Z1) / 2); G.add(roof);
  const beam = std({ color: '#4a3b2c' });
  for (let x = X0; x <= X1 + 0.01; x += 2.8) G.add(box(0.12, 0.18, Z1 - Z0, beam, x, H - 0.09, (Z0 + Z1) / 2, false));
  for (let z = Z0; z <= Z1 + 0.01; z += 3.7) G.add(box(X1 - X0, 0.14, 0.1, beam, (X0 + X1) / 2, H - 0.25, z, false));
  // fluorescent tube
  const tube = box(1.2, 0.04, 0.06, new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 1.2 }), 2.6, H - 0.3, -2.6, false); G.add(tube);

  // big woodpile at the back (separate from the small pile beside the hopper)
  const logM = [std({ color: '#7a5636' }), std({ color: '#8f6a45' }), std({ color: '#5e4430' })];
  const pile = new THREE.Group();
  for (let i = 0; i < 70; i++) {
    const lyr = Math.floor(i / 10), L = 1.1 + rnd(i) * 0.9;
    const pl = box(L, 0.07, 0.12, logM[i % 3], (rnd(i + 2) - 0.5) * 1.6, 0.05 + lyr * 0.085, (rnd(i + 4) - 0.5) * (1.4 - lyr * 0.14));
    pl.rotation.y = (rnd(i + 6) - 0.5) * 0.7; pl.rotation.z = (rnd(i + 8) - 0.5) * 0.12; pile.add(pl);
  }
  pile.position.set(4.6, 0, -3.3); G.add(pile);
  // stacked red basins + woven baskets (left back corner)
  const basinM = std({ color: '#a04a35', roughness: 0.7 });
  const basinG = new THREE.CylinderGeometry(0.34, 0.27, 0.16, 24, 1, true);
  for (let st = 0; st < 2; st++) for (let i = 0; i < 12; i++) { const b = new THREE.Mesh(basinG, basinM); b.material.side = THREE.DoubleSide; b.position.set(-3.7 + st * 0.75, 0.08 + i * 0.07, -3.55); b.castShadow = true; G.add(b); }
  const basket = std({ color: '#b39a72', roughness: 1 });
  for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.3, 10), basket); b.position.set(-4.15 + (i % 2) * 0.2, 0.15 + Math.floor(i / 2) * 0.28, -1.8 + (i % 3) * 0.5); b.rotation.z = (rnd(i) - 0.5) * 0.5; b.castShadow = true; G.add(b); }
  // tubs (green / blue / red with salted fish)
  const tub = (x, z, color, rT = 0.42, h = 0.36, fish = false) => {
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(rT, rT * 0.82, h, 28, 1, true), std({ color, side: THREE.DoubleSide, roughness: 0.6 })); wall.position.y = h / 2; wall.castShadow = true; g.add(wall);
    const bot = new THREE.Mesh(new THREE.CircleGeometry(rT * 0.82, 28), wall.material); bot.rotation.x = -Math.PI / 2; bot.position.y = 0.01; g.add(bot);
    if (fish) { const f = new THREE.Mesh(new THREE.CircleGeometry(rT * 0.96, 28), std({ color: '#d9dde0', roughness: 0.4 })); f.rotation.x = -Math.PI / 2; f.position.y = h * 0.9; g.add(f); }
    return g;
  };
  G.add(tub(-3.75, 0.9, '#3e7458')); G.add(tub(-3.6, -0.3, '#2f5a6a', 0.38)); G.add(tub(-2.7, -3.4, '#3e7458', 0.5, 0.4));
  G.add(tub(5.5, 1.3, '#b5452d', 0.38, 0.34, true)); G.add(tub(5.4, 0.3, '#3e7458', 0.34));
  // smoky haze sheet under the roof
  return G;
}

// ---------------------------------------------------------------- outdoor field
function grassTex() {
  return canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#5d8a3c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) {
      const x = rnd(i) * w, y = rnd(i + 3) * h, l = 4 + rnd(i + 5) * 10;
      g.strokeStyle = `rgba(${rnd(i + 1) > 0.5 ? '120,170,70' : '45,80,30'},${0.25 + rnd(i + 2) * 0.35})`;
      g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd(i + 6) - 0.5) * 4, y - l); g.stroke();
    }
  }, [22, 22]);
}
function skyTex() {
  return canvasTex(2048, 1024, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h / 2);
    gr.addColorStop(0, '#3f7fc6'); gr.addColorStop(0.55, '#8fb9e2'); gr.addColorStop(1, '#e4eef6');
    g.fillStyle = gr; g.fillRect(0, 0, w, h / 2); g.fillStyle = '#e4eef6'; g.fillRect(0, h / 2, w, h / 2);
    // sun glow
    const sx = w * 0.62, sy = h * 0.14, sg = g.createRadialGradient(sx, sy, 0, sx, sy, 260);
    sg.addColorStop(0, 'rgba(255,255,250,1)'); sg.addColorStop(0.12, 'rgba(255,253,240,0.95)'); sg.addColorStop(1, 'rgba(255,250,235,0)');
    g.fillStyle = sg; g.fillRect(sx - 260, sy - 260, 520, 520);
    // cumulus: clusters of soft puffs, flat grey bottoms
    for (let c = 0; c < 26; c++) {
      const cx = rnd(c + 100) * w, cy = h * (0.26 + rnd(c + 200) * 0.2), cw = 120 + rnd(c + 300) * 260;
      for (let i = 0; i < 34; i++) {
        const px = cx + (rnd(c * 50 + i) - 0.5) * cw, py = cy - rnd(c * 50 + i + 7) * cw * 0.32, r = 22 + rnd(c * 50 + i + 9) * 46;
        const pg = g.createRadialGradient(px, py - r * 0.3, 0, px, py, r);
        pg.addColorStop(0, 'rgba(255,255,255,0.95)'); pg.addColorStop(0.65, 'rgba(236,240,245,0.75)'); pg.addColorStop(1, 'rgba(200,210,222,0)');
        g.fillStyle = pg; g.beginPath(); g.arc(px, py, r, 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = 'rgba(150,165,182,0.35)'; g.beginPath(); g.ellipse(cx, cy + 10, cw * 0.55, 14, 0, 0, Math.PI * 2); g.fill();
    }
  });
}
function palm(seed) {
  const g = new THREE.Group();
  const trunkM = std({ color: '#8c7c66' }), leafM = std({ color: '#3f6d2a', side: THREE.DoubleSide, roughness: 0.8 });
  const H = 6 + rnd(seed) * 5, lean = (rnd(seed + 1) - 0.5) * 0.5;
  const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector3(Math.sin(lean) * t * t * H * 0.35, t * H, 0)); }
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.13, 6), trunkM); g.add(trunk);
  const top = pts[8];
  const frondG = new THREE.PlaneGeometry(2.8, 0.55, 8, 1); const pa = frondG.attributes.position;
  for (let i = 0; i < pa.count; i++) { const x = pa.getX(i) + 1.4, t = x / 2.8; pa.setX(i, x); pa.setY(i, pa.getY(i) * (1 - t * 0.8)); pa.setZ(i, -t * t * 1.4); }
  frondG.rotateX(-Math.PI / 2); frondG.computeVertexNormals();
  for (let i = 0; i < 11; i++) { const f = new THREE.Mesh(frondG, leafM); f.position.copy(top); f.rotation.y = (i / 11) * Math.PI * 2 + rnd(seed + i) * 0.3; f.rotation.z = 0.25 - rnd(seed + i + 3) * 0.3; g.add(f); }
  return g;
}
export function buildOutdoor() {
  const G = new THREE.Group(); G.name = 'Env_Outdoor';
  const grass = new THREE.Mesh(new THREE.CircleGeometry(90, 64), std({ map: grassTex(), roughness: 1 }));
  grass.rotation.x = -Math.PI / 2; grass.position.y = -0.004; grass.receiveShadow = true; G.add(grass);
  // packed-earth pad the dryer stands on
  const pad = new THREE.Mesh(new THREE.CircleGeometry(3.6, 40), std({ color: '#8e7c5c', roughness: 1, transparent: true, opacity: 0.9 }));
  pad.rotation.x = -Math.PI / 2; pad.position.set(0.6, 0.0, 0.8); pad.receiveShadow = true; pad.name = 'Env_Pad'; G.add(pad);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(150, 48, 24), new THREE.MeshBasicMaterial({ map: skyTex(), side: THREE.BackSide, fog: false, toneMapped: false }));
  sky.rotation.y = 0.9; G.add(sky);
  // coconut palms, scattered beyond the work area
  for (let i = 0; i < 34; i++) {
    const a = rnd(i + 400) * Math.PI * 2, r = 14 + rnd(i + 500) * 34;
    const p = palm(i * 13); p.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); p.rotation.y = rnd(i) * 6; p.scale.setScalar(0.9 + rnd(i + 9) * 0.4); G.add(p);
  }
  // treeline ring (bushes)
  const bush = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), std({ color: '#355f2a', roughness: 1, flatShading: true }), 260);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (let i = 0; i < 260; i++) {
    const a = (i / 260) * Math.PI * 2 + rnd(i) * 0.03, r = 46 + rnd(i + 1) * 10, s = 2.2 + rnd(i + 2) * 2.8;
    m.compose(new THREE.Vector3(Math.cos(a) * r, s * 0.45, Math.sin(a) * r), q, new THREE.Vector3(s, s * (0.7 + rnd(i + 3) * 0.5), s)); bush.setMatrixAt(i, m);
  }
  G.add(bush);
  // a few buildings, parked trucks and a cell tower on the horizon (as in the photo)
  const wall = std({ color: '#e9e6df' }), roofM = std({ color: '#8a8f94' });
  for (const [x, z, w, d, ry] of [[-26, -30, 8, 5, 0.3], [-14, -36, 6, 4, 0.1], [22, -34, 5, 4, -0.2]]) {
    const h = new THREE.Group(); h.add(box(w, 2.6, d, wall, 0, 1.3, 0, false));
    const r = new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(w, d) / 2 * 1.05, 1.4, 4), roofM); r.rotation.y = Math.PI / 4; r.scale.set(w / Math.hypot(w, d) * 1.414, 1, d / Math.hypot(w, d) * 1.414); r.position.y = 3.3; h.add(r);
    h.position.set(x, 0, z); h.rotation.y = ry; G.add(h);
  }
  const truck = (x, z, c) => { const t = new THREE.Group(); t.add(box(4.2, 2.1, 2, std({ color: '#f2f2ef' }), -0.5, 1.4, 0, false)); t.add(box(1.4, 1.5, 2, std({ color: c }), 2.3, 1.1, 0, false)); t.position.set(x, 0, z); t.rotation.y = 0.15; G.add(t); };
  truck(-19, -27, '#2d5fa8'); truck(-13, -28.5, '#e8b923'); truck(-7.5, -29, '#f2f2ef');
  const tower = new THREE.Group(), steel = std({ color: '#c9ccd0', metalness: 0.4 });
  for (let i = 0; i < 4; i++) { const leg = box(0.12, 26, 0.12, steel, Math.cos(i * Math.PI / 2 + 0.78) * 0.9, 13, Math.sin(i * Math.PI / 2 + 0.78) * 0.9, false); leg.rotation.z = Math.cos(i * Math.PI / 2 + 0.78) * -0.025; leg.rotation.x = Math.sin(i * Math.PI / 2 + 0.78) * 0.025; tower.add(leg); }
  for (let y = 2; y < 26; y += 2.4) tower.add(box(1.7 - y * 0.02, 0.06, 1.7 - y * 0.02, steel, 0, y, 0, false));
  tower.add(box(0.5, 1.6, 0.18, std({ color: '#ffffff' }), 0.6, 24, 0, false));
  tower.position.set(4, 0, -44); G.add(tower);
  return G;
}

// Lighting / sky presets per environment
export const ENV_LOOK = {
  studio: { bg: '#e8f0fa', fog: null, hemi: ['#ffffff', '#b9c8da', 0.75], sun: ['#fff7ec', 1.8, [2.5, 5, 4]], exposure: 1.0 },
  in: { bg: '#cfe0ef', fog: ['#d7e5f1', 22, 120], hemi: ['#f4f0e6', '#5b4a38', 0.62], sun: ['#ffeccc', 1.5, [1.6, 6, 7]], exposure: 0.97 },
  out: { bg: '#cfe0ef', fog: ['#d7e5f1', 40, 140], hemi: ['#dcebff', '#56783a', 0.95], sun: ['#fff3dc', 2.1, [3, 7, 4]], exposure: 1.05 },
};
