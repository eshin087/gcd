import { fitCollar } from './collar.js';
import { armLinings } from './lining.js';
import { transfer } from './toss.js';
import { GripContact } from './gripContact.js';
// Draw-only curl on the segmented outfit's closed gloves. Work in the
// right fist's frame, with grip Z through its origin. The left fist on this
// outfit is the same cut with the two transverse axes interchanged.
import { DynamicDrawUsage, Vector3 } from 'three';
import { elbowPanels } from './fold.js';
import { Palm } from './palmSocket.js';
import { ease } from './phrases.js';
import { fingerWeight, wrapFingers } from './fingerCurl.js';
import { handWeight } from './wristPose.js';
import { openTips } from './relax.js';
import { shapeHand, sectionNormals } from './seam.js';
import { makeSleeve, makeBracer, shoulderCloth } from './sleeve.js';
import { digitLayout, Digits, presentDigits, clearDigits } from './digits.js';
import { refined } from '../refine.js';

// The stock empty fist is the same topology as the fitted glove, but
// its inner 24 mm are pressed flat. Recover the length lost in that
// press by curling the last link toward the palm. This changes only
// the segmented finger surfaces, never the silhouette of the cuff.
function relaxedHand(hand, mounted) {
  const fixed = mounted?.segments[0]?.original,
    open = hand.points;
  if (!fixed || fixed.length !== open.length) return;
  // Register the two coordinate frames on the rigid back of the hand.
  // The wrist rotation is baked into the loose copy of the mesh.
  const V = () => new Vector3(),
    a = V(),
    b = V(),
    d = V(),
    n = V();
  const ids = [];
  for (let j = 0; j < fixed.length; j += 3) if (Math.hypot(fixed[j], fixed[j + 1]) > 0.056) ids.push(j);
  if (ids.length < 3) return;
  const best = (cost) => {
    let k,
      score = 0;
    for (const i of ids) {
      const c = cost(d.fromArray(fixed, i));
      if (c > score) {
        score = c;
        k = i;
      }
    }
    return k;
  };
  const u = ids[0];
  a.fromArray(fixed, u);
  const v = best((t) => t.distanceToSquared(a));
  if (v === undefined) return;
  b.fromArray(fixed, v).sub(a);
  const w = best((t) => t.sub(a).cross(b).lengthSq());
  if (w === undefined) return;
  function coords(src) {
    const e = V().fromArray(src, u),
      x = V().fromArray(src, v).sub(e).normalize();
    const z = V().fromArray(src, w).sub(e).cross(x).normalize();
    return hand.mesh.matrix.clone().makeBasis(x, V().crossVectors(z, x), z).setPosition(e);
  }
  const transform = coords(open).multiply(coords(fixed).invert());
  if (ids.some((k) => d.fromArray(fixed, k).applyMatrix4(transform).distanceTo(a.fromArray(open, k)) > 0.00001)) return;
  const out = open.slice();
  for (const { name, joints, skin } of hand.digits.chains) {
    if (name === 'thumb') continue;
    const length = (src) => {
      let sum = 0;
      for (let i = 0; i < joints.length; i++) {
        joints[i].measure(src);
        if (i) sum += joints[i].bind.distanceTo(joints[i - 1].bind);
      }
      return sum;
    };
    const from = length(open),
      to = length(fixed);
    const regain = Math.min(0.96, Math.max(0, (0.975 - from / to) * 2.14));
    if (!regain) continue;
    const tip = joints[3].bind,
      hinge = joints[2].bind;
    n.subVectors(tip, hinge);
    const turn = -0.77 * ease((regain - 0.46) / 0.47);
    const up = V().set(0, 0, 1);
    for (const { k, mask } of skin) {
      d.fromArray(fixed, k);
      const u = Math.min(1, Math.max(0, a.subVectors(d, hinge).dot(n) / n.lengthSq()));
      const pt = d
        .sub(hinge)
        .applyAxisAngle(up, turn * ease(u))
        .add(hinge);
      b.fromArray(open, k)
        .lerp(pt.applyMatrix4(transform), regain * mask)
        .toArray(out, k);
    }
  }
  hand.relaxedHand = out;
}

// Valid only during presentation, like the finger landmarks.
export const stagedPalm = new WeakMap();

