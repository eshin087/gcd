// ADR-astra-cast. The GLB's feet follow the drake's body pitch, even when
// the procedural claws are planted. Keep the wrist fixed and rotate only
// the visible paw. All work here is on the render skeleton.
import { Quaternion, Vector3 } from 'three';
import { ease } from './shapes.js';

const direction = new Vector3(), up = new Vector3(), slope = new Vector3();
const target = new Vector3(), turn = new Quaternion();

// The foot IK uses the default fitted, textured model. Preview variants can
// have different sole heights or split the mesh across two materials.
export function fittedWyrm(glb) {
  if (glb?.mode !== 'tex') return false;
  const options = new URLSearchParams(globalThis.location?.search ?? '');
  const size = Number(options.get('wyrmScale'));
  return !(size > 0 && size !== 1) && options.get('wyrmFit') !== '0';
}

// Find the support vertices of a shallow cone around the level sole once
// at bind time. Include nearby points because the skin blends at the ankle.
// All distances here are in the unscaled GLB bind frame.
function supportVertices(profile) {
  const chosen = new Set();
  for (let i = 0; i < 16; i++) {
    const azimuth = i * Math.PI / 8;
    for (const tilt of [0.04, 0.12, 0.25, 0.45]) {
      direction.set(tilt * Math.cos(azimuth), 1, tilt * Math.sin(azimuth));
      let low = Infinity;
      for (const { point } of profile) low = Math.min(low, direction.dot(point));
      for (const sample of profile) {
        if (direction.dot(sample.point) < low + 0.0002) chosen.add(sample);
      }
    }
  }
  return chosen;
}

export function pawContacts(mesh) {
  const { bones, boneInverses } = mesh.skeleton;
  const { position, skinWeight, skinIndex } = mesh.geometry.attributes;
  if (!position || !skinWeight || !skinIndex || skinIndex.itemSize !== 4 || skinWeight.itemSize !== 4) return [];
  const rows = [];
  for (const [i, joint] of bones.entries()) {
    const match = joint.name.match(/(?:^|tripo(?:::)?)(0|1)_(Left|Right)_Limb_(3|4)$/);
    if (!match || Number(match[3]) !== 3 + Number(match[1])) continue;
    const kind = match[1] === '0' ? 'arms' : 'legs';
    const side = match[2] === 'Left' ? 0 : 1;
    rows[i] = { joint, kind, side, bind: boneInverses[i], profile: [] };
  }

  for (let i = 0; i < position.count; i++) {
    for (let j = 0; j < 4; j++) {
      if (skinWeight.getComponent(i, j) <= 0.90) continue;
      const row = rows[skinIndex.getComponent(i, j)];
      if (row) {
        const point = new Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.bindMatrix);
        row.profile.push({ point, index: i, slot: j });
      }
      break;
    }
  }

  const feet = [];
  for (const row of rows) {
    if (!row?.profile.length) continue;
    const { joint, kind, side, bind } = row;
    const sole = [];
    for (const { point, index, slot } of supportVertices(row.profile)) {
      const others = [];
      // Divide the height constraint by the paw's weight. The other bones
      // contribute a moving offset, even on vertices 98% owned by this paw.
      const main = skinWeight.getComponent(index, slot);
      for (let j = 0; j < 4; j++) {
        const w = skinWeight.getComponent(index, j);
        if (j === slot || w <= 0) continue;
        const b = skinIndex.getComponent(index, j);
        others.push({
          point: point.clone().applyMatrix4(boneInverses[b]),
          matrix: bones[b].matrixWorld.elements,
          weight: w / main,
        });
      }
      sole.push({ point: point.applyMatrix4(bind), others });
    }
    const normal = new Vector3(0, 1, 0).transformDirection(bind);
    feet.push({ joint, kind, side, normal, sole });
  }
  return feet;
}

function limitPitch(draw, foot, height) {
  const { joint, normal, sole } = foot;
  const m = joint.matrixWorld.elements;
  // World up in paw space. The direction of the entire body can change
  // during a breath, so limiting the local pitch alone would miss a bank.
  up.set(m[1], m[5], m[9]);
  const scale = up.length();
  if (scale < 1e-6 || m[13] <= 0) return;
  up.divideScalar(scale);
  const cos = up.dot(normal);
  if (cos > 1 - 1e-9 || cos < 0.90) return;
  slope.copy(up).multiplyScalar(1 / cos).sub(normal);
  const slopeSq = slope.lengthSq();
  let limit = 1;
  for (const { point, others } of sole) {
    const drop = -slope.dot(point);
    if (drop <= 0) continue;
    let h = m[13] - 0.002;
    for (const { point: p, weight, matrix: b } of others) {
      h += weight * (b[13] + b[1] * p.x + b[5] * p.y + b[9] * p.z);
    }
    h /= scale;
    const offset = -normal.dot(point);
    if (cos * (offset + drop) <= h) continue;
    if (h <= offset) {
      limit = 0;
      break;
    }
    // At a fraction t of the slope the vertex sits at
    // h - (offset + t * drop) / sqrt(1 + t*t * slopeSq).
    // The smaller root is the first ground contact as the foot tilts.
    const gap = h * h - offset * offset;
    const root = Math.sqrt(Math.max(0, drop * drop - gap * slopeSq));
    limit = Math.min(limit, gap / (offset * drop + h * root));
  }
  if (limit >= 1) return;
  const weight = ease((0.65 - height) / 0.18) * ease((cos - 0.90) / 0.04);
  target.copy(normal).addScaledVector(slope, 1 - (1 - Math.max(0, limit)) * weight).normalize();
  draw.save(joint);
  joint.quaternion.multiply(turn.setFromUnitVectors(target, up));
}

export function bracePaws(draw, dragon, feet) {
  const { pt, s } = dragon.rig;
  for (const foot of feet) {
    const { kind, side } = foot;
    const height = pt[kind]?.[side]?.toe?.y;
    if (!Number.isFinite(height) || height > 0.65) continue;
    // Never roll a keyed paw strike, even if a stagger catches its release.
    if (kind === 'arms' && (s.pawAimW?.[side] > 0.001 || s.pawW?.[side] > 0.001 || Math.abs(s.pawCurl?.[side] ?? 0) > 0.001)) continue;
    limitPitch(draw, foot, height);
  }
}
