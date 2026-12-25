- **A frame's garbage is tested** (2026-12-25, ADR-206; no switch). *Added:* `npm test` plays ten seconds of a fight and
  fails when a frame leaves a lot more for the browser to clean up than it does today, so one careless line cannot bring
  back the megabytes that were taken out of the hero's code.

## What's new
- Behind the scenes: the work each frame leaves behind is now checked automatically, so fights stay as smooth as they are today.
