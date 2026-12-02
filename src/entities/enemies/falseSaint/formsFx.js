import * as THREE from 'three';

// THE FORMS' EFFECTS (ADR-saint-forms-v2, the owner's pick "code swarm, then plates lock"): what makes a gun
// forming on him read as a transformation at the game camera. forms.js calls formsFx every frame after it has
// drawn the parts; everything here is drawn on his effects (d.fx, FsFx: its private look stream lr() / lrand(),
// never Math.random) as glyph particles (small things that fly on their own: STYLE.md) and short lights.
//   gather  tiny code letters (0 1 { } < > / = ...) pour off his body and swarm INTO the gun's volume: each
//           flies straight to a point of a part's resting place and dies there (life = its flight)
//   shape   a few sparks spit where a plate lands; the servo-and-data whirr sounds once as the gun starts
//   lock    the gun locks: a spark burst at every seam, a short white light at the muzzle, the clamp sound
// Nothing allocates per frame (one reused vector set); nothing runs with the forms off or no gun forming.

/** The numbers (data). rate: code letters a second while it gathers (the first time a gun forms: firstRate);
 *  life: their flight [min, max] s; from: how far off his body they leave [min, max] m (world, at his scale);
 *  spark: sparks a second while it shapes; burst: sparks per seam at the lock. */
export const FORMS_FX = Object.freeze({
  rate: 190, firstRate: 300, life: Object.freeze([0.24, 0.48]), from: Object.freeze([0.4, 1.1]), size: Object.freeze([0.1, 0.05]),
  spark: 14, burst: 7, light: Object.freeze({ intensity: 5, radius: 2.4, life: 0.16 }),
});
const CODE = '01{}<>/=+:;[]|';
const CODE_C = [1.5, 2.1, 2.3], CODE_END = [0.35, 0.6, 0.7];
const L_WHITE = [0.85, 0.95, 1.0];

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
/** the state each form keeps here: { acc, said, locked, shapeAcc } */
const stOf = (f) => (f._fx ??= { acc: 0, said: false, locked: false, shapeAcc: 0 });

/** A random resting point of one of a gun's parts (world), or null. */
function restPoint(fx, f, out) {
  const L = f.parts?.length ? f.parts : f.aims;
  const P = L?.length ? L[Math.floor(fx.lr() * L.length) % L.length] : null;
  if (!P?.n?.parent) return null;
  out.copy(P.rest.p);
  out.x += fx.lrand(-0.03, 0.03);
  out.y += fx.lrand(-0.03, 0.03);
  out.z += fx.lrand(-0.05, 0.05);
  return out.applyMatrix4(P.n.parent.matrixWorld);
}
/** A seam of a gun (world): its `seams` in its base's (or `seamsIn`'s) space. */
function seamPoint(f, i, out) {
  const s = f.seams?.[i];
  const par = f.seamsIn ?? f.base;
  if (!s || !par) return null;
  return out.set(s[0], s[1], s[2]).applyMatrix4(par.matrixWorld);
}

/** The gathers of one gun (the heavy form's two rigs gather together). */
function swarm(fx, d, f, rigs, dt, first) {
  const S = stOf(f), K = FORMS_FX;
  S.acc += dt * (first ? K.firstRate : K.rate) * (rigs.length > 1 ? 0.75 : 1);
  let n = Math.min(16, Math.floor(S.acc));
  S.acc -= n;
  const scale = Math.max(0.5, Math.min(2.5, d.drawScale ?? 1));
  while (n-- > 0) {
    const g = rigs[n % rigs.length];
    const T = restPoint(fx, g, _a);
    if (!T) continue;
    // (off his body: a point of his drawn torso or the gun's own joint, pushed out a little)
    const from = fx.lr() < 0.55 ? d.drawPoint?.('chest', _b) : (g.base ?? g.podN)?.getWorldPosition(_b);
    if (!from) continue;
    const r = fx.lrand(K.from[0], K.from[1]) * scale * 0.7, th = fx.lr() * Math.PI * 2, ph = fx.lrand(-0.6, 0.9);
    _c.set(from.x + Math.cos(th) * Math.cos(ph) * r, from.y + Math.sin(ph) * r * 0.8, from.z + Math.sin(th) * Math.cos(ph) * r);
    const life = fx.lrand(K.life[0], K.life[1]);
    const o = fx._rec(_c.x, _c.y, _c.z, life, K.size[0], K.size[1], CODE, CODE_C, CODE_END);
    o.vx = (T.x - _c.x) / life;
    o.vy = (T.y - _c.y) / life;
    o.vz = (T.z - _c.z) / life;
    o.alpha = 0.95;
    o.alphaEnd = 0.6;
    o.flicker = 0.35;
    fx._spawn(fx.add, o);
  }
}

