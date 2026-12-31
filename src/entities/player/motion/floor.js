// Contact for the skinned hem is separate from boot contact. The stock
// springs still run on their original clock. Bend the part that reaches
// the ground about a soft tangent rather than flattening all its vertices.
import { Matrix4, Vector3 } from 'three';
import { put, take } from '../points.js';
const squeeze = (a, b, x) => Math.max(0, Math.min(1, (x - a) / (b - a)));
const ease = (x) => x * x * (3 - 2 * x);
// The mantle span was weighted to the chest even over the arms.
// Fold the front edge back under a crossing upper arm. Work on
// the fitted cloth, keeping the disconnected shoulder tab attached.
function mantle(s, rig, inv) {
  if (!s.seams) return;
  const p = s.geo.attributes.position.array;
  const root = new Matrix4().multiplyMatrices(inv, rig.chest.matrixWorld);
  const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
  const sleeves = [rig.arms.R.upper, rig.arms.L.upper].map((node, i) => {
    const m = new Matrix4().multiplyMatrices(inv, node.matrixWorld);
    const axis = V(0, -1, 0).transformDirection(m);
    const at = V().setFromMatrixPosition(m);
    const z = V(0, 0, 1).transformDirection(root);
    const normal = at
      .clone()
      .sub(V(0, 0.148, -0.015).applyMatrix4(root))
      .projectOnPlane(axis);
    const across = axis.dot(V(i ? -1 : 1, 0, 0).transformDirection(root));
    const weight = ease(squeeze(0.126, 0.53, across));
    const gate = weight * ease(squeeze(0.03, 0.145, normal.length())) * ease(squeeze(0.14, 0.56, axis.dot(z)));
    normal.normalize();
    return { m, at, axis, normal, tangent: normal.clone().cross(axis), gate };
  });
  const P = V(),
    D = V();
  for (const k of s.seams.crease) {
    const { at, axis, normal, tangent, gate } = sleeves[s.rest[k] > 0 ? 1 : 0];
    if (!gate) continue;
    take(P, p, k);
    D.subVectors(P, at);
    const t = axis.dot(D);
    if (t <= -0.04 || t >= 0.406) continue;
    const y = normal.dot(D),
      z = Math.abs(tangent.dot(D));
    if (z > 0.241 || y < -0.18) continue;
    const width = ease(squeeze(0.192, 0.08, z));
    const pad = 0.091 - 0.036 * (z / 0.13) ** 2;
    const weight =
      gate *
      width *
      ease(squeeze(0.001, 0.096, t)) *
      ease(squeeze(0.404, 0.254, t)) *
      ease(squeeze(0.008, 0.078, s.rest[k + 2])) *
      ease(squeeze(1.52, 1.41, s.rest[k + 1]));
    const over = y + pad;
    const press = over > 0.028 ? over : over < -0.028 ? 0 : (over + 0.028) ** 2 / 0.112;
    if (press > 0) put(P.addScaledVector(normal, -Math.min(0.1, press) * weight), p, k);
  }
  // The back edge of the cape is shared with the pauldron. Let this
  // large panel roll up over the shoulder when the elbow draws back.
  const crests = sleeves.map(({ at, axis }, i) => {
    const up = V(i ? 0.42 : -0.42, 1, -0.25)
      .transformDirection(root)
      .projectOnPlane(axis);
    const gate = ease(squeeze(0.12, 0.42, up.length()));
    up.normalize();
    return { at, axis, up, tangent: up.clone().cross(axis), gate };
  });
  for (const k of s.seams.wings) {
    if (s.rest[k] < 0) continue;
    const { at, axis, up, tangent, gate } = crests[1];
    if (!gate) continue;
    take(P, p, k);
    D.subVectors(P, at);
    const t = axis.dot(D);
    if (t <= -0.013 || t >= 0.432) continue;
    const y = up.dot(D),
      z = Math.abs(tangent.dot(D));
    if (z > 0.184 || y < -0.124 || y > 0.144) continue;
    const width = ease(squeeze(0.184, 0.083, z));
    const pad = 0.113 - 0.052 * (z / 0.116) ** 2;
    const weight =
      gate *
      width *
      ease(squeeze(-0.013, 0.089, t)) *
      ease(squeeze(0.432, 0.289, t)) *
      ease(squeeze(-0.009, -0.062, s.rest[k + 2])) *
      ease(squeeze(0.114, 0.201, Math.abs(s.rest[k]))) *
      ease(squeeze(-0.124, -0.034, y)) *
      ease(squeeze(1.013, 1.18, s.rest[k + 1]));
    const over = pad - y;
    const press = over > 0.025 ? over : over < -0.025 ? 0 : (over + 0.025) ** 2 / 0.1;
    if (press > 0) {
      P.addScaledVector(up, Math.min(0.105, press) * weight);
      P.addScaledVector(axis, -0.22 * Math.min(0.105, press) * weight);
      put(P, p, k);
    }
  }
}
// Lists that hang on the rest pose alone, worked out once: the points of
// the front layer, how much of a sleeve wrap each point of the other
// layers takes (beside `wings`, `gussets` and `crease`, in their order),
// and where the narrow ribbon lies in the space of its sleeve.
function weigh({ rest, restN, seams }) {
  seams.front = [[], []];
  for (let k = 0; k < rest.length; k += 3) {
    const x = rest[k],
      y = rest[k + 1],
      z = rest[k + 2];
    if (Math.abs(x) > 0.056 && z > -0.087 && y > 1.126 && y < 1.478) seams.front[x > 0 ? 1 : 0].push(k);
  }
  const each = (ids, weight) => Float64Array.from(ids, (k) => weight(rest[k], rest[k + 1], rest[k + 2]));
  seams.rearWrap = each(
    seams.wings,
    (x, y, z) =>
      ease(squeeze(0.886, 1.05, y)) *
      ease(squeeze(1.354, 1.239, y)) *
      ease(squeeze(-0.022, -0.149, z)) *
      ease(squeeze(0.114, 0.181, Math.abs(x)))
  );
  seams.sideWrap = each(
    seams.gussets,
    (x, y, z) =>
      ease(squeeze(0.993, 1.099, y)) *
      ease(squeeze(1.33, 1.2, y)) *
      ease(squeeze(0.068, 0.136, Math.abs(x))) *
      ease(squeeze(-0.165, -0.041, z))
  );
  seams.frontWrap = each(
    seams.crease,
    (x, y, z) => ease(squeeze(0.008, 0.068, z)) * ease(squeeze(1.427, 1.275, y))
  );
  const onto = (x, y, z) => [
    0.76419 * x - 0.16618 * y + 0.60039 * z,
    0.18173 * x + 0.98678 * y + 0.10152 * z,
    -0.57173 * x + 0.07487 * y + 0.87191 * z,
  ];
  const ribbon = [];
  for (const k of seams.strip) {
    let [x, y, z] = onto(rest[k], rest[k + 1], rest[k + 2]);
    x += 0.37013;
    y -= 1.37451;
    z -= 0.20851;
    const radius = Math.hypot(x, z),
      scale = Math.min(1, 0.041 / Math.max(0.004, radius));
    ribbon.push(x * scale, y, z * scale, ...onto(restN[k], restN[k + 1], restN[k + 2]));
  }
  seams.ribbon = new Float64Array(ribbon);
}
// The folds of finishMantle, each a function of its own on purpose. As one
// long function they made an object of nearly every number they worked out
// (node 22: 400 KB a frame, 40 like this). Each fold moves the points of
// `p` on from where the one before left them.
const P = new Vector3(),
  D = new Vector3();