function closeHand(mesh, left, root, open = false, seated = false, end = false) {
  const geo = mesh?.geometry;
  if (!geo) return null;
  const { position, normal } = geo.attributes;
  if (!geo.index || !normal || position.count !== 1098) return null;
  const points = position.array.slice(),
    normals = new Float32Array(points.length);
  if (open) openTips(points, geo.index.array);
  else
    for (let k = 0; k < points.length; k += 3) {
      const i = k + (left ? 1 : 0),
        j = k + (left ? 0 : 1);
      const x = points[i],
        y = points[j],
        r = Math.hypot(x, y);
      // Ease the inside of each finger toward the wrap. Preserve the palm
      // heel, shoulder of the thumb and the entire open cuff on the arm.
      const distal = ease((0.042 - y) / 0.066);
      const thumb = ease((x + 0.006) / 0.024) * ease((points[k + 2] + 0.008) / 0.018);
      const w = (1 - ease((r - 0.055) / 0.025)) * distal * (1 - thumb);
      // Leave the near-contact vertices alone. A curl that reaches the
      // handle itself presses the inside of the first finger through it.
      const pull = Math.min(0.015, Math.max(0, (r - 0.026) * 0.65)) * w;
      if (pull < 1e-6) continue;
      const a =
        Math.atan2(y, x) +
        0.27 * w * ease((-y - 0.005) / 0.021) * ease((x + 0.042) / 0.035) * ease((r - 0.026) / 0.015);
      points[i] = Math.cos(a) * (r - pull);
      points[j] = Math.sin(a) * (r - pull);
    }
  if (seated && !wrapFingers(points, position.array, geo.index.array, left, end)) return null;
  // Recompute area-weighted normals without constructing a new geometry.
  // Even generating a geometry UUID would consume the game's random stream.
  const ids = geo.index.array,
    a = new Vector3(),
    b = new Vector3(),
    c = new Vector3();
  for (let k = 0; k < ids.length; k += 3) {
    a.fromArray(points, 3 * ids[k]);
    b.fromArray(points, 3 * ids[k + 1]).sub(a);
    c.fromArray(points, 3 * ids[k + 2]).sub(a);
    b.cross(c);
    for (let n = k; n < k + 3; n++) {
      const j = 3 * ids[n];
      normals[j] += b.x;
      normals[j + 1] += b.y;
      normals[j + 2] += b.z;
    }
  }
  for (let j = 0; j < normals.length; j += 3) a.fromArray(normals, j).normalize().toArray(normals, j);

  return bind(mesh, root, points, normals);
}

function bind(mesh, root, points, normals, first = 0) {
  const { position, normal } = mesh.geometry.attributes;
  const segments = [];
  function add(attr, offset, values) {
    if (attr && attr.itemSize === 3)
      segments.push({ attr, offset, values, original: attr.array.slice(offset, offset + values.length) });
  }
  add(position, 3 * first, points);
  add(normal, 3 * first, normals);
  const run = mesh.userData.batchRun;
  if (run && run.n === position.count) {
    const attrs = run.mesh.geometry.attributes;
    // The fitted panels stream into the same batch every displayed frame.
    // Keep the source mesh static so rebatching still sees it as eligible.
    attrs.position.setUsage(DynamicDrawUsage);
    attrs.normal?.setUsage(DynamicDrawUsage);
    add(attrs.position, 3 * run.v0, points);
    add(attrs.normal, 3 * run.v0, normals);
    // The depth batch keeps the same rigid slot with its own vertex offset.
    const shadow = root.children.find((node) => node.userData.rigidBatch && node.name === 'rigidShadow');
    const depth = shadow?.geometry.attributes;
    const slot = attrs.aRigid.getX(run.v0);
    const start = depth?.aRigid.array.indexOf(slot) ?? -1;
    if (start >= 0 && depth.aRigid.getX(start + run.n - 1) === slot) {
      depth.position.setUsage(DynamicDrawUsage);
      add(depth.position, 3 * start, points);
    }
  }
  return { mesh, segments, points, normals };
}

