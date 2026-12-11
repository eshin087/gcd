// The move sheet's in-page half (scripts/moves/README.md). sheet.mjs serves this file at /__moves/page.js
// and imports it into the game page, which it loaded with Math.random seeded and the game's own frame
// loop held (it only moves on `__tick`). Nothing here runs unless the tool calls it; nothing in src/ imports it.
//
//   prepare(o)        the frame size, the fight started, the boss's AI off, the hero unkillable
//   info()            the level, the boss, the moves this checkout accepts (for --list)
//   take(spec, plan)  one run of a move from a fixed start, frame by frame at 1/60 s: the joints, the
//                     phases and the events per frame; with a plan, also the pictures (posted to the tool)
//
// Every run of the same spec on the same code gives the same frames: the start is staged the same way
// each time (positions set, the AI off, the aim pinned), and the page is reloaded per pass by the tool.
import { MOVES, heroMoves, heroNames, bossMoves, HERO_ALIAS } from './moves.js';

const g = window.__game;
const THREE = g.THREE;
const DT = 1 / 60;
const V = () => new THREE.Vector3();

// ------------------------------------------------------------------ the sim
/** Step n frames of 1/60 s (the flow auto-pauses on a blur: resumed first, every frame). */
export function T(n = 1) {
  for (let i = 0; i < n; i++) {
    g.flow.resume?.();
    window.__tick(DT, 1);
  }
}

let SIZE = [1920, 1080];
let aim = null; // where the hero's aim is pinned (the mouse's ground point), or null
const evLog = [];

export async function prepare(o = {}) {
  SIZE = o.size ?? SIZE;
  try {
    window.__movesDIM = (await import('/src/entities/player/model.js')).DIM;
  } catch { /* an older checkout: the defaults */ }
  // the pad's update runs after the mouse ray each frame: it pins the aim (or does nothing)
  if (g.gamepad) g.gamepad.update = () => { if (aim) g.mouseGround.set(aim.x, 0, aim.z); };
  g.input.mouse.ndcX = 0;
  g.input.mouse.ndcY = 0.35;
  g.applyQuality?.();
  setSize();
  // every event the fight sends, logged per frame (the contact, the parry, a footstep ...)
  if (!g.events.__movesTap) {
    const emit = g.events.emit.bind(g.events);
    g.events.emit = (name, data) => {
      if (!QUIET.has(name)) evLog.push(name);
      return emit(name, data);
    };
    g.events.__movesTap = true;
  }
  if (g.flow.state !== 'boss') g.flow.debug.toState('boss');
  T(1);
  g.dragon.debug.setAI(false);
  if (g.player.debug) g.player.debug.god = true;
  T(20);
  g.dragon.debug.setAI(false);
  return { flow: g.flow.state, size: [g.renderer.domElement.width, g.renderer.domElement.height] };
}
const QUIET = new Set(['player:footstep', 'audio:cue', 'hud:update']);

function setSize() {
  const [w, h] = SIZE;
  g.pipeline.setSize(w, h, 1);
  g.camera.aspect = w / h;
  g.camera.updateProjectionMatrix();
}

export function info() {
  const d = g.dragon;
  const kind = actorKind(d);
  const abil = d.debug?.abilities?.() ?? [];
  return {
    level: g.level?.id ?? new URLSearchParams(location.search).get('level') ?? 'cinderwood',
    boss: d.name ?? d.constructor?.name,
    kind,
    hero: heroNames(),
    heroAlias: HERO_ALIAS,
    moves: Object.keys(bossMoves(d)),
    abilities: abil.map((a) => ({ name: a.name, tell: a.tell, phase: a.phase, label: a.label })),
  };
}

const actorKind = (a) => (a === g.player ? 'hero' : a?.rig?.pt ? 'wyrm' : a?.kit ? 'duelist' : 'other');

// ------------------------------------------------------------------ the joints
const tmp = V(), inv = new THREE.Matrix4();
const at = (obj, x = 0, y = 0, z = 0) => {
  obj.updateWorldMatrix(true, false);
  return tmp.set(x, y, z).applyMatrix4(obj.matrixWorld);
};

