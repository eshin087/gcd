// THE REACH for the Cinder Wyrm (combat/reach.js, ADR-304; `?reach=b`: opt-in, until its AI throws each attack only where
// the drawn part reaches; `a`, the default, leaves the wyrm as before). Measured (the reach audit,
// integ.mjs `wyrmreach`): its jaws, claws, tail and wings were drawn a median 1.2 m short of the hero when their hit
// spheres met him (claws 1.5, the tail 1.4, the wings 0.7: spheres of 1.4 - 3.2 m round a paw or a snout, the hero's
// 0.45 m cylinder on top, the tail's swept-arc test reaching wherever its arc crossed him). With the reach on, each
// striking part hits with a sphere the size of what is drawn there (WYRM_REACH.r, x SCALE: the hero's cylinder is
// the allowance), the tail only where its drawn links pass him, and a rake's paw is aimed: its arc is bent toward where the
// hero stands as the strike begins (at most `aim` model units), so a claw that hits is a claw that is drawn on him.
// `?reach=0`: every sphere, arc and test as before. Every number in SCALE units (model units x SCALE = metres).
export const WYRM_REACH = Object.freeze({
  // the spheres (x SCALE): before → with the reach
  r: Object.freeze({
    snout: 0.06, // 1.05: the jaws' tip
    head: 0.12, // 0.75: the skull behind it
    paw: 0.02, // 1.1: the claws round the toe
    wrist: 0.01, // 0.8
    forearm: 0.01, // 0.75
    wing: null, // 0.7 / 0.65 / 0.55 kept: a wing hits with its membrane, drawn between the bones the spheres ride on
    chargeSnout: 0.06, // 1.15
    chest: 0.4, // 1.7: the body ploughing into him
    tailPad: 0.12, // + the link's radius (the chain's clearance; the drawn tail is a little thicker; was + 0.4)
  }),
  // the hero's body its bites, claws, tail and charge meet (m, round his axis; null: his 0.45 m collision cylinder, as
  // every spell's). 0.25, his drawn torso, was tried: it took a fifth of the hits away and brought the claws no closer
  body: null,
  // the rake's aim: its arc bent toward the hero by at most `aim` model units (its legs reach what they can)
  aim: 1.6,
  // the tail's swept-arc test: read at the link as far out as the hero stands, its width `tailTol` (x SCALE: the tail's
  // drawn half-width with a little room; it was 0.9), and only out to the drawn tail's end + `tailEnd` (it was
  // spec.reach, 9.5 x SCALE: 18 m, wherever the arc crossed his bearing)
  tailArc: false, // (true: the arc test, narrowed as below; false: the drawn links only)
  tailTol: 0.3,
  tailEnd: 0.15,
});
