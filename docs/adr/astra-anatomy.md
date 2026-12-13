## ADR-astra-anatomy — Inspect a solved pose in multiple coordinate frames (2026-12-13)

**Context**

An elbow can reverse its bend while the hand stays put. A turning chest can also move that elbow a long way across the screen with a stable local bend. An animator can modify matrices only for the draw. A check of the stored quaternion or a distance between consecutive screenshots misses these distinctions.

**Decision**

Keep an offline reader in `scripts/anatomy`. Use the existing seeded move harness to enter named actions. Observe the solved graph in chest, pelvis, actor and world coordinates. Carry the previous bend direction with the limb axis before measuring a reversal. Omit the angle at singular configurations and report displacement and axis swing independently.

Use the rendered boot vertices and the actual wrist bridge frames when present. Measure the articulated vehicle and the Wyrm with their own landmarks. A caller comparing temporary presentation changes can sample the final pose synchronously inside a draw callback. The optional inspection camera borrows the submitted geometry and can reuse the reference projection across versions.

**Consequences**

The lightweight test task covers the measurement contracts and a few real actions. A full roster replay remains a deliberate developer run. It isolates each actor in a fresh process to bound retained scene memory. Deliberate relocations, fast flight and hidden frames require nearby-frame inspection. The browser remains necessary for the skinned Wyrm, hit pauses and visual judgment. No game update, combat clock, rendering default or accepted visual choice changes here.
