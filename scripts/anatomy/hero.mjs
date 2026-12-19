// Extra probes for actions omitted from the move recorder. Keep real guard,
// charge, attack, roll and movement inputs. For rare outcomes invoke the
// game's own entry point, and report the states and clips actually observed.
const DT = 1 / 60;
const ACTIONS = {
  walk: 'loco', reverse: 'loco', sprint: 'loco', sprintCut: 'attack', rollCut: 'attack',
  backstep: 'backstep', rollRun: 'roll', lean: 'lean', heal: 'heal', bounce: 'bounce',
  lock: 'lock', mikiri: 'parry', ghostep: 'ghostep', guardBreak: 'guardBreak',
  prone: 'knockdown', knockdown: 'knockdown', dead: 'dead', deadDown: 'deadDown',
  charge: 'charge', guardCharge: 'charge', draw: 'flurry', execution: 'attack',
  plunge: 'plunge', plungeFinish: 'plunge', comboRest: 'attack'
};

export async function heroTakes(H, recorder) {
  const p = H.build('ash').game.player;
  const { HEAVY, LIGHT } = await H.imp('src/entities/player/combat.js');
  const { COMBO_IDS, DEFAULT_COMBO, setCombo } = await H.imp('src/entities/player/combos.js');
  const { ARTS } = await H.imp('src/entities/player/flurry.js');
  const { DB_MOVES, IAI_END } = await H.imp('src/entities/player/deathblow.js');
  const list = Object.keys(recorder.HERO).map(name => ({ name, base: name, driver: 'input' }));
  for (const combo of COMBO_IDS) {
    if (combo === DEFAULT_COMBO) continue;
    setCombo(combo);
    const count = Math.max(...LIGHT.map(d => 1 + (d.variants?.length ?? 0)));
    for (let variant = 0; variant < count; variant++)
      list.push({ name: 'combo-' + combo + (count > 1 ? '-' + variant : ''), base: 'combo', combo, variant, driver: 'input' });
  }
  setCombo(DEFAULT_COMBO);
  for (const [name, key] of Object.entries(ACTIONS)) list.push({ name, key });
  HEAVY.forEach((d, i) => list.push({ name: 'heavy-' + i, branch: i, key: 'attack', expected: d.anim.clip }));
  for (const fight of [false, true]) {
    const { acts, rests } = p.anim.idleNames(fight);
    for (const rest of rests)
      list.push({ name: (fight ? 'guard-rest-' : 'rest-') + rest, rest, fight, key: 'loco' });
    for (const idle of acts)
      list.push({ name: (fight ? 'stance-' : 'idle-') + idle, idle, fight, key: 'loco' });
  }
  for (const [art, { air }] of Object.entries(ARTS))
    list.push({ name: 'flurry-' + art, art, air, key: 'flurry' });
  for (const db of DB_MOVES.opts.filter(k => k !== 'mix'))
    for (const run of [1, 4]) list.push({ name: 'finish-' + db + '-' + run, db, run, key: 'attack' });
  for (const end of IAI_END.opts)
    list.push({ name: 'ending-' + end, db: 'iai', run: 1, end, key: 'attack' });
  // Seed variants exercise both reverse openings, the rest of the attack
  // pool and the earlier finish without the automatic run-through.
  for (const [db, seeds] of [['0', [1, 2, 3, 4, 5, 6]], ['rgrip', [2, 3]]]) {
    for (const seed of seeds)
      list.push({ name: 'pool-' + db + '-' + seed, db, run: 4, seed, key: 'attack' });
  }
  // Alternate clips still in the source, absent from the default branches.
  // Keep the timing and movement of the corresponding stock definition.
  for (const expected of ['straightThrust', 'heavyThrust', 'cleave'])
    list.push({ name: 'isolated-' + expected, expected, key: 'attack', driver: 'clip' });
  return list;
}

