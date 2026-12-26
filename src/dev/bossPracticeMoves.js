// What the boss practice can play (bossPractice.js): every move, state, reaction and sequence of a boss under the names its
// links use, and how each is staged: the marks, the start, what the hero does meanwhile, when it is over. The staging is
// scripts/bosses/film.js's, so a take of the Motion Lab and its playable link show the same thing; the one difference is the
// hero, who runs on his own feet here instead of being set down frame by frame.
//
// No boss is imported: it is all read off the live actor (its kit, its debug calls), so a move added to a boss is in the list
// without a line here, and the practice costs the page nothing until it is opened.

export const SPEEDS = [1, 0.5, 0.25];
/** The camera's sides: degrees from his front toward his left. The front and the back stand off a little, or the one nearer the
 *  camera would hide the other. */
export const SIDES = { front: 36, left: 90, back: 144, right: -90 };
/** How much of a move plays: all of it, up to its first blow, or with what he follows it with in a fight. */
export const PARTS = ['whole', 'first', 'chain'];

const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const DOWN = new Set(['dying', 'dead']);

/** 'duelist' (the nine on duelist/duelist.js) | 'machine' (the Hauler) | 'wyrm'. */
export const familyOf = (d) => (d?.kit?.MOVES ? 'duelist' : d?.h ? 'machine' : 'wyrm');
export const phasesOf = (d) => (d?.kit ? Math.max(1, d.kit.maxPhase ?? d.T?.phaseAt?.length ?? 3) : 3);
export const gone = (d) => DOWN.has(d.mode) || DOWN.has(d.state);
/** Is he in the middle of something: a move, a reaction, a break, a fold, the air, his entrance? */
export function busy(d) {
  if (d.kit) return d.mode !== 'foot' || !!d.brain.act;
  if (d.h) return !!d.move || !!d.broken || d.h.mode !== 'robot' || !!d.h.clip || d.state !== 'combat';
  return !!d.brain?.action || d.state !== 'combat';
}
/** What he is doing, by its game name (the panel's readout, the tests). */
export const doing = (d) => d.brain?.act?.name ?? d.brain?.react?.kind ?? d.brain?.action?.name ?? d.move?.name ?? null;

// ---------------------------------------------------------------- the names
const HIM = { duelist: 'him', machine: 'it', wyrm: 'it' };
const HIS = { duelist: 'His', machine: 'Its', wyrm: 'Its' };
const STATES = (f) => [
  ['stand', 'Standing'],
  ['approach', 'Walking in'],
  ['circle', `You circle ${HIM[f]}`],
  ['chase', 'Running after you'],
  ['pass', `You run past ${HIM[f]}`],
  ['behind', `You are behind ${HIM[f]}`],
  ['crowd', `You walk into ${HIM[f]}`],
  ['intro', `${HIS[f]} entrance`],
];
const HITS = {
  duelist: [['state', 'hitLight', 'Hit by a light cut'], ['state', 'hitHeavy', 'Hit by a heavy cut'], ['state', 'stagger', 'Staggered']],
  wyrm: [['state', 'stagger', 'Staggered'], ['seq', 'recoil', 'Its bite is parried'], ['seq', 'plunged', 'You plunge onto its head'], ['seq', 'fall', 'Knocked out of the air']],
  machine: [['seq', 'recoil', 'Its blow is parried']],
};
const ENDS = [['state', 'break', 'Posture broken'], ['seq', 'execute', 'The execution'], ['state', 'death', 'Death']];
/** A duelist's reaction clips (duelist/brain.js startReact), by their clip's name. `lock` is not here: both hold it. */
const REACTS = {
  ward: 'Guard, his left', wardR: 'Guard, his right', wardHigh: 'Guard, high', clash: 'Blades meet', deflect: 'Beats your blade away',
  backstep: 'Steps back', sidestep: 'Steps aside', recoil: 'His blow is parried', reeling: 'Loses the blade lock', trampled: 'Knocked back',
  caught: 'Caught after One Breath', bend: 'Bends under your blade', stop: 'Stops your blade', crashed: 'Thrown down out of the air',
  blinded: 'Blinded', surprised: 'Touched for the first time',
};
// (reactions a link may name that the list shows another way: the cuts, the stagger, the execution)
const QUIET_REACTS = { flinch: 'Flinches', stagger: 'Staggers', executed: 'Is executed' };
const FORMS = { truck: 'Truck', jet: 'Jet', tank: 'Tank', heli: 'Helicopter', bike: 'Motorbike', missile: 'Missile', car: 'Car' };
/** Bosses whose phases the game calls forms. */
const IN_FORMS = new Set(['starless', 'ring']);
export const phaseWord = (level) => (IN_FORMS.has(level) ? 'Form' : 'Phase');

