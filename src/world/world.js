import { CONFIG } from '../core/config.js';
import { MAX_PUSH } from '../render/shaderLib.js';
import { bakeFloorRelief } from '../render/dragonFloor.js';
import { Colliders } from './colliders.js';
import { createGround } from './ground.js';
import { createForest } from './forest.js';
import { createGrass, createLazyGrass, lazyGrassOn, meadowDensity, meadowHeight } from './grass.js';
import { Scorch } from './scorch.js';
import { GrassTrail } from './grassTrail.js';
import { GroundFx } from './groundFx.js';
import { dgGrassLook } from './dragonGrass.js';
import { Atmosphere } from './atmosphere.js';
import { LivingWorld } from './life/life.js';
import { GroundFire } from './fire.js';
import { Scars } from './scars.js';
import { Destructibles } from './destructibles.js';
import { BLOW, SCAR, QUALITY } from './breakTuning.js';
import { resolveOn } from './edge.js';
import { NavField } from './nav.js';
import { lookOf } from '../entities/enemies/duelist/lookSwitch.js';

// Owns the static environment and the shared environment-interaction APIs:
//   world.resolve(pos, radius, bound, soft, who)  circle collision vs stones/trunks + arena bound; who 'hero':
//                                           on a set with an edge the hero's ground replaces the circle; who
//                                           'boss': so does a walk-mode edge's (the whole map, border.js)
//   world.border                            the level's end-of-map ring spec (border.js) or null
//   world.nav                               the way round what stands (nav.js `steer`) on a walk edge, or null
//   world.edge                              the edge of the open ground (edge.js, ADR-125) or null
//   world.heroBound(x, z)                   how far out the hero may stand in that direction (m)
//   world.setPusher(slot, x, y, z, radius)  grass trample (slot 0 = player, 1..9 = dragon)
//   world.trail                             the hero's wake through the grass (grassTrail.js, `?bend=`): his
//                                           pusher's last positions, which the grass bends round and springs
//                                           back from; trail.press(x, z, r) a hard step widens it
//   world.gust(x, z, strength, radius)      radial wind impulse (wing beats, landings)
//   world.life                              the living world (life/life.js; `?life=`): the shared wind, what
//                                           falls and lies, footsteps, weather, creatures. null if it failed to build
//   world.scorch.burnCircle(x, z, r, burn, heat)
//   world.debug.setVisible(bool)            Lab only: hide / restore the environment (see below)
// Destruction (ADR-107; tuning in breakTuning.js):
//   world.impact(x, z, r, power, o)         a blow lands on the world: breakables in the disc take it,
//                                           a hard one cracks the floor; o.fire: it also sets alight
//   world.ignite(x, z, r, k, grass = true)  fire lands: grass (unless grass = false) and wood catch
//   world.groundBlow(x, z, o)               a blow met the GROUND (no piece need stand there): the floor keeps
//                                           a mark of its kind (scars.mark) and the living world feels it.
//                                           It damages nothing: a blow that also breaks things calls impact too
//   world.destructibles / .fire / .scars    the systems behind them (destructibles.js, fire.js, scars.js)
//   world.restore()                         everything stands and is unburnt again (the fight's reset;
//                                           a set with `scenes`: its first scene again, ADR-157)
//   world.setQuality(k)                     the phone budget, 0.3 .. 1 (setGrassQuality sets it from the preset)
export const PUSHER_SLOTS = MAX_PUSH;

/** A set's own night (`sky: { moonColor, moonDir, ambient, fogColor, fogNear, fogFar }`, all optional):
 *  written into the shared uniforms once, before anything reads them. */
function applySky(U, sky) {
  if (!sky || !U) return;
  const rgb = (u, c) => {
    if (u?.value?.setRGB && Array.isArray(c) && c.length === 3 && c.every(Number.isFinite)) u.value.setRGB(c[0], c[1], c[2]);
  };
  rgb(U.uMoonColor, sky.moonColor);
  rgb(U.uAmbient, sky.ambient);
  rgb(U.uFogColor, sky.fogColor);
  if (Number.isFinite(sky.fogNear) && U.uFogNear) U.uFogNear.value = sky.fogNear;
  if (Number.isFinite(sky.fogFar) && U.uFogFar) U.uFogFar.value = sky.fogFar;
  const d = sky.moonDir;
  if (Array.isArray(d) && d.length === 3 && d.every(Number.isFinite) && U.uMoonDir?.value?.set) U.uMoonDir.value.set(d[0], d[1], d[2]).normalize();
}

