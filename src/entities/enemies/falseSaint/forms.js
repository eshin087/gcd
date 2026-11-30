import * as THREE from 'three';
import { limbGeometry, ellipsoidGeometry } from '../../../render/glyphGeometry.js';
import { boxGeometry, sub } from '../../player/heroGeo.js';
import { facet, merge } from './bodyArt.js';

// THE WEAPON FORMS (ADR-320; `?fsForms=a`, the default; `?fsForms=0` the small weapons as they shipped): the
// owner's v04 weapon sheets (docs/art/character-packs-v04/the-false-saint: weapon-materialization-v02,
// cyborg-palms-only-v01, cyborg-heavy-guns-v03) on his rig, as keyed attachments: chrome pieces on his own
// joints that gather, change the silhouette, lock and retract. LOOK ONLY: no hitbox, damage, timing, reach
// or cue reads them; the moves are the ones he had, with their timings (saint.mjs `forms*` proves it).
//
// Before the full frame (phases 2 - 3), the materialization sheet:
//   shotgun   W1, the right hand: two thick bands of mercury roll down onto the wrist, the chrome fingers fold
//             inward like a fan, the bands open into a broad twin-bore block that REPLACES the hand, the two
//             bores lock out; retracts to chrome fingers. Absolution (the palm cannon).
//   mg        W2, the right forearm: a seam opens down its length, three chunky plates slide in sequence over
//             the hand into a long rectangular gun, a narrow square muzzle locks out; the hand is gone while
//             it is out; retracts to chrome fingers. Triptych (the forearm gun's bolts), Crucible's gun.
//   launcher  W3, the LEFT shoulder: three plates peel up off a small bared patch of his shoulder, gather into
//             a short round tube offset out from his face, a ring locks on its mouth; nests back flush. Both
//             hands stay free. Choir (the missile swarm).
// The full frame (phase 4), two separate forms:
//   palm      both hands open first, then the small amber cores in the palms light; shoulders and forearms
//             stay flush. Absolution, Revelation (twin palms, then the core), Verdict (the raised hand).
//   heavy     the twin-barrel module unfolds on the right forearm (two side plates fold out, the barrels slide
//             forward past the hand, which stays), and the single cannon lifts on a strut over the outer cap
//             of the LEFT shoulder, a hand's breadth clear of the helmet, its barrel along the torso's forward
//             through stowage, lift, extension and retraction (it hangs on the chest joint and never turns);
//             the back stays slim (the mortar tubes are not drawn). Triptych, Choir, Kyrie, Crucible's gun.
//
// THE TIMING (keyed on the move's own clock, never the other way round): a form starts when the first beat
// that needs it starts its windup and is LOCKED `FORM_TIME.lead` s before that beat's impact (its release:
// the beam lit, the bolt, the cast), at most `FORM_TIME.form[1]` s after its start; it holds through the move
// and retracts (the stages played backward) in `FORM_TIME.retract` s once the move is over. A form asked for
// by a value alone (a Lab button, Crucible's d.fsGunK) forms in FORM_TIME.free s.
// Stages: `FORM_STAGES[name]` = [gather ends, shape ends] (0..1 of the formation; the lock from shape's end to 1).
//
// THE SURFACE (look.js drives it; the tests read it):
//   buildArmForms(ctx, R, fore, side)   the right forearm's shotgun, gun and heavy module (gear.js buildArms)
//   buildHandCore(ctx, R, parent, at)   the left palm's amber core (the right one is the iris: gear.js)
//   buildShoulderForms(ctx, R, chest)   the left shoulder's launcher and cannon (gear.js buildJacket)
//   formsOn()                           the switch (`?fsForms`)
//   formsFrame(d, D, dt)                every frame (look.js dressSaint): the request, each form's progress,
//                                       its pieces; D.formHideR (the right hand replaced), D.formHand
//                                       ('open' or ''), D.bareR (a chrome hand after a replacement), D.palmLit
//   formPoint(D, name)                  the muzzle a form draws, or null (look.js partPoint)
//   D.forms.list[i] = { name, p, stage, want }   p 0..1 (1 locked), stage 'gather' | 'shape' | 'lock' | ''
//   debug: D.forms.pin = { name, p } holds a form at p (the Lab's `form` buttons, the film rig)

