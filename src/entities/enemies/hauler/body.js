import * as THREE from 'three';
import { box, cylinder, prism } from './parts.js';
import { lookOf } from '../duelist/lookSwitch.js';

// The Hauler's body: Pit Viper (docs/art/hauler-pit-viper/turnarounds-v2, 01-robot.png the anchor; ADR-hauler-pit-viper).
// A lean robot ~1.65 x gcd: a pointed head with two swept crests and yellow eye slits, low sloping shoulders, a
// narrow ribbed waist, long limbs, heel thrusters; rust plates on graphite joints, black panels, a few yellow
// markings (the chest's stripe, the right thigh). Nothing stands above either shoulder.
//
// Every part is a rigid plate on a joint (hauler.js). Beside the body's joints there are KITS: the parts only a
// form needs, kept folded small inside the body in every other form (fold.js gives each its pose and its scale):
//   bumper   the truck's bumper and headlamps      (a belt plate on the robot)
//   glass    the truck's windscreen and cab roof   (inside the chest)
//   nose     the jet's and helicopter's nose cone  (inside the chest)
//   hull     the tank's armoured hull and track skirts (inside the pelvis)
//   gun      a twin gun under each shoulder pad    (the truck's roof guns)
//   bar      a barrel in each forearm              (the tank's twin cannon)
//   tube     a rocket face in each forearm         (the helicopter's pods)
//   lch      a launcher housing on each back plate (the truck's swept housings;
//            `lid` its lid, opened to fire)
//   trk      a track belt in each shin             (the tank's tracks)
//   fin      a fin on each calf                    (the jet's twin fins, the helicopter's tail fins, the missile's)
// The back plates (bp) and their extensions (bx) are the jet's wings, the helicopter's rotor, the tank's hull
// sides and the housings' backs. The heel thrusters are the jet's nozzles and the helicopter's tail rotor.

const PI = Math.PI, H = PI / 2;
// a profile in (length, height) laid along +Y, rising along +Z, `w` wide along X
const _swap = new THREE.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1);
function lengthProfile(pts, w, bevel = 0.06) {
  const g = prism(pts, w, bevel);
  g.applyMatrix4(_swap);
  return g;
}

// an outline in (z, y) (z forward), extruded `w` along X
function sideProfile(pts, w, bevel = 0.06) {
  const g = prism(pts, w, bevel);
  g.rotateY(-H);
  return g;
}

export const WHEEL_R = 0.8;

/** The face (`?haulerFace=old|a|b`, ADR-hauler-face): 'a' the viper by default; read once, at build. */
export const faceOf = () => {
  const v = lookOf('haulerFace', 'a', 'a');
  return v === 'old' || v === 'b' ? v : 'a';
};

/**
 * Build it. `b`: { body (the group), joint(name, parent) -> Group, add(parent, geo, mat, pos?, rot?) -> Mesh,
 * wheel(parent, name, pos, r, w, side) }. Returns { head } (the head group: it is not a joint of the poses).
 */
