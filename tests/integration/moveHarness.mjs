// The move checks' harness (moveChecks.mjs; opt-in, report-only): ONE headless game for any level of the
// registry, wired like src/main.js (the real Player, the level's real boss, Hud, GameFlow, AudioEngine, Lab,
// LightPool, particles, the fire field, CameraRig, Events) on a light world mock with the real Colliders.
// Modelled on sheath.mjs / integ.mjs `build()`; nothing here is shared with those suites.
//
//   const H = await makeHarness(ROOT);   H.build(levelId) → G { game, input, tick(dt) }
import { pathToFileURL } from 'node:url';
import { ui, AUDIO, resetWindow, fireWin } from './shim.mjs';

export const DT = 1 / 60;
export const mulberry32 = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export async function makeHarness(ROOT, { seed = 4242 } = {}) {
  const imp = (p) => import(pathToFileURL(`${ROOT}/${p}`).href);
  const THREE = await import(pathToFileURL(`${ROOT}/node_modules/three/build/three.module.js`).href);
  const { CONFIG } = await imp('src/core/config.js');
  const { Events } = await imp('src/core/events.js');
  const { CameraRig } = await imp('src/core/cameraRig.js');
  const { createSharedUniforms } = await imp('src/render/shaderLib.js');
  const { LightPool } = await imp('src/render/lights.js');
  const { GlyphParticles } = await imp('src/render/particles.js');
  const { FireField } = await imp('src/render/fireField.js');
  const { Colliders } = await imp('src/world/colliders.js');
  const { LEVELS, getLevel, applyLevel } = await imp('src/levels/index.js');
  const { Player } = await imp('src/entities/player/player.js');
  const { Hud } = await imp('src/ui/hud.js');
  const { Bindings, installActions } = await imp('src/core/bindings.js');
  const { TouchControls } = await imp('src/ui/touch.js');
  const { AudioEngine } = await imp('src/audio/audio.js');
  const { GameFlow } = await imp('src/game/flow.js');
  const { Lab } = await imp('src/dev/lab.js');
  const { Destructibles } = await imp('src/world/destructibles.js');
  const { Scars } = await imp('src/world/scars.js');
  // what the GAME runs when the URL names nothing, where a headless build differs (the other suites keep
  // production's defs on purpose; these checks measure what the owner sees): the light combo (combos.js
  // applies DEFAULT_COMBO only with a \`location\`) and the hero's outfit (main.js: heroLookFromSearch)
  const { setCombo, DEFAULT_COMBO } = await imp('src/entities/player/combos.js');
  setCombo(DEFAULT_COMBO);
  const { heroLookFromSearch } = await imp('src/entities/player/gear/looks.js');
  const GAME_HERO_LOOK = heroLookFromSearch('');
  const errors = [];

  /** `real`: the level's own set built anew with its breakables (world.destructibles, the scars, its
   *  ambience), as saint.mjs / sheath.mjs `real` do: the terrain moves need its pieces. */
  function build(levelId, { bossSeed = seed + 0x5eed, real = false } = {}) {
    const LVL = getLevel(levelId);
    if (!LVL) throw new Error(`unknown level ${levelId}`);
    applyLevel(LVL);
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
      tap(code) { if (keys.has(code) || fireWin('keydown', { code })) return; keys.add(code); pk.add(code); tapKeys.add(code); this.anyPressed = true; },
      hold(code) { if (keys.has(code) || fireWin('keydown', { code })) return; keys.add(code); pk.add(code); this.anyPressed = true; },
      release(code) { if (!keys.delete(code)) return; rk.add(code); fireWin('keyup', { code }); },
      press(b) { if (btn[b]) return; btn[b] = true; pb[b] = true; this.anyPressed = true; fireWin('pointerdown', { button: b }); },
      click(b = 0) { if (btn[b]) return; btn[b] = true; pb[b] = true; tapBtn[b] = true; this.anyPressed = true; fireWin('pointerdown', { button: b }); },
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
    const world = {
      colliders, bonfire: { ...CONFIG.world.bonfire }, nest: { x: -3, z: -15.5 },
      forest: { treeSpots: [], bonfire: { ...CONFIG.world.bonfire }, ambience: { update() {}, flare() {} } },
      setGrassQuality() {}, resolve: (pos, r, b) => colliders.resolve(pos, r, b),
      setPusher() {}, clearPushers() {}, gust() {},
      scorch: { burnCircle() {}, reset() {}, heatAt: () => 0, burnAt: () => 0 },
      atmosphere: { bonfireLit: true, setBonfireLit(v) { this.bonfireLit = !!v; } }, update() {},
    };
    const game = {
      THREE, CONFIG, level: LVL, levels: LEVELS.map((L) => ({ id: L.id, name: L.name })), pickLevel() {},
      renderer: null, scene, fxScene: new THREE.Scene(), camera,
      pipeline: { finalMat: { uniforms: { uHurt: { value: 0 }, uFade: { value: 0 }, uDesat: { value: 0 }, uWarm: { value: 0 }, uExposure: { value: 1 }, uBloom: { value: 1 } } } }, U,
      events: new Events(), input, cameraRig: new CameraRig(camera), lights: new LightPool(U),
      fx: { alpha: new GlyphParticles(U, { max: 3000, additive: false }), add: new GlyphParticles(U, { max: 7000, additive: true }), fire: new FireField(U, { max: 6000 }) },
      time: 0, realTime: 0, timeScale: 1, debugTimeScale: 1, hitstopTimer: 0, hitstopScale: 1,
      mouseGround: new THREE.Vector3(), state: 'title', settings: { quality: CONFIG.defaultQuality, showFps: false },
      // (the move checks measure the move's own motion: a blow that lands on the still hero would freeze the
      // clock for a few frames (hit-stop), and frames cut out of a move fake a snap. G.allowHitstop puts it back)
      hitstop(seconds, scale = 0.04) { if (!G.allowHitstop) return; this.hitstopTimer = Math.max(this.hitstopTimer, seconds); this.hitstopScale = Math.min(this.hitstopScale, scale); },
      shake(a) { this.cameraRig.addTrauma(a); }, punch(m) { this.cameraRig.punch(m); }, kick(x, y, z, m) { this.cameraRig.kick(x, y, z, m); },
      heroLook: GAME_HERO_LOOK,
    };
    const G = { game, input, level: LVL, events: [], allowHitstop: false };
    const emit = game.events.emit.bind(game.events);
    game.events.emit = (n, d) => { G.watch?.(n, d); emit(n, d); };
    game.onModelBuilt = (who) => { Math.random = mulberry32((seed ^ (who === 'dragon' ? 0x9e3779b9 : 0x7f4a7c15)) >>> 0); };
    game.world = world;
    if (real) {
      const set = LVL.buildSet(U, colliders);
      world.forest = set;
      world.scars = new Scars(game, set.scarInk);
      world.destructibles = new Destructibles(game, world, set);
      world.impact = (x, z, r, power, o) => world.destructibles.strike(x, z, r, power, { kind: 'blunt', by: 'world', ...(o ?? {}) });
      world.ignite = (x, z, r, k = 1) => world.destructibles.ignite(x, z, r, k);
      world.groundBlow = () => {};
      world.restore = () => { world.destructibles.reset(); world.scars.reset(); set.scenes?.reset?.(); };
      world.update = (dt) => { world.destructibles.update(dt); world.scars.update?.(dt); set.ambience?.update?.(dt, game); };
      set.ambience?.setup?.(game);
    }
    game.audio = new AudioEngine(game);
    game.player = new Player(game);
    const R0 = Math.random;
    Math.random = mulberry32(bossSeed);
    game.dragon = LVL.createBoss(game);
    Math.random = R0;
    game.boss = game.dragon;
    game.hud = new Hud(game);
    game.touch = new TouchControls(game);
    game.flow = new GameFlow(game);
    game.lab = new Lab(game);
    game.applyQuality = () => {};
    game.cameraRig.snap(game.player.position);
    G.tick = (realDt) => {
      let scale = game.timeScale;
      if (game.hitstopTimer > 0) { game.hitstopTimer -= realDt; scale *= game.hitstopScale; if (game.hitstopTimer <= 0) game.hitstopScale = 1; }
      const dt = realDt * scale * (game.debugTimeScale ?? 1);
      game.realTime += realDt;
      game.time += dt;
      game.dt = dt;
      game.realDt = realDt;
      if (AUDIO.ctx) AUDIO.ctx.currentTime += realDt;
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
    };
    G.run = (sec, each) => { for (let i = 0, n = Math.round(sec / DT); i < n; i++) { each?.(i); G.tick(DT); } };
    return G;
  }
  return { THREE, CONFIG, LEVELS, getLevel, imp, build, errors, combo: DEFAULT_COMBO, heroLook: GAME_HERO_LOOK };
}
