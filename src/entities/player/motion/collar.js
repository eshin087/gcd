// The wide wool collar is part of the rigid hood scan. Let the lower
// fold move with a rising shoulder instead of cutting through the upper
// sleeve. The face and hood peak stay on the original head transform.
import { Matrix4, Vector3 } from 'three';
import { put, take } from '../points.js';
const v = (...a) => new Vector3(...a);
const m = () => new Matrix4();
const clamp = (x, a, b) => Math.max(a, Math.min(x, b));
const sat = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};
const soft = (x, d) => (x > d ? x : x < -d ? 0 : (x + d) ** 2 / (4 * d));
const pt = (frame, x, y, z) => v(x, y, z).applyMatrix4(frame);
function panel(mesh, root, bind, n, tag, configure) {
  const g = mesh.geometry;
  if (!g?.index || g.attributes.position.count < n || !g.attributes.normal) return;
  const p = g.attributes.position.array;
  let h = 2166136261;
  for (const u of new Uint32Array(p.buffer, p.byteOffset, p.length)) h = Math.imul(16777619, h ^ u);
  if (h >>> 0 !== tag) return;
  const points = p.slice(0, n * 3),
    normals = g.attributes.normal.array.slice(0, n * 3);
  const result = bind(mesh, root, points, normals);
  const raw = result.segments[0].original;
  // Only the positions change here. Grip checks which normals are also
  // used by other panels before it skips any upload.
  result.fixedNormals = normals;
  const update = configure(mesh, raw, points);
  result.fit = (p, w, pose) => !!pose && mesh.visible && update();
  return result;
}
function cowl(rig) {
  return (mesh, raw, points) => {
    const mask = [], bands = [];
    for (let i = 0; i < raw.length; i += 3) {
      const y = raw[i + 1],
        z = raw[i + 2];
      const band = sat((0.114 - y) / 0.096) * sat((0.131 - z) / 0.071);
      if (band > 0) {
        mask.push(i);
        bands.push(band);
      }
    }
    const a = v(),
      relative = m(),
      inv = m(),
      P = v();
    const shoulders = [rig.arms.R.upper, rig.arms.L.upper].map((arm, side) => ({
      arm, socket: v(), axis: v(), normal: v(), along: v(), r: side ? 0.085 : 0.101,
    }));
    return () => {
      inv.copy(mesh.matrixWorld).invert();
      for (const { arm, socket, axis, normal, along } of shoulders) {
        relative.multiplyMatrices(inv, arm.matrixWorld);
        socket.set(0, 0.005, 0).applyMatrix4(relative);
        axis.set(0, -1, 0).transformDirection(relative);
        normal.set(0, 0.095, -0.041).sub(socket).projectOnPlane(axis).normalize();
        along.copy(axis).cross(normal);
      }
      // Keep both shoulder contacts in order. No tuple or iterator per vertex.
      let change = false;
      for (let i = 0; i < mask.length; i++) {
        const k = mask[i], band = bands[i];
        P.fromArray(raw, k);
        for (let side = 0; side < 2; side++) {
          const { socket, axis, normal, along, r } = shoulders[side];
          a.subVectors(P, socket);
          const t = a.dot(axis);
          if (t < -0.005 || t > 0.396) continue;
          const across = Math.abs(a.dot(along));
          if (across > r + 0.079) continue;
          const gap = a.dot(normal);
          if (gap > r + 0.043 || gap < -0.127) continue;
          const over = sat((0.122 + gap) / 0.099) * sat((t + 0.004) / 0.088) * sat((0.39 - t) / 0.11);
          const height = r - 0.038 * (across / r) ** 2;
          const amount = Math.min(0.086, soft(height - gap, 0.031)) * over * band * sat((r + 0.079 - across) / 0.114);
          if (amount > 0.0001) {
            P.addScaledVector(normal, amount);
            change = true;
          }
        }
        points[k] = P.x;
        points[k + 1] = P.y;
        points[k + 2] = P.z;
      }
      return change;
    };
  };
}
// Compress the cloth near the right elbow against the leg pads as the
// runner crouches. Keep the inner elbow and the fitted forearm intact.
function elbow(rig) {
  return (mesh, raw, points) => {
    const mask = [];
    for (let k = 0; k < raw.length; k += 3) if (raw[k + 1] < -0.072 || (k >= 615 * 3 && k < 675 * 3)) mask.push(k);
    const P = v(),
      D = v(),
      inv = m(),
      frame = m(),
      centre = v(),
      radial = v();
    const parts = [rig.legs.R.thigh, rig.legs.R.shin].map((obj) => ({ obj, a: v(), axis: v(), span: 0 }));
    return () => {
      inv.copy(mesh.matrixWorld).invert();
      centre.set(-0.009, 0.173, 0.108).applyMatrix4(frame.multiplyMatrices(inv, rig.chest.matrixWorld));
      const reach = radial.copy(centre).setY(0).length();
      const width = clamp(reach - 0.056, 0.051, 0.17);
      radial.normalize();
      for (let i = 0; i < 2; i++) {
        const { obj, a, axis } = parts[i];
        frame.multiplyMatrices(inv, obj.matrixWorld);
        a.set(0, -0.045, -0.015).applyMatrix4(frame);
        axis.set(0, i ? -0.18 : -0.384, i ? -0.032 : -0.016).applyMatrix4(frame).sub(a);
        parts[i].span = axis.length();
        axis.normalize();
      }
      let active = false;
      for (const k of mask) {
        take(P, raw, k);
        // The scan has a small disconnected piece of the lining on the
        // outside of the upper sleeve. Seat this fold against the lining
        // through a turn, preserving its shape and the arm's outside edge.
        if (k >= 615 * 3 && k < 675 * 3) {
          P.x += 0.054;
          active = true;
        }
        for (const { a, axis, span } of parts) {
          D.subVectors(P, a);
          D.addScaledVector(axis, -clamp(D.dot(axis), 0, span));
          const length = D.length();
          if (length > 0.181) continue;
          const corr = soft(0.157 - length, 0.022) * sat((-0.073 - P.y) / 0.069);
          if (corr > 0.0001) {
            P.addScaledVector(D, Math.min(0.05, corr) / Math.max(length, 0.01));
            active = true;
          }
        }
        // (Short of this the press below is zero, whatever the zone.)
        if (reach < 0.233 && P.dot(radial) - width > -0.011) {
          const zone =
            sat((-0.057 - P.y) / 0.056) * sat((P.y + 0.303) / 0.059) * sat((0.15 - Math.abs(centre.y - P.y)) / 0.059);
          const squeeze = soft(P.dot(radial) - width, 0.011) * zone;
          if (squeeze > 0.0001) {
            P.addScaledVector(radial, -Math.min(0.081, squeeze));
            active = true;
          }
        }
        put(P, points, k);
      }
      return active;
    };
  };
}
// The small chest patch is a separate piece in the segmented scan.
// An arm over the tunic presses the patch into the fabric. The same
// contact plane damps the loose inner edge of the right sleeve.
function tab(rig) {
  return (mesh, raw, points) => {
    const toward = m(),
      P = v(),
      base = v();
    return () => {
      const chest = toward.copy(mesh.matrixWorld).invert();
      const sleeves = [rig.arms.R.upper, rig.arms.L.upper].map((arm, j) => {
        const f = m().multiplyMatrices(chest, arm.matrixWorld);
        const axis = v(0, -1, 0).transformDirection(f);
        const shoulder = pt(f, 0, 0, 0);
        const toward = shoulder
          .clone()
          .sub(v(-0.012, 0.167, 0.015))
          .projectOnPlane(axis)
          .normalize();
        return { axis, shoulder, toward, r: j ? 0.106 : 0.115 };
      });
      let helped = false;
      for (let k = 0; k < raw.length; k += 3) {
        P.fromArray(raw, k);
        for (const { axis, shoulder, toward, r } of sleeves) {
          base.subVectors(P, shoulder);
          const t = base.dot(axis);
          if (t < 0.023 || t > 0.39) continue;
          base.addScaledVector(axis, -t);
          const x = -toward.dot(base);
          const y = base.addScaledVector(toward, x).length();
          const press =
            soft(r - x - (0.62 * y * y) / r, 0.025) *
            sat((t - 0.033) / 0.069) *
            sat((0.384 - t) / 0.089) *
            sat((0.13 - y) / 0.049) *
            sat((x + 0.08) / 0.093);
          if (press > 0.0001) {
            P.addScaledVector(toward, -Math.min(press, 0.05));
            helped = true;
          }
        }
        P.toArray(points, k);
      }
      return helped;
    };
  };
}
// The two trouser scans are independent. Give their inside folds a
// common boundary below the sewn seam when the thighs pass. Work in
// each panel's own coordinates. Do not change either leg's axis.
function inseam(other) {
  return (mesh, raw, points) => {
    const ids = [];
    for (let k = 0; k < raw.length; k += 3) if (raw[k + 1] < -0.032 && raw[k + 1] > -0.431) ids.push(k);
    const P = v(),
      A = v(),
      B = v(),
      sep = v(),
      f = m();
    return () => {
      const x = f.copy(mesh.matrixWorld).invert().multiply(other.matrixWorld);
      const O = pt(x, 0, 0, 0),
        U = v(0, -1, 0).transformDirection(x);
      let change = false;
      for (const k of ids) {
        P.fromArray(raw, k);
        const t = clamp((P.x - O.x) * U.x + (P.y - O.y) * U.y + (P.z - O.z) * U.z, 0, 0.43);
        A.set(0, P.y, 0);
        B.copy(O).addScaledVector(U, t);
        sep.subVectors(A, B);
        const gap = sep.length();
        if (gap > 0.346 || gap < 0.045) {
          P.toArray(points, k);
          continue;
        }
        const d = (P.x * sep.x + P.z * sep.z) / gap + 0.5 * gap;
        const ease = sat((-0.032 - P.y) / 0.078) * sat((P.y + 0.431) / 0.092);
        const amount = ease * Math.min(0.052, soft(0.01 - d, 0.019));
        if (amount > 0.0001) {
          P.addScaledVector(sep, amount / gap);
          change = true;
        }
        P.toArray(points, k);
      }
      return change;
    };
  };
}
// On this belt the raised waist left four rigid faces separated from
// the strap they cap. Bring the cap under the main band with the cloth.
function buckle() {
  return (mesh, raw, points) => {
    for (let i = 376 * 3; i < 393 * 3; i += 3) {
      points[i + 2] *= 0.42;
      points[i + 1] -= 0.027;
    }
    return () => true;
  };
}
export function fitCollar(rig, bind) {
  const out = [];
  for (const mesh of rig.pelvis.children)
    if (mesh.isMesh && mesh.userData.slot === 'waist') out.push(panel(mesh, rig.root, bind, 393, 1832575983, buckle()));
  for (const [leg, other, n, id, batch] of [
    [rig.legs.L, rig.legs.R, 554, 1875932925, 1743452960],
    [rig.legs.R, rig.legs.L, 639, 1660193583, 4039641736],
  ]) {
    for (const mesh of leg.thigh.children)
      if (mesh.isMesh && mesh.userData.slot === 'legs')
        out.push(
          panel(
            mesh,
            rig.root,
            bind,
            n,
            mesh.geometry.attributes.position.count === n ? id : batch,
            inseam(other.thigh)
          )
        );
  }
  for (const mesh of rig.chest.children)
    if (mesh.isMesh && mesh.userData.slot === 'chest') out.push(panel(mesh, rig.root, bind, 29, 653890279, tab(rig)));
  for (const mesh of rig.head.children)
    if (mesh.isMesh && mesh.userData.slot === 'head')
      out.push(panel(mesh, rig.root, bind, 4487, 2392321999, cowl(rig)));
  for (const mesh of rig.arms.R.upper.children)
    if (mesh.isMesh && mesh.userData.slot === 'arms')
      out.push(
        panel(
          mesh,
          rig.root,
          bind,
          684,
          mesh.geometry.attributes.position.count === 684 ? 909485333 : 2948236272,
          elbow(rig)
        )
      );
  return out.filter(Boolean);
}
