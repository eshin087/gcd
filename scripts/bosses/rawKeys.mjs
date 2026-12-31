// THE KEYS OF A DUELIST'S MOVES AS THEY ARE KEYED: no foot planner, no layer of the drawn body, no clock of its own. What leaps here
// leaps because its keys do (two beats' keys laid one between the other, a hold let go in a frame), and is mended there.
//
//   node scripts/bosses/rawKeys.mjs <level> [move,move|all] [phase|all]              where a limb leaps: its way in one frame against
//        the frames beside it, worst first (`into`: the last of the way into a blow, a whip)
//   … --home                                                                         ways home after the last blow that rush, against
//        the keys the fight has
//   … <t0-t1> [bodyY,yaw,rH.x,…]                                                     the channels (cm, degrees), every --step=ms (16.667);
//        `up`: how high the clip has his root, `hips`: his hips over the street with that
//   --old: the fight's own keys · --worst=60 · --feet: the feet too (where they go is the planner's) · --root=<checkout>
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const args = process.argv.slice(2), pos = args.filter((a) => !a.startsWith('--'));
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const [k, ...v] = a.slice(2).split('='); return [k, v.join('=') || '1']; }));
const ROOT = path.resolve(opt.root ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '../..'));
const [level, move = 'all', ph = 'all', span, ch = 'yaw,pitch,roll,bodyY,rH.x,rH.y,rH.z,lH.x,lH.y,lH.z,swD.x,swD.y,swD.z'] = pos;
if (!level) { console.log('which level? ash starless ring fox grove code city veil foundry'); process.exit(1); }
globalThis.location = { href: 'http://localhost/', search: '', hash: '', host: 'localhost', hostname: 'localhost', port: '', origin: 'http://localhost', pathname: '/', protocol: 'http:' };
const imp = (f) => import(pathToFileURL(path.join(ROOT, f)).href);
const out = [];
process.on('exit', () => fs.writeSync(1, out.join('\n') + '\n'));
console.log = console.warn = console.error = () => {}; // (the game's own)

const { makeHarness } = await imp('tests/integration/moveHarness.mjs');
const H = await makeHarness(ROOT);
(await imp('src/entities/enemies/duelist/lookSwitch.js')).setLook('anatomy', 'a');
const { P, N } = await imp('src/entities/player/anim.js');
const { upAt } = await imp('src/entities/enemies/duelist/footwork.js');
const G = H.build(level, { bossSeed: 1 }), d = G.game.dragon, tick0 = G.tick, upd = d.update.bind(d);
d.update = (dt) => { upd(dt); d.stepEnd(); };
G.tick = (dt) => { d.stepBegin(); tick0(dt); };
for (let i = 0; i < 12; i++) G.tick(1 / 60);
await new Promise((r) => setTimeout(r, 30)); // (a model's own clips come in by import())
G.game.flow.debug.toState('boss');
d.debug.setAI(false);
G.game.player.debug.god = true;
for (let i = 0; i < 30; i++) G.tick(1 / 60);
let STAGE = {};
try { STAGE = (await imp(`scripts/bosses/stage/${level}.js`)).stages; } catch { /* he has none */ }

const RD = { time: 0, recoil: 0, t: 0, off: { az: 0, el: 0 }, player: null }, F = 1 / 120;
const DEG = new Set(['pitch', 'yaw', 'roll', 'pelvX', 'pelvY', 'pelvZ', 'spX', 'spY', 'spZ', 'hdX', 'hdY', 'hdZ', 'rFy', 'lFy']);
const at3 = (o, i, k = 1) => [o[i] * k, o[i + 1] * k, o[i + 2] * k], far = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
const spin = (o, c, r) => [Math.sin(o[P[c]]) * r, Math.cos(o[P[c]]) * r]; // (a turn as the way of a point that far out, m)
const WAY = {
  body: (o) => at3(o, P.bodyX), rH: (o) => at3(o, P.rH), lH: (o) => at3(o, P.lH), blade: (o) => at3(o, P.swD, 0.6), flat: (o) => at3(o, P.swF, 0.3),
  yaw: (o) => spin(o, 'yaw', 0.4), pitch: (o) => spin(o, 'pitch', 0.8), roll: (o) => spin(o, 'roll', 0.8), hips: (o) => spin(o, 'pelvY', 0.4), spine: (o) => spin(o, 'spY', 0.4),
  ...(opt.feet ? { rF: (o) => at3(o, P.rF), lF: (o) => at3(o, P.lF) } : null),
};
/** The most each of these goes in a 60th after the last blow: a body goes home at 2 to 4 cm, a hand at 5 to 10. */
const HOME = { body: 5, rH: 13, lH: 13, yaw: 9, rF: 16, lF: 16 };
HOME.f = { rF: (o) => at3(o, P.rF), lF: (o) => at3(o, P.lF) };
const LIM = Object.keys(HOME).filter((k) => k !== 'f'), read = (k) => WAY[k] ?? HOME.f[k];