// Mark only the changed range in the large rigid batches. An inspector may
// draw without a WebGL upload, in which case the pending range is reusable.
function write(attr, offset, data) {
  attr.array.set(data, offset);
  if (attr.array.length > data.length) {
    let pending = false;
    for (const range of attr.updateRanges) {
      if (range.start <= offset && range.start + range.count >= offset + data.length) pending = true;
    }
    if (!pending) attr.addUpdateRange(offset, data.length);
  }
  attr.needsUpdate = true;
}

function display(hand, points, normals, open, load, writeBase = true, contact = false, refit = false) {
  const fingers = hand.digits;
  if (fingers) {
    fingers.pose(open, load);
    const active = fingers.solve(points, normals);
    presentDigits(hand);
    if (active) {
      points = fingers.points;
      normals = fingers.normals;
    } else if (!writeBase) return;
  } else if (!writeBase) return;
  if (contact) {
    hand.contact ??= new GripContact(hand.mesh);
    points = hand.contact.solve(points, hand.mesh.matrix.elements[14]);
    const offset = hand.offset;
    if (offset && offset.lengthSq()) {
      for (let k = 0; k < points.length; k += 3) {
        points[k] += offset.x;
        points[k + 1] += offset.y;
      }
    }
  }
  if (refit) normals = sectionNormals(hand, points);
  hand.active = true;
  for (const { attr, offset, values } of hand.segments) {
    write(attr, offset, values === hand.points ? points : normals);
  }
}

// A small independent squeeze on top of the full contact fit. Read the
// clip phase only, so replays and every camera share the same pose. Keep
// the exact idle and toss surfaces, including the hand that stays free.
function articulation(p) {
  if (p.state === 'idle') return 0;
  if ((p.state === 'attack' || p.state === 'heavy') && p.atk?.def) {
    const { windup, active, recovery } = p.atk.def;
    const t = p.atk.t,
      peak = windup + 0.5 * active,
      end = windup + active + recovery;
    if (Number.isFinite(t + end)) {
      const press = ease(t / Math.max(0.01, peak)) * ease((end - t) / Math.max(0.01, end - peak));
      return ease(t / 0.06) * ease((end - t) / 0.07) * (1 - 0.58 * press);
    }
  }
  return ease((p.stateT ?? 0.08) / 0.08);
}

// How far the free hand is shut (`?heroStance=`): with a foe locked on it
// is a fist, as in the tuck of a roll, not a hand that hangs loose.
function fist(p) {
  if (refined('heroStance') === '0' || (p.state !== 'idle' && p.state !== 'run')) return 0;
  return Math.min(1, Math.max(0, p.anim.fightW || 0));
}

// The arm lining and the elbow fit can overlap. A later panel still
// has to restore its own normals where the earlier fit changed them.
// Resolve shared ranges once at bind time, including the rigid batches.
function keepSharedNormals(panels) {
  const all = panels.flatMap(panel => panel.segments);
  for (const panel of panels) {
    if (!panel.fixedNormals) continue;
    panel.segments = panel.segments.filter(segment => {
      const { attr, offset, original, values } = segment;
      if (values !== panel.fixedNormals || values.some((n, i) => !Object.is(n, original[i]))) return true;
      return all.some(s => s !== segment && s.attr === attr &&
        s.offset < offset + values.length && offset < s.offset + s.values.length);
    });
  }
}