/** Other names a link may use for the same thing. */
const ALIAS = {
  posturebreak: 'break', broken: 'break', kill: 'death', dying: 'death', wake: 'intro', entrance: 'intro', idle: 'stand', standing: 'stand', walk: 'approach',
  hit: 'hitlight', hitlightcut: 'hitlight', execution: 'execute', deathblow: 'execute', plunge: 'plunged', running: 'chase', run: 'chase', turn: 'behind',
};
const norm = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

// How far off the hero stands for what has no distance of its own, and how much room its body takes (the hero runs round it)
const DIST = { duelist: 2, machine: 7, wyrm: 9 };
const ROUND = { duelist: { r: 3.4, by: 1.1, behind: 3, near: 0.95 }, machine: { r: 5, by: 2.8, behind: 4.5, near: 2 }, wyrm: { r: 8, by: 4.4, behind: 8, near: 4 } };
/** The Hauler's fists and feet: they start from beside it, its other moves from afar. */
const CLOSE = new Set(['haymaker', 'combo', 'stomp', 'tJab', 'tOverhand', 'tString', 'tWheel', 'tAxe']);

// Moves that need their own arena beyond those a kit marks `terrain` (what they throw, climb or bring down is not in the
// training room): their start refuses, or they come out as nothing.
const ARENA = {
  code: ['unwriting'], city: ['curbside', 'throughTower', 'fallingSky', 'monument'],
  veil: ['curbPull', 'bringDown', 'theOrbit', 'roadItself', 'overhead', 'castOff'], foundry: ['offertory', 'crucible', 'relic', 'prostration', 'diesIrae'],
  cinderwood: ['hurl', 'tailBat', 'fireBrand'],
};

const weightIn = (m, f) => (Array.isArray(m.weight) ? m.weight[f - 1] ?? 0 : m.weight ?? 0);
/** The phases a duelist's move is used in (film.js info): a change's own phase is the one it leaves. */
function phasesOfMove(m, n) {
  if (m.transition) return [Math.max(1, (m.phase ?? 2) - 1)];
  const out = [];
  for (let f = Math.max(1, m.phase ?? 1); f <= n; f++) if (m.counter || m.manual || weightIn(m, f) > 0) out.push(f);
  return out.length ? out : [Math.max(1, m.phase ?? 1)];
}

/**
 * Everything of this boss there is to play: { family, phases, word, groups: [{ id, name, rows }], rows }. A row: { id: 'move:x',
 * kind: 'move' | 'state' | 'react' | 'seq', name, label (the name the game shows), phases, tell, dist, to (a change: the phase it
 * goes into), arena (it needs its own set), waits (a stance: he answers a cut), hidden (only a link names it) }.
 */