export class World {
  constructor(game) {
    this.game = game;
    const U = game.U;
    this.colliders = new Colliders();
    this.ground = createGround(U);
    game.scene.add(this.ground);
    // the dragon ground's relief, worked out once per cell on the GPU instead of for every pixel
    // (ground.js bakeRelief, ADR-199; `?bake=0` leaves the shader working it out as before); again when the
    // browser gives the context back
    this.groundBaked = false;
    const perfHalf = (() => {
      if (game.prefs?.get?.('quality') !== 'perf') return null;
      try {
        const q = new URLSearchParams(globalThis.location?.search ?? '');
        if (q.has('reliefHalf') || q.has('reliefhalf')) return null;
      } catch { /* ignore */ }
      return { half: true };
    })();
    if (lookOf('bake', 'a') !== '0') {
      const bake = () => {
        try {
          this.groundBaked = this.ground.userData.bakeRelief?.(game.renderer, perfHalf) ?? false;
        } catch (err) {
          console.warn('ground: the relief was not baked', err);
        }
      };
      bake();
      game.renderer?.domElement?.addEventListener?.('webglcontextrestored', bake);
    }
    // the level's static set (levels/index.js: createForest by default, createCourtyard for Ashfall);
    // both return the same shape, kept under the name `forest`
    const buildSet = typeof game.level?.buildSet === 'function' ? game.level.buildSet : createForest;
    this.forest = buildSet(U, this.colliders);
    // the end of the map (levels/index.js wraps every level's buildSet with border.js's ring, ADR-roam-whole-map)
    this.border = this.forest.border ?? null;
    game.scene.add(this.forest.group);
    // the dragon floor's relief on flat slabs, worked out once per cell on the GPU (dragonFloor.js
    // bakeFloorRelief, ADR-312; `?bake=0` leaves the shader analytic as before); again on context restore
    this.floorBaked = false;
    this.floorReliefType = null;
    if (lookOf('bake', 'a') !== '0' && this.forest.slabMaterial?.defines?.DP_FLOOR > 0) {
      let floorState = null;
      const bakeFloor = (opts = null) => {
        try {
          const res = bakeFloorRelief(game.renderer, this.forest.slabMaterial, this.forest.group, floorState, opts && typeof opts.half === 'boolean' ? opts : null);
          if (res) floorState = res;
          this.floorBaked = !!floorState;
          this.floorReliefType = floorState?.type ?? null;
          return this.floorBaked;
        } catch (err) {
          console.warn('floor: the relief was not baked', err);
          return false;
        }
      };
      this.bakeFloor = bakeFloor;
      bakeFloor(perfHalf);
      game.renderer?.domElement?.addEventListener?.('webglcontextrestored', () => bakeFloor());
    }
    // a set may lower the ground plane (`groundY`: the Skybreak Ring's butte crown stands far above
    // the badlands; the set draws its own walkable top)
    if (Number.isFinite(this.forest.groundY) && this.forest.groundY !== 0) this.ground.position.y = this.forest.groundY;
    applySky(U, this.forest.sky);
    this.scorch = new Scorch(U, game);
    this.trail = new GrassTrail(U);
    // the dragon print's upgrades (groundFx.js; render/dragonPrintFx.js): cloud and contact shadows, the ripple, ridges
    this.groundFx = new GroundFx(game, this);
    const extent = 150;
    const meadow = meadowDensity(this.colliders, this.forest.treeSpots, this.forest.bare, extent, this.forest.slabs);
    // a set may thin and shorten its grass (`grass: { density(x, z) → 0..1 factor, height, ash }`):
    // the Ashfall courtyard's burned hillside
    const G = this.forest.grass ?? null;
    const density = typeof G?.density === 'function' ? (x, z) => meadow(x, z) * G.density(x, z) : meadow;
    const hk = Number.isFinite(G?.height) ? G.height : 1;
    const height = hk === 1 ? meadowHeight : (x, z, rng) => meadowHeight(x, z, rng) * hk;
    const q = CONFIG.quality[CONFIG.quality.length - 1];
    const look = this.ground.userData.look;
    const hideGrass = !!(look && look !== 'c' && !(look === 'b' && dgGrassLook() === 'b'));
    const grassOpts = { count: q.grass, extent, density, height, ash: G?.ash ?? 0, lattice: look === 'c' ? [0.24, 0.27, 0.42 * hk] : null };
    // opt-in (`?lazyGrass=1`, default off): skip generating 260k hidden 3D grass blades (~8 MB) when the ground prints the meadow itself (ADR-317)
    this.grass = hideGrass && lazyGrassOn() ? createLazyGrass(U, grassOpts) : createGrass(U, grassOpts);
    game.scene.add(this.grass.mesh);
    // `?ground=a|b|d` print the meadow in the ground itself (world/ground.js): no 3D blades
    this.ground.userData.setMeadow?.(density, extent, G?.ash ?? 0);
    // (look b with dgGrass 'b': the standing digit blades stay; world/dragonGrass.js)
    if (hideGrass) this.grass.mesh.visible = false;
    // destruction: what burns (the grass is the fuel), what breaks (the set's `breakables`), what is left
    this.fire = new GroundFire(game, this, density);
    this.scars = new Scars(game, this.forest.scarInk);
    this.destructibles = new Destructibles(game, this, this.forest);
    this.edge = this.destructibles.edge ?? null;
    // the way round what stands, for a boss following the hero anywhere on a map that is all ground (nav.js)
    this.nav = this.edge?.walk ? new NavField(this, game) : null;
    this._impact = { kind: BLOW.BLUNT, by: 'world', dx: NaN, dz: NaN, y: undefined, src: -1 };
    this.atmosphere = new Atmosphere(game, this.forest);
    // the living world (life/life.js): never in the way of the level's build
    this.life = null;
    try {
      this.life = new LivingWorld(game, this);
    } catch (err) {
      console.error('[world] the living world could not be built', err);
    }
    this.bonfire = this.forest.bonfire;
    this.nest = this.forest.nest;
    this._gust = { x: 0, z: 0, strength: 0, radius: 1 };
    this._hidden = null; // saved `visible` flags while world.debug.setVisible(false) holds

    // Lab hooks (ARCHITECTURE.md → game context → `world`): the model viewer's "dark" mode renders actors alone.
    //   setVisible(false) hides ground, grass and the forest group (trees, stones, flagstones, nest
    //   bones, bonfire) and stops the atmosphere (bonfire flames, fireflies, mist, leaves). Particles
    //   already in flight in the shared pools are dropped (mist lives ~10 s; actors re-emit theirs).
    //   setVisible(true) restores the exact previous `visible` flags. Lights, scorch and colliders
    //   are untouched.
    const world = this;
    this.debug = {
      setVisible: (on) => this._setVisible(on),
      get visible() {
        return world._hidden === null;
      },
    };
  }