export const FORM_NAMES = Object.freeze(['shotgun', 'mg', 'launcher', 'palm', 'heavy']);
/** formation: share of the time from the beat's start to its impact, inside [min, max] s; locked `lead` s
 *  before the impact; `retract` s back; `free` s for a form asked by a value alone. */
export const FORM_TIME = Object.freeze({ share: 0.75, form: Object.freeze([0.25, 0.7]), lead: 0.1, retract: 0.34, free: 0.45 });
export const FORM_STAGES = Object.freeze({
  shotgun: Object.freeze([0.35, 0.75]),
  mg: Object.freeze([0.3, 0.8]),
  launcher: Object.freeze([0.35, 0.8]),
  palm: Object.freeze([0.45, 0.45]),
  heavy: Object.freeze([0.45, 0.85]),
});
/** Where the cannon sits (chest space, m; his left +X): the mount on the cap, the lift, the barrel's length
 *  stowed / out. `clear`: the least gap to the helmet the tests hold. */
export const CANNON = Object.freeze({ at: Object.freeze([0.2, 0.285, -0.02]), lift: 0.1, out: 0.045, len: Object.freeze([0.17, 0.46]), w: 0.072, h: 0.064, clear: 0.05 });

const k01 = (v) => (v > 0 ? (v < 1 ? v : 1) : 0);
const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);
const seg = (p, a, b) => k01((p - a) / Math.max(1e-4, b - a));
const ease = (t) => t * t * (3 - 2 * t);
/** a snap with a small overshoot (the lock) */
const snap = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 0.18 * Math.sin(Math.PI * t) - (1 - t) * (1 - t) * (1 - t));

/** A tube along +Z (limbGeometry), z0 to z0 + len, radius r (aGUV kept). */
function tube(len, r, z0 = 0, radial = 12) {
  return limbGeometry({ length: len, r0: r, r1: r, radial, rings: 2, capSegs: 1 }).translate(0, 0, z0);
}
/** A ring round +Z (a band / a muzzle's lip): radius R, thickness r. */
function hoop(R, r, z = 0, segs = 16) {
  const g = new THREE.TorusGeometry(R, r, 6, segs);
  g.setAttribute('aGUV', g.attributes.uv.clone());
  g.deleteAttribute('uv');
  g.translate(0, 0, z);
  return g;
}
/** A pivot whose +Z runs along `dir` (parent space), +Y toward `up`. */
function pivotZ(parent, at, dir, up) {
  const o = new THREE.Object3D();
  o.position.set(at[0], at[1], at[2]);
  const z = new THREE.Vector3(...dir).normalize();
  const y = new THREE.Vector3(...up);
  y.addScaledVector(z, -y.dot(z)).normalize();
  const x = new THREE.Vector3().crossVectors(y, z);
  o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  parent.add(o);
  return o;
}
function node(parent, x = 0, y = 0, z = 0) {
  const o = new THREE.Object3D();
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}
function hide(list) {
  for (const m of list) m.visible = false;
}

function put(F, name, pieces) {
  const f = { name, p: 0, stage: '', want: false, shown: false, drawn: -1, meshes: [], ...pieces };
  F.by[name] = f;
  F.list = FORM_NAMES.map((n) => F.by[n]).filter(Boolean);
  return f;
}
function formsOf(R) {
  if (!R.forms) {
    R.forms = { list: [], by: {}, pin: null, act: null, actName: '', req: '', free: false, t0: 0, t1: 0 };
    // (the palm and heavy forms are values only: the palm opens the hands and lights the cores, the heavy
    // drives the arm's module and the shoulder's cannon, `heavyArm` / `cannon`)
    put(R.forms, 'palm', {});
    put(R.forms, 'heavy', {});
  }
  return R.forms;
}
function addForm(R, name, pieces) {
  return put(formsOf(R), name, pieces);
}

