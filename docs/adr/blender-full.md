## ADR-blender-full — Agents may use Blender fully for models; hero_parts.py is the legacy pipeline (2026-12-01)

### Context
ADR-037 (2026-11-09) put the hero's organic parts (hair, collar, lapels, blade, cape, pauldron) in
`scripts/blender/hero_parts.py`: a headless Blender run that builds each part vertex by vertex from
formulas with `bmesh` / `mathutils`. It was headless because the interactive Blender MCP link timed out
on every call that day. The rest of every character (head, torso, limbs, every boss) is JS primitives
(`heroGeo.js`, `glyphGeometry.js`) hung as rigid pieces on joints.

That pipeline uses Blender only as a math library: no sculpting, no modifiers (subdivision, smooth,
solidify), no reference images, no single continuous mesh, no rig weights. It is still modelling by
writing formulas, the weakness the owner has flagged in agents' 3D character work (2026-11-29, the
animation quality toolkit direction). No rule ever required agents to model this way, but ADR-037 is the
only Blender precedent, so agents copied it. The owner, 2026-12-01: "i dont want the coding agents to be
limited if its not required".

### Decision
- **Agents may use all of Blender to make a model.** That means:
  - the interactive Blender MCP tools (now reachable), with screenshots and viewport renders to check
    the work as it goes;
  - modifiers, sculpt brushes driven by script, curves and reference images set up in the scene;
  - one continuous mesh per character instead of rigid pieces, rigged and skinned in Blender where it
    helps;
  - export as glTF (`.glb`).

  A model built this way should keep a script or a committed `.blend` that rebuilds it, so the next agent
  can change it. It need not be generated from formulas.
- **Live Blender first, headless otherwise, and always look (added 2026-12-01, the owner's ask).**
  - Use the live Blender (the MCP) when it is open and answers.
  - Otherwise run Blender headless (`blender --background --python`). It has the same tools: modifiers,
    sculpting by script, rigging, glTF export, renders.
  - Either way, never model blind. Render the model from the front, side, back and three-quarter, and at
    the game camera's angle. Compare it with the reference, and fix what differs, before the owner sees it.
- **`hero_parts.py` is the legacy pipeline for today's hero only.** It stays, because the shipped hero's
  hair, collar, lapels, blade, cape and pauldron come from it. It is not the template for new characters,
  bosses or props. It is retired, in its own decision, once a model made the new way replaces those parts
  and the owner has picked it.
- **What does not change:**
  - Everything visible is still drawn through the glyph systems: a character through the art path
    (`FLAG.ART`), a background object through the prop art path. The ASCII look is the render, never an
    option to switch off.
  - A plain shaded render of a model is a review aid for the owner (to tell a mesh problem from a
    letter-print problem). It is shown side by side with the in-game ASCII version and never ships.
  - The cost budget (ADR-206), the destruction rules (bricks are cut at build time), the owner picking
    looks from rendered options, and the hero / human bosses not being restyled without the owner's ask.
  - Animation stays in the game's code (keys and the see-and-measure tools). Blender is for the model
    and its rig, not for posing moves, unless the owner asks.
  - A bought or downloaded model needs a licence that allows sale (the owner plans to sell gcd).

### Consequences
- The game has no glTF loader yet, and no character in it is a skinned mesh. Every rig is rigid pieces on
  joints, and `rigidBatch.js` skips skinned meshes. The first model made the new way adds the loader
  (three's `GLTFLoader`, in the release bundle), checks that the art material prints a `SkinnedMesh`
  correctly (normals, `aGUV`, `aPart`, the ink lines), and adds the model to the cost budget.
- A new model needs the per-vertex data the art pass uses (`aGUV`, `aPart`). It can come from the
  model's UVs and its material or vertex groups, written at export or derived at load.
- The first trial is one character built from a reference, shown to the owner three ways (plain model,
  today's in-game ASCII, the new model in ASCII), to learn whether the model was the bottleneck before a
  bigger switch.
- ADR-037 is not rewritten. This ADR supersedes its "headless and formula-built" part for new work.
