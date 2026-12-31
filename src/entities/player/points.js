// The hero's points, read and written every frame without making garbage.
//
// Chrome makes a small object of any number with a fraction that is handed
// to a function, or comes back from one, unless it built that function into
// the caller. These loops run for thousands of points a frame, so they hand
// over vectors, lists of floats and whole numbers, and do the sums in place.
//
// For Float32Arrays only. Vector3.fromArray and toArray do the same for any
// kind of list, but the whole game shares them, and once they have met
// several kinds they make an object for every number they move.
export function take(v, list, k) {
  v.x = list[k];
  v.y = list[k + 1];
  v.z = list[k + 2];
  return v;
}
export function put(v, list, k) {
  list[k] = v.x;
  list[k + 1] = v.y;
  list[k + 2] = v.z;
}

// BufferGeometry.computeVertexNormals for an indexed mesh of plain floats,
// the same sums in the same order. For a mesh that is bent every frame:
// three hands each number to setXYZ, several objects a corner.
export function vertexNormals(geo) {
  const { position, normal } = geo.attributes;
  const ids = geo.index.array,
    p = position.array,
    n = normal.array;
  n.fill(0);
  for (let i = 0; i < ids.length; i += 3) {
    const a = 3 * ids[i],
      b = 3 * ids[i + 1],
      c = 3 * ids[i + 2];
    const cx = p[c] - p[b],
      cy = p[c + 1] - p[b + 1],
      cz = p[c + 2] - p[b + 2];
    const ax = p[a] - p[b],
      ay = p[a + 1] - p[b + 1],
      az = p[a + 2] - p[b + 2];
    const x = cy * az - cz * ay,
      y = cz * ax - cx * az,
      z = cx * ay - cy * ax;
    n[a] += x;
    n[a + 1] += y;
    n[a + 2] += z;
    n[b] += x;
    n[b + 1] += y;
    n[b + 2] += z;
    n[c] += x;
    n[c + 1] += y;
    n[c + 2] += z;
  }
  for (let k = 0; k < n.length; k += 3) {
    const x = n[k],
      y = n[k + 1],
      z = n[k + 2];
    const scale = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    n[k] = x * scale;
    n[k + 1] = y * scale;
    n[k + 2] = z * scale;
  }
  normal.needsUpdate = true;
}