// ================================================================= the build (gear.js calls these)
/** The right forearm's forms (fore space: -Y down the forearm to the wrist at -DIM.foreArm; +X his left). */
export function buildArmForms(ctx, R, fore, foreLen) {
  const { M } = ctx;
  const keep = [];
  const mk = (parent, g, mat, x = 0, y = 0, z = 0) => {
    const m = ctx.mesh(parent, g, mat, x, y, z);
    m.visible = false;
    keep.push(m);
    return m;
  };
  // (every form's frame: +Z down the forearm, +Y his forward (the back of the hand's edge), +X his left)
  // ---- W1 the shotgun hand: on the wrist
  {
    const base = pivotZ(fore, [0, -foreLen + 0.01, 0], [0, -1, 0], [0, 0, 1]);
    const bands = [0, 1].map((i) => {
      const n = node(base, 0, 0, -0.05);
      const g = merge([sub(facet(hoop(0.05, 0.012, 0, 14)), 0), ...[0, 1, 2].map((j) => sub(facet(boxGeometry(0.012, 0.012, 0.02, Math.cos(j * 2.09) * 0.06, Math.sin(j * 2.09) * 0.06, 0)), 1))]);
      return { n, m: mk(n, g, M.bevel), i };
    });
    // the fan: four chrome fingers and a thumb, spread in the hand's plane (across +Y), folding in
    const fan = [-1.5, -0.5, 0.5, 1.5, 2.6].map((k, i) => {
      const n = node(base, 0, k * 0.017, 0.012);
      const len = i === 4 ? 0.06 : 0.085 - Math.abs(k) * 0.006;
      const m = mk(n, sub(facet(boxGeometry(0.014, 0.015, len, 0, 0, len / 2)), i & 1), M.armor);
      return { n, m, k, i };
    });
    const blockN = node(base, 0, 0, 0.0);
    const block = mk(blockN, merge([
      sub(facet(boxGeometry(0.074, 0.104, 0.118, 0, 0, 0.059)), 0),
      sub(facet(boxGeometry(0.08, 0.06, 0.03, 0, 0, 0.02)), 1),
    ]), M.armor);
    const bores = [-1, 1].map((s) => {
      const n = node(base, 0, s * 0.026, 0.07);
      const g = merge([sub(tube(0.07, 0.021, 0, 12), 0), sub(facet(hoop(0.021, 0.005, 0.07, 12)), 1)]);
      const m = mk(n, g, M.trim);
      const hole = mk(n, ellipsoidGeometry(0.014, 0.014, 0.003, { widthSegs: 10, heightSegs: 3 }), M.eye, 0, 0, 0.073);
      return { n, m, hole, s };
    });
    const muzzle = node(base, 0, 0, 0.19);
    muzzle.name = 'fs.pt.shotgun';
    addForm(R, 'shotgun', { hand: true, base, bands, fan, blockN, block, bores, muzzle, meshes: [...bands.map((b) => b.m), ...fan.map((f) => f.m), block, ...bores.flatMap((b) => [b.m, b.hole])] });
  }
  // ---- W2 the machine-gun arm: from the elbow over the hand
  {
    const base = pivotZ(fore, [0, -0.02, 0], [0, -1, 0], [0, 0, 1]);
    const seam = [-1, 1].map((s) => {
      const n = node(base, -0.056, s * 0.006, 0.04);
      return { n, s, m: mk(n, sub(facet(boxGeometry(0.008, 0.008, 0.17, 0, 0, 0.085)), 1), M.bevel) };
    });
    const plates = [0, 1, 2].map((i) => {
      const n = node(base, -0.008, 0, 0.04);
      const g = merge([
        sub(facet(boxGeometry(0.108, 0.096, 0.094, 0, 0, 0)), i & 1),
        sub(facet(boxGeometry(0.02, 0.1, 0.03, -0.058, 0, 0.02)), 1 - (i & 1)),
      ]);
      return { n, i, m: mk(n, g, M.armor), z: 0.125 + i * 0.094 };
    });
    const mzN = node(base, -0.008, 0, 0.33);
    const mz = mk(mzN, merge([sub(facet(boxGeometry(0.034, 0.034, 0.11, 0, 0, 0.055)), 0), sub(facet(boxGeometry(0.046, 0.046, 0.016, 0, 0, 0.1)), 1)]), M.trim);
    const hole = mk(mzN, ellipsoidGeometry(0.011, 0.011, 0.003, { widthSegs: 8, heightSegs: 3 }), M.eye, 0, 0, 0.109);
    const muzzle = node(mzN, 0, 0, 0.112);
    muzzle.name = 'fs.pt.mg';
    addForm(R, 'mg', { hand: true, base, seam, plates, mzN, mz, hole, muzzle, meshes: [...seam.map((s) => s.m), ...plates.map((p) => p.m), mz, hole] });
  }
  // ---- the heavy form's arm: the twin-barrel module on the outer forearm (the hand stays)
  {
    const base = pivotZ(fore, [0, -0.02, 0], [0, -1, 0], [0, 0, 1]);
    const houseN = node(base, -0.074, 0, 0.13);
    const house = mk(houseN, merge([
      sub(facet(boxGeometry(0.058, 0.09, 0.2, 0, 0, 0)), 0),
      sub(facet(boxGeometry(0.03, 0.05, 0.16, -0.03, 0, 0.01)), 1),
    ]), M.armor);
    const wings = [-1, 1].map((s) => {
      const n = node(houseN, -0.02, s * 0.046, 0.0);
      const m = mk(n, sub(facet(boxGeometry(0.056, 0.008, 0.18, -0.028, 0, 0)), 1), M.armor);
      return { n, m, s };
    });
    const barrels = [-1, 1].map((s) => {
      const n = node(base, -0.078, s * 0.028, 0.05);
      const g = merge([sub(tube(0.2, 0.024, 0, 12), 0), sub(facet(hoop(0.024, 0.006, 0.2, 12)), 1)]);
      const m = mk(n, g, M.trim);
      const hole = mk(n, ellipsoidGeometry(0.016, 0.016, 0.003, { widthSegs: 10, heightSegs: 3 }), M.eye, 0, 0, 0.203);
      return { n, m, hole, s };
    });
    const muzzle = node(base, -0.078, 0, 0.26);
    muzzle.name = 'fs.pt.heavyR';
    addForm(R, 'heavyArm', { base, houseN, house, wings, barrels, muzzle, meshes: [house, ...wings.map((w) => w.m), ...barrels.flatMap((b) => [b.m, b.hole])] });
  }
  return keep;
}

