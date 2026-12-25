- **Less for the browser to clean up** (2026-12-25; no switch). *Changed:* a drawn frame leaves a seventh
  of the garbage it did (Chrome, the Ashfall Courtyard: 3.2 MB a frame down to 0.44), nearly all of it
  out of the hero's own code. Every point of his model stands exactly where it did.

## What's new

- Each frame of a fight now leaves far less behind for the browser to clean up. That clean-up is one of the things that can make a game hitch.
- gcd looks, moves and fights exactly as before.
