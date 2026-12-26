// THE TRIPO HERO'S HANDS (ADR-tripo-hands-test): every hand and arm bug the owner found on the Tripo hero (PR 318, PR 320,
// PR 328, ADR-tripo-guard-run) and its fix, held by a number. The game's own hero, as a player sees him: the page's
// defaults (a `location` with no switches, set before any module loads, so every `?tripo...` fix is on), the Tripo look,
// the knight sword. Driven through the moves where the bugs showed (the stand, the guard, the heavy's charge and release,
// the light combo, the run, the roll, the guard into the heavy, the diagonal run, the run's sword arm); each number is the worst over the move, sampled every other frame.
//
// A limit sits between today's number and the number with its fix turned off (measured once with `--q=<switch>=0`, the
// table in docs/adr/tripo-hands-test.md). A FAIL names the bug that came back and its switch. If a change MEANT to move
// a number (the owner picked a new pose, a new model): run `--q=<switch>=0` to see the bug's number again, move the limit
// to sit between the two, and say so in the PR. Never just widen a limit to pass.
//
// usage: node tests/integration/tripohands.mjs <repoRoot> [--q=<url query>] [--table]
//   --q=tripoGuardHand=0   the page's query (a fix off: its check must FAIL)
//   --table                print every number per move
globalThis.location = new URL('http://localhost/?' + (process.argv.find((a) => a.startsWith('--q='))?.slice(4) ?? ''));
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : path.join(HERE, '../..'));
const TABLE = process.argv.includes('--table');
const out = (...a) => process.stdout.write(a.join(' ') + '\n');
let fails = 0;
const assert = (c, m) => { if (!c) { fails++; out('FAIL', m); } else out('ok  ', m); };

const { makeHarness } = await import(pathToFileURL(path.join(HERE, 'moveHarness.mjs')).href);
const H = await makeHarness(ROOT);
const { THREE } = H;
const { gloveGap, freeGloveFist } = await H.imp('src/entities/player/gear/tripo.js');
const G = H.build('ash');
const { game, input } = G;
const p = game.player, r = p.rig, d = game.dragon;

out(`\n== the Tripo hero's hands (query: '${location.search}') ==`);
assert(r.loadout?.arms === 'tripo.arms', `the game's hero is the Tripo look (arms ${r.loadout?.arms})`);
if (r.loadout?.arms !== 'tripo.arms') process.exit(1);

// the stage: a fight with the boss 14 m ahead and still, the hero facing him (moveRecord.mjs heroStage)
G.run(0.2);
game.flow.debug.toState('boss');
d.debug.setAI?.(false);
p.debug.god = true;
d.position.set(0, 0, -14);
p.debug.teleport(0, 0);
p.yaw = Math.PI;
const aim = () => { game.mouseGround.set(p.position.x, 0, p.position.z - 60); d.position.set(0, 0, -14); };
G.run(1.0, aim);

const V = () => new THREE.Vector3();
const GLOVE_TRIS = 490; // the segmented model's glove (tripoHand.js 'sword.glove'): the sword hand, the grip's left, the free hand
const tris = (o) => (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
const shown = (o) => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; };
/** A glove in the world: its vertices, its middle and its cuff (the open wrist: its longest boundary loop). */
function glove(o) {
  const pos = o.geometry.attributes.position, idx = o.geometry.index, W = [];
  for (let i = 0; i < pos.count; i++) W.push(V().fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld));
  const rep = new Map(), id = [];
  for (let i = 0; i < pos.count; i++) {
    const k = W[i].toArray().map((x) => Math.round(x * 1000)).join(',');
    if (!rep.has(k)) rep.set(k, i);
    id.push(rep.get(k));
  }
  const cen = V();
  W.forEach((w) => cen.add(w));
  cen.multiplyScalar(1 / W.length);
  const E = new Map(), at = (t, e) => id[idx ? idx.getX(t * 3 + e) : t * 3 + e];
  for (let t = 0; t < tris(o); t++) for (let e = 0; e < 3; e++) {
    const a = at(t, e), b = at(t, (e + 1) % 3), k = a < b ? `${a}_${b}` : `${b}_${a}`;
    E.set(k, (E.get(k) || 0) + 1);
  }
  const adj = new Map();
  for (const [k, c] of E) if (c === 1) {
    const [a, b] = k.split('_').map(Number);
    (adj.get(a) || adj.set(a, []).get(a)).push(b);
    (adj.get(b) || adj.set(b, []).get(b)).push(a);
  }
  const seen = new Set(), loops = [];
  for (const s of adj.keys()) {
    if (seen.has(s)) continue;
    const comp = [], st = [s];
    seen.add(s);
    while (st.length) { const x = st.pop(); comp.push(x); for (const y of adj.get(x)) if (!seen.has(y)) { seen.add(y); st.push(y); } }
    const c = V();
    comp.forEach((i) => c.add(W[i]));
    c.multiplyScalar(1 / comp.length);
    let rad = 0;
    comp.forEach((i) => (rad += W[i].distanceTo(c)));
    loops.push({ n: comp.length, c, rad: rad / comp.length, pts: comp.map((i) => W[i]) });
  }
  loops.sort((a, b) => b.n * b.rad - a.n * a.rad);
  return { o, W, cen, cuff: loops[0] };
}
/** The points of the body's skinned mesh (gear/tripoBodySkin.js) that came off joint `j`, in the world as the GPU bends
 *  them (each its four joints' matrices, weighted); none without the skin. */