/** An amber core in an open palm (the left; the right is the iris, gear.js): parent the palm's pivot, +Y out
 *  of the palm. */
export function buildHandCore(ctx, R, parent, at, dir) {
  const { M } = ctx;
  const p = pivotZ(parent, at, dir, [0, 0, 1]);
  const ring = ctx.mesh(p, sub(facet(hoop(0.019, 0.004, 0, 12)), 1), M.trim);
  const core = ctx.mesh(p, ellipsoidGeometry(0.011, 0.011, 0.0035, { widthSegs: 10, heightSegs: 4 }), M.gem, 0, 0, 0.001);
  ring.visible = core.visible = false;
  formsOf(R).coreL = { meshes: [ring, core], pivot: p };
  return [ring, core];
}

/** The left shoulder's forms (chest space: +X his left, +Y up, +Z forward; the shoulder joint at
 *  ±0.178, 0.215). Both hang on the chest joint: they turn with his torso and never with his arm. */
export function buildShoulderForms(ctx, R, chest) {
  const { M } = ctx;
  const keep = [];
  const mk = (parent, g, mat, x = 0, y = 0, z = 0) => {
    const m = ctx.mesh(parent, g, mat, x, y, z);
    m.visible = false;
    keep.push(m);
    return m;
  };
  // ---- W3 the shoulder launcher (phase 3)
  {
    const base = node(chest, 0.2, 0.282, -0.02);
    // three plates, each hinged at its back edge on the cap; flat on it at rest
    const plates = [-0.5, 0, 0.5].map((az, i) => {
      const n = node(base, 0, 0, 0);
      const g = sub(facet(boxGeometry(0.05, 0.007, 0.075, 0, 0, 0.0375)), i & 1);
      const m = mk(n, g, M.armor);
      // the keys: rest (flat, fanned on the cap), peel (upright, fanned), wrap (round the tube)
      const rest = { p: new THREE.Vector3(Math.sin(az) * 0.03, 0, -0.03 + Math.cos(az) * 0.004), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, az, 0)) };
      const peel = { p: new THREE.Vector3(Math.sin(az) * 0.045, 0.01, -0.03), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.25, az * 1.3, 0, 'YXZ')) };
      return { n, m, i, az, rest, peel, wrap: { p: new THREE.Vector3(), q: new THREE.Quaternion() } };
    });
    // the tube's frame: up off the cap, out from his face, pointing forward and up
    const tubeN = node(base, 0.035, 0.075, 0.0);
    const aim = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5, 0.14, 0, 'YXZ'));
    const tubeM = mk(tubeN, merge([sub(tube(0.15, 0.04, -0.06, 14), 0), sub(facet(boxGeometry(0.03, 0.03, 0.05, 0, -0.04, -0.02)), 1)]), M.armor);
    const lipN = node(tubeN, 0, 0, 0.09);
    const lip = mk(lipN, merge([sub(facet(hoop(0.043, 0.008, 0, 14)), 1)]), M.bevel);
    const hole = mk(lipN, ellipsoidGeometry(0.032, 0.032, 0.004, { widthSegs: 12, heightSegs: 3 }), M.eye, 0, 0, -0.004);
    // (the plates' wrap keys: round the tube's axis at 120 degrees, in the base's space)
    // (a plate's own +Y (its face) turned out along the radius at angle a, its length (+Z) along the tube)
    plates.forEach((P, i) => {
      const a = i * 2.094 + 0.5;
      P.wrap.q.copy(aim).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, a - Math.PI / 2)));
      P.wrap.p.set(Math.cos(a) * 0.044, Math.sin(a) * 0.044, -0.05).applyQuaternion(aim).add(tubeN.position);
    });
    const muzzle = node(lipN, 0, 0, 0.02);
    muzzle.name = 'fs.pt.launcher';
    addForm(R, 'launcher', { base, plates, tubeN, tubeM, aim, lipN, lip, hole, muzzle, meshes: [...plates.map((p) => p.m), tubeM, lip, hole] });
  }
  // ---- the heavy form's cannon (phase 4): stowed low on the cap, lifted, the barrel run out
  {
    const C = CANNON;
    const base = node(chest, C.at[0], C.at[1], C.at[2]);
    const strutN = node(base, 0, 0, 0);
    const strut = mk(strutN, merge([sub(facet(boxGeometry(0.026, 1, 0.03, 0, 0.5, 0)), 0), sub(ellipsoidGeometry(0.022, 0.022, 0.022, { widthSegs: 8, heightSegs: 6 }).translate(0, 1, 0), 1)]), M.bevel);
    const bodyN = node(base, 0, 0.035, 0);
    const body = mk(bodyN, merge([
      sub(facet(boxGeometry(C.w, C.h, 0.17, 0, 0, 0.0)), 0),
      sub(facet(boxGeometry(C.w * 0.7, C.h * 0.4, 0.12, 0, C.h * 0.6, -0.01)), 1),
    ]), M.armor);
    // the barrel: two telescoping boxes along +Z, the chevrons on its top, the muzzle block
    const b1N = node(bodyN, 0, 0, 0.0);
    const b1 = mk(b1N, sub(facet(boxGeometry(C.w * 0.82, C.h * 0.8, 0.16, 0, 0, 0.08)), 1), M.armor);
    const b2N = node(b1N, 0, 0, 0.0);
    const b2 = mk(b2N, merge([
      sub(facet(boxGeometry(C.w * 0.66, C.h * 0.64, 0.16, 0, 0, 0.08)), 0),
      sub(facet(boxGeometry(C.w * 0.78, C.h * 0.78, 0.024, 0, 0, 0.16)), 1),
    ]), M.trim);
    const chev = mk(b1N, merge([-1, 1].map((s) => sub(facet(boxGeometry(0.008, 0.006, 0.05, s * 0.012, C.h * 0.42, 0.1, 0, s * 0.55, 0)), 1))), M.bevel);
    const hole = mk(b2N, ellipsoidGeometry(0.018, 0.016, 0.003, { widthSegs: 10, heightSegs: 3 }), M.eye, 0, 0, 0.173);
    const muzzle = node(b2N, 0, 0, 0.18);
    muzzle.name = 'fs.pt.cannon';
    addForm(R, 'cannon', { base, strutN, strut, bodyN, body, b1N, b1, b2N, b2, chev, hole, muzzle, meshes: [strut, body, b1, b2, chev, hole] });
  }
  return keep;
}

