import * as THREE from 'three';
import { limbGeometry, ellipsoidGeometry } from '../../../render/glyphGeometry.js';
import { boxGeometry, sub } from '../../player/heroGeo.js';
import { facet, merge } from './bodyArt.js';
import { formsFx, formsFxReset } from './formsFx.js';

// THE WEAPON FORMS (ADR-320; `?fsForms=a`, the default; `?fsForms=0` the small weapons as they shipped), rebuilt
// after the owner's armour references and their heavy-gun sheet (ADR-saint-forms-v2, 2026-11-30: "the types of
// weapons i want the boss to make when he transforms ... clear that these are transformation happening and a gun
// appears"): CHUNKY guns on a slim chrome body. Boxy receivers, twin barrels, ribbed casings, a drum magazine fed
// by a hose, a scoped long rifle, a missile box on a strut. Every gun is keyed attachments on his own joints,
// LOOK ONLY: no hitbox, damage, timing, reach or cue reads them (saint.mjs `chrome*` proves it).
//
// HOW A GUN FORMS (the owner's pick: "code swarm, then plates lock"):
//   gather   tiny code letters pour off his body and swarm into the gun's volume (formsFx.js); the core block
//            starts to print in from nothing at its end
//   shape    the plates fly in and unfold onto the core one after another (each part its own slice of the
//            stage, from an offset / a turn / a scale to its place)
//   lock     the last parts (barrels, muzzles, a lid) snap out with an overshoot; sparks spit from the seams
//            and the clamp sounds (formsFx.js); the gun is locked: the shot may leave it
// The FIRST time each gun forms in a fight it takes the whole windup to do it (FORM_TIME.firstShare / first),
// later ones the quick time; either way it locks FORM_TIME.lead s before the beat's release.
//
// The guns (by phase; the moves keep their timings):
//   shotgun   P2-3, the right hand: a twin-bore block with a ribbed top replaces the hand. Absolution.
//   mg        P2-3, the drum-fed BOLTER (the owner's pick): a boxy two-handed rifle over the right forearm, the
//             drum under its front fed by a hose into his arm, the left hand on its foregrip. Triptych,
//             Crucible's gun. (The name stays `mg`: the tests, the Lab and partPoint read it.)
//   launcher  P3, a missile box on a strut over the LEFT shoulder (the sheet's box): plates peel off the
//             shoulder, the box closes round them, the front lid opens on six tubes. Choir.
//   palm      P4, both hands open, then the amber cores light. Absolution, Revelation.
//   heavy     P4, an assault cannon on the right forearm (twin barrels in a housing with splayed side plates,
//             an ammo box on its back) and the long cannon lifted on its strut over the LEFT shoulder (the
//             sheet's "deployed"). Triptych, Choir, Kyrie, Crucible's gun.
//   rifle     P4, the LONG RIFLE (the owner's pick): a receiver along the right forearm, a scope that flips up
//             onto it, a barrel that telescopes out in three sections and a silencer that screws on. Verdict
//             (its red sight homes in from the muzzle, the slug leaves it at the lock).
//
// THE TIMING (keyed on the move's own clock, never the other way round): a form starts when the first beat
// that needs it starts its windup and is LOCKED `FORM_TIME.lead` s before that beat's impact (its release: the
// beam lit, the bolt, the cast), at most `form[1]` s (`first` the first time) after its start; it holds through
// the move and retracts (the stages played backward) in `retract` s once the move is over. A form asked for by a
// value alone (a Lab button, Crucible's d.fsGunK) forms in `free` s.
// Stages: `FORM_STAGES[name]` = [gather ends, shape ends] (0..1 of the formation; the lock from shape's end to 1).
//
// THE SURFACE (look.js drives it; the tests read it):
//   buildArmForms(ctx, R, fore, side)   the right forearm's shotgun, bolter, heavy module and rifle (gear.js)
//   buildHandCore(ctx, R, parent, at)   the left palm's amber core (the right one is the iris: gear.js)
//   buildShoulderForms(ctx, R, chest)   the left shoulder's launcher and cannon (gear.js buildJacket)
//   formsOn()                           the switch (`?fsForms`)
//   formsFrame(d, D, dt)                every frame (look.js dressSaint): the request, each form's progress, its
//                                       parts, the effects (formsFx.js); D.formHideR (the right hand replaced),
//                                       D.formHand ('open' or ''), D.bareR (a chrome hand after a replacement),
//                                       D.palmLit, D.formGrip (the bolter's foregrip, for the left hand)
//   formPoint(D, name)                  the muzzle a form draws, or null (look.js partPoint)
//   D.forms.list[i] = { name, p, stage, want, parts }   p 0..1 (1 locked), stage 'gather' | 'shape' | 'lock' | ''
//   debug: D.forms.pin = { name, p } holds a form at p (the Lab's `form` buttons, the film rig)

export const FORM_NAMES = Object.freeze(['shotgun', 'mg', 'launcher', 'palm', 'heavy', 'rifle']);
/** formation: share of the time from the beat's start to its impact, inside [min, max] s (`firstShare` / `first`
 *  the first time a gun forms in a fight); locked `lead` s before the impact; `retract` s back; `free` s for a
 *  form asked by a value alone. */
