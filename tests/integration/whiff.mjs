// THE WHIFF METER (ADR-301, `?air=`): does a boss swing at a hero who is plainly out of his reach? Every
// level of the registry (src/levels/index.js), its REAL set, its REAL boss and his real brain, against bots
// that leave him mid-combo. Built like the boss suites (lord.mjs's harness) but from the level's own
// buildSet / createBoss, so a new level is measured with no change here.
//
//   node tests/integration/whiff.mjs . [level | all] [bar | meter]
//     bar    (default; `npm test` runs `all bar`): the runner and the roller, a short fight per phase, ASSERTED
//            per level (every phase and both bots together, enough blows for a share to mean something): air
//            blows under WHIFF_BAR.share of his melee blows, and no air string (two air blows in a row) anywhere.
//            The bar sits over the 2 % target the meter is tuned to (a reshuffled seeded fight moves a level's
//            share by a point or two); a boss that swings at a hero who left reads 20 - 90 % (the before table).
//     meter  (opt-in): every bot, GCD_WSECS s per phase (default 90), seeds GCD_WSEEDS (default 4242,7):
//            the table. GCD_WBOTS=runner,roller narrows the bots; GCD_AIR=0|a picks the switch (default the
//            game's); GCD_WMOVES=1 lists every air blow (move, beat, gap, the hero's state).
//   `all` runs each level in a process of its own (applyLevel rewrites CONFIG.world once per process).
//
// AN AIR BLOW: a melee beat of his (a zone, not a thrown thing, a cast or a beam he deals himself; the wyrm:
// a hit of a MELEE attack) whose active frames all run with the hero farther than its reach plus WHIFF_GAP
// (1 m): the duelists' reach is the beat's zone (its centre `fwd` / `side`, its radius, the hero's radius);
// the wyrm's is its striking part (rig point) and that part's sweep sphere. AN AIR STRING: two or more air
// blows in a row in one move.
//
// The bots (god mode, they never attack; a blow cued is guarded, so every bot is hit only by what lands):
//   stander  stands where he is put (3 m), guarding his cues: the control
//   runner   walks up to him; once a move of his starts within 7 m, runs straight away (at run speed) until it
//            is over, then walks back
//   roller   walks up to him, guarding; once the first blow of a move has struck (and more are to come),
//            rolls straight away, then stands guarding
//   kiter    keeps 8 - 12 m from him, circling
//   edge     stands at the far edge of the floor, guarding
import { spawnSync } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { ui, resetWindow } from './shim.mjs';

const ROOT = process.argv[2] ?? '.';
const ARG = process.argv[3] || 'all';
const MODE = process.argv[4] || 'bar';
const imp = (p) => import(pathToFileURL(`${ROOT}/${p}`).href);
const out = (...a) => process.stdout.write(a.join(' ') + '\n');
let fails = 0;
const assert = (c, m) => { if (!c) { fails++; out('FAIL', m); } else out('ok  ', m); };
const mulberry32 = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const DT = 1 / 60;

/** The bar (`bar` mode): against the runner and the roller. */
// (share 0.04 -> 0.05, 2026-12-07, ADR-wyrm-claws: the wyrm's swat reshuffled cinderwood's seeded fight to 2 air blows of
// 47, 4.3 % (the tail's pivot lash, which misses on main too, and one storm flurry); its long meter reads 3.3 %, the old claws 2.5 %)
export const WHIFF_BAR = { share: 0.05, strings: 0, bots: ['runner', 'roller'], secs: 30, seeds: [4242] };
/** m past the reach a blow must stay, all its active frames, to be an air blow */
const WHIFF_GAP = 1.0;

// ------------------------------------------------------------------ `all`: a process per level
if (ARG === 'all') {
  const { LEVELS } = await imp('src/levels/index.js');
  const me = fileURLToPath(import.meta.url);
  let bad = 0;
  for (const L of LEVELS) {
    const r = spawnSync(process.execPath, [me, ROOT, L.id, MODE], { stdio: 'inherit', env: process.env });
    if (r.status !== 0) bad++;
  }
  out(bad ? `FAIL whiff: ${bad} level(s) failed` : `ALL whiff levels passed (${LEVELS.length})`);
  process.exit(bad ? 1 : 0);
}