// ================================================================= the switch
let ON = null;
/** set by look.js (its switch reader), so this file does not import look.js */
export function setFormsSwitch(fn) {
  ON = fn;
}
export const formsOn = () => (ON ? !!ON() : true);

// ================================================================= every frame
/** The form a beat needs, by phase, or ''. */
function formOfBeat(D, ph) {
  if (!D) return '';
  if (D.fsCannon || D.fsLance) return ph >= 4 ? 'palm' : D.fsCannon?.kind === 'palm' ? 'shotgun' : '';
  if (D.fsBolt) return ph >= 4 ? 'heavy' : 'mg';
  if (D.fsMissile) return ph >= 4 ? 'heavy' : 'launcher';
  if (D.fsMortar) return 'heavy';
  return '';
}

/** What is asked now: { name, t0, t1 } on F (act time; t1 the lock) or by value (F.free). */
function request(d, F, ph) {
  F.req = '';
  F.free = false;
  const a = d.brain?.act;
  if (d.mode === 'act' && a && !a.def?.transition) {
    // the move's first beat that needs a form sets it, its start and its lock
    let first = null, name = '';
    for (const b of a.beats) {
      const n = formOfBeat(b.def, ph);
      if (n) {
        first = b;
        name = n;
        break;
      }
    }
    if (first) {
      if (F.act !== a || F.actName !== name) {
        F.act = a;
        F.actName = name;
        const T = FORM_TIME, t0 = fin(first.start, a.t), imp = fin(first.impact, t0 + 0.6);
        const dur = Math.min(T.form[1], Math.max(T.form[0], (imp - t0) * T.share));
        F.t0 = t0;
        F.t1 = Math.min(t0 + dur, imp - T.lead);
        if (!(F.t1 > F.t0 + 0.05)) F.t1 = F.t0 + 0.05;
      }
      F.req = name;
      return;
    }
  }
  F.act = null;
  F.actName = '';
  // asked by a value alone (Crucible's gun, the Lab): formed in FORM_TIME.free s
  if (k01(fin(d.fsGunK)) > 0.05) F.req = ph >= 4 ? 'heavy' : 'mg';
  else if (k01(fin(d.fsPetalK)) > 0.05) F.req = ph >= 4 ? 'heavy' : 'launcher';
  else if (k01(fin(d.fsTubeK)) > 0.05 && ph >= 4) F.req = 'heavy';
  else if (k01(fin(d.fsPalmK)) > 0.05) F.req = ph >= 4 ? 'palm' : 'shotgun';
  F.free = !!F.req;
}

