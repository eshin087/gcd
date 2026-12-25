// The support glove rides the grip. On a large separation only the
// existing left cuff follows its inlet, fading to zero before the elbow.
// No motion of a joint, the hand or the wrist pivot is needed.
import { Matrix3, Matrix4, Vector3 } from 'three';
import { put, take, vertexNormals } from '../points.js';
import { ease } from './phrases.js';
import { seatCuff } from './wrist.js';

const v = new Vector3(),
  n = new Vector3(),
  delta = new Vector3(),
  local = new Matrix4();
// Centres of the two 12-point cut loops in the segmented outfit.
const cuff = new Vector3(-0.00723, -0.259501, 0.006546);
const inlet = new Vector3(0.087236, 0.088047, -0.042221);

export function makeSleeve(rig, bind) {
  const fore = rig.arms.L.fore,
    hand = rig.offHand.grip;
  if (hand?.geometry?.attributes.position.count !== 1098) return;
  const panel = makePanel(rig, bind, fore, 433, 0.11, 0.145);
  if (!panel) return;
  panel.fit = (p, weight, grip) => {
    const fit = grip?.right.authored || 0;
    if (fit && !hand.visible && (rig.offHand.open.visible || rig.offHand.fingers.visible)) {
      // Slide the sleeve a few mm over the inset free-hand edge. Its
      // hidden lining already extends past the wrist joint.
      delta.set(0, -0.006 * fit, 0);
      return panel.shift(delta, false, true);
    }
    if (!hand.visible || !hand.parent?.visible) return false;
    local.copy(fore.matrixWorld).invert().multiply(hand.matrixWorld);
    const palm = grip?.left;
    delta.copy(palm?.weight ? palm.cB : inlet);
    if (palm?.active) delta.add(palm.offset);
    delta.applyMatrix4(local).sub(cuff);
    if (palm?.authored) {
      delta.y -= 0.009;
      delta.clampLength(0, 0.046).multiplyScalar(palm.authored);
      return panel.shift(delta, false, true);
    }
    if (palm?.weight) {
      delta.clampLength(0, 0.052).multiplyScalar(0.88 * palm.weight);
      return panel.shift(delta, false, true);
    }
    const distance = delta.length();
    // Once the inlet is more than one cuff radius past the sleeve,
    // follow it along the reach. A sideways regrip can put the other
    // forearm between these rims, so never follow it on distance alone.
    const reach = ease((-delta.y - 0.04) / 0.01) * ease((0.16 - distance) / 0.04);
    if (!reach) return false;
    const travel = reach * Math.min(distance - 0.026, 0.056);
    delta.multiplyScalar(travel / distance);
    return panel.shift(delta);
  };
  return panel;
}

