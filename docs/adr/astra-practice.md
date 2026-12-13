## ADR-astra-practice — Keep coached attempts out of progression (2026-12-13)

### Context

A normal tell can describe a sword cut or sustained fire. The Wyrm's breath is blockable and cannot be parried. Its contact ticks still take health through guard. A generic white-glint reminder misses that distinction.

### Decision

On the web, `?astraPractice=1` opens the Training Room. A separate Lab Training instance places the actors and triggers a single move. The player supplies every response. The runner accepts a held block at both ends of a drill. Feedback uses actual combat answers and the clash, lock and Mikiri events. The ordinary simulation, input bindings, camera, cues and settings stay in charge.

`&drill=field` or a level without a drill keeps ordinary encounters. The death recap reads the lethal combat answer, its damage kind when available, and the flow's burn fallback. Move-specific advice precedes a tell fallback. Field and lessons use memory-only records, unlocks and move totals. A field rush needs page travel, so only its splits and clock use a separate session key. Input and accessibility preferences remain shared.

Only the Exit control reads the ordinary session key. For a valid unfinished scored run it offers Resume Rush, names the saved level and warns of a death if a fight was running. It checks again on click and requires a fresh click if the save changed. Return opens the same game path with only the saved level and rush flag so practice switches cannot void the run. The normal recorder handles arrival and any reload death under ADR-179.

### Consequences

No scored record, persistent technique or stored move totals come from practice. Leaving the field discards its unsaved techniques. Tap Interact to play and hold it to advance. Only a new press counts. A held controller button on the first poll of a new lesson needs a release before the next press can register. The store build excludes the practice runner at import time. Removing the flag restores the ordinary flow. No balance or sound setting changes.
