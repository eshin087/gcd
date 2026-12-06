// The clash gust (`?gust=`, world/life/clashGust.js + windRing.js; ADR-clash-gust): a big clash's ring of air.
// Run: node tests/integration/life.mjs . gust

const quiet = (w) => {
  for (const F of w.life.wind.fronts) F.on = false;
  w.life.wind._next = 1e9;
};
const uni = (w) => w.U.uWindFronts.value.map((v) => [v.x, v.y, v.z, v.w].map((n) => +n.toFixed(6)).join(',')).join('|');
const rings = (w) => w.life.wind.fronts.filter((F) => F.on && F.ring);

export default {
  /** With the switch at 0 the parries, clashes and locks change nothing: the same uniforms, the same stream. */
  async off(T) {
    const { setGust } = await T.imp('src/world/life/clashGust.js');
    setGust('0');
    const run = (fire) => {
      const w = T.build('cinderwood', 'all', { state: 'boss' });
      w.step(1);
      const p = w.game.player.position;
      for (let i = 0; i < 6; i++) {
        if (fire) {
          w.emit('player:parry', { tell: 'normal', perfect: i % 2 === 1, clash: i, x: p.x, y: 1, z: p.z - 1 });
          w.emit('combat:clash', { heavy: true, x: p.x, y: 1, z: p.z - 1 });
          w.emit('player:lock', { phase: 'start' });
        }
        w.step(0.4);
      }
      return { u: uni(w), seed: w.life._seed, rings: w.life.clashGust.stat.rings, c: w.counts() };
    };
    const a = run(false), b = run(true);
    T.assert(b.rings === 0, `no ring is sent (${b.rings})`);
    T.assert(a.u === b.u, 'the wind uniforms are the same with and without the fight');
    T.assert(a.seed === b.seed, "the living world's stream is not moved");
    T.assert(a.c.own === b.c.own && a.c.pools === b.c.pools, `no letters or pools of its own (${b.c.pools} pools, ${b.c.own} letters both ways)`);
  },

  /** On: a parry sends a ring from the crossing; it pushes the air outward, reaches the shader, grows and expires. */
  async parry(T) {
    const { setGust } = await T.imp('src/world/life/clashGust.js');
    setGust('a');
    try {
      const w = T.build('cinderwood', 'all', { state: 'boss' });
      w.step(1);
      quiet(w);
      w.step(0.1);
      const p = w.game.player.position, cx = p.x, cz = p.z - 1;
      w.emit('player:parry', { tell: 'normal', perfect: true, clash: 1, x: cx, y: 1, z: cz });
      const R = rings(w);
      T.assert(R.length === 1, `a perfect parry sends one ring (${R.length})`);
      const F = R[0];
      T.assert(F && Math.hypot(F.cx - cx, F.cz - cz) < 1e-6 && F.pos < 1, `it starts on the crossing (r ${F?.pos?.toFixed(2)} m)`);
      T.assert(F && F.env === 1, 'at full strength at once (no swell)');
      w.step(1 / 60);
      const slot = w.life.wind.fronts.indexOf(F), A = w.U.uWindFronts.value[slot * 2], B = w.U.uWindFronts.value[slot * 2 + 1];
      T.assert(B.w >= 1 && A.w > 0 && Math.abs(A.x - cx) < 1e-6, `the shaders get it as a ring (B.w ${B.w.toFixed(2)}, strength ${A.w.toFixed(2)})`);
      // the air at its edge runs outward from the crossing, on every side
      w.step(0.25);
      const o = { x: 0, z: 0, k: 0 };
      const base = w.life.wind.at(cx + 40, cz + 40, { x: 0, z: 0, k: 0 });
      let out = 0;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2, r = F.pos - 0.2;
        const v = w.life.wind.at(cx + Math.cos(a) * r, cz + Math.sin(a) * r, o);
        const ox = v.x - base.x, oz = v.z - base.z;
        if (ox * Math.cos(a) + oz * Math.sin(a) > 0.5) out++;
      }
      T.assert(out >= 7, `the air at its edge runs outward on ${out} of 8 sides (radius ${F.pos.toFixed(1)} m)`);
      T.assert(w.life.wind.at(cx + F.pos - 0.2, cz, o).k < 0.01, `it adds nothing to k: the air's sound stays as it was (k ${o.k.toFixed(3)})`);
      const r1 = F.pos;
      w.step(0.25);
      T.assert(F.pos > r1, `it grows (${r1.toFixed(1)} → ${F.pos.toFixed(1)} m)`);
      w.step(2.5);
      T.assert(rings(w).length === 0, 'and expires');
      T.assert(w.U.uWindFronts.value[slot * 2].w === 0, 'its uniform slot is empty again');
      T.assert(w.counts().random === 0, 'never Math.random');
    } finally {
      setGust('0');
    }
  },

  /** A perfect parry pushes more than a plain one; the clash dance's run adds; a lock crossing the same moment merges. */
  async kinds(T) {
    const { setGust } = await T.imp('src/world/life/clashGust.js');
    setGust('a');
    try {
      const w = T.build('ash', 'wind', { state: 'boss' });
      w.step(1);
      quiet(w);
      const G = w.life.clashGust, W = w.life.wind;
      const s = (kind, k = 1) => {
        quiet(w);
        const slot = G.ring(0, 0, kind, k);
        return { s: W.fronts[slot].strength, end: W.fronts[slot].end };
      };
      const plain = s('parry'), perfect = s('perfect'), blast = s('blast');
      T.assert(perfect.s > plain.s && perfect.end > plain.end, `perfect ${perfect.s}/${perfect.end} m > plain ${plain.s}/${plain.end} m`);
      T.assert(blast.s >= perfect.s && blast.end > perfect.end, `a blast is the biggest (${blast.s}/${blast.end} m)`);
      quiet(w);
      w.step(0.5);
      const p = w.game.player.position;
      w.emit('player:parry', { tell: 'normal', perfect: false, clash: 4, x: p.x, y: 1, z: p.z - 1 });
      const run = rings(w)[0]?.strength ?? 0;
      T.assert(run > plain.s, `the clash dance's 4th parry pushes more (${run.toFixed(2)} > ${plain.s})`);
      w.emit('player:lock', { phase: 'start' });
      T.assert(rings(w).length === 2, `a blade lock between the two is its own ring (${rings(w).length})`);
      quiet(w);
      w.step(0.5);
      const n0 = G.stat.rings;
      w.emit('player:parry', { tell: 'normal', perfect: true, clash: 1, x: 0, y: 1, z: 0 });
      w.emit('combat:clash', { heavy: true, x: 0.5, y: 1, z: 0 });
      T.assert(G.stat.rings === n0 + 1 && rings(w).length === 1 && G.stat.merged >= 1, `a clash in the same frame merges into the parry's ring (${rings(w).length} ring)`);
      // a deflected bullet: none
      quiet(w);
      const n1 = G.stat.rings;
      w.emit('player:parry', { tell: 'normal', light: true, x: 0, y: 1, z: 0 });
      T.assert(G.stat.rings === n1, 'a deflected bullet pushes no gust');
      // a big blast on the ground (the black blow's impact): a ring; a light blow: none
      w.world.impact(3, 3, 3, 1.8, { kind: 'blast', by: 'boss' });
      T.assert(G.stat.rings === n1 + 1, 'a big blast pushes its ring');
      w.world.impact(3, 3, 1, 0.5, { kind: 'cut', by: 'hero' });
      T.assert(G.stat.rings === n1 + 1, 'a light cut does not');
    } finally {
      setGust('0');
    }
  },

  /** `b`: the dust letters come with the ring in a batch of their own and go with it; the wind off: nothing. */
  async dust(T) {
    const { setGust } = await T.imp('src/world/life/clashGust.js');
    setGust('b');
    try {
      const w = T.build('ash', 'all', { state: 'boss' });
      w.step(1);
      const own0 = w.counts().pools;
      const p = w.game.player.position;
      w.emit('player:parry', { tell: 'normal', perfect: true, clash: 1, x: p.x + 3, y: 1, z: p.z - 3 });
      w.step(0.2);
      const c = w.counts();
      T.assert(c.pools === own0 + 1, `its own batch, made on the first ring (${c.pools - own0})`);
      const n = w.life.clashGust._db?.count ?? 0;
      T.assert(n > 20, `dust letters on the ring's edge (${n})`);
      w.step(2.5);
      T.assert((w.life.clashGust._db?.count ?? 0) === 0, 'gone with the ring');
      T.assert(w.counts().random === 0, 'never Math.random');
      // the wind off: no ring at all
      const v = T.build('ash', 'litter', { state: 'boss' });
      v.step(0.5);
      v.emit('player:parry', { tell: 'normal', perfect: true, clash: 1, x: 0, y: 1, z: 0 });
      T.assert(v.life.clashGust.stat.rings === 0 && v.life.wind.fronts.every((F) => !F.on), 'with the wind piece off nothing is sent');
    } finally {
      setGust('0');
    }
  },
};
