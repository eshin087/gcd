// The same fight, played in the real page by two builds of the bosses' bodies, compared frame by frame (ADR-boss-anatomy):
// what is drawn may differ, what is fought may not. Real level, shipped models, the contact pass on, the boss's own mind, a hero
// who runs in, cuts, rolls and parries by a script; the same seeds and the same inputs on every side.
//
//   node scripts/bosses/parity.mjs [level,level] [--secs=30] [--seeds=1,2] [--phase=2] [--previous=<checkout of the old build>]
//        [--moves]   instead of a fight: every move of that phase, one after the other, a hero before him who rolls and parries
//        [--acts]    name what was seen
//        [--looks=a] only that side of this checkout, not both
//        [--aside=1] ?anatomy=a with the body he is drawn in that many metres beside the one the fight is played on: whatever of the
//                    fight reads the wrong one is told at once, and not when a few centimetres happen to matter
//
// Sides: this checkout with ?anatomy=0 and with ?anatomy=a, and, given --previous, that checkout as it is.
// (tests/integration/anatomy.mjs . fight does the same headless, on the older figures and without the contact pass.)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Rig } from '../moves/sheet.mjs';
import { slot } from './film.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2), opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const [k, ...v] = a.slice(2).split('='); return [k, v.length ? v.join('=') : '1']; }));
const levels = (args.find((a) => !a.startsWith('--')) ?? 'ash,starless,ring,fox,grove,code,city,veil,foundry,cinderwood,interchange').split(',');
const secs = Number(opt.secs ?? 30), seeds = String(opt.seeds ?? '1').split(',').map(Number), phase = Number(opt.phase ?? 0);

/** In the page: `secs` of a fight → a row a frame, and the events heard. */
const PLAY = `(async (secs, seed, phase, all, aside) => {
  const g = __game, d = g.dragon, p = g.player, I = g.input;
  const rng = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const mind = rng(seed * 7919 + 3), fx = rng(seed * 104729 + 11), hero = rng(seed * 31 + 7);
  __tick(1 / 60, 20);
  await new Promise((r) => setTimeout(r, 300)); // (a model's own clips come in by import())
  g.flow.debug.toState('boss');
  __tick(1 / 60, 2);
  if (phase > 1) { d.debug.setForm ? d.debug.setForm(phase) : d.enterPhase?.(phase); __tick(1 / 60, 30); }
  // what the fight rolls comes from one stream, what is only seen from another (how many dice a spark takes is nobody's fight)
  let deep = 0;
  Math.random = () => (deep > 0 ? mind() : fx());
  const own = (o, k) => { if (!o || typeof o[k] !== 'function') return; const f = o[k].bind(o); o[k] = (...a) => { deep++; try { return f(...a); } finally { deep--; } }; };
  own(d.brain ?? d.ai, 'update');
  own(p, 'update');
  own(g.flow, 'update');
  own(d.debug, 'trigger');
  // (a burn on the ground too: how many letters of it catch hangs on where the beam is SEEN to end)
  for (const O of [d.fx, g.world?.scorch]) for (let P = O; P && P !== Object.prototype; P = Object.getPrototypeOf(P)) {
    for (const k of Object.getOwnPropertyNames(P)) {
      const q = Object.getOwnPropertyDescriptor(P, k);
      if (k === 'constructor' || typeof q.value !== 'function' || Object.prototype.hasOwnProperty.call(O, k)) continue;
      const f = O[k];
      O[k] = function (...a) { const was = deep; deep = 0; try { return f.apply(this, a); } finally { deep = was; } };
    }
  }
  const heard = [], ev = g.events, emit = ev.emit.bind(ev);
  // (and what a blow breaks: which piece, where, how hard)
  const hit = (e) => ['world:' + e.kind, e.id, e.by, ...[e.x, e.y, e.z, e.power].map((x) => Math.round(x * 1e3) / 1e3)].join(' ');
  // (Anselm's guns unfold in the hand that is drawn, and fold on its way home: the sound of that is not of the fight)
  const drawn = (n, e) => n === 'dragon:spell' && /^fs(Form|Clamp)$/.test(e?.name);
  ev.emit = (n, ...a) => {
    if (/^(combat|dragon|player):/.test(n) && !drawn(n, a[0])) heard.push(n);
    else if (n === 'world:impact' && a[0]?.by !== 'world') heard.push(hit(a[0]));
    return emit(n, ...a);
  };
  p.debug.god = true;
  const D = d.drawn;
  let beside = 0;
  if (aside && D?.put && D.vecs) {
    const put = D.put;
    D.put = function (look) {
      const was = this.on;
      put.call(this, look);
      if (was || !this.on) return;
      beside++;
      d.rig.body.position.x += aside;
      for (const v of this.vecs) d[v].x += aside;
      d.object3d.updateMatrixWorld(true);
    };
  }
  const r5 = (x) => (Number.isFinite(x) ? Math.round(x * 1e5) / 1e5 : String(x)), rows = [], acts = new Set();
  let keep = null;
  const tap = (c) => { I.setVirtual(c, true); keep = c; };
  // (--moves: his own mind sleeps, each of his moves is started by name where a hero would meet it)
  const names = all ? d.debug.abilities().map((x) => x.name) : [];
  let ni = 0, wait = 30, held = 0;
  d.debug.setAI?.(!all); // (the page's rig puts him to sleep as it loads)
  for (let i = 0; all ? ni < names.length || wait > 0 || held : i < secs * 60; i++) {
    if (all) {
      const busy = d.brain ? !!d.brain.act : !/^(idle|none|-|null|undefined|walk|wait|loco|stalk|combat|circle|approach|robot|hover)?$/i.test(String(d.debug.currentAction?.() ?? ''));
      if (held && (!busy || ++held > 60 * 14)) { held = 0; wait = 24; }
      if (!held && wait > 0 && --wait === 0 && ni < names.length) {
        p.debug.teleport(d.position.x + 3.2 * Math.sin(d.yaw), d.position.z + 3.2 * Math.cos(d.yaw));
        d.hp = d.maxHp;
        let ok = false;
        try { ok = d.debug.trigger(names[ni]); } catch { /* it needs what is not there */ }
        ni++;
        if (ok === false) wait = 1; else held = 1;
      }
      if (i > 60 * 400) break;
    }
    if (keep) { I.setVirtual(keep, false); keep = null; }
    const roll = hero(), dx = d.position.x - p.position.x, dz = d.position.z - p.position.z, dist = Math.hypot(dx, dz);
    p.debug.setAim?.({ x: d.position.x, z: d.position.z });
    I.setVirtualAxis(dist > 3 ? dx / dist : 0, dist > 3 ? -dz / dist : 0);
    // (he comes at him for three seconds, then lets him come for five: a boss who is cut without a pause only wards)
    if (!all && i % 480 < 180 && i % 17 === 0 && roll < 0.5) tap('Mouse0');
    else if (i % 41 === 0) tap(roll < 0.5 ? 'Space' : 'Mouse2');
    if (i % 240 === 239 && d.hp < d.maxHp * 0.3) d.hp = d.maxHp * 0.6;
    p.hp = p.maxHp;
    __tick(1 / 60, 1);
    let act = '-';
    try { act = String(d.brain?.act?.name ?? d.brain?.react?.kind ?? d.debug.currentAction?.() ?? '-'); } catch { /* none now */ }
    acts.add(act);
    rows.push([d.mode ?? '', act, r5(d.brain?.act?.t ?? d.brain?.modeT ?? 0), r5(d.position.x), r5(d.drawn?.on ? d.drawn.high.a : d.position.y), r5(d.position.z), r5(d.yaw), r5(d.hp), r5(d.posture ?? 0), p.state, r5(p.position.x), r5(p.position.y), r5(p.position.z), r5(p.yaw), heard.length].join('|'));
  }
  I.releaseVirtual();
  return { rows, heard, acts: [...acts], on: !!d.drawn?.on, looks: typeof d.drawn, beside };
})`;

