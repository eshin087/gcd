import { lookOf } from './lookSwitch.js';

// LIMBS THAT KEEP THEIR PLACE (`?limbs=0|a`, the Lab's LOOKS row; ADR-limb-memory). Measured 2026-12-22 on every move of
// the nine duelists (174 moves, frame by frame): 150 times an elbow, a knee, a foot or a hand crossed 22 cm to 1.3 m in
// ONE frame, with next to nothing before and after it (81 with `a`; what is left is the speed of his spins and kicks, and
// the contact's own hold). Three causes:
//
//   1. THE POSE TRIED OUT. As a blow comes (contact.js `reach`, 0.14 s before its impact), and again where it lands
//      (duelist.strikeContact, parryContact), the engine poses him at another moment of his clip to read where the strike
//      will be, then poses the frame. But the animator REMEMBERS from one pose to the next: which side of its line each
//      elbow and knee was on (so it swings round at a rate instead of flipping), which foot stands where and which is
//      mid-step, the head's turn. The pose tried out overwrote all of it. On the next frame a knee
//      began from the side it will have at the impact, a planted foot from where it will be planted. Here the memory of
//      the last DRAWN pose is kept through every pose that is only tried out, and while a blow is held at its contact
//      (brain.pin) it belongs to the held pose, not to the clip running on underneath. HIS CLOTH IS LEFT AS IT WAS: it
//      reads the poses tried out too, and that keeps a cape close behind him; left out of them (tried 2026-12-22) the
//      cape swung wide at every blow and hid the body that strikes.
//   2. TOO LITTLE TIME TO DRAW BACK (followTime.js, the same switch).
//   3. LET GO ALL AT ONCE. As a rush passes 9 m/s, or a leap leaves the floor, the feet are the clip's (anim.js
//      _feetClip): a foot still standing half a metre behind him was there in one frame. It swings there over RELEASE s,
//      in a step's arc where the way is long and near the floor (drawn straight there it skated), and one that comes
//      down before it has arrived swings on to its place instead of being planted short and pulled.
//
// Where and when a blow lands never moves: the contact's own pose is drawn as before. '0' = as before; `a` is the owner's
// pick ("Cleaner moves", 2026-12-22).
export const limbMemoryOn = () => lookOf('limbs', '0') === 'a';

/** s: a foot from the floor to its clip as a rush or a leap takes him off it. */
export const RELEASE = 0.1;

/** What the animator (player/anim.js) carries from one drawn pose to the next for his limbs: data only, no joints. The
 *  cloth's is not here (above). */
export const LIMB_MEMORY = Object.freeze(['elbowR', 'elbowL', 'kneeR', 'kneeL', 'gripSide', 'neckYaw', 'wristL', 'feet', '_pv']);
const SCALARS = Object.freeze(['cycOn', 'phase', 'stepCool']);

const plain = (v) => v === null || typeof v !== 'object';
/** Copy the data of `o` into `s` (its own shape, made on the first call only). */
function take(o, s) {
  for (const k in o) {
    if (!Object.hasOwn(o, k)) continue;
    const v = o[k];
    if (plain(v)) s[k] = v;
    else take(v, plain(s[k]) ? (s[k] = {}) : s[k]);
  }
}
function give(o, s) {
  for (const k in s) {
    const v = s[k];
    if (plain(v)) o[k] = v;
    else if (!plain(o[k])) give(o[k], v);
  }
}

/** One animator's limb memory, saved and put back. Allocates on its first save only. */
export class LimbMemory {
  constructor(anim) {
    this.anim = anim;
    this.s = {};
    this.ok = false;
  }

  save() {
    const a = this.anim, s = this.s;
    for (const k of LIMB_MEMORY) if (!plain(a[k])) take(a[k], (s[k] ??= {}));
    for (const k of SCALARS) s[k] = a[k];
    this.ok = true;
  }

  restore() {
    if (!this.ok) return;
    const a = this.anim, s = this.s;
    for (const k of LIMB_MEMORY) if (s[k] && !plain(a[k])) give(a[k], s[k]);
    for (const k of SCALARS) a[k] = s[k];
  }
}