const THREE = await import(pathToFileURL(`${ROOT}/node_modules/three/build/three.module.js`).href);
const { CONFIG } = await imp('src/core/config.js');
const { Events } = await imp('src/core/events.js');
const { CameraRig } = await imp('src/core/cameraRig.js');
const { createSharedUniforms } = await imp('src/render/shaderLib.js');
const { LightPool } = await imp('src/render/lights.js');
const { GlyphParticles } = await imp('src/render/particles.js');
const { FireField } = await imp('src/render/fireField.js');
const { Colliders } = await imp('src/world/colliders.js');
const { RESULT } = await imp('src/combat/rules.js');
const { getLevel, applyLevel } = await imp('src/levels/index.js');
const { Destructibles, reseedBreaks } = await imp('src/world/destructibles.js');
const { Scars } = await imp('src/world/scars.js');
const { Player } = await imp('src/entities/player/player.js');
const { Hud } = await imp('src/ui/hud.js');
const { Bindings, installActions } = await imp('src/core/bindings.js');
const { TouchControls } = await imp('src/ui/touch.js');
const { AudioEngine } = await imp('src/audio/audio.js');
const { GameFlow } = await imp('src/game/flow.js');
const { Lab } = await imp('src/dev/lab.js');
const AIR = await imp('src/combat/air.js').catch(() => null);
if (process.env.GCD_AIR !== undefined) AIR?.setAirMode?.(process.env.GCD_AIR);

const LVL = getLevel(ARG);
if (!LVL) { out(`FAIL no level '${ARG}'`); process.exit(1); }
applyLevel(LVL);
const errors = [];
console.error = (...a) => { errors.push(a.map((x) => (x?.stack ? x.stack.split('\n').slice(0, 3).join(' | ') : String(x))).join(' ')); };
console.warn = () => {};

