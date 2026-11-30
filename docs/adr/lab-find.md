## ADR-lab-find — Finding things in the Lab, and a boss move as a link (`?show=`) (2026-11-30)

- **Context:** the owner (2026-11-30): "put a search bar in each menu to help search, add a way to share a hyperlink
  to show the actual boss attack/spell ... so they can just click on the link and see the animation or move", and
  "think of ways to make the menu easier to navigate and to find and test something". The Lab has grown to a dozen
  sections and hundreds of buttons (the PLAYER section alone holds ~40 rows of switches); the Training panel lists
  60 - 90 situations per boss. Finding one meant scrolling and opening sections by hand, and the only way to show a
  move to someone was a video.
- **Decision:**
  - **One search box per panel** (`dev/labFind.js`), at the top. Lab: every word typed (any order, any case) must be
    in a button's text, its tooltip, its row's label or its section's title; matching sections open for the search
    only (the saved collapse state is untouched), the rest hides; a row whose label matches shows whole (its
    slider too). Training: a situation's name, category, description and move name. Enter presses / plays the first
    match, ↑ ↓ walk the matches in Training, Esc clears then leaves, `/` jumps in. Keys typed in a box stop at the
    box: the game's window listeners, the Lab's 1-9 / [ ] and the Training's R / Enter never see them.
  - **A share link is a Training situation:** `?level=<id>&show=<situation id>` (`move-<ability>` for every boss
    move, plus every other situation: a perfect parry, a flurry, a phase change), `&answer=` the hero's answer to a
    move, `&speed=` the game speed; the page's other switches (the looks, `stage=lab`) are kept. On load the Lab
    runs it looped once a boss stands, with the Lab and the Training panel shut and the banner saying F4 / F1.
    Chosen over a bare `dragon.debug.trigger` replay because the runner already puts the fight in place (god mode,
    the hero placed and answering), so the move reads as it does in a fight. Copied from the Lab's ABILITIES
    (`share`, the selected ability) and the Training bar (`SHARE`, the selected situation); the link also shows in a
    box under the button for when the clipboard is refused. Made on a dev host, it carries the live site's address
    (`LIVE_ORIGIN`, thegcd.vercel.app), so it only shows a move that is on `main`.
  - **Pins and recents:** a right click (a long press on a phone) on any Lab button pins it to a `★` strip under the
    search; the last six buttons pressed fill a `recent` strip. Stored in `gcd.lab.v1` by section key + tooltip
    (stable while a toggle's text changes); one that is not on this level is not shown. **− / +** close / open
    every section.
- **Consequences:** a new Lab button is found by its text and tooltip with no change, so a tooltip is worth writing;
  a new Training situation is shareable by its id. Situation ids are now part of URLs people may keep: renaming one
  breaks old links (a stale `?show=` only logs a warning). The store build has no Lab, so `?show=` does nothing there.
  - Rejected: a search box inside every section (the owner's "each menu" read as each panel: one box that sees every
    section finds across them, which is the point); recording a clip to share (heavy, and the link is live and exact).