  _setVisible(on) {
    const parts = [this.ground, this.grass?.mesh, this.forest?.group].filter(Boolean);
    if (!on && this._hidden === null) {
      this._hidden = parts.map((o) => [o, o.visible]);
      for (const o of parts) o.visible = false;
      this.forest?.ambience?.setVisible?.(false); // (a set's own glyph batch, e.g. the throne hall's inlay)
      this.scars?.setVisible(false);
      this.life?.setVisible(false);
      this.game.fx?.alpha?.clear?.();
      this.game.fx?.add?.clear?.();
      this.game.fx?.fire?.clear?.();
      this.game.fx?.shed?.clear?.();
      this.game.fx?.ripple?.clear?.();
      this.game.fx?.streak?.clear?.();
      this.game.fx?.rip?.clear?.();
      this.game.fx?.stamp?.clear?.();
    } else if (on && this._hidden !== null) {
      for (const [o, v] of this._hidden) o.visible = v;
      this._hidden = null;
      this.forest?.ambience?.setVisible?.(true);
      this.scars?.setVisible(true);
      this.life?.setVisible(true);
    }
    return this._hidden === null;
  }

  /**
   * A blow lands on the world at (x, z): every breakable the disc touches takes `power` (POWER scale,
   * breakTuning.js), and a hard one (>= SCAR.ground.min) cracks the floor. `o`: { kind: BLOW.*, by:
   * 'player' | 'boss' | 'world', dx, dz (its way), y (its height: a blow above a low piece passes
   * over it), src (one id per swing), scar: false (no floor mark), fire: k (it also sets alight),
   * mark: a scars.mark kind for its floor mark (default by `kind`; false: today's cracks), marked: true
   * (the caller lays its own mark with groundBlow: none here), hot: true (the mark is charred) }.
   * Returns how many pieces it struck.
   */
  impact(x, z, r, power, o) {
    if (!Number.isFinite(x + z + r + power) || !(power > 0)) return 0;
    const n = this.destructibles.strike(x, z, r, power, o ?? this._impact);
    if (o?.scar !== false && power >= SCAR.ground.min) {
      // the floor's mark (scars.impactMark: one of the blow's kind, or today's cracks with `?marks=0`)
      this.scars.impactMark(x, z, r, power, o);
      // torn ground: the grass there is gone (char without heat)
      this.scorch.burnCircle(x, z, Math.min(r, 0.6 + power * 0.9), 0.5, 0);
      // a big blow leaves a crater: a rim of thrown-up earth and a charred floor that stay till the reset
      if (power >= SCAR.crater.min) {
        this.scorch.burnCircle(x, z, Math.min(r, 1.2 + power * 1.1), SCAR.crater.char, 0);
      }
    }
    if (o?.fire > 0) this.ignite(x, z, r, o.fire);
    // (the living world feels every blow: what stands near shakes, what lives near flees)
    this.life?.impact(x, z, r, power, o);
    return n;
  }