const _q = new THREE.Quaternion();

/** One frame of the forms. D the dress record; returns nothing (fields on D). */
export function formsFrame(d, D, dt) {
  const F = D.forms;
  if (!F) return;
  const ph = Math.min(4, Math.max(1, fin(d.dressPhase, 1) | 0));
  // (from phase 2: the fight opens on a man with no weapon showing)
  const on = formsOn() && d.mode !== 'dead' && ph >= 2;
  if (on) request(d, F, ph);
  else {
    F.req = '';
    F.act = null;
  }
  const a = F.act;
  const step = Math.max(0, Math.min(0.1, fin(dt)));
  // the heavy form drives two rigs (the arm's module, the shoulder's cannon) with one value
  for (const f of F.list) {
    const want = F.req === f.name;
    f.want = want;
    if (F.pin?.name === f.name) f.p = k01(fin(F.pin.p));
    else if (want && !F.free && a) f.p = Math.max(f.p, k01((a.t - F.t0) / Math.max(1e-3, F.t1 - F.t0)));
    else if (want) f.p = Math.min(1, f.p + step / FORM_TIME.free);
    else if (F.pin && F.pin.name !== f.name) f.p = 0;
    else f.p = Math.max(0, f.p - step / FORM_TIME.retract);
    const S = FORM_STAGES[f.name];
    f.stage = f.p <= 0 ? '' : f.p < S[0] ? 'gather' : f.p < S[1] ? 'shape' : 'lock';
  }
  const by = F.by;
  // a hand replaced, once: chrome fingers from then on (the reveal keeps them)
  if ((by.shotgun?.p ?? 0) > 0.3 || (by.mg?.p ?? 0) > 0.5) D.bareR = true;
  D.formHideR = (by.shotgun?.p ?? 0) > 0.16 || (by.mg?.p ?? 0) > 0.62;
  const palm = by.palm?.p ?? 0;
  D.formHand = palm > 0.02 ? 'open' : '';
  D.palmLit = seg(palm, FORM_STAGES.palm[0], 1);
  // the launcher's patch: bared once it has peeled (look.js keeps it)
  if ((by.launcher?.p ?? 0) > 0.1) D.bareShoulderL = true;
  drawShotgun(by.shotgun);
  drawMg(by.mg);
  drawLauncher(by.launcher);
  drawHeavy(by.heavy, F.by.heavyArm, F.by.cannon);
}