export function catalogue(d, level = null) {
  const family = familyOf(d), K = d.kit, n = phasesOf(d), all = Array.from({ length: n }, (_, i) => i + 1);
  const word = phaseWord(level), rows = [], groups = [];
  const row = (o) => {
    const r = { phases: all, tell: null, dist: DIST[family], ...o, id: `${o.kind}:${o.name}` };
    rows.push(r);
    return r;
  };
  const group = (id, name, list) => list.length && groups.push({ id, name, rows: list.filter((r) => !r.hidden) });
  const arena = new Set(ARENA[level] ?? []), changes = [], moves = [];
  if (K) {
    for (const name of K.MOVE_NAMES) {
      const m = K.MOVES[name], label = d.attackLabel?.(name) ?? m.label ?? name, band = m.band ?? [0, 4];
      const r = row({
        kind: 'move', name, label, phases: phasesOfMove(m, n), dist: clamp((fin(band[0]) + Math.min(fin(band[1], 4), 8)) / 2, 2, 6), band,
        tell: m.beats?.reduce((t, b) => b.tell ?? b.pick?.[0]?.tell ?? t, null) ?? null,
        ...(m.transition ? { to: m.phase, label: `${label} · into ${word.toLowerCase()} ${m.phase}` } : null),
        ...(m.terrain || arena.has(name) ? { arena: true } : null),
        // (a paper body's blow, the second half of another move)
        ...(m.hidden ? { note: 'a part of another move' } : null),
        // (a counter stance: its blows come only at a hero who cuts into it)
        ...(m.beats?.some((b) => b.stance) ? { waits: true, note: 'a stance: cut into it and he answers' } : null),
      });
      (m.transition ? changes : moves).push(r);
    }
  } else {
    for (const a of d.debug.abilities()) {
      moves.push(row({
        kind: 'move', name: a.name, label: d.attackLabel?.(a.name) ?? a.label ?? a.name, tell: a.tell, phases: all.filter((f) => f >= (a.phase ?? 1)),
        ...(family === 'machine' ? { dist: CLOSE.has(a.name) ? 3.4 : 9 } : null), ...(arena.has(a.name) ? { arena: true } : null),
      }));
    }
  }
  // two moves of one name (a later phase's version): the id tells them apart
  const seen = new Map();
  for (const r of moves) seen.set(r.label, (seen.get(r.label) ?? 0) + 1);
  for (const r of moves) if (seen.get(r.label) > 1) r.label = `${r.label} (${r.name})`;
  group('moves', 'MOVES', moves);
  group('movement', 'MOVEMENT', STATES(family).map(([name, label]) => row({ kind: 'state', name, label, ...stateMarks(name, family), ...(name === 'intro' ? { phases: [1] } : null) })));

  const hits = [...HITS[family], ...ENDS].map(([kind, name, label]) => row({ kind, name, label, ...hitMarks(name, family), ...(name === 'death' ? { last: true } : null) }));
  if (K) {
    for (const c of Object.keys(K.CLIP ?? {})) {
      if (REACTS[c] || QUIET_REACTS[c]) hits.push(row({ kind: 'react', name: c, label: REACTS[c] ?? QUIET_REACTS[c], ...(REACTS[c] ? null : { hidden: true }) }));
      else if (K.REACT?.[c]) hits.push(row({ kind: 'react', name: c, label: c }));
    }
  }
  group('hits', 'HITS, BREAK AND DEATH', hits);

  if (family === 'machine') {
    const folds = [];
    for (const f in FORMS) folds.push(row({ kind: 'seq', name: f, label: `${FORMS[f]} and back`, form: f, legs: 2 }));
    for (const f in FORMS) {
      folds.push(row({ kind: 'seq', name: `robot-${f}`, label: `Robot to ${FORMS[f]}`, form: f, legs: 1 }));
      folds.push(row({ kind: 'seq', name: `${f}-robot`, label: `${FORMS[f]} to Robot`, form: f, legs: -1 }));
    }
    group('folds', 'TRANSFORMATIONS', folds);
  }
  for (let f = 2; f <= n && !K; f++) changes.push(row({ kind: 'seq', name: `phase${f}`, label: `The change into phase ${f}`, phases: [f - 1], to: f }));
  if (family === 'wyrm') changes.push(row({ kind: 'seq', name: 'taunt', label: 'It roars over you' }));
  group('changes', `${word.toUpperCase()} CHANGES`, changes);
  return { family, phases: n, word, groups, rows };
}

const cap = (s) => s[0].toUpperCase() + s.slice(1);
/** `do=move:plumThrust` → { kind, name }; a bare name has no kind. */
export function parseDo(text) {
  const m = /^\s*(?:(move|state|react|seq):)?([\w-]+)\s*$/.exec(String(text ?? ''));
  return m ? { kind: m[1] ?? null, name: m[2] } : null;
}
/** The row a link asks for, by its kind and name, else by any kind of that name (a change is a move and a sequence, a stagger a
 *  state and a reaction), or null. */
