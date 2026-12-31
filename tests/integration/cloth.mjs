// THE DRAWN BODY'S CLOTH (`?anatomy=`, its piece `cloth`: src/entities/enemies/duelist/drawnCloth.js, clothBody.js;
// ADR-boss-anatomy), on every duelist of the level registry.
//   HANGS   every point of it a number, nothing of it more than 2 cm under the floor, no stretch longer than it is cut: through a
//           move of each phase, the footwork round a hero, a fall, a place he did not walk to, a reset, his death, in steps of a
//           sixtieth and of a twentieth of a second, and through frames that are not drawn
//   SWITCH  turned off in the middle of a move, the build's own cloth is what is drawn again; turned on, the net's, and at once
//   DICE    what it builds takes nothing from the fight's Math.random
//
// (how well it hangs is scripts/bosses/clothMeter.mjs; that it changes nothing of the fight is anatomy.mjs `fight`)
//
// usage: node tests/integration/cloth.mjs <repoRoot> [level,level]
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(process.argv[2] || '.'), only = process.argv[3] ? process.argv[3].split(',') : null;
const out = (...a) => process.stdout.write(a.join(' ') + '\n');
let fails = 0;
const assert = (c, m) => { if (!c) { fails++; out('FAIL', m); } else out('ok  ', m); };
// (as in the game: the models a level ships come with the page, and only a page has an address)
const u = new URL('http://localhost:5173/?anatomy=cloth');
globalThis.location = { href: u.href, search: u.search, hash: '', host: u.host, hostname: u.hostname, port: u.port, origin: u.origin, pathname: '/', protocol: 'http:', assign() {}, replace() {}, reload() {} };
try { os.setPriority(5); } catch { /* (not allowed: as it is) */ }
const errors = new Set();
console.log = () => {};
console.warn = console.error = (...a) => { errors.add(a.map((x) => x?.stack ?? String(x)).join(' ').slice(0, 600)); };
const imp = (f) => import(pathToFileURL(path.join(ROOT, f)).href);
const { makeHarness } = await imp('tests/integration/moveHarness.mjs');
const { setLook } = await imp('src/entities/enemies/duelist/lookSwitch.js');
const { setContactMode } = await imp('src/combat/contact.js');
const { LEVELS } = await imp('src/levels/index.js');
const H = await makeHarness(ROOT), DT = 1 / 60;

/** A move of his that is hard on it: a somersault, a spin, a low sweep, a flight. */
const HARD = { ash: 'leapSpin', starless: 'dirge', ring: 'cometHeel', fox: 'moonLadder', grove: 'reedCutter', code: 'longLesson', city: 'flyBy', veil: 'axeHeel', foundry: 'scourge' };