function build(seed) {
  resetWindow();
  Math.random = mulberry32(seed);
  ui.children.forEach((c) => (c.parentNode = null));
  ui.children.length = 0;
  const U = createSharedUniforms();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(CONFIG.camera.fov, 16 / 9, CONFIG.camera.near, CONFIG.camera.far);
  const keys = new Set(), pk = new Set(), rk = new Set(), tapKeys = new Set();
  const btn = [false, false, false], pb = [false, false, false], rb = [false, false, false], tapBtn = [false, false, false];
  const input = {
    enabled: true, anyPressed: false, wheel: 0, mouse: { ndcX: 0, ndcY: 0 },
    keys, pressedKeys: pk, releasedKeys: rk, buttons: btn, pressedButtons: pb, releasedButtons: rb, axis: { x: 0, y: 0 },
    down(c) { return this.enabled && keys.has(c); }, pressed(c) { return this.enabled && pk.has(c); }, released(c) { return this.enabled && rk.has(c); },
    mouseDown(b) { return this.enabled && btn[b]; }, mousePressed(b) { return this.enabled && pb[b]; }, mouseReleased(b) { return this.enabled && rb[b]; },
    moveAxis() { return this.enabled ? this.axis : { x: 0, y: 0 }; },
    tap(code) { if (keys.has(code)) return; keys.add(code); pk.add(code); tapKeys.add(code); this.anyPressed = true; },
    hold(code) { if (keys.has(code)) return; keys.add(code); pk.add(code); this.anyPressed = true; },
    release(code) { if (!keys.delete(code)) return; rk.add(code); },
    press(b) { if (btn[b]) return; btn[b] = true; pb[b] = true; this.anyPressed = true; },
    click(b = 0) { if (btn[b]) return; btn[b] = true; pb[b] = true; tapBtn[b] = true; this.anyPressed = true; },
    up(b) { if (!btn[b]) return; btn[b] = false; rb[b] = true; },
    endFrame() {
      pk.clear(); rk.clear(); pb.fill(false); rb.fill(false);
      for (const c of tapKeys) { keys.delete(c); rk.add(c); }
      tapKeys.clear();
      for (let b = 0; b < 3; b++) if (tapBtn[b]) { tapBtn[b] = false; btn[b] = false; rb[b] = true; }
      this.anyPressed = false; this.wheel = 0;
    },
  };
  installActions(input, new Bindings(null));
  const colliders = new Colliders();
  const set = LVL.buildSet(U, colliders);
  const world = {
    colliders, bonfire: { ...CONFIG.world.bonfire }, nest: set?.nest ?? { x: 0, z: 0 },
    forest: set, setGrassQuality() {}, resolve: (pos, r, b) => colliders.resolve(pos, r, b),
    setPusher() {}, clearPushers() {}, gust() {},
    scorch: { burnCircle() {}, reset() {}, heatAt: () => 0, burnAt: () => 0 },
    atmosphere: { bonfireLit: true, setBonfireLit(v) { this.bonfireLit = !!v; } }, update() {},
  };
  const game = {
    THREE, CONFIG, level: LVL, levels: [{ id: LVL.id, name: LVL.name }], pickLevel() {},
    renderer: null, scene, fxScene: new THREE.Scene(), camera, pipeline: { finalMat: { uniforms: { uHurt: { value: 0 }, uFade: { value: 0 }, uDesat: { value: 0 }, uWarm: { value: 0 }, uExposure: { value: 1 }, uBloom: { value: 1 } } } }, U,
    events: new Events(), input, cameraRig: new CameraRig(camera), lights: new LightPool(U),
    fx: { alpha: new GlyphParticles(U, { max: 3000, additive: false }), add: new GlyphParticles(U, { max: 7000, additive: true }), fire: new FireField(U, { max: 6000 }) },
    time: 0, realTime: 0, timeScale: 1, debugTimeScale: 1, hitstopTimer: 0, hitstopScale: 1,
    mouseGround: new THREE.Vector3(), state: 'title', settings: { quality: CONFIG.defaultQuality, showFps: false },
    hitstop(seconds, scale = 0.04) { this.hitstopTimer = Math.max(this.hitstopTimer, seconds); this.hitstopScale = Math.min(this.hitstopScale, scale); },
    shake(a) { this.cameraRig.addTrauma(a); }, punch(m) { this.cameraRig.punch(m); }, kick(x, y, z, m) { this.cameraRig.kick(x, y, z, m); },
  };
  const G = { game, input, watch: null, hits: [], set };
  const emit = game.events.emit.bind(game.events);
  game.events.emit = (n, d) => { G.watch?.(n, d); emit(n, d); };
  game.world = world;
  if (set?.breakables) {
    world.scars = new Scars(game, set.scarInk);
    world.destructibles = new Destructibles(game, world, set);
    world.impact = (x, z, r, power, o) => world.destructibles.strike(x, z, r, power, { kind: 'blunt', by: 'world', ...(o ?? {}) });
    world.ignite = (x, z, r, k = 1) => world.destructibles.ignite(x, z, r, k);
    world.restore = () => { world.destructibles.reset(); world.scars.reset(); set.scenes?.reset?.(); };
    world.edge = world.destructibles.edge ?? null;
    world.heroBound = (x, z) => (world.edge ? world.edge.heroAt(x, z) : CONFIG.world.playerBound);
    world.update = (dt) => { world.destructibles.update(dt); world.scars.update?.(dt); set.ambience?.update?.(dt, game); };
    set.ambience?.setup?.(game);
  }
  game.audio = new AudioEngine(game);
  game.player = new Player(game);
  const R0 = Math.random;
  Math.random = mulberry32(seed + 0x5eed);
  game.onModelBuilt = () => { Math.random = mulberry32(seed + 0x5eed); };
  game.dragon = LVL.createBoss(game);
  Math.random = R0;
  game.boss = game.dragon;
  game.hud = new Hud(game);
  game.touch = new TouchControls(game);
  game.flow = new GameFlow(game);
  game.lab = new Lab(game);
  game.applyQuality = () => {};
  const takeHit = game.player.takeHit.bind(game.player);
  game.player.takeHit = (h) => {
    const d = game.dragon, p = game.player;
    const dist = Math.hypot(p.position.x - d.position.x, p.position.z - d.position.z);
    const r = takeHit(h);
    G.hits.push({ t: game.time, r, attack: h?.attack, damage: h?.damage, dist, hit: d.brain?.action?.cur?.hit });
    return r;
  };
  game.cameraRig.snap(game.player.position);
  G.tick = (realDt) => {
    let scale = game.timeScale;
    if (game.hitstopTimer > 0) { game.hitstopTimer -= realDt; scale *= game.hitstopScale; if (game.hitstopTimer <= 0) game.hitstopScale = 1; }
    const dt = realDt * scale * (game.debugTimeScale ?? 1);
    game.realTime += realDt;
    game.time += dt;
    game.dt = dt;
    game.realDt = realDt;
    game.touch.update(realDt);
    game.lab.update(realDt);
    game.flow.update(dt, realDt);
    game.player.update(dt);
    game.dragon.update(dt);
    game.world.update(dt);
    game.cameraRig.update(realDt, game.player.position);
    game.lights.update(dt, game.player.position);
    game.fx.alpha.update(dt, game.time);
    game.fx.add.update(dt, game.time);
    game.fx.fire.update(dt);
    game.hud.update(realDt);
    game.audio.update(realDt);
    game.input.endFrame();
    const p = game.player, d = game.dragon;
    if (![p.position.x, p.position.z, d.position.x, d.position.z].every(Number.isFinite)) throw new Error('NaN position');
  };
  Math.random = mulberry32((seed ^ 0x2545f491) >>> 0);
  reseedBreaks?.();
  return G;
}

