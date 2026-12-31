// The film's in-page half (scripts/bosses/README.md; film.mjs loads the game, holds its loop and calls in here). One take: a
// boss put in a phase, the hero in front of him (or walked round him), one move or state played frame by frame at 1/60 s,
// and for every frame the drawn body: seen by the body camera (geometry.js) from any side and by the game's own camera, and
// measured (joints with tests/integration/motionAudit.mjs's own bars, the soles off the drawn mesh). The pictures of a take
// are laid out as contact sheets. Nothing in src/ imports it, nothing here changes how he moves.
import { createViews, viewFor, leanOf, bodyOf } from './geometry.js';

const g = window.__game, T = g.THREE, DT = 1 / 60;
const PI = Math.PI;
/** Where the camera stands round his first facing: [yaw off it, pitch, name on the sheet]. */
export const VIEWS = {
  front: [0, 0], right: [-PI / 2, 0], back: [PI, 0], left: [PI / 2, 0],
  fr: [-PI / 4, 0], fl: [PI / 4, 0], br: [-3 * PI / 4, 0], bl: [3 * PI / 4, 0],
  top: [0, PI / 2 - 0.02], low: [-PI / 5, -0.3], cam: [0, 1.0],
};
const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

let A = null; // motionAudit's body audit (the humans')
let CH = null; // the animator's channel indices (player/anim.js P)
let onFrame = null; // what the picture's own moment calls (the drawn pose is live)
let lit = true; // the game's picture drawn too

/** Whatever is drawn is final when the pipeline asks for its letter zoom: the frame's pose, contact pass and all. */
function hook() {
  const pl = g.pipeline, render = pl.render, zoom = pl.updateZoomArt;
  if (pl.__film) return;
  pl.__film = true;
  let seen = false;
  pl.updateZoomArt = function (...a) {
    if (!seen) {
      seen = true;
      onFrame?.();
    }
    return zoom.apply(this, a);
  };
  pl.render = function (...a) {
    seen = false;
    if (lit) {
      const u = pl.finalMat?.uniforms?.uHurt;
      if (u) u.value = 0;
      return render.apply(this, a);
    }
    onFrame?.();
    return undefined;
  };
}

/** With his mind off the Hauler still goes for the hero, and his legs stand while he slides: he is held, as the practice page holds
 *  him (src/dev/bossPracticeMoves.js `hold`). */
function hold(d) {
  if (d?.h && !d.debug.aiEnabled && d.state === 'combat' && !d.move) d._recoilT = Math.max(fin(d._recoilT), 0.05);
}
const tick = (n = 1) => {
  for (let i = 0; i < n; i++) {
    g.flow.resume?.();
    hold(g.dragon);
    window.__tick(DT, 1);
  }
};

/** `staged`: the module of scripts/bosses/stage/<level>.js, if he has moves that need setting up. */
let STAGE = {};
export async function open(staged = null) {
  if (staged) STAGE = (await import(staged)).stages ?? {};
  const d = g.dragon;
  if (d.glb && !d.glb.ready) {
    const end = performance.now() + 25000;
    while (!d.glb.ready && performance.now() < end) await new Promise((r) => setTimeout(r, 40));
  }
  hook();
  if (d.kit) {
    const { makeBodyAudit } = await import('/tests/integration/motionAudit.mjs');
    const { DIM } = await import('/src/entities/player/model.js');
    const { P } = await import('/src/entities/player/anim.js');
    CH = P;
    A = makeBodyAudit({ THREE: T, DIM, DT, P });
  }
  lit = false;
  g.player.debug.god = true;
  return info();
}

const family = () => bodyOf(g.dragon)?.kind;

/** Everything of this boss there is to film: his moves with their phases, his states. */
export function info() {
  const d = g.dragon, K = d.kit;
  const out = { level: g.level?.id, name: d.name, kind: family(), phase: d.phase };
  if (K) {
    const n = Math.max(1, K.maxPhase ?? d.T?.phaseAt?.length ?? 3);
    const w = (m, f) => (Array.isArray(m.weight) ? m.weight[f - 1] ?? 0 : m.weight ?? 0);
    out.phases = n;
    out.moves = K.MOVE_NAMES.map((name) => {
      const m = K.MOVES[name], ph = [];
      if (m.transition) ph.push(Math.max(1, (m.phase ?? 2) - 1));
      else for (let f = Math.max(1, m.phase ?? 1); f <= n; f++) if (m.counter || m.manual || w(m, f) > 0) ph.push(f);
      return { name, label: m.label ?? name, phases: ph.length ? ph : [Math.max(1, m.phase ?? 1)], transition: !!m.transition, terrain: !!m.terrain, band: m.band ?? [0, 4], to: m.phase };
    });
    out.react = Object.keys(K.REACT ?? {});
  } else {
    out.phases = 3;
    out.moves = d.debug.abilities().map((a) => ({ name: a.name, label: a.label ?? a.name, phases: [a.phase ?? 1], tell: a.tell }));
  }
  return out;
}

