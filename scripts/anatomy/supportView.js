// Optional, stand-alone Motion Lab camera. Draw while the final pose is
// live. Use one instance per actor per take. Never render a gameplay scene
// or attach a new material to its meshes. Three may consume random numbers
// when allocating wrappers for a newly visible part.
let cameraSeed = 0x97d89bb7;
function cameraRandom() {
  cameraSeed = (Math.imul(1664525, cameraSeed) + 1013904223) >>> 0;
  return cameraSeed / 4294967296;
}

function isolated(fn) {
  const prior = Math.random;
  Math.random = cameraRandom;
  try { return fn(); }
  finally { Math.random = prior; }
}

function subject(game, role, angle) {
  if (angle !== 'anatomy' || (role !== 'boss' && role !== 'dragon')) return null;
  const d = game.dragon, root = d?.rig?.root, data = root?.userData;
  if (d?.glb?.holder) return { surface: 'wyrm', root: d.glb.holder };
  if (d?.h?.root && d.h.J) return { surface: 'hauler', root: d.h.root };
  if (data?.tripoSkin || data?.halSkin || data?.fsDress?.tripo) return { surface: 'skin', root };
  return null;
}

export function canDraw(game, role, angle = 'anatomy') {
  return !!subject(game, role, angle);
}

export function createGeometry(game, role, width, height, angle = 'anatomy') {
  const actor = subject(game, role, angle);
  if (!actor) return null;
  if (![width, height].every(n => Number.isInteger(n) && n > 0)) throw Error('invalid geometry view size');
  return isolated(() => makeView(game, actor, width, height));
}

// Each form has its own lower leg assemblies. Rebuild the map for each draw
// because the active Tripo and mechanical hierarchies swap mid-take.
function assemblies(h) {
  const parts = new Map(), t = h.tripo;
  for (const side of ['R', 'L']) {
    const leg = { color: side === 'R' ? 1 : 2 };
    const boot = { color: 3, marker: 'bootLow' + side };
    if (t?.shown) {
      const joint = name => t.bones[t.index[(side === 'R' ? 'Right' : 'Left') + name]];
      parts.set(joint('UpLeg'), leg).set(joint('Leg'), leg).set(joint('Foot'), boot);
    } else {
      parts.set(h.J['hip' + side], leg).set(h.J['kn' + side], leg).set(h.J['an' + side], boot);
      for (const [id, name] of [['wf', 'Front'], ['w1', 'Mid'], ['w2', 'Rear']]) {
        const node = h.J[id + side];
        if (node?.scale.y >= .7) parts.set(node, { color: 3, marker: 'wheel' + name + 'Low' + side });
      }
    }
  }
  return parts;
}

// Use the strongest of four influences to identify the distal limb region.
// Keep the actual weighted positions, including toes shared between bones.
function pawLabels(mesh) {
  const { skinIndex, skinWeight } = mesh.geometry.attributes;
  const names = mesh.skeleton.bones.map(b => {
    const match = /([01])_(Left|Right)_Limb_[234]$/.exec(b.name);
    return match ? (match[1] === '0' ? 'forePad' : 'hindPad') + match[2][0] : null;
  });
  return Array.from({ length: skinIndex.count }, (_, i) => {
    let j = 0;
    for (let k = 1; k < 4; k++)
      if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, j)) j = k;
    return names[skinIndex.getComponent(i, j)];
  });
}