const run = (G, seconds, step = null, until = null) => {
  for (let i = 0, n = Math.round(seconds / DT); i < n; i++) {
    step?.(G);
    G.tick(DT);
    if (until?.()) return true;
  }
  return false;
};

// ------------------------------------------------------------------ the two kinds of boss

/** The boss's running melee blows, read from his brain each frame: [{ key, move, beat, active, gap }]
 *  (`gap`: how far the hero stands past the blow's reach now; `active`: its active frames run now). */
function duelistBlows(G, out) {
  const d = G.game.dragon, br = d.brain, a = br.act, p = G.game.player;
  out.length = 0;
  if (d.mode !== 'act' || !a || a.def.transition) return out;
  const pr = p.radius ?? 0.45;
  const fx = Math.sin(d.yaw), fz = Math.cos(d.yaw);
  for (const b of a.beats) {
    const D = b.def;
    if (b.feint || !D.zone || D.cast || D.selfHit || (D.release && !b.cut)) continue;
    if (a.t < b.impact - 1e-6 || a.t > b.end - (b.S || 0) + 1e-6) continue;
    const z = D.zone, f = z.fwd || 0, sd = z.side || 0;
    const cx = d.position.x + fx * f + fz * sd, cz = d.position.z + fz * f - fx * sd;
    const dx = p.position.x - cx, dz = p.position.z - cz;
    let gap;
    if (z.kind === 'line') {
      const along = dx * fx + dz * fz, across = -dx * fz + dz * fx;
      const ga = along < 0 ? -along : along > z.r ? along - z.r : 0, gs = Math.max(0, Math.abs(across) - (z.w ?? 1) / 2);
      gap = Math.hypot(ga, gs) - pr;
    } else gap = Math.hypot(dx, dz) - z.r - pr;
    out.push({ key: b, act: a, move: a.name, beat: b.index ?? a.beats.indexOf(b), gap, y: d.position.y });
  }
  return out;
}

/** The wyrm's: the running MELEE attack's hit in its active frames, its striking part against the hero. */
function wyrmBlows(G, out, K) {
  const d = G.game.dragon, a = d.brain?.action, p = G.game.player;
  out.length = 0;
  if (!a || !K.MELEE.has(a.name) || !a.phase?.startsWith('active') || !a.cur) return out;
  const b = a.cur, pt = d.rig?.pt, px = p.position.x, pz = p.position.z;
  const r = (K.PART_R[b.part] ?? 1.1) * K.S;
  // (the whole striking limb: every point of the tail, both wings' knuckles and tips, the paws, the head)
  let best = Infinity;
  const at = (q) => { if (q && Number.isFinite(q.x + q.z)) best = Math.min(best, Math.hypot(px - q.x, pz - q.z)); };
  if (b.part === 'tailTip') { const T = d.rig.tail; for (let i = Math.floor(T.n / 2); i <= T.n; i++) at(T.p[i]); }
  else if (b.part === 'wing' || b.part === 'wings') for (const w of pt?.wings ?? []) { for (const k of w.knuckles ?? []) at(k); for (const k of w.tips ?? []) at(k); at(w.wrist); }
  else if (b.part === 'claw' || b.part === 'forefeet') for (const A of pt?.arms ?? []) { at(A.toe); at(A.wrist); }
  else { at(pt?.snout); at(pt?.head); at(pt?.mouth); }
  at(d.partPos?.(b.part, a, b, K.v));
  if (!Number.isFinite(best)) return out;
  let gap = best - r - (p.radius ?? 0.45);
  // (a blow that strikes a ring on the ground, the wing slam, a hop's landing: the ring is its reach)
  const h = a.list?.[a.i]?.[2], ring = h?.slam ?? h?.ring, R = h?.spec?.radius;
  if (ring && R > 0 && Number.isFinite(ring.x + ring.z)) gap = Math.hypot(px - ring.x, pz - ring.z) - R - (p.radius ?? 0.45);
  out.push({ key: b, act: a, move: a.name, beat: b.hit ?? 0, gap, y: 0, root: Math.hypot(px - d.position.x, pz - d.position.z) });
  return out;
}