export function find(cat, text) {
  const want = parseDo(text);
  if (!want) return null;
  const hit = (name) => {
    const k = norm(name), of = cat.rows.filter((r) => norm(r.name) === k);
    return of.find((r) => r.kind === want.kind) ?? of[0] ?? null;
  };
  const n = norm(want.name);
  let r = hit(want.name) ?? (ALIAS[n] ? hit(ALIAS[n]) : null);
  if (r) return r;
  // `phase2`, `form2`: the change into it, whatever the game calls it
  const p = /^(?:phase|form)(\d)$/.exec(n);
  if (p) return cat.rows.find((x) => x.to === +p[1]) ?? null;
  // the Hauler's own clip names (fold.js): toJet, jetToRobot; a form's other names
  const out = /^to([a-z]+)$/.exec(n), back = /^([a-z]+)torobot$/.exec(n);
  if (out) r = hit(`robot-${out[1]}`);
  else if (back) r = hit(`${back[1]}-robot`);
  return r ?? (n === 'helicopter' ? hit('heli') : n === 'motorbike' ? hit('bike') : null);
}

/** The phase a row is played in: the one asked for when it can be, else the nearest it is used in. */
export function phaseFor(r, asked, d) {
  const n = phasesOf(d), want = clamp(Math.round(fin(asked, 0)), 0, n);
  if (r?.to) return r.to - 1;
  if (!want) return r?.last ? n : r?.phases?.[0] ?? 1;
  if (!r || r.phases.includes(want)) return want;
  // (his brain plays a move in every phase after its first, wanted or not: a link may ask for that)
  return want >= r.phases[0] && r.kind === 'move' ? want : r.phases.find((f) => f >= want) ?? r.phases.at(-1);
}

// ---------------------------------------------------------------- his phase
/** The share of his bar a phase opens at (a boss whose every form has a bar of its own: full). */
export function hpTop(d) {
  const at = (d.T?.phaseAt ?? d.phaseAt)?.[(d.phase ?? 1) - 1];
  return d.maxHp * (at > 0 && at <= 1 ? at : 1);
}
export const gateOf = (d) => Math.max(0, fin(d.nextPhaseHp));
/** His bar put back to where his phase opens once it is this near its end (`floor`: a share of what the phase has). */
export function refill(d, floor) {
  const top = hpTop(d), gate = gateOf(d);
  if (d.hp < gate + (top - gate) * floor) d.hp = top;
}

/**
 * He stands in phase `n` as the fight leaves him in it, the change not played: false when only a reset leads there (down to an
 * earlier phase). film.js sets the number alone; here he also wears the phase (the eyes, the shell, the mantle, the set's light),
 * which each boss puts on at the impact of the change.
 */
export function dress(d, n) {
  const was = d.phase ?? 1;
  if (n !== was) {
    if (d.debug.setForm) {
      if (d.debug.setForm(n) === false) return false;
    } else if (n < was) return false;
    else d.enterPhase(n);
  }
  if (d.phase !== n) return false;
  const set = d.game?.world?.forest, id = d.kit?.id;
  if (id === 'halcyon' || id === 'untouched' || id === 'saint') {
    d.dressPhase = n;
    if (id !== 'saint') d.eyesK = n >= 2 ? 1 : 0;
    d.shell?.setPhase?.(n);
    set?.setPhase?.(n);
    // (Bai Wuji's third phase is fought in his void)
    if (id === 'untouched' && n >= 3 && d.domain && !d.domain.inVoid) {
      d.domain.toVoid();
      d.domain.state = 'inside';
      set?.scenes?.snap?.('void');
    }
  }
  if (id === 'thousandFox') d.mantleK = n >= 3 ? 1 : 0;
  d.hp = hpTop(d);
  return true;
}