function show(f, on) {
  if (f.shown === on) return;
  f.shown = on;
  for (const m of f.meshes) m.visible = on;
}

function drawShotgun(f) {
  if (!f) return;
  if (f.p === f.drawn) return;
  f.drawn = f.p;
  const p = f.p, [g1, g2] = FORM_STAGES.shotgun;
  if (p <= 0) return show(f, false);
  show(f, true);
  const gA = ease(seg(p, 0, g1)), sA = ease(seg(p, g1, g2)), lA = snap(seg(p, g2, 1));
  // the bands: roll down the wrist (spinning), then open out to the block's ends
  for (const b of f.bands) {
    b.n.position.z = -0.06 + b.i * 0.025 + gA * 0.05 + sA * (b.i ? 0.075 : 0.0);
    b.n.rotation.z = (gA + sA) * (b.i ? -3.2 : 3.2);
    const r = (0.35 + 0.65 * gA) * (1 + 0.32 * sA);
    b.n.scale.set(r, r, 1 + 0.6 * sA);
  }
  // the fan: spread, then folding inward (the fingers flatten toward the middle and shorten)
  for (const s of f.fan) {
    const fold = gA;
    s.n.position.y = s.k * 0.017 * (1 - 0.85 * fold);
    s.n.rotation.x = -s.k * 0.16 * (1 - fold);
    s.n.scale.set(1, 1, Math.max(0.05, 1 - 0.65 * fold - 0.35 * sA));
    s.m.visible = p < g2;
  }
  // the block grows from the wrist out
  const bs = 0.08 + 0.92 * sA;
  f.blockN.scale.set(0.4 + 0.6 * sA, 0.3 + 0.7 * sA, bs);
  f.block.visible = sA > 0.01;
  // the two bores lock out with a snap
  for (const b of f.bores) {
    b.n.position.z = 0.06 * sA + 0.05 * lA;
    b.n.scale.setScalar(Math.max(0.01, sA));
    b.m.visible = b.hole.visible = sA > 0.2;
  }
}

function drawMg(f) {
  if (!f) return;
  if (f.p === f.drawn) return;
  f.drawn = f.p;
  const p = f.p, [g1, g2] = FORM_STAGES.mg;
  if (p <= 0) return show(f, false);
  show(f, true);
  const gA = ease(seg(p, 0, g1)), sR = seg(p, g1, g2), lA = snap(seg(p, g2, 1));
  // the seam opens along the forearm
  for (const s of f.seam) s.n.position.y = s.s * (0.006 + 0.03 * gA);
  // three plates slide in sequence from the elbow over the hand
  for (const P of f.plates) {
    const u = ease(seg(sR, P.i * 0.25, P.i * 0.25 + 0.5));
    P.n.position.z = 0.04 + (P.z - 0.04) * u;
    const sc = 0.45 + 0.55 * u;
    P.n.scale.set(sc, sc, 0.6 + 0.4 * u);
    P.m.visible = u > 0.01;
  }
  // the narrow muzzle locks out
  f.mzN.position.z = 0.28 + 0.06 * lA;
  f.mzN.scale.setScalar(Math.max(0.01, seg(sR, 0.7, 1)));
  f.mz.visible = f.hole.visible = sR > 0.7;
}