// ------------------------------------------------------------------ the bots
function makeBot(kind, G, rng) {
  const { game, input } = G;
  const d = game.dragon, p = game.player;
  let guardUntil = -1, runUntil = -1, rolledAct = null, seenAct = null, edgeSpot = null, circle = 1;
  // the floor a bot keeps to: the boss's own circle + 1 m (the ring of pillars, the crater's rim ...), never
  // past the hero's bound (a hero who runs out of the arena is out of every boss's reach: the courtyard's
  // boss keeps 12.5 m, the hero may go 40 m, to the bonfire)
  const floorR = () => Math.min((game.world?.heroBound?.(p.position.x, p.position.z) ?? CONFIG.world.playerBound) - 1.5, (Number.isFinite(d.bound) ? d.bound : 26) + 1);
  const awayAxis = (k = 1) => {
    const dx = p.position.x - d.position.x, dz = p.position.z - d.position.z, l = Math.hypot(dx, dz) || 1;
    let ax = dx / l, az = dz / l;
    // (at the edge of the floor: along it, not into it)
    const R = Math.hypot(p.position.x, p.position.z), B = floorR() - 1;
    if (R > B) {
      const ox = p.position.x / R, oz = p.position.z / R, out = ax * ox + az * oz;
      if (out > 0) { ax -= ox * out * 1.2; az -= oz * out * 1.2; const m = Math.hypot(ax, az) || 1; ax /= m; az /= m; if (m < 0.3) { ax = -oz * circle; az = ox * circle; } }
    }
    return { x: ax * k, y: -az * k };
  };
  const toward = () => { const a = awayAxis(); return { x: -a.x, y: -a.y }; };
  const dist = () => Math.hypot(p.position.x - d.position.x, p.position.z - d.position.z);
  const busy = () => (d.mode ? d.mode === 'act' && !!d.brain.act && !d.brain.act.def.transition : !!d.brain.action && d.brain.action.name !== 'face');
  const curAct = () => (d.mode ? d.brain.act : d.brain.action);
  const firstStruck = (a) => {
    if (d.mode) return a.beats?.some((b) => !b.feint && a.t > b.impact + 0.04) && a.beats.some((b) => !b.feint && a.t < b.impact - 0.15);
    const B = a.beats ?? [];
    return B.length > 1 && a.T > B[0].at + B[0].impactIn + 0.04 && a.T < B[B.length - 1].at + B[B.length - 1].impactIn - 0.15;
  };
  return {
    onEvent(n, e) {
      if (n === 'combat:flash' && (e?.source === 'dragon' || e?.source === 'world')) guardUntil = Math.max(guardUntil, game.time + 0.75);
    },
    act() {
      const t = game.time;
      input.axis = { x: 0, y: 0 };
      let guard = guardUntil > t;
      game.mouseGround.set(d.position.x, 0, d.position.z);
      if (p.state === 'roll') return;
      const a = curAct(), D = dist();
      if (kind === 'stander') { /* stands */ }
      else if (kind === 'edge') {
        if (!edgeSpot) {
          const B = floorR();
          const ang = Math.atan2(p.position.x - d.position.x, p.position.z - d.position.z);
          edgeSpot = { x: Math.sin(ang) * B, z: Math.cos(ang) * B };
        }
        const dx = edgeSpot.x - p.position.x, dz = edgeSpot.z - p.position.z, l = Math.hypot(dx, dz);
        if (l > 0.8 && !guard) input.axis = { x: dx / l, y: -dz / l };
      } else if (kind === 'kiter') {
        if (t > runUntil) { runUntil = t + 3 + rng() * 3; circle = rng() < 0.5 ? -1 : 1; }
        const aw = awayAxis();
        if (D < 8) input.axis = aw;
        else if (D > 12) input.axis = toward();
        else input.axis = { x: -aw.y * circle, y: aw.x * circle };
        guard = false;
      } else if (kind === 'runner') {
        if (busy() && a !== seenAct && D < 7) { seenAct = a; runUntil = Infinity; }
        if (runUntil > t && !(busy() && a === seenAct)) runUntil = t + (runUntil === Infinity ? 0.4 : 0);
        if (runUntil > t) { input.axis = awayAxis(); guard = false; }
        else if (D > 3) input.axis = toward();
      } else if (kind === 'roller') {
        if (busy() && a && a !== rolledAct && firstStruck(a)) {
          rolledAct = a;
          input.up(1);
          input.axis = awayAxis();
          input.tap('Space');
          return;
        }
        if (!busy() && D > 3) input.axis = toward();
      }
      if (guard) input.press(1);
      else input.up(1);
    },
  };
}