// ---------------------------------------------------------------- the opponent
/** Passive, one step: he stands, faces the hero, takes his cuts and starts nothing. */
export function hold(d, dt) {
  if (gone(d)) return;
  if (d.debug.aiEnabled) d.debug.setAI(false);
  const b = d.brain;
  if (b && 'pendingPhase' in b && !b.act?.def?.transition) b.pendingPhase = 0; // (hp under the gate starts the change, AI or not)
  if (d.h && d.state === 'combat' && !d.move) {
    // (with its AI off it still walks up to the hero: held by its own recoil, which only stands)
    d._recoilT = Math.max(fin(d._recoilT), 0.05);
    if (d.h.mode === 'robot' && !d.h.clip) d._face?.(dt, 4.5);
  }
  refill(d, 0.35);
}
/** His AI on, one step, and no blow of his own: the footwork alone (training.js APPROACH). */
export function calm(d) {
  if (!d.debug.aiEnabled) d.debug.setAI(true);
  const b = d.brain;
  if (d.kit) {
    b.gapT = 99;
    b.pendingPhase = 0;
    if (b.counter) b.counter.pending = false;
    // (what comes of itself, breather or not: Bai Wuji's first Null in phase 2, the storm of Varr Nihil's and Tian Lei's last form)
    if (d.kit.MOVES.violetNull) b.cooldowns.violetNull = Math.max(fin(b.cooldowns.violetNull), 0.1);
    const sky = (d.spells ?? d.ki?.shots)?.sky;
    if (sky) sky.t = Math.max(fin(sky.t), 1);
  } else if (d.h) d._strikeT = d._thinkT = 9;
  else b.idleTimer = Math.max(fin(b.idleTimer), 1);
  refill(d, 0.35);
}
/** Whatever he is doing ends here and he stands: false when only a reset will do. */
export function cut(d) {
  if (gone(d)) return false;
  if (!busy(d)) return true;
  if (d.kit) {
    if (d.brain.act?.def?.transition || d.broken || d.mode === 'sleep' || d.mode === 'intro' || d.position.y > 0.4) return false;
    d.debug.tidy?.();
    d.brain._toFoot(0.4);
  } else if (d.h) {
    if (d.broken || d.h.mode !== 'robot' || d.h.clip || d.state !== 'combat') return false;
    d._endMove();
  } else {
    if (d.state !== 'combat') return false;
    d.brain.stopAction(true);
  }
  return !busy(d);
}

/** His arena's pieces are his to throw as often as he is asked (a fight allows him a few in a while), or as in the fight. */
export function paced(d, on) {
  const W = d.parts?.terrain;
  if (W && 'paced' in W) W.paced = on;
}
/** Is a piece of the arena still on its way: in his hands, in the air, coming down? */
export const falling = (d) => !!(d.terrain?.busy || d.parts?.terrain?.busy);
const boulders = (d) => (d.game.world?.destructibles?.list ?? []).filter((b) => b.kind === 'boulder' && b.state === 0 && b.lift > 0);
/**
 * Has the arena what an arena's move needs, with him at `m.him` and the hero at `m.hero`? His own weighing says so (0: no piece of it
 * in reach). The wyrm has none to ask: it only looks round and snorts (`missing`), and its tail wants a boulder at its side.
 */
export function fits(d, r, m) {
  const M = d.kit?.MOVES[r.name], h = d.position, p = d.game.player.position;
  if (!d.kit) {
    if (r.name === 'tailBat') return boulders(d).some((b) => Math.abs(Math.abs(b.x - m.him.x) - 10) < 1.5 && Math.abs(b.z - m.him.z) < 1.5);
    return (d.game.world?.destructibles?.list?.length ?? 0) > 0;
  }
  if (!M || !d.weigh) return true;
  const at = [h.x, h.z, p.x, p.z, d.yaw];
  [h.x, h.z, p.x, p.z, d.yaw] = [m.him.x, m.him.z, m.hero.x, m.hero.z, 0];
  const w = d.weigh(r.name, M, 1, Math.hypot(p.x - h.x, p.z - h.z));
  [h.x, h.z, p.x, p.z, d.yaw] = at;
  return w > 0;
}
export const missing = (d) => d.brain?.action?.none === true;
/** Where in an arena to look for that, the middle first: [x, z] between the two, `half` m from each. */
export function places(d, r, half) {
  const out = [];
  for (let x = -12; x <= 12; x += 3) for (let z = -12; z <= 12; z += 3) out.push([x, z]);
  if (r?.name === 'tailBat') out.push(...boulders(d).flatMap((b) => [[b.x - 10, b.z + half], [b.x + 10, b.z + half]]));
  return out.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
}