// The hilt passes the inside of the plate during the returning cut.
// Follow the glove's inlet sideways while those two edges are near.
// The same displacement on the wrist lining keeps its sewn edge closed.
export function makeBracer(rig, bind) {
  const fore = rig.arms.R.fore,
    hand = rig.sword.userData.swordGlove;
  const fill = rig.skins.find((s) => s.fore === fore && s.glove === hand && s.cA && s.cB);
  if (!fill || hand?.geometry?.attributes.position.count !== 1098) return;
  const panel = makePanel(rig, bind, fore, 774, 0.062, 0.075);
  if (!panel) return;
  // Reuse the stateless wrist surface under the pose graph's restore.
  const lining = Object.create(fill);
  lining.cA = fill.cA.clone();
  panel.fit = (p, weightR2, grip) => {
    const clip = p.state === 'attack' && p.anim.atkAnim?.clip;
    const turn =
      (clip === 'flipCut' || clip === 'risingWhirl') && p.atk?.def?.name === 'whirl' && !p.atk.exec && !p.atk.rip;
    const counter = p.state === 'flurry' && p.flurry?.art === 'counter';
    if (!hand.visible || !hand.parent?.visible || !fill.mesh.visible) return false;
    const palm = grip?.right;
    if (palm?.authored) {
      fitLining(fill, palm, panel);
      return true;
    }
    const socket = palm?.weight ? palm.lining : fill;
    if (palm?.weight) socket.mounted = local.copy(fore.matrixWorld).invert().multiply(rig.sword.matrixWorld);
    if (seatCuff(socket, Math.max(weightR2, palm?.weight || 0), delta)) {
      panel.shift(delta, false, palm?.weight ? 2 : 1);
      if (palm?.active) panel.press();
      return true;
    }
    if (rig.offHand.grip.visible) {
      // When the grip folds over the cuff, let the rim slide toward the elbow
      // and away from the grip. Keep both hand mounts on their original axes.
      local.copy(fore.matrixWorld).invert();
      delta.copy(fill.cB).applyMatrix4(hand.matrixWorld).applyMatrix4(local).sub(fill.cA);
      const fold = ease((delta.z - 0.01) / 0.04) * ease((delta.y - 0.02) / 0.02);
      if (!fold) return false;
      // Leave room for the hood as the folded arm passes the head.
      v.setFromMatrixPosition(rig.head.matrixWorld).applyMatrix4(local);
      const room = ease((v.distanceTo(fill.cA) - 0.222) / 0.02);
      if (!room) return false;
      local.multiply(rig.sword.matrixWorld);
      n.set(0, 0, 1).transformDirection(local);
      v.setFromMatrixPosition(local).sub(fill.cA);
      v.addScaledVector(n, -v.dot(n));
      const travel = fold * room * ease((0.066 - v.length()) / 0.02) * ease((-n.z - 0.36) / 0.32) * ease(-v.y / 0.018);
      if (!travel) return false;
      // Slide the inside lip up and outward by at most 22 mm.
      delta.set(-0.008, 0.017, 0.01).multiplyScalar(travel);
      // Carry the lining's sewn ring with the rim. The last ring stays fixed.
      const { n: rings, s, mesh } = fill,
        a = mesh.geometry.attributes.position;
      if (!(rings >= 3 && s >= 3 && a.count === rings * (s + 1))) return false;
      for (let i = 0; i < rings - 1; i++) {
        const k = 1 - ease(i / (rings - 2));
        for (let j = 0; j <= s; j++) {
          const at = i * (s + 1) + j;
          v.fromBufferAttribute(a, at)
            .addScaledVector(delta, k)
            .toArray(a.array, 3 * at);
        }
      }
      a.needsUpdate = true;
      vertexNormals(mesh.geometry);
      return panel.shift(delta, true);
    }
    const weight = counter ? 1 : turn ? ease((p.atk.t - p.atk.def.windup) / 0.025) : 0;
    if (!weight) return false;
    local.copy(fore.matrixWorld).invert();
    const reach = delta.copy(fill.cB).applyMatrix4(hand.matrixWorld).applyMatrix4(local).x - fill.cA.x;
    if (reach >= -0.012) return false;
    // Measure at the back rim of the grip. When the hilt points away,
    // or has already passed across the plate, leave the cuff alone.
    local.multiply(rig.sword.matrixWorld);
    v.set(0, 0, -0.11).applyMatrix4(local);
    const turnIn = -n.set(0, 0, 1).transformDirection(local).y;
    const near = ease((turnIn - 0.55) / 0.2) * ease((0.094 - Math.abs(v.z)) / 0.048);
    const inside = ease((0.034 - v.x) / 0.005) * ease((v.x + 0.013) / 0.005);
    const limit = Math.min(0.037 - 0.42 * Math.max(0, v.x), -1.65 * reach);
    let travel = weight * near * inside * limit * ease((-reach - 0.012) / 0.01);
    if (counter && p.flurryAnim?.clip === 'drawCut') {
      // Keep room for the glove during the coil. If the grip is already
      // inside the cuff rim, a lateral fit can push it farther through.
      const radius = Math.hypot(v.x - fill.cA.x, v.z - fill.cA.z);
      const room = ease((delta.z - fill.cA.z - 0.03) / 0.01);
      travel *= Math.max(room, ease((p.flurryAnim.u - 1) / 0.2)) * ease((radius - 0.056) / 0.002);
    }
    if (!travel) return false;
    delta.set(-travel, 0, 0);
    lining.cA.copy(fill.cA).add(delta);
    lining.update();
    return panel.shift(delta);
  };
  return panel;
}

