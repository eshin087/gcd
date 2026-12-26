// Vaelgrim's fight in node, with his sculpture on (the wyrm's meter, sheets and tests stand on it): the real level, brain, rig
// and drawn layers, stepped as main.js steps them; only the picture is missing. The headless suites play the bare drake
// (glbModel.js: no `location`, no model), so what the player sees of him was never measured there.
//
//   const S = await makeStage({ root, query: 'anatomy=a' });   (one process, one query: the modules read it once)
//   const st = await S.open({ seed, real });                   a fight up, the wyrm on his mark, his brain off
//   st.play({ name | state, phase, dist, ang, each })          one move or state, `each(i, label)` after every drawn frame
//   S.look('anatomy', 'a')                                     the switches that are read live
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const DT = 1 / 60;
const PI = Math.PI;

/** What a page has and node has not, for the model's file (glbModel.js: GLTFLoader, its texture through an <img>). */
function page(root, query) {
  const u = new URL(`http://localhost:5173/${query ? '?' + query : ''}`);
  globalThis.self ??= globalThis;
  globalThis.location = { href: u.href, search: u.search, hash: '', host: u.host, hostname: u.hostname, port: u.port, origin: u.origin, pathname: '/', protocol: 'http:', assign() {}, replace() {}, reload() {} };
  globalThis.ProgressEvent ??= class { constructor(t, o) { Object.assign(this, { type: t }, o); } };
  globalThis.Request = class {
    constructor(url, o = {}) {
      Object.assign(this, o);
      this.url = String(url);
    }
  };
  const net = globalThis.fetch;
  globalThis.fetch = async (r, o) => {
    const url = typeof r === 'string' ? r : r.url;
    if (/^(data|blob):/.test(url)) return net(url, o);
    const f = path.join(root, decodeURIComponent(url.replace(/^https?:\/\/[^/]+\//, '').split('?')[0]));
    return new Response(fs.readFileSync(f), { status: 200 });
  };
  document.createElementNS = (_, t) => {
    if (t !== 'img') return document.createElement(t);
    const on = {};
    return {
      width: 2048, height: 2048, addEventListener: (n, f) => { on[n] = f; }, removeEventListener: (n) => { delete on[n]; },
      set src(v) { this._src = v; queueMicrotask(() => on.load?.call(this)); },
      get src() { return this._src; },
    };
  };
}

export async function makeStage({ root, query = '', quiet = true }) {
  root = path.resolve(root);
  const imp = (f) => import(pathToFileURL(path.join(root, f)).href);
  await imp('tests/integration/shim.mjs');
  page(root, query);
  const errors = [];
  if (quiet) {
    console.log = () => {};
    console.warn = console.error = (...a) => { errors.push(a.map((x) => x?.stack?.split('\n').slice(0, 4).join(' | ') ?? String(x)).join(' ')); };
  }
  const { makeHarness, mulberry32 } = await imp('tests/integration/moveHarness.mjs');
  const H = await makeHarness(root);
  const { setLook } = await imp('src/entities/enemies/duelist/lookSwitch.js');
  const { SCALE } = await imp('src/entities/dragon/tuning.js');
  const { ATTACKS } = await imp('src/entities/dragon/attacks.js');
  const S = { root, H, THREE: H.THREE, SCALE, ATTACKS, errors, mulberry32, look: (k, v) => setLook(k, v), imp };

  S.open = async ({ seed = 1, real = false } = {}) => {
    const G = H.build('cinderwood', { bossSeed: seed, real }), { game } = G, d = game.dragon, p = game.player;
    for (let i = 0; i < 400 && d.glb && !d.glb.ready; i++) await new Promise((r) => setTimeout(r, 10));
    if (d.glb && !d.glb.ready) throw new Error('the sculpture did not load: ' + errors.slice(-2).join(' / '));
    Math.random = mulberry32((seed ^ 0x2545f491) >>> 0);
    return stage(S, G, d, p);
  };
  return S;
}

function stage(S, G, d, p) {
  const { game } = G;
  const st = { G, game, d, p, S };
  const tick = (n = 1) => { for (let i = 0; i < n; i++) G.tick(DT); };
  st.tick = tick;
  G.run(0.3);
  game.flow.debug.toState('boss');
  d.debug.setAI(false);
  p.debug.god = true;
  p.debug.noRiposte = true;
  G.run(0.6);
  for (let i = 0; i < 480 && (d.brain.action || d.state !== 'combat'); i++) tick();

  const stand = (x, z, yaw) => {
    p.debug.teleport(x, z);
    if (Number.isFinite(yaw)) p.yaw = yaw;
    game.mouseGround.set(d.position.x, 0, d.position.z);
  };
  st.stand = stand;
  const busy = () => !!d.brain?.action;
  st.busy = busy;
  const gone = () => d.state === 'dying' || d.state === 'dead';
  /** Both on their marks: he on the arena's middle line looking down +Z, the hero `dist` m off, `ang` round. */
  st.home = (dist = 9, ang = 0) => {
    d.debug.setAI(false);
    for (let i = 0; i < 900 && busy() && !gone(); i++) tick();
    d.position.set(0, d.position.y, -dist / 2);
    d.yaw = 0;
    for (let i = 0; i < 45; i++) {
      stand(d.position.x + Math.sin(ang) * dist, d.position.z + Math.cos(ang) * dist, ang + PI);
      p.debug.heal?.();
      tick();
    }
  };
  st.phase = (n) => {
    if (n > d.phase) {
      d.enterPhase(n);
      tick(30);
    }
    return d.phase;
  };
  const orbit = (r, a) => stand(d.position.x + Math.sin(a) * r, d.position.z + Math.cos(a) * r, a + PI);
  const calm = () => { d.brain.idleTimer = 0.25; }; // (no attack, no sidestep: he only goes where the hero is)
  const ai = (on) => (d.debug.setAI(on), true);
  const saw = (u) => 1 - Math.abs(((((u + 0.25) % 1) + 1) % 1) * 2 - 1) * 2; // (between -1 and 1, one there and back per unit)
  /** The states (scripts/bosses/film.js's own, with a walk from far off). */
  const STATES = {
    stand: { secs: 4, start: () => true },
    walk: { secs: 6, dist: 26, start: () => ai(true), each: calm },
    circle: { secs: 5, dist: 7, start: () => ai(true), each: calm, hero: (i) => orbit(7, i * DT * 1.1) },
    behind: { secs: 3.4, dist: 7, start: () => { ai(true); stand(0.2, d.position.z - 7, 0); return true; }, each: calm },
    // (from side to side before him, turning round every .95 s at 6.3 m/s)
    weave: { secs: 5, dist: 8, start: () => ai(true), each: calm, hero: (i) => stand(3 * saw((i * DT) / 1.9), 4, PI) },
    stagger: { max: 6, start: () => (d.debug.stagger(), true) },
    break: { max: 9, start: () => (d.debug.postureBreak(), true) },
    phase2: { max: 10, start: () => d.debug.phase2() !== false },
    phase3: { max: 10, start: () => d.debug.phase3() !== false },
    sleep: { secs: 2.5, start: () => (d.reset(), true), each: () => stand(0, 60, PI) }, // (from far off: near him he wakes)
    wake: { max: 12, start: () => { d.reset(); tick(20); return d.startIntro() !== false; } },
    death: { secs: 6, start: () => (d.debug.kill(), true) },
  };
  st.states = Object.keys(STATES);
  /** One take. `each(i, label)` after every frame ('pre' the 12 before it, 'take', 'post' the 40 after). */
  st.play = ({ name = null, state = null, phase = 1, dist, ang = 0, each = null, secs = 20 }) => {
    const Q = state ? STATES[state] : null;
    if (d.state === 'sleeping') d.debug.startFight();
    st.phase(phase);
    d.hazards?.clear?.();
    d.brood?.clear?.();
    // (a take is the same whatever was played before it: his clocks start over, and what he still did has gone)
    d.time = d.rig.time = 1000;
    d.rig.breathPhase = d.rig.s.flapPhase = 0;
    for (let i = 0; i < 40; i++) tick();
    st.home(dist ?? Q?.dist ?? 9, ang);
    d.time = d.rig.time = 2000;
    d.rig.breathPhase = d.rig.s.flapPhase = 0;
    let n = 0;
    const frame = (label) => {
      p.debug.heal?.();
      tick();
      d.model.root.updateMatrixWorld(true);
      each?.(n++, label);
    };
    for (let i = 0; i < 12; i++) frame('pre');
    const ok = Q ? Q.start() !== false : d.debug.trigger(name) !== false;
    if (!ok) return { ok: false, frames: 0 };
    const max = Math.round((Q?.secs ?? Q?.max ?? secs) * 60);
    let i = 0;
    for (; i < max; i++) {
      Q?.hero?.(i);
      Q?.each?.();
      frame('take');
      if (Q?.secs ? false : i > 6 && !busy()) break;
    }
    d.debug.setAI(false);
    if (state !== 'death') for (let k = 0; k < 40; k++) frame('post');
    return { ok: true, frames: i + 1 };
  };
  return st;
}

// ------------------------------------------------------------------ the drawn skin
/** Which part of him a bone of the sculpture carries. */
export function partOf(name) {
  let m = /([01])_(Left|Right)_Limb_(\d)/.exec(name);
  if (m) {
    const s = m[2][0] === 'R' ? 'R' : 'L', n = Number(m[3]);
    return m[1] === '0' ? (n >= 3 ? 'paw' : n >= 1 ? 'fore' : 'shoulder') + s : (n >= 4 ? 'toe' : n >= 3 ? 'meta' : n >= 1 ? 'shin' : 'thigh') + s;
  }
  if (/^wyrmTail|^Tail|tripoTail|bone_3[59]/.test(name)) return 'tail';
  if (/^wyrmNeck|bone_4$/.test(name)) return 'neck';
  if (/bone_[56]$|wyrmJaw/.test(name)) return 'head';
  m = /wyrmFinger_([LR])/.exec(name);
  if (m) return 'sail' + m[1];
  m = /bone_(1[5-9]|2[0-4])$/.exec(name);
  if (m) return 'wing' + (Number(m[1]) < 20 ? 'L' : 'R');
  return 'body';
}

/** The sculpture's vertices where its bones have them (world), and what each belongs to. One buffer, refilled. */
export class Skin {
  constructor(d) {
    let mesh = null;
    d.glb.holder.traverse((o) => { if (o.isSkinnedMesh && !mesh) mesh = o; });
    this.mesh = mesh;
    this.d = d;
    this._read();
  }

  _read() {
    const o = this.mesh, { position: p, skinIndex: j, skinWeight: w } = o.geometry.attributes, n = p.count;
    this.geo = o.geometry;
    this.skel = o.skeleton;
    this.n = n;
    this.P = new Float32Array(n * 3);
    this.J = new Uint16Array(n * 4);
    this.W = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      this.P[i * 3] = p.getX(i); this.P[i * 3 + 1] = p.getY(i); this.P[i * 3 + 2] = p.getZ(i);
      for (let k = 0; k < 4; k++) { this.J[i * 4 + k] = j.getComponent(i, k); this.W[i * 4 + k] = w.getComponent(i, k); }
    }
    const names = o.skeleton.bones.map((b) => partOf(b.name));
    this.part = Array.from({ length: n }, (_, i) => {
      let b = 0;
      for (let k = 1; k < 4; k++) if (this.W[i * 4 + k] > this.W[i * 4 + b]) b = k;
      return names[this.J[i * 4 + b]];
    });
    this.of = {};
    this.part.forEach((k, i) => (this.of[k] ??= []).push(i));
    this.M = new Float32Array(o.skeleton.bones.length * 16);
    this.out = new Float32Array(n * 3);
    this.tri = o.geometry.index ? o.geometry.index.array : Uint32Array.from({ length: n }, (_, i) => i);
  }

  /** Every vertex now. (The drawn body may wear another skin than the shipped one: read again when it changes.) */
  bend(list = null) {
    const o = this.mesh;
    if (o.geometry !== this.geo || o.skeleton !== this.skel) this._read();
    const { P, J, W, M, out } = this, bones = o.skeleton.bones, inv = o.skeleton.boneInverses, mw = (this._t ??= new this.d.game.THREE.Matrix4());
    for (let b = 0; b < bones.length; b++) mw.multiplyMatrices(bones[b].matrixWorld, inv[b]).toArray(M, b * 16);
    const N = list ? list.length : this.n;
    for (let q = 0; q < N; q++) {
      const i = list ? list[q] : q, a = i * 3, c = i * 4, x = P[a], y = P[a + 1], z = P[a + 2];
      let X = 0, Y = 0, Z = 0;
      for (let k = 0; k < 4; k++) {
        const w = W[c + k];
        if (w === 0) continue;
        const m = J[c + k] * 16;
        X += w * (M[m] * x + M[m + 4] * y + M[m + 8] * z + M[m + 12]);
        Y += w * (M[m + 1] * x + M[m + 5] * y + M[m + 9] * z + M[m + 13]);
        Z += w * (M[m + 2] * x + M[m + 6] * y + M[m + 10] * z + M[m + 14]);
      }
      out[a] = X; out[a + 1] = Y; out[a + 2] = Z;
    }
    return out;
  }
}