// ---------------------------------------------------------------- the staging
function stateMarks(n, f) {
  const far = { approach: 9, circle: ROUND[f].r, chase: f === 'duelist' ? 6 : 10, pass: f === 'duelist' ? 8 : 14, behind: ROUND[f].behind, crowd: f === 'duelist' ? 4 : 9 }[n];
  return { ...(far ? { dist: n === 'approach' && f !== 'duelist' ? 16 : far } : null), ...(n === 'stand' || n === 'intro' ? null : { walks: n !== 'approach' && n !== 'behind', foot: true }) };
}
function hitMarks(n, f) {
  if (n === 'hitLight' || n === 'hitHeavy') return { dist: 1.9 };
  if (n === 'execute') return { dist: { duelist: 2.6, machine: 3.4, wyrm: 6 }[f] };
  if (n === 'plunged' || n === 'fall') return { dist: 6 };
  return null;
}

/** One hit on him, as the hero's own blade reports it (film.js struck). */
export function strike(d, p, heavy) {
  const dx = d.position.x - p.x, dz = d.position.z - p.z, l = Math.hypot(dx, dz) || 1;
  return d.takeHit({ damage: 1, part: 'body', point: { x: d.position.x, y: 1.2 * (d.drawScale ?? 1), z: d.position.z + 0.2 }, dir: { x: dx / l, z: dz / l }, heavy, exact: true });
}

/**
 * How a row is played. `R`, the runner: { d, p, tap(code), set(x, z, yaw) (the hero set down there) }. The answer:
 *   start()       plays it; false: he refused
 *   each(t, dt)   every step while it runs
 *   path(t)       where the hero runs meanwhile when the page walks him: { x, z, vx, vz } in the world, or null (he stands)
 *   alive(t)      is it still running, t s of game time in
 *   blows()       how many blows it has: a move of one has no "first blow only"
 *   first()       its first blow has landed or missed, a moment after it, and there is more to come
 *   ai            his AI is on for it, held calm (his footwork)
 *   tail          s shown after it is over
 *   max           s at most
 */
