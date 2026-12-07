## ADR-guard-sink — The guard's crouch made shallower, behind a switch (2026-12-06)

- **Context:** the hero's guard (`refGuard`, ADR-207) sinks the body 25 cm and pushes the knees out, numbers set for
  `REF_GUARD`'s wide feet. Since the owner's `?guardFeet=a` (ADR-308) the feet stay where he stands, so the same sink
  folds both knees to ~92° (standing ~25°) and drops him a quarter metre on every press. Costume 11's baggy trousers
  hide the fold; the Tripo hero's slim legs, below its shortened cloak, show it. The owner, 2026-12-06: "the leg
  movement and bent shape is still looking bad and unnatural during the guard stance".
- **Decision:** `GUARD_SINK` in `src/entities/player/refStance.js` holds the crouch as data (`at`: the drop as the
  guard starts, `drop`: the sink added over `REF_GUARD.sink`, `knees`: the knees' push out), picked by
  `?guardSink=today|a|b|c` (knees 92 / 74 / 58 / 45°, the hips 26 / 16 / 9 / 5 cm down). The owner picked **B** of
  the three filmed options (2026-12-06, "Use B"), then "Only the Tripo hero": `GUARD_SINK_TRIPO` 'b' is the default
  on a rig wearing the Tripo model (`tripo.coat`), `GUARD_SINK_DEFAULT` 'today' on every other look; `?guardSink=`
  forces one on all (the cross ward, `?guard=ward`, is untouched).
- **Consequences:** a shallower guard raises the blade by the same few centimetres (the hands ride the body). The
  headless hero wears the Wanderer, so the suites keep today's crouch; HEROREF's sink bound follows the table.
