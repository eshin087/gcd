// ADR-astra-cast. Rigid wheel and leg surfaces remain on their source
// joints even when the renderer batches their geometry.
import { Matrix4, Vector3 } from 'three';

const inverse = new Matrix4(), shift = new Vector3();

// The swap distances were measured on the default rigid Tripo body. The
// optional smooth viewer and the box, model and sheet looks differ at the
// hip and axle. Keep their existing fold paths.
export function fittedHauler(h) {
  if (!h.tripo || h.tripoPlain) return false;
  const options = new URLSearchParams(globalThis.location?.search ?? '');
  return (options.get('haulerSize') ?? 'b') === 'b' && options.get('tripoFix') !== '0';
}

export function bottom(meshes) {
  let low = Infinity;
  for (const o of meshes) {
    if (!o.visible) continue;
    const p = o.geometry.attributes.position, m = o.matrixWorld.elements;
    for (let i = 0; i < p.count; i++) {
      const y = m[1] * p.getX(i) + m[5] * p.getY(i) + m[9] * p.getZ(i) + m[13];
      if (y < low) low = y;
    }
  }
  return low;
}

// Move along world up even when the parent is banking or scaled during
// the swap. The contact solve must keep the same horizontal footprint.
function shiftHeight(draw, node, height) {
  if (Math.abs(height) < 1e-6) return;
  const e = inverse.copy(node.parent.matrixWorld).invert().elements;
  draw.save(node);
  node.position.add(shift.set(e[4], e[5], e[6]).multiplyScalar(height));
  node.updateMatrixWorld(true);
}

// Only the start of the outgoing fold needs extra clearance. Loading
// the entire crouch at the knees throws them forward before the swap.
// Retract the mounts together, leaving 8–10 cm for the leg solve.
export function compressFold(draw, h, legs) {
  const clip = h.clip;
  if (!clip?.fwd || h.formK(clip.b) > 0.22) return;
  const sculpt = h.tripo.shown;
  const depth = Math.min(-bottom(legs[0].faces), -bottom(legs[1].faces));
  const travel = Math.min(sculpt ? 0.197 : 0.286, depth - (sculpt ? 0.096 : 0.083));
  if (!(travel > 0)) return;
  // On the block rig the mount peeks over the belt beyond 18 cm. Take
  // the rest at the belt and undo it at the waist to keep the emitters
  // and both hands on their authored paths.
  const belt = sculpt ? 0 : Math.max(0, travel - 0.18);
  if (belt > 0) {
    shiftHeight(draw, h.J.hips, belt);
    shiftHeight(draw, h.J.waist, -belt);
  }
  for (const leg of legs) shiftHeight(draw, leg.hip, travel - belt);
}

export function clearFold(draw, h, links, tires) {
  const clip = h.clip;
  if (clip.fwd && clip.b === 'bike' && h.formK(clip.b) < 0.34) {
    for (const leg of links) {
      leg.hip.updateMatrixWorld(true);
      shiftHeight(draw, leg.hip, Math.max(0, -bottom(leg.faces)));
    }
  }
  // The active suspension has already fitted the supported tyres. A
  // deploying or retracting wheel can still dip into the road while its
  // axle moves. Lift only an exposed tread and never pull a tyre down.
  for (const { node, faces } of tires) {
    if (node.scale.y < 0.7) continue;
    node.updateWorldMatrix(true, true);
    const low = bottom(faces);
    if (low < 0) shiftHeight(draw, node, -low);
  }
}
