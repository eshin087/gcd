// The body camera: any boss of the game drawn as his bare model, from any side, off the pose the game has just drawn
// (scripts/bosses/README.md). The game's own picture prints him in letters ~120 px tall; a knee, a sole or a hand has to be
// judged on the surface itself. It borrows the live vertex buffers of what he wears (every body the game ships: gear on
// the hero's skeleton, the Tripo parts, the CPU-bent Tripo skins, the wyrm's skinned GLB, the Hauler's forms), draws them
// with materials of its own in a renderer of its own, and changes nothing: no pose, no clock, no random roll of the game.
//
// His right limbs are blue and his left ones amber, so a crossed leg reads at a glance; what is under the floor is red.
// The ground's marks are 0.5 m apart and stay where they are in the world: a planted foot that leaves its mark slides.
//
// Two ways in:
//   createViews(game, o)                 several views of one frame (scripts/bosses/film.js)
//   createGeometry(game, role, w, h, a)  the Motion Lab's body camera (scripts/motion/record.js, recipe `geometry`)

// (three names every object it makes with a uuid from Math.random, and the seeded takes roll on that stream: everything
// made or drawn here runs on a stream of its own)
let own = 0x97d89bb7;
function apart(fn) {
  const was = Math.random;
  Math.random = () => (own = (Math.imul(1664525, own) + 1013904223) >>> 0) / 4294967296;
  try {
    return fn();
  } finally {
    Math.random = was;
  }
}

export const INK = Object.freeze({
  torso: 0xb4bdca, pelvis: 0x97a1b0, head: 0xe2e6ec, hair: 0x7d8796, cloth: 0x656e7e, weapon: 0xf3f6fb, plain: 0xb4bdca,
  armR: 0x3f86e8, foreR: 0x5fa4ff, handR: 0xa9d2ff, legR: 0x2f6fd0, shinR: 0x4f93f0, footR: 0x9bd0ff,
  armL: 0xe08b26, foreL: 0xf8a93d, handL: 0xffdc9c, legL: 0xc9771b, shinL: 0xeb9730, footL: 0xffd083,
  neck: 0xc9ced8, jaw: 0xe2e6ec, tail: 0x8f9aab, wingR: 0x4a78b8, wingL: 0xb58443,
});
const BAD = 0xff4038, FLOOR = 0x2fb3c4, GROUND = 0x141920;

const SIDES = ['R', 'L'];

/** Which part of him a joint carries: the nearest of these above a mesh names it. */
function jointNames(rig) {
  const m = new Map();
  const put = (o, k) => o && !m.has(o) && m.set(o, k);
  for (const s of rig.coat ?? []) for (const j of [s.anchor, ...(s.segs ?? [])]) put(j, 'cloth');
  for (const s of rig.streamers ?? []) for (const j of [s.anchor, ...(s.segs ?? [])]) put(j, 'cloth');
  for (const j of Object.values(rig.hair ?? {})) put(j, 'hair');
  put(rig.sword, 'weapon');
  put(rig.blade, 'weapon');
  for (const s of SIDES) {
    const a = rig.arms?.[s], l = rig.legs?.[s];
    put(a?.wrist, 'hand' + s);
    put(a?.fore, 'fore' + s);
    put(a?.upper, 'arm' + s);
    put(l?.foot, 'foot' + s);
    put(l?.shin, 'shin' + s);
    put(l?.thigh, 'leg' + s);
  }
  put(rig.offHand?.open, 'handL');
  put(rig.offHand?.grip, 'handL');
  put(rig.head, 'head');
  put(rig.chest, 'torso');
  put(rig.spine, 'torso');
  put(rig.pelvis, 'pelvis');
  return m;
}

