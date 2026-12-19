// The segmented sleeves stop below the shoulder caps. Their inner side
// is open along the sleeve where the scan joined the shirt. Give the
// existing joint lining a continuous inside, sharing its original rim
// and index buffer. Do not rescale the joint or replace the outer cloth.
import { Matrix4, Vector3 } from 'three';

const count = 504;

function liner(mesh, rig, first, fromJoint, left, elbow = false) {
  const sphere = elbow ? 0.05 : 0.066;
  const body = mesh.geometry.attributes,
    pos = body.position;
  if (!body.normal || first < 0 || first + count > pos.count) return;
  const points = pos.array.slice(first * 3, (first + count) * 3);
  const normals = body.normal.array.slice(first * 3, (first + count) * 3);
  const toJoint = fromJoint.clone().invert();
  const v = new Vector3(),
    n = new Vector3();
  const uv = body.aGUV?.array.slice(first * 2, (first + count) * 2);
  const length = -(left ? rig.arms.L : rig.arms.R).fore.position.y;
  if (Math.abs(length - 0.28) > 0.002) return;
  // A separate pair of openings sits just past the elbow. Keep the
  // proximal half of that joint, then taper inside the fitted plate.
  // Both linings terminate inside closed sections of the outer shell.
  const radii = elbow
    ? left
      ? [0, 0.05, 0.054, 0.047, 0]
      : [0, 0.051, 0.056, 0.049, 0]
    : left
      ? [0, 0.056, 0.049, 0.046, 0]
      : [0, 0.052, 0.045, 0.042, 0];
  const levels = elbow
    ? left
      ? [0, 0.022, 0.07, 0.117, 0.143]
      : [0, 0.022, 0.055, 0.085, 0.112]
    : [0, 0.21 * length, 0.55 * length, 0.91 * length, 1.012 * length];
  for (let k = 0; k < count; k++) {
    v.fromArray(points, 3 * k).applyMatrix4(toJoint);
    if (Math.abs(v.length() - sphere) > 0.00015) return;
    if (v.y > -0.0001) continue;
    const j = Math.round((-Math.asin(Math.max(-1, v.y / sphere)) * 8) / Math.PI);
    const radius = radii[j];
    const y = -levels[j];
    const r = Math.hypot(v.x, v.z);
    const x = j === 4 ? 0 : v.x / r,
      z = j === 4 ? 0 : v.z / r;
    n.set(x, (elbow ? [0, 0.07, -0.04, -0.29, -1] : [0, -0.125, -0.06, -0.12, -1])[j], z).transformDirection(fromJoint);
    // The segmented upper sleeve has an oblique opening toward the
    // inside of the elbow. Fit the lining under that one sector of
    // the fold without changing the outer rim or the joint centres.
    const side = left || elbow ? 0 : Math.max(0, Math.min(1, (x - 0.03) / 0.62));
    const depth = radius + [0, 0.006, 0.02, 0.018, 0][j] * side * side;
    v.set(x * depth, y, z * depth);
    // The bracer is offset from the elbow axis in the bind pose.
    // Follow its centre so an oblique view cannot see past the seam.
    if (elbow) {
      v.x -= (left ? [0, 0.002, 0.004, 0.008, 0.011] : [0, 0.009, 0.022, 0.027, 0.03])[j];
      v.z -= (left ? [0, 0, 0.001, 0.003, 0.005] : [0, 0.006, 0.009, 0.01, 0.011])[j];
    }
    v.applyMatrix4(fromJoint);
    v.toArray(points, k * 3);
    n.toArray(normals, k * 3);
    if (uv) uv[2 * k + 1] = y;
  }
  const join = elbow && forearmJoin(mesh, first, left, points, normals, uv);
  const segments = [];
  function link(attr, offset, values) {
    if (!attr || !values) return;
    offset *= attr.itemSize;
    if (offset < 0 || offset + values.length > attr.array.length) return;
    segments.push({ attr, offset, values, original: attr.array.slice(offset, offset + values.length) });
  }
  function add(a, i) {
    link(a.position, i, points);
    link(a.normal, i, normals);
    link(a.aGUV, i, uv);
  }
  add(body, first);
  const draw = mesh.userData.batchRun;
  if (draw && draw.n === pos.count) {
    const attrs = draw.mesh.geometry.attributes;
    add(attrs, draw.v0 + first);
    const depth = rig.root.children.find((o) => o.userData.rigidBatch && o.name === 'rigidShadow')?.geometry.attributes;
    const slot = attrs.aRigid.getX(draw.v0);
    const ix = depth?.aRigid.array.indexOf(slot) ?? -1;
    if (ix >= 0 && depth.aRigid.getX(ix + draw.n - 1) === slot) link(depth.position, ix + first, points);
  }
  return {
    mesh,
    segments,
    fit: (p, w, grip) => {
      if (!grip) return false;
      if (join) join();
      return true;
    },
  };
}
export function armLinings(rig) {
  const panels = [];
  const skinMesh = rig.root.children.find((o) => o.userData.bodySkin);
  const skin = skinMesh?.userData.bodySkin;
  for (const left of [true, false])
    for (const elbow of [false, true]) {
      const node = (left ? rig.arms.L : rig.arms.R)[elbow ? 'fore' : 'upper'];
      const start = elbow ? (left ? 383 : 541) : left ? 542 : 684;
      if (skin) {
        const j = skin.nodes.indexOf(node);
        if (j < 0) continue;
        const ix = skin.own.indexOf(j);
        if (ix >= 0 && skin.own[ix + start + count - 1] === j)
          panels.push(liner(skinMesh, rig, ix + start, skin.binv[j].clone().invert(), left, elbow));
      } else {
        for (const mesh of node.children) {
          if (!mesh.isMesh || mesh.userData.slot !== 'arms') continue;
          const size = mesh.geometry.attributes.position.count;
          if (size === count || size === start + count)
            panels.push(liner(mesh, rig, size - count, new Matrix4(), left, elbow));
        }
      }
    }
  return panels.filter(Boolean);
}

