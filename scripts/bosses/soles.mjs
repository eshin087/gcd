// node scripts/bosses/soles.mjs [level ...] [--slots=3] [--root=<checkout>]: the drawn sole of each duelist, off his own meshes, in his foot
// joint's space (model metres): how far under the ankle it lies at the heel, the ball and the toes, where it begins and ends
// (duelist/soles.js is written from it), and how far under the floor it stands as he stands.
import path from 'node:path';
import { Rig } from '../moves/sheet.mjs';
import { slot } from './film.mjs';

const args = process.argv.slice(2), opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const picked = args.filter((a) => !a.startsWith('--')), levels = picked.length ? picked : ['ash', 'starless', 'ring', 'fox', 'grove', 'code', 'city', 'veil', 'foundry'];
const root = path.resolve(opt.root ?? '.');
const turn = await slot();
const rig = new Rig({ port: 5910 + turn.i * 10, cdp: 9910 + turn.i * 10, size: [1280, 720], seed: 633, outRoot: path.resolve('.moves/overhaul/bench') });
await rig.start();
try {
  for (const level of levels) {
    await rig.load(root, level, opt.query ?? '');
    const r = await rig.eval(`(async () => {
      const { createViews } = await import('/scripts/bosses/geometry.js');
      const g = window.__game, d = g.dragon;
      d.debug.setAI?.(false);
      __tick(1/60, 50);
      const out = {};
      for (const ph of [1, 2, 3, 4]) {
        if (ph > (d.kit?.maxPhase ?? 3)) break;
        if (ph > 1) { d.debug.setForm ? d.debug.setForm(ph) : (d.enterPhase?.(ph), d.phase = ph); __tick(1/60, 60); }
        const V = createViews(g, { width: 64, height: 64, actor: d, soles: true });
        const L = d.lean, on = L?.on;
        if (L) L.on = false;
        d.object3d.updateMatrixWorld(true);
        V.collect();
        if (L) L.on = on;
        const o = out['P' + ph] = { scale: d.drawScale };
        for (const s of ['R', 'L']) {
          const S = V.soles[s]; if (!S) { o[s] = null; continue; }
          const m = d.rig.legs[s].foot.matrixWorld.clone().invert(), e = m.elements, b = {};
          let floor = 9, zmin = 9, zmax = -9, low = 9;
          const P = [];
          for (let i = 0; i < S.pts.length; i += 3) {
            const x = S.pts[i], y = S.pts[i + 1], z = S.pts[i + 2];
            floor = Math.min(floor, y);
            const ly = e[1] * x + e[5] * y + e[9] * z + e[13], lz = e[2] * x + e[6] * y + e[10] * z + e[14];
            P.push([ly, lz]); low = Math.min(low, ly);
          }
          for (const [ly, lz] of P) { if (ly > low + 0.05) continue; zmin = Math.min(zmin, lz); zmax = Math.max(zmax, lz); const k = (Math.round(lz / 0.02) * 0.02).toFixed(2); b[k] = Math.min(b[k] ?? 9, ly); }
          o[s] = { floor: +floor.toFixed(3), low: +low.toFixed(3), from: +zmin.toFixed(3), to: +zmax.toFixed(3), by: Object.fromEntries(Object.entries(b).sort((a, c) => a[0] - c[0]).map(([k, v]) => [k, +v.toFixed(3)])) };
        }
        V.dispose?.();
      }
      return out;
    })()`, 60000);
    for (const [ph, o] of Object.entries(r)) for (const s of ['R', 'L']) console.log(level, ph, 'x' + (o.scale ?? 1).toFixed(3), s, o[s] ? `floor ${o[s].floor} low ${o[s].low} z ${o[s].from}..${o[s].to} | ${Object.entries(o[s].by).map(([k, v]) => k + ':' + v).join(' ')}` : 'none');
  }
} finally {
  await rig.stop();
  turn.free();
}