export function buildBody(b) {
  const { body, joint, add, wheel } = b;

  // ---------------------------------------------------------------- the pelvis (the truck's front axle)
  const hips = joint('hips', body);
  add(hips, box(1.15, 0.55, 0.82, { cut: 0.12 }), 'graphite');
  add(hips, box(0.55, 0.62, 0.36, { side: true, top: 0.55, bevel: 0.05 }), 'rust', [0, -0.14, 0.42]);
  add(hips, box(1.32, 0.18, 0.9, { bevel: 0.04 }), 'graphite', [0, 0.3, 0]);
  for (const sx of [-1, 1]) {
    add(hips, box(0.18, 0.62, 0.78, { side: true, cut: 0.16 }), 'rust', [sx * 0.66, -0.08, 0], [0, 0, -sx * 0.2]);
    wheel(hips, sx > 0 ? 'wfL' : 'wfR', [sx * 0.42, 0, -0.04], WHEEL_R, 0.5, sx);
  }
  // the truck's bumper, its grille and its headlamps (folded into a belt plate on the robot)
  const bumper = joint('bumper', hips);
  add(bumper, box(3.3, 0.5, 0.5, { cut: 0.12 }), 'rust');
  add(bumper, box(2.4, 0.26, 0.12, { bevel: 0.03 }), 'dark', [0, 0.04, 0.27]);
  for (let i = 0; i < 6; i++) add(bumper, box(0.08, 0.2, 0.06, { bevel: 0.02 }), 'graphite', [-0.5 + i * 0.2, 0.04, 0.34]);
  for (const sx of [-1, 1]) {
    add(bumper, box(0.44, 0.17, 0.08, { bevel: 0.02 }), 'lamp', [sx * 1.12, 0.06, 0.28]);
    add(bumper, box(0.42, 0.34, 0.6, { side: true, top: 0.5, bevel: 0.05 }), 'rustDark', [sx * 1.42, -0.22, 0.12]);
  }

  // the tank's hull: a low armoured shell between the tracks, skirts over them, a grille and lamps at the back
  // (folded small inside the pelvis in every other form)
  const hull = joint('hull', hips);
  add(hull, sideProfile([[1.2, -0.3], [1.2, 0.35], [0.6, 0.8], [-2.6, 0.85], [-3.5, 0.55], [-3.6, -0.3]], 2.0, 0.08), 'rust');
  add(hull, box(1.2, 0.1, 1.0, { bevel: 0.03 }), 'dark', [0, 0.88, -2.7]);
  for (let i = 0; i < 4; i++) add(hull, box(0.95, 0.05, 0.08, { bevel: 0.01 }), 'yellow', [0, 0.94, -3.05 + i * 0.22]);
  add(hull, box(1.5, 0.55, 0.1, { cut: 0.06 }), 'dark', [0, 0.18, -3.63]);
  for (const sx of [-1, 1]) {
    add(hull, sideProfile([[2.1, -0.05], [2.1, 0.3], [1.7, 0.62], [-3.5, 0.62], [-3.9, 0.3], [-3.9, -0.05]], 0.5, 0.06), 'rust', [sx * 1.4, 0, 0]);
    add(hull, box(0.06, 0.62, 0.22, { bevel: 0.02 }), 'yellow', [sx * 1.66, 0.28, 1.35], [0.35, 0, 0]);
    add(hull, box(0.05, 0.24, 0.9, { bevel: 0.02 }), 'dark', [sx * 1.66, 0.32, -0.9]);
    add(hull, box(0.06, 0.62, 0.22, { bevel: 0.02 }), 'yellow', [sx * 1.01, 0.3, 0.15], [0.35, 0, 0]);
    add(hull, box(0.42, 0.2, 0.08, { bevel: 0.02 }), 'tail', [sx * 0.55, 0.3, -3.68]);
    add(hull, box(0.34, 0.14, 0.06, { bevel: 0.02 }), 'lamp', [sx * 1.4, 0.13, 2.12]);
  }

  // ---------------------------------------------------------------- the torso: a narrow ribbed waist, the chest
  const waist = joint('waist', hips);
  add(waist, cylinder(0.24, 0.24, 1.25, 8), 'graphite', [0, 0.55, -0.12]);
  for (let i = 0; i < 4; i++) {
    const y = 0.12 + i * 0.24, w = 0.62 + i * 0.15;
    for (const sx of [-1, 1]) add(waist, box(w * 0.56, 0.13, 0.62, { bevel: 0.03 }), 'rust', [sx * w * 0.24, y, 0.08], [0, 0, sx * 0.28]);
  }
  add(waist, prism([[-1.15, 0.6], [1.15, 0.6], [1.08, 0.05], [0.55, -0.68], [-0.55, -0.68], [-1.08, 0.05]], 1.2, 0.1), 'rust', [0, 1.68, 0]);
  add(waist, box(1.35, 0.36, 0.3, { cut: 0.08 }), 'rustDark', [0, 1.18, 0.5]);
  for (const sx of [-1, 1]) add(waist, box(1.0, 0.74, 0.18, { cut: 0.14 }), 'rust', [sx * 0.5, 1.94, 0.62], [-0.12, sx * 0.22, 0]);
  // the markings: the number plate on its right breast, the yellow stripe across the left
  add(waist, box(0.74, 0.26, 0.06, { bevel: 0.02 }), 'dark', [-0.44, 1.98, 0.74], [-0.12, -0.22, 0]);
  add(waist, box(0.2, 1.05, 0.06, { bevel: 0.02 }), 'yellow', [0.54, 1.84, 0.74], [-0.12, 0.22, -0.5]);
  add(waist, prism([[-0.95, 0.55], [0.95, 0.55], [0.85, 0.0], [0.4, -0.6], [-0.4, -0.6], [-0.85, 0.0]], 0.32, 0.06), 'rust', [0, 1.74, -0.6]);
  add(waist, box(0.95, 0.25, 0.78, { cut: 0.06 }), 'graphite', [0, 2.38, -0.02]);

  // the jet's and the helicopter's nose cone: faceted, an amber canopy, a yellow chevron (inside the chest)
  const nose = joint('nose', waist);
  add(nose, cylinder(0.62, 0.04, 2.5, 6), 'rust', [0, 1.25, 0]);
  add(nose, box(0.5, 1.15, 0.38, { side: true, top: 0.42, bevel: 0.04 }), 'amber', [0, 0.85, -0.36], [PI, 0, 0]);
  for (const sx of [-1, 1]) add(nose, box(0.11, 1.0, 0.06, { bevel: 0.02 }), 'yellow', [sx * 0.28, 1.25, -0.36], [0, 0, sx * 0.28]);
  add(nose, box(1.2, 0.2, 0.5, { cut: 0.06 }), 'graphite', [0, 0.05, 0.05]);

  // the truck's windscreen and cab roof: the eyes burn at its top corners (inside the chest)
  const glass = joint('glass', waist);
  add(glass, box(2.5, 0.85, 0.1, { bevel: 0.03 }), 'glass');
  add(glass, box(0.12, 0.95, 0.16, { bevel: 0.03 }), 'graphite', [0, 0, 0.02]);
  for (const sx of [-1, 1]) {
    add(glass, box(0.12, 0.95, 0.16, { bevel: 0.03 }), 'graphite', [sx * 1.26, 0, 0.02]);
    add(glass, box(0.5, 0.09, 0.06, { bevel: 0.02 }), 'lamp', [sx * 0.62, 0.32, 0.07], [0, 0, sx * 0.25]);
  }
  add(glass, box(2.75, 0.2, 0.18, { bevel: 0.04 }), 'graphite', [0, -0.48, 0.02]);
  add(glass, box(2.8, 0.22, 1.6, { cut: 0.08 }), 'rust', [0, 0.55, -0.72]);
  for (const sx of [-1, 1]) add(glass, box(0.7, 0.16, 0.5, { bevel: 0.03 }), 'rustDark', [sx * 0.75, 0.72, -0.4]);

  // the head (`?haulerFace=`, ADR-hauler-face; the owner, 2026-12-01: "make the face look more sinister evil and cool.
  // right now face looks goofy"): 'old' the first (upright crests: rabbit ears; eye slits rising to the middle: a sad
  // look), 'a' the VIPER (a narrow helmet coming to a sharp chin, a dark mask, a heavy V brow over small eye slits
  // slanting down to the middle, the two blade crests swept back along the skull as on the sheet), 'b' the COBRA (the
  // viper with hood plates flared out behind the cheeks and mandibles at the jaw)
  const neck = joint('neck', waist);
  add(neck, cylinder(0.2, 0.22, 0.42, 8), 'graphite', [0, 0.15, 0]);
  const head = new THREE.Group();
  head.position.set(0, 0.55, 0.02);
  neck.add(head);
  const face = faceOf();
  let visor;
  if (face === 'old') {
    add(head, prism([[-0.3, 0.28], [0.3, 0.28], [0.23, -0.16], [0, -0.46], [-0.23, -0.16]], 0.62, 0.05), 'rust');
    add(head, box(0.66, 0.14, 0.52, { cut: 0.05 }), 'rust', [0, 0.26, 0.04], [-0.2, 0, 0]);
    add(head, box(0.36, 0.28, 0.1, { bevel: 0.03 }), 'graphite', [0, -0.18, 0.3]);
    for (const sx of [-1, 1]) {
      add(head, box(0.09, 0.9, 0.55, { side: true, top: 0.16, bevel: 0.03 }), 'rust', [sx * 0.2, 0.62, -0.16], [-0.38, 0, -sx * 0.16]);
      add(head, box(0.07, 0.6, 0.3, { side: true, top: 0.2, bevel: 0.02 }), 'graphite', [sx * 0.12, 0.5, -0.1], [-0.38, 0, -sx * 0.1]);
    }
    visor = joint('visor', head);
    for (const sx of [-1, 1]) add(visor, box(0.2, 0.07, 0.05, { bevel: 0.015 }), 'lamp', [sx * 0.12, 0.08, 0.32], [0, 0, -sx * 0.3]);
  } else {
    // the skull: narrow, deep, down to a sharp chin; the dark mask set into its face
    add(head, prism([[-0.26, 0.22], [0.26, 0.22], [0.21, -0.12], [0, -0.56], [-0.21, -0.12]], 0.6, 0.05), 'rust');
    add(head, prism([[-0.2, 0.1], [0.2, 0.1], [0.14, -0.16], [0, -0.47], [-0.14, -0.16]], 0.08, 0.02), 'dark', [0, 0, 0.29]);
    // the brow: two plates meeting low over the nose, a V that hoods the eyes
    for (const sx of [-1, 1]) add(head, box(0.3, 0.11, 0.36, { cut: 0.03 }), 'rust', [sx * 0.13, 0.16, 0.16], [-0.3, 0, sx * 0.42]);
    // the crown ridge and the skull's back, swept
    add(head, box(0.12, 0.2, 0.62, { cut: 0.04 }), 'rustDark', [0, 0.26, -0.06], [-0.18, 0, 0]);
    // the chin blade
    add(head, box(0.1, 0.24, 0.22, { side: true, top: 0.3, bevel: 0.02 }), 'graphite', [0, -0.48, 0.16], [0.4, 0, 0]);
    // the two blade crests swept back along the skull (the sheet's), each with a graphite inner blade
    for (const sx of [-1, 1]) {
      // (spread into a V seen from the front, as the sheet's: upright they read as a rabbit's ears)
      add(head, box(0.08, 1.2, 0.46, { side: true, top: 0.1, bevel: 0.03 }), 'rust', [sx * 0.2, 0.5, -0.38], [-0.9, 0, -sx * 0.36]);
      add(head, box(0.06, 0.8, 0.26, { side: true, top: 0.15, bevel: 0.02 }), 'graphite', [sx * 0.12, 0.36, -0.28], [-0.98, 0, -sx * 0.24]);
    }
    if (face === 'b') {
      // the cobra's hood: plates flared out behind the cheeks; mandibles at the jaw
      for (const sx of [-1, 1]) {
        add(head, box(0.07, 0.86, 0.42, { side: true, top: 0.2, bevel: 0.02 }), 'rust', [sx * 0.4, 0.04, -0.2], [-0.3, 0, -sx * 0.62]);
        add(head, box(0.05, 0.6, 0.3, { bevel: 0.02 }), 'rustDark', [sx * 0.36, 0.02, -0.12], [-0.3, 0, -sx * 0.62]);
        add(head, box(0.1, 0.32, 0.26, { side: true, top: 0.25, bevel: 0.02 }), 'graphite', [sx * 0.16, -0.34, 0.2], [0.25, 0, sx * 0.3]);
      }
    }
    // the eyes: small hard slits slanting DOWN to the middle (anger), deep under the brow, yellow
    visor = joint('visor', head);
    for (const sx of [-1, 1]) add(visor, box(0.17, 0.045, 0.05, { bevel: 0.012 }), 'lamp', [sx * 0.11, 0.06, 0.33], [0, 0, sx * 0.48]);
  }

  for (const sx of [-1, 1]) {
    const L = sx > 0 ? 'L' : 'R';
    // ---------------------------------------------------------------- the arm: a low sloping pad (its gun
    // under it), a long upper arm, an armoured forearm (a barrel and a rocket face folded in it), the fist
    const sh = joint('sh' + L, waist);
    const pad = joint('pad' + L, sh);
    add(pad, box(1.05, 0.42, 1.15, { cut: 0.18 }), 'rust', [sx * 0.22, 0.05, 0]);
    add(pad, box(0.85, 0.12, 0.95, { bevel: 0.03 }), 'rustDark', [sx * 0.2, 0.3, 0]);
    const gun = joint('gun' + L, pad);
    add(gun, box(0.42, 0.32, 0.6, { cut: 0.06 }), 'graphite');
    for (const gx of [-0.1, 0.1]) add(gun, cylinder(0.075, 0.065, 0.78, 8), 'chrome', [gx, 0, 0.62], [H, 0, 0]);
    add(sh, box(0.4, 1.15, 0.42, { cut: 0.08 }), 'graphite', [0, -0.62, 0]);
    add(sh, box(0.46, 0.8, 0.38, { cut: 0.1 }), 'rust', [sx * 0.05, -0.55, 0.04]);
    const el = joint('el' + L, sh);
    add(el, box(0.42, 0.42, 0.42, { cut: 0.1 }), 'graphite');
    add(el, box(0.5, 1.15, 0.56, { cut: 0.14 }), 'rust', [0, -0.62, 0]);
    add(el, box(0.14, 1.0, 0.42, { side: true, cut: 0.1 }), 'rustDark', [sx * 0.3, -0.6, 0]);
    const bar = joint('bar' + L, el);
    add(bar, cylinder(0.14, 0.12, 3.0, 10), 'chrome', [0, -1.8, 0]);
    add(bar, cylinder(0.2, 0.2, 0.36, 10), 'graphite', [0, -3.2, 0]);
    const tube = joint('tube' + L, el);
    add(tube, box(0.9, 0.55, 0.9, { cut: 0.14 }), 'rust');
    for (let i = 0; i < 6; i++) add(tube, cylinder(0.11, 0.11, 0.06, 8), 'burn', [(i % 3 - 1) * 0.27, -0.29, (Math.floor(i / 3) - 0.5) * 0.36]);
    const fist = joint('fist' + L, el);
    add(fist, box(0.52, 0.5, 0.52, { cut: 0.1 }), 'graphite', [0, -0.25, 0]);
    for (let i = 0; i < 4; i++) add(fist, box(0.11, 0.17, 0.2, { bevel: 0.03 }), 'rust', [-0.18 + i * 0.12, -0.44, 0.2]);

    // ---------------------------------------------------------------- the back plate (hinged under the
    // shoulder, hanging down the back), its extension behind it, the launcher housing folded flat on it
    const bp = joint('bp' + L, waist);
    add(bp, box(0.85, 2.0, 0.18, { cut: 0.12 }), 'rust', [0, 1.0, 0]);
    for (let i = 0; i < 3; i++) add(bp, box(0.68, 0.08, 0.05, { bevel: 0.02 }), 'rustDark', [0, 0.5 + i * 0.5, 0.11]);
    add(bp, cylinder(0.3, 0.28, 0.5, 10), 'graphite', [0, -0.15, 0.12], [H, 0, 0]);
    const bx = joint('bx' + L, bp);
    add(bx, box(0.8, 1.9, 0.16, { cut: 0.1 }), 'rust', [0, 0.95, 0]);
    add(bx, box(0.8, 0.4, 0.17, { bevel: 0.03 }), 'yellow', [0, 1.72, 0]);
    const lch = joint('lch' + L, bp);
    add(lch, lengthProfile([[0, 0], [4.3, 0], [4.3, 0.95], [4.0, 1.12], [1.4, 1.18], [0.3, 0.6]], 1.25, 0.08), 'dark', [0, 0, 0.1]);
    add(lch, box(1.32, 0.3, 1.2, { bevel: 0.04 }), 'rust', [0, 1.05, 0.68]);
    add(lch, box(1.32, 0.3, 1.0, { bevel: 0.04 }), 'rust', [0, 3.9, 0.6]);
    if (sx > 0) add(lch, box(0.06, 1.6, 0.2, { bevel: 0.02 }), 'yellow', [0.64, 2.5, 0.65], [0.55, 0, 0]);
    // the missiles' noses under the lid, and the lid (opened to fire; three yellow vents on it)
    for (let i = 0; i < 4; i++) add(lch, cylinder(0.13, 0.02, 0.3, 6), 'chrome', [(i % 2 - 0.5) * 0.6, 2.2 + Math.floor(i / 2) * 1.0, 1.15], [-H, 0, 0]);
    const lid = joint('lid' + L, lch);
    lid.position.set(0, 1.55, 1.27);
    add(lid, box(1.1, 2.5, 0.08, { bevel: 0.02 }), 'rustDark', [0, 1.25, 0]);
    for (let i = 0; i < 3; i++) add(lid, box(0.8, 0.08, 0.04, { bevel: 0.01 }), 'yellow', [0, 0.5 + i * 0.3, 0.05]);

    // ---------------------------------------------------------------- the leg: a long armoured thigh, a
    // pointed knee, a tapering shin (the wheels and a track belt folded in it, a fin on the calf), the foot
    // with its heel thruster
    const hip = joint('hip' + L, hips);
    add(hip, box(0.55, 0.55, 0.55, { cut: 0.12 }), 'graphite');
    add(hip, box(0.5, 1.25, 0.52, { cut: 0.1 }), 'graphite', [0, -0.7, 0]);
    add(hip, box(0.64, 1.1, 0.36, { cut: 0.12 }), 'rust', [0, -0.72, 0.16]);
    add(hip, box(0.56, 0.9, 0.22, { cut: 0.1 }), 'rustDark', [0, -0.75, -0.26]);
    if (sx < 0) {
      add(hip, box(0.16, 1.0, 0.06, { bevel: 0.02 }), 'yellow', [-0.06, -0.72, 0.36], [0, 0, 0.3]);
      add(hip, box(0.24, 0.18, 0.05, { bevel: 0.015 }), 'dark', [0.14, -0.95, 0.36]);
    }
    const kn = joint('kn' + L, hip);
    add(kn, box(0.5, 0.5, 0.5, { cut: 0.12 }), 'graphite');
    add(kn, box(0.62, 0.62, 0.42, { side: true, top: 0.5, cut: 0.1 }), 'rust', [0, 0.05, 0.36]);
    add(kn, box(0.64, 1.45, 0.64, { cut: 0.18 }), 'rust', [0, -0.82, 0]);
    add(kn, box(0.5, 1.1, 0.18, { cut: 0.06 }), 'rustDark', [0, -0.8, -0.38]);
    wheel(kn, 'w1' + L, [sx * 0.05, -0.5, -0.02], WHEEL_R, 0.5, sx);
    wheel(kn, 'w2' + L, [sx * 0.05, -1.22, -0.02], WHEEL_R, 0.5, sx);
    const finJ = joint('fin' + L, kn);
    add(finJ, box(0.1, 1.05, 1.25, { side: true, top: 0.42, bevel: 0.03 }), 'rust', [0, 0, -0.62], [-H, 0, 0]);
    add(finJ, box(0.11, 0.3, 0.42, { bevel: 0.02 }), 'yellow', [0, 0.02, -1.1]);
    const trk = joint('trk' + L, kn);
    add(trk, box(0.72, 3.8, 0.14, { bevel: 0.03 }), 'tire', [0, 0.2, -0.64]);
    add(trk, box(0.72, 3.8, 0.14, { bevel: 0.03 }), 'tire', [0, 0.2, 0.64]);
    for (const ey of [2.1, -1.7]) add(trk, cylinder(0.64, 0.64, 0.72, 10), 'tire', [0, ey, 0], [0, 0, H]);
    for (let i = 0; i < 6; i++) add(trk, cylinder(0.36, 0.36, 0.76, 10), 'chrome', [0, -1.3 + i * 0.62, 0.22], [0, 0, H]);
    for (let i = 0; i < 12; i++) add(trk, box(0.76, 0.12, 0.08, { bevel: 0.02 }), 'graphite', [0, -1.65 + i * 0.33, 0.73]);
    const an = joint('an' + L, kn);
    add(an, box(0.45, 0.45, 0.45, { cut: 0.1 }), 'graphite');
    add(an, box(0.85, 0.42, 1.45, { side: true, top: 0.65, cut: 0.12 }), 'rust', [0, -0.22, 0.28]);
    add(an, box(0.75, 0.2, 0.5, { bevel: 0.04 }), 'rustDark', [0, -0.08, 0.72]);
    add(an, cylinder(0.24, 0.28, 0.32, 10), 'graphite', [0, -0.14, -0.52], [H, 0, 0]);
    add(an, cylinder(0.17, 0.17, 0.05, 10), 'burn', [0, -0.14, -0.69], [H, 0, 0]);
  }
  return { head };
}

