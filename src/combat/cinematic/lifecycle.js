import { max, min, sat } from './pen.js';
import { ending } from './endings.js';
import { entrance } from './entrance.js';
import { kindle, molt, recode, second, rewrite, skin, infinity } from './rise.js';
import { ascend, breath, afterimage, shedding, ignitions } from './unveil.js';
import { gearbox } from './ratchet.js';

// These follow the live encounter clock.
// Debug phase setters also emit phase events. Except for the Hauler's
// instantaneous change a phase event alone never starts a transformation.
const map = {
  ash: kindle,
  cinderwood: molt,
  code: recode,
  fox: skin,
  veil: infinity,
  ring: ascend,
  grove: breath,
  city: afterimage,
  foundry: shedding,
  starless: ignitions,
};
const acts = {
  kindle: 2,
  ashWind: 3,
  phase2: 2,
  phase3: 3,
  ironSeeds: 2,
  rising: 3,
  thousandBodies: 2,
  foxMantle: 3,
  unveil: 2,
  measureless: 3,
  ascend2: 2,
  ascend3: 3,
  thumbWidth: 2,
  heldBreath: 3,
  smileDrops: 2,
  noOneWatching: 3,
  skinBreaks: 2,
  weaponsFree: 3,
  trueFrame: 4,
  ignite2: 2,
  ignite3: 3,
  ignite4: 4,
};
export function phase(s, c, d, e) {
  const q = e.life.latest();
  if (q.live && q.name === 'death') {
    if (s.app.allows('bossDeath')) ending(s, c, d, q);
    return;
  }
  if (q.live && q.name === 'wake' && q.age < q.b + 0.93 && s.app.allows('intro')) return entrance(s, c, d, e, q);
  if (s.id === 'interchange') {
    if (q.live && q.name === 'phase' && q.age < 1.74 && s.app.allows('phase' + q.a)) gearbox(s, c, d, q.age, q.a);
    return;
  }
  if (s.id === 'code') {
    if (c.name === 'secondHand' && !c.aborted && s.app.allows('secondHand')) return second(s, c);
    // The fake death is a reaction, not an action. This clock is frozen
    // with the body and is cleared on the exact tick Rising takes over.
    if (d._fall && s.app.allows('phase3')) return rewrite(s, c, d, d._fall.t);
  }
  const n = acts[c.name];
  if (!n || c.aborted || c.exit > 0.63 || !s.app.allows('phase' + n)) return;
  // A two-beat domain charges through both beats. A charge, hard stop and
  // the new form's recovery stay on the animation clock at every speed.
  let u = c.u,
    t = c.after;
  if (c.name === 'measureless') {
    const b = c.act?.beats?.[1];
    if (b) {
      t = c.t - b.impact;
      u = sat(c.t / max(0.02, b.impact));
    }
  }
  if (t < 1.61) map[s.id]?.(s, c, d, n, u, t);
}