/** Every frame (forms.js formsFrame): the swarm, the sparks, the lock, the sounds of each gun forming. */
export function formsFx(d, D, F, dt) {
  const fx = d?.fx;
  if (!fx || typeof fx._rec !== 'function' || !(dt > 0)) return;
  fx._drawing = (fx._drawing ?? 0) + 1;
  try {
    for (const f of F.list) {
      if (f.name === 'palm') continue;
      const rigs = f.name === 'heavy' ? [F.by.heavyArm, F.by.cannon].filter((r) => r?.parts?.length || r?.aims?.length) : [f];
      if (!rigs.length) continue;
      const S = stOf(f), grow = f.p > (f.prev ?? 0);
      if (f.p <= 0) {
        S.said = S.locked = false;
        S.acc = S.shapeAcc = 0;
        continue;
      }
      if (!grow) continue;
      const P0 = (rigs[0].muzzle ?? null)?.getWorldPosition?.(_a);
      if (!S.said) {
        S.said = true;
        const dur = Math.max(0.25, (F.t1 - F.t0) || 0.45);
        fx._say?.('fsForm', P0?.x ?? d.position.x, P0?.z ?? d.position.z, dur);
      }
      if (f.stage === 'gather') swarm(fx, d, f, rigs, dt, !F.seen?.[f.name]);
      else if (f.stage === 'shape') {
        S.shapeAcc += dt * FORMS_FX.spark;
        // a little of the swarm still arriving early in the shape
        if (f.p < 0.45) swarm(fx, d, f, rigs, dt * 0.4, false);
        while (S.shapeAcc >= 1) {
          S.shapeAcc -= 1;
          const g = rigs[Math.floor(fx.lr() * rigs.length) % rigs.length];
          const p = seamPoint(g, Math.floor(fx.lr() * (g.seams?.length ?? 1)), _b);
          if (p) fx.sparks?.(p.x, p.y, p.z, fx.lrand(-1, 1), fx.lrand(-1, 1), 2, 0.6);
        }
      } else if (f.stage === 'lock' && !S.locked) {
        S.locked = true;
        for (const g of rigs) {
          for (let i = 0; i < (g.seams?.length ?? 0); i++) {
            const p = seamPoint(g, i, _b);
            if (p) fx.sparks?.(p.x, p.y, p.z, fx.lrand(-1, 1), fx.lrand(-1, 1), FORMS_FX.burst, 0.9);
          }
        }
        if (P0) fx._light?.({ x: P0.x, y: P0.y, z: P0.z, color: L_WHITE, intensity: FORMS_FX.light.intensity, radius: FORMS_FX.light.radius, life: FORMS_FX.light.life, fade: FORMS_FX.light.life });
        fx._say?.('fsClamp', P0?.x ?? d.position.x, P0?.z ?? d.position.z);
      }
    }
  } catch (err) {
    console.error('[saint] forms fx', err);
  } finally {
    fx._drawing--;
  }
}

/** A reset: every gun's effect state cleared. */
export function formsFxReset(F) {
  for (const f of Object.values(F?.by ?? {})) if (f._fx) f._fx = null;
}
