// Static mould dimensions for the segmented hero. Depth samples are in the
// prop frame, so the same fit follows the hand as it slides. Other costumes
// can provide a different section profile without changing the edge solver.
function heroSection(z) {
  if (z < -0.176 || z > 0.128) return 0;
  const end = Math.min(0.0379, 0.0379 + 0.74 * (z + 0.132), 0.0379 - 0.48 * (z + 0.131));
  const wrap = z < -0.108 ? 0.0226 : Math.min(0.0258, 0.0226 + Math.max(0, z) * 0.033);
  // Both lips of the raised seam must clear the inside of the glove.
  const band = 0.028 - 1.4 * Math.max(0, -0.101 - z, z + 0.1002);
  return Math.max(wrap, end, band);
}

// Preserve welded seams. A fingertip triangle can pass through the surface
// even when all three of its vertices lie outside it. Project its closest
// chord at the current depth, distributing displacement between both ends.
export class GripContact {
  constructor(mesh, profile = heroSection) {
    const {
      index,
      attributes: { position },
    } = mesh.geometry;
    this.profile = profile;
    const map = new Map(),
      edge = new Set(),
      indices = [],
      pairs = [];
    for (let k = 0; k < position.count; k++) {
      const key = position.getX(k) + '/' + position.getY(k) + '/' + position.getZ(k);
      if (!map.has(key)) map.set(key, map.size * 3);
      indices.push(map.get(key));
    }
    for (let k = 0; k < index.count; k++) {
      const a = indices[index.getX(k)],
        b = indices[index.getX(k % 3 === 2 ? k - 2 : k + 1)];
      const id = Math.min(a, b) * 1e5 + Math.max(a, b);
      if (!edge.has(id)) {
        edge.add(id);
        pairs.push(a, b);
      }
    }
    this.indices = indices;
    this.pairs = pairs;
    this.work = new Float32Array(map.size * 3);
    this.out = position.array.slice();
  }
  solve(points, z) {
    const { profile, work: q, pairs, indices, out } = this;
    for (let j = 0; j < indices.length; j++) {
      const a = indices[j];
      q[a] = points[3 * j];
      q[a + 1] = points[3 * j + 1];
      q[a + 2] = points[3 * j + 2] + z;
    }
    for (let iter = 0; iter < 5; iter++) {
      let changed = false;
      for (let k = 0; k < pairs.length; k += 2) {
        const a = pairs[k],
          b = pairs[k + 1];
        const dx = q[b] - q[a],
          dy = q[b + 1] - q[a + 1],
          dz = q[b + 2] - q[a + 2];
        let t = Math.max(0, Math.min(1, -(q[a] * dx + q[a + 1] * dy) / (dx * dx + dy * dy || 1)));
        if (iter % 2 && dz) {
          // Where the grip is widest: its end, then a lip of the raised seam.
          // Not a list to loop over: that is a new one for every edge.
          const end = (-0.132 - q[a + 2]) / dz,
            lip = ((iter === 1 ? -0.101 : -0.1002) - q[a + 2]) / dz;
          if (end >= 0 && end <= 1) t = end;
          else if (lip >= 0 && lip <= 1) t = lip;
        }
        const x = q[a] + t * dx,
          y = q[a + 1] + t * dy,
          d = x * x + y * y;
        if (d > 0.0015 || d < 1e-9) continue;
        const min = profile(q[a + 2] + t * dz);
        if (d >= min * min) continue;
        const u = 1 - t,
          w = Math.min(0.38, min / Math.sqrt(d) - 1) / (u * u + t * t);
        q[a] += w * u * x;
        q[a + 1] += w * u * y;
        q[b] += w * t * x;
        q[b + 1] += w * t * y;
        changed = true;
      }
      if (!changed && iter > 0) break;
    }
    for (let j = 0; j < indices.length; j++) {
      const a = indices[j];
      out[3 * j] = q[a];
      out[3 * j + 1] = q[a + 1];
      out[3 * j + 2] = points[3 * j + 2];
    }
    return out;
  }
}