function makeView(game, { surface, root }, width, height) {
  const T = game.THREE, actor = game.dragon, ratio = width / height;
  const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(width, height, false);
  renderer.localClippingEnabled = true;
  const scene = new T.Scene(), body = new T.Group();
  scene.background = new T.Color(0x191e27);
  const key = new T.DirectionalLight(0xfff8ee, 2.1);
  const rim = new T.DirectionalLight(0xb1d5ff, 1.35);
  scene.add(body, new T.HemisphereLight(0xffffff, 0x788396, 1.2), key, rim);
  const plane = sign => new T.Plane(new T.Vector3(0, sign, 0), 0);
  const materials = [0xc0c8d3, 0x459fff, 0xf6cc58, 0x62dfb4, 0xffffff, 0xff5449].map((color, i) =>
    new T.MeshStandardMaterial({ color, vertexColors: i === 4, side: T.DoubleSide, roughness: .76,
      flatShading: true, clippingPlanes: [plane(i === 5 ? -1 : 1)] }));
  const floor = new T.Mesh(new T.PlaneGeometry(), new T.MeshBasicMaterial({ color: 0x53d7e7 }));
  scene.add(floor);
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, .01, 150);
  const vp = new T.Matrix4(), offset = new T.Vector3(), center = new T.Vector3(), v = new T.Vector3();
  const cache = new WeakMap(), owned = [];
  let disposed = false, oriented = false, highest = 0;

  function wrappers(o) {
    const geometry = o.geometry, pair = {};
    let g = geometry;
    if (o.isSkinnedMesh) {
      // Bake the submitted GLB pose into our own buffer. Rendering a second
      // SkinnedMesh would borrow a live skeleton and its GPU bone texture.
      pair.labels = pawLabels(o);
      const colors = new T.BufferAttribute(new Float32Array(pair.labels.length * 3), 3);
      pair.labels.forEach((name, i) => {
        const c = materials[name ? (name.startsWith('fore') ? 1 : 2) : 0].color;
        colors.setXYZ(i, c.r, c.g, c.b);
      });
      g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(colors.array.length), 3));
      g.setAttribute('color', colors);
      if (geometry.index) g.setIndex(geometry.index.clone());
      owned.push(g);
    }
    pair.top = new T.Mesh(g, materials[0]);
    pair.low = new T.Mesh(g, materials[5]);
    for (const mesh of [pair.top, pair.low]) {
      mesh.matrixAutoUpdate = false;
      mesh.frustumCulled = false;
    }
    cache.set(o, pair);
    return pair;
  }

  function collect(points) {
    const parts = surface === 'hauler' ? assemblies(actor.h) : null;
    body.clear();
    highest = 0;
    root.updateWorldMatrix(true, true);
    root.traverseVisible(o => {
      const g = o.geometry, p = g?.attributes?.position;
      if (!o.isMesh || !p || !g.drawRange.count || o.userData.rigidBatch || o.isInstancedMesh ||
          o.isBatchedMesh || (root.userData.batchUnseen && o.userData.batchRun)) return;
      if ((surface === 'wyrm') !== !!o.isSkinnedMesh) return;
      let part;
      if (parts) for (let n = o; n && !part; n = n.parent) part = parts.get(n);
      const { top, low, labels } = cache.get(o) ?? wrappers(o);
      const { start, count } = g.drawRange;
      const end = Math.min(g.index?.count ?? p.count, start + count);
      if (start >= end) return;
      if (labels) {
        const pos = top.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) {
          o.getVertexPosition(i, v);
          pos.setXYZ(i, v.x, v.y, v.z);
        }
        pos.needsUpdate = true;
        top.geometry.setDrawRange(start, count);
      } else top.geometry = low.geometry = g;
      top.material = materials[labels ? 4 : part?.color ?? 0];
      top.matrix.copy(o.matrixWorld);
      low.matrix.copy(o.matrixWorld);
      body.add(top, low);
      if (surface !== 'skin' && !labels && !part?.marker) return;
      for (let k = start; k < end; k++) {
        const i = g.index ? g.index.getX(k) : k;
        if (surface === 'skin') {
          const e = o.matrixWorld.elements;
          highest = Math.max(highest, e[1] * p.getX(i) + e[5] * p.getY(i) + e[9] * p.getZ(i) + e[13]);
          continue;
        }
        const name = labels ? labels[i] : part.marker;
        if (!name) continue;
        v.fromBufferAttribute(top.geometry.attributes.position, i).applyMatrix4(o.matrixWorld);
        if (!points[name] || v.y < points[name][1]) points[name] = v.toArray();
      }
    });
  }

  function draw(matchedView) {
    if (matchedView != null && (matchedView.length !== 16 || !Array.from(matchedView).every(Number.isFinite)))
      throw Error('expected 16 finite numbers for the matched view');
    if (disposed || game.dragon !== actor || subject(game, 'boss', 'anatomy')?.root !== root) return null;
    const points = {};
    collect(points);
    if (!body.children.length) return null;
    // A level orthographic lens keeps the entire y=0 plane on the same row.
    // Hold the first-frame heading through turns. Allow tall human poses to
    // expand the frame above the floor. Keep a fixed scale through the fold.
    if (!oriented) {
      if (surface === 'wyrm') offset.set(-1, 0, .53);
      else if (surface === 'hauler') offset.set(-.91, 0, .49);
      else offset.set(-.68, 0, .84);
      offset.applyAxisAngle(camera.up, actor.yaw ?? 0).normalize().multiplyScalar(60);
      oriented = true;
    }
    if (matchedView) offset.set(-matchedView[8], 0, matchedView[0]).normalize().multiplyScalar(60);
    key.position.copy(offset).setY(54);
    rim.position.copy(offset).negate().setY(22);
    const scale = actor.drawScale || 1;
    let span = surface === 'wyrm' ? Math.max(6.2, 13.65 / ratio)
      : surface === 'hauler' ? Math.max(4.65, 7.75 / ratio) : Math.max(2.85 * scale, 2.4 * scale / ratio, highest / .84);
    center.setFromMatrixPosition(root.matrixWorld);
    if (surface === 'wyrm') center.addScaledVector(v.crossVectors(camera.up, offset).normalize(), 1.26);
    center.y = surface === 'skin' ? .385 * span : .34 * span;
    if (surface === 'hauler') {
      // The charge pitches the rear axle far below the nominal floor.
      // Preserve the upper edge and extend down only for these deep dips.
      const depth = Math.max(0, ...Object.values(points).map(p => -p[1]));
      const extra = Math.max(0, depth + .28 - .16 * span);
      center.y -= extra / 2;
      span += extra;
    }
    camera.position.copy(center).add(offset);
    camera.lookAt(center);
    camera.updateMatrixWorld(true);
    if (matchedView) {
      camera.projectionMatrix.fromArray(matchedView).multiply(camera.matrixWorld);
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    } else {
      camera.right = span * ratio / 2;
      camera.left = -camera.right;
      camera.top = span / 2;
      camera.bottom = -camera.top;
      camera.updateProjectionMatrix();
    }
    const view = vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).toArray();
    if (matchedView && !view.every((x, i) => Math.abs(x - matchedView[i]) < 1e-6)) throw Error('view mismatch');
    // Place the line behind the surface, including when the comparison uses
    // a different actor translation. Never cover a claw with the floor.
    floor.position.set(0, 0, .9).applyMatrix4(vp.invert()).setY(0);
    floor.quaternion.copy(camera.quaternion);
    floor.scale.set(2.01 / Math.hypot(view[0], view[4], view[8]), 6 / (height * view[5]), 1);
    renderer.render(scene, camera);
    return { image: renderer.domElement.toDataURL('image/jpeg', .92),
      view: matchedView ? Array.from(matchedView) : view, points };
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    body.clear();
    for (const m of materials) m.dispose();
    for (const g of owned) g.dispose();
    floor.geometry.dispose();
    floor.material.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }

  return { surface, draw: view => isolated(() => draw(view)), dispose: () => isolated(dispose) };
}
