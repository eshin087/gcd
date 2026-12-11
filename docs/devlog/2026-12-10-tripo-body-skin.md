## 2026-12-10 — The Tripo hero's body skinned on the GPU (player/tripo-skin, ADR-tripo-body-skin)

Step 3 of the animation plan. The prototype (the body's rigid pieces lifted into one mesh, bent on the CPU) moved to the
GPU (three's SkinnedMesh; the art material already reads USE_SKINNING), and `?tripoSkin=b` drops the patches it replaces:
the knee's, shin's, ankle's and elbow's fills. Hip and shoulder fills and the trousers' linings kept (they cover gaps to
the cloth, which this skin does not hold). Measured: knee seams 28.7 → 0.3 cm, ankles 9.5 → 0.1, elbows 13.9 → 1.0;
no script cost per frame (the CPU prototype was 1.2 ms).

**Files:** src/entities/player/gear/tripoBodySkin.js, src/entities/player/gear/tripo.js (TRIPO_SKIN_BARE), tests/integration/bodyskin.mjs,
tests/run.mjs.
**Tested by:** `bodyskin` (new), tripohands, bosshero; the sheets (`sheet.mjs --actor hero --move charge,dodge,run --base . --query tripoSkin=b`).

**Next:** the owner picks from the film; then the default. Open: the sword arm's forearm piece sits 7 mm off its upper
arm at rest (the cut), so its elbow opens 1.0 cm where the others stay under 0.3.
