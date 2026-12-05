// The player's settings (the pause menu's SETTINGS panel, ui/settings.js; ADR-settings-panel): sound levels,
// screen shake, camera distance, HUD size, the tells' labels, how lock-on and sprint are held. Saved per
// browser (localStorage 'gcd.prefs.v1'); every value is one of its setting's steps, so a stored value
// the game does not know falls back to the default. The game reads them through `game.prefs.get(id)`;
// main.js applies the ones that live elsewhere (the audio's mix, the camera rig, the HUD's size) on
// every change.

import { reliefHalfFromSearch, shadowCullFromSearch } from '../render/shaderLib.js';

const storeKey = 'gcd.prefs.v1'; // (lower case: the glyph check reads UPPER_CASE string consts)

const pct = (v) => `${Math.round(v * 100)}%`;
const levels = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];

/** id, label, steps (the values in order), names (their labels), def (the default), group. */
export const PREF_DEFS = [
  { id: 'master', group: 'SOUND', label: 'master volume', steps: levels, names: levels.map(pct), def: 0.8 },
  { id: 'music', group: 'SOUND', label: 'music', steps: levels, names: levels.map(pct), def: 1 },
  { id: 'sfx', group: 'SOUND', label: 'effects', steps: levels, names: levels.map(pct), def: 1 },
  { id: 'quality', group: 'VIEW', label: 'quality', steps: ['auto', 'perf', 'low', 'medium', 'high'], names: ['AUTO', 'PERFORMANCE', 'LOW', 'MEDIUM', 'HIGH'], def: 'auto' },
  { id: 'shake', group: 'VIEW', label: 'screen shake', steps: [0, 0.5, 1], names: ['OFF', 'HALF', 'FULL'], def: 1 },
  { id: 'camera', group: 'VIEW', label: 'camera distance', steps: [0.85, 1, 1.15, 1.3], names: ['CLOSE', 'NORMAL', 'FAR', 'FARTHEST'], def: 1 },
  { id: 'hud', group: 'VIEW', label: 'hud size', steps: [0.85, 1, 1.2, 1.4], names: ['SMALL', 'NORMAL', 'LARGE', 'LARGEST'], def: 1 },
  { id: 'tellLabels', group: 'VIEW', label: 'tell labels (colour-blind)', steps: [false, true], names: ['OFF', 'ON'], def: false },
  { id: 'lock', group: 'CONTROLS', label: 'lock-on', steps: ['toggle', 'hold'], names: ['TOGGLE', 'HOLD'], def: 'toggle' },
  { id: 'sprint', group: 'CONTROLS', label: 'sprint', steps: ['hold', 'toggle'], names: ['HOLD', 'TOGGLE'], def: 'hold' },
];
const BY_ID = Object.fromEntries(PREF_DEFS.map((d) => [d.id, d]));

export class Prefs {
  /** storage: a localStorage-like object, or null (the tests: defaults, nothing saved). */
  constructor(storage = null) {
    this.storage = storage;
    this.values = {};
    this._listeners = new Set();
    for (const d of PREF_DEFS) this.values[d.id] = d.def;
    this._load();
  }

  get(id) {
    return id in this.values ? this.values[id] : BY_ID[id]?.def;
  }

  /** The on-screen name of a setting's value ('80%', 'HALF', 'TOGGLE'). */
  text(id) {
    const d = BY_ID[id];
    if (!d) return '';
    const i = d.steps.indexOf(this.get(id));
    return d.names[i < 0 ? d.steps.indexOf(d.def) : i] ?? '';
  }

  /** Set a setting to one of its steps; false when it is not one. */
  set(id, v) {
    const d = BY_ID[id];
    if (!d || !d.steps.includes(v)) return false;
    if (this.values[id] === v) return true;
    this.values[id] = v;
    this._changed(id);
    return true;
  }

  /** Step a setting by `dir` (+1 / -1); a list (2+ names) wraps, a level stops at its ends. */
  step(id, dir = 1) {
    const d = BY_ID[id];
    if (!d) return;
    const n = d.steps.length;
    let i = d.steps.indexOf(this.get(id));
    if (i < 0) i = d.steps.indexOf(d.def);
    const level = n > 5; // the sound levels stop at 0 % and 100 %; the named lists go round
    i = level ? Math.max(0, Math.min(n - 1, i + Math.sign(dir || 1))) : (i + Math.sign(dir || 1) + n) % n;
    this.set(id, d.steps[i]);
  }

  isDefault() {
    return PREF_DEFS.every((d) => this.values[d.id] === d.def);
  }

  reset() {
    for (const d of PREF_DEFS) this.values[d.id] = d.def;
    this._changed(null);
  }