let BODY_SKIN;
function skinnedOf(j) {
  if (BODY_SKIN === undefined) {
    BODY_SKIN = null;
    r.root.traverse((o) => { if (o.userData.bodySkin) BODY_SKIN = o.userData.bodySkin; });
  }
  const B = BODY_SKIN, k = B?.nodes.indexOf(j) ?? -1;
  if (k < 0) return [];
  const ri = new THREE.Matrix4().copy(r.root.matrixWorld).invert(), M = B.nodes.map((n, i) => new THREE.Matrix4().multiplyMatrices(r.root.matrixWorld, new THREE.Matrix4().multiplyMatrices(ri, n.matrixWorld)).multiply(B.binv[i]));
  const out = [], p = V(), q = V();
  for (let i = 0; i < B.verts; i++) {
    if (B.own[i] !== k) continue;
    p.set(0, 0, 0);
    for (let c = 0; c < 4; c++) {
      const w = B.wts[i * 4 + c];
      if (w) p.addScaledVector(q.set(B.rest[i * 3], B.rest[i * 3 + 1], B.rest[i * 3 + 2]).applyMatrix4(M[B.idx[i * 4 + c]]), w);
    }
    out.push(p.clone());
  }
  return out;
}
/** The glove against its forearm: the angle between the glove's way out of its cuff and the forearm's line (deg), and how
 *  far the forearm's line passes from the cuff (cm). A hand on its wrist: both small. */
