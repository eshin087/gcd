import * as THREE from 'three';
import { leadedAt, glassFigure } from './glassArt.js';

// THE WINDOWS' LIGHT (ADR-saint-cathedral): the sun behind one wall of stained glass throws its saints and angels
// across the floor in colour. The wall's windows are rastered into a texture in the wall's own plane (u along world
// z, v up; glassArt.js draws them, leads and all) and the shared lighting (shaderLib.js `glassAt`, in lightAt) lights
// every surface by the colour where the ray from it back toward the sun (uMoonDir) crosses that wall: the floor, the
// pews, the pillars' sunward faces, the hero and the boss as they walk through it. The sun's way is the level's own
// (its light by phase moves it: the pools slide as the afternoon goes on). A window that breaks goes dark on the
// floor (`kill`), and comes back on the reset (`restore`).
//
//   const L = createGlassLight({ x, z0, z1, h, windows: [{ z, y0, w, hs, fig }] })
//   L.apply(U)            hand the texture and the wall to the shared uniforms (U.uGlass, uGlassWall); strength 0
//   L.set(U, rgb, k)      the light's tint and strength now (k 0: no window light)
//   L.kill(i) / L.restore(i)   window i's light out / back (one upload)
//   L.off(U)              the shared uniforms back as a level without windows leaves them
// Built once per set; nothing per frame but the tint.

/** Texels a metre (the floor sees a window stretched by the sun's slant: ~7 cm a texel keeps the leads). */
const PER_M = 15;

export function createGlassLight({ x, z0, z1, h, windows }) {
  const W = Math.max(8, Math.round((z1 - z0) * PER_M)), H = Math.max(8, Math.round(h * PER_M));
  const data = new Uint8Array(W * H * 4);
  const owner = new Int16Array(W * H).fill(-1);
  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  const c = [0, 0, 0];
  const paint = (i, on) => {
    const win = windows[i];
    const a = win.w / 2, top = win.y0 + win.hs + a * Math.sqrt(3);
    const j0 = Math.max(0, Math.floor((win.y0 / h) * H)), j1 = Math.min(H - 1, Math.ceil((top / h) * H));
    const i0 = Math.max(0, Math.floor(((win.z - a - z0) / (z1 - z0)) * W)), i1 = Math.min(W - 1, Math.ceil(((win.z + a - z0) / (z1 - z0)) * W));
    for (let j = j0; j <= j1; j++) {
      const y = ((j + 0.5) / H) * h;
      for (let k = i0; k <= i1; k++) {
        const z = z0 + ((k + 0.5) / W) * (z1 - z0);
        // (seen from inside a west window, its art's x runs toward -z: cathedralProps.js places the panes so)
        const id = leadedAt(win.z - z, y - win.y0, win.w, win.hs, win.fig, c);
        if (id < 0) continue;
        const t = j * W + k, o = t * 4;
        owner[t] = i;
        data[o] = on ? Math.min(255, Math.round(c[0] * 255)) : 0;
        data[o + 1] = on ? Math.min(255, Math.round(c[1] * 255)) : 0;
        data[o + 2] = on ? Math.min(255, Math.round(c[2] * 255)) : 0;
        data[o + 3] = 255;
      }
    }
    tex.needsUpdate = true;
  };
  const lit = windows.map(() => true);
  windows.forEach((w, i) => {
    w.fig = w.fig ?? glassFigure(i);
    paint(i, true);
  });
  return {
    tex,
    windows,
    apply(U) {
      if (!U?.uGlass) return;
      U.uGlass.value = tex;
      U.uGlassWall.value.set(x, z0, z1 - z0, h);
      U.uGlassTint.value.w = 0;
    },
    set(U, rgb, k) {
      const T = U?.uGlassTint?.value;
      if (!T) return;
      T.set(rgb[0], rgb[1], rgb[2], Number.isFinite(k) ? Math.max(0, k) : 0);
    },
    lit: (i) => !!lit[i],
    kill(i) {
      if (!lit[i]) return;
      lit[i] = false;
      paint(i, false);
    },
    restore(i) {
      if (lit[i]) return;
      lit[i] = true;
      paint(i, true);
    },
    off(U) {
      if (U?.uGlassTint) U.uGlassTint.value.w = 0;
    },
    /** Texels a window owns (the tests). */
    owned: (i) => {
      let n = 0;
      for (let t = 0; t < owner.length; t++) if (owner[t] === i) n++;
      return n;
    },
  };
}