export function setPhase(n) {
  const d = g.dragon;
  if (n <= 1 || d.phase === n) return d.phase;
  if (d.kit) {
    if (d.debug.setForm) d.debug.setForm(n);
    else {
      d.enterPhase(n);
      d.phase = n;
    }
  } else d.enterPhase(n);
  tick(30);
  return d.phase;
}

let aim = null;
function stand(x, z, yaw) {
  const p = g.player;
  p.debug.teleport(x, z);
  if (Number.isFinite(yaw)) p.yaw = yaw;
  aim = { x: g.dragon.position.x, z: g.dragon.position.z };
}
/** The hero `dist` m off, `ang` round from where the boss looks. */
function place(dist, ang = 0) {
  const d = g.dragon, a = d.yaw + ang;
  stand(d.position.x + Math.sin(a) * dist, d.position.z + Math.cos(a) * dist, a + PI);
}
const busy = (d) => (d.kit ? d.mode !== 'foot' || !!d.brain.act : d.h ? !!d.move || d.broken : !!d.brain?.action);
const gone = (d) => ['dying', 'dead'].includes(d.kit ? d.mode : d.state);

/** Both on their marks: he on the arena's middle line looking down +Z, the hero in front of him. */
function home(dist, ang = 0) {
  const d = g.dragon;
  d.debug.setAI(false);
  g.input.releaseVirtual?.();
  for (let i = 0; i < 240 && busy(d) && !gone(d); i++) tick();
  d.position.set(0, d.kit || d.h ? 0 : d.position.y, -dist / 2);
  d.yaw = 0;
  if (d.h) {
    d.h.show?.(0, -dist / 2, 0);
    d._v0 = 0; // (he stands)
  }
  for (let i = 0; i < 45; i++) {
    if (d.kit) {
      d.position.x = 0;
      d.position.z = -dist / 2;
      d.yaw = 0;
    }
    const a = ang;
    stand(d.position.x + Math.sin(a) * dist, d.position.z + Math.cos(a) * dist, a + PI);
    g.player.debug.heal?.();
    tick();
  }
  g.cameraRig?.snap?.(g.player.position);
}

const beatsOf = (d) => d.brain?.act?.beats?.map((b) => {
  const at = (u) => (typeof b.at === 'function' ? b.at(u) : b.start + (b.impact - b.start) * u);
  return { start: b.start, impact: b.impact, end: b.end, feint: !!b.feint, draw: !!b.def?.draw, tell: b.def?.tell ?? null, dash: b.def?.dash ? [at(b.def.dash.from ?? 0), at(b.def.dash.to ?? 1) + 0.12] : null };
}) ?? null;