function onArm(g, fore) {
  // the cuff's gap: how far the cuff's rim lies from the nearest vertex of the arm's own meshes (the sleeve and the bracer), the
  // mean over the rim (cm): a hand on its sleeve ~2; a cuff with no arm under it (a floating hand) 10 and more
  const AV = [];
  // (the wrist between them, TRIPO_WRIST_FILL, left out: it meets the cuff by design, the gap is the arm's)
  fore.traverse((o) => { if (o.isMesh && o.visible && !o.userData.wristFill && tris(o) !== GLOVE_TRIS && o.geometry.attributes.position) { const P = o.geometry.attributes.position; for (let i = 0; i < P.count; i++) AV.push(V().fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld)); } });
  // (with the body skinned, `?tripoSkin=`: the sleeve is no longer on the forearm's joint but in the body's skinned mesh,
  // ADR-tripo-body-skin: its points that came off this forearm, placed as the GPU bends them)
  AV.push(...skinnedOf(fore));
  let gs = 0;
  for (const c of g.cuff.pts) { let b = 9; for (const a of AV) b = Math.min(b, a.distanceTo(c)); gs += b; }
  const elbow = V();
  fore.getWorldPosition(elbow);
  const f = V().set(0, 1, 0).applyQuaternion(fore.getWorldQuaternion(new THREE.Quaternion()));
  const toE = elbow.clone().sub(g.cuff.c), cd = g.cuff.c.clone().sub(g.cen).normalize();
  return { gap: (gs / g.cuff.pts.length) * 100, deg: (Math.acos(Math.max(-1, Math.min(1, cd.dot(f)))) * 180) / Math.PI, off: toE.sub(f.clone().multiplyScalar(toE.dot(f))).length() * 100 };
}
/** A glove's band down the grip (sword space, its vertices within 4 cm of the blade's line), m. */
function band(g) {
  const inv = r.sword.matrixWorld.clone().invert();
  let lo = 9, hi = -9;
  for (const w of g.W) {
    const v = w.clone().applyMatrix4(inv);
    if (Math.hypot(v.x, v.y) < 0.04) { lo = Math.min(lo, v.z); hi = Math.max(hi, v.z); }
  }
  return [lo, hi];
}
function measure() {
  p.object3d.updateMatrixWorld(true);
  const sp = V();
  r.sword.getWorldPosition(sp);
  const gl = [];
  p.object3d.traverse((o) => { if (o.isMesh && !o.userData.rigidBatch && shown(o) && tris(o) === GLOVE_TRIS) gl.push(glove(o)); });
  gl.forEach((g) => (g.ds = g.cen.distanceTo(sp)));
  gl.sort((a, b) => a.ds - b.ds);
  // (the sword hand is the glove `gripSwap` slides, ADR-tripo-grip-order: in a two-handed hold it is at the pommel end and the
  // left glove, on top, is the nearer to the sword joint; before the swap, the nearest)
  const sg = r.sword.userData.gripSwap?.glove;
  const R = (sg && gl.find((g) => g.o === sg)) || gl[0], L = gl.find((g) => g !== R);
  const e = V();
  r.arms.R.fore.getWorldPosition(e);
  r.chest.worldToLocal(e);
  // the boots' lowest point against the floor (cm; the courtyard's floor is y 0 here): below 0, the sole in the ground
  let sole = 9;
  for (const s of ['R', 'L']) r.legs?.[s]?.foot.traverse((o) => {
    if (!o.isMesh || o.userData.rigidBatch || !o.geometry.attributes.position) return;
    const P = o.geometry.attributes.position, w = V();
    for (let i = 0; i < P.count; i++) sole = Math.min(sole, w.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld).y);
  });
  // the wrist into the cuff (TRIPO_WRIST_FILL): the cuff's rim from the nearest point of the wrist, the mean (cm); 99 with no
  // wrist drawn (the open bracer beside the glove: "a hole at the end of the wrist")
  let wrist = 99;
  const fill = r.arms.R.fore.children.find((o) => o.userData.wristFill);
  if (R && fill && shown(fill)) {
    const P = fill.geometry.attributes.position, FW = [];
    for (let i = 0; i < P.count; i++) FW.push(V().fromBufferAttribute(P, i).applyMatrix4(fill.matrixWorld));
    let s = 0;
    for (const c of R.cuff.pts) { let b = 9; for (const a of FW) b = Math.min(b, a.distanceTo(c)); s += b; }
    wrist = (s / R.cuff.pts.length) * 100;
    if (!FW.every((a) => Number.isFinite(a.x + a.y + a.z))) wrist = 999;
  }
  const m = { gloves: gl.length, R: R ? onArm(R, r.arms.R.fore) : null, held: !!(L && L.ds < 0.2), elbowX: e.x * 100, sole: sole * 100, wrist, finite: Number.isFinite(e.x + e.y + e.z + sp.x + sp.y + sp.z) };
  if (R && L && L.ds < 0.2) {
    const a = band(R), b = band(L);
    m.clear = (Math.max(a[0], b[0]) - Math.min(a[1], b[1])) * 100;
    m.above = ((b[0] + b[1] - a[0] - a[1]) / 2) * 100; // the left glove's middle over the sword hand's, along the grip (cm)
  }
  return m;
}
/** The worst of each number over `sec` s of play, sampled every other frame. */
function over(sec, drive) {
  const w = { n: 0, Rdeg: 0, Rgap: 0, Roff: 0, elbowX: -99, held: 0, gloves: [9, 0], clear: 99, above: 99, sole: 99, wrist: 0, finite: true };
  let f = 0;
  G.run(sec, () => {
    aim();
    drive?.();
    if (f++ % 2) return;
    const m = measure();
    w.n++;
    w.Rdeg = Math.max(w.Rdeg, m.R?.deg ?? 999);
    w.Rgap = Math.max(w.Rgap, m.R?.gap ?? 999);
    w.Roff = Math.max(w.Roff, m.R?.off ?? 999);
    w.elbowX = Math.max(w.elbowX, m.elbowX);
    w.held += m.held ? 1 : 0;
    w.gloves = [Math.min(w.gloves[0], m.gloves), Math.max(w.gloves[1], m.gloves)];
    if (m.clear != null) w.clear = Math.min(w.clear, m.clear);
    if (m.above != null) w.above = Math.min(w.above, m.above);
    w.sole = Math.min(w.sole, m.sole);
    w.wrist = Math.max(w.wrist, m.wrist);
    w.finite &&= m.finite;
  });
  return w;
}
const settle = () => { input.up(1); input.up(2); input.axis = { x: 0, y: 0 }; G.run(1.2, aim); };