// ---------------------------------------------------------------- the sculpted armour (`?haulerBody=sheet`)
// ADR-hauler-sheet-body: the robot's armour modelled in Blender after the owner's sheet (scripts/blender/hauler_parts.py
// -> haulerParts.js): layered, chamfered plates on the pelvis, the torso, the pads, the arms, the fists and the legs.
// It REPLACES the block plates of those joints (their own meshes; the kits, the wheels and every child joint stay),
// so every fold works as before. 'box': the block-built body above, alone.
/**
 * The robot's body (`?haulerBody=`, ADR-hauler-sheet-body): 'tripo' the Tripo AI robot as the robot form (hauler/tripo.js,
 * ADR-hauler-tripo; it folds as 'sheet'; the owner's pick, 2026-12-05: the default), 'sheet' the armour sculpted in Blender
 * after the sheet (the default before, 2026-12-01), 'box' the block body before that, 'model' the robot modelled from scratch.
 */
export const bodyOf = () => {
  const v = lookOf('haulerBody', 'tripo', 'tripo');
  return v === 'box' || v === 'model' || v === 'sheet' ? v : 'tripo';
};

const ARMOURED = ['hips', 'waist', 'padL', 'padR', 'shL', 'shR', 'elL', 'elR', 'fistL', 'fistR', 'hipL', 'hipR', 'knL', 'knR', 'anL', 'anR'];

