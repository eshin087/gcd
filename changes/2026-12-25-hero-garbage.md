- **Less for the browser to clean up** (2026-12-25; no switch). *Changed:* a drawn frame leaves a seventh
  of the garbage it did (Chrome, the Ashfall Courtyard: 3.2 MB a frame down to 0.44), nearly all of it
  out of the hero's own code, and its script takes 4.8 ms instead of 6.3 on the PC that measured it. Every
  point of his model stands exactly where it did.

## What's new

- Each frame of a fight is less work for Chrome now, nearly a quarter less on the PC it was measured on, and leaves far less behind for the browser to clean up.
- gcd looks, moves and fights exactly as before.