function drawLauncher(f) {
  if (!f) return;
  if (f.p === f.drawn) return;
  f.drawn = f.p;
  const p = f.p, [g1, g2] = FORM_STAGES.launcher;
  if (p <= 0) return show(f, false);
  show(f, true);
  const gA = ease(seg(p, 0, g1)), sA = ease(seg(p, g1, g2)), lA = snap(seg(p, g2, 1));
  for (const P of f.plates) {
    // rest → peel (gather) → wrap (shape)
    P.n.position.lerpVectors(P.rest.p, P.peel.p, gA).lerp(P.wrap.p, sA);
    _q.slerpQuaternions(P.rest.q, P.peel.q, gA);
    P.n.quaternion.copy(_q).slerp(P.wrap.q, sA);
  }
  // the tube grows inside the wrapping plates, turns onto its aim, its lip locks
  const ts = Math.max(0.01, sA);
  f.tubeN.quaternion.copy(f.aim);
  f.tubeN.scale.set(ts, ts, 0.3 + 0.7 * sA);
  f.tubeM.visible = sA > 0.02;
  f.lipN.position.z = 0.07 + 0.025 * lA;
  f.lipN.scale.setScalar(Math.max(0.01, lA));
  f.lip.visible = f.hole.visible = lA > 0.02;
}

function drawHeavy(f, A, C) {
  if (!f || !A || !C) return;
  const p = f.p;
  if (p === f.drawn) return;
  f.drawn = p;
  const [g1, g2] = FORM_STAGES.heavy;
  if (p <= 0) {
    show(A, false);
    show(C, false);
    return;
  }
  show(A, true);
  show(C, true);
  const gA = ease(seg(p, 0, g1)), sA = ease(seg(p, g1, g2)), lA = snap(seg(p, g2, 1));
  // the arm: the housing rises off the forearm, its two side plates fold out, the barrels run forward
  A.houseN.scale.set(0.25 + 0.75 * gA, 0.6 + 0.4 * gA, 0.7 + 0.3 * gA);
  for (const w of A.wings) w.n.rotation.z = w.s * (0.05 + 1.0 * gA - 0.45 * sA);
  for (const b of A.barrels) {
    b.n.position.z = 0.05 + 0.14 * sA + 0.03 * lA;
    b.n.scale.setScalar(Math.max(0.01, 0.5 + 0.5 * gA));
    b.m.visible = b.hole.visible = gA > 0.3;
  }
  // the cannon: lifted on its strut (up and out over the cap), the barrel run out, locked; the barrel's
  // direction is the chest's +Z throughout (no rotation anywhere in its chain)
  const K = CANNON, lift = gA * K.lift, out = gA * K.out;
  C.strutN.scale.set(1, Math.max(0.001, lift + 0.02), 1);
  C.strutN.position.x = out * 0.5;
  C.bodyN.position.set(out, 0.035 + lift, 0);
  const ext = (K.len[1] - K.len[0]) * sA;
  C.b1N.position.z = 0.02 + ext * 0.5 - 0.015 * (lA - Math.min(1, lA));
  C.b2N.position.z = ext * 0.5 + 0.01 * lA;
  C.b1.visible = C.chev.visible = true;
  C.b2.visible = C.hole.visible = sA > 0.05;
}

/** The muzzle a form draws now (its marker), or null when no form that has one is out. */
export function formPoint(D, name) {
  const F = D?.forms;
  if (!F || !formsOn()) return null;
  const by = F.by;
  if (name === 'palmR' && (by.shotgun?.p ?? 0) > 0.5) return by.shotgun.muzzle;
  // (the palm form: the left palm's amber core; the right's is the iris, partPoint's own palmR)
  if (name === 'palmL' && (by.palm?.p ?? 0) > 0.3 && F.coreL?.pivot) return F.coreL.pivot;
  if (name === 'gunR') {
    if ((by.mg?.p ?? 0) > 0.5) return by.mg.muzzle;
    if ((by.heavy?.p ?? 0) > 0.5) return by.heavyArm?.muzzle ?? null;
  }
  if (name === 'shoulderR' || name === 'shoulderL' || name === 'mortar') {
    if ((by.launcher?.p ?? 0) > 0.5 && name !== 'mortar') return by.launcher.muzzle;
    if ((by.heavy?.p ?? 0) > 0.5) return by.cannon?.muzzle ?? null;
  }
  return null;
}

/** Back to nothing out (a reset): every form at 0, drawn. */
export function formsReset(D) {
  const F = D?.forms;
  if (!F) return;
  for (const f of Object.values(F.by)) {
    f.p = 0;
    f.drawn = -1;
    if (f.meshes) show(f, false);
  }
  F.act = null;
  F.req = '';
  F.pin = null;
  D.bareR = false;
  D.bareShoulderL = false;
  D.formHideR = false;
  D.formHand = '';
  D.palmLit = 0;
}

void hide;