/** A skin bent on the CPU (Tian Lei, Halcyon): the part each drawn vertex belongs to, by the joint that carries most of it. */
function cpuLabels(root, rig) {
  const out = new Map(), names = jointNames(rig);
  const of = (j) => {
    for (let o = j; o; o = o.parent) if (names.has(o)) return names.get(o);
    return 'plain';
  };
  const A = root.userData.tripoSkin;
  if (A?.parts && A.joints) {
    const jn = A.joints.map((j) => (j === rig.sword ? 'handR' : of(j)));
    for (const p of A.parts) {
      if (!p.ji || !p.jw || !p.geo) continue;
      const n = p.ji.length / 4, L = new Array(n);
      for (let i = 0; i < n; i++) {
        let b = 0;
        for (let k = 1; k < 4; k++) if (p.jw[i * 4 + k] > p.jw[i * 4 + b]) b = k;
        L[i] = jn[p.ji[i * 4 + b]] ?? 'plain';
      }
      out.set(p.geo, L);
    }
  }
  const H = root.userData.halSkin;
  if (H?.parts && H.off && H.joints) {
    const jn = H.joints.map(of);
    const best = (v) => {
      let w = -1, j = 0;
      for (let k = H.off[v]; k < H.off[v + 1]; k++) if (H.ww[k] > w) (w = H.ww[k]), (j = H.jj[k]);
      return jn[j] ?? 'plain';
    };
    // (his cape is cloth whatever bone a corner of its hem hangs on: a few read as his foot, and then as a sole)
    for (const p of H.parts) if (p.src) out.set(p.geo, p.mat === 'cape' ? new Array(p.src.length).fill('cloth') : Array.from(p.src, best));
  }
  return out;
}

/** The wyrm's GLB: the part of each vertex by the name of the bone that carries most of it. */
function boneLabel(name) {
  let m = /([01])_(Left|Right)_Limb_(\d)/.exec(name);
  if (m) {
    const s = m[2][0] === 'R' ? 'R' : 'L', n = Number(m[3]);
    return m[1] === '0' ? (n >= 2 ? 'hand' : n >= 1 ? 'fore' : 'arm') + s : (n >= 2 ? 'foot' : n >= 1 ? 'shin' : 'leg') + s;
  }
  m = /(Left|Right).*(Wing|wing|Finger|finger)/.exec(name) ?? /(Wing|wing).*(Left|Right)/.exec(name);
  if (m) return 'wing' + (/Right/.test(name) ? 'R' : 'L');
  if (/tail/i.test(name)) return 'tail';
  if (/neck/i.test(name)) return 'neck';
  if (/head|jaw/i.test(name)) return 'head';
  return 'torso';
}
function skinnedLabels(mesh) {
  const { skinIndex, skinWeight } = mesh.geometry.attributes;
  const jn = mesh.skeleton.bones.map((b) => boneLabel(b.name));
  return Array.from({ length: skinIndex.count }, (_, i) => {
    let b = 0;
    for (let k = 1; k < 4; k++) if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, b)) b = k;
    return jn[skinIndex.getComponent(i, b)];
  });
}

/** A skinned mesh's data as plain arrays, and its vertices where its bones have them now (mesh space): what
 *  SkinnedMesh.getVertexPosition gives, a whole mesh at a time. */
function skinData(o) {
  const { position: p, skinIndex: j, skinWeight: w } = o.geometry.attributes, n = p.count;
  const P = new Float32Array(n * 3), J = new Uint16Array(n * 4), W = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    P[i * 3] = p.getX(i); P[i * 3 + 1] = p.getY(i); P[i * 3 + 2] = p.getZ(i);
    for (let k = 0; k < 4; k++) { J[i * 4 + k] = j.getComponent(i, k); W[i * 4 + k] = w.getComponent(i, k); }
  }
  return { n, P, J, W, M: new Float32Array(o.skeleton.bones.length * 16) };
}
function bend(o, out, S, tmp) {
  const { n, P, J, W, M } = S, bones = o.skeleton.bones, inv = o.skeleton.boneInverses;
  for (let b = 0; b < bones.length; b++) tmp.multiplyMatrices(bones[b].matrixWorld, inv[b]).premultiply(o.bindMatrixInverse).multiply(o.bindMatrix).toArray(M, b * 16);
  for (let i = 0, a = 0, q = 0; i < n; i++, a += 3, q += 4) {
    const x = P[a], y = P[a + 1], z = P[a + 2];
    let X = 0, Y = 0, Z = 0;
    for (let k = 0; k < 4; k++) {
      const w = W[q + k];
      if (w === 0) continue;
      const m = J[q + k] * 16;
      X += w * (M[m] * x + M[m + 4] * y + M[m + 8] * z + M[m + 12]);
      Y += w * (M[m + 1] * x + M[m + 5] * y + M[m + 9] * z + M[m + 13]);
      Z += w * (M[m + 2] * x + M[m + 6] * y + M[m + 10] * z + M[m + 14]);
    }
    out[a] = X;
    out[a + 1] = Y;
    out[a + 2] = Z;
  }
}