function wrap(p, k, guide, weights, i, pad, limit) {
  const { at, axis, deflect, tan, gate } = guide;
  const w = weights[i];
  if (!gate || !w) return;
  take(P, p, k);
  D.subVectors(P, at);
  const t = axis.dot(D);
  if (t < -0.175 || t > 0.357) return;
  const y = deflect.dot(D),
    z = Math.abs(tan.dot(D));
  if (z > 0.247 || y < -0.185 || y > 0.152) return;
  const a = Math.max(0, -t, t - 0.241);
  const over = pad - 0.042 * ((z / 0.153) ** 2 + (a / 0.123) ** 2) - y;
  if (over <= -0.024) return;
  const weight =
    gate * w * ease(squeeze(0.247, 0.137, z)) * ease(squeeze(0.175, 0.064, a)) * ease(squeeze(-0.185, -0.04, y));
  const press = over >= 0.024 ? over : (over + 0.024) ** 2 / 0.096;
  put(P.addScaledVector(deflect, Math.min(limit, press) * weight), p, k);
}
function drapeWings(s, p, hems) {
  const weave = s.seams;
  for (let i = 0; i < weave.wings.length; i++) {
    const k = weave.wings[i];
    const arm = hems[s.rest[k] > 0 ? 1 : 0];
    wrap(p, k, arm.rear, weave.rearWrap, i, 0.124, 0.144);
    // Keep the free tip of the right shoulder mantle above the cuff
    // on full extension. The crest has a different shape on the two sides.
    if (s.rest[k] > -0.208 || s.rest[k + 1] < 1.212) continue;
    take(P, p, k);
    D.subVectors(P, arm.at);
    const t = arm.upAxis.dot(D),
      u = arm.inward.dot(D);
    const distance = D.addScaledVector(arm.upAxis, -t).length();
    const gain =
      arm.tuck *
      ease(squeeze(1.212, 1.282, s.rest[k + 1])) *
      ease(squeeze(0.208, 0.297, -s.rest[k])) *
      ease(squeeze(-0.009, -0.055, s.rest[k + 2])) *
      ease(squeeze(0.167, 0.064, distance)) *
      ease(squeeze(-0.19, -0.063, t));
    const correction = Math.min(0.122, Math.max(0, 0.114 - u)) * gain;
    if (correction > 0) {
      P.addScaledVector(arm.inward, correction);
      P.addScaledVector(arm.upAxis, -0.46 * correction);
      put(P, p, k);
    }
  }
}
function drawBack(s, p, lead, normal, turn) {
  for (const k of s.seams.wings) {
    const x = -s.rest[k],
      z = -s.rest[k + 2],
      y = s.rest[k + 1];
    if (x < 0.206 || y < 1.19 || y > 1.46) continue;
    take(P, p, k);
    D.subVectors(P, lead.at);
    const t = D.dot(lead.upAxis),
      u = D.dot(normal);
    const tangent = D.addScaledVector(lead.upAxis, -t).addScaledVector(normal, -u).length();
    const gain =
      turn *
      ease(squeeze(0.206, 0.269, x)) *
      ease(squeeze(0.009, 0.041, z)) *
      ease(squeeze(1.19, 1.28, y)) *
      ease(squeeze(1.46, 1.375, y)) *
      ease(squeeze(-0.232, -0.132, t)) *
      ease(squeeze(0.05, -0.045, t)) *
      ease(squeeze(0.143, 0.062, tangent)) *
      ease(squeeze(-0.099, -0.03, u));
    const pad = 0.11 - 0.047 * (tangent / 0.11) ** 2;
    const tuck = gain * Math.min(0.117, Math.max(0, pad - u));
    if (tuck > 0) {
      P.addScaledVector(normal, tuck);
      P.addScaledVector(lead.upAxis, -0.32 * tuck);
      put(P, p, k);
    }
  }
}
function clearFront(s, p, i, arm, side, gate) {
  for (const k of s.seams.front[i]) {
    const x = Math.abs(s.rest[k]),
      z = s.rest[k + 2],
      y = s.rest[k + 1];
    const cut = i ? 0.008 : -0.087;
    if (z <= cut) continue;
    const width = i ? 1 : ease(squeeze(-0.087, -0.022, z)) * ease(squeeze(0.255, 0.197, x));
    if (width <= 0) continue;
    take(P, p, k);
    D.subVectors(P, arm.at);
    const t = D.dot(arm.upAxis),
      u = D.dot(side);
    const b = D.addScaledVector(arm.upAxis, -t).addScaledVector(side, -u).length();
    const gain =
      gate *
      width *
      ease(squeeze(0.057, 0.131, x)) *
      ease(squeeze(i ? 0.008 : -0.082, i ? 0.047 : -0.005, z)) *
      ease(squeeze(1.126, 1.229, y)) *
      ease(squeeze(1.478, 1.37, y)) *
      ease(squeeze(-0.268, -0.165, t)) *
      ease(squeeze(0.073, -0.032, t)) *
      ease(squeeze(0.154, 0.08, b)) *
      ease(squeeze(-0.162, -0.064, u));
    const pad = (i ? 0.098 : 0.106) - 0.032 * (b / 0.095) ** 2;
    const push = gain * Math.min(0.131, Math.max(0, pad - u));
    if (push > 0) put(P.addScaledVector(side, push), p, k);
  }
}
function rollOut(s, p, lead, outer, hang) {
  for (const k of s.seams.wings) {
    const x = -s.rest[k],
      z = -s.rest[k + 2],
      y = s.rest[k + 1];
    if (x < 0.173 || y < 1.17 || y > 1.48) continue;
    take(P, p, k);
    D.subVectors(P, lead.at);
    const t = D.dot(lead.upAxis),
      u = D.dot(outer);
    const gap = D.addScaledVector(lead.upAxis, -t).addScaledVector(outer, -u).length();
    const gain =
      hang *
      ease(squeeze(0.173, 0.256, x)) *
      ease(squeeze(0.009, 0.037, z)) *
      ease(squeeze(1.17, 1.25, y)) *
      ease(squeeze(1.48, 1.384, y)) *
      ease(squeeze(-0.268, -0.196, t)) *
      ease(squeeze(0.023, -0.07, t)) *
      ease(squeeze(0.166, 0.064, gap)) *
      ease(squeeze(-0.087, -0.009, u));
    const pad = 0.104 - 0.038 * (gap / 0.108) ** 2;
    const fold = gain * Math.min(0.072, Math.max(0, pad - u));
    if (fold > 0) put(P.addScaledVector(outer, fold), p, k);
  }
}
function pressSides(s, p, hems) {
  const weave = s.seams;
  for (let i = 0; i < weave.gussets.length; i++) {
    const k = weave.gussets[i];
    const g = hems[s.rest[k] > 0 ? 1 : 0];
    wrap(p, k, g.side, weave.sideWrap, i, 0.093, 0.051);
  }
}
function pressCrease(s, p, hems) {
  const weave = s.seams;
  for (const g of hems) {
    if (!g.front.gate) continue;
    for (let i = 0; i < weave.crease.length; i++) wrap(p, weave.crease[i], g.front, weave.frontWrap, i, 0.096, 0.061);
  }
}
function clearGrip(s, p, base, along) {
  for (const k of s.seams.wings) {
    take(P, p, k);
    D.subVectors(P, base);
    const z = D.x * along.x + D.y * along.y + D.z * along.z;
    if (z <= -0.186 || z >= -0.096) continue;
    const dx = D.x + along.x * -z,
      dy = D.y + along.y * -z,
      dz = D.z + along.z * -z;
    const radial = dx * dx + dy * dy + dz * dz;
    if (radial >= 0.035 * 0.035) continue;
    const push =
      0.013 *
      ease(squeeze(-0.186, -0.166, z)) *
      ease(squeeze(-0.096, -0.142, z)) *
      ease(squeeze(0.035 * 0.035, 0.012 * 0.012, radial));
    put(P.addScaledVector(along, -push), p, k);
  }
}
// Narrow ribbon over the upper sleeve (`m`). Retain the scanned fabric
// and carry it with the sleeve at its original local placement.
function carryRibbon(s, p, n, m) {
  const { strip, ribbon } = s.seams;
  for (let i = 0; i < strip.length; i++) {
    const k = strip[i],
      j = 6 * i;
    P.x = ribbon[j];
    P.y = ribbon[j + 1];
    P.z = ribbon[j + 2];
    put(P.applyMatrix4(m), p, k);
    P.x = ribbon[j + 3];
    P.y = ribbon[j + 4];
    P.z = ribbon[j + 5];
    put(P.transformDirection(m), n, k);
  }
}
// Keep the underside of each small tab against its moving backing.
function seatTabs(s, p) {
  for (const { a, patch } of s.seams.tabs) {
    for (let j = 0; j < 3; j++) {
      const b = a + j;
      let sum = 0;
      for (const k of patch) sum += p[k + j];
      const shift = (p[b] + p[b + 3] + p[b + 6]) / 3 - sum / patch.length;
      for (const k of patch) p[k + j] += shift;
    }
  }
}
// After the sleeve projection, place the bound ribbon exactly once.
// Projecting all cloth out of the jacket includes its own lining.
export function finishMantle(s, rig, inv) {
  if (!s?.seams) return;
  const weave = s.seams;
  if (!weave.front) weigh(s);
  const p = s.geo.attributes.position.array;
  const n = s.geo.attributes.normal.array;
  // Guide the side drape inwards and behind the elbow. A nearest-point
  // projection alone pushes folded sections through to opposite sides of
  // the sleeve. Use one material direction over the width of each fold.
  const root = new Matrix4().multiplyMatrices(inv, rig.chest.matrixWorld);
  const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
  const back = V(0, 0, -1).transformDirection(root);
  const center = V().setFromMatrixPosition(root);
  const hems = [rig.arms.R, rig.arms.L].map((arm, i) => {
    const m = new Matrix4().multiplyMatrices(inv, arm.fore.matrixWorld);
    // Both scanned cuffs sit off the nominal bone axis, especially the right.
    const cuff = i ? V(-0.00723, -0.259501, 0.006546) : V(-0.060243, -0.215106, -0.007788);
    const axis = cuff.transformDirection(m),
      at = V().setFromMatrixPosition(m);
    const depth = back.dot(D.subVectors(at, center));
    function guide(toward, gate) {
      const deflect = toward.projectOnPlane(axis);
      gate *= ease(squeeze(0.15, 0.63, deflect.length()));
      deflect.normalize();
      return { at, axis, deflect, tan: deflect.clone().cross(axis), gate };
    }
    const up = new Matrix4().multiplyMatrices(inv, arm.upper.matrixWorld);
    const upAxis = V(0, -1, 0).transformDirection(up);
    const inward = V(i ? -1 : 1, 0.12, -0.68)
      .transformDirection(root)
      .projectOnPlane(upAxis);
    const tuck = ease(squeeze(0.06, 0.51, inward.length()));
    inward.normalize();
    return {
      at,
      inward,
      upAxis,
      tuck,
      rear: guide(V(i ? -0.29 : 0.88, 0.08, -1).transformDirection(root), ease(squeeze(-0.026, 0.099, depth))),
      side: guide(V(i ? -1 : 1, 0, -0.49).transformDirection(root), ease(squeeze(0.183, 0.042, depth))),
      front: guide(back.clone(), ease(squeeze(-0.034, -0.14, depth))),
    };
  });
  drapeWings(s, p, hems);
  // Under a rising rearward arm, draw the cape's free fold toward the
  // back of the shoulder. Move a continuous band of the bind surface
  // together, including each copy of the corners on the lower lining.
  const lead = hems[0],
    normal = V(0, 0.17, 0).applyMatrix4(root).sub(lead.at).projectOnPlane(lead.upAxis);
  const reach = normal.length();
  const turn =
    ease(squeeze(0.18, 0.59, lead.upAxis.dot(back))) *
    ease(squeeze(-0.63, -0.23, lead.upAxis.dot(V(0, 1, 0).transformDirection(root)))) *
    ease(squeeze(0.071, 0.125, reach));
  if (turn > 0) {
    normal.normalize();
    drawBack(s, p, lead, normal, turn);
  }
  // The front layer continues around the arm openings into the
  // padding. Move coincident corners and linings together, including
  // the narrow vertical seam along the ribs.
  for (const [i, arm] of hems.entries()) {
    const side = V(0, 0.17, 0).applyMatrix4(root).sub(arm.at).projectOnPlane(arm.upAxis);
    const gate =
      ease(squeeze(0.058, 0.126, side.length())) *
      ease(squeeze(i ? 0.12 : 0.51, i ? -0.38 : 0.1, arm.upAxis.dot(back)));
    if (gate <= 0) continue;
    side.normalize();
    clearFront(s, p, i, arm, side, gate);
  }
  // Roll the back of the short shoulder panel outward when the arm
  // hangs. This trailing edge sits over the sleeve in the rest mesh.
  const outer = V(-1, 0.15, -0.79).transformDirection(root).projectOnPlane(lead.upAxis);
  const hang =
    ease(squeeze(0.61, 0.91, lead.upAxis.dot(V(0, -1, 0).transformDirection(root)))) *
    ease(squeeze(0.064, 0.48, outer.length()));
  if (hang > 0) {
    outer.normalize();
    rollOut(s, p, lead, outer, hang);
  }
  // Compress the padded side seam under the returning inner elbow.
  pressSides(s, p, hems);
  pressCrease(s, p, hems);

  // The final sleeve wraps can carry the loose side panel back over
  // the grip end during a long settle. Recheck the finite end after both
  // drapes are in place. Ease the nearby fold along its original exit.
  const prop = new Matrix4().multiplyMatrices(inv, rig.sword.matrixWorld);
  const base = V().setFromMatrixPosition(prop);
  const along = V(0, 0, 1).transformDirection(prop);
  clearGrip(s, p, base, along);

  carryRibbon(s, p, n, new Matrix4().multiplyMatrices(inv, rig.arms.R.upper.matrixWorld));
  seatTabs(s, p);
}
export function foldHem(s, rig, inv, dt) {
  if (!s?.joints || !s.rest || !s.geo) return;
  const { position, normal: attr } = s.geo.attributes,
    p = position.array,
    n = attr.array;
  const radius = 0.148,
    start = radius + 0.014;
  // Form a broad crease around the mounted prop. All duplicate corners
  // use the same material-space offset. Bias fabric towards the back
  // panel rather than ejecting the two sides of one triangle apart.
  const rel = new Matrix4().multiplyMatrices(inv, rig.sword.matrixWorld);
  const center = new Vector3().setFromMatrixPosition(rel);
  const axis = new Vector3(0, 0, 1).transformDirection(rel);
  const normal = new Vector3().setFromMatrixPosition(rig.chest.matrixWorld).applyMatrix4(inv);
  const from = new Vector3().setFromMatrixPosition(rig.pelvis.matrixWorld).applyMatrix4(inv);
  normal.lerp(from, 0.55).sub(center).projectOnPlane(axis);
  const fade = ease(squeeze(0.012, 0.071, normal.length()));
  normal.normalize();
  const tangent = new Vector3().crossVectors(normal, axis);
  // The back panel starts on the shoulder. As the upper arm passes
  // behind the side seam, let that panel ride around the back, instead
  // of moving a handful of isolated tips across the grip.
  const rib = new Matrix4().multiplyMatrices(inv, rig.chest.matrixWorld);
  const across = new Vector3(1, 0, 0).transformDirection(rib);
  const ahead = new Vector3(0, 0, 1).transformDirection(rib);
  const pivot = new Vector3().setFromMatrixPosition(rib);
  const relative = center.clone().sub(pivot);
  const h = relative.dot(across),
    d = relative.dot(ahead),
    a = axis.dot(across),
    b = axis.dot(ahead);
  const elbow = Math.min(h, h - 0.162 * a);
  const back = Math.min(d, d - 0.162 * b);
  const offset = ease(squeeze(-0.066, -0.25, elbow)) * ease(squeeze(0.072, -0.226, back));
  const phi = Math.min(Math.atan2(Math.max(0.04, -h), -d), Math.atan2(Math.max(0.04, -h + 0.162 * a), -d + 0.162 * b));
  const target = offset * Math.max(0, Math.min(1.072, 1.475 - phi));
  const prev = s.gripSlide ?? target;
  const sweep = (s.gripSlide =
    dt < 0 ? target : prev + Math.min(dt * 7.35, Math.max(-dt * 4.95, (target - prev) * (1 - Math.exp(-dt * 26)))));
  const wing = new Vector3(1, 0, 0).transformDirection(rel);
  const spread = Math.abs(wing.dot(normal));
  const hung = s.cloth?.mine; // (the cloth keeps off the sword and the floor itself: cloak.js)
  for (let k = 0; k < p.length; k += 3) {
    if (hung && hung[k / 3]) continue;
    if (sweep > 0.001 && s.rest[k + 1] < 1.429) {
      const a = p[k] - pivot.x,
        b = p[k + 1] - pivot.y,
        c = p[k + 2] - pivot.z;
      const x = a * across.x + b * across.y + c * across.z,
        z = a * ahead.x + b * ahead.y + c * ahead.z;
      const f =
        ease(squeeze(1.429, 0.981, s.rest[k + 1])) * ease(squeeze(0.183, -0.055, z)) * ease(squeeze(0.34, -0.14, x));
      const theta = (sweep * f) / Math.sqrt(1 + 7.02 * (x * x + z * z) * sweep * sweep),
        si = Math.sin(theta),
        co = Math.cos(theta) - 1;
      const dx = x * co - z * si,
        dz = x * si + z * co;
      p[k] += across.x * dx + ahead.x * dz;
      p[k + 1] += across.y * dx + ahead.y * dz;
      p[k + 2] += across.z * dx + ahead.z * dz;
      const nx = n[k] * across.x + n[k + 1] * across.y + n[k + 2] * across.z;
      const nz = n[k] * ahead.x + n[k + 1] * ahead.y + n[k + 2] * ahead.z;
      const ax = nx * co - nz * si,
        az = nx * si + nz * co;
      n[k] += across.x * ax + ahead.x * az;
      n[k + 1] += across.y * ax + ahead.y * az;
      n[k + 2] += across.z * ax + ahead.z * az;
    }
    const dx = p[k] - center.x,
      dy = p[k + 1] - center.y,
      dz = p[k + 2] - center.z;
    const u = dx * axis.x + dy * axis.y + dz * axis.z;
    if (u > -0.421 && u < 1.16) {
      const v = dx * normal.x + dy * normal.y + dz * normal.z;
      if (v > -0.451 && v < 0.212) {
        const w = Math.abs(dx * tangent.x + dy * tangent.y + dz * tangent.z);
        if (w < 0.374) {
          // Protect the full wing and taper over a patch broad enough
          // for the long low-poly triangles in the lining and train.
          const end = ease(squeeze(-0.421, -0.243, u)) * ease(squeeze(1.16, 0.958, u));
          const grip = ease(squeeze(0.342, 0.093, u)),
            cross = ease(squeeze(0.185, 0.05, Math.abs(u - 0.152)));
          const pad = 0.081 + 0.014 * grip + cross * (0.017 + 0.049 * spread);
          const reach = 0.079 + cross * 0.063;
          const edge = ease(squeeze(0.329 + cross * 0.045, reach, w));
          // When the tip passes behind a loose fold, the longest diagonal
          // faces straddle a wider depth range than the shoulder. Give the
          // whole fold the same side before fading into the free tail.
          const loose = ease(squeeze(0.621, 0.86, u)) * ease(squeeze(0.846, 0.558, s.rest[k + 1]));
          const ramp = ease(squeeze(-0.451, -0.157 - 0.094 * loose, v));
          const gap = pad - v,
            force = gap >= 0.023 ? gap : gap > -0.023 ? (gap + 0.023) ** 2 / 0.092 : 0;
          const tether = ease(squeeze(1.397, 1.068, s.rest[k + 1]));
          const push = force * ramp * edge * end * fade * tether;
          // When the loose tails are caught behind the middle of the arc,
          // route the outer fold around it. Otherwise a sharp reversal can
          // drag one layer right through it towards the spine.
          if (v < -0.108 && u > 0.344) {
            const angle = -tangent.y;
            const shift =
              0.083 *
              angle *
              ease(squeeze(0.344, 0.618, u)) *
              ease(squeeze(0.95, 0.574, s.rest[k + 1])) *
              ease(squeeze(-0.108, -0.216, v)) *
              ease(squeeze(-0.447, -0.327, v)) *
              edge *
              end *
              fade;
            p[k] += tangent.x * shift;
            p[k + 1] += tangent.y * shift;
            p[k + 2] += tangent.z * shift;
          }
          // Curve the remaining material around the finite heel rather
          // than trapping a line of it behind the bulge at the end.
          if (u > -0.227 && u < -0.011 && w < 0.13) {
            const radial = Math.sqrt((v + push) ** 2 + w * w);
            const amount = tether * (u + 0.227) * ease(squeeze(0.13, 0.05, radial)) * ease(squeeze(-0.011, -0.119, u));
            p[k] -= axis.x * amount;
            p[k + 1] -= axis.y * amount;
            p[k + 2] -= axis.z * amount;
          }
          p[k] += normal.x * push;
          p[k + 1] += normal.y * push;
          p[k + 2] += normal.z * push;
        }
      }
    }
    const y = p[k + 1];
    if (y >= start) continue;
    const d = start - y,
      arc = Math.min(Math.PI * 0.5, d / radius),
      tail = d - radius * arc;
    // The unwrapped distance goes to the same side of the hem at duplicate
    // facet corners. Carry existing spread so it does not fold into the boots.
    const x = p[k],
      z = p[k + 2];
    const side = Math.tanh(x * 2.1);
    const ux = 0.82 * side,
      uz = -1,
      den = 1 / Math.hypot(ux, uz);
    const ax = ux * den,
      az = uz * den;
    const si = Math.sin(arc),
      co = Math.cos(arc);
    const stretch = Math.max(0.18, 1 - 0.69 * Math.min(1, Math.hypot(x, z)));
    const along = (radius * (1 - co) + tail) * stretch;
    p[k] = x + ax * along;
    p[k + 2] = z + az * along;
    p[k + 1] = start - radius * si + Math.min(0.016, tail * 0.065) * (1 + 0.47 * Math.sin(x * 37 + z * 7));
    const radial = n[k] * ax + n[k + 2] * az;
    const diff = radial * (co - 1) - n[k + 1] * si;
    n[k] += diff * ax;
    n[k + 2] += diff * az;
    n[k + 1] = n[k + 1] * co + radial * si;
  }
  mantle(s, rig, inv);
  position.needsUpdate = attr.needsUpdate = true;
}
// Inversion has no standing sole constraint. Infer support height from real
// referenced mesh vertices in the yaw-local frame, including the hood.
export class RollContact {
  constructor(rig) {
    this.free = rig.offHand?.open;
    this.root = rig.root;
    this.body = rig.body;
    this.inv = new Matrix4();
    this.relative = new Matrix4();
    this.shapes = new WeakMap();
  }
  place() {
    let low = 1;
    this.inv.copy(this.root.matrixWorld).invert();
    this.body.traverseVisible((n) => {
      const g = n.geometry,
        p = g?.attributes.position;
      if (!n.isMesh || !p || !g.drawRange.count || n.isInstancedMesh || n.isBatchedMesh || n.userData.rigidBatch)
        return;
      const e = this.relative.multiplyMatrices(this.inv, n.matrixWorld).elements;
      if (e[13] > 0.65) return;
      const a = g.drawRange.start,
        idx = g.index?.array,
        b = Math.min(idx?.length ?? p.count, a + g.drawRange.count);
      let ids = this.shapes.get(g);
      if (!ids || ids.a !== a || ids.b !== b) {
        const unique = new Set();
        for (let i = a; i < b; i++) unique.add(idx ? idx[i] : i);
        this.shapes.set(g, (ids = { a, b, pts: [...unique] }));
      }
      // The free glove curls just after this floor solve. Its lowest
      // facet shortens as the knuckles take the weight.
      const closure = n === this.free ? 0.009 * (this.curl ?? 0) : 0;
      const z = p.array;
      // Compare in a variable of this function's own. Every write to one
      // that is shared with place() makes an object in Chrome.
      let least = low;
      for (const i of ids.pts) {
        const j = 3 * i,
          y = e[1] * z[j] + e[5] * z[j + 1] + e[9] * z[j + 2] + e[13] + closure;
        least = Math.min(least, y);
      }
      low = least;
    });
    if (low < 0.048) {
      const a = Math.max(0, 0.048 - low);
      // Smooth onset when the head is still approaching, firm floor below it.
      const up = a >= 0.08 ? a - 0.04 : (a * a) / 0.16;
      this.body.matrix.elements[13] += up;
      this.root.updateMatrixWorld(true);
    }
  }
}
