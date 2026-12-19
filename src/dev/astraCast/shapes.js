// ADR-astra-cast. Offsets in the duelist body's own metres and radians.
// Derive the breakdowns from each realised beat, including variable holds.
// They never advance or retime a tell, animation clip, windup or hit.
export const sat = x => Math.min(1, Math.max(0, x));
export function ease(x) {
  const u = sat(x);
  return u * u * (3 - 2 * u);
}
export const arch = t => 4 * sat(t) * (1 - sat(t));

const spins = new Set(['crane', 'windSpin', 'emberWhirl', 'leapSpin']);
const thrusts = new Set(['plumThrust', 'piercingAsh', 'hesitate', 'needles', 'needleDart']);
const casts = new Set(['ashCrescent', 'severingWind', 'twinEmbers', 'emberFan', 'qiStorm', 'wristFlick']);
const flight = new Set(['flyBy', 'flyBy2', 'flyBy3', 'throughTower', 'meteor', 'fallingSky']);
const eyes = new Set(['stare', 'redGlare', 'blink', 'scorchedAvenue', 'crossedGlare']);
const redirect = new Set(['changingPlaces', 'relay', 'twinFall', 'allAtOnce', 'buryingLeaves']);
const barrel = new Set(['ironRain', 'ironLeap', 'turningWheel', 'twoThunders', 'reload']);