/** What is tracked on an actor: { name: () => world Vector3 (drawn) }, the effector, the turns. */
function trackerFor(actor) {
  const kind = actorKind(actor);
  if (kind === 'wyrm') {
    const pt = actor.rig.pt;
    const pts = {
      head: () => pt.head, snout: () => pt.snout, jaw: () => pt.jawTip, neck: () => pt.neckBase, chest: () => pt.chest, pelvis: () => pt.hips,
      wristL: () => pt.arms[0].wrist, wristR: () => pt.arms[1].wrist, ankleL: () => pt.legs[0].ankle, ankleR: () => pt.legs[1].ankle,
    };
    return {
      kind, pts, effector: 'snout', hand: 'wristR', free: 'wristL',
      // the hips' turn: the hips → chest line; the chest's: the chest → neck base line
      turns: () => [yawOf(pt.chest.x - pt.hips.x, pt.chest.z - pt.hips.z), yawOf(pt.neckBase.x - pt.chest.x, pt.neckBase.z - pt.chest.z)],
      height: 9,
    };
  }
  const r = actor.rig;
  const DIM = window.__movesDIM ?? {};
  const blade = kind === 'hero' ? { guard: 0, tip: DIM.drawnTip ?? 0.93 } : actor.kit?.blade ?? null;
  const hasBlade = !!blade && bladeShown(r.sword);
  const foreLen = DIM.foreArm ?? 0.27;
  const pts = {
    head: () => at(r.head), chest: () => at(r.chest), pelvis: () => at(r.pelvis),
    shoulderL: () => at(r.arms.L.upper), shoulderR: () => at(r.arms.R.upper),
    elbowL: () => at(r.arms.L.fore), elbowR: () => at(r.arms.R.fore),
    wristL: () => at(r.arms.L.wrist ?? r.arms.L.fore, 0, r.arms.L.wrist ? 0 : -foreLen, 0), wristR: () => at(r.arms.R.fore, 0, -foreLen, 0),
    ankleL: () => at(r.legs.L.foot), ankleR: () => at(r.legs.R.foot),
  };
  if (hasBlade) {
    pts.guard = () => at(r.sword, 0, 0, blade.guard ?? 0);
    pts.tip = () => at(r.sword, 0, 0, blade.tip ?? 1);
  }
  const fwd = (o) => {
    o.updateWorldMatrix(true, false);
    const e = o.matrixWorld.elements; // the joint's +z in the world
    return yawOf(e[8], e[10]);
  };
  const fwd3 = (o) => {
    o.updateWorldMatrix(true, false);
    const e = o.matrixWorld.elements, n = Math.hypot(e[8], e[9], e[10]) || 1; // the joint's +z in the world, unit
    return [e[8] / n, e[9] / n, e[10] / n];
  };
  // (a bare-handed duelist's 'blade' is his fist: a tip a hand's width out; his effector is then the fastest
  // of his fists and feet, picked by the tool)
  const bladeKind = !hasBlade ? null : (blade.tip ?? 1) < 0.35 ? 'fist' : 'sword';
  return { kind, pts, effector: bladeKind === 'sword' ? 'tip' : null, hand: 'wristR', free: 'wristL', turns: () => [fwd(r.pelvis), fwd(r.chest)], feet: () => [...fwd3(r.legs.L.foot), ...fwd3(r.legs.R.foot)], height: 1.9, blade: bladeKind };
}
function bladeShown(sword) {
  if (!sword || sword.visible === false) return false;
  let n = 0;
  sword.traverse((o) => { if (o.isMesh && o.visible) n++; });
  return n > 0;
}
const yawOf = (x, z) => Math.atan2(x, z);

