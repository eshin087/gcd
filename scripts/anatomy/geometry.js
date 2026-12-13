// Optional Motion Lab view of the solved surface (ADR-astra-anatomy).
// Borrow vertex buffers while the submitted pose is still live. Only the
// inspection camera, renderer, mesh wrappers and materials belong to us.
// Three allocates UUIDs with Math.random, including on the first draw of
// a previously hidden part. Isolate these synchronous operations from the
// seeded recording. No animation tick or asynchronous work runs in here.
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

function subject(game, role) {
  if (role === 'hero' || role === 'player') return game.player;
  if (role === 'boss' || role === 'dragon') return game.dragon;
  return null;
}

export function canDraw(game, role, angle = 'anatomy') {
  const actor = subject(game, role), r = actor?.rig;
  if (!r?.root || !r.pelvis || !r.arms?.R || !r.arms.L || actor.h || actor.glb) return false;
  if (angle === 'handL' || angle === 'handLBack')
    return actor === game.player && !!r.arms.L.wrist && !!r.offHand;
  if (angle === 'hand' || angle === 'handBack')
    return actor === game.player && !!r.sword?.userData.swordGlove?.geometry;
  if (angle !== 'anatomy') return false;
  // These whole-body skins cross the joint boundaries. Colouring them by
  // parent would identify the wrong arm. Keep the ordinary cameras instead.
  const data = r.root.userData;
  return !data.tripoSkin && !data.halSkin && !data.fsDress?.tripo;
}

/** Use one instance per take. Call draw synchronously inside the final
 *  presentation callback, and dispose the instance after the last frame.
 *  The first frame fixes the view direction. The camera follows translation,
 *  so a turn is visible rather than cancelled by a camera orbit. Pass the
 *  reference capture’s view to draw(view) to lock a comparison to its frame.
 *  The two right-hand views keep its long axis upright. The two left-hand
 *  views track the wrist from fixed directions so a hand flip stays visible. */
export function createGeometry(game, role, width, height, angle = 'anatomy') {
  if (!canDraw(game, role, angle)) return null;
  return isolated(() => makeView(game, role, width, height, angle));
}

