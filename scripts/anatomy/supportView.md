# Support view in the Motion Lab

This optional camera shows the live submitted mesh in diagnostic materials. It runs in a separate renderer. It does not advance the simulation. Keep the regular gameplay view for timing, visibility, lighting and effects.

Use `createGeometry(game, 'boss', width, height, 'anatomy')` from `supportView.js` after the actor has loaded. Use one instance per take. Call `draw()` synchronously in the final pose callback. Pass the reference frame’s 16-number world view-projection array to the paired `draw(view)`. Dispose both instances at the end. An unsupported actor or unavailable pose yields `null`.

## Reading the image

The level cyan line is world height zero. Coral shows fragments below that line. This is a flat reference for the recorded arenas. A low point does not establish weight-bearing, friction, a hit or floor visibility in gameplay.

| Surface | Colors | Optional world points |
| --- | --- | --- |
| `wyrm` | Blue forefeet, gold hindfeet | `forePadL`, `forePadR`, `hindPadL`, `hindPadR` |
| `hauler` | Blue right leg, gold left leg, mint boots and deployed wheels | `bootLowL`, `bootLowR` and each of `wheelFrontLow`, `wheelMidLow`, `wheelRearLow` with suffix `L` or `R` |
| `skin` | Monochrome whole-body skin | None |

The returned `points` object contains the lowest submitted vertex in each visible region as `[x, y, z]` in metres. A toe and heel can trade places as the lowest vertex. Hidden or absent regions are omitted. The Wyrm uses full skinned vertex positions, grouped by strongest distal limb influence. Hauler markers follow the active leg hierarchy. Wheel markers require local vertical scale of at least 0.7. Stowed boot geometry can remain visible during a fold.

The camera holds the first heading and follows translation. The support views crop upper bodies. The frame can expand down to include a deep axle dip or up for a tall whole-body pose. Both comparison images use the reference projection. The diagnostic excludes the effects and textures of the gameplay render.

Run `node --test scripts/anatomy/supportView.test.mjs` from the checkout root. The tests use real Three geometry with a renderer stub. They cover clipping setup, low vertices, form changes, projection lock, random isolation and ownership of borrowed buffers. Browser image review remains a separate check.