function makePanel(rig, bind, fore, size, start, span) {
  let mesh = fore.children.find(
    (n) => n.isMesh && n.userData.slot === 'arms' && n.geometry.attributes.position.count === size
  );
  let first = 0,
    count = size;
  const toArm = new Matrix4();
  if (!mesh) {
    // The optional skin stores the same plate in its shared rest buffer.
    // Only use the part fully weighted to this forearm.
    mesh = rig.root.children.find((n) => n.userData.bodySkin);
    const body = mesh?.userData.bodySkin,
      joint = body?.nodes.indexOf(fore) ?? -1;
    if (joint < 0) return;
    toArm.copy(body.binv[joint]);
    first = body.verts;
    let last = -1;
    for (let i = 0; i < body.verts; i++) {
      if (body.own[i] !== joint || v.fromArray(body.rest, 3 * i).applyMatrix4(toArm).y >= -Math.max(0.095, start))
        continue;
      if (body.idx[4 * i] !== joint || body.wts[4 * i] !== 1) return;
      first = Math.min(first, i);
      last = i;
    }
    count = last - first + 1;
    if (size === 774) {
      // This piece starts at the low wrist rim. Its last few vertices
      // belong to the upper rim and need the same taper in either layout.
      if (count > size || first + size > body.verts || v.fromArray(body.rest, 3 * first).applyMatrix4(toArm).y > -0.2)
        return;
      for (let i = first; i < first + size; i++) {
        if (body.own[i] !== joint || body.idx[4 * i] !== joint || body.wts[4 * i] !== 1) return;
      }
      count = size;
    }
    // The outfit with elbow lining places it between the plate and
    // its point in this buffer. Skip every vertex above the cuff.
    if (count < 300 || count > 1400) return;
  }
  const points = new Float32Array(3 * count),
    normals = new Float32Array(3 * count);
  const panel = bind(mesh, rig.root, points, normals, first);
  const src = panel.segments[0].original,
    norm = panel.segments[1].original;
  const frame = new Matrix3().setFromMatrix4(toArm);
  const gradient = new Vector3(0, -1, 0).applyMatrix3(frame.clone().transpose());
  frame.invert();
  const weight = new Float32Array(count),
    slope = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const y = v.fromArray(src, 3 * i).applyMatrix4(toArm).y;
    const k = Math.min(1, Math.max(0, (-y - start) / span));
    weight[i] = k * k * (3 - 2 * k);
    slope[i] = (6 * k * (1 - k)) / span;
  }
  panel.shift = (offset, folded = false, soft = false) => {
    offset.applyMatrix3(frame);
    const shear = offset.dot(gradient);
    for (let i = 0; i < count; i++) {
      const j = 3 * i;
      let amount = weight[i],
        derivative = slope[i];
      if (soft === 2) {
        // Spread near-axial pressure down the length of the plate. This
        // avoids a hinge in the middle of a straight forearm.
        const t = Math.min(1, Math.max(0, (-v.fromArray(src, j).applyMatrix4(toArm).y - 0.008) / 0.183));
        amount = t * (1.65 - 0.3 * t - 0.35 * t * t);
        derivative = t > 0 && t < 1 ? ((1 - t) * (1.65 + 1.05 * t)) / 0.183 : 0;
      } else if (soft) {
        // Spread the displacement over the rigid plate, away from the
        // skirt and the sewn edge. Stop before the shortest cuff point.
        const k = Math.min(1, Math.max(0, (-v.fromArray(src, j).applyMatrix4(toArm).y - 0.064) / 0.119));
        amount = k * k * (3 - 2 * k);
        derivative = (6 * k * (1 - k)) / 0.119;
      } else if (folded) {
        // Keep all vertices of the upper cut fixed, including its angled edge.
        const k = Math.min(1, Math.max(0, (-v.fromArray(src, j).applyMatrix4(toArm).y - 0.095) / 0.095));
        amount = k * k * (3 - 2 * k);
        derivative = (6 * k * (1 - k)) / 0.095;
      }
      v.fromArray(src, j).addScaledVector(offset, amount).toArray(points, j);
      // Inverse transpose of this displacement's local derivative.
      n.fromArray(norm, j);
      if (derivative) n.addScaledVector(gradient, (-derivative * offset.dot(n)) / (1 + derivative * shear)).normalize();
      n.toArray(normals, j);
    }
    return true;
  };
  // Carry the last fold onto the same plane as the fitted wrist. The
  // upper edge keeps the original flare, the narrow edge follows the
  // hand, and the broad plate remains rigid around the middle.
  const toRest = toArm.clone().invert();
  const rimAxis = new Vector3(),
    restRim = new Vector3(),
    baseRim = new Vector3();
  const restNormal = new Vector3(),
    spun = new Vector3();
  panel.turnRim = (fill, origin, aim, amount) => {
    restRim.copy(fill.cA).addScaledVector(fill.dA, 0.01);
    restNormal.copy(fill.dA);
    rimAxis.crossVectors(restNormal, aim);
    const cos = restNormal.dot(aim);
    if (cos < 0.001) return;
    // Rodrigues rotation carrying dA to the seam normal.
    function rotateToSeam(point) {
      const axial = point.dot(rimAxis) / (1 + cos);
      spun.crossVectors(rimAxis, point);
      point.multiplyScalar(cos).add(spun).addScaledVector(rimAxis, axial);
    }
    for (let j = 0; j < points.length; j += 3) {
      v.fromArray(src, j).applyMatrix4(toArm).sub(restRim);
      const z = v.dot(restNormal);
      const w = amount * ease((z + 0.062) / 0.054);
      if (!w) continue;
      v.addScaledVector(restNormal, -z);
      const r = v.length();
      if (r < 0.0001) continue;
      v.setLength(0.046 + 0.21 * (r - 0.05));
      rotateToSeam(v);
      v.add(origin)
        .addScaledVector(aim, 0.44 * z + 0.005)
        .applyMatrix4(toRest);
      baseRim.fromArray(points, j).lerp(v, w).toArray(points, j);
      n.fromArray(normals, j).transformDirection(toArm);
      rotateToSeam(n);
      n.transformDirection(toRest);
      baseRim.fromArray(normals, j).lerp(n, w).normalize().toArray(normals, j);
    }
  };
  // Only the near side of the rigid wrist plate needs to yield. Apply
  // the same local contact envelope in both regular and skinned layouts.
  const into = new Matrix4(),
    back = new Matrix4();
  panel.press = () => {
    into.copy(rig.sword.matrixWorld).invert().multiply(fore.matrixWorld).multiply(toArm);
    back.copy(into).invert();
    for (let j = 0; j < points.length; j += 3) {
      take(v, points, j).applyMatrix4(into);
      if (v.z < -0.17 || v.z > -0.039) continue;
      // (`min` is 0.041 at the most. Math.hypot makes an object at every call.)
      if (v.x * v.x + v.y * v.y > 0.0017) continue;
      const w = ease((v.z + 0.17) / 0.037) * ease((-0.039 - v.z) / 0.037);
      const d = Math.hypot(v.x, v.y);
      const min = 0.032 + 0.009 * ease((-0.098 - v.z) / 0.026);
      if (d >= min || d < 0.00001) continue;
      const k = 1 + (min / d - 1) * w;
      v.x *= k;
      v.y *= k;
      put(v.applyMatrix4(back), points, j);
    }
  };
  return panel;
}