// the moves (block: the middle click, button 1; heavy: the right click, button 2; ADR-115)
const M = {};
M.stand = over(1.0);
input.press(1);
G.run(0.3, aim);
M.guard = over(0.5);
settle();
input.press(2);
M.chargeUp = over(0.5);
M.charge = over(0.8);
input.up(2);
M.release = over(0.7);
settle();
{
  let k = 0;
  M.combo = over(3.0, () => { if (k++ % 24 === 0) input.click(0); });
}
settle();
input.axis = { x: 0, y: 1 };
G.run(0.6, aim);
M.run = over(1.0);
input.tap('Space');
M.roll = over(0.8);
settle();
const gapR = (() => { p.object3d.updateMatrixWorld(true); const sp = V(); r.sword.getWorldPosition(sp); let best = null; const sg = r.sword.userData.gripSwap?.glove; p.object3d.traverse((o) => { if (o.isMesh && shown(o) && tris(o) === GLOVE_TRIS) { const c = V(); o.getWorldPosition(c); if (sg ? o === sg : !best || c.distanceTo(sp) < best.d) best = { o, d: c.distanceTo(sp) }; } }); return best ? (gloveGap(best.o.geometry).wide * 180) / Math.PI : 999; })();
const fist = (() => {
  const g = freeGloveFist().geo, P = g.attributes.position, rs = [];
  for (let i = 0; i < P.count; i++) if (Math.abs(P.getZ(i)) < 0.03) rs.push(Math.hypot(P.getX(i), P.getY(i)));
  rs.sort((a, b) => a - b);
  return { gap: (gloveGap(g).wide * 180) / Math.PI, hollow: rs[Math.floor(rs.length * 0.05)] * 100 };
})();
/** Out of the guard into the heavy (ADR-guard-charge), every frame: the sword's roll round its own line (deg a frame) and
 *  how far the sword hand (the sword's origin, in the glove) moves on his root (cm a frame), the worst of each. */
function everyFrame(frames, drive) {
  const w = { spin: 0, hand: 0 };
  let prev = null;
  for (let f = 0; f < frames; f++) {
    G.run(1 / 60, () => { aim(); drive?.(f); });
    p.object3d.updateMatrixWorld(true);
    const e = r.sword.matrixWorld.elements; // (its axes from the matrix: the scale is mirrored)
    const X = new THREE.Vector3(e[0], e[1], e[2]).normalize(), Z = new THREE.Vector3(e[8], e[9], e[10]).normalize();
    const at = p.object3d.worldToLocal(V().setFromMatrixPosition(r.sword.matrixWorld)); // (on his root: not the dash)
    if (prev) {
      const xp = X.clone().sub(Z.clone().multiplyScalar(X.dot(Z))).normalize(), xq = prev.X.clone().sub(Z.clone().multiplyScalar(prev.X.dot(Z))).normalize();
      w.spin = Math.max(w.spin, (Math.acos(Math.max(-1, Math.min(1, xp.dot(xq)))) * 180) / Math.PI);
      w.hand = Math.max(w.hand, at.distanceTo(prev.at) * 100);
    }
    prev = { X, at };
  }
  return w;
}
const GC = {};
input.press(1);
G.run(0.65, aim);
input.press(2);
GC.hold = everyFrame(20); // the press held: the charge rises out of the guard
input.up(2);
settle();
input.press(1);
G.run(0.65, aim);
input.press(2);
GC.tap = everyFrame(14, (f) => { if (f === 8) input.up(2); }); // a tap: the windup out of the guard, to the thrust
settle();
/** The diagonal run (ADR-diag-run): W+A with the cursor ahead; the planted foot's slide over the ground (cm a frame, the
 *  mean while it is down), and the straight run's for comparison. */
function footSlide(ax, ay) {
  const ft = [V(), V()], pr = [V(), V()];
  let sum = 0, n = 0;
  input.axis = { x: ax, y: ay };
  for (let f = 0; f < 75; f++) {
    G.run(1 / 60, aim);
    p.object3d.updateMatrixWorld(true);
    r.legs.R.foot.getWorldPosition(ft[0]);
    r.legs.L.foot.getWorldPosition(ft[1]);
    const low = ft[0].y < ft[1].y ? 0 : 1;
    // (a foot down: its ankle within 2 cm of DIM.ankle; under 6 cm before the soles were kept on the floor, TRIPO_SOLE_FLOOR:
    // the run clip planted the ankle at 2.7 - 4 cm)
    if (f > 25 && ft[low].y < 0.09) { sum += Math.hypot(ft[low].x - pr[low].x, ft[low].z - pr[low].z) * 100; n++; }
    pr[0].copy(ft[0]);
    pr[1].copy(ft[1]);
  }
  settle();
  return n ? sum / n : 99;
}
const slide = { diag: footSlide(-Math.SQRT1_2, Math.SQRT1_2), straight: footSlide(0, 1) };
/** The run's sword arm (ADR-run-swing): the straight run, the cursor ahead, 48 frames (a stride and more), every frame: the
 *  blade's heading in his body's axes (its turn left and right, deg) and its pitch (up and down), and the sword elbow's bend
 *  (deg, the upper arm's line against the forearm's); each a [lowest, highest]. */
