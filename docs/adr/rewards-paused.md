## ADR-rewards-paused — Pause boss rewards and preserve saves (2026-12-13)

### Context

The owner wants all rewards inactive until the progression system is ready. Lu Wusheng and Xin Yi previously granted techniques (ADR-146 and ADR-158). Paper Double remains unavailable (ADR-148).

### Decision

Keep `BOSS_REWARDS_ENABLED` false in `src/game/unlocks.js`. All runtime consumers use the paused implementation of `Unlocks`. It ignores storage, URL overrides and grants, returns an empty list to new records and exposes no learned techniques to controls. Hide Lab toggles. Keep legacy technique tests against the original store in isolation.

### Consequences

Existing unlock data and historical records stay intact. The bosses' own moves and the draw defense drill remain available. A future decision to resume rewards must include a review of existing saves and the tests for disabled behavior.
