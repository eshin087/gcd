## ADR-heavy-feet-forward — The heavy charge's feet point forward (2026-12-07)

- **Context:** the owner, 2026-12-07: "the feet need to be pointing forward during the heavy attack not sideways". The held
  charge turned the toes 33 degrees (right) and -19 (left) out from his facing.
- **Decision:** `anim.js` `CHARGE_FEET` ([0.15, -0.17] rad, eased in with the charge) sets both toes so they read forward,
  -5 / -5 degrees from his facing, unless the stance's own toe pose (`TC.toes`) or a kept-feet move owns them. `?chargeFeet=0`
  is the stance before.
- **Consequences:** the held charge stands square to the foe. The cleave's lunge still turns the REAR foot about 60 degrees
  out for the step (`dashFeet`); that is the stride's push-off, left for the owner to decide.
