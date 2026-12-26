// WHERE HIS MODEL'S PIECES MET BADLY (`?anatomy=poses`, ADR-boss-anatomy): three places mended point by point, in the pieces' own arrays, while
// a body of his own is drawn; as they were with the switch off. Nothing is built: no object, no colour, no size.
//   knees   the shin's sleeve began with the thigh's own dome round the same point, the facets of one through the other's: 8 mm in, under it
//   soles   the boot curves up at its ends over a flat box, a centimetre of air between them, and the box's corners stood out beside its round toe and
//           heel: the box's upper side goes up into the boot, its corners come in under it (as long as before: he stands on its ends, soles.js)
//   seams   the pale seam of each sleeve stood a centimetre off the cloth: on it, over the shoulder's cap and down the arm
import { DIM, BODY } from '../../player/heroDims.js';
import { lerp, smoothstep } from '../../../core/math.js';
import { recopyPoints } from '../../../render/rigidBatch.js';
import { anatomy } from '../duelist/anatomy.js';

const KNEE = { in: 0.125, to: 0.07 };
const SOLE = { top: BODY.foot.c[1] - BODY.foot.r[1] * 0.78 + 0.006, up: -0.041, in: 0.95, z: BODY.foot.c[2] + 0.01, high: 0.012, toe: 0.42, heel: 0.5 }; // (gear.js: the box under each boot)
const SEAM = { cx: 0.006, cy: -0.018, lift: 0.002 }; // (gear.js: the middle of the shoulder's cap)

/** What gear.js leaves for it on the dress record: the shins' sleeves, the seams, the sleeve's radii over the plain arm's. */
export const fitRecord = () => ({ on: false, knee: [], seam: [], sl: 0, sh: 0, bulge: 0, parts: null });

function knee(F, v) {
  const k = 1 - KNEE.in * smoothstep(-KNEE.to, 0, v[1]);
  v[0] *= k;
  v[2] *= k;
  if (v[1] > 0) v[1] *= k;
}

function sole(F, v) {
  const top = Math.abs(v[1] - SOLE.top) < 2e-4;
  if (!top && Math.abs(v[1] - SOLE.top + SOLE.high) > 2e-4) return;
  v[0] *= v[2] > SOLE.z ? SOLE.toe : SOLE.heel;
  if (!top) return;
  v[0] *= SOLE.in;
  v[1] = SOLE.up;
  v[2] = SOLE.z + (v[2] - SOLE.z) * SOLE.in;
}

function seam(F, v) {
  const s = v[0] < 0 ? -1 : 1, ax = BODY.deltoid[0] + F.sh, ay = BODY.deltoid[1] + F.sh, r0 = BODY.upperArm[0] + F.sl, r1 = BODY.upperArm[1] + F.sl, { cx, cy } = SEAM;
  if (v[1] > -0.02) {
    // out from the cap's middle, to the cap or to the sleeve's own round end, whichever is outside
    const x = Math.abs(v[0]) - cx, y = v[1] - cy, n = Math.hypot(x, y) || 1, ux = x / n, uy = y / n, b = cx * ux + cy * uy;
    const end = -b + Math.sqrt(Math.max(0, b * b - cx * cx - cy * cy + r0 * r0)), t = Math.max(1 / Math.hypot(ux / ax, uy / ay), cy + end * uy > 0 ? end : 0) + SEAM.lift;
    v[0] = s * (cx + ux * t);
    v[1] = cy + uy * t;
  } else {
    const t = -v[1] / DIM.upperArm, h = (v[1] - cy) / ay;
    v[0] = s * (Math.max(lerp(r0, r1, t) + Math.sin(Math.PI * t) * F.bulge, Math.abs(h) < 1 ? cx + ax * Math.sqrt(1 - h * h) : 0) + SEAM.lift);
  }
}

function mended(F, mesh, how) {
  const at = mesh.geometry.attributes.position, a = at.array.slice(), b = at.array.slice(), v = [0, 0, 0];
  for (let i = 0; i < b.length; i += 3) {
    v[0] = a[i];
    v[1] = a[i + 1];
    v[2] = a[i + 2];
    how(F, v);
    b[i] = v[0];
    b[i + 1] = v[1];
    b[i + 2] = v[2];
  }
  return { mesh, at, a, b };
}

/** Each frame of the dress (look.js): the arrays change places as the switch does. */
export function fitModel(d, F) {
  const on = !!d.drawn && anatomy().poses;
  if (on === F.on) return;
  F.on = on;
  if (!F.parts) {
    const feet = [d.rig.legs.R.foot, d.rig.legs.L.foot].flatMap((f) => f.children.filter((m) => m.isMesh));
    F.parts = [...F.knee.map((m) => mended(F, m, knee)), ...feet.map((m) => mended(F, m, sole)), ...F.seam.map((m) => mended(F, m, seam))];
  }
  for (const p of F.parts) {
    p.at.array.set(on ? p.b : p.a);
    p.at.needsUpdate = true;
    recopyPoints(p.mesh); // (he is printed from the batch's copy)
  }
}
