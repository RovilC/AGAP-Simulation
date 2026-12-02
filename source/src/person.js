// Stylised operator built from primitives, posed procedurally every frame.
// Local forward is +Z. rot = yaw (0 faces +Z, PI faces -Z).
import * as THREE from 'three';

const SKIN = '#b98258', SHIRT = '#1f6fd6', PANTS = '#2a3442', HAT = '#d8c18f', BOOT = '#1b1f24';

function cap(r, len, color) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 12), new THREE.MeshStandardMaterial({ color, roughness: 0.7 }));
  m.castShadow = true;
  return m;
}

export function createPerson() {
  const root = new THREE.Group(); root.name = 'Operator';
  const hips = new THREE.Group(); hips.position.y = 0.92; root.add(hips);
  const spine = new THREE.Group(); hips.add(spine);
  const torso = cap(0.15, 0.34, SHIRT); torso.position.y = 0.3; torso.scale.set(1, 1, 0.72); spine.add(torso);
  const neck = new THREE.Group(); neck.position.y = 0.62; spine.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 16), new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.6 }));
  head.position.y = 0.1; head.castShadow = true; neck.add(head);
  // salakot-style hat
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.13, 24), new THREE.MeshStandardMaterial({ color: HAT, roughness: 0.9 }));
  hat.position.y = 0.21; hat.castShadow = true; neck.add(hat);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), hat.material); knob.position.y = 0.28; neck.add(knob);

  function arm(side) {
    const sh = new THREE.Group(); sh.position.set(0.2 * side, 0.52, 0); spine.add(sh);
    const up = cap(0.045, 0.22, SHIRT); up.position.y = -0.14; sh.add(up);
    const el = new THREE.Group(); el.position.y = -0.29; sh.add(el);
    const fo = cap(0.04, 0.2, SKIN); fo.position.y = -0.13; el.add(fo);
    // no fist sphere: the forearm capsule ends the arm. An empty group marks the hand point.
    const hand = new THREE.Group(); hand.position.y = -0.27; el.add(hand);
    return { sh, el, hand };
  }
  function leg(side) {
    const hp = new THREE.Group(); hp.position.set(0.09 * side, 0, 0); hips.add(hp);
    const th = cap(0.065, 0.3, PANTS); th.position.y = -0.21; hp.add(th);
    const kn = new THREE.Group(); kn.position.y = -0.44; hp.add(kn);
    const sn = cap(0.055, 0.3, PANTS); sn.position.y = -0.2; kn.add(sn);
    const ft = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.22), new THREE.MeshStandardMaterial({ color: BOOT, roughness: 0.6 }));
    ft.position.set(0, -0.42, 0.04); ft.castShadow = true; kn.add(ft);
    return { hp, kn };
  }
  const A = { L: arm(-1), R: arm(1) }, G = { L: leg(-1), R: leg(1) };

  // Props the operator can hold
  const log = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.38, 10), new THREE.MeshStandardMaterial({ color: '#7a4a26', roughness: 0.9 }));
  log.rotation.z = Math.PI / 2; log.castShadow = true;
  const holdAnchor = new THREE.Group(); root.add(holdAnchor); holdAnchor.add(log);
  const lighter = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.06, 0.02), new THREE.MeshStandardMaterial({ color: '#d93a2b' }));
  holdAnchor.add(lighter);
  const phone = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.15, 0.012), new THREE.MeshStandardMaterial({ color: '#0e1726', roughness: 0.3 }));
  const screenTex = new THREE.Texture(); screenTex.colorSpace = THREE.SRGBColorSpace;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.0644, 0.143), new THREE.MeshBasicMaterial({ color: '#ffffff', map: screenTex, toneMapped: false })); scr.position.z = 0.0065; phone.add(scr);
  phone.rotation.set(0.9, Math.PI, 0); phone.position.y = 0.02; holdAnchor.add(phone);
  function setScreen(img) { screenTex.image = img; screenTex.needsUpdate = true; }

  // pose: {x,z,rot,crouch,arms(0..1 forward),armsUp,walk,phase,hold:'log'|'lighter'|null, holdY, holdZ, wave}
  // Translate timeline clip names (anim/animU/animT) into a procedural pose
  function fromClip(p) {
    const n = p.anim, u = THREE.MathUtils.clamp(p.animU ?? 1, 0, 1), q = Object.assign({}, p);
    const sm = (x) => x * x * (3 - 2 * x);
    switch (n) {
      case 'Walk': q.walk = 1; q.phase = (p.animT || 0) * 7; break;
      case 'Reach_Low': q.crouch = 0.9 * sm(u); q.arms = sm(u); q.armAngle = armAngleFor(0.6, q.crouch); break;
      case 'Reach_High': q.arms = sm(u); q.armAngle = 1.3; break;
      case 'Carry_Tray': q.arms = 1; q.armAngle = 1.2; break;
      case 'Push_Tray': q.arms = 1; q.armAngle = 1.45; q.lean = 0.6; break;
      case 'Open_Doors': q.arms = Math.sin(u * Math.PI) * 0.8; q.armAngle = 1.25; q.lean = 0.3 * Math.sin(u * Math.PI); break;
      // the phone floats in front of the chest (no hand holding it); both arms rest at the sides
      case 'Phone_Use': q.crouch = 0; q.lean = 0; q.walk = 0; q.arms = 0; q.floatPhone = true; q.holdX = 0.07; q.holdY = 1.15; q.holdZ = 0.36; q.look = 0.4; break;
      case 'Pick_Log': {
        q.crouch = u < 0.5 ? sm(u / 0.5) : 1 - 0.6 * sm((u - 0.5) / 0.5);
        q.holdY = u < 1 ? THREE.MathUtils.lerp(0.3, 0.75, sm(u)) : 1.0; q.holdZ = 0.42; q.arms = 1;
        q.armAngle = armAngleFor(q.holdY, q.crouch); break;
      }
      case 'Drop_Log': q.arms = 1; q.holdY = 1.02; q.holdZ = THREE.MathUtils.lerp(0.36, 0.6, sm(u)); q.armAngle = THREE.MathUtils.lerp(1.2, 1.5, sm(u)); q.lean = 0.4 * u; break;
      case 'Crouch_Ignite': q.crouch = sm(Math.min(1, u * 2.5)); q.arms = 1; q.holdY = 0.22 + 0.6 * (1 - q.crouch); q.holdZ = 0.55; q.armAngle = armAngleFor(q.holdY + 0.15, q.crouch); q.lean = 0.5; break;
      case 'Unclamp': q.crouch = 0.3 * sm(u); q.lean = 0.6 * sm(u); q.arms = sm(Math.min(1, u * 1.6)); q.armAngle = armAngleFor(0.66, q.crouch); q.holdY = 0.66; q.holdZ = 0.5; break;
      case 'Turn_Knob': q.crouch = sm(Math.min(1, u * 2.5)); q.arms = 1; q.armAngle = armAngleFor(0.37, q.crouch); q.lean = 0.5; q.reachR = Math.sin(u * 12) * 0.1; break;
      case 'Pull_Ashpan': q.crouch = Math.min(1, u * 5); q.arms = 1; q.armAngle = armAngleFor(0.16, q.crouch, 0.6); q.lean = 0.35 - 0.45 * u; break; // hands down at the pan handle, leaning back as it slides out
      default: break;
    }
    return q;
  }
  function apply(p0, time) {
    const p = p0.anim ? fromClip(p0) : p0;
    root.position.set(p.x, 0, p.z);
    root.rotation.y = p.rot;
    const c = p.crouch || 0;
    hips.position.y = 0.92 - 0.4 * c;
    spine.rotation.x = 0.35 * c + 0.12 * (p.lean || 0);
    // legs
    const w = p.walk || 0, ph = (p.phase || 0);
    const swing = Math.sin(ph) * 0.55 * w;
    G.L.hp.rotation.x = -1.35 * c + swing;
    G.R.hp.rotation.x = -1.35 * c - swing;
    G.L.kn.rotation.x = 2.1 * c + Math.max(0, Math.sin(ph + Math.PI)) * 0.7 * w;
    G.R.kn.rotation.x = 2.1 * c + Math.max(0, Math.sin(ph)) * 0.7 * w;
    // compensate so feet stay under the body when crouching
    G.L.kn.children[1].rotation.x = G.R.kn.children[1].rotation.x = -0.75 * c;
    // arms
    const a = p.arms || 0, up = p.armsUp || 0;
    const base = -(a * (p.armAngle ?? 1.25)) - up * 2.5;
    const as = -swing * 0.8 * (1 - a) * (1 - up);
    A.L.sh.rotation.x = base + as + (p.wave ? Math.sin(time * 9) * 0.25 : 0);
    A.R.sh.rotation.x = base - as + (p.reachR || 0) * -0.5;
    A.L.sh.rotation.z = -0.08 - 0.15 * a; A.R.sh.rotation.z = 0.08 + 0.15 * a;
    A.L.el.rotation.x = A.R.el.rotation.x = -0.25 * a - 0.15 * (1 - a);
    if (p.floatPhone) {
      // arms relaxed at the sides with a slow breathing sway
      const br = Math.sin(time * 1.4) * 0.025;
      A.L.sh.rotation.x = br; A.R.sh.rotation.x = -br;
      A.L.sh.rotation.z = -0.1; A.R.sh.rotation.z = 0.1; A.L.el.rotation.x = A.R.el.rotation.x = -0.1;
    }
    neck.rotation.x = 0.15 * c + (p.look || 0);
    if (!p.hold) { /* clear look when nothing held */ }
    // held props
    log.visible = p.hold === 'log';
    lighter.visible = p.hold === 'lighter';
    phone.visible = p.hold === 'phone';
    holdAnchor.position.set(p.holdX ?? 0, (p.holdY ?? 1.0) + (p.floatPhone ? Math.sin(time * 1.6) * 0.008 : 0), p.holdZ ?? 0.45);
    phone.rotation.z = p.floatPhone ? Math.sin(time * 0.9) * 0.02 : 0;
    lighter.position.set(0.12, 0, 0);
  }
  return { root, apply, hands: [A.L.hand, A.R.hand], anchor: holdAnchor, phone, setScreen };
}

// Shoulder height for a crouch amount (used to work out arm angle for a target hand height)
export function shoulderY(crouch) { return 0.92 - 0.4 * crouch + 0.52 * Math.cos(0.35 * crouch); }
export function armAngleFor(handY, crouch, reach = 0.55) {
  const d = (shoulderY(crouch) - handY) / reach;
  return Math.acos(THREE.MathUtils.clamp(d, -1, 1));
}