export class Grip {
  constructor(rig) {
    const opt = new URLSearchParams(globalThis.location?.search);
    this.hands = [];
    this.free = [];
    this.slots = [];
    this.right = new Palm(false);
    this.fill = rig.skins.find((s) => s.fore === rig.arms.R.fore && s.glove && s.cB);
    this.savedHeel = new Vector3();
    this.left = new Palm(true);
    this.sleeves = [];
    if (rig.loadout?.weapon !== 'knight.sword' || opt.get('tripoGloveShut') === '0' || opt.get('gripRoll') === '0')
      return;
    this.hands = [
      closeHand(rig.sword.userData.swordGlove, false, rig.root),
      closeHand(rig.offHand.grip, true, rig.root),
    ].filter(Boolean);
    const layout = this.hands.length === 2 && digitLayout(this.hands[0].mesh);
    if (layout) {
      for (const hand of this.hands) hand.digits = new Digits(layout, hand);
      for (const mesh of [rig.offHand.open, rig.offHand.fingers]) {
        const attrs = mesh?.geometry?.attributes;
        if (attrs?.position?.count !== 1098 || !attrs.normal || mesh.geometry.index?.count !== 1470) continue;
        const hand = bind(mesh, rig.root, attrs.position.array.slice(), attrs.normal.array.slice());
        hand.digits = new Digits(layout, hand);
        relaxedHand(hand, this.hands[1]);
        this.free.push(hand);
      }
    }
    this.slots = [...this.hands, ...this.free];
    {
      const sleeve = makeSleeve(rig, bind);
      this.bracer = makeBracer(rig, bind);
      this.sleeves = [
        sleeve,
        this.bracer,
        ...elbowPanels(rig, bind),
        ...shoulderCloth(rig, bind),
        ...armLinings(rig),
        ...fitCollar(rig, bind),
      ].filter(Boolean);
      keepSharedNormals([...this.slots, ...this.sleeves]);
    }
  }
  // Advance once per actual animation time step. A second eye, inspection
  // pass or paused redraw must read the same finger transforms. Keep
  // the roll's load on the hand in sync with its floor contact.
  stepFree(p, dt, active, seated) {
    this.dropStep = 0;
    if (!active || seated || p.atk?.def?.name === 'risingCrescent') {
      this.gripFlex = this.knuckles = null;
      return;
    }
    const spread = 0.75 * fingerWeight(p) * articulation(p);
    const shut = fist(p),
      goal = spread - (2.8 + spread) * Math.max(this.gatherWeight || 0, 0.9 * shut);
    const limit = 24 * dt;
    const k = this.knuckles ?? shut;
    this.knuckles = k + Math.min(limit / 2.8, Math.max(-limit / 2.8, shut - k));
    const old = this.gripFlex ?? goal;
    this.gripFlex = Math.abs(goal - old) <= limit ? goal : old + Math.sign(goal - old) * limit;
    this.dropStep = Math.min(1, Math.max(0, (spread - this.gripFlex) / (2.8 + spread)));
  }
  prepare(actor, p, dt, fresh) {
    if (this.hands.length !== 2 || this.sleeves.length < 2) return;
    this.right.fit(actor, p, dt, fresh);
    this.left.fit(actor, p, dt, fresh);
    this.transfer = this.bracer && transfer(actor, p);
  }
  fitGrip(hand, p, weight, lift = articulation(p), seated = true) {
    // Allocate the closed variant once per rig. A crossfade applies in
    // rest space so the render pass and its depth copy agree exactly.
    const left = hand.mesh === p.rig.offHand.grip;
    if (!left && this.transfer) weight *= this.transfer.grip;
    const m = hand.mesh.matrix.elements;
    if (weight > 0 && !hand.fit) {
      hand.fit = closeHand(hand.mesh, left, p.rig.root, false, true);
      if (hand.fit) {
        hand.temp = hand.points.slice();
        hand.tilt = hand.normals.slice();
        if (!left) hand.end = closeHand(hand.mesh, false, p.rig.root, false, true, true);
      }
    }
    if (!(weight > 0 && hand.fit)) weight = 0;
    // Follow the drawn slide, including partial two-hand transitions. The
    // right glove over the flare has a wider ring finger and palm web.
    const flare = seated && weight && hand.end ? ease((-m[14] - 0.066) / 0.057) : 0;
    const seat = flare === 1 ? hand.end : hand.fit;
    // A reaching support hand can have a lateral offset even with its
    // fingers closed. Project the grip axis into the drawn glove, keeping
    // the inlet at the sleeve fixed. No changes to the bones or prop.
    const dx = left ? -(m[0] * m[12] + m[1] * m[13]) : 0;
    const dy = left ? -(m[4] * m[12] + m[5] * m[13]) : 0;
    const distance = left && this.left.active ? 0 : Math.hypot(dx, dy);
    const shift = weight && distance > 0.00001 ? weight * Math.min(1, 0.024 / distance) : 0;
    const mix = weight && (weight < 1 || (flare > 0 && flare < 1) || shift);
    if (mix) {
      for (let j = 0; j < hand.points.length; j += 3) {
        for (let k = j; k < j + 3; k++) {
          const x = flare ? hand.fit.points[k] + flare * (hand.end.points[k] - hand.fit.points[k]) : seat.points[k];
          const n = flare ? hand.fit.normals[k] + flare * (hand.end.normals[k] - hand.fit.normals[k]) : seat.normals[k];
          hand.temp[k] = hand.points[k] + weight * (x - hand.points[k]);
          hand.tilt[k] = hand.normals[k] + weight * (n - hand.normals[k]);
        }
        if (shift) {
          const d = (hand.points[j] + hand.points[j + 1]) * Math.SQRT1_2;
          const w = shift * (1 - ease((d - 0.029) / 0.073));
          hand.temp[j] += dx * w;
          hand.temp[j + 1] += dy * w;
        }
        const len = Math.hypot(hand.tilt[j], hand.tilt[j + 1], hand.tilt[j + 2]) || 1;
        for (let k = j; k < j + 3; k++) hand.tilt[k] /= len;
      }
    }
    const pos = !weight ? hand.points : mix ? hand.temp : seat.points;
    const nor = !weight ? hand.normals : mix ? hand.tilt : seat.normals;
    const palm = hand.mesh === p.rig.offHand.grip ? this.left : this.right;
    palm.skin(hand, pos, nor);
    hand.offset = palm.offset;
    const pts = palm.weight ? palm.points : pos,
      ns = palm.weight ? palm.normals : nor;
    const authored = (!left && this.transfer?.authored) || palm.authored || 0;
    let skin = authored ? shapeHand(hand, authored, palm, pts, null, pos) : pts;
    // (`?thrust=e`: the sword leans in his fist, and the fingers it leans on give way: cant.js)
    if (!left && this.cant?.on) skin = this.cant.give(skin);
    // Anticipate a change from the seated glove to the wrist-bound one.
    // The pads stay constrained by the surface while the loose joints
    // start to open. Do not open on an already queued second attack.
    const loose = left ? (this.gripRelease || 0) * 1.22 : 0;
    display(
      hand,
      skin,
      ns,
      0.35 * weight * (1 - weight) * lift + loose,
      weight * lift,
      true,
      seated && !!weight,
      authored
    );
  }

