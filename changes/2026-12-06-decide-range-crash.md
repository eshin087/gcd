- **The decision page's server survives a bad range** (2026-12-06, ADR-review-pages). *Fixed:* a phone asking
  `scripts/moves/decide.mjs` for a clip range past the file's end (a clip size cached from before the page was
  rebuilt) threw `ERR_OUT_OF_RANGE` and stopped the server mid-review; such a range now answers 416, a suffix
  larger than the file is clamped, a malformed path answers 400, and no read stream can crash the process.
  The server moved to `scripts/moves/clipServe.mjs`, checked by `servecheck`. Nothing in the game changed.

## What's new
- Behind the scenes: the review pages used to pick the game's looks no longer go down in the middle of a review.
