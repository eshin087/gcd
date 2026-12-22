## ADR-combat-ink — Combat effects follow live contacts (2026-12-21)

**Context**

A boss can start another attack before the last shot lands. A chain can miss before the reel begins. A single choice per character loses these distinctions, and a second blade trail would obscure the fitted Quick sword path.

**Decision**

Build one director per arena. Resolve named attacks and contacts through `profiles.js` and `binding.js`. A native choice skips the additional pass. Earlier stroke styles share emitter code and borrow from the same remaining allowance. Keep the originating attack on shots. Record short-lived anchors for contact, flight, surface response and phase changes, then draw on the final visual step.

Use the existing fire field and actor depth. Budget up to 196 stroke cells and 22 loose glyphs per rendered frame, reduced to 48 and 4 on the lighter path. Reserve particle space for combat warnings. The Quick sword path continues to belong to Wild Forks.

Prepare both Wild Forks and the stroke layer during shader loading. Use the live formats and draw offscreen before input. The hidden stroke has one empty instance and the bolt draws one degenerate triangle. Restore the target, stroke count, shader flag, visibility and draw range. This trades a small amount of loading work for a smoother first strike.

Heaven-Splitting Tide is a deliberate positioning change. Tian Lei charges at his current position and holds it during the clash. The lock timing and damage rules remain in the combat simulation.

**Consequences**

An attack can keep its own effect while the player counters, terrain breaks or a new cast starts. Route both phases of an interrupted cast explicitly. Clear pending marks on retry. Check real gameplay at both budgets, including the actor and the endpoint of an attack. A settings comparison alone cannot verify a moving anchor.