/** What a take plays. start() → false when refused; alive(i) while it runs; hero(i) moves the hero; `kind` for the audit. */
function drive(o) {
  const d = g.dragon, K = d.kit, n = o.name;
  const still = () => {};
  if (o.kind === 'move') {
    if (K) {
      const m = K.MOVES[n];
      if (m.transition) return { kind: 'move', start: () => d.brain.forcePhase(m.phase) !== false && !!d.brain.act, alive: () => !!d.brain.act, clock: () => d.brain.act?.t, hero: still };
      let act = null;
      // (a move that needs a piece of the arena, an orb in the air or the hero in the right place: its stage puts it there first)
      const st = STAGE[n];
      return { kind: 'move', dist: st?.dist, start: () => { st?.before?.({ g, d, tick, stand, phase: o.phase }); const ok = d.debug.trigger(n) !== false && d.brain.act?.name === n; act = d.brain.act; return ok; }, alive: () => d.brain.act === act && !!act, clock: () => d.brain.act?.t, hero: still };
    }
    return { kind: 'move', start: () => d.debug.trigger(n) !== false, alive: (i) => i < 6 || busy(d), clock: () => null, hero: still };
  }
  const ai = (on) => d.debug.setAI(on);
  const calm = () => { // (his footwork and no attack: training.js APPROACH)
    const b = d.brain;
    if (K && b) {
      b.gapT = 99;
      if (b.counter) b.counter.pending = false;
    } else if (d.h) d._strikeT = d._thinkT = 9;
    else b.idleTimer = Math.max(fin(b.idleTimer), 1);
  };
  // where the hero walks round him: a man's marks, and wider ones for the two big ones, or he goes through their feet (the practice's: ROUND)
  const W = K ? { far: 9, r: 3.4, turn: 1.5, run: 6, from: 8, by: 1.1, back: 3, crowd: 4, near: 0.95 }
    : d.h ? { far: 16, r: 5, turn: 1, run: 10, from: 14, by: 2.8, back: 4.5, crowd: 6.5, near: 2 } : { far: 16, r: 8, turn: 0.64, run: 10, from: 14, by: 4.4, back: 8, crowd: 9, near: 4 };
  const S = {
    stand: { secs: 2.6, start: () => true },
    // he comes in from afar, and goes round
    approach: { secs: 4, dist: W.far, start: () => ai(true) ?? true, each: calm },
    // the hero circles him close
    circle: { secs: 4, dist: W.r, start: () => ai(true) ?? true, each: calm, hero: (i) => orbit(W.r, i * DT * W.turn) },
    // the hero runs: he follows at a run, then the hero stops
    chase: { secs: 3.4, dist: W.run, start: () => ai(true) ?? true, each: calm, hero: (i) => { if (i < 110) stand(0, W.run / 2 + i * DT * 5.4, 0); else if (i === 110) aim = null; } },
    // the hero runs at him and past
    pass: { secs: 3, dist: W.from, start: () => ai(true) ?? true, each: calm, hero: (i) => stand(W.by, W.from / 2 - i * DT * 6.4, PI) },
    // the hero is behind him all at once
    behind: { secs: 2.4, dist: W.back, start: () => { ai(true); stand(0.2, d.position.z - W.back, 0); return true; }, each: calm },
    // the hero walks into him
    crowd: { secs: 2.6, dist: W.crowd, start: () => ai(true) ?? true, each: calm, hero: (i) => stand(0, d.position.z + Math.max(W.near, W.crowd - i * DT * 2.6), PI) },
    stagger: { react: true, start: () => (d.debug.stagger(), true) },
    break: { react: true, max: 8, start: () => (d.debug.postureBreak(), true) },
    death: { death: true, secs: 4.4, start: () => (d.debug.kill(), true) },
    intro: { secs: 6, start: () => { d.debug.reset(); tick(6); d.debug.wake(); return true; } },
    // the clinch, held 2.4 s and lost; the execution, out of a broken posture
    lock: { react: true, max: 5, dist: 1.7, start: () => d.brain.startLock?.() !== false, each: (i) => { if (i === 144) d.onLockEnd?.(false); } },
    executed: { react: true, max: 5, dist: 1.6, start: () => { d.debug.postureBreak(); tick(70); return d.onExecute({ damage: 1 }) !== false; } },
    // a deathblow that takes him flat on his back into his next form, and the rise (Xin Yi's)
    fall: { react: true, max: 9, dist: 1.6, start: () => { if (!d.debug.fallAndRise) return false; d.debug.postureBreak(); tick(70); return d.debug.fallAndRise() !== false; } },
    phase2: { react: true, max: 9, start: () => d.debug.phase2() !== false },
    phase3: { react: true, max: 9, start: () => d.debug.phase3() !== false },
  }[n];
  if (K && HITS[n]) return { kind: 'foot', dist: 1.9, start: () => struck(HITS[n]), alive: (i) => i < (HITS[n].heavy ? 72 : 54), clock: () => null, hero: still };
  if (S) return {
    kind: S.death ? 'death' : S.react ? 'react' : n === 'stand' ? 'stand' : 'foot', dist: S.dist, start: S.start,
    alive: (i) => (S.react ? i < 20 || (i < (S.max ?? 5) * 60 && busy(d)) : i < S.secs * 60), clock: () => null, each: S.each, hero: S.hero ?? still, tail: S.react ? 24 : 0,
  };
  if (K && d.brain.C?.[n]) return { kind: 'react', dist: 1.9, start: () => { const ok = d.brain.startReact(n) !== false; d.jolt = Math.max(d.jolt ?? 0, JAR[n] ?? 0); return ok; }, alive: (i) => i < 6 || (i < 300 && d.mode === 'react'), clock: () => null, hero: still, tail: 24 };
  throw new Error('no take ' + n);
}
const orbit = (r, a) => stand(g.dragon.position.x + Math.sin(a) * r, g.dragon.position.z + Math.cos(a) * r, a + PI);
// a landed cut: how high on him (model m), from where round him (rad off his front), how far to his left it lands; the jolt his
// guard takes with a blow it turns (duelist.js _guardClash, onClashed, onParried)
const HITS = {
  hitLight: { h: 1.25 }, hitHead: { h: 1.62, part: 'head' }, hitLeg: { h: 0.4, part: 'leg', x: 0.12 }, hitSide: { h: 1.25, from: PI / 2, x: 0.16 }, hitBack: { h: 1.25, from: PI },
  hitHeavy: { h: 1.2, heavy: true }, hitHeavySide: { h: 1.2, heavy: true, from: -PI / 2, x: -0.16 },
};
const JAR = { ward: 0.2, wardR: 0.2, wardHigh: 0.2, deflect: 0.2, clash: 0.7, recoil: 0.6, reeling: 0.75 };
function struck(q) {
  const d = g.dragon, S = d.drawScale ?? 1, a = d.yaw + (q.from ?? 0), dx = -Math.sin(a), dz = -Math.cos(a);
  const c = Math.cos(d.yaw), s = Math.sin(d.yaw), x = (q.x ?? 0.04) * S, z = Math.cos(q.from ?? 0) * 0.12 * S;
  // (`swing`: a cut of his chain, the only hits his body answers; duelist.js takeHit)
  d.takeHit({ damage: 1, part: q.part ?? 'body', point: { x: d.position.x + x * c + z * s, y: d.position.y + q.h * S, z: d.position.z + z * c - x * s }, dir: { x: dx, z: dz }, cut: { x: dx * 0.5 + dz * 0.85, z: dz * 0.5 - dx * 0.85 }, heavy: !!q.heavy, exact: true, swing: true });
  return true;
}