  // During the overlap, use exactly the skin and the digit layout of
  // the seated glove. The held arm is never moved by this preparation.
  armReach(hand, p, curl, points, normals) {
    const { k, slot, offset, local, lead, peel, relief } = this.poseJoin;
    const other = this.hands[1];
    if (!other?.digits || !hand.section || !hand.digits) return false;
    const fit = (other.handGoal ??= closeHand(other.mesh, true, p.rig.root, false, true));
    if (!fit) return false;
    const grip = (other.staged ??= new Palm(true));
    grip.rest.set(0.087236, 0.088047, -0.042221);
    grip.weight = 1;
    grip.cB.copy(local).multiplyScalar(0.116);
    grip.flex.setFromUnitVectors(grip.rest.clone().normalize(), local);
    grip.skin(other, fit.points, fit.normals);
    const full = shapeHand(other, 1, grip, grip.points, null, fit.points);
    const base = other.digits,
      free = hand.digits;
    const forward = offset.length();
    // A quick step can carry the wrist past the grip in one draw.
    // Spread the finger motion over the release as well as the distance.
    const spread = (this.poseJoin.fan ?? 1) * ease(forward / (lead ? 0.079 : 0.05));
    base.pose(1 + 3.8 * spread, 0);
    if (spread > 0) {
      base.set('index', -0.14 - 0.59 * spread, -0.16 - 0.53 * spread, -0.09 - 0.29 * spread);
      base.set('middle', -0.12 - 0.56 * spread, -0.13 - 0.46 * spread, -0.08 - 0.26 * spread);
      base.set('ring', -0.093 - 0.607 * spread, -0.1 - 0.52 * spread, -0.065 - 0.27 * spread);
      base.set('little', -0.07 - 0.65 * spread, -0.09 - 0.55 * spread, -0.052 - 0.26 * spread);
    }
    base.solve(full, fit.normals);
    free.pose(curl, 0);
    free.solve(points, normals);
    const src = curl ? free.points : points;
    const dst = (other.motionScratch ??= src.slice());
    const map = hand.mesh.matrixWorld
      .clone()
      .invert()
      .multiply(p.rig.sword.matrixWorld)
      .multiply(hand.mesh.matrixWorld.clone().makeRotationFromQuaternion(slot));
    const inv = map.clone().invert(),
      v = new Vector3(),
      a = new Vector3();
    const amount = Math.max(
      0.86 * peel,
      Math.min(ease(k / 0.39), Math.max(ease(k * 1.21), ease((0.182 - forward) / 0.092)))
    );
    const pivot = local.clone().multiplyScalar(0.116);
    const staged = (x) => {
      if (relief) x.sub(pivot).applyQuaternion(relief).add(pivot);
      return x.add(offset);
    };
    for (let i = 0; i < dst.length; i += 3) {
      v.fromArray(src, i).applyMatrix4(inv);
      staged(a.fromArray(base.points, i));
      v.lerp(a, amount).toArray(dst, i);
    }
    // Interpolate each link's direction independently of its length.
    // A direct mix of the skin alone shortens the last two fingertips
    // when one pose has opened and the other is still curling.
    if (amount > 0.001 && amount < 0.999) {
      const orig = new Vector3(),
        goal = new Vector3(),
        axis = new Vector3();
      const delta = new Vector3(),
        here = new Vector3(),
        start = new Vector3();
      for (let i = 0; i < free.chains.length; i++) {
        const { joints, skin } = free.chains[i],
          end = base.chains[i].joints;
        const lift = (hand.arc11 ??= joints.map(() => new Vector3()));
        lift[0].set(0, 0, 0);
        for (let j = 0; j < 3; j++) {
          start.copy(joints[j].position).applyMatrix4(inv);
          orig
            .copy(joints[j + 1].position)
            .applyMatrix4(inv)
            .sub(start);
          goal.subVectors(end[j + 1].position, end[j].position);
          if (relief) goal.applyQuaternion(relief);
          axis.copy(orig).lerp(goal, amount);
          const reach = orig.length() + (goal.length() - orig.length()) * amount;
          const gain = Math.max(0, Math.min(0.009, reach - axis.length()));
          lift[j + 1].copy(lift[j]).add(axis.setLength(gain));
        }
        for (const { k, j, mask } of skin) {
          here.fromArray(dst, k);
          start
            .copy(joints[j].position)
            .applyMatrix4(inv)
            .lerp(staged(a.copy(end[j].position)), amount);
          axis
            .copy(joints[j + 1].position)
            .applyMatrix4(inv)
            .lerp(staged(a.copy(end[j + 1].position)), amount)
            .sub(start);
          const length = Math.max(0.00001, axis.lengthSq());
          const u = Math.max(0, Math.min(1, a.subVectors(here, start).dot(axis) / length));
          delta.copy(lift[j]).lerp(lift[j + 1], u);
          here.addScaledVector(delta, mask * 0.87).toArray(dst, k);
        }
      }
    }
    const contact = (other.contact ??= new GripContact(other.mesh));
    const final = contact.solve(dst, 0);
    for (let i = 0; i < final.length; i += 3) v.fromArray(final, i).applyMatrix4(map).toArray(dst, i);
    display(hand, dst, normals, 0, 0, true, false, true);
    const centre = staged(new Vector3()).applyMatrix4(map).applyMatrix4(hand.mesh.matrixWorld);
    const cuff = local.clone().multiplyScalar(0.116).add(offset).applyMatrix4(map).applyMatrix4(hand.mesh.matrixWorld);
    stagedPalm.set(hand.mesh, { cuff, palm: centre, amount });
    return true;
  }
  relax(p, toss) {
    const hand = this.hands[0];
    if (!hand || hand.mesh !== p.rig.sword.userData.swordGlove || !hand.mesh.visible) return;
    // During a throw preserve the complete stock cuff and the planted
    // thumb. Interpolate the knuckles and finger tips on the same slot
    // in the colour and shadow batches. Allocate once on the first toss.
    if (!this.open) {
      this.open = closeHand(hand.mesh, false, p.rig.root, true);
      this.points = hand.points.slice();
      this.normals = hand.normals.slice();
    }
    const w =
      ease((toss.y - 0.025) / 0.47) *
      (0.76 + 0.24 * ease((toss.y - 0.5) / 0.65)) *
      (toss.live ? 1 : ease((toss.eff - 0.5) * 2)) *
      (this.transfer?.open ?? 1);
    for (let i = 0; i < this.points.length; i++) {
      this.points[i] = hand.points[i] + (this.open.points[i] - hand.points[i]) * w;
      this.normals[i] = hand.normals[i] + (this.open.normals[i] - hand.normals[i]) * w;
    }
    const amount = this.transfer?.authored;
    if (amount) {
      const skin = shapeHand(hand, amount, this.right, this.points, null, this.points);
      display(hand, skin, this.normals, w * amount, 0, true, false, true);
    } else display(hand, this.points, this.normals, 0, 0);
  }
  show(p, enabled) {
    const { revToss, toss, bladeRev } = p.anim;
    const weight = handWeight(p);
    for (const sleeve of this.sleeves) {
      // Give the usual cuff fit the last part of the return, as the
      // socket hands back to the previous gesture and its fabric.
      const transfer = enabled && this.transfer && sleeve === this.bracer && (!weight || this.transfer.authored > 0.74);
      if (toss?.eff && !transfer) continue;
      const pose = transfer ? { right: this.transfer } : enabled ? this : null;
      if (!sleeve.fit(p, weight, pose)) continue;
      sleeve.active = true;
      for (const { attr, offset, values } of sleeve.segments) write(attr, offset, values);
    }
    if (!enabled) return 0;
    const reverse = (Number.isFinite(revToss) && revToss < 1) || (bladeRev > 0.0001 && bladeRev < 0.9999);
    if (reverse || toss?.eff > 0) {
      // Only the uncut idle gesture closes the right hand while the
      // prop is airborne. Other releases retain the existing slots.
      for (const hand of this.slots) {
        if (!hand.mesh.visible || !hand.mesh.parent?.visible) continue;
        if (!reverse && hand.mesh === p.rig.sword.userData.swordGlove) {
          const tr = this.transfer;
          if (tr?.slide || (tr && !tr.rising && tr.grip)) this.fitGrip(hand, p, 1, 0, tr.slide);
          else this.relax(p, toss);
        } else {
          const { position, normal } = hand.mesh.geometry.attributes;
          display(hand, position.array, normal.array, 0, 0, false);
        }
      }
      return 0;
    }
    const pressure = fingerWeight(p),
      lift = articulation(p);
    for (const hand of this.free) {
      if (!hand.mesh.visible || !hand.mesh.parent?.visible) continue;
      hand.digits.fist = this.knuckles || 0;
      const spread = 0.75 * pressure * lift;
      const open = this.gripFlex ?? spread - (2.8 + spread) * (this.gatherWeight || 0);
      const fit = this.right.authored || 0;
      const loose = hand.relaxedHand ?? hand.points;
      const points = fit ? shapeHand(hand, fit, null, loose, p.rig.arms.L.fore, loose) : hand.points;
      if (this.poseJoin && this.armReach(hand, p, open, points, hand.normals)) continue;
      display(hand, points, hand.normals, open, 0, !!fit, false, fit);
    }
    let count = 0;
    for (const hand of this.hands) {
      if (!hand.mesh.visible || !hand.mesh.parent?.visible) continue;
      count++;
      this.fitGrip(hand, p, pressure, lift);
    }
    // Keep draw-time wrist measurements on the same surface as the
    // visible glove. The source socket remains authoritative after draw.
    if (this.right.active && this.fill) {
      this.savedHeel.copy(this.fill.cB);
      this.fill.cB.copy(this.right.cB);
      this.moved = true;
    }
    return count;
  }
  restore() {
    if (this.moved) {
      this.fill.cB.copy(this.savedHeel);
      this.moved = false;
    }
    for (const sleeve of this.sleeves) {
      if (!sleeve.active) continue;
      for (const { attr, offset, original } of sleeve.segments) write(attr, offset, original);
      sleeve.active = false;
    }
    for (const hand of this.slots) {
      clearDigits(hand);
      stagedPalm.delete(hand.mesh);
      if (!hand.active) continue;
      for (const { attr, offset, original } of hand.segments) write(attr, offset, original);
      hand.active = false;
    }
  }
}