/** The Hauler's joints: the block rig's and the Tripo robot's, or the drawn ones while his plates hang on those (hauler/drawn.js). */
function machineNames(h) {
  const m = new Map(), D = h.drawn, t = h.tripo;
  const put = (o, k) => o && !m.has(o) && m.set(o, k);
  if (t && (D || t.shown)) {
    const j = (n) => (D ?? t).bones?.[t.index?.[n]];
    for (const [S, s] of [['Right', 'R'], ['Left', 'L']]) {
      put(j(S + 'Hand'), 'hand' + s); put(j(S + 'ForeArm'), 'fore' + s); put(j(S + 'Arm'), 'arm' + s);
      put(j(S + 'ToeBase'), 'foot' + s); put(j(S + 'Foot'), 'foot' + s); put(j(S + 'Leg'), 'shin' + s); put(j(S + 'UpLeg'), 'leg' + s);
    }
    put(j('Head'), 'head');
    put(j('Hips'), 'pelvis');
  }
  if (D || !t?.shown) {
    const J = (D ?? h).J ?? {};
    for (const s of SIDES) {
      put(J['fist' + s], 'hand' + s); put(J['el' + s], 'fore' + s); put(J['sh' + s], 'arm' + s);
      put(J['an' + s], 'foot' + s); put(J['kn' + s], 'shin' + s); put(J['hip' + s], 'leg' + s);
      for (const w of ['wf', 'w1', 'w2']) put(J[w + s], 'foot' + s);
    }
    put(D ? D.head : J.head, 'head');
    put(J.hips, 'pelvis');
  }
  return m;
}