// An arm's pole bias is a sweep around the existing shoulder → palm line.
// The contact arm gets no accent through its active frames.
export class Shape {
  sample(d) {
    this.x = this.y = this.z = this.hips = this.turn = this.lean = this.roll = 0;
    this.left = this.right = this.knee = 0;
    this.chamber = this.sweep = this.brim = 0;
    this.twinStep = false;
    this.lock = this.lockL = this.lockR = this.lockKL = this.lockKR = 0;
    const a = d.brain.act;
    if (!a?.beats.length) {
      // Recovery under interruption is a separate source clip. Let its shoulders
      // answer the hit, settling the sleeves as the planted knee compresses.
      const reaction = d.brain.react;
      if (reaction && d.mode === 'react') {
        const k = arch(d.brain.clipT / Math.max(0.12, reaction.clip?.dur || 0.36));
        this.y = -0.022 * k;
        this.lean = 0.065 * k;
        this.left = 0.08 * k;
      }
      return;
    }
    const t = a.t, name = a.name;
    let i = 0;
    while (i + 1 < a.beats.length && t >= a.beats[i + 1].start) ++i;
    const b = a.beats[i], def = b.def, part = def.part ?? '';
    const u = sat((t - b.start) / Math.max(0.01, b.impact - b.start));
    const end = a.beats[i + 1]?.start ?? a.end;
    const v = sat((t - b.impact) / Math.max(0.01, end - b.impact));
    const load = ease(u / 0.66) * (1 - ease((u - 0.73) / 0.27));
    const drive = ease((u - 0.28) / 0.72) * (1 - ease(v));
    const settle = arch(v);
    const side = part.endsWith('L') ? 1 : part.endsWith('R') ? -1 : i % 2 ? 1 : -1;
    const heel = part.startsWith('foot') || part.startsWith('knee');
    const wave = load - 0.62 * drive;
    const phase = d.phase;

    switch (d.game.level.id) {
      case 'ash': {
        if (spins.has(name) || def.zone?.kind === 'ring') {
          // Pull the leading sleeve in and let the other swing wide to brake.
          this.hips = -0.14 * side * load;
          this.turn = 0.23 * side * wave;
          this.y = -0.038 * load - 0.022 * settle;
          this.left = side * (0.32 * load - 0.18 * settle);
          this.right = side * 0.14 * wave;
        } else if (thrusts.has(name) || def.zone?.kind === 'line') {
          this.z = -0.028 * load + 0.044 * drive;
          this.lean = -0.06 * load + 0.125 * drive;
          this.turn = -0.12 * wave;
          this.left = 0.23 * load;
        } else if (casts.has(name) || def.release) {
          this.x = -0.035 * wave;
          this.roll = 0.11 * wave;
          this.left = 0.34 * load;
          this.turn = 0.095 * load;
        } else {
          this.lean = 0.08 * wave;
          this.left = 0.22 * load;
          this.roll = side * 0.075 * wave;
        }
        if (name === 'crane' && i === 2) {
          // Open a line past the brim. Rise into the overhead grip, then
          // follow the hands forward as the feet extend for the landing.
          const p = (t - a.beats[1].end) / b.W;
          const k = this.brim = ease((p - 0.135) / 0.17) * ease((1 - p) / 0.17);
          this.lean -= 0.21 * k;
          this.turn = this.turn * (1 - k) - 0.095 * k;
          this.left *= 1 - k;
          this.right *= 1 - k;
          this.y = this.y * (1 - k) + 0.048 * k;
          this.z += -0.015 * k + 0.060 * ease((p - 0.75) / 0.15) * ease((1 - p) / 0.08);
        }
        break;
      }
      case 'starless': {
        // Widen the elbows around the long centre grip in form three. The
        // fourth Eclipse beat gathers behind the rear hip for the line thrust.
        this.twinStep = phase === 2;
        const long = name === 'redEclipse' && i === 3;
        this.hips = 0.1 * side * load;
        this.turn = -side * (long ? 0.22 : 0.13) * wave;
        this.y = -(long ? 0.052 : 0.028) * load;
        this.z = long ? -0.033 * load + 0.042 * drive : 0;
        this.left = (phase === 3 ? 0.24 : -0.12 * side) * load;
        this.right = -0.16 * load;
        this.lean = long ? 0.13 * drive : 0.06 * settle;
        break;
      }
      case 'ring': {
        // Compact take-off, open in suspension and sit behind the landing.
        const air = ease(d.position.y / 0.48);
        const slam = part === 'palms' || part === 'feet';
        this.y = -0.056 * (load + 0.72 * settle) * (1 - air);
        this.lean = air * (-0.10 * load + 0.12 * drive) + (slam ? 0.14 : 0.065) * settle;
        this.left = 0.25 * load * (0.4 + air);
        this.right = -0.17 * load;
        this.turn = -0.12 * side * wave;
        break;
      }
      case 'fox': {
        // The real body drops onto the pivot foot before a paper hand-off.
        // Copies keep their own existing plans and scarf springs.
        this.x = -side * (redirect.has(name) ? 0.055 : 0.032) * wave;
        this.y = -0.04 * load;
        this.knee = 0.12 * side * load;
        this.hips = -0.15 * side * wave;
        this.roll = side * 0.105 * wave;
        this.left = side * 0.26 * load;
        break;
      }
      case 'grove': {
        // Turn at the waist below the fixed draw line, then gather the rear
        // elbow as the blade returns. Both hands stay on their own sockets.
        this.hips = (def.draw ? -0.17 : -0.08) * wave;
        this.turn = 0.135 * wave;
        this.y = -0.032 * load;
        this.right = -0.23 * load + 0.10 * settle;
        this.left = 0.14 * load;
        break;
      }
      case 'code': {
        const held = barrel.has(name) || def.cast;
        // The non-striking knee crosses the hip in each butterfly kick.
        // The same fast axis change happens at the opening hand switch.
        // Keep those authored arcs instead of carrying a stale bend across.
        if (def.blow === 'butterfly') this.lock = this.lockKL = this.lockKR = ease(d.position.y / 0.20);
        if (def.secondHand) this.lock = this.lockR = ease((0.46 - u) / 0.15);
        if (def.sweep && part === 'footR') {
          // Lead the sweep with the knee from the tucked coil.
          this.chamber = ease((u - 0.50) / 0.12) * ease((0.97 - u) / 0.09);
          this.sweep = ease((u - 0.62) / 0.26);
        }
        this.x = side * 0.028 * load;
        this.y = -(a.def.transition ? 0.06 : 0.038) * load;
        this.knee = 0.105 * load;
        this.hips = -0.11 * side * wave;
        this.lean = held ? 0.035 * wave : 0.095 * wave;
        this.left = held ? 0 : 0.24 * load;
        break;
      }
      case 'city': {
        if (eyes.has(name) || part === 'eyes' || def.beam) {
          this.left = 0.21 * load;
          this.right = -0.13 * load;
        } else if (flight.has(name)) {
          // Lead with the breastbone, peel one arm away as the brake.
          this.lean = -0.075 * load + 0.16 * drive - 0.095 * settle;
          this.roll = side * 0.12 * load;
          this.left = 0.29 * load - 0.18 * settle;
        } else {
          this.turn = -side * 0.115 * wave;
          this.left = 0.095 * load;
          this.y = -0.025 * load * (1 - ease(d.position.y / 0.3));
        }
        break;
      }
      case 'veil': {
        // The foot stays tucked for the side kick. Hold the outside knee
        // through the early windup, then release it before the impact.
        if (def.mo?.kind === 'side' && part === 'footR') {
          this.chamber = ease((u - 0.51) / 0.16) * ease((0.99 - u) / 0.06);
          this.sweep = 1;
        }
        this.x = side * (heel ? -0.052 : 0.041) * load;
        this.turn = side * 0.17 * wave;
        this.roll = side * (heel ? 0.12 : -0.08) * load;
        this.left = 0.26 * load;
        this.right = -0.17 * load;
        break;
      }
      case 'foundry': {
        // Restrained palms in the shell. The machine loads both actuators
        // and recoils through a much deeper compression on a form change.
        this.y = -(a.def.transition ? 0.071 : phase > 1 ? 0.047 : 0.022) * (load + 0.57 * settle);
        this.lean = a.def.transition ? 0.135 * load - 0.091 * settle : 0.08 * wave;
        this.knee = phase > 1 ? 0.11 * load : 0;
        this.left = (phase > 1 ? 0.25 : 0.11) * load;
        this.right = -0.17 * load;
        break;
      }
    }

    // Lock the attacking limb's whole segment, not just the wrist centre.
    // On overlapping beats use the nearest lock including its recovery edge.
    for (let j = Math.max(0, i - 1); j <= Math.min(i + 1, a.beats.length - 1); ++j) {
      const pulse = a.beats[j];
      if (pulse.feint || !pulse.def.part && d.T.weapon === 'sword') continue;
      const gate = ease((t - pulse.impact + 0.18) / 0.12) * (1 - ease((t - pulse.end) / 0.12));
      const limb = pulse.def.part;
      this.lock = Math.max(this.lock, gate);
      if (limb === 'fistL' || limb === 'elbowL' || limb === 'palms' || limb === 'hand') this.lockL = Math.max(this.lockL, gate);
      if (limb === 'fistR' || limb === 'elbowR' || limb === 'palms' || limb === 'gunR') this.lockR = Math.max(this.lockR, gate);
      if (limb === 'footL' || limb === 'kneeL') this.lockKL = Math.max(this.lockKL, gate);
      if (limb === 'footR' || limb === 'kneeR') this.lockKR = Math.max(this.lockKR, gate);
    }
  }
}