function runArm() {
  p.debug.teleport(0, 20);
  input.axis = { x: 0, y: 1 };
  G.run(0.8, aim);
  const D = 180 / Math.PI, qb = new THREE.Quaternion(), A = r.arms.R, w = { az: [99, -99], el: [99, -99], bend: [999, -999] };
  const span = (k, x) => { w[k][0] = Math.min(w[k][0], x); w[k][1] = Math.max(w[k][1], x); };
  for (let f = 0; f < 48; f++) {
    G.run(1 / 60, aim);
    p.object3d.updateMatrixWorld(true);
    const e = r.sword.matrixWorld.elements;
    r.body.getWorldQuaternion(qb);
    const b = new THREE.Vector3(e[8], e[9], e[10]).normalize().applyQuaternion(qb.invert()); // the blade, body axes (+z his front)
    span('az', Math.atan2(b.x, b.z) * D);
    span('el', Math.asin(Math.max(-1, Math.min(1, b.y))) * D);
    const sh = V(), el = V(), wr = V();
    A.upper.getWorldPosition(sh);
    A.fore.getWorldPosition(el);
    A.fore.localToWorld(wr.set(0, -0.27, 0));
    span('bend', el.clone().sub(sh).normalize().angleTo(wr.sub(el).normalize()) * D);
  }
  settle();
  return w;
}
const RA = runArm();
/** A light swing from the stand with the rest hand's forearm twist (TripoGrip.rest) wound `turns` whole turns past its
 *  own angle (as an idle antic that turns the wrist round left it; the owner, 2026-12-08: "the sword will twirl like a
 *  windmill for a split sec" after every light swing): the blade's worst turn in one frame once the cut has ended. */
function swingOut(turns) {
  p.debug.teleport(0, 0);
  G.run(1.5, aim);
  const TG = p.anim.tripoGrip;
  if (TG && Number.isFinite(TG.rest)) TG.rest += turns * 2 * Math.PI;
  G.run(0.3, aim);
  input.click(0);
  let worst = 0, prev = null, ended = false;
  for (let f = 0; f < 90; f++) {
    G.run(1 / 60, aim);
    p.object3d.updateMatrixWorld(true);
    const e = r.sword.matrixWorld.elements, b = new THREE.Vector3(e[8], e[9], e[10]).normalize();
    if (p.anim.key !== 'attack') ended = true;
    if (ended && prev) worst = Math.max(worst, (prev.angleTo(b) * 180) / Math.PI);
    prev = b;
  }
  settle();
  return worst;
}
const SO = { plain: swingOut(0), wound: swingOut(-2) };
/** The same twist across ±π mid-fade (w 0.5): stored on the same side, never wrapped round (a wrap there snaps the
 *  forearm by nearly half a turn); how far it moved in one 60 Hz step, radians. */
function fadeCross() {
  const TG = p.anim.tripoGrip;
  if (!TG) return 0;
  const w0 = TG.w, from = Math.PI + 0.3;
  TG.w = 0.5;
  TG.rest = from;
  TG._restHand(1 / 60);
  const moved = Math.abs(TG.rest - from);
  TG.w = w0;
  settle();
  return moved;
}
SO.fade = fadeCross();
/** An idle action at ease, by name (anim.js playIdle, the Lab's buttons; the stance held at ease as the Lab holds it): the
 *  rendered blade's worst turn in one frame through it and the second after, and its worst roll round its own line (deg).
 *  (The owner, 2026-12-10: "while idle, gcd's sword movement twirls randomly ... throughout the different idle animations";
 *  ADR-rest-twist-idle.) */
