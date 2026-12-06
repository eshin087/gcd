## 2026-12-06 — The decision page's server survives a bad range (claude/dreamy-kare-09d281, ADR-review-pages)

A decision page on port 5232 died mid-review. The phone had cached a clip's size from before the page was rebuilt and
asked for `bytes=51576832-` of a 50783932-byte file; the handler computed an end before the start and
`fs.createReadStream(f, { start, end })` threw `ERR_OUT_OF_RANGE` inside the request listener, which stops Node.

The file server is now `scripts/moves/clipServe.mjs` (`byteRange`, `clipHandler`), used by `decide.mjs`:
- a range that starts at or past the end, ends before it starts, or is an empty suffix (`bytes=-0`) answers `416` with
  `Content-Range: bytes */<size>`; the page's video asks again from a range that fits;
- a suffix larger than the file (`bytes=-N`, N > size) is the whole file, an end past the file is clamped;
- every read stream has an `error` handler (the file shrinking or vanishing mid-send drops that request only);
- a malformed path (`decodeURIComponent` throws) answers 400, and the handler as a whole is guarded (500, logged).

**Files:** `scripts/moves/clipServe.mjs` (new), `scripts/moves/decide.mjs`, `tests/servecheck.mjs`, `tests/changed.mjs`
(the two scripts now pick `servecheck`).

**Tested by:** `servecheck` runs `clipHandler` in-process on a temporary 1000-byte clip: eleven ranges (whole, open,
clamped, suffix, oversized suffix, the phone's stale start, reversed, empty suffix), a malformed path, a path out of the
folder, then a plain GET to show the server is still up.

**Next:** none. `decide.mjs`'s build step (ffmpeg) is unchanged.