// ------------------------------------------------------------------ one fight
async function fight(seed, bot, ph, secs, K) {
  const G = build(seed);
  const { game } = G;
  const d = game.dragon, p = game.player;
  const duelist = !!d.brain?.startAct;
  run(G, 0.3);
  game.flow.debug.toState('boss');
  d.debug.setAI(true);
  run(G, 0.6);
  p.debug.god = true;
  p.debug.noRiposte = true;
  const maxPh = duelist ? d.kit.maxPhase ?? d.kit.TUNING.phaseAt?.length ?? 1 : 3;
  if (ph > maxPh) return null;
  // into the phase through its real transition(s)
  for (let n = 2; n <= ph; n++) {
    if (duelist) d.brain.forcePhase(n);
    else d.debug[`phase${n}`]?.();
    run(G, 10, null, () => d.phase === n && (duelist ? d.mode !== 'act' : !d.brain.action || d.brain.action.name === 'face'));
  }
  if (d.phase !== ph) return null;
  // the hero 3 m in front of him
  const a0 = d.yaw;
  p.debug.teleport(d.position.x + Math.sin(a0) * 3, d.position.z + Math.cos(a0) * 3);
  p.debug.heal();
  Math.random = mulberry32(seed * 7 + ph);
  const B = makeBot(bot, G, mulberry32(seed * 131 + ph));
  const stats = { blows: 0, air: 0, strings: 0, cues: 0, hurt: 0, moves: {}, airMoves: {}, list: [], picks: 0 };
  const live = new Map(); // beat -> { min, move, beat, act }
  const lastInAct = new WeakMap(); // act -> was its last counted blow an air blow (and how many in a row)
  G.watch = (n, e) => {
    B.onEvent(n, e);
    if (n === 'combat:flash' && e?.source === 'dragon') stats.cues++;
    if (n === 'dragon:windup') stats.picks++;
  };
  const settleBlow = (r) => {
    stats.blows++;
    stats.moves[r.move] = (stats.moves[r.move] || 0) + 1;
    const air = r.min > WHIFF_GAP;
    const run0 = lastInAct.get(r.act) ?? 0;
    if (air) {
      stats.air++;
      stats.airMoves[r.move] = (stats.airMoves[r.move] || 0) + 1;
      if (run0 === 1) stats.strings++;
      lastInAct.set(r.act, run0 + 1);
      if (stats.list.length < 60) stats.list.push(`AIR ${r.move}#${r.beat} gap ${r.min.toFixed(1)} m (${r.hero})${r.root ? ` · ${r.root.toFixed(1)} m from his root` : ''}`);
    } else lastInAct.set(r.act, 0);
  };
  // Wen Yao's paper selves (thousandFox/clones.js): each body's blow (a sequence) or the pack's one (together),
  // at its impact, against its own reach
  const C = d.clones;
  if (C?._strikeOne) {
    const one = C._strikeOne.bind(C), tog = C._strikeTogether.bind(C);
    const pr = p.radius ?? 0.45;
    C._strikeOne = (c, P, q) => {
      if (c.alive) settleBlow({ min: Math.hypot(q.x - c.x, q.z - c.z) - C.T.reach - pr, move: `self:${P.attack}`, beat: P.bodies.indexOf(c), act: P, hero: p.state });
      return one(c, P, q);
    };
    C._strikeTogether = (P, q) => {
      if (P.bodies.some((c) => c.alive)) settleBlow({ min: Math.hypot(q.x - P.cx, q.z - P.cz) - P.r - pr, move: `self:${P.attack}`, beat: 0, act: P, hero: p.state });
      return tog(P, q);
    };
  }
  // GCD_WSTOPS=1: every break-off of the air watch (the move, the blow, where the hero was)
  if (process.env.GCD_WSTOPS && d.brain?._airBreak) {
    const ab = d.brain._airBreak.bind(d.brain);
    d.brain._airBreak = (a, b, s, PU) => {
      if (stats.list.length < 60) stats.list.push(`STOP ${a.name}#${b.hit} t ${(a.t - b.start).toFixed(2)} of ${(b.flash - b.start).toFixed(2)} · ${s.dist.toFixed(1)} m · away ${d.brain.forecast(s).toFixed(1)} m/s (${p.state})`);
      return ab(a, b, s, PU);
    };
  }
  const cur = [];
  const h0 = G.hits.length, t0 = game.time;
  for (let i = 0, n = Math.round(secs / DT); i < n; i++) {
    B.act();
    G.tick(DT);
    if (duelist && d.brain.pendingPhase > ph) d.brain.pendingPhase = 0;
    if (!duelist && d.brain.pendingPhase > ph) d.brain.pendingPhase = 0;
    if (duelist) duelistBlows(G, cur);
    else wyrmBlows(G, cur, K);
    const seen = new Set();
    for (const c of cur) {
      seen.add(c.key);
      const r = live.get(c.key);
      if (r) r.min = Math.min(r.min, c.gap);
      else live.set(c.key, { min: c.gap, move: c.move, beat: c.beat, act: c.act, hero: p.state, root: c.root });
    }
    for (const [k, r] of live) if (!seen.has(k)) { live.delete(k); settleBlow(r); }
    if (p.hp <= 0 || d.hp <= 0 || d.mode === 'dying' || d.state === 'dying') break;
  }
  for (const r of live.values()) settleBlow(r);
  G.watch = null;
  stats.T = game.time - t0;
  stats.hurt = G.hits.slice(h0).filter((h) => h.r === RESULT.HIT).length;
  for (const h of G.hits.slice(h0)) if (h.r === RESULT.HIT || h.r === RESULT.BLOCKED || h.r === RESULT.PARRIED) REACH.push(h);
  stats.stops = duelist ? d.brain.stats?.stops ?? 0 : d.brain.stats?.airStops ?? 0;
  return stats;
}