function idleTwirl(name, secs) {
  p.debug.teleport(0, 0);
  p.debug.fightStance = false;
  G.run(1.5, aim);
  p.anim.playIdle(name);
  let step = 0, roll = 0, prev = null, played = false;
  for (let f = 0; f < secs * 60; f++) {
    G.run(1 / 60, aim);
    played ||= p.anim.fidget?.name === name;
    p.object3d.updateMatrixWorld(true);
    const e = r.sword.matrixWorld.elements;
    const x = new THREE.Vector3(e[0], e[1], e[2]).normalize(), z = new THREE.Vector3(e[8], e[9], e[10]).normalize();
    if (prev) {
      step = Math.max(step, (prev.z.angleTo(z) * 180) / Math.PI);
      const a = prev.x.clone().addScaledVector(z, -prev.x.dot(z)), b = x.clone().addScaledVector(z, -x.dot(z));
      if (a.lengthSq() > 1e-8 && b.lengthSq() > 1e-8) roll = Math.max(roll, (a.angleTo(b) * 180) / Math.PI);
    }
    prev = { x, z };
  }
  p.debug.fightStance = null;
  settle();
  return { played, step, roll };
}
const IT = { shoulder: idleTwirl('shoulder', 5), eight: idleTwirl('eight', 4.5) };
if (TABLE) for (const [k, v] of Object.entries({ ...M, gcHold: GC.hold, gcTap: GC.tap, slide, runArm: RA })) out(`   ${k.padEnd(9)} ${JSON.stringify(v, (_, x) => (typeof x === 'number' ? +x.toFixed(1) : x))}`);

const f1 = (x) => x.toFixed(1), f0 = (x) => x.toFixed(0);
const SOLE_MIN = -2.5; // (the numbers with each fix off: the boots' check below)
out('\n== every move: finite, and both his hands are the segmented glove ==');
assert(Object.values(M).every((w) => w.finite && w.n > 10), 'the sword arm and the sword finite through every move');
// (?tripoHand=0: one glove, the sword hand the model's own. The free hand's stock shapes, the "second fist" / "double
// fist", are no longer built for a Tripo hero at all: ADR-tripo-no-stock-hands)
for (const k of Object.keys(M)) assert(M[k].gloves[0] === 2 && M[k].gloves[1] === 2, `${k}: two gloves drawn, the sword hand's and the left's (${M[k].gloves.join('-')}; one = a hand that is not his glove: ?tripoHand, or a stock hand built again for the Tripo hero, ADR-tripo-no-stock-hands)`);

out('\n== the sword hand on its forearm ==');
// (?tripoRest=0 stand 90°, run 48°; ?gripRoll=0 stand 77°, run 48°; ?tripoHand=0 run 127°, the hand 67 cm off)
assert(M.stand.Rdeg <= 40 && M.stand.Roff <= 12, `standing: the glove ${f0(M.stand.Rdeg)}° off its forearm (≤ 40), ${f1(M.stand.Roff)} cm off its line (≤ 12) ("hand detached": ?tripoRest, ?gripRoll, ?tripoHand)`);
assert(M.run.Rdeg <= 35 && M.run.Roff <= 13, `running: ${f0(M.run.Rdeg)}° (≤ 35), ${f1(M.run.Roff)} cm (≤ 13) (?tripoRest, ?gripRoll)`);
// (?tripoRest=0 / ?gripRoll=0: 146° / 143°)
assert(M.roll.Rdeg <= 90, `rolling: ${f0(M.roll.Rdeg)}° (≤ 90) (?tripoRest, ?gripRoll)`);
// (?tripoGuardHand=0: 105°; ?gripRoll=0: 66°)
assert(M.guard.Rdeg <= 55, `the guard: ${f0(M.guard.Rdeg)}° (≤ 55) ("the right hand looks all messed up on the guard": ?tripoGuardHand)`);
// (?gripRoll=0: 120°; ?tripoArm=0: 86°)
assert(M.charge.Rdeg <= 65, `the held charge: ${f0(M.charge.Rdeg)}° (≤ 65) (?gripRoll, ?tripoArm)`);
// (?tripoElbow=0: 24.5 cm; ?gripRoll=0: 28.9 cm)
assert(M.combo.Roff <= 22.5, `the light combo: the forearm's line ${f1(M.combo.Roff)} cm from the cuff at worst (≤ 22.5) ("hand detached, elbow wrong" in the cuts: ?tripoElbow)`);

out('\n== the cuff on its sleeve (ADR-tripo-wrist-roll) ==');
// (the owner, 2026-12-07: the right hand "floating and detached" in the guard, "the right arm detaching/floating" in the heavy's
// charge-up and cleave; ?gloveRoll=0: the guard 4.5, the charge-up 10.8, the release 16.9, the combo 16.6)
assert(M.guard.Rgap <= 3.5, `the guard: the cuff's rim ${f1(M.guard.Rgap)} cm from the sleeve on average at worst (<= 3.5) ("the right hand looks floating": ?gloveRoll)`);
assert(M.chargeUp.Rgap <= 6.5, `the heavy's charge-up: ${f1(M.chargeUp.Rgap)} cm (<= 6.5) ("the right arm detaching": ?gloveRoll)`);
// (the cleave's worst frame is ~0.17 s in, as the grip swap slides the glove 12 cm down the grip; the wrist rolled about
// its rest point instead of the swapped glove: 16.3, rolled about the glove (ADR-tripo-model-clean, 2026-12-08) 7.6:
// "at the 1.27 s mark the right hand completely gets detached")
assert(M.release.Rgap <= 12, `the heavy's cleave: ${f1(M.release.Rgap)} cm (<= 12) (the wrist roll about the swapped glove, ?gloveRoll)`);
assert(M.combo.Rgap <= 12.5, `the light combo: ${f1(M.combo.Rgap)} cm (<= 12.5) (?gloveRoll)`);