// ---------------------------------------------------------------- the soles
/** How far a foot was pulled along the floor between two frames: the least any of its points that were on the floor in both
 *  moved (a foot that rolls or pivots has one that stays). -1: none was. */
function pulled(S, B, y = 0.022) {
  if (!S?.pts || !B?.pts || S.pts.length !== B.pts.length) return -1;
  let m = 1e9;
  for (let i = 0; i < S.pts.length; i += 3) if (S.pts[i + 1] < y && B.pts[i + 1] < y) {
    const d = Math.hypot(S.pts[i] - B.pts[i], S.pts[i + 2] - B.pts[i + 2]);
    if (d < m) m = d;
  }
  return m < 1e8 ? m : -1;
}
/** Per foot, off the drawn mesh: how deep under the floor, how long none stands though he is not in the air, how far the
 *  standing foot is pulled along the floor (skate: summed; skateMax: the worst frame, m/s), and how many frames it goes. */
function solesOf(F) {
  const r = { under: 0, underAt: 0, underK: '', skate: 0, skateF: 0, skateMax: 0, skateAt: 0, skateK: '', float: 0, floatAt: 0 };
  let air = 0;
  for (let i = 0; i < F.length; i++) {
    const f = F[i], b = F[i - 1];
    if (f.ph !== 'take' || !f.soles) continue;
    const ids = Object.keys(f.soles);
    let low = 9, stood = 9, who = '';
    for (const s of ids) {
      const S = f.soles[s];
      if (!S?.low) continue;
      low = Math.min(low, S.low[1]);
      if (-S.low[1] > r.under) { r.under = -S.low[1]; r.underAt = f.t; r.underK = s; }
      if (!b || b.ph !== 'take' || f.fast || b.fast || f.dt < 0.5 * DT || f.root.distanceTo(b.root) > 0.5) continue;
      const m = pulled(S, b.soles?.[s]);
      if (m < 0) continue;
      r.skate += m;
      if (m < stood) { stood = m; who = s; }
    }
    // (one foot of the two may slide while the other holds him: the frame is a slide when neither holds)
    if (stood < 9 && stood > 0.006) r.skateF++;
    if (stood < 9 && stood / f.dt > r.skateMax) { r.skateMax = stood / f.dt; r.skateAt = f.t; r.skateK = who; }
    if (low < 9 && low > 0.035 && f.root.y < 0.02 && !f.fast) {
      air += f.dt;
      if (air > r.float) { r.float = air; r.floatAt = f.t; }
    } else air = 0;
  }
  for (const k in r) if (typeof r[k] === 'number') r[k] = +r[k].toFixed(3);
  return r;
}