/** One frame's sample: per joint the drawn world position and the position in the actor's own frame. */
function sample(actor, tr) {
  const o = actor.object3d;
  o.updateWorldMatrix(true, false);
  inv.copy(o.matrixWorld).invert();
  const out = {};
  for (const [k, f] of Object.entries(tr.pts)) {
    const w = f();
    if (!w || !Number.isFinite(w.x + w.y + w.z)) { out[k] = null; continue; }
    const l = w.clone().applyMatrix4(inv);
    out[k] = { w: [r4(w.x), r4(w.y), r4(w.z)], a: [r4(l.x), r4(l.y), r4(l.z)] };
  }
  const [hips, chest] = tr.turns();
  const ft = tr.feet?.() ?? null;
  return { j: out, hipsYaw: r4(hips), chestYaw: r4(chest), feetYaw: ft ? ft.map(r4) : null, root: [r4(actor.position.x), r4(actor.position.y), r4(actor.position.z)], yaw: r4(actor.yaw ?? o.rotation.y) };
}
const r4 = (v) => Math.round(v * 1e4) / 1e4;

// ------------------------------------------------------------------ phases
export function phaseOf(actor) {
  if (actor === g.player) {
    const p = actor, a = p.atk;
    if (a && (p.state === 'attack' || p.state === 'heavy')) {
      const d = a.def, t = a.t;
      const ph = t < d.windup ? 'windup' : t < d.windup + d.active ? 'active' : 'recovery';
      return { label: ph, state: p.state, hit: d.combo ?? null, name: d.name ?? null, t: r4(t), W: d.windup, A: d.active, R: d.recovery, key: a };
    }
    return { label: p.state, state: p.state, t: r4(p.stateT ?? 0) };
  }
  if (actorKind(actor) === 'wyrm') {
    const a = actor.brain?.action;
    return a ? { label: a.phase, state: a.name, t: r4(a.t ?? 0), key: a } : { label: actor.state, state: actor.state };
  }
  const b = actor.brain, a = b?.act;
  if (actor.mode === 'act' && a) {
    const t = a.t;
    let label = 'recovery', beat = -1;
    for (let i = 0; i < a.beats.length; i++) {
      const bt = a.beats[i];
      if (t < bt.impact) { label = 'tell'; beat = i; break; }
      if (t <= bt.end) { label = 'impact'; beat = i; break; }
    }
    if (beat < 0 && t < (a.recoveryStart ?? 0)) { label = 'tell'; }
    return { label, state: a.name, beat: beat + 1, t: r4(t), key: a, tell: beat >= 0 ? (a.beats[beat].def?.tell ?? null) : null };
  }
  if (actor.mode === 'react' && b?.react) return { label: `react ${b.react.kind}`, state: actor.mode, t: r4(b.react.t ?? 0) };
  return { label: actor.mode ?? actor.state, state: actor.mode ?? actor.state };
}

// ------------------------------------------------------------------ pictures
function post(canvas, file, type = 'image/png', q = 0.9) {
  const b64 = canvas.toDataURL(type, q).split(',')[1];
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return fetch(`/__moves/save?f=${encodeURIComponent(file)}`, { method: 'POST', body: bytes }).then((r) => r.text());
}
export { post };

/** The frame again without the red hurt edge (a hit paints it inside the tick). */
function clean() {
  const u = g.pipeline.finalMat?.uniforms?.uHurt;
  if (u && u.value) { u.value = 0; g.pipeline.render(); }
}
const proj = (w, cam = g.camera) => {
  const c = g.renderer.domElement;
  const v = tmp.set(w[0], w[1], w[2]).project(cam);
  return [(v.x * 0.5 + 0.5) * c.width, (1 - (v.y * 0.5 + 0.5)) * c.height];
};
const canvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};

/** A square crop of the frame round a world point, `side` px of the frame, drawn into `size` px. */
function cropAt(center, side, size, smooth = false) {
  const src = g.renderer.domElement;
  const [cx, cy] = proj(center);
  const c = canvas(size, size), x = c.getContext('2d');
  x.fillStyle = '#000';
  x.fillRect(0, 0, size, size);
  x.imageSmoothingEnabled = smooth;
  x.drawImage(src, cx - side / 2, cy - side / 2, side, side, 0, 0, size, size);
  return { c, ox: cx - side / 2, oy: cy - side / 2, k: size / side };
}