out('\n== the wrist into the sword glove (TRIPO_WRIST_FILL) ==');
// (the owner, 2026-12-08: "theres still a hole at the end of the wrist where the hand connects ... this also happens during the
// heavy swing"; the cuff's rim from the wrist, the mean: 0.8 - 1.8 cm in every move; ?wristFill=0: no wrist, 99)
for (const k of Object.keys(M)) assert(M[k].wrist <= 2.5, `${k}: the glove's cuff ${f1(M[k].wrist)} cm from the wrist at worst (<= 2.5; the open bracer beside the glove: ?wristFill)`);

out('\n== the boots on the ground (ADR-tripo-model-clean) ==');
// (the owner, 2026-12-08: "the feet are clipping into the ground as well", then of the run and the lunge "yes fix the boots".
// ?bootSole=0: the stand -3.8, the guard -4.4, the charge -5.6; ?soleFloor=0: the release -5.7, the run -6.6, the light combo
// -8.1, the roll -7.3 (the run clip's ankle 2.7 cm off the floor, the cuts' tipped toes and heels); with both, every move -1.5 at worst)
for (const k of Object.keys(M)) assert(M[k].sole >= SOLE_MIN, `${k}: the boots' lowest point ${f1(M[k].sole)} cm from the floor at worst (>= ${SOLE_MIN}; ?bootSole, ?soleFloor)`);

out('\n== the sword elbow out of his chest in the heavy charge ==');
// (chest space, his right is -x; ?tripoChargeArm=0: the charge-up 0 cm, held +10 cm: inside his chest)
assert(M.chargeUp.elbowX <= -12 && M.charge.elbowX <= -12, `the elbow ${f0(-M.chargeUp.elbowX)} cm right of his chest's middle at worst in the charge-up, ${f0(-M.charge.elbowX)} held (≥ 12; below 0 is across his chest) ("the right arm like disappears and clips": ?tripoChargeArm)`);

out('\n== the heavy cleave: both hands to the end, the elbow off his chest (ADR-cleave-hold) ==');
// (the owner, 2026-12-07: "the left hand also needs to stay holding the sword until the heavy swing animation is over";
// ?cleaveHold=0: the left hand off the grip from 0.4 s)
// (2026-12-08: the glove 1.4 - 5.5 cm from the grip through the swing, then 11, 31, 44 cm in the last samples as he goes back
// to standing, where the hold ends; ?cleaveHold=0 lets go from 0.4 s, a third of the samples)
assert(M.release.held >= M.release.n - 2, `the left glove on the grip in ${M.release.held} of ${M.release.n} samples of the cleave (all but the last two, the way back to standing; ?cleaveHold)`);
// ("during the swing the right arm detaches"; ?cleaveElbow=0: the elbow 1 - 9 cm right of his chest's middle, the upper arm through it)
assert(M.release.elbowX <= -12, `the cleave: the sword elbow ${f0(-M.release.elbowX)} cm right of his chest's middle at worst (>= 12; ?cleaveElbow)`);

out('\n== the gloves on the grip ==');
// (?tripoGloveShut=0: 110°)
assert(gapR <= 40, `the sword glove shut round the grip: its widest open arc ${f0(gapR)}° (≤ 40) ("the right hand clips": ?tripoGloveShut)`);
// (?tripoGripPair=0: the left glove 2 cm into the right one, 6.6 in the combo)
for (const k of ['guard', 'charge', 'release', 'combo']) assert(M[k].clear >= 0, `${k}: the two gloves on the grip ${f1(M[k].clear)} cm apart at the closest (≥ 0; overlapping read as a second fist: ?tripoGripPair)`);

// (ADR-tripo-grip-order, the owner, 2026-12-07: "the right hand needs to be at the bottom of the sword and the left hand on top";
// ?gripOrder=0: the left glove 12 cm BELOW the sword hand, -12)
for (const k of ['guard', 'charge', 'release']) assert(M[k].above >= 8, `${k}: the left glove ${f1(M[k].above)} cm above the sword hand's along the grip at the least (>= 8; negative = the right hand on top: ?gripOrder)`);