/** What is drawn of an actor: { kind, root, rig, h, glb }. */
export function bodyOf(actor) {
  if (!actor) return null;
  if (actor.glb?.holder) return { kind: 'wyrm', root: actor.glb.holder, glb: actor.glb };
  if (actor.h?.root && actor.h.J) return { kind: 'machine', root: actor.h.root, h: actor.h };
  const root = actor.rig?.root ?? actor.root;
  if (root) return { kind: 'human', root, rig: actor.rig };
  return null;
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/**
 * A flat (orthographic) view as the 16 numbers of its world → clip matrix, the Motion Lab's convention
 * (scripts/motion/record.js bodyViews). `yaw`: where the camera stands round `center` (0: down +Z); `pitch`: how far it
 * looks down (rad); `half`: half the height shown (m). `lean` [x, z]: the drawn body's shear toward the game camera taken
 * back out (model.js installLean): he stands upright here, as he is posed.
 */
export function viewFor({ center, yaw = 0, pitch = 0, half = 1.4, aspect = 1, depth = 40, lean = [0, 0] }) {
  const c = Math.cos(yaw), s = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const right = [c, 0, -s], back = [s * cp, sp, c * cp];
  const up = [back[1] * right[2] - back[2] * right[1], back[2] * right[0] - back[0] * right[2], back[0] * right[1] - back[1] * right[0]];
  const h = half * aspect, z = -1 / depth;
  const lev = (a) => a[1] + lean[0] * a[0] + lean[1] * a[2];
  return [
    right[0] / h, up[0] / half, back[0] * z, 0,
    lev(right) / h, lev(up) / half, lev(back) * z, 0,
    right[2] / h, up[2] / half, back[2] * z, 0,
    -dot(center, right) / h, -dot(center, up) / half, -dot(center, back) * z, 1,
  ];
}

/** The drawn body's shear this frame, as `viewFor` takes it. */
export function leanOf(actor) {
  const L = actor?.lean;
  return L?.on ? [-L.k * L.dx, -L.k * L.dz] : [0, 0];
}

class Views {
  /** `ghost`: cloth and hair see-through (a leg under a robe) · `bare`: not drawn at all · `soles`: read the soles. */
  constructor(game, { width, height, actor = null, ghost = false, bare = false, soles = true, clear = GROUND }) {
    const T = (this.T = game.THREE);
    Object.assign(this, { game, actor: actor ?? game.dragon, width, height, ghost, bare, wantSoles: soles });
    const r = (this.renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }));
    r.setPixelRatio(1);
    r.setSize(width, height, false);
    r.localClippingEnabled = true;
    this.scene = new T.Scene();
    this.scene.background = new T.Color(clear);
    this.body = new T.Group();
    this.key = new T.DirectionalLight(0xfff6ea, 2.0);
    this.rim = new T.DirectionalLight(0x9cc4ff, 1.1);
    this.scene.add(this.body, new T.HemisphereLight(0xffffff, 0x5b6472, 1.15), this.key, this.rim);
    const over = new T.Plane(new T.Vector3(0, 1, 0), 0.004), under = new T.Plane(new T.Vector3(0, -1, 0), -0.004);
    this.mats = {};
    this._mat = (name) => (this.mats[name] ??= new T.MeshStandardMaterial({
      color: INK[name] ?? INK.plain, side: T.DoubleSide, roughness: 0.82, flatShading: true, clippingPlanes: [over],
      ...(ghost && (name === 'cloth' || name === 'hair') ? { transparent: true, opacity: 0.22, depthWrite: false } : null),
    }));
    this.mixed = new T.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, side: T.DoubleSide, roughness: 0.82, flatShading: true, clippingPlanes: [over] });
    this.low = new T.MeshStandardMaterial({ color: BAD, emissive: BAD, emissiveIntensity: 0.4, side: T.DoubleSide, roughness: 1, flatShading: true, clippingPlanes: [under] }); // (flat: the borrowed skins bring no normals, and lit by none they are black)
    this.lineMat = new T.LineBasicMaterial({ color: FLOOR, depthTest: false, transparent: true, opacity: 0.8 });
    this.gridMat = new T.LineBasicMaterial({ color: FLOOR, transparent: true, opacity: 0.28, depthWrite: false });
    this.camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 200);
    this.camera.matrixAutoUpdate = false;
    this.wraps = new WeakMap();
    this.posts = new Map();
    this.own = [];
    this._m = new T.Matrix4();
    this.soles = {};
    this.count = 0;
  }

  _wrap(o, name, labels) {
    const T = this.T;
    let g = o.geometry, mixed = !!labels, baked = false;
    if (labels) {
      const col = new Float32Array(labels.length * 3), c = new T.Color();
      labels.forEach((k, i) => {
        c.setHex(INK[k] ?? INK.plain);
        col.set([c.r, c.g, c.b], i * 3);
      });
      g = new T.BufferGeometry();
      if (o.isSkinnedMesh) {
        g.setAttribute('position', new T.BufferAttribute(new Float32Array(labels.length * 3), 3));
        baked = true;
      } else g.setAttribute('position', o.geometry.attributes.position); // (the live buffer: bent by the game each frame)
      if (o.geometry.index) g.setIndex(o.geometry.index);
      g.setAttribute('color', new T.BufferAttribute(col, 3));
      this.own.push(g);
    }
    const w = { g, name, labels, mixed, baked, top: new T.Mesh(g, mixed ? this.mixed : this._mat(name)), low: new T.Mesh(g, this.low) };
    for (const m of [w.top, w.low]) {
      m.matrixAutoUpdate = false;
      m.frustumCulled = false;
    }
    if (labels) {
      w.feet = {};
      for (const k of ['footR', 'footL', 'handR', 'handL']) w.feet[k] = labels.flatMap((x, i) => (x === k ? [i] : []));
    }
    this.wraps.set(o, w);
    return w;
  }

  /** Read what is drawn of him now (his matrices are the frame's). Call once a frame, before `draw`. */
  collect() {
    return apart(() => this._collect());
  }

  _collect() {
    const B = bodyOf(this.actor);
    this.body.clear();
    this.soles = {};
    this.count = 0;
    if (!B) return 0;
    const { root, kind } = B;
    root.updateWorldMatrix(true, true);
    const names = kind === 'machine' ? machineNames(B.h) : B.rig ? jointNames(B.rig) : new Map();
    const skins = kind === 'human' && B.rig ? (this._skins ??= cpuLabels(root, B.rig)) : null;
    const skinMat = B.rig?.materials?.skin, unseen = !!(root.userData.batchUnseen || this.actor.object3d?.userData?.batchUnseen);
    root.traverseVisible((o) => {
      const g = o.geometry, p = g?.attributes?.position;
      if (!o.isMesh || !p || !g.drawRange.count || o.userData.rigidBatch || o.isInstancedMesh || o.isBatchedMesh) return;
      if (g.index && !g.index.count) return; // (marks without a face: how far a skin reaches, for the letters' box, halcyon/tripo.js)
      if (unseen && o.userData.batchRun) return;
      // (drawnCloth.js: the net drawn in its place, and its shadow's. A shoe whose hem hangs in such a net is still read for its sole)
      const soft = !!o.userData.soft;
      if ((soft && !(this.wantSoles && kind === 'human')) || (o.userData.softCloth && !(o.layers.mask & 1))) return;
      if (kind === 'wyrm' && !o.isSkinnedMesh) return;
      let w = this.wraps.get(o);
      if (!w || w.src !== g) {
        let labels = null, name = 'plain';
        if (o.isSkinnedMesh) labels = skinnedLabels(o);
        else if (skins?.has(g)) labels = skins.get(g);
        else if (o.userData.softCloth) name = 'cloth';
        else {
          for (let n = o; n && n !== root; n = n.parent) if (names.has(n)) { name = names.get(n); break; }
          // (the fist on the weapon's joint is a hand; bare-handed, all of it is)
          if (name === 'weapon' && (o.material === skinMat || !this.actor.kit?.blade)) name = 'handR';
        }
        w = this._wrap(o, name, labels);
        w.src = g;
      }
      if (soft) {
        if (!w.labels && /^foot/.test(w.name)) this._sole(o, w, B);
        return;
      }
      if (this.bare && (w.name === 'cloth' || w.name === 'hair')) return;
      if (w.baked) {
        bend(o, w.g.attributes.position.array, (w.skin ??= skinData(o)), this._m);
        w.g.attributes.position.needsUpdate = true;
      } else if (!w.labels && w.g !== g) w.g = w.top.geometry = w.low.geometry = g;
      if (w.labels) w.g.setDrawRange(g.drawRange.start, g.drawRange.count);
      w.top.matrix.copy(o.matrixWorld);
      w.low.matrix.copy(o.matrixWorld);
      this.body.add(w.top, w.low);
      this.count++;
      if (this.wantSoles) this._sole(o, w, B);
    });
    return this.count;
  }

  /** The drawn soles this frame: per foot (the wyrm's forepaws too: 'fR' / 'fL') its lowest point, its lowest heel and toe
   *  points, and every one of its vertices in the world (the shear left in: it is nothing at the floor), so a foot that
   *  rolls or pivots on one spot can be told from one that slides. */
  _sole(o, w, B) {
    const q = w.g.attributes.position, e = o.matrixWorld.elements;
    for (const id of B.kind === 'wyrm' ? ['R', 'L', 'fR', 'fL'] : SIDES) {
      const s = id[id.length - 1], k = (id.length > 1 ? 'hand' : 'foot') + s;
      let list = null;
      if (w.labels) list = w.feet[k];
      else if (w.name !== k) continue;
      if (list && !list.length) continue;
      const foot = B.rig?.legs?.[s]?.foot ?? null;
      const f = foot?.matrixWorld ? this._m.copy(foot.matrixWorld).invert().elements : null;
      const S = (this.soles[id] ??= { low: null, heel: null, toe: null, pts: [] });
      const n = list ? list.length : q.count;
      for (let c = 0; c < n; c++) {
        const i = list ? list[c] : c;
        const a = q.getX(i), b = q.getY(i), d = q.getZ(i);
        const x = e[0] * a + e[4] * b + e[8] * d + e[12], y = e[1] * a + e[5] * b + e[9] * d + e[13], z = e[2] * a + e[6] * b + e[10] * d + e[14];
        S.pts.push(x, y, z);
        if (!Number.isFinite(x + y + z)) continue;
        if (!S.low || y < S.low[1]) S.low = [x, y, z];
        if (!f) continue;
        const along = f[2] * x + f[6] * y + f[10] * z + f[14];
        const part = along > 0.06 ? 'toe' : along < 0.02 ? 'heel' : null;
        if (part && (!S[part] || y < S[part][1])) S[part] = [x, y, z];
      }
    }
  }

  /** The world-fixed marks of a level view: the floor's line and a post every 0.5 m along it. */
  _posts(right) {
    const key = right.map((x) => x.toFixed(4)).join();
    let L = this.posts.get(key);
    if (!L) {
      const T = this.T, p = [], N = 120;
      p.push(-N * right[0], 0, -N * right[2], N * right[0], 0, N * right[2]);
      for (let i = -N * 2; i <= N * 2; i++) {
        const d = i / 2, h = i % 2 ? 0.05 : 0.1;
        p.push(right[0] * d, 0, right[2] * d, right[0] * d, -h, right[2] * d);
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3));
      L = new T.LineSegments(g, this.lineMat);
      L.frustumCulled = false;
      L.renderOrder = -2;
      this.own.push(g);
      this.posts.set(key, L);
      this.scene.add(L);
    }
    return L;
  }
  _grid() {
    if (this.grid) return this.grid;
    const T = this.T, p = [], N = 14;
    for (let i = -N; i <= N; i++) p.push(i, 0, -N, i, 0, N, -N, 0, i, N, 0, i);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3));
    this.grid = new T.LineSegments(g, this.gridMat);
    this.grid.frustumCulled = false;
    this.own.push(g);
    this.scene.add(this.grid);
    return this.grid;
  }

  /** Draw the collected body in one view (16 numbers, `viewFor`) onto `this.canvas`. */
  draw(view) {
    return apart(() => {
      const V = view, cam = this.camera, T = this.T;
      const n3 = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
      const right = n3(V[0], 0, V[8]);
      const back = n3(-V[2], 0, -V[10]);
      // (a level view's up is the world's; a pitched one's comes from its own rows, the shear left out)
      const upXZ = Math.hypot(V[1], V[9]), level = upXZ * 1e3 < Math.abs(V[5]);
      let up = [0, 1, 0], bk = back;
      if (!level) {
        const hy = Math.hypot(V[1], V[9]), k = Math.atan2(hy, Math.abs(V[5]));
        const cp = Math.cos(k), sp = Math.sin(k), f = n3(-V[1], 0, -V[9]);
        bk = [f[0] * cp, sp, f[2] * cp];
        up = [bk[1] * right[2] - bk[2] * right[1], bk[2] * right[0] - bk[0] * right[2], bk[0] * right[1] - bk[1] * right[0]];
      }
      cam.matrixWorld.set(right[0], up[0], bk[0], bk[0] * 60, right[1], up[1], bk[1], bk[1] * 60, right[2], up[2], bk[2], bk[2] * 60, 0, 0, 0, 1);
      cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
      cam.projectionMatrix.fromArray(V).multiply(cam.matrixWorld);
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      this.key.position.set(bk[0] * 5 + up[0] * 7 - right[0] * 4, bk[1] * 5 + up[1] * 7, bk[2] * 5 + up[2] * 7 - right[2] * 4);
      this.rim.position.set(-bk[0] * 6 + right[0] * 5, 4, -bk[2] * 6 + right[2] * 5);
      for (const L of this.posts.values()) L.visible = false;
      if (this.grid) this.grid.visible = false;
      if (level) {
        // (drawn straight: the view takes the actor's lean out of everything it shows)
        const L = this._posts(right), k = leanOf(this.actor);
        L.visible = true;
        L.matrixAutoUpdate = false;
        L.matrix.set(1, -k[0], 0, 0, 0, 1, 0, 0, 0, -k[1], 1, 0, 0, 0, 0, 1);
      } else this._grid().visible = true;
      cam.matrixWorldAutoUpdate = false;
      this.renderer.render(this.scene, cam);
      void T;
      return this.renderer.domElement;
    });
  }

  get canvas() {
    return this.renderer.domElement;
  }

  dispose() {
    apart(() => {
      this.body.clear();
      for (const m of [...Object.values(this.mats), this.mixed, this.low, this.lineMat, this.gridMat]) m.dispose();
      for (const g of this.own) g.dispose();
      this.renderer.dispose();
      this.renderer.forceContextLoss();
    });
  }
}

