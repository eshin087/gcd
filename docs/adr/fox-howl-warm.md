## ADR-fox-howl-warm — A boss hands its hidden bodies to the loading screen (2026-12-31)

**Context.** The first Heaven-Devouring Howl on the Foxfire Terrace froze the picture for 0.3 to 0.7 s as the great fox rose.
`precompile` leaves hidden meshes out on purpose, and the fox (`thousandFox/spirit.js`) is hidden until it is summoned: its
six materials share one program, and that program was compiled and linked in the frame that first drew it.

**Decision.** A boss may give `warmBodies()`, the meshes that draw what it keeps hidden for a move. main.js passes them to
`precompile` as `extra`, so they compile beside the other shaders, and to `warmCombat`, which draws each once into
`pipeline.sceneRT`, the target they are drawn into in the fight. The body stays hidden: its bones are not placed yet, so nothing of it lands.
Showing it for a frame, or compiling everything hidden, was not done: most hidden meshes are looks no one has switched on.

**Consequences.** One program more on the Terrace's loading screen; other levels load as before. A new boss with a
hidden body adds the method. The Howl's other heavy frame, the beam's first contact, is script that has never run before
(39 to 54 ms while the PC was busy); cutting its trench over several steps was tried, saved nothing measurable, and was taken out.
