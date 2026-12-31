// The state of one thing onto another of the same build (drawnBody.js: a second animator starts where the first one is):
// numbers, words, typed arrays, vectors, and what hangs under them; never a function, never a thing of the scene. `not`: the
// names left alone. (No import here: a model's clips read it, and they load before the hero may; bodyPieces.js says why.)
export function copyState(to, from, not = null, depth = 0) {
  for (const k of Object.keys(from)) {
    if (!depth && not?.has(k)) continue;
    const v = from[k], w = to[k];
    if (v === null || typeof v === 'number' || typeof v === 'boolean' || typeof v === 'string') {
      if (w !== v) to[k] = v;
    } else if (ArrayBuffer.isView(v)) {
      if (ArrayBuffer.isView(w) && w.length === v.length) w.set(v);
    } else if (typeof v === 'object' && w && typeof w === 'object' && w !== v && !v.isObject3D && depth < 5) copyState(w, v, null, depth + 1);
  }
}