export const createViews = (game, o) => apart(() => new Views(game, o));

// ---------------------------------------------------------------- the Motion Lab's body camera
/** Can the lab's anatomy cameras draw this actor? (every boss; the hero's own cameras are his skill's). */
export function canDraw(game, role, angle = 'anatomy') {
  return angle === 'anatomy' && (role === 'boss' || role === 'dragon') && !!bodyOf(game.dragon);
}

/**
 * One view a frame, for scripts/motion/record.js: `draw(view)` with the view track of the original take, so both versions are
 * seen through the same lens. The soles come back as points the inspector can follow.
 */
export function createGeometry(game, role, width, height, angle = 'anatomy') {
  if (!canDraw(game, role, angle)) return null;
  const V = createViews(game, { width, height });
  const kind = bodyOf(game.dragon).kind;
  return {
    surface: kind === 'human' ? 'skin' : kind === 'machine' ? 'hauler' : 'wyrm',
    draw(view) {
      if (!V.collect()) return null;
      const d = game.dragon;
      const at = view ?? viewFor({ center: [d.position.x, 1.05 * (d.drawScale ?? 1), d.position.z], yaw: d.yaw ?? 0, half: 1.5 * (d.drawScale ?? 1), aspect: width / height, lean: leanOf(d) });
      const image = V.draw(at).toDataURL('image/jpeg', 0.92);
      const points = {};
      for (const s of SIDES) {
        const S = V.soles[s];
        if (S?.heel) points['heel' + s] = S.heel;
        if (S?.toe) points['toe' + s] = S.toe;
      }
      return { image, view: Array.from(at), points };
    },
    dispose: () => V.dispose(),
  };
}