function decode(P, mirror) {
  const bin = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;
  const pos = new Float32Array(bin(P.p));
  const idx = new Uint16Array(bin(P.i));
  if (mirror) {
    for (let i = 0; i < pos.length; i += 3) pos[i] = -pos[i];
    for (let i = 0; i < idx.length; i += 3) {
      const t = idx[i + 1];
      idx[i + 1] = idx[i + 2];
      idx[i + 2] = t;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

/** Dress the armoured joints `J` in the sculpted parts (`parts`: haulerParts.js HAULER_PARTS); `add` as buildBody's. */
export function sheetArmour(J, add, parts) {
  for (const name of ARMOURED) {
    const j = J[name];
    if (!j) continue;
    for (const c of [...j.children]) if (c.isMesh) j.remove(c);
  }
  for (const P of Object.values(parts)) {
    const j = J[P.joint];
    if (j) add(j, decode(P, false), P.mat);
    // (the arm is modelled on the left: its right side mirrored)
    if (/^(pad|sh|el|fist)L$/.test(P.joint)) {
      const r = J[P.joint.slice(0, -1) + 'R'];
      if (r) add(r, decode(P, true), P.mat);
    }
  }
}

// (the joints the modelled robot dresses: every one the robot shows, the head's group and the eyes among them)
const MODELLED = ['hips', 'waist', 'neck', 'head', 'visor', 'padL', 'padR', 'shL', 'shR', 'elL', 'elR', 'fistL', 'fistR', 'hipL', 'hipR', 'knL', 'knR', 'anL', 'anR'];

function decodeModel(P) {
  const bin = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(bin(P.p)), 3));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin(P.i)), 1));
  return g;
}

/**
 * Dress the rig in the robot modelled from scratch after the sheet (`?haulerBody=model`; `parts`: haulerModel.js
 * HAULER_MODEL_PARTS, both sides written out):
 * the block body's meshes come off every joint the robot shows and the model's go on. `J` the joints, `head` the
 * head's group (not a joint of the poses), `add` as buildBody's. The kits (the vehicles' parts) stay the block body's.
 */
export function modelArmour(J, head, add, parts) {
  const at = (name) => (name === 'head' ? head : J[name]);
  for (const name of MODELLED) {
    const j = at(name);
    if (!j) continue;
    for (const c of [...j.children]) if (c.isMesh) j.remove(c);
  }
  for (const P of Object.values(parts)) {
    const j = at(P.joint);
    if (j) add(j, decodeModel(P), P.mat);
  }
}

/** The body the block rig folds with: 'tripo' folds with the sheet armour (its robot form is the Tripo model). */
export const foldBodyOf = () => (bodyOf() === 'tripo' ? 'sheet' : bodyOf());