const V = () => new T.Vector3();
/** One measured frame of a human: the audit's sample off the upright drawn body, and the soles. */
function measure(d, ph, clock, soles) {
  const L = d.lean, on = L?.on;
  if (L) L.on = false;
  d.rig.root.updateMatrixWorld(true);
  const s = A.sample(d);
  const R = d.rig;
  s.turn = { hip: wrap(facing(R.pelvis) - d.yaw), chest: wrap(facing(R.chest) - d.yaw), head: wrap(facing(R.head) - d.yaw) };
  if (L) L.on = on;
  d.rig.root.updateMatrixWorld(true);
  s.dt = g.dt ?? DT;
  s.ph = ph;
  s.t = clock;
  s.fast = Math.hypot(d.pilot?.groundVel?.x ?? 0, d.pilot?.groundVel?.z ?? 0) > 6 || d.position.y > 0.03;
  s.root = V().copy(d.position);
  s.yaw = d.yaw;
  s.soles = soles;
  return s;
}

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** How the parts of him turn against each other over a take (deg, peak to peak off his heading): the hips, the chest, the
 *  head; `counter`: how far the chest turns against the hips. A walk that goes as one block has the first three alike. */
function walkOf(F) {
  const T0 = F.filter((f) => f.ph === 'take' && f.turn), r = {};
  if (T0.length < 20) return r;
  const span = (fn) => { let a = 1e9, b = -1e9; for (const f of T0) { const v = fn(f.turn); a = Math.min(a, v); b = Math.max(b, v); } return +(((b - a) * 180) / PI).toFixed(1); };
  r.hipSwing = span((t) => t.hip);
  r.chestSwing = span((t) => t.chest);
  r.headSwing = span((t) => t.head);
  r.counter = span((t) => wrap(t.chest - t.hip));
  return r;
}
const facing = (o) => Math.atan2(o.matrixWorld.elements[8], o.matrixWorld.elements[10]);

/** One of a creature or a machine: only its feet (its joints have audits of their own). */
function creature(d, ph, clock, soles) {
  return { dt: g.dt ?? DT, ph, t: clock, fast: d.position.y > 0.05 || (d.h ? d.h.alt > 0.05 || d.h.mode !== 'robot' : d.state === 'airborne'), root: V().copy(d.position), yaw: d.yaw, soles };
}

/**
 * Play one take. o: { kind: 'move' | 'state', name, phase, dist, ang, views, ascii, every, from, to, tile: [w, h], half,
 * cols, out, measure, ghost, trace }. Returns { frames, beats, row, files }.
 */
