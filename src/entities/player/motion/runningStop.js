const smooth = (x) => {
  x = Math.max(0, Math.min(1, x));
  return x * x * (3 - 2 * x);
};
export function carryRun(h, c, world, inv, tick, previous) {
  const t = c.atk.t * 60;
  if (t < 6.5 || t >= 42) return;
  // The shorter sprint exit already carries the actor through the swing.
  // Use its real grounded frame for the boots, with no drawn-only lead.
  if (c.atk.runningHeavy) return { t, action: c.atk, world, inv, short: true };
  const foe = h.performance.game.dragon?.position;
  const prev = previous?.action === c.atk ? previous : null;
  const space = foe ? foe.clone().applyMatrix4(inv).z : 0;
  const room = prev?.room ?? smooth((space - 1.4) / 2.7);
  const pace = smooth((t - 7.4) / 10);
  // A longer simulation sample consumes more of the dash before
  // the landing. Scale the remaining travel at the catch accordingly.
  const span = prev?.span ?? Math.min(2, Math.max(0.5, tick));
  const lean = 0.487 * pace + (0.141 + 0.14 * (1 - span)) * smooth((t - 18) / 5.8);
  const tail = t < 23 ? 1 : t < 26 ? 1 - 0.51 * ((t - 23) / 3) ** 2 : 0.49 * Math.exp(-0.531 * (t - 26));
  // A short hit has a slower residual approach through hit pause.
  const close = 0.117 * pace * (1 - smooth((t - 21.8) / 11.4));
  const lead = (close * (1 - room) + lean * tail * room) * smooth((36 - t) / 4);
  const m = world.clone().multiply(world.clone().makeTranslation(0, 0, lead));
  // Body is the common parent of the entire posed mesh and mount.
  // Leave the reference skeleton in its own space for the remaining
  // body-relative clearance solves. Graph.show commits this once.
  h.body.local.elements[14] += lead;
  return { t, action: c.atk, room, span, world: m, inv: m.clone().invert() };
}