// ------------------------------------------------------------------ one run
/**
 * Run one move from its fixed start. spec: { move, subject: 'hero' | 'boss', ... } (moves.js).
 * Without a plan: the data only. With a plan ({ strip: [frame], keys: {antic, contact, follow},
 * crop: { side }, clip: true, sides: true | false, out }), also the pictures, posted under plan.out.
 */
export async function take(spec, plan = null) {
  const M = MOVES[spec.subject === 'hero' ? 'hero' : 'boss'];
  const mv = spec.subject === 'hero' ? heroMoves()[spec.move] : bossMoves(g.dragon)[spec.move];
  if (!mv) throw new Error(`no move '${spec.move}' for ${spec.subject} on this level`);
  const actor = spec.subject === 'hero' ? g.player : g.dragon;
  const other = actor === g.player ? g.dragon : g.player;
  const tr = trackerFor(actor);
  const ctx = { g, T, actor, other, spec, mv, setAim: (p) => (aim = p), stage: M.stage, frame: 0, ev: evLog };
  await mv.setup?.(ctx);
  M.stage(ctx, mv.dist ?? spec.dist);
  const frames = [];
  const shots = [];
  const pre = mv.pre ?? 15;
  const max = Math.round((mv.max ?? 5) * 60);
  let started = false, ended = -1, startedAt = -1;
  const side = plan?.crop?.side;
  for (let i = 0; i < pre + max; i++) {
    if (i === pre) { ctx.frame = 0; started = mv.start(ctx) !== false; startedAt = i; }
    if (i >= pre) mv.frame?.(ctx, i - pre);
    // the aim pinned on the other fighter (a move may move it)
    if (!mv.freeAim && other?.position) aim = aim ?? { x: other.position.x, z: other.position.z };
    if (mv.keepHp !== false) { g.player.hp = g.player.maxHp; }
    evLog.length = 0;
    T(1);
    if (started && i >= pre) mv.after?.(ctx, i - pre);
    clean();
    const ph = phaseOf(actor);
    const s = sample(actor, tr);
    const f = { i, t: r4((i - pre) / 60), gt: r4(g.time), phase: ph.label, state: ph.state, ev: evLog.slice(), ...s };
    if (ctx.tag != null) f.tag = ctx.tag;
    if (ph.hit != null) f.hit = ph.hit;
    if (ph.beat != null) f.beat = ph.beat;
    if (ph.tell) f.tell = ph.tell;
    if (ph.t != null) f.at = ph.t;
    if (ph.W != null) f.tm = [ph.W, ph.A, ph.R];
    if (ph.key?.beats && !frames.beats) frames.beats = ph.key.beats.map((b) => ({ start: r4(b.start), impact: r4(b.impact), end: r4(b.end), feint: !!b.feint, tell: b.def?.tell ?? null }));
    frames.push(f);
    if (plan) shots.push(...(await grab(plan, f, i, tr, actor)));
    const fi = i - pre;
    if (started && i >= pre && ended < 0 && mv.done?.(ctx, fi)) ended = i;
    if (ended >= 0 && i - ended >= (mv.tail ?? 18)) break;
    if (plan?.stopAt != null && i >= plan.stopAt) break;
    ctx.frame++;
  }
  await Promise.all(shots);
  aim = null;
  return { started, frames, beats: frames.beats ?? null, effector: tr.effector, hand: tr.hand, free: tr.free, kind: tr.kind, blade: tr.blade ?? null, height: tr.height, pre, ended };
}

/** How many frame pixels `metres` across the view make at a world point (the crop's side). */
function sidePx(anchor, metres) {
  const cam = g.camera;
  cam.updateMatrixWorld();
  const e = cam.matrixWorld.elements; // the camera's right axis: column 0
  const a = proj(anchor), b = proj([anchor[0] + e[0] * metres, anchor[1] + e[1] * metres, anchor[2] + e[2] * metres]);
  return Math.max(16, Math.hypot(b[0] - a[0], b[1] - a[1]));
}