const names = d.kit.MOVE_NAMES.filter((n) => move === 'all' || move.split(',').includes(n)), found = [], not = [];
for (let p = 1; p <= (d.kit.maxPhase ?? 3); p++) {
  if (p > 1) {
    d.debug.setForm ? d.debug.setForm(p) : (d.enterPhase(p), (d.phase = p));
    for (let i = 0; i < 40; i++) G.tick(1 / 60);
  }
  if (ph !== 'all' && !ph.split(',').includes(String(p))) continue;
  for (const n of names) {
    const def = d.kit.MOVES[n];
    if ((def.phase ?? 1) > p) continue;
    d.brain.stop?.();
    d.position.x = d.position.z = 0;
    d.yaw = Math.PI;
    d.anim.teleported?.();
    G.game.player.debug.teleport(0, -(STAGE[n]?.dist ?? 3));
    for (let i = 0; i < 4; i++) G.tick(1 / 60);
    try { STAGE[n]?.before?.({ g: G.game, d, tick: () => G.tick(1 / 60), stand: (x, z) => G.game.player.debug.teleport(x, z), phase: p }); } catch { /* as it is */ }
    if (!d.debug.trigger(n) && !d.brain.startAct(n, p)) { not.push(`${n} P${p}`); continue; }
    const A = d.brain.act, C = d.brain.clip, D = opt.old ? C : d.drawn.clipOf(C), kit = D?.kit ?? C?.kit;
    if (!A || !kit?.evalClip) { not.push(`${n} P${p}`); continue; }
    const o = new Float32Array(N), blows = A.beats.map((b) => b.impact), end = D.dur ?? 1, say = `${n} P${p}`;
    if (span) {
      const [t0, t1] = span.split('-').map(Number), L = ch.split(',');
      out.push(`${say} blows ${blows.map((b) => b.toFixed(2)).join(' ')} end ${end.toFixed(2)}`, '      t ' + L.map((c) => c.padStart(7)).join(''));
      for (let t = t0; t <= t1 + 1e-6; t += Number(opt.step ?? 16.667) / 1000) {
        kit.evalClip(o, D, t, RD);
        const up = 100 * (D.up ? upAt(D.up, t) : 0), hips = up + 100 * (d.kit.drawScale ?? d.kit.scale ?? 1) * (0.94 + o[P.bodyY]);
        out.push(`${t.toFixed(4).padStart(7)} ` + L.map((c) => { if (c === 'up' || c === 'hips') return (c === 'up' ? up : hips).toFixed(1).padStart(7); const [m, k] = c.split('.'), v = o[P[m] + (k ? 'xyz'.indexOf(k) : 0)]; return ((DEG.has(m) ? 180 / Math.PI : 100) * v).toFixed(1).padStart(7); }).join(''));
      }
      continue;
    }
    if (opt.home) {
      const last = blows[blows.length - 1] ?? 0, top = (clip) => {
        const m = {};
        let q = null;
        for (let t = last + 0.12; t <= end; t += 1 / 60) {
          (clip.kit ?? kit).evalClip(o, clip, t, RD);
          const now = LIM.map((k) => read(k)(o));
          if (q) LIM.forEach((k, j) => { const v = 100 * far(now[j], q[j]); if (v > (m[k]?.[0] ?? 0)) m[k] = [v, t]; });
          q = now;
        }
        return m;
      }, a = top(D), b = top(C), bad = LIM.filter((k) => a[k] && a[k][0] > HOME[k] && a[k][0] > 1.5 * (b[k]?.[0] ?? 0));
      if (bad.length) found.push([Math.max(...bad.map((k) => a[k][0] / HOME[k])), `${say} (last blow ${last.toFixed(2)}, end ${end.toFixed(2)}): ` + bad.map((k) => `${k} ${a[k][0].toFixed(0)} @${a[k][1].toFixed(2)} (the fight's ${(b[k]?.[0] ?? 0).toFixed(0)})`).join(' · ')]);
      continue;
    }
    const K = Object.keys(WAY), at = [];
    for (let t = 0; t <= end; t += F) { kit.evalClip(o, D, t, RD); at.push(K.map((k) => WAY[k](o))); }
    K.forEach((k, j) => {
      for (let i = 4; i < at.length - 6; i++) {
        // (its way in the frame from i to i + 2, and in the two frames beside it)
        const m = far(at[i + 2][j], at[i][j]), a = far(at[i][j], at[i - 2][j]), b = far(at[i + 4][j], at[i + 2][j]);
        if (m < 0.2 || m < 2.2 * Math.max(a, b) || m < far(at[i + 3][j], at[i + 1][j]) || m <= far(at[i + 1][j], at[i - 1][j])) continue;
        const t = (i + 1) * F, tc = blows.reduce((q, x) => (Math.abs(x - t) < Math.abs(q - t) ? x : q), 99), by = t - tc;
        const into = by <= 0 && by > -0.035;
        found.push([into ? m * 0.01 : m, `${say} @${t.toFixed(2)} ${k} ${(a * 100).toFixed(0)}>${(m * 100).toFixed(0)}>${(b * 100).toFixed(0)} cm${tc > 90 ? '' : ` (blow ${by >= 0 ? '+' : ''}${by.toFixed(2)})`}${into ? ' into' : ''}`]);
      }
    });
  }
}
if (!span) {
  found.sort((a, b) => b[0] - a[0]);
  out.push(`${level}: ${found.length} ${opt.home ? 'ways home that rush (cm in a 60th)' : `leaps in the keys (${found.filter((f) => f[1].endsWith('into')).length} of them into a blow)`}`, ...found.slice(0, Number(opt.worst ?? 60)).map((f) => '  ' + f[1]));
}
if (not.length) out.push(`  not started: ${not.join(', ')}`);
process.exit(0);