async function hangs(level) {
  const t0 = performance.now();
  setContactMode('b');
  setLook('anatomy', 'cloth');
  const G = H.build(level, { bossSeed: 1 }), { game } = G, d = game.dragon, p = game.player;
  if (!d?.kit || !d.brain || !d.rig?.pelvis) return; // (the wyrm, the Hauler: no cloth on them)
  for (let i = 0; i < 4; i++) await new Promise((r) => setTimeout(r, 5)); // (the models' halves come by import)
  const tick = G.tick, up = d.update.bind(d), K = d.kit;
  d.update = (dt) => { up(dt); d.stepEnd(); };
  G.tick = (dt) => { d.stepBegin(); tick(dt); };
  const T = { frames: 0, bad: 0, low: 0, long: 0, far: 0, who: '' };
  let label = 'the start';
  const say = (k, v) => { if (v > (T[k + 'At']?.v ?? 0)) T[k + 'At'] = { v, label }; };
  const read = () => {
    const c = d.drawn?.B?.cloth;
    if (!c?.on) return;
    T.frames++;
    const floor = c.S.floor, size = c.S.size;
    for (const g of c.nets) {
      const { X, L, C } = g;
      for (let i = 0; i < X.length; i++) if (!Number.isFinite(X[i])) { T.bad++; T.who ||= `${g.kind} in ${label}`; return; }
      if (!g.seen) continue;
      for (let i = C; i < X.length / 3; i++) {
        const a = i * 3, b = a - C * 3, l = Math.hypot(X[a] - X[b], X[a + 1] - X[b + 1], X[a + 2] - X[b + 2]) - L[i];
        if (l > T.long) (T.long = l), say('long', l);
        const r = Math.hypot(X[a], X[a + 1], X[a + 2]);
        if (r > T.far) T.far = r;
      }
    }
    const under = (P, v) => {
      const y = P[v * 3 + 1];
      if (!(Math.abs(P[v * 3]) < 9 && Math.abs(y) < 9 && Math.abs(P[v * 3 + 2]) < 9)) { T.bad++; T.who ||= `a vertex in ${label}`; }
      if ((floor - y) * size > T.low) (T.low = (floor - y) * size), say('low', T.low);
    };
    for (const it of c.skin.items) if (it.on) for (let v = it.v0; v < it.v0 + it.n; v++) under(c.skin.pos, v);
    for (const { geo, list } of c.skin.over) for (const v of list) under(geo.attributes.position.array, v);
  };
  const run = (n, each, dt = DT) => {
    for (let i = 0; i < n; i++) {
      if (each?.(i) === false) return;
      p.hp = p.maxHp;
      G.tick(dt);
      read();
    }
  };
  const home = (dist) => {
    d.position.x = d.position.z = 0;
    d.yaw = Math.PI;
    p.debug.teleport(0, -dist);
    run(12, () => { p.debug.teleport(0, -dist); });
  };
  const move = (name, dt) => {
    home(3);
    if (!d.debug.trigger(name)) return false;
    const A = d.brain.act;
    run(480, () => d.brain.act === A, dt);
    return true;
  };
  run(12);
  game.flow.debug.toState('boss');
  d.debug.setAI(false);
  p.debug.god = true;
  run(30);
  const c = d.drawn?.B?.cloth, hard = K.MOVES[HARD[level]] ? HARD[level] : K.MOVE_NAMES[0];
  assert(!!c?.nets?.length, `${level} HANGS: ${c?.nets?.map((g) => `${g.kind} ${g.N}x${g.C}`).join(', ') || 'nothing of his is cloth'}`);
  if (!c?.nets?.length) return;

  // ---- DICE
  {
    const own = Math.random;
    let n = 0;
    const count = () => (n++, own());
    Math.random = count;
    const more = new c.constructor(d.drawn.B);
    try { more._build(); } finally { assert(n === 0 && Math.random === count, `${level} DICE: built again, it takes ${n} of the fight's Math.random`); Math.random = own; }
    more.skin?.dispose();
  }

  // ---- HANGS
  label = hard;
  move(hard);
  label = `${hard} at 20 fps`;
  move(hard, 0.05);
  label = 'his footwork';
  home(7);
  d.debug.setAI(true);
  run(130, (i) => { p.debug.teleport(Math.sin(i * 0.03) * 5, -Math.cos(i * 0.03) * 5); });
  d.debug.setAI(false);
  label = 'a fall to his knee';
  home(3);
  d.debug.postureBreak();
  run(100);
  run(12, null, 0.05);
  label = 'somewhere else';
  for (let i = 0; i < 4; i++) {
    d.position.x += 6;
    d.yaw += 2.4;
    d.drawn?.B?.teleported?.();
    run(6);
    d.position.z -= 9; // (and one nobody told it of)
    run(6);
  }
  label = 'frames that are not drawn';
  home(3);
  d.debug.trigger(hard);
  run(60, (i) => { game.visualStep = i % 3 === 0; });
  game.visualStep = true;
  run(20);
  for (let ph = 2; ph <= Math.max(1, K.maxPhase ?? 3); ph++) {
    label = `phase ${ph}`;
    if (d.debug.setForm) d.debug.setForm(ph); else { d.enterPhase(ph); d.phase = ph; }
    run(70);
    const w = (n) => { const v = K.MOVES[n].weight; return Array.isArray(v) ? v[ph - 1] ?? 0 : v ?? 0; }, first = K.MOVE_NAMES.find((n) => K.MOVES[n].phase === ph && !K.MOVES[n].transition && !K.MOVES[n].terrain && w(n) > 0);
    if (first) (label = `${first} P${ph}`), move(first);
  }

  // ---- SWITCH
  {
    label = 'the switch';
    home(3);
    d.debug.trigger(hard);
    run(24);
    const { items, over, parts = [] } = c.skin;
    setLook('anatomy', '0');
    G.tick(DT);
    const left = items.filter((it) => it.mesh.userData.soft).length, still = parts.filter(({ o }) => o.parent).length, gone = items.filter((it) => !it.G && it.mesh.layers.mask === 0).length;
    assert(!left && !still && !gone && !d.drawn, `${level} SWITCH: off, his own ${items.length + over.length} pieces are drawn again${left + still + gone ? `, but ${left} are left out, ${still} of the net's still are` : ''}`);
    run(10);
    setLook('anatomy', 'cloth');
    G.tick(DT);
    G.tick(DT);
    const n = d.drawn?.B?.cloth;
    assert(n?.on && n.nets.every((g) => g.X.every(Number.isFinite)), `${level} SWITCH: on again in the middle of a move, it hangs`);
    run(20);
  }
  label = 'a reset';
  d.reset();
  run(40);
  label = 'his death';
  game.flow.debug.toState('boss');
  d.debug.setAI(false);
  home(3);
  d.debug.kill();
  run(150);

  assert(T.frames > 700 && T.bad === 0, `${level} HANGS: ${T.frames} frames, every point a number${T.bad ? `, but ${T.bad}: ${T.who}` : ''} (${((performance.now() - t0) / 1000).toFixed(0)} s)`);
  assert(T.low < 0.02, `${level} HANGS: at most ${(T.low * 100).toFixed(1)} cm under the floor${T.low >= 0.02 ? ` (${T.lowAt.label})` : ''}`);
  assert(T.long < 0.004, `${level} HANGS: no stretch over ${(T.long * 1000).toFixed(1)} mm longer than it is cut${T.long >= 0.004 ? ` (${T.longAt.label})` : ''}`);
  assert(T.far < 2.6, `${level} HANGS: none of it further than ${T.far.toFixed(2)} m from where it is sewn`);
}

for (const { id } of LEVELS) if (!only || only.includes(id)) await hangs(id);
setLook('anatomy', '0');
const own = [...errors].filter((e) => /cloth/i.test(e));
assert(!own.length, `no word of trouble from it${own.length ? ':\n' + own.join('\n') : ''}`);
out(fails ? `${fails} FAILED` : 'all good');
process.exit(fails ? 1 : 0);
