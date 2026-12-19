// Rendered support, in metres. Follow the same low vertex on the next
// frame. A change of the lowest vertex (heel to toe) is not a slide.
export function surfaceReader({ Vector3 }) {
  const cache = new WeakMap(), weights = new WeakMap();
  function indices(g) {
    const index = g.index;
    const { start, count } = g.drawRange;
    const old = cache.get(g);
    if (old && old.index === index && old.version === index?.version &&
        old.start === start && old.count === count) return old.ids;
    const ids = index ? [...new Set(index.array.subarray(start, start + count))]
      : Array.from({ length: Math.min(count, g.attributes.position.count - start) }, (_, i) => start + i);
    cache.set(g, { ids, index, start, count, version: index?.version });
    return ids;
  }

  // Ascendant and Halcyon draw a whole skin attached to the root. The
  // Saint changes the visible subset of two such bodies during his reveal.
  // Keep vertices weighted at least half to this boot, never his cloak.
  function weighted(skin, part, foot) {
    let mask = weights.get(part);
    if (!mask) { mask = new WeakMap(); weights.set(part, mask); }
    if (mask.has(foot)) return mask.get(foot);
    const j = skin.joints.indexOf(foot);
    const n = (part.geo ?? part.g).attributes.position.count;
    const w = new Uint8Array(n);
    if (j >= 0) for (let i = 0; i < n; i++) {
      let share = 0;
      if (skin.off) {
        const t = part.src[i];
        for (let k = skin.off[t]; k < skin.off[t + 1]; k++) if (skin.jj[k] === j) share += skin.ww[k];
      } else {
        const ids = part.ji ?? skin.wi, values = part.jw ?? skin.ww;
        for (let k = 4 * i; k < 4 * i + 4; k++) if (ids[k] === j) share += values[k];
      }
      w[i] = share >= .5;
    }
    mask.set(foot, w);
    return w;
  }

  function sole(foot, root = null, previous = null) {
    const data = root?.userData;
    let y = Infinity, low = null, now = null, method = 'rigid';
    function add(g, parent, use) {
      const p = g.attributes.position, m = parent.matrixWorld.elements;
      for (const i of indices(g)) {
        if (use && !use[i]) continue;
        if (previous?.g === g && previous.parent === parent && previous.i === i)
          now = new Vector3().fromBufferAttribute(p, i).applyMatrix4(parent.matrixWorld);
        const height = m[1] * p.getX(i) + m[5] * p.getY(i) + m[9] * p.getZ(i) + m[13];
        if (height < y) {
          y = height;
          low = { g, parent, i };
        }
      }
    }
    const skin = data?.tripoSkin ?? data?.halSkin;
    const bodies = data?.fsDress?.tripo?.bodies;
    if (skin?.joints || bodies) {
      method = 'weighted';
      for (const body of bodies ? Object.values(bodies) : [skin]) {
        if (!body) continue;
        for (const part of body.parts) {
          if (!(part.mesh ?? part.m)?.visible && (part.mesh || part.m)) continue;
          const g = part.geo ?? part.g;
          if (g.drawRange.count > 0) add(g, root, weighted(body, part, foot));
        }
      }
    } else {
      foot.traverseVisible(o => {
        if (o.isMesh && !o.userData.rigidBatch) add(o.geometry, o);
      });
    }
    if (!low) return null;
    low.point = new Vector3().fromBufferAttribute(low.g.attributes.position, low.i).applyMatrix4(low.parent.matrixWorld);
    low.method = method;
    low.now = now;
    return low;
  }
  return sole;
}
