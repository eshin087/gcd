## ADR-hauler-face — The Hauler stands straight; a sinister face after the sheet (2026-12-01)

- **Context:** the owner: "the boss is always slanted in an angle instead of standing straight" and "look back at the
  reference art and improve the look and feel. make the face look more sinister evil and cool. right now face looks
  goofy".
- **Found:** the slant was on purpose: the robot's root leaned its top 0.2 rad away from the camera (the landmarks'
  rule, to fight the 58 degree camera's foreshortening). From every angle but the game camera's it read as a tilt. The
  face read goofy for two reasons: its crests stood upright and parallel (a rabbit's ears), and its eye slits rose to
  the middle (a sad look) where anger slants them down.
- **Decision:**
  - **It stands straight** (hauler.js: no lean; it keeps the 8 % taller drawing).
  - **The face** (`body.js`, `?haulerFace=old|a|b`, read once at build): 'a' the VIPER (default): a narrow helmet down
    to a sharp chin, a dark mask set in its face, a heavy V brow over small yellow eye slits slanting down to the
    middle, the two blade crests swept back and spread in a V as on the sheet, a crown ridge, a chin blade; 'b' the
    COBRA: the viper with hood plates flared out behind the cheeks and mandibles at the jaw; 'old' the face before.
- **Consequences:** a few more plates on the head (the cost budget holds). The default is the viper until the owner
  picks; the cobra is one switch away.