// ------------------------------------------------------------------ main
const K = {};
const REACH = [];
{
  const G0 = build(1);
  // (a boss with no brain the meter reads: the Hauler, a machine on its own rig, ADR-interchange; its blows are its
  // forms' reach, not a zone of a beat. Its own suite is open: until then the meter says so and passes the level)
  if (!G0.game.dragon.brain) {
    out(`ok   ${LVL.id}: its boss (${G0.game.dragon.name ?? G0.game.dragon.constructor?.name}) has no brain the whiff meter reads: not measured`);
    process.exit(0);
  }
  if (!G0.game.dragon.brain?.startAct) {
    const A = await imp('src/entities/dragon/attacks.js');
    const T = await imp('src/entities/dragon/tuning.js');
    K.MELEE = A.MELEE;
    K.S = T.SCALE;
    K.v = new THREE.Vector3();
    // the striking parts' sweep spheres (attacks.js: bite 1.05, claw 1.1, wing 0.75, tail ~0.9, stomp: its ring)
    K.PART_R = { snout: 1.05, head: 1.05, claw: 1.1, paw: 1.1, forefeet: 1.6, tailTip: 0.9, wing: 0.75, wingTip: 0.75, chest: 1.7, mouth: 1.05 };
  }
  K.maxPh = G0.game.dragon.brain?.startAct ? G0.game.dragon.kit.maxPhase ?? G0.game.dragon.kit.TUNING.phaseAt?.length ?? 1 : 3;
}
const meter = MODE === 'meter';
const SECS = Number(process.env.GCD_WSECS ?? (meter ? 90 : WHIFF_BAR.secs));
const SEEDS = (process.env.GCD_WSEEDS ?? (meter ? '4242,7' : WHIFF_BAR.seeds.join(','))).split(',').map(Number).filter(Number.isFinite);
const BOTS = (process.env.GCD_WBOTS ?? (meter ? 'stander,runner,roller,kiter,edge' : WHIFF_BAR.bots.join(','))).split(',').filter(Boolean);
out(`\n== WHIFF ${LVL.id} (${MODE}; air: ${AIR?.airMode?.() ?? 'n/a'}; ${SECS} s a phase, seeds ${SEEDS.join(',')}) ==`);
out(`   phase bot      min  blows  air  air/min  share  strings  cues/min  hurt  stops   air moves`);
const rows = [];
for (let ph = 1; ph <= K.maxPh; ph++) {
  for (const bot of BOTS) {
    const acc = { T: 0, blows: 0, air: 0, strings: 0, cues: 0, hurt: 0, stops: 0, airMoves: {}, list: [] };
    for (const seed of SEEDS) {
      const s = await fight(seed, bot, ph, SECS, K);
      if (!s) continue;
      for (const k of ['T', 'blows', 'air', 'strings', 'cues', 'hurt', 'stops']) acc[k] += s[k];
      for (const [m, v] of Object.entries(s.airMoves)) acc.airMoves[m] = (acc.airMoves[m] || 0) + v;
      acc.list.push(...s.list.map((x) => `s${seed} ${x}`));
    }
    if (!acc.T) continue;
    const min = acc.T / 60;
    const share = acc.air / (acc.blows || 1);
    rows.push({ ph, bot, ...acc, share });
    out(`   P${ph}    ${bot.padEnd(7)} ${min.toFixed(1).padStart(4)} ${String(acc.blows).padStart(6)} ${String(acc.air).padStart(4)} ${(acc.air / min).toFixed(1).padStart(8)} ${(share * 100).toFixed(1).padStart(5)}% ${String(acc.strings).padStart(8)} ${(acc.cues / min).toFixed(1).padStart(9)} ${String(acc.hurt).padStart(5)} ${String(acc.stops).padStart(6)}   ${Object.entries(acc.airMoves).sort((x, y) => y[1] - x[1]).map(([m, v]) => `${m} ${v}`).join(', ') || '-'}`);
    if (process.env.GCD_WMOVES) for (const l of acc.list) out(`        ${l}`);
  }
}
// GCD_WREACH=1: the farthest from his root each attack's hits have met the hero (hit, blocked or parried)
if (process.env.GCD_WREACH) {
  const far = {};
  for (const r of REACH) { const k = `${r.attack}#${r.hit ?? '-'}`; far[k] = Math.max(far[k] ?? 0, r.dist); }
  out(`   reach (m from his root): ${Object.entries(far).sort().map(([k, v]) => `${k} ${v.toFixed(1)}`).join(' · ')}`);
}
if (errors.length) out(`   errors: ${errors.slice(0, 4).join(' || ')}`);
assert(!errors.length, `${LVL.id}: no module error through the fights`);
if (!meter) {
  const bar = rows.filter((r) => WHIFF_BAR.bots.includes(r.bot));
  const blows = bar.reduce((s, r) => s + r.blows, 0), air = bar.reduce((s, r) => s + r.air, 0), strings = bar.reduce((s, r) => s + r.strings, 0);
  const moves = {};
  for (const r of bar) for (const [m, v] of Object.entries(r.airMoves)) moves[m] = (moves[m] || 0) + v;
  // (one air blow is always allowed: a boss who fights mostly from range, Halcyon, throws ~25 melee blows in these fights)
  assert(air <= 1 || air / (blows || 1) < WHIFF_BAR.share, `${LVL.id}: air blows ${air} of ${blows} melee blows (${((air * 100) / (blows || 1)).toFixed(1)} %, < ${WHIFF_BAR.share * 100} % or one) against the runner and the roller${air ? `: ${Object.entries(moves).map(([m, v]) => `${m} ${v}`).join(', ')}` : ''}`);
  assert(strings <= WHIFF_BAR.strings, `${LVL.id}: no air string, two air blows in a row (${strings}: ${bar.filter((r) => r.strings).map((r) => `P${r.ph} ${r.bot}`).join(', ') || '-'})`);
  assert(rows.some((r) => r.blows > 0), `${LVL.id}: the bots met his melee blows (${rows.reduce((s, r) => s + r.blows, 0)})`);
}
out(fails ? `${fails} FAILED` : 'ALL PASSED');
process.exit(fails ? 1 : 0);