  /** fn(id | null) after every change (null: all of them). Returns an unsubscribe function. */
  onChange(fn) {
    this._listeners.add(fn);
    return () => this._listeners.delete(fn);
  }

  _changed(id) {
    try {
      this.storage?.setItem?.(storeKey, JSON.stringify(this.values));
    } catch {
      // private mode / quota: the settings hold for this page load
    }
    for (const fn of this._listeners) {
      try {
        fn(id);
      } catch (err) {
        console.error('[prefs] listener failed', err);
      }
    }
  }

  _load() {
    let o = null;
    try {
      o = JSON.parse(this.storage?.getItem?.(storeKey) ?? 'null');
    } catch {
      o = null;
    }
    if (!o || typeof o !== 'object') return;
    for (const d of PREF_DEFS) if (d.steps.includes(o[d.id])) this.values[d.id] = o[d.id];
  }
}

/** The settings that live in other modules, applied from the prefs (main.js, on load and on every change). */
export function applyPrefs(game) {
  const P = game?.prefs;
  if (!P) return;
  try {
    game.audio?.setVolume?.(P.get('master'));
    game.audio?.setMix?.(P.get('music'), P.get('sfx'));
  } catch (err) {
    console.error('[prefs] audio', err);
  }
  const rig = game.cameraRig;
  if (rig) {
    rig.shakeScale = P.get('shake');
    rig.distScale = P.get('camera');
  }
  try {
    game.hud?.root?.style?.setProperty?.('--ab-hud', String(P.get('hud')));
    game.hud?.root?.classList?.toggle?.('tell-labels', !!P.get('tellLabels'));
  } catch {
    /* no HUD (the tests) */
  }
  const prevQ = game._appliedQualityPref ?? 'auto';
  const q = P.get('quality');
  if (q !== prevQ && game.settings) {
    game._appliedQualityPref = q;
    const search = String(globalThis.location?.search ?? '');
    let urlLite = null, hasUrlCull = false, hasUrlRelief = false;
    try {
      const sp = new URLSearchParams(search);
      const lv = sp.get('lite');
      urlLite = lv === '1' ? true : lv === '0' ? false : null;
      hasUrlCull = sp.has('shadowCull') || sp.has('shadowcull');
      hasUrlRelief = sp.has('reliefHalf') || sp.has('reliefhalf');
    } catch {
      /* ignore */
    }
    const baseCull = shadowCullFromSearch(search);
    const baseHalf = reliefHalfFromSearch(search, !!game.touch?.active);
    const s = game.settings;
    if (q === 'perf') {
      s.perfMode = true;
      s.autoQuality = false;
      s.quality = 0;
      game.liteForce = urlLite ?? true;
      game.liteWorld = game.liteForce;
      if (!hasUrlCull && game.world?.forest?.setShadowCull) {
        game.world.forest.setShadowCull(true);
        game.pipeline?.shadowCache?.reset?.();
      }
      if (!hasUrlRelief) {
        const gnd = game.world?.ground;
        if (gnd?.userData?.bakeRelief && gnd.userData.reliefHalf !== true) {
          gnd.userData.bakeRelief(game.renderer, { half: true });
        }
        if (game.world?.bakeFloor && game.world.floorReliefType && game.world.floorReliefType !== 'half') {
          game.world.bakeFloor({ half: true });
        }
      }
    } else {
      s.perfMode = false;
      if (q === 'auto') {
        s.autoQuality = true;
        game.autoQ?.reset?.();
        game.liteForce = urlLite;
        const liteAllowed = !!s.liteAuto || !!game.touch?.active;
        game.liteWorld = urlLite ?? (liteAllowed && !!game.autoQ?.wantsLess);
      } else {
        s.autoQuality = false;
        s.quality = q === 'medium' ? 1 : q === 'high' ? 2 : 0;
        game.liteForce = urlLite ?? false;
        game.liteWorld = game.liteForce;
      }
      if (prevQ === 'perf') {
        if (!hasUrlCull && game.world?.forest?.setShadowCull) {
          game.world.forest.setShadowCull(baseCull);
          game.pipeline?.shadowCache?.reset?.();
        }
        if (!hasUrlRelief) {
          const gnd = game.world?.ground;
          if (gnd?.userData?.bakeRelief && gnd.userData.reliefHalf !== baseHalf) {
            gnd.userData.bakeRelief(game.renderer, { half: baseHalf });
          }
          const wantFloorType = baseHalf ? 'half' : 'float';
          if (game.world?.bakeFloor && game.world.floorReliefType && game.world.floorReliefType !== wantFloorType) {
            game.world.bakeFloor({ half: baseHalf });
          }
        }
      }
    }
    try {
      game.applyQuality?.();
    } catch (err) {
      console.error('[prefs] quality', err);
    }
  }
}
