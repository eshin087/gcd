## 2026-12-01 — Agents may use Blender fully (docs/blender-full, ADR-blender-full)

**Goal:** the owner asked whether the forced-ASCII rule limits how accurate characters can be, then
whether `scripts/blender/hero_parts.py` limits Blender, and whether it should go: "i dont want the coding
agents to be limited if its not required".

**Finding:** the ASCII rule is not the limit: every character is already a 3D mesh printed as letters by
the art pass. The limits are how the meshes are made (formulas, not modelling against a reference), the
letter resolution at the game camera (the hero ~34 px, bosses ~80 px at 720p), and the motion.
`hero_parts.py` uses Blender only as a math library (bmesh from formulas) for six rigid hero parts. No rule
required that, but it was the only precedent.

**Changed (docs only):** ADR-blender-full: agents may use all of Blender (the MCP, modifiers, sculpting by
script, reference images, one skinned mesh, glTF export). `hero_parts.py` stays as the legacy pipeline for
today's hero and is retired once a model made the new way replaces it. The ASCII render, the cost budget,
destruction and the owner's picks are unchanged. A line in `CLAUDE.md` and a pointer in ARCHITECTURE's
"Blender-built parts".

**Next:** one character built from a reference in Blender, shown plain / today's ASCII / new model in
ASCII. That build adds the glTF loader and checks the art material on a `SkinnedMesh`.