/** The pictures of one frame (pass 2 / 3 of the tool). Returns the posts' promises. */
async function grab(plan, f, i, tr, actor) {
  const out = [];
  const o = plan.out;
  const anchor = plan.anchor; // the world point the close crops are centred on (the pelvis at contact)
  const side = sidePx(anchor, plan.crop.metres);
  if (plan.angle && i >= plan.clipFrom && i <= plan.clipTo) out.push(angleFrame(plan, f, i, tr, actor));
  if (plan.clip && !plan.angle && i >= plan.clipFrom && i <= plan.clipTo) {
    // the clip's frame: the full game frame (half size) beside the close crop
    const src = g.renderer.domElement;
    const W = plan.clipW ?? 960, H = Math.round((W * src.height) / src.width);
    const c = canvas(W + H, H), x = c.getContext('2d');
    x.imageSmoothingEnabled = true;
    x.drawImage(src, 0, 0, src.width, src.height, 0, 0, W, H);
    // (`follow` metres: the close crop tracks the pelvis frame by frame, that wide, for a move that travels)
    const fa = plan.follow > 0 ? tr.pts.pelvis().toArray() : anchor;
    const cr = cropAt(fa, plan.follow > 0 ? sidePx(fa, plan.follow) : side, H, false);
    x.drawImage(cr.c, W, 0);
    x.strokeStyle = '#333';
    x.beginPath();
    x.moveTo(W + 0.5, 0);
    x.lineTo(W + 0.5, H);
    x.stroke();
    const [sx, sy] = plan.stampAt ?? [0, 0]; // (where the time and phase are stamped: a tool that crops the frame moves it)
    x.fillStyle = 'rgba(0,0,0,0.65)';
    x.fillRect(sx, sy, 330, 28);
    x.font = 'bold 18px monospace';
    x.fillStyle = '#e8e8e8';
    x.fillText(`${f.t.toFixed(2)} s  ${f.phase}`, sx + 10, sy + 20);
    out.push(post(c, `${o}/frames/${String(i).padStart(4, '0')}.jpg`, 'image/jpeg', 0.97));
  }
  if (plan.strip?.includes(i)) {
    const cr = cropAt(anchor, side, plan.tile ?? 216, false);
    out.push(post(cr.c, `${o}/parts/strip-${i}.png`));
  }
  if (plan.full === i) {
    out.push(post(g.renderer.domElement, `${o}/parts/full.png`));
    // the paths panel's backdrop and its camera: the whole move's joints are projected through it
    const cr = cropAt(anchor, side * 1.2, 600, false);
    out.push(post(cr.c, `${o}/parts/paths.png`));
    const cam = g.camera;
    cam.updateMatrixWorld();
    const m = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const src = g.renderer.domElement;
    window.__movesPathCam = { m: m.elements.slice(), w: src.width, h: src.height, ox: cr.ox, oy: cr.oy, k: cr.k };
  }
  if (plan.sides && (plan.stopAt == null || plan.stopAt === i) && Object.values(plan.keys).includes(i)) out.push(...sides(plan, i, actor, tr));
  return out;
}

/** The pose of this frame from the front, his right, the back and his left (close, the world hidden):
 *  game time held still (debugTimeScale 0) while the camera goes round; the game camera comes back after. */