export const FORM_TIME = Object.freeze({ share: 0.75, form: Object.freeze([0.25, 0.7]), firstShare: 1, first: 1.4, lead: 0.1, retract: 0.34, free: 0.45 });
export const FORM_STAGES = Object.freeze({
  shotgun: Object.freeze([0.3, 0.72]),
  mg: Object.freeze([0.3, 0.74]),
  launcher: Object.freeze([0.3, 0.74]),
  palm: Object.freeze([0.45, 0.45]),
  heavy: Object.freeze([0.3, 0.74]),
  rifle: Object.freeze([0.28, 0.66]),
});
/** Where the cannon sits (chest space, m; his left +X): the mount on the cap, the lift, the barrel's length
 *  stowed / out. `clear`: the least gap to the helmet the tests hold. */
export const CANNON = Object.freeze({ at: Object.freeze([0.215, 0.29, -0.03]), lift: 0.11, out: 0.05, len: Object.freeze([0.22, 0.6]), w: 0.094, h: 0.084, clear: 0.05 });

const k01 = (v) => (v > 0 ? (v < 1 ? v : 1) : 0);
const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);
const seg = (p, a, b) => k01((p - a) / Math.max(1e-4, b - a));
const ease = (t) => t * t * (3 - 2 * t);
/** a snap with a small overshoot (the lock) */
const snap = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 0.18 * Math.sin(Math.PI * t) - (1 - t) * (1 - t) * (1 - t));