export async function playHero(H, t, sample) {
  const name = t.name, moves = await H.imp('src/entities/player/combat.js');
  const db = await H.imp('src/entities/player/deathblow.js');
  const { mulberry32 } = await H.imp('src/core/rng.js');
  const resting = t.idle || t.rest;
  const wyrm = t.air || name.startsWith('plunge');
  const G = H.build(wyrm ? 'cinderwood' : 'ash'), { input, game } = G;
  const p = game.player, d = game.dragon;
  G.run(.2);
  game.flow.debug.toState(resting && !t.fight ? 'explore' : 'boss');
  d.debug.setAI(false);
  p.debug.god = p.debug.infiniteFlasks = true;
  if (resting) p.debug.fightStance = t.fight;
  if (name === 'lean' || name === 'draw')
    game.unlocks = { has: k => k === (name === 'draw' ? 'oneBreath' : 'longSecond') };
  const near = !!(t.db || t.art || ['lock', 'mikiri', 'ghostep'].includes(name));
  const z = near ? -2.4 : -30;
  function aim() {
    game.mouseGround.set(p.position.x, 0, p.position.z - 60);
  }
  if (wyrm) {
    G.run(.5);
    const v = d.rig.pt.snout;
    p.debug.teleport(v.x, v.z + 2);
  } else {
    p.debug.teleport(0, 0);
    d.position.set(0, 0, z);
    d.yaw = 0;
  }
  p.yaw = Math.PI;
  G.run(1, aim);
  const start = () => {
    if (t.idle) return p.anim.playIdle(t.idle);
    if (t.rest) return p.anim.setRest(t.rest, false, 5);
    if (t.driver === 'clip') {
      const base = t.expected === 'cleave' ? moves.CLEAVE :
        t.expected === 'heavyThrust' ? moves.HEAVY[0] : moves.LIGHT[3];
      const def = { ...base, anim: { ...base.anim, clip: t.expected } };
      return t.expected === 'cleave' ? p._startHeavy(def, moves.chargeStats(moves.CHARGE.full, def)) :
        p._startAttack(def);
    }
    if (t.db) {
      db.setDbMoves(t.db);
      if (t.end) { db.setIaiPose('0'); db.setIaiEnd(t.end); }
      if (t.seed != null) {
        p.db.rng = mulberry32(t.seed);
        if (t.db === '0') db.setDbThrough('0');
      }
      p.debug.streak(t.run);
      p.parryRun = t.run;
      db.armDeathblow(p, d, 'fallingAsh', 'blue', true);
      return;
    }
    if (t.art) {
      if (t.air === null) return p.flurry.start(d, false, 3, 'review', 'normal', { riposte: true, counter: t.art === 'counter' });
      p.debug.flurryArt = t.art;
      return p.flurry.start(d, t.air, 3, 'review', 'red');
    }
    if (t.branch !== undefined || name === 'comboRest') {
      input.click(t.branch === 0 ? 2 : 0);
      return;
    }
    switch (name) {
      case 'walk': input.axis.y = .4; return;
      case 'reverse': input.axis.y = -1; return;
      case 'sprint': case 'sprintCut': input.hold('ShiftLeft'); input.axis.y = 1; return;
      case 'backstep': input.tap('Space'); return;
      case 'rollRun': case 'rollCut': input.axis.y = 1; input.tap('Space'); return;
      case 'lean': case 'guardCharge': case 'draw': input.press(1); return;
      case 'heal': p.hp = p.maxHp / 2; return p._startHeal();
      case 'lock': return p.startBladeLock(d);
      case 'bounce': input.click(0); return;
      case 'ghostep': p._ghostep(d, 'review', 'red'); return;
      case 'mikiri': p._mikiri(d, 'review'); return;
      case 'guardBreak': p._guardBreak(0, 'review', 0, 1, 'review', 0, 1, true); return;
      case 'prone': case 'knockdown': case 'deadDown': {
        const nz = name === 'prone' ? -1 : 1;
        p.debug.god = false;
        p.takeHit({ damage: 12, knockback: 3, knockdown: true, kind: 'blow', from: { x: 0, z: -2 * nz }, nx: 0, nz });
        p.debug.god = true;
        return;
      }
      case 'dead': p.debug.kill(); return;
      case 'charge': input.press(2); return;
      case 'execution': p._startHeavy(moves.THRUST, moves.chargeStats(moves.CHARGE.full, moves.THRUST)); return;
      case 'plunge': case 'plungeFinish': return p.debug.plunge(name === 'plungeFinish');
      default: throw Error('no recipe for ' + name);
    }
  };
  const shots = new Set(), idles = new Set();
  const saved = [db.DB_MOVES.mode, db.DB_THROUGH.mode, db.IAI_END.mode, db.IAI_POSE.mode];
  const frames = t.idle ? 480 : t.db ? 600 : t.art ? 360 : 240;
  const states = new Set(), clips = new Set(), arts = new Set();
  try {
    for (let i = -6; i < frames; i++) {
      if (i === 0 && start() === false) throw Error('entry refused');
      if (i >= 0) {
        if (i === 9 && name === 'bounce') p.onGuarded({ deflect: true, attacker: d });
        if (i === 28 && name === 'lean') input.tap('Space');
        if (i === 30 && name === 'deadDown') p.debug.kill();
        if (i === 30 && ['guardCharge', 'draw'].includes(name)) input.press(2);
        if (i === 112) { input.up(2); input.up(1); }
        if (i === 20 && name === 'rollCut') input.click(0);
        if (i === 48 && name === 'sprintCut') input.click(0);
        if (i === 85) { input.axis.y = 0; input.release('ShiftLeft'); }
        const a = p.atk, branch = t.branch ?? (name === 'comboRest' ? 5 : 0);
        if (a && shots.size < branch && !shots.has(a) && a.t >= a.def.windup + a.def.active) {
          shots.add(a);
          if (shots.size < branch) input.click(0);
          else if (t.branch) input.click(2);
        }
      }
      aim();
      G.tick(DT);
      if (i >= 0) {
        states.add(p.anim.key);
        if (p.anim.fidget?.w > .001) idles.add(p.anim.fidget.name);
        if (p.atk && p.anim.atkAnim?.clip) clips.add(p.anim.atkAnim.clip);
        if (p.state === 'flurry') arts.add(p.flurry.art);
      }
      sample(p, G);
    }
    if (!states.has(t.key)) throw Error('expected ' + t.key + ', saw ' + [...states]);
    if (t.expected && !clips.has(t.expected)) throw Error('expected ' + t.expected + ', saw ' + [...clips]);
    if (t.idle && !idles.has(t.idle)) throw Error('idle did not blend in');
    if (t.end && !clips.has(db.IAI_END.clip())) throw Error('ending did not start');
    if (t.db && p.db.n !== t.run) throw Error('expected finisher length ' + t.run + ', got ' + p.db.n);
    if (t.art && !arts.has(t.art)) throw Error('expected ' + t.art + ', saw ' + [...arts]);
    return { states: [...states], clips: [...clips], arts: [...arts],
      idleActions: [...idles], sequence: t.db ? p.db.seq.map(e => e.id) : undefined };
  } finally {
    if (t.db) {
      db.setDbMoves(saved[0]);
      db.setDbThrough(saved[1]);
      db.setIaiEnd(saved[2]);
      db.setIaiPose(saved[3]);
    }
  }
}