const turn = await slot(), rig = new Rig({ port: 5700 + turn.i * 10, cdp: 9700 + turn.i * 10, size: [480, 270], seed: 633, outRoot: path.resolve('.moves/overhaul/parity') });
let bad = 0;
await rig.start();
try {
  for (const level of levels) for (const seed of seeds) {
    const sides = String(opt.looks ?? '0,a').split(',').map((k) => [k, REPO, 'anatomy=' + k]);
    if (opt.previous) sides.unshift(['previous', path.resolve(opt.previous), '']);
    let base = null;
    for (const [name, root, query] of sides) {
      const t0 = Date.now();
      await rig.load(root, level, query);
      const r = await rig.eval(`${PLAY}(${secs}, ${seed}, ${phase}, ${!!opt.moves}, ${name === 'a' ? Number(opt.aside ?? 0) : 0})`);
      if (rig.lastError) console.log(`     ${level} ${name}: ${rig.lastError.split('\n')[0]}`);
      if (!base) { base = { name, ...r }; continue; }
      const i = r.rows.findIndex((x, n) => x !== base.rows[n]), e = r.heard.findIndex((x, n) => x !== base.heard[n]);
      const same = i < 0 && e < 0 && r.heard.length === base.heard.length;
      if (!same) bad++;
      console.log(`${same ? 'ok  ' : 'FAIL'} ${level} seed ${seed}${phase ? ` phase ${phase}` : ''}: ?anatomy=${name}${r.on ? ` (its own body${r.beside ? `, ${opt.aside} m beside him in ${r.beside} steps` : ''})` : ''} against ${base.name === 'previous' ? 'the previous build' : `?anatomy=${base.name}`}: ${same ? `${r.rows.length} frames and ${r.heard.length} events the same, ${r.acts.length} of his moves and states${opt.acts ? `: ${r.acts.join(' ')}` : ''}` : i < 0 ? `the events part at ${e}: ${base.heard[e]} / ${r.heard[e]}` : `apart from frame ${i}`} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
      if (i >= 0) console.log(`       ${base.rows[i]}\n       ${r.rows[i]}`);
      if (e >= 0) console.log(`       the first event that is not the same: ${base.heard[e] ?? 'none'}\n         here: ${r.heard[e] ?? 'none'}`);
    }
  }
} finally {
  await rig.stop();
  turn.free();
}
console.log(bad ? `${bad} apart` : 'all the same');
process.exit(bad ? 1 : 0);
