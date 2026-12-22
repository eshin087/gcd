## ADR-astra-reset — Clear an interrupted finisher before the next pose (2026-12-13)

### Context

The approved reverse-grip finish in ADR-deathblow-rgrip owns the toss and the held pose. A Lab reset, respawn or switch to another training sequence can clear the finisher phase before its ordinary release. The next pose can reuse the stale command. The game also reads that child transform to measure contact, so a display-only correction would leave the next attack inconsistent.

### Decision

Clear the two commands and the stored rotation at the start of `HeroAnimator.apply` only if a command survives and the owning player has an explicitly empty finisher phase. The existing pose path restores the child before the next sweep. A live finisher keeps ownership. A normal release with cleared commands continues to unwind on the original schedule. Preview rigs with no owner keep their authored commands.

### Consequences

An attack after a reset can once again reach its ordinary target. The fix has no effect on attack definitions, the normal grip, the model, the camera or an uninterrupted finish. Test the real Lab and training controller because both can change the phase out of sequence. Keep this fix independent of the optional display passes.