// Carry a short, full wrist under both cut edges. The entire section
// shares a frame, so a tight fold cannot turn one side of the lining
// inside out. All measurements are in the actual forearm frame.
const heel = new Vector3(),
  start = new Vector3(),
  end = new Vector3();
const along = new Vector3(),
  across = new Vector3(),
  side = new Vector3();
const handDir = new Vector3(),
  anchor = new Vector3();
function fitLining(fill, palm, panel) {
  const { fore, glove, dA, cA, mesh, n: rows, s } = fill;
  const attr = mesh.geometry.attributes.position;
  const w = palm.authored;
  local.copy(fore.matrixWorld).invert().multiply(glove.matrixWorld);
  handDir.copy(palm.cB).negate().transformDirection(local);
  heel.copy(palm.cB).applyMatrix4(local).addScaledVector(handDir, -0.012);
  anchor.copy(cA).addScaledVector(dA, 0.01);
  along.copy(dA).lerp(handDir, 0.48).normalize();
  delta.subVectors(heel, anchor).addScaledVector(along, -0.003).clampLength(0, 0.045);
  delta.multiplyScalar(w);
  anchor.add(delta);
  panel.shift(delta, false, 2);
  panel.turnRim(fill, anchor, along, w);
  panel.press();
  start.copy(anchor).addScaledVector(along, -0.011);
  end.copy(heel).addScaledVector(along, 0.012);
  across.copy(fill.uA).projectOnPlane(along).normalize();
  side.crossVectors(along, across);
  const scale = Math.cbrt(Math.abs(local.determinant()));
  for (let i = 0; i < rows; i++) {
    const t = i / (rows - 1);
    const radius = 0.041 + (0.036 * scale - 0.041) * ease(t);
    for (let j = 0; j <= s; j++) {
      const a = ((j % s) * 2 * Math.PI) / s,
        k = i * (s + 1) + j;
      v.lerpVectors(start, end, t)
        .addScaledVector(across, radius * Math.cos(a))
        .addScaledVector(side, radius * Math.sin(a));
      if (w < 1) v.lerp(n.fromBufferAttribute(attr, k), 1 - w);
      put(v, attr.array, k * 3);
    }
  }
  attr.needsUpdate = true;
  vertexNormals(mesh.geometry);
}