export async function take(o) {
  const d = g.dragon, D = drive(o), K = d.kit, fam = family(), scale = d.drawScale ?? 1;
  const mv = K?.MOVES?.[o.name], band = mv?.band ?? [0, 4];
  const dist = o.dist ?? D.dist ?? (K ? clamp((band[0] + Math.min(band[1], 8)) / 2, 2, 6) : fam === 'machine' ? 7 : 9);
  if (o.phase) setPhase(o.phase);
  home(dist, o.ang ?? 0);
  const views = (o.views ?? ['front', 'right']).filter((v) => VIEWS[v]);
  const [tw, th] = o.tile ?? [170, 200];
  const half = o.half ?? (fam === 'human' ? 1.3 * scale : fam === 'machine' ? 4.4 : 5.6);
  const mid = o.mid ?? (fam === 'human' ? 1.08 * scale : fam === 'machine' ? 3.1 : 2.6);
  const cam = views.length || o.measure ? createViews(g, { width: tw, height: th, ghost: !!o.ghost, bare: !!o.bare }) : null;
  const F = [], shots = [], yaw0 = d.yaw;
  let ph = 'pre', n = 0, beats = null, err = null;
  const clock = () => D.clock?.() ?? n * DT;
  const take = !!(views.length || o.ascii);
  const wanted = () => ph !== 'pre' && take && n >= (o.from ?? 0) && n <= (o.to ?? 1e9) && (n - (o.from ?? 0)) % (o.every ?? 3) === 0;
  const pv = V();
  onFrame = () => {
    try {
      const c = cam?.collect();
      if (o.measure && c) F.push(A ? measure(d, ph, clock(), cam.soles) : creature(d, ph, clock(), cam.soles));
      if (!wanted()) return;
      const shot = { n, t: clock(), ph, tiles: {}, act: d.brain?.act?.name ?? d.brain?.react?.kind ?? d.brain?.action?.name ?? d.mode ?? d.state };
      const lean = leanOf(d);
      const hip = d.rig?.pelvis ?? d.h?.J?.hips ?? null;
      if (fam === 'wyrm') pv.copy(d.rig.pt.hips).lerp(d.rig.pt.chest, 0.6);
      else if (hip) pv.setFromMatrixPosition(hip.matrixWorld);
      else pv.copy(d.position);
      const px = pv.x + lean[0] * pv.y, pz = pv.z + lean[1] * pv.y;
      const cy = mid + Math.max(0, pv.y - (fam === 'human' ? 1.3 * scale : mid * 1.5));
      for (const v of views) {
        const [y, p] = VIEWS[v];
        const cv = cam.draw(viewFor({ center: [px, p > 1 ? 0 : cy, pz], yaw: yaw0 + y, pitch: p, half, aspect: tw / th, lean }));
        const c2 = new OffscreenCanvas(tw, th);
        c2.getContext('2d').drawImage(cv, 0, 0);
        shot.tiles[v] = c2;
      }
      shot.want = !!o.ascii;
      const up = pv.y * 0.92; // (where the leaning body's middle is on the screen)
      shot.at = [pv.x, up, pv.z];
      shots.push(shot);
    } catch (e) {
      err ??= e;
    }
  };
  const grab = () => { // (the game's own picture, after its frame)
    const s = shots[shots.length - 1];
    if (!s?.want) return;
    s.want = false;
    const src = g.renderer.domElement, v = pv.set(...s.at).project(g.camera);
    const side = o.crop ?? (fam === 'human' ? 190 : 420);
    const cx = clamp((v.x * 0.5 + 0.5) * src.width, side / 2, src.width - side / 2), cy = clamp((0.5 - v.y * 0.5) * src.height, side / 2, src.height - side / 2);
    const c2 = new OffscreenCanvas(tw, th), x = c2.getContext('2d');
    x.imageSmoothingEnabled = side > tw * 1.4;
    x.drawImage(src, cx - side / 2, cy - (side * th) / tw / 2, side, (side * th) / tw, 0, 0, tw, th);
    s.tiles.game = c2;
  };
  let ok = true;
  const hid = g.player.object3d?.visible;
  try {
    lit = !!o.ascii;
    if (!o.hero && g.player.object3d) g.player.object3d.visible = false; // (he stands in front of the lens)
    if (o.measure) for (let i = 0; i < 8; i++) tick();
    ok = D.start() !== false;
    if (ok) {
      ph = 'take';
      const max = (o.secs ?? 16) * 60;
      for (; n < max; n++) {
        D.hero(n);
        D.each?.(n);
        g.player.debug.heal?.();
        tick();
        grab();
        beats ??= beatsOf(d);
        if (!D.alive(n)) break;
        if (n >= (o.to ?? 1e9)) break;
      }
      ph = 'post';
      const tail = o.tail ?? D.tail ?? 24;
      for (let i = 0; i < tail; i++) {
        n++;
        g.player.debug.heal?.();
        tick();
        grab();
      }
    }
  } finally {
    onFrame = null;
    lit = false;
    if (g.player.object3d) g.player.object3d.visible = hid ?? true;
    d.debug.setAI(false);
    cam?.dispose();
  }
  if (err) throw err;
  const res = { ok, name: o.name, phase: d.phase, frames: n, dist, beats, files: [] };
  if (ok && o.measure && F.length) {
    res.row = { label: `${o.name}${o.phase ? ' P' + o.phase : ''}`, ...(A ? A.reduce(F, beats, D.kind) : { frames: F.length, flags: [], hard: [] }), ...solesOf(F), ...(A ? walkOf(F) : null) };
    if (o.trace) res.trace = F.filter((f) => f.ph !== 'pre').map((f) => ({ t: +f.t.toFixed(3), dt: +f.dt.toFixed(4), root: f.root.toArray().map((x) => +x.toFixed(3)), yaw: +f.yaw.toFixed(3), J: f.J, soles: Object.fromEntries(Object.entries(f.soles).map(([k, v]) => [k, { low: v.low, heel: v.heel, toe: v.toe }])), B: Object.fromEntries(Object.entries(f.B).filter(([, v]) => v).map(([k, v]) => [k, v.toArray().map((x) => +x.toFixed(3))])) }));
  }
  if (shots.length) res.files = await sheets(o, shots, beats, [...views, ...(o.ascii ? ['game'] : [])], [tw, th], dist);
  return res;
}
void CH;