function sides(plan, i, actor, tr) {
  const out = [];
  const names = Object.entries(plan.keys).filter(([, v]) => v === i).map(([k]) => k);
  const ts = g.debugTimeScale;
  g.debugTimeScale = 0;
  const other = actor === g.player ? g.dragon : g.player;
  const ov = other?.object3d, ovis = ov?.visible;
  g.world?.debug?.setVisible?.(false);
  if (ov) ov.visible = false;
  const pel = tr.pts.pelvis().clone();
  const yaw = actor.yaw ?? actor.object3d.rotation.y;
  // (the distance from the figure's size: a man's height, or the reach of the wyrm's tracked points)
  let reach = 0;
  for (const f of Object.values(tr.pts)) { const w = f(); if (w) reach = Math.max(reach, w.distanceTo(pel)); }
  const H = tr.kind === 'wyrm' ? Math.max(reach * 1.4, 10) : tr.height * (actor.drawScale ?? 1);
  const dist = H * 2.3, up = H * 0.5;
  const VIEWS = [['front', 0], ['right', -Math.PI / 2], ['back', Math.PI], ['left', Math.PI / 2]];
  for (const [vn, off] of VIEWS) {
    const a = yaw + off;
    const target = { x: pel.x, y: pel.y + H * 0.05, z: pel.z };
    const pos = { x: pel.x + Math.sin(a) * dist, y: pel.y + up, z: pel.z + Math.cos(a) * dist };
    g.viewOverride = { pos, target, focus: target };
    T(2);
    clean();
    const src = g.renderer.domElement;
    const [cx, cy] = proj([target.x, target.y, target.z]);
    const sideW = Math.round(src.height * 0.95);
    const c = canvas(400, 400), x = c.getContext('2d');
    x.fillStyle = '#000';
    x.fillRect(0, 0, 400, 400);
    x.imageSmoothingEnabled = true;
    x.drawImage(src, cx - sideW / 2, cy - sideW / 2, sideW, sideW, 0, 0, 400, 400);
    for (const key of names) out.push(post(c, `${o(plan)}/parts/side-${key}-${vn}.png`));
  }
  g.viewOverride = null;
  g.world?.debug?.setVisible?.(true);
  if (ov) ov.visible = ovis;
  g.debugTimeScale = ts;
  return out;
}
const o = (plan) => plan.out;

let angleYaw = null; // the actor's facing when the angle clip starts: the camera keeps its side of the world, not of his turning
/** One frame of an ANGLE clip (--angles): the move from his front / right / back / left, the camera following his
 *  pelvis at a fixed bearing, the world and the other fighter drawn (the ground shows what the feet do). Game time is held
 *  while the view is placed, as the four sides do; the game camera comes back after. 540 x 540 into frames-<angle>/. */