// The yellow upper sleeve contains a broad loose flap and several torn
// fragments outside the continuous sleeve. Distinguish them by welded
// connectivity. Keep the long panel from the shoulder to the elbow and
// the shoulder ball intact. The lining and the depth pass follow the fit.
export function shoulderCloth(rig, bind) {
  const result = [];
  const upper = rig.arms.L.upper;
  const skinMesh = rig.root.children.find((o) => o.userData.bodySkin);
  const skin = skinMesh?.userData.bodySkin;
  const joint = skin?.nodes.indexOf(upper) ?? -1;
  const count = 542;
  const first = joint < 0 ? 0 : skin.own.indexOf(joint);
  const candidates = joint >= 0 ? [skinMesh] : upper.children;
  for (const mesh of candidates) {
    if (!mesh.isMesh || !mesh.geometry.index || first < 0) continue;
    const size = mesh.geometry.attributes.position.count;
    if (joint < 0 && (mesh.userData.slot !== 'arms' || (size !== count && size !== count + 504))) continue;
    if (joint >= 0 && skin.own[first + count - 1] !== joint) continue;
    const toArm = joint < 0 ? new Matrix4() : skin.binv[joint];
    const back = toArm.clone().invert();
    const length = joint < 0 ? size : count;
    const points = new Float32Array(3 * length),
      normals = points.slice();
    const panel = bind(mesh, rig.root, points, normals, first);
    const base = panel.segments[0].original,
      norm = panel.segments[1].original;
    const links = new Map(),
      parent = new Int32Array(count);
    function root(i) {
      while (parent[i] !== i) i = parent[i];
      return i;
    }
    for (let i = 0; i < count; i++) {
      v.fromArray(base, 3 * i).applyMatrix4(toArm);
      const key = Math.round(v.x * 40000) + '/' + Math.round(v.y * 40000) + '/' + Math.round(v.z * 40000);
      parent[i] = links.get(key) ?? i;
      links.set(key, i);
    }
    const ids = mesh.geometry.index.array;
    for (let j = 0; j < ids.length; j++) {
      const a = ids[j] - first,
        b = ids[j % 3 === 2 ? j - 2 : j + 1] - first;
      if (a >= 0 && a < count && b >= 0 && b < count) parent[root(a)] = root(b);
    }
    const sleeve = root(0);
    if (root(9) === sleeve) continue;
    const shift = new Float32Array(points.length);
    for (let i = 0; i < count; i++) {
      if (root(i) === sleeve) continue;
      const k = 3 * i;
      v.fromArray(base, k).applyMatrix4(toArm);
      const r = Math.hypot(v.x, v.z);
      if (r < 0.00001) continue;
      const top = ease((v.y + 0.08) / 0.13);
      const max = 0.061 - 0.017 * top;
      const factor = Math.min(1, (max + 0.08 * Math.max(0, r - max)) / r);
      v.x *= factor;
      v.z *= factor;
      v.y -= 0.019 * top;
      v.applyMatrix4(back).sub(n.fromArray(base, k)).toArray(shift, k);
    }
    normals.set(norm);
    panel.fit = (p, weight, grip) => {
      const w = grip?.right.authored;
      if (!w) return false;
      for (let i = 0; i < points.length; i++) points[i] = base[i] + w * shift[i];
      return true;
    };
    result.push(panel);
  }
  return result;
}