/** non-indexed (merge needs one kind; a box is faceted, a round part keeps its normals) */
const nx = (g) => {
  const o = g.index ? g.toNonIndexed() : g;
  if (!o.attributes.normal) o.computeVertexNormals();
  return o;
};
/** A tube along +Z (limbGeometry), z0 to z0 + len, radius r (aGUV kept). */
function tube(len, r, z0 = 0, radial = 12) {
  return nx(limbGeometry({ length: len, r0: r, r1: r, radial, rings: 2, capSegs: 1 })).translate(0, 0, z0);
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

// ================================================================= a gun's own frame
/**
 * A gun's frame: s across it, u UP out of its top, z along it (the muzzle's way). `up` says which of the
 * pivot's axes is the gun's top in the pose that fires it ('y', or '-x': the forearm's pivot has its -X up when
 * the hand is half-closed on a gun, its +Y up with the hand open; measured on the rig, ADR-saint-forms-v2).
 */
function frame(up) {
  const Y = up === 'y';
  /** [s, u, z] → the pivot's [x, y, z] */
  const at = (s, u, z) => (Y ? [s, u, z] : [-u, s, z]);
  /** a box: ws across, hu tall, lz long, its centre [s, u, z], faceted */
  const box = (ws, hu, lz, s = 0, u = 0, z = 0, k = 0) => sub(facet(Y ? boxGeometry(ws, hu, lz, s, u, z) : boxGeometry(hu, ws, lz, -u, s, z)), k);
  /** a box turned `ang` round the gun's z (a splayed plate) */
  const boxRz = (ws, hu, lz, s, u, z, ang, k = 0) => sub(facet(Y ? boxGeometry(ws, hu, lz, s, u, z, 0, 0, ang) : boxGeometry(hu, ws, lz, -u, s, z, 0, 0, ang)), k);
  /** a box turned `ang` round the gun's s (a stripe leaning along it) */
  const boxRs = (ws, hu, lz, s, u, z, ang, k = 0) => sub(facet(Y ? boxGeometry(ws, hu, lz, s, u, z, ang, 0, 0) : boxGeometry(hu, ws, lz, -u, s, z, 0, ang, 0)), k);
  /** a round bar along z from z0, radius r, at [s, u] */
  const rod = (len, r, s = 0, u = 0, z0 = 0, k = 0, radial = 12) => {
    const [x, y] = at(s, u, 0);
    return sub(tube(len, r, z0, radial).translate(x, y, 0), k);
  };
  /** a ring round z at [s, u, z] */
  const ring = (R, r, s = 0, u = 0, z = 0, k = 1) => {
    const [x, y] = at(s, u, 0);
    return sub(facet(hoop(R, r, z, 14)).translate(x, y, 0), k);
  };
  /** a drum: a short cylinder ACROSS the gun (its axis along s), width w, radius r, centred at [s, u, z] */
  const drum = (w, r, s = 0, u = 0, z = 0, k = 0) => {
    const g = tube(w, r, -w / 2, 16);
    if (Y) g.rotateY(Math.PI / 2);
    else g.rotateX(-Math.PI / 2);
    const [x, y, zz] = at(s, u, z);
    return sub(g.translate(x, y, zz), k);
  };
  /** a dark bore at [s, u, z] facing +z */
  const bore = (r, s = 0, u = 0, z = 0) => {
    const [x, y, zz] = at(s, u, z);
    return ellipsoidGeometry(r, r, 0.003, { widthSegs: 10, heightSegs: 3 }).translate(x, y, zz);
  };
  /** a hose: round segments along a quadratic curve a → c (bowing through b), radius r */
  const hose = (a, b, c, r, n = 6, k = 1) => {
    const P = (t) => {
      const u1 = 1 - t;
      return [0, 1, 2].map((i) => u1 * u1 * a[i] + 2 * u1 * t * b[i] + t * t * c[i]);
    };
    const out = [];
    const za = new THREE.Vector3(0, 0, 1), dv = new THREE.Vector3(), q = new THREE.Quaternion(), m = new THREE.Matrix4();
    for (let i = 0; i < n; i++) {
      const p0 = at(...P(i / n)), p1 = at(...P((i + 1) / n));
      dv.set(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
      const L = dv.length();
      q.setFromUnitVectors(za, dv.normalize());
      m.compose(new THREE.Vector3(...p0), q, new THREE.Vector3(1, 1, 1));
      out.push(sub(tube(L * 1.08, r, 0, 8).applyMatrix4(m), (i & 1) ? k : 1 - k));
    }
    return merge(out);
  };
  /** an axis of the gun's frame in the pivot's space ('s', 'u' or 'z') */
  const axis = (a) => (a === 'z' ? [0, 0, 1] : a === 's' ? (Y ? [1, 0, 0] : [0, 1, 0]) : Y ? [0, 1, 0] : [-1, 0, 0]);
  return { at, box, boxRz, boxRs, rod, ring, drum, bore, hose, axis };
}

// ================================================================= the parts (one assembly for every gun)
const _qa = new THREE.Quaternion(), _va = new THREE.Vector3();
/**
 * One part of a gun: a node at `c` ([s, u, z] in the gun's frame) holding one mesh (its geometry centred on the
 * node). `from` is where it comes from: { d: [s, u, z] offset, r: [axis, angle] turn, s: scale (number or
 * [s, u, z]) }; `when` = [stage, a, b]: the slice of 'gather' | 'shape' | 'lock' it travels in.
 */
function part(Fr, parent, mk, geo, mat, c, from, when, extra = null) {
  const [x, y, z] = Fr.at(...c);
  const n = node(parent, x, y, z);
  const m = mk(n, geo, mat);
  const ms = [m];
  if (extra) for (const [g, mt] of extra) ms.push(mk(n, g, mt));
  const d = from.d ? Fr.at(...from.d) : [0, 0, 0];
  const sc = from.s ?? 1;
  const S = Array.isArray(sc) ? Fr.at(...sc).map((v, i) => Math.abs(v) || [1, 1, 1][i]) : [sc, sc, sc];
  // (a scale in the gun's frame: map [s, u, z] onto the pivot's axes by magnitude)
  if (Array.isArray(sc)) {
    const m3 = Fr.at(1, 2, 3).map(Math.abs);
    const pick = [sc[0], sc[1], sc[2]];
    for (let i = 0; i < 3; i++) S[i] = pick[m3[i] - 1];
  }
  const q0 = new THREE.Quaternion();
  if (from.r) q0.setFromAxisAngle(new THREE.Vector3(...Fr.axis(from.r[0])), from.r[1]);
  return {
    n, ms,
    rest: { p: n.position.clone(), q: n.quaternion.clone(), s: n.scale.clone() },
    from: { p: new THREE.Vector3(x + d[0], y + d[1], z + d[2]), q: q0.multiply(n.quaternion.clone()), s: new THREE.Vector3(...S) },
    stage: when[0], a: when[1], b: when[2],
    t: -1,
  };
}

/** The parts of a form at its progress p (the stages its FORM_STAGES gives): each lerps from → rest in its slice. */
function drawParts(f, p, S) {
  const gA = seg(p, 0, S[0]), sA = seg(p, S[0], S[1]), lA = seg(p, S[1], 1);
  for (const P of f.parts) {
    const u = P.stage === 'gather' ? gA : P.stage === 'shape' ? sA : lA;
    const t0 = seg(u, P.a, P.b);
    const t = P.stage === 'lock' ? snap(t0) : ease(t0);
    // (a part shown before its own slice: `vis` = [stage, from] (the launcher's lid, closed until it opens))
    const on = t0 > 0 || (!!P.vis && (P.vis[0] === 'shape' ? sA : P.vis[0] === 'gather' ? gA : lA) > P.vis[1]) || (!!P.vis && lA > 0);
    if (t === P.t && on === P.on) continue;
    P.t = t;
    P.on = on;
    for (const m of P.ms) m.visible = on;
    if (!on) continue;
    P.n.position.lerpVectors(P.from.p, P.rest.p, t);
    P.n.quaternion.slerpQuaternions(P.from.q, P.rest.q, Math.min(1, t));
    _va.lerpVectors(P.from.s, P.rest.s, Math.min(1.12, t));
    P.n.scale.set(Math.max(0.01, _va.x), Math.max(0.01, _va.y), Math.max(0.01, _va.z));
  }
}

function put(F, name, pieces) {
  const f = { name, p: 0, stage: '', want: false, shown: false, drawn: -1, meshes: [], parts: [], ...pieces };
  F.by[name] = f;
  F.list = FORM_NAMES.map((n) => F.by[n]).filter(Boolean);
  return f;
}
function formsOf(R) {
  if (!R.forms) {
    R.forms = { list: [], by: {}, pin: null, act: null, actName: '', req: '', free: false, t0: 0, t1: 0, seen: {} };
    // (the palm and heavy forms are values only: the palm opens the hands and lights the cores, the heavy
    // drives the arm's module and the shoulder's cannon, `heavyArm` / `cannon`)
    put(R.forms, 'palm', {});
    put(R.forms, 'heavy', {});
  }
  return R.forms;
}
function addForm(R, name, pieces) {
  const f = put(formsOf(R), name, pieces);
  if (f.parts.length && !f.meshes.length) f.meshes = f.parts.flatMap((P) => P.ms);
  return f;
}

// ================================================================= the build (gear.js calls these)
/** The right forearm's forms (fore space: -Y down the forearm to the wrist at -DIM.foreArm; +X his left). */
export function buildArmForms(ctx, R, fore, foreLen) {
  const { M } = ctx;
  const keep = [];
  const mk = (parent, g, mat) => {
    const m = ctx.mesh(parent, g, mat);
    m.visible = false;
    keep.push(m);
    return m;
  };
  // ---- the shotgun hand (P2-3, Absolution): fired with the hand open, so its top is the pivot's +Y
  {
    const Fr = frame('y');
    const base = pivotZ(fore, [0, -foreLen + 0.01, 0], [0, -1, 0], [0, 0, 1]);
    const parts = [
      // the core receiver prints in at the end of the swarm
      part(Fr, base, mk, Fr.box(0.12, 0.125, 0.2), M.armor, [0, 0, 0.08], { s: 0.15 }, ['gather', 0.55, 1]),
      // the side plates swing in from flung out
      ...[-1, 1].map((sd) => part(Fr, base, mk, merge([Fr.box(0.02, 0.12, 0.19, 0, 0, 0, 0), Fr.box(0.024, 0.03, 0.16, 0, -0.035, 0, 1)]), M.armor, [sd * 0.07, 0, 0.08], { d: [sd * 0.08, 0.02, -0.02], r: ['z', sd * 1.3] }, ['shape', 0.0 + (sd > 0 ? 0.1 : 0), 0.5 + (sd > 0 ? 0.1 : 0)])),
      // the ribbed top drops on
      part(Fr, base, mk, merge([Fr.box(0.1, 0.024, 0.17, 0, 0, 0, 0), ...[-0.05, 0, 0.05].map((z) => Fr.box(0.112, 0.018, 0.018, 0, 0.02, z, 1))]), M.bevel, [0, 0.074, 0.08], { d: [0, 0.14, 0], r: ['s', -0.9] }, ['shape', 0.35, 0.75]),
      // the magazine slams in from below
      part(Fr, base, mk, Fr.box(0.06, 0.07, 0.07, 0, 0, 0, 1), M.armor, [0, -0.095, 0.04], { d: [0, -0.12, 0] }, ['shape', 0.45, 0.85]),
      // the two barrels shoot out and lock
      ...[-1, 1].map((sd) => part(Fr, base, mk, merge([Fr.rod(0.12, 0.031, 0, 0, 0, 0), Fr.ring(0.031, 0.007, 0, 0, 0.06)]), M.trim, [sd * 0.033, -0.004, 0.18], { d: [0, 0, -0.12], s: [1, 1, 0.2] }, ['lock', sd > 0 ? 0.08 : 0, 0.6 + (sd > 0 ? 0.08 : 0)])),
      // the muzzle collar, its two bores
      part(Fr, base, mk, merge([Fr.box(0.136, 0.085, 0.026, 0, 0, 0, 1)]), M.bevel, [0, -0.004, 0.302], { d: [0, 0, -0.1], s: 0.4 }, ['lock', 0.3, 1], [[merge([Fr.bore(0.02, -0.033, 0, 0.014), Fr.bore(0.02, 0.033, 0, 0.014)]), M.eye]]),
    ];
    const muzzle = node(base, ...Fr.at(0, -0.004, 0.33));
    muzzle.name = 'fs.pt.shotgun';
    addForm(R, 'shotgun', { hand: true, base, parts, muzzle, seams: [Fr.at(-0.07, 0, 0.08), Fr.at(0.07, 0, 0.08), Fr.at(0, -0.004, 0.3)] });
  }
  // ---- the drum-fed bolter (P2-3, Triptych / Crucible's gun): the hand half-closed, its top the pivot's -X
  {
    const Fr = frame('-x');
    const base = pivotZ(fore, [0, -0.02, 0], [0, -1, 0], [0, 0, 1]);
    const U = 0.03; // (the gun sits a little over the forearm's axis)
    const parts = [
      part(Fr, base, mk, Fr.box(0.1, 0.14, 0.34), M.armor, [0, U, 0.27], { d: [0, 0, -0.08], s: [0.4, 0.4, 0.2] }, ['gather', 0.5, 1]),
      ...[-1, 1].map((sd) => part(Fr, base, mk, merge([Fr.box(0.018, 0.12, 0.3, 0, 0, 0, 0), Fr.box(0.022, 0.02, 0.26, 0, 0.045, 0, 1), Fr.box(0.022, 0.02, 0.26, 0, -0.045, 0, 1)]), M.armor, [sd * 0.06, U, 0.27], { d: [sd * 0.07, 0, 0], r: ['z', sd * 1.2] }, ['shape', sd > 0 ? 0.12 : 0, sd > 0 ? 0.55 : 0.45])),
      // the sight rail, a rear block and a front post
      part(Fr, base, mk, merge([Fr.box(0.034, 0.03, 0.22, 0, 0, 0, 0), Fr.box(0.044, 0.04, 0.04, 0, 0.02, -0.09, 1), Fr.box(0.016, 0.05, 0.018, 0, 0.03, 0.1, 1)]), M.bevel, [0, U + 0.085, 0.3], { d: [0, 0.12, 0], r: ['s', -0.8] }, ['shape', 0.42, 0.8]),
      // the barrel shroud slides out of the receiver
      part(Fr, base, mk, merge([Fr.box(0.074, 0.084, 0.15, 0, 0, 0, 0), ...[-0.045, 0, 0.045].map((z) => Fr.box(0.082, 0.092, 0.012, 0, 0, z, 1))]), M.armor, [0, U + 0.01, 0.515], { d: [0, 0, -0.16], s: [0.8, 0.8, 0.2] }, ['shape', 0.3, 0.72]),
      // the drum rolls in from his left and the magazine neck under it
      part(Fr, base, mk, merge([Fr.drum(0.094, 0.074, 0, 0, 0, 0), Fr.drum(0.112, 0.03, 0, 0, 0, 1), Fr.box(0.048, 0.05, 0.05, 0, 0.07, -0.005, 1)]), M.armor, [0, U - 0.15, 0.37], { d: [0.2, -0.05, 0], r: ['s', 3.2] }, ['shape', 0.25, 0.78]),
      // the hose snakes from the drum's back into his forearm
      part(Fr, base, mk, Fr.hose([0, -0.02, -0.05], [0, -0.06, -0.2], [0, 0.05, -0.32], 0.017, 7), M.trim, [0, U - 0.14, 0.37], { s: 0.05 }, ['shape', 0.6, 1]),
      // the foregrip under the shroud (the left hand takes it)
      part(Fr, base, mk, Fr.box(0.038, 0.09, 0.044, 0, 0, 0, 1), M.armor, [0, U - 0.075, 0.5], { d: [0, -0.06, 0], s: 0.3 }, ['shape', 0.55, 0.9]),
      // the muzzle: a round brake and its squared cap lock out
      part(Fr, base, mk, merge([Fr.rod(0.07, 0.036, 0, 0, 0, 0), Fr.box(0.086, 0.086, 0.03, 0, 0, 0.08, 1), Fr.ring(0.04, 0.008, 0, 0, 0.035)]), M.trim, [0, U + 0.01, 0.59], { d: [0, 0, -0.09], s: [0.6, 0.6, 0.2] }, ['lock', 0, 0.75], [[Fr.bore(0.022, 0, 0, 0.096), M.eye]]),
    ];
    const muzzle = node(base, ...Fr.at(0, U + 0.01, 0.7));
    muzzle.name = 'fs.pt.mg';
    const grip = node(base, ...Fr.at(0, U - 0.075, 0.5));
    addForm(R, 'mg', { hand: true, base, parts, muzzle, grip, seams: [Fr.at(-0.06, U, 0.2), Fr.at(0.06, U, 0.3), Fr.at(0, U, 0.44), Fr.at(0, U - 0.15, 0.37)] });
  }
  // ---- the heavy form's arm (P4): the assault cannon on top of the forearm, the hand stays
  {
    const Fr = frame('-x');
    const base = pivotZ(fore, [0, -0.02, 0], [0, -1, 0], [0, 0, 1]);
    const U = 0.1;
    const parts = [
      part(Fr, base, mk, merge([Fr.box(0.13, 0.12, 0.3, 0, 0, 0, 0), ...[-0.09, -0.03, 0.03, 0.09].map((z) => Fr.box(0.14, 0.012, 0.024, 0, 0.065, z, 1))]), M.armor, [0, U, 0.17], { s: [0.3, 0.2, 0.4] }, ['gather', 0.5, 1]),
      // the splayed side plates (the sheet's chevrons) fold out of the housing
      ...[-1, 1].map((sd) => part(Fr, base, mk, merge([Fr.boxRz(0.022, 0.15, 0.27, 0, 0, 0, sd * 0.28, 0), Fr.boxRs(0.026, 0.024, 0.11, 0, 0.03, 0.05, -0.55, 1), Fr.boxRs(0.026, 0.024, 0.11, 0, -0.03, 0.05, 0.55, 1)]), M.armor, [sd * 0.08, U - 0.005, 0.17], { d: [-sd * 0.05, 0, 0], r: ['z', -sd * 1.4] }, ['shape', sd > 0 ? 0.1 : 0, sd > 0 ? 0.6 : 0.5])),
      // the ammo box on its back
      part(Fr, base, mk, merge([Fr.box(0.09, 0.064, 0.11, 0, 0, 0, 0), Fr.box(0.1, 0.012, 0.012, 0, 0.026, -0.03, 1), Fr.box(0.1, 0.012, 0.012, 0, 0.026, 0.03, 1)]), M.armor, [0, U + 0.09, 0.08], { d: [0, 0.12, -0.05], r: ['s', 0.9] }, ['shape', 0.35, 0.8]),
      // the twin barrels run out, their cooling rings, the clamp
      ...[-1, 1].map((sd) => part(Fr, base, mk, merge([Fr.rod(0.3, 0.035, 0, 0, 0, 0), Fr.ring(0.035, 0.008, 0, 0, 0.1), Fr.ring(0.035, 0.008, 0, 0, 0.2)]), M.trim, [sd * 0.038, U - 0.01, 0.3], { d: [0, 0, -0.24], s: [0.7, 0.7, 0.2] }, ['lock', sd > 0 ? 0.1 : 0, sd > 0 ? 0.7 : 0.6], [[Fr.bore(0.024, 0, 0, 0.302), M.eye]])),
      part(Fr, base, mk, Fr.box(0.15, 0.064, 0.03, 0, 0, 0, 1), M.bevel, [0, U - 0.01, 0.46], { d: [0, 0, -0.14], s: 0.5 }, ['lock', 0.35, 0.95]),
    ];
    const muzzle = node(base, ...Fr.at(0, U - 0.01, 0.61));
    muzzle.name = 'fs.pt.heavyR';
    addForm(R, 'heavyArm', { base, parts, muzzle, seams: [Fr.at(-0.08, U, 0.17), Fr.at(0.08, U, 0.17), Fr.at(0, U, 0.46)] });
  }
  // ---- the long rifle (P4, Verdict): along the forearm, the hand half-closed on its grip
  {
    const Fr = frame('-x');
    const base = pivotZ(fore, [0, -0.02, 0], [0, -1, 0], [0, 0, 1]);
    const U = 0.03;
    const parts = [
      part(Fr, base, mk, merge([Fr.box(0.074, 0.1, 0.32, 0, 0, 0, 0), Fr.box(0.08, 0.02, 0.28, 0, 0.04, 0, 1)]), M.armor, [0, U, 0.25], { d: [0, 0, -0.06], s: [0.4, 0.4, 0.2] }, ['gather', 0.5, 1]),
      part(Fr, base, mk, Fr.box(0.05, 0.09, 0.06, 0, 0, 0, 1), M.armor, [0, U - 0.09, 0.27], { d: [0, -0.1, 0] }, ['shape', 0.15, 0.5]),
      // the scope flips up onto its mounts
      part(Fr, base, mk, merge([Fr.rod(0.26, 0.028, 0, 0, -0.13, 0), Fr.ring(0.034, 0.008, 0, 0, -0.13), Fr.ring(0.034, 0.008, 0, 0, 0.13), Fr.box(0.03, 0.05, 0.03, 0, -0.045, -0.06, 1), Fr.box(0.03, 0.05, 0.03, 0, -0.045, 0.06, 1)]), M.trim, [0, U + 0.1, 0.27], { d: [0.06, -0.04, 0], r: ['z', 2.2] }, ['shape', 0.35, 0.85], [[Fr.bore(0.022, 0, 0, 0.134), M.gem]]),
      // the barrel telescopes out in three sections
      part(Fr, base, mk, Fr.rod(0.24, 0.026, 0, 0, 0, 0), M.trim, [0, U + 0.01, 0.4], { d: [0, 0, -0.18], s: [1, 1, 0.2] }, ['lock', 0, 0.45]),
      part(Fr, base, mk, Fr.rod(0.24, 0.021, 0, 0, 0, 0), M.trim, [0, U + 0.01, 0.62], { d: [0, 0, -0.4], s: [1, 1, 0.2] }, ['lock', 0.12, 0.6]),
      part(Fr, base, mk, Fr.rod(0.22, 0.018, 0, 0, 0, 0), M.trim, [0, U + 0.01, 0.84], { d: [0, 0, -0.6], s: [1, 1, 0.2] }, ['lock', 0.24, 0.72]),
      // the silencer screws on (it turns as it runs on)
      part(Fr, base, mk, merge([Fr.rod(0.2, 0.038, 0, 0, 0, 0), Fr.ring(0.038, 0.007, 0, 0, 0.02), Fr.ring(0.038, 0.007, 0, 0, 0.18), ...[0.06, 0.1, 0.14].map((z) => Fr.ring(0.04, 0.005, 0, 0, z, 0))]), M.armor, [0, U + 0.01, 1.02], { d: [0, 0, -0.5], r: ['z', 7], s: 0.6 }, ['lock', 0.45, 1], [[Fr.bore(0.02, 0, 0, 0.202), M.eye]]),
    ];
    const muzzle = node(base, ...Fr.at(0, U + 0.01, 1.23));
    muzzle.name = 'fs.pt.rifle';
    addForm(R, 'rifle', { hand: false, base, parts, muzzle, seams: [Fr.at(0, U + 0.06, 0.2), Fr.at(0, U + 0.01, 0.62), Fr.at(0, U + 0.01, 1.02)] });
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
  const mk = (parent, g, mat) => {
    const m = ctx.mesh(parent, g, mat);
    m.visible = false;
    keep.push(m);
    return m;
  };
  // ---- the missile box (P3, Choir): on a strut over the left shoulder, aimed forward and up
  {
    const base = node(chest, 0.2, 0.282, -0.02);
    const Fs = frame('y');
    const strut = part(Fs, base, mk, merge([Fs.box(0.03, 0.12, 0.034, 0, 0, 0, 0), Fs.box(0.05, 0.03, 0.05, 0, -0.055, 0, 1)]), M.bevel, [0.03, 0.06, -0.02], { s: [1, 0.05, 1], d: [0, -0.05, 0] }, ['gather', 0.6, 1]);
    // the box's own frame: up off the cap on the strut, out from his face, pointing forward and up
    const podN = node(base, 0.05, 0.135, -0.02);
    podN.quaternion.setFromEuler(new THREE.Euler(-0.42, 0.12, 0, 'YXZ'));
    const Fr = frame('y');
    const parts = [
      strut,
      part(Fr, podN, mk, Fr.box(0.12, 0.09, 0.28, 0, 0, 0, 0), M.armor, [0, 0, 0], { s: [0.3, 0.1, 0.3], d: [0, -0.1, 0] }, ['shape', 0, 0.4]),
      // the three plates peel up off his shoulder and close round it (top, then the sides)
      part(Fr, podN, mk, merge([Fr.box(0.14, 0.02, 0.3, 0, 0, 0, 0), Fr.box(0.15, 0.01, 0.02, 0, 0.012, 0.12, 1)]), M.armor, [0, 0.055, 0], { d: [0.03, -0.17, -0.02], r: ['s', 1.3] }, ['shape', 0.1, 0.6]),
      ...[-1, 1].map((sd) => part(Fr, podN, mk, merge([Fr.box(0.02, 0.105, 0.3, 0, 0, 0, 0), ...(sd > 0 ? [-0.08, 0, 0.08].map((z) => Fr.boxRs(0.008, 0.012, 0.07, 0.012, 0, z, 0.7, 1)) : [])]), M.armor, [sd * 0.072, 0, 0], { d: [sd * 0.02, -0.15, 0], r: ['z', sd * 1.5] }, ['shape', sd > 0 ? 0.3 : 0.2, sd > 0 ? 0.8 : 0.7])),
      // the front plate and its six tubes (their warheads dull inside)
      part(Fr, podN, mk, Fr.box(0.122, 0.092, 0.016, 0, 0, 0, 1), M.bevel, [0, 0, 0.148], { d: [0, 0, -0.08], s: 0.3 }, ['shape', 0.6, 1], [
        [merge([-0.04, 0, 0.04].flatMap((s) => [-0.022, 0.022].map((u) => Fr.bore(0.016, s, u, 0.009)))), M.eye],
        [merge([-0.04, 0, 0.04].flatMap((s) => [-0.022, 0.022].map((u) => ellipsoidGeometry(0.009, 0.009, 0.006, { widthSegs: 6, heightSegs: 4 }).translate(...Fr.at(s, u, 0.004))))), M.trim],
      ]),
    ];
    // the lid: hinged on the front's top edge, closed over the tubes, it swings UP at the lock
    {
      const [x, y, z] = Fr.at(0, 0.048, 0.158);
      const hinge = node(podN, x, y, z);
      const lid = mk(hinge, merge([Fr.box(0.13, 0.098, 0.012, 0, -0.049, 0.004, 0), Fr.box(0.13, 0.012, 0.016, 0, -0.092, 0.004, 1)]), M.armor);
      const open = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...Fr.axis('s')), -1.45);
      parts.push({ n: hinge, ms: [lid], rest: { p: hinge.position.clone(), q: open, s: new THREE.Vector3(1, 1, 1) }, from: { p: hinge.position.clone(), q: new THREE.Quaternion(), s: new THREE.Vector3(1, 1, 1) }, stage: 'lock', a: 0.15, b: 0.85, t: -1, vis: ['shape', 0.75] });
      hinge.quaternion.copy(open);
    }
    const muzzle = node(podN, ...Fr.at(0, 0, 0.18));
    muzzle.name = 'fs.pt.launcher';
    addForm(R, 'launcher', { base, podN, parts, muzzle, seams: [[0.2 + 0.05, 0.282 + 0.135, -0.02], [0.2 + 0.11, 0.282 + 0.14, 0.04], [0.2 + 0.05, 0.282 + 0.2, 0.12]].map((v) => v), seamsIn: chest });
  }
  // ---- the heavy form's cannon (phase 4): stowed low on the cap, lifted, the barrel run out
  {
    const C = CANNON;
    const base = node(chest, C.at[0], C.at[1], C.at[2]);
    const strutN = node(base, 0, 0, 0);
    const strut = mk(strutN, merge([sub(facet(boxGeometry(0.032, 1, 0.036, 0, 0.5, 0)), 0), sub(nx(ellipsoidGeometry(0.026, 0.026, 0.026, { widthSegs: 8, heightSegs: 6 })).translate(0, 1, 0), 1)]), M.bevel);
    const bodyN = node(base, 0, 0.04, 0);
    const body = mk(bodyN, merge([
      sub(facet(boxGeometry(C.w, C.h, 0.22, 0, 0, 0.0)), 0),
      sub(facet(boxGeometry(C.w * 0.7, C.h * 0.4, 0.15, 0, C.h * 0.6, -0.01)), 1),
      sub(facet(boxGeometry(C.w * 1.08, C.h * 0.3, 0.03, 0, -C.h * 0.1, -0.08)), 1),
      sub(facet(boxGeometry(C.w * 1.08, C.h * 0.3, 0.03, 0, -C.h * 0.1, 0.07)), 1),
    ]), M.armor);
    // the barrel: two telescoping boxes along +Z, the chevrons on its sides and top, the muzzle block
    const b1N = node(bodyN, 0, 0, 0.0);
    const b1 = mk(b1N, sub(facet(boxGeometry(C.w * 0.84, C.h * 0.82, 0.2, 0, 0, 0.1)), 1), M.armor);
    const b2N = node(b1N, 0, 0, 0.0);
    const b2 = mk(b2N, merge([
      sub(facet(boxGeometry(C.w * 0.68, C.h * 0.66, 0.2, 0, 0, 0.1)), 0),
      sub(facet(boxGeometry(C.w * 0.82, C.h * 0.82, 0.03, 0, 0, 0.2)), 1),
    ]), M.trim);
    const chev = mk(b1N, merge([0.06, 0.12].flatMap((z) => [-1, 1].map((s) => sub(facet(boxGeometry(0.009, 0.007, 0.05, s * 0.014, C.h * 0.43, z, 0, s * 0.6, 0)), 1)))), M.bevel);
    const hole = mk(b2N, ellipsoidGeometry(0.024, 0.021, 0.003, { widthSegs: 10, heightSegs: 3 }), M.eye, 0, 0, 0.217);
    const muzzle = node(b2N, 0, 0, 0.225);
    muzzle.name = 'fs.pt.cannon';
    // (where the code swarm lands on it: points of its lifted body and run-out barrel, in the mount's space)
    const aims = [[0.05, 0.15, 0], [0.05, 0.15, 0.15], [0.05, 0.15, 0.3], [0.05, 0.15, 0.45], [0.03, 0.08, 0]].map((p) => ({ n: bodyN, rest: { p: new THREE.Vector3(...p) } }));
    addForm(R, 'cannon', { base, strutN, strut, bodyN, body, b1N, b1, b2N, b2, chev, hole, muzzle, aims, seams: [[0.05, 0.15, 0], [0.05, 0.15, 0.3], [0.03, 0.06, 0]], meshes: [strut, body, b1, b2, chev, hole] });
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
  if (D.fsLance) return ph >= 4 ? 'rifle' : '';
  if (D.fsCannon) return ph >= 4 ? 'palm' : D.fsCannon?.kind === 'palm' ? 'shotgun' : '';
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
        // (the first time a gun forms in a fight it takes the whole windup: the owner's "clear that these are
        // transformation happening"; then the quick time)
        const firstTime = !F.seen[name];
        const dur = firstTime ? Math.min(T.first, Math.max(T.form[0], (imp - t0) * T.firstShare)) : Math.min(T.form[1], Math.max(T.form[0], (imp - t0) * T.share));
        F.t0 = t0;
        // (two frames inside the lead: the lock is reached on a frame, never between them)
        F.t1 = Math.min(t0 + dur, imp - T.lead - 0.034);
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
    f.prev = f.p;
    if (F.pin?.name === f.name) f.p = k01(fin(F.pin.p));
    else if (want && !F.free && a) f.p = Math.max(f.p, k01((a.t - F.t0) / Math.max(1e-3, F.t1 - F.t0)));
    else if (want) f.p = Math.min(1, f.p + step / FORM_TIME.free);
    else if (F.pin && F.pin.name !== f.name) f.p = 0;
    else f.p = Math.max(0, f.p - step / FORM_TIME.retract);
    const S = FORM_STAGES[f.name];
    f.stage = f.p <= 0 ? '' : f.p < S[0] ? 'gather' : f.p < S[1] ? 'shape' : 'lock';
    if (f.p >= 1) F.seen[f.name] = true;
  }
  const by = F.by;
  // a hand replaced, once: chrome fingers from then on (the reveal keeps them)
  if ((by.shotgun?.p ?? 0) > 0.3 || (by.mg?.p ?? 0) > 0.5) D.bareR = true;
  D.formHideR = (by.shotgun?.p ?? 0) > 0.2 || (by.mg?.p ?? 0) > 0.55;
  const palm = by.palm?.p ?? 0;
  D.formHand = palm > 0.02 ? 'open' : '';
  D.palmLit = seg(palm, FORM_STAGES.palm[0], 1);
  // the bolter's foregrip, for the left hand (look.js / the pose read it while it is out)
  D.formGrip = (by.mg?.p ?? 0) > 0.6 ? by.mg.grip : null;
  // the launcher's patch: bared once it has peeled (look.js keeps it)
  if ((by.launcher?.p ?? 0) > 0.1) D.bareShoulderL = true;
  drawForm(by.shotgun);
  drawForm(by.mg);
  drawForm(by.launcher);
  drawForm(by.rifle);
  drawHeavy(by.heavy, by.heavyArm, by.cannon);
  formsFx(d, D, F, dt);
}

function show(f, on) {
  if (f.shown === on) return;
  f.shown = on;
  for (const m of f.meshes) m.visible = on;
}

/** A gun made of parts: its parts at its progress (each part shows itself once its slice has begun). */
function drawForm(f, p = f?.p, S = FORM_STAGES[f?.name]) {
  if (!f || !f.parts?.length) return;
  if (p === f.drawn) return;
  f.drawn = p;
  if (p <= 0) {
    if (f.shown) {
      f.shown = false;
      for (const m of f.meshes) m.visible = false;
      for (const P of f.parts) {
        P.t = -1;
        P.on = false;
      }
    }
    return;
  }
  f.shown = true;
  drawParts(f, p, S);
}

function drawHeavy(f, A, C) {
  if (!f || !A || !C) return;
  const p = f.p;
  if (p === f.drawn) return;
  f.drawn = p;
  drawForm(A, p, FORM_STAGES.heavy);
  if (p <= 0) {
    show(C, false);
    return;
  }
  show(C, true);
  const [g1, g2] = FORM_STAGES.heavy;
  const gA = ease(seg(p, 0, g1 + 0.12)), sA = ease(seg(p, g1, g2)), lA = snap(seg(p, g2, 1));
  // the cannon: lifted on its strut (up and out over the cap), the barrel run out, locked; the barrel's
  // direction is the chest's +Z throughout (no rotation anywhere in its chain)
  const K = CANNON, lift = gA * K.lift, out = gA * K.out;
  C.strutN.scale.set(1, Math.max(0.001, lift + 0.02), 1);
  C.strutN.position.x = out * 0.5;
  C.bodyN.position.set(out, 0.04 + lift, 0);
  const sc = 0.3 + 0.7 * gA;
  C.bodyN.scale.set(sc, sc, 0.4 + 0.6 * gA);
  const ext = (K.len[1] - K.len[0]) * sA;
  C.b1N.position.z = 0.02 + ext * 0.5 - 0.015 * (lA - Math.min(1, lA));
  C.b2N.position.z = ext * 0.5 + 0.01 * lA;
  C.b1.visible = C.chev.visible = gA > 0.4;
  C.b2.visible = C.hole.visible = sA > 0.05;
}

/** The muzzle a form draws now (its marker), or null when no form that has one is out. */
export function formPoint(D, name) {
  const F = D?.forms;
  if (!F || !formsOn()) return null;
  const by = F.by;
  if (name === 'palmR') {
    if ((by.shotgun?.p ?? 0) > 0.5) return by.shotgun.muzzle;
    if ((by.rifle?.p ?? 0) > 0.5) return by.rifle.muzzle;
  }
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

/** Back to nothing out (a reset): every form at 0, drawn; the first-time timing again. */
export function formsReset(D) {
  const F = D?.forms;
  if (!F) return;
  for (const f of Object.values(F.by)) {
    f.p = 0;
    f.prev = 0;
    f.drawn = -1;
    if (f.parts) for (const P of f.parts) P.t = -1;
    if (f.meshes) {
      f.shown = true;
      show(f, false);
    }
  }
  F.act = null;
  F.req = '';
  F.pin = null;
  F.seen = {};
  D.bareR = false;
  D.bareShoulderL = false;
  D.formHideR = false;
  D.formHand = '';
  D.formGrip = null;
  D.palmLit = 0;
  formsFxReset(F);
}