function angleFrame(plan, f, i, tr, actor) {
  const yaw = actor.yaw ?? actor.object3d.rotation.y;
  if (angleYaw == null || i === plan.clipFrom) angleYaw = yaw;
  // (`head`: close on the snout from ahead and to its right, following it: a mouth, a jaw, where a breath leaves)
  const head = (plan.angle === 'head' || plan.angle === 'jaws') && (tr.pts.snout?.() ?? tr.pts.head?.() ?? null);
  // (`hands`: very close on both hands, from ahead and to his right: how the hands and arms hold a guard or a grip;
  // `close`: the whole of him close, from the same side. The owner, 2026-12-07: "the guard stance close up in different
  // view distances, one very close to see how the hands and arms look in the guard, and a general close up")
  const wr = tr.pts.wristR?.(), wl = tr.pts.wristL?.();
  const hands = plan.angle === 'hands' && wr && wl ? wr.clone().add(wl).multiplyScalar(0.5) : null;
  const close = plan.angle === 'close' && tr.kind !== 'wyrm' ? tr.pts.chest() : null;
  // (`body`: the whole of him, head to feet, as close as fits, from ahead and to his right. The owner, 2026-12-07: "the close
  // camera needs to show the full body not just a close up of the animation, so i can detect if anything else on the model needs fixing")
  const body = plan.angle === 'body' && tr.kind !== 'wyrm' ? tr.pts.pelvis() : null;
  // (`armsL` / `armsR`: close on the chest and both forelegs, from ahead and to his left / right: a wyrm's arms)
  const arms = (plan.angle === 'armsL' || plan.angle === 'armsR') && (tr.pts.chest?.() ?? null);
  // (`feet`: both boots close, the eye just above the floor, from ahead and to his right: where the soles meet the ground)
  const al = tr.pts.ankleL?.(), ar = tr.pts.ankleR?.();
  const feet = plan.angle === 'feet' && al && ar ? al.clone().add(ar).multiplyScalar(0.5).setY((actor.object3d?.position?.y ?? 0) + 0.08) : null;
  const off = { front: 0, right: -Math.PI / 2, back: Math.PI, left: Math.PI / 2, head: -Math.PI / 5, jaws: 0, hands: -Math.PI / 5, close: -Math.PI / 5, body: -Math.PI / 5, feet: -Math.PI / 3, armsL: Math.PI / 4, armsR: -Math.PI / 4 }[plan.angle] ?? 0;
  const ts = g.debugTimeScale;
  g.debugTimeScale = 0;
  // (`angleSolo`: the other fighter hidden while the view is drawn, so he never stands between the camera and the subject)
  const ov = plan.angleSolo ? (actor === g.player ? g.dragon : g.player)?.object3d : null, ovis = ov?.visible;
  if (ov) ov.visible = false;
  const pel = (head || hands || close || body || feet || arms || tr.pts.pelvis()).clone();
  let reach = 0;
  for (const p of Object.values(tr.pts)) { const w = p(); if (w) reach = Math.max(reach, w.distanceTo(pel)); }
  const H = arms ? (tr.kind === 'wyrm' ? 10 : 1) : head ? (tr.kind === 'wyrm' ? 6 : 0.6) : hands ? 0.42 : close ? 1.0 : body ? 1.45 : feet ? 0.7 : tr.kind === 'wyrm' ? Math.max(reach * 1.4, 10) : tr.height * (actor.drawScale ?? 1);
  const dist = H * (head || hands || close || body || feet ? 3.5 : 3), up = H * (plan.angle === 'jaws' ? 0.2 : head ? 0.7 : hands || close ? 0.45 : body ? 0.3 : feet ? 0.12 : arms ? 0.3 : 0.55), a = angleYaw + off;
  const target = { x: pel.x, y: pel.y + H * 0.05, z: pel.z };
  g.viewOverride = { pos: { x: pel.x + Math.sin(a) * dist, y: pel.y + up, z: pel.z + Math.cos(a) * dist }, target, focus: target };
  T(2);
  clean();
  const src = g.renderer.domElement;
  const [cx, cy] = proj([target.x, target.y, target.z]);
  const sideW = Math.round(src.height * 0.95);
  const S = plan.angleSize ?? 540; // (the tile's side in px)
  const c = canvas(S, S), x = c.getContext('2d');
  x.fillStyle = '#000';
  x.fillRect(0, 0, S, S);
  x.imageSmoothingEnabled = true;
  x.drawImage(src, cx - sideW / 2, cy - sideW / 2, sideW, sideW, 0, 0, S, S);
  x.fillStyle = 'rgba(0,0,0,0.65)';
  x.fillRect(0, 0, 250, 28);
  x.font = 'bold 18px monospace';
  x.fillStyle = '#e8e8e8';
  x.fillText(`${f.t.toFixed(2)} s  ${plan.angle}`, 10, 20);
  g.viewOverride = null;
  if (ov) ov.visible = ovis;
  g.debugTimeScale = ts;
  return post(c, `${plan.out}/frames-${plan.angle}/${String(i).padStart(4, '0')}.jpg`, 'image/jpeg', 0.97);
}

/** Where a world point lands on the paths panel (its camera kept by grab()). */
export function pathProject(w) {
  const P = window.__movesPathCam;
  if (!P) return null;
  const v = new THREE.Vector4(w[0], w[1], w[2], 1).applyMatrix4(new THREE.Matrix4().fromArray(P.m));
  if (!(v.w > 0)) return null;
  const x = ((v.x / v.w) * 0.5 + 0.5) * P.w, y = (1 - ((v.y / v.w) * 0.5 + 0.5)) * P.h;
  return [(x - P.ox) * P.k, (y - P.oy) * P.k];
}

/** Project a list of world points (the paths) through the kept camera. */
export function pathProjectAll(list) {
  return list.map((w) => (w ? pathProject(w) : null));
}

export { canvas };