export function stage(r, R) {
  const { d } = R, K = d.kit, n = r.name, f = familyOf(d), RD = ROUND[f];
  const S = { start: () => true, each: null, path: null, alive: () => false, ai: false, tail: 0.4, max: 16 };
  const go = (o) => Object.assign(S, o);
  const settled = (t, from = 0.35) => t < from || busy(d);

  if (r.kind === 'move') {
    if (r.to) {
      // (Xin Yi falls, lies, and rises into it: on his feet for a step in between)
      let still = 0;
      return go({ start: () => d.debug[`phase${r.to}`]?.() !== false, each: (t, dt) => (still = busy(d) ? 0 : still + dt), alive: (t) => t < 0.1 || still < 0.12, max: 20, tail: 1 });
    }
    if (K) {
      let act = null;
      return go({
        start: () => {
          // (his hands full of the shots he sends back: they hang there when he does it in the fight)
          if (K.MOVES[n].needs === 'held3') d.debug.hold?.(3);
          const ok = d.debug.trigger(n) !== false && d.brain.act?.name === n;
          act = ok ? d.brain.act : null;
          return ok;
        },
        alive: () => !!act && d.brain.act === act,
        blows: () => act?.beats?.length ?? 1,
        first: () => {
          const B = act?.beats?.length > 1 ? act.beats.find((b) => !b.feint) : null;
          return !!B && act.t > Math.max(fin(B.end, B.impact), B.impact) + 0.12;
        },
      });
    }
    // (the wyrm may turn to face first; its flights and the Hauler's strikes are long)
    const string = () => {
      const m = d.move, a = d.brain?.action;
      return d.h ? (m?.def.kind === 'melee' ? m.def.hits : null) : a?.def.string ? a.hits : null;
    };
    return go({
      start: () => d.debug.trigger(n) !== false, alive: (t) => settled(t, 0.1), max: 24,
      blows: () => string()?.length ?? 1,
      first: () => {
        const H = string(), a = d.brain?.action;
        if (!(H?.length > 1)) return false;
        return d.h ? d.move.t > H[0].at + 0.2 : a.list[a.i]?.[2]?.idx > 0;
      },
    });
  }

  if (r.kind === 'react') return go({ start: () => d.brain.startReact(n) !== false, alive: (t) => t < 0.1 || d.mode === 'react', max: 5 });

  if (r.form) {
    // its folds, on the spot, at the pace the fight plays them (tuning.js foldRate); held a moment in between
    const h = d.h, there = `to${cap(r.form)}`, home = `${r.form}ToRobot`;
    let leg = r.legs < 0 ? 2 : 1, wait = 0;
    const rate = [2.6, 2.9, 3.2][(d.phase ?? 1) - 1] ?? 2.6;
    const still = () => {
      d.move = null;
      h.speed = h.walk = 0;
    };
    return go({
      start: () => {
        still();
        h.clipRate = rate;
        if (r.legs < 0) {
          // (it starts as the machine: the fold there is not part of it)
          if (h.play(there)) {
            h.clipT = Math.max(0, fin(h.clip?.dur, 1) - 1e-3);
            wait = 0.7;
          }
          return h.mode !== 'robot';
        }
        return h.play(there);
      },
      each: (t, dt) => {
        still();
        if (h.clip) return;
        if (h.mode === 'robot') return;
        if (leg === 1 && r.legs === 1) return;
        if (leg === 1) {
          leg = 2;
          wait = 1.2;
        }
        wait -= dt;
        if (wait <= 0) {
          h.clipRate = rate;
          h.play(home);
        }
      },
      alive: (t) => t < 0.1 || !!h.clip || (r.legs === 1 ? false : h.mode !== 'robot'), max: 12, tail: r.legs === 1 ? 0.9 : 0.5,
    });
  }

  const c = R.c, run = (fn) => (t) => fn(t);
  const cases = {
    stand: { alive: (t) => t < 2.6, tail: 0 },
    approach: { ai: true, alive: (t) => t < 4, tail: 0 },
    // round him, facing him; about his pace of film.js, held to what the hero can run
    circle: {
      ai: true, alive: (t) => t < 4, tail: 0,
      path: run((t) => {
        const w = 4.4 / RD.r, a = t * w, p = d.position;
        return { x: p.x + Math.sin(a) * RD.r, z: p.z + Math.cos(a) * RD.r, vx: Math.cos(a) * RD.r * w, vz: -Math.sin(a) * RD.r * w };
      }),
    },
    // he runs away and stops: his follow at a run, and the stop
    chase: { ai: true, alive: (t) => t < 3.6, tail: 0, path: run((t) => (t < 1.85 ? { x: c.x, z: c.z + r.dist / 2 + t * 5.4, vx: 0, vz: 5.4 } : null)) },
    // straight at him and past
    pass: { ai: true, alive: (t) => t < 3.2, tail: 0, path: run((t) => (t < 2.6 ? { x: c.x + RD.by, z: c.z + r.dist / 2 - t * 6.4, vx: 0, vz: -6.4 } : null)) },
    behind: {
      ai: true, alive: (t) => t < 2.6, tail: 0,
      start: () => {
        R.set(d.position.x + 0.2, d.position.z - RD.behind, 0);
        return true;
      },
    },
    crowd: {
      ai: true, alive: (t) => t < 2.8, tail: 0,
      path: run((t) => {
        const far = r.dist - t * 2.6;
        return far > RD.near ? { x: d.position.x, z: d.position.z + far, vx: 0, vz: -2.6 } : { x: d.position.x, z: d.position.z + RD.near, vx: 0, vz: 0 };
      }),
    },
    intro: {
      start: () => {
        d.reset();
        d.debug.setAI(false);
        return true;
      },
      each: (t) => {
        if (t > 0.1 && (d.mode ?? d.state) === (K ? 'sleep' : 'sleeping')) d.debug.wake();
      },
      alive: (t) => settled(t, 0.4), max: 9, tail: 0.6,
    },
    hitLight: { start: () => (strike(d, R.p.position, false), true), alive: (t) => settled(t, 0.2), max: 3 },
    hitHeavy: { start: () => (strike(d, R.p.position, true), true), alive: (t) => settled(t, 0.2), max: 3 },
    stagger: { start: () => d.debug.stagger() !== false, alive: (t) => settled(t), max: 5 },
    break: { start: () => d.debug.postureBreak() !== false, alive: (t) => settled(t), max: 8 },
    execute: {
      start: () => d.debug.postureBreak() !== false, max: 9, tail: 0.8,
      // (the hero's own button, once he is down: the game's execution, its pictures and its sound. Pressed again when it was lost:
      // the wyrm's fall brings rocks down, and one may knock the hero over first)
      each: (t) => {
        const p = R.p;
        S.done ||= p.state === 'plunge' || (p.state === 'attack' && !!p.atk?.exec);
        if (S.done || t < fin(S.press, 0.6) || !d.broken || !R.heroFree()) return;
        S.press = t + 0.3;
        R.tap('@attack');
      },
      alive: (t) => settled(t, 1.2) || !R.heroFree(),
    },
    // (it is over a second after he has gone: the reset brings him back)
    death: { start: () => d.debug.kill() !== false, alive: () => !(d.mode === 'dead' || d.state === 'dead'), max: 9, tail: 1 },
    phase2: { start: () => d.debug.phase2() !== false, alive: (t) => settled(t), max: 12, tail: 0.8 },
    phase3: { start: () => d.debug.phase3() !== false, alive: (t) => settled(t), max: 12, tail: 0.8 },
    recoil: {
      start: () => {
        if (!d.h) return d.brain.recoil() !== false;
        // (the Hauler has no call for it: a fist of its own, parried as it starts)
        if (d.debug.trigger('haymaker') === false) return false;
        d.onParried({ attack: 'haymaker', tell: 'blue', last: true });
        return !d.move;
      },
      alive: (t) => settled(t) || (!!d.h && fin(d._recoilT) > 0.06), max: 5,
    },
    plunged: { start: () => d.brain.plunged({ air: false, alt: 0, heavy: false }) !== false, alive: (t) => settled(t), max: 6 },
    fall: {
      // (knocked down from 8 m up, as a plunge onto its head in flight does)
      start: () => {
        d.state = 'airborne';
        return d.brain.plunged({ air: true, alt: 8, heavy: false }) !== false;
      },
      alive: (t) => settled(t), max: 7,
    },
    // (it roars over a hero who is down: asked through its own brain, the hero without health for that one question)
    taunt: {
      start: () => {
        const b = d.brain, p = R.p, hp = p.hp, on = d.debug.aiEnabled;
        b.tauntDone = false;
        b.tauntTimer = 2;
        d.debug.setAI(true);
        p.hp = 0;
        try {
          b._combat(0);
        } finally {
          p.hp = hp;
          d.debug.setAI(on);
        }
        return b.action?.name === 'taunt';
      },
      alive: (t) => settled(t), max: 5,
    },
  };
  if (!cases[n]) throw new Error(`the practice cannot stage ${r.id}`);
  return go(cases[n]);
}

/** How near he must be for a row to be worth playing where the two stand (the hero has walked off): m, or null (anywhere). */
export function reach(r, d) {
  if (r.kind !== 'move' || r.to) return r.name === 'execute' || r.name === 'hitLight' || r.name === 'hitHeavy' ? r.dist + 1.2 : null;
  if (d.kit) return Math.max(3, Math.min(fin(r.band?.[1], 4), 12)) + 0.6;
  return d.h ? (CLOSE.has(r.name) ? 4.4 : 24) : 12;
}