  /**
   * A blow met the GROUND at (x, z), whether or not anything stands there: the floor keeps a mark of
   * its kind until the fight's reset (scars.mark) and the living world feels it (life.impact). It
   * damages nothing and sets nothing alight: a blow that also breaks things calls impact() as before.
   * `o`: { kind: 'slam' | 'cut' | 'thrust' | 'dash' | 'blast' | 'step' | 'beam' (GROUND_BLOW),
   *        power (POWER scale: 0.3 a light blow, 1 a heavy one, 2 the biggest),
   *        r (m: the blow's reach on the floor), dx, dz (its way on the ground, unit; omit for none),
   *        len (m: a cut's, a dash's or a beam's length along dx, dz, from (x, z)),
   *        by: 'boss' | 'player', hot: true (it burned: the mark is charred) }.
   */
  groundBlow(x, z, o) {
    if (!Number.isFinite(x + z) || !o || !(o.power > 0)) return;
    try {
      this.scars.mark?.(x, z, o);
    } catch (err) {
      console.error('[world] scars.mark', err);
    }
    this.life?.impact(x, z, Number.isFinite(o.r) ? o.r : 2, o.power, o);
    this.groundFx?.blow(x, z, o.power, o);
  }

  /** Fire lands on the disc (x, z, r): the grass in it (unless `grass` is false) and the wood catch. */
  ignite(x, z, r, k = 1, grass = true) {
    const n = grass ? this.fire.ignite(x, z, r, k) : 0;
    // (the living world feels fire land: birds leave a tree line it reaches, smoke rises after)
    this.life?.ignite(x, z, r, k);
    return n + this.destructibles.ignite(x, z, r, k);
  }

  /** The fight's reset: what broke stands again, what burns goes out, the marks are gone. */
  restore() {
    this.trail?.clear();
    this.groundFx?.clear();
    this.fire.reset();
    this.scars.reset();
    this.destructibles.reset();
    // (a set whose scenes morph, ADR-157: back to its first scene, its light and its script)
    try {
      this.forest?.scenes?.reset?.();
    } catch (err) {
      console.error('[world] scenes.reset', err);
    }
    this.life?.clear('reset');
  }

  /**
   * `soft`: pass through breakable wood (the wyrm's body: it fells what it walks into). `who` 'hero':
   * where the set has an edge (the forest's tree wall) the hero is kept on the ground it leaves open,
   * and `bound` is only the fallback for a set without one.
   */
  resolve(pos, radius, bound = Infinity, soft = false, who = null) {
    return resolveOn(this.colliders, this.edge, pos, radius, bound, soft, who);
  }

  /** How far from the centre the hero may stand in the direction of (x, z): m. */
  heroBound(x, z) {
    return this.edge ? this.edge.heroAt(x, z) : (CONFIG.world.playerBound ?? Infinity);
  }

  setPusher(slot, x, y, z, radius) {
    const p = this.game.U.uPushers.value[slot];
    if (p) p.set(x, y, z, radius);
  }

  clearPushers(from = 0, to = PUSHER_SLOTS) {
    for (let i = from; i < to; i++) this.game.U.uPushers.value[i].set(0, 0, 0, 0);
  }

  gust(x, z, strength = 1, radius = 12) {
    // keep the strongest recent gust
    if (strength >= this._gust.strength * 0.6) Object.assign(this._gust, { x, z, strength, radius });
    // (the living world's air takes the same push: letters in the air and on the ground)
    this.life?.gust(x, z, strength, radius);
  }

  setGrassQuality(count) {
    this.grass.setCount(count);
    // the destruction's phone budget follows the same preset (CONFIG.quality: LOW, MEDIUM, HIGH)
    const q = CONFIG.quality.find((p) => p.grass === count);
    if (q && QUALITY[q.name] !== undefined) this.setQuality(QUALITY[q.name]);
  }

  /** The destruction's phone budget (0.3 .. 1): debris glyphs, flames, wreckage, fires, floor marks. */
  setQuality(k) {
    if (!Number.isFinite(k)) return;
    this.quality = k;
    this.destructibles?.setQuality?.(k);
    this.scars?.setQuality?.(k);
  }

  update(dt) {
    const g = this._gust;
    g.strength *= Math.exp(-dt * 2.2);
    if (g.strength < 0.01) g.strength = 0;
    this.game.U.uGust.value.set(g.x, g.z, g.strength, g.radius);
    this.destructibles.update(dt);
    this.fire.update(dt);
    this.scars.update(this.game.fxDt ?? dt, this.game.time);
    this.scorch.update(dt);
    // (after the hero: his pusher is this frame's)
    this.trail?.update(dt, this.game.U.uPushers.value[0]);
    this.groundFx?.update(dt);
    if (this._hidden === null) {
      // (before the atmosphere: its smoke and embers read this frame's wind)
      this.life?.update(dt);
      this.atmosphere.update(dt);
    }
  }
}
