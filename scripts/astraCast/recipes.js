// ADR-astra-cast. Expand the active game's move data, including hidden follow-ups,
// phase changes and the branching draws in duelist/realise.js. The 3–7 flurry
// counts come from DEFENSE.foeStreak. Sample both ends of continuous bait holds.
import { DEFENSE } from '../../src/combat/rules.js';

function* paths(beats, i = 0, draws = [], holds = []) {
  if (i === beats.length) {
    if (!holds.length) yield draws;
    else {
      yield draws;
      yield draws.map((u, k) => holds.includes(k) ? 1 - Number.EPSILON : u);
    }
    return;
  }
  const raw = beats[i], choices = raw.pick ?? [raw];
  for (const [j, b] of choices.entries()) {
    let r = raw.pick ? [...draws, (j + 0.5) / choices.length] : draws;
    if (b.chance < 1) {
      yield* paths(beats, i + 1, [...r, (1 + b.chance) / 2], holds);
      if (!b.chance) continue;
      r = [...r, b.chance / 2];
    }
    if (Array.isArray(b.hold)) yield* paths(beats, i + 1, [...r, 0], [...holds, r.length]);
    else yield* paths(beats, i + 1, r, holds);
  }
}

export function* recipes(game) {
  const d = game.dragon, level = game.level.id;
  const source = d.kit?.MOVES ?? Object.fromEntries(d.debug.abilities().map(b => [b.name, b]));
  const { min, max } = DEFENSE.foeStreak;
  for (const [name, a] of Object.entries(source)) {
    const first = (a.phase ?? 1) - (a.transition ? 1 : 0);
    const last = a.transition ? first : d.T?.windupScale?.length ?? d.phaseAt.length;
    for (let phase = first; phase <= last; ++phase) {
      const counts = a.streak ? Array.from({ length: max - min + 1 }, (_, i) => min + i) : [null];
      for (const count of counts) {
        const list = a.beats ?? [];
        const beats = count && list.length > 1 ? Array.from({ length: count }, (_, i) => i ? list[1 + (i - 1) % (list.length - 1)] : list[0]) : list;
        let variant = 0;
        for (const draws of paths(beats)) yield {
          level, name, phase, label: a.label, hidden: !!a.hidden, transition: !!a.transition,
          variant: ++variant, draws, count, preHold: a.needs === 'held3' ? 3 : null,
        };
      }
    }
  }
}

// Give just this actor's realiser a deterministic stream for a single trigger.
// No global random override, even for a failed trigger or a terrain prerequisite.
export function cue(game, take) {
  const d = game.dragon, b = d.brain;
  if (d.phase !== take.phase) throw Error('Expected phase ' + take.phase);
  if (take.preHold && d.debug.held() !== take.preHold) d.debug.hold(take.preHold);
  if (!b?.K?.realise || !take.draws) return d.debug.trigger(take.name);
  const kit = b.K;
  let i = 0;
  const draw = () => take.draws[i++] ?? 0.5;
  const realise = (n, p, rnd, opts) => n !== take.name ? kit.realise(n, p, rnd, opts)
    : kit.realise(n, p, draw, take.count ? { ...opts, count: take.count } : opts);
  b.K = Object.create(kit, { realise: { value: realise } });
  try {
    return d.debug.trigger(take.name);
  } finally {
    b.K = kit;
  }
}