// ---------------------------------------------------------------- the sheets
async function sheets(o, shots, beats, rows, [tw, th], dist) {
  const cols = o.cols ?? 8, strips = o.strips ?? 2, per = cols * strips;
  // (at most `sheets` sheets: a long take is thinned evenly, keeping the frames nearest each contact)
  const cap = per * (o.sheets ?? 2);
  let pick = shots;
  if (shots.length > cap) {
    const keep = new Set();
    for (const b of beats ?? []) {
      let best = 0;
      shots.forEach((s, i) => { if (Math.abs(s.t - b.impact) < Math.abs(shots[best].t - b.impact)) best = i; });
      keep.add(best);
    }
    for (let i = 0; keep.size < cap && i < cap; i++) keep.add(Math.round((i * (shots.length - 1)) / (cap - 1)));
    pick = [...keep].sort((a, b) => a - b).slice(0, cap).map((i) => shots[i]);
  }
  const files = [];
  const head = 20, lab = 14;
  for (let k = 0; k * per < pick.length; k++) {
    const part = pick.slice(k * per, (k + 1) * per), ns = Math.ceil(part.length / cols);
    const W = cols * tw, H = head + ns * (lab + rows.length * th);
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const x = c.getContext('2d');
    x.fillStyle = '#07090c';
    x.fillRect(0, 0, W, H);
    x.font = 'bold 13px monospace';
    x.fillStyle = '#fff';
    const d = g.dragon;
    x.fillText(`${d.name ?? ''} · ${o.label ?? o.name}${o.phase ? ' · phase ' + o.phase : ''} · hero at ${dist.toFixed(1)} m · rows: ${rows.join(', ')}${k ? ` · part ${k + 1}` : ''}${o.tag ? ' · ' + o.tag : ''}`, 6, 14);
    part.forEach((s, i) => {
      const cx = (i % cols) * tw, cy = head + Math.floor(i / cols) * (lab + rows.length * th);
      const hit = beats?.find((b) => !b.feint && Math.abs(s.t - b.impact) <= ((o.every ?? 3) * DT) / 2 + 1e-6);
      const wind = beats?.find((b) => s.t >= b.start && s.t < b.impact);
      x.fillStyle = hit ? '#ff6a5a' : wind ? '#8fc4ff' : '#9aa3ad';
      x.font = '11px monospace';
      x.fillText(`f${s.n} ${s.t.toFixed(2)}s ${s.ph === 'post' ? 'after' : hit ? 'CONTACT' : wind ? 'wind' + (wind.feint ? ' feint' : '') : ''}`, cx + 3, cy + 11);
      rows.forEach((r, j) => {
        const t = s.tiles[r];
        if (t) x.drawImage(t, cx, cy + lab + j * th);
      });
      x.strokeStyle = hit ? '#ff4b3a' : '#1f262e';
      x.strokeRect(cx + 0.5, cy + lab + 0.5, tw - 1, rows.length * th - 1);
    });
    const file = `${o.out}${pick.length > per ? '-' + (k + 1) : ''}.jpg`;
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.86));
    await fetch(`/__moves/save?f=${encodeURIComponent(file)}`, { method: 'POST', body: blob });
    files.push(file);
  }
  return files;
}
export const save = (file, text) => fetch(`/__moves/save?f=${encodeURIComponent(file)}`, { method: 'POST', body: text }).then((r) => r.text());
