// Draw-only curl on the segmented outfit's closed gloves. Work in the
// right fist's frame, with grip Z through its origin. The left fist on this
// outfit is the same cut with the two transverse axes interchanged.
import { Vector3 } from 'three';
import { ease } from './phrases.js';

function closeHand(mesh,left,root) {
  const geo = mesh?.geometry;
  if (!geo) return null;
  const { position, normal } = geo.attributes;
  if (!geo.index || !normal || position.count !== 1098) return null;
  const points = position.array.slice(), normals = new Float32Array(points.length);
  for (let k = 0; k < points.length; k += 3) {
    const i = k + (left ? 1 : 0), j = k + (left ? 0 : 1);
    const x = points[i], y = points[j], r = Math.hypot(x,y);
    // Ease the inside of each finger toward the wrap. Preserve the palm
    // heel, shoulder of the thumb and the entire open cuff on the arm.
    const distal = ease((.042-y)/.066);
    const thumb = ease((x+.006)/.024)*ease((points[k+2]+.008)/.018);
    const w = (1-ease((r-.055)/.025))*distal*(1-thumb);
    // Leave the near-contact vertices alone. A curl that reaches the
    // handle itself presses the inside of the first finger through it.
    const pull = Math.min(.015,Math.max(0,(r-.026)*.65))*w;
    if (pull < 1e-6) continue;
    const a = Math.atan2(y,x) + .27*w*ease((-y-.005)/.021)*ease((x+.042)/.035)*ease((r-.026)/.015);
    points[i] = Math.cos(a)*(r-pull);
    points[j] = Math.sin(a)*(r-pull);
  }
  // Recompute area-weighted normals without constructing a new geometry.
  // Even generating a geometry UUID would consume the game's random stream.
  const ids = geo.index.array, a = new Vector3(), b = new Vector3(), c = new Vector3();
  for (let k = 0; k < ids.length; k += 3) {
    a.fromArray(points,3*ids[k]);
    b.fromArray(points,3*ids[k+1]).sub(a);
    c.fromArray(points,3*ids[k+2]).sub(a);
    b.cross(c);
    for (let n = k; n < k+3; n++) {
      const j = 3*ids[n];
      normals[j] += b.x;
      normals[j+1] += b.y;
      normals[j+2] += b.z;
    }
  }
  for (let j = 0; j < normals.length; j += 3) a.fromArray(normals,j).normalize().toArray(normals,j);

  const segments = [];
  function add(attr,offset,values) {
    if (attr && attr.itemSize === 3) segments.push({ attr, offset, values, original: attr.array.slice(offset,offset+values.length) });
  }
  add(position,0,points);
  add(normal,0,normals);
  const run = mesh.userData.batchRun;
  if (run && run.n === position.count) {
    const attrs = run.mesh.geometry.attributes;
    add(attrs.position,3*run.v0,points);
    add(attrs.normal,3*run.v0,normals);
    // The depth batch keeps the same rigid slot with its own vertex offset.
    const shadow = root.children.find(node => node.userData.rigidBatch && node.name === 'rigidShadow');
    const depth = shadow?.geometry.attributes;
    const slot = attrs.aRigid.getX(run.v0);
    const start = depth?.aRigid.array.indexOf(slot) ?? -1;
    if (start >= 0 && depth.aRigid.getX(start+run.n-1) === slot) add(depth.position,3*start,points);
  }
  return { mesh, segments };
}

// Mark only the glove range in the large rigid batches. An inspector may
// draw without a WebGL upload, in which case the pending range is reusable.
function write(attr,offset,data) {
  attr.array.set(data,offset);
  if (attr.array.length > data.length) {
    let pending = false;
    for (const range of attr.updateRanges) {
      if (range.start <= offset && range.start+range.count >= offset+data.length) pending = true;
    }
    if (!pending) attr.addUpdateRange(offset,data.length);
  }
  attr.needsUpdate = true;
}

export class Grip {
  constructor(rig) {
    const opt = new URLSearchParams(globalThis.location?.search);
    this.hands = [];
    if (rig.loadout?.weapon !== 'knight.sword' || opt.get('tripoGloveShut') === '0' || opt.get('gripRoll') === '0') return;
    this.hands = [
      closeHand(rig.sword.userData.swordGlove,false,rig.root),
      closeHand(rig.offHand.grip,true,rig.root),
    ].filter(Boolean);
  }
  show(p,enabled) {
    const { revToss, toss, bladeRev } = p.anim;
    if (!enabled || toss?.eff > 0 || (Number.isFinite(revToss) && revToss < 1) ||
        (bladeRev > .0001 && bladeRev < .9999)) return 0;
    let count = 0;
    for (const hand of this.hands) {
      if (!hand.mesh.visible || !hand.mesh.parent?.visible) continue;
      hand.active = true;
      count++;
      for (const { attr,offset,values } of hand.segments) write(attr,offset,values);
    }
    return count;
  }
  restore() {
    for (const hand of this.hands) {
      if (!hand.active) continue;
      for (const { attr,offset,original } of hand.segments) write(attr,offset,original);
      hand.active = false;
    }
  }
}