// The importer split the two forearm pieces along a jagged loop. Looking
// down an arm used to expose the far glove through that loop. A larger elbow
// cap alone leaves the opening at grazing angles. Sew the actual drawn rims
// together, including their motion under the fitted cuff. Keep the sleeve's
// existing face count, draw batches and depth pass. Only the hidden end of
// the lining needs a lower-resolution cap.
//
// The ordered rims and strip diagonals are from this costume's bind pose.
// They describe the two opposite boundary walks. A advances the elbow side,
// B the cuff side. Do not use these runs on a differently segmented rig.
const joins = [
  {
    elbow: [374, 376, 38, 324, 14, 349, 343, 332, 331, 341, 41, 358, 71, 366],
    cuff: [677, 665, 734, 650, 738, 668, 674, 686, 704, 710, 767, 713, 762, 695],
    strip: 'ABBAABBAABBABABAABBAABBAABBA',
  },
  {
    elbow: [49, 64, 203, 194, 207, 206, 222, 228, 233, 186, 170, 167, 139, 61, 48, 47],
    cuff: [132, 145, 142, 356, 351, 2, 363, 0, 373, 342, 333, 326, 330, 134, 135, 85],
    strip: 'BABABAABBABABABABABAABBAABBABAAB',
  },
];

function forearmJoin(mesh, first, left, points, normals, uv) {
  if (first !== (left ? 383 : 541) || !mesh.parent || !uv) return;
  const part = mesh.parent.children.find(
    (m) => m.isMesh && m.userData.slot === 'arms' && m.geometry.attributes.position.count === (left ? 433 : 774)
  );
  if (!part || !part.geometry.attributes.aGUV || !part.geometry.attributes.normal) return;
  const a = mesh.geometry.attributes,
    b = part.geometry.attributes;
  const { elbow, cuff, strip } = joins[+left];
  if (
    elbow.some((i) => Math.abs(a.position.getY(i) + 0.073) > 0.041) ||
    cuff.some((i) => Math.abs(b.position.getY(i) + 0.085) > 0.036)
  )
    return;
  // Keep the outer hemisphere and the ring just inside the sleeve.
  // The remaining sixty triangles form the inner cap and the fitted seam.
  const faces = [],
    rim = new Map(),
    index = mesh.geometry.index;
  for (let i = 0; i < count; i += 3) {
    if (Math.max(points[3 * i + 1], points[3 * i + 4], points[3 * i + 7]) > -0.0219) continue;
    faces.push(i);
    for (let j = i; j < i + 3; j++) {
      if (Math.abs(points[j * 3 + 1] + 0.022) > 0.0001) continue;
      const v = new Vector3().fromArray(points, j * 3);
      const angle = Math.atan2(v.z + (left ? 0 : 0.006), v.x + (left ? 0.002 : 0.009));
      const bin = (Math.round((angle * 6) / Math.PI) + 12) % 12;
      rim.set(bin, v);
    }
  }
  if (faces.length !== 60 || rim.size !== 12 || !index || index.count < count) return;
  for (let i = 0; i < count; i++) if (index.array[index.count - count + i] !== first + i) return;

  const m = (60 - strip.length - 12) / 2;
  const inner = Array.from({ length: m }, (_, i) => {
    const angle = (i * Math.PI * 2) / m,
      radius = left ? 0.054 : 0.056;
    return new Vector3(
      Math.cos(angle) * radius - (left ? 0.004 : 0.022),
      left ? -0.07 : -0.055,
      Math.sin(angle) * radius - (left ? 0.001 : 0.009)
    );
  });
  const end = new Vector3(left ? -0.008 : -0.027, left ? -0.117 : -0.085, left ? -0.003 : -0.01);
  let slot = 0;
  const face = (v, w, u) => {
    const k = faces[slot++];
    const normal = w.clone().sub(v).cross(u.clone().sub(v)).normalize();
    for (const [j, p] of [v, w, u].entries()) {
      p.toArray(points, 3 * (k + j));
      normal.toArray(normals, 3 * (k + j));
      uv[2 * (k + j)] = p.x;
      uv[2 * (k + j) + 1] = p.y;
    }
  };
  for (let i = 0, j = 0; i < 12 || j < m; ) {
    const p = rim.get(i % 12),
      q = inner[j % m];
    if ((i + 1) * m <= (j + 1) * 12) face(p, rim.get(++i % 12), q);
    else face(p, inner[++j % m], q);
  }
  for (let i = 0; i < m; i++) face(inner[i], inner[(i + 1) % m], end);

  const corners = [];
  const bind = (target, src, i) => {
    corners.push([target * 3, src.position.array, src.normal.array, i * 3]);
    uv[2 * target] = src.aGUV.getX(i);
    uv[2 * target + 1] = src.aGUV.getY(i);
  };
  let i = 0,
    j = 0;
  for (const step of strip) {
    const k = faces[slot++];
    bind(k, a, elbow[i % elbow.length]);
    bind(k + 2, b, cuff[j % cuff.length]);
    if (step === 'A') bind(k + 1, a, elbow[++i % elbow.length]);
    else bind(k + 1, b, cuff[++j % cuff.length]);
  }
  // Called after the real sleeve and wrist panels are seated. Copy the
  // posed endpoints for each side, so even a folded cuff leaves no gap.
  return () => {
    for (let k = 0; k < corners.length; k++) {
      const c = corners[k],
        dst = c[0],
        p = c[1],
        n = c[2],
        src = c[3];
      for (let d = 0; d < 3; d++) {
        points[dst + d] = p[src + d];
        normals[dst + d] = n[src + d];
      }
    }
  };
}