function makeView(game, role, width, height, angle) {
  const hand = angle !== 'anatomy';
  const left = angle === 'handL' || angle === 'handLBack';
  if (![width, height].every(n => Number.isInteger(n) && n > 0)) throw Error('invalid geometry view size');
  const T = game.THREE, actor = subject(game, role), rig = actor.rig;
  const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(width, height, false);
  const scene = new T.Scene(), body = new T.Group();
  scene.background = new T.Color(0x191e27);
  const key = new T.DirectionalLight(0xfff8ee, 2.1);
  const rim = new T.DirectionalLight(0xb1d5ff, 1.35);
  scene.add(body, new T.HemisphereLight(0xffffff, 0x788396, 1.2), key, rim);
  const mats = [0xc0c8d3, 0x459fff, 0xff8a49, 0x62dfb4, 0xf6cc58, 0xb987f4].map(color =>
    new T.MeshStandardMaterial({ color, roughness: .77, side: T.DoubleSide }));
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, .01, 100);
  const vp = new T.Matrix4(), local = new T.Matrix4(), offset = new T.Vector3();
  const center = new T.Vector3(), wrappers = new WeakMap();
  const glove = rig.sword?.userData.swordGlove;
  const right = new T.Vector3();
  let disposed = false, oriented = false;
  const shade = source => {
    for (let o = source; o && o !== rig.root; o = o.parent) {
      if (o === glove) return mats[2];
      if (hand && o === rig.sword) return mats[5];
      if (o.userData.wristFill) return mats[3];
      if (o === rig.arms.R.fore || (!hand && o === rig.arms.R.upper)) return mats[1];
      if (left && o === rig.arms.L.fore) return mats[4];
      if (o === rig.offHand?.grip || (!hand && (o === rig.arms.L.upper || o === rig.arms.L.fore)))
        return mats[4];
    }
    return hand ? null : mats[0];
  };

  function draw(matchedView) {
    if (matchedView != null && (matchedView.length !== 16 || !Array.from(matchedView).every(Number.isFinite)))
      throw Error('expected 16 finite numbers for the matched view');
    if (disposed || actor.rig !== rig || !canDraw(game, role, angle)) return null;
    rig.root.updateMatrixWorld(true);
    const scale = actor.drawScale || 1;
    if (left) {
      // The open, pointing and closed hands are separate meshes. The joint
      // stays on the forearm across those switches. Never follow a particular
      // finger or the changing dominant-hand rotation with this camera.
      center.setFromMatrixPosition(rig.arms.L.wrist.matrixWorld);
      if (!oriented) {
        if (angle === 'handL') offset.set(.67, .66, .96);
        else offset.set(-.9, .28, -.51);
        offset.applyAxisAngle(camera.up, actor.yaw ?? 0).normalize().multiplyScalar(3 * scale);
        key.position.copy(offset).setY(4 * scale);
        rim.position.copy(offset).negate().setY(1.45 * scale);
        oriented = true;
      }
    } else if (hand) {
      // From the palm or across the curled fingertips. Look slightly down
      // the grip. No temporal easing or recentering on individual fingers.
      center.setFromMatrixPosition(glove.matrixWorld);
      if (matchedView) {
        // The same world-space basis also keeps illumination in register.
        const v = matchedView;
        right.set(v[0], v[4], v[8]).normalize();
        camera.up.set(v[1], v[5], v[9]).normalize();
        offset.crossVectors(right, camera.up).normalize();
      } else {
        camera.up.set(0, 0, 1).transformDirection(glove.matrixWorld);
        if (angle === 'hand') offset.set(-1, -.22, .12);
        else offset.set(.45, -1, .13);
        offset.transformDirection(glove.matrixWorld);
        right.crossVectors(camera.up, offset).normalize();
        camera.up.crossVectors(offset, right).normalize();
      }
      offset.multiplyScalar(2 * scale);
      key.position.copy(offset).addScaledVector(camera.up, 1.9).addScaledVector(right, -.8);
      rim.position.copy(offset).negate().addScaledVector(right, 1.4);
    } else if (!oriented) {
      // Hero right is local -X. Keep the view independent of later root yaw.
      offset.set(-.84, .22, .61).applyAxisAngle(new T.Vector3(0, 1, 0), actor.yaw ?? 0);
      offset.normalize().multiplyScalar(15 * scale);
      key.position.copy(offset).setY(16 * scale);
      rim.position.copy(offset).negate().setY(6 * scale);
      oriented = true;
    }
    if (!hand) {
      center.setFromMatrixPosition(rig.pelvis.matrixWorld);
      center.y += .08 * scale;
    }
    camera.position.copy(center).add(offset);
    camera.lookAt(center);
    camera.updateMatrixWorld(true);
    body.clear();
    let gloveShown = false;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    rig.root.traverseVisible(o => {
      // Each batch duplicates its source vertices in bone space. Draw only
      // the originals, including the CPU-deformed coat and wrist bridge.
      const g = o.geometry, p = g?.attributes.position;
      if (!o.isMesh || !p || o.isSkinnedMesh || o.isInstancedMesh || o.isBatchedMesh ||
          o.userData.rigidBatch || !g.drawRange.count) return;
      let m = wrappers.get(o);
      if (!m) {
        const material = shade(o);
        if (!material) return;
        m = new T.Mesh(g, material);
        m.matrixAutoUpdate = false;
        m.frustumCulled = false;
        wrappers.set(o, m);
      }
      m.geometry = g;
      m.matrix.copy(o.matrixWorld);
      body.add(m);
      if (o === glove) gloveShown = true;
      if (matchedView || hand) return;
      // Only the drawn indices count. A handful of boot and armour buffers
      // retain unused positions. A stale rest box also misses moving fabric.
      const e = local.multiplyMatrices(camera.matrixWorldInverse, m.matrix).elements;
      const start = g.drawRange.start;
      const end = Math.min(g.index?.count ?? p.count, start + g.drawRange.count);
      for (let k = start; k < end; k++) {
        const i = g.index ? g.index.getX(k) : k;
        const a = p.getX(i), b = p.getY(i), c = p.getZ(i);
        const x = e[0] * a + e[4] * b + e[8] * c + e[12];
        const y = e[1] * a + e[5] * b + e[9] * c + e[13];
        x0 = Math.min(x0, x); x1 = Math.max(x1, x);
        y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
    });
    if (!body.children.length || (hand && !left && !gloveShown)) return null;
    if (matchedView) {
      // VP is supplied in world space. Recover a projection that preserves
      // exactly that framing despite any translation of the second actor.
      camera.projectionMatrix.fromArray(matchedView).multiply(camera.matrixWorld);
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      const check = vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements;
      if (!check.every((v, i) => Math.abs(v - matchedView[i]) < 1e-6)) throw Error('view mismatch');
      renderer.render(scene, camera);
      return { image: renderer.domElement.toDataURL('image/jpeg', .92), view: Array.from(matchedView) };
    }
    if (hand) {
      // Fixed magnification. The forearm and prop intentionally continue
      // beyond the edge of the crop. Keep the glove clear of every edge.
      const aspect = width / height;
      const half = (left ? Math.max(.34, .62 / aspect) : Math.max(.135, .17 / aspect)) * scale;
      camera.left = -half * aspect;
      camera.right = half * aspect;
      camera.top = half;
      camera.bottom = -half;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
      return { image: renderer.domElement.toDataURL('image/jpeg', .92),
        view: vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).toArray() };
    }
    if (!Number.isFinite(x0 + x1 + y0 + y1)) return null;
    // Keep the hips centred at a steady scale unless an extremity or the
    // end of a long prop would leave the frame. Shift before zooming out.
    const ratio = width / height, margin = .1 * scale;
    const halfY = Math.max(1.38 * scale, (y1 - y0) / 2 + margin, ((x1 - x0) / 2 + margin) / ratio);
    const halfX = halfY * ratio;
    const x = Math.max(x1 - halfX + margin, Math.min(0, x0 + halfX - margin));
    const y = Math.max(y1 - halfY + margin, Math.min(0, y0 + halfY - margin));
    camera.left = x - halfX;
    camera.right = x + halfX;
    camera.top = y + halfY;
    camera.bottom = y - halfY;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    const view = vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).toArray();
    return { image: renderer.domElement.toDataURL('image/jpeg', .92), view };
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    body.clear();
    for (const mat of mats) mat.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }

  return {
    draw: view => isolated(() => draw(view)),
    dispose: () => isolated(dispose)
  };
}