out('\n== the free hand a closed fist ==');
// (?tripoFreeFist=0: its hollow 2.8 cm across)
assert(fist.hollow <= 1.5, `the free hand's glove: its hollow ${f1(fist.hollow)} cm across (≤ 1.5) ("make it a closed fist": ?tripoFreeFist)`);

out('\n== out of the guard into the heavy (ADR-guard-charge) ==');
// (?guardCharge=0: the sword rolls 45.5° in a frame, the hand 19.5 cm a frame on his root into the charge, 19.7 in a tap;
// ?guardCharge=a: the roll 12.9°, the hand still 19.5)
assert(GC.hold.spin <= 25 && GC.tap.spin <= 25, `the sword's roll round its line: ${f1(GC.hold.spin)}° a frame at worst into the charge, ${f1(GC.tap.spin)}° in a tap (≤ 25) ("the sword gets all messed up": ?guardCharge)`);
assert(GC.hold.hand <= 8, `the charge rises from the guard: the sword hand ${f1(GC.hold.hand)} cm a frame at worst (≤ 8; the dip to the gather: ?guardCharge=b)`);
assert(GC.tap.hand <= 16, `a tap out of the guard: the sword hand ${f1(GC.tap.hand)} cm a frame at worst in the windup (≤ 16; ?guardCharge=b)`);

out('\n== the diagonal run (ADR-diag-run) ==');
// (?diagRun=0: the planted foot slides 5.7 cm a frame on the diagonal; the straight run 2.0)
assert(slide.diag <= 4, `W+A with the cursor ahead: the planted foot slides ${f1(slide.diag)} cm a frame (≤ 4; the straight run ${f1(slide.straight)}) ("he looks like he's running straight": ?diagRun)`);

out("\n== the run's sword arm (ADR-run-swing) ==");
// (?runSwing=0: the blade turns 17.8° left and right a stride, the elbow bends 39° (27..67); ?runSwing=a: 6.2°, 35°; c: 3.1°,
// 66°; d: 3.1°, 81°)
const az = RA.az[1] - RA.az[0], bend = RA.bend[1] - RA.bend[0];
assert(az <= 12, `running: the blade turns ${f1(az)}° left and right a stride (≤ 12) ("the sword moves left and right ... while gcd is running": ?runSwing)`);
assert(bend >= 60, `running: the sword elbow bends ${f0(bend)}° a stride, ${f0(RA.bend[0])}° .. ${f0(RA.bend[1])}° (≥ 60) ("the right hand arm and forearm ... stiff ... get the right arm to move like [the left]": ?runSwing=b)`);

out('\n== out of a light swing, after the idle antics (the owner, 2026-12-08) ==');
// (before the fix, the twist wound two turns: the sword swept round twice as the rest hand faded back in, 100°+ a frame)
assert(SO.plain <= 25, `a light swing from the stand: the blade turns ${f1(SO.plain)}° a frame at worst after the cut (≤ 25)`);
assert(SO.wound <= 25, `the same with the rest twist wound two turns: ${f1(SO.wound)}° a frame at worst (≤ 25; "the sword will twirl like a windmill": TripoGrip._restHand wraps its twist)`);
assert(SO.fade <= 0.2, `mid-fade (w 0.5) the twist past ±π stays on its side: moved ${SO.fade.toFixed(3)} rad in one step (≤ 0.2; a wrap would jump ~2π and snap the forearm)`);

out('\n== the sword through the idles (ADR-rest-twist-idle) ==');
// (?restTwist=0: the shoulder carry 133° a frame and 51° of roll, the eight 129° and 72°; the pose's own sword (?tripoRest=0) 13°, 7°)
for (const [k, v] of Object.entries(IT)) assert(v.played, `the idle '${k}' played (anim.playIdle at ease)`);
assert(IT.shoulder.step <= 35 && IT.shoulder.roll <= 30, `the shoulder carry: the blade turns ${f1(IT.shoulder.step)}° a frame at worst (<= 35), rolls ${f1(IT.shoulder.roll)}° round its line (<= 30) ("the sword twirls randomly" while idle: ?restTwist)`);
assert(IT.eight.step <= 35 && IT.eight.roll <= 25, `the figure-eight: ${f1(IT.eight.step)}° a frame (<= 35), rolls ${f1(IT.eight.roll)}° (<= 25) (?restTwist)`);

out(`\nconsole errors: ${H.errors.length}`);
if (H.errors.length) H.errors.slice(0, 5).forEach((e) => out('  ', e));
assert(!H.errors.length, 'no errors');
out(fails ? `\n${fails} FAILED` : '\nALL PASSED');
process.exit(fails ? 1 : 0);
