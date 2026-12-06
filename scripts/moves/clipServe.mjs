// The decision page's file server (scripts/moves/decide.mjs, ADR-review-pages): one folder, nothing else, with range
// requests so every browser can seek the clips. Its own module so tests/servecheck.mjs can run it without ffmpeg.
//
// No single request may stop the server: the owner reviews on the phone, and a dead page mid-review loses the answers.
// On 2026-12-06 a phone holding a stale clip size (the page had been rebuilt with a shorter clip) asked for a range
// that started past the file's end; the read stream threw ERR_OUT_OF_RANGE and took the whole process down. So an
// unsatisfiable range answers 416, every read stream has an error handler, and the handler as a whole is guarded.
import fs from 'node:fs';
import path from 'node:path';

const TYPES = { '.mp4': 'video/mp4', '.html': 'text/html; charset=utf-8' };

// The byte range a `Range` header asks of a file of `size` bytes (RFC 9110 14.1.2; the first range only):
//   null                   no range, or one this server does not read: answer the whole file (200)
//   { start, end }         inclusive, clamped to the file (206)
//   { unsatisfiable: true } it starts at or past the end, ends before it starts, or is an empty suffix (416)
export function byteRange(header, size) {
  const m = /^\s*bytes\s*=\s*(\d*)\s*-\s*(\d*)/i.exec(header ?? '');
  if (!m || (m[1] === '' && m[2] === '')) return null;
  if (m[1] === '') {
    // a suffix: the last N bytes; larger than the file means the whole file
    const n = Number(m[2]);
    if (!(n > 0) || size === 0) return { unsatisfiable: true };
    return { start: Math.max(0, size - n), end: size - 1 };
  }
  const start = Number(m[1]);
  const end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
  if (!Number.isSafeInteger(start) || start >= size || end < start) return { unsatisfiable: true };
  return { start, end };
}

// The request handler for http.createServer: serves `dir`'s own files by base name ('/' is index.html).
export function clipHandler(dir) {
  return (q, r) => {
    try {
      let n;
      try {
        n = decodeURIComponent(q.url.split('?')[0]);
      } catch {
        r.writeHead(400);
        return r.end('bad path');
      }
      if (n === '/') n = '/index.html';
      const f = path.join(dir, path.basename(n));
      let st;
      try {
        st = fs.statSync(f);
      } catch {
        st = null;
      }
      if (!st?.isFile()) {
        r.writeHead(404);
        return r.end('no');
      }
      const size = st.size;
      const base = { 'Content-Type': TYPES[path.extname(f)] ?? 'application/octet-stream', 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store' };
      const range = byteRange(q.headers.range, size);
      if (range?.unsatisfiable) {
        r.writeHead(416, { ...base, 'Content-Range': `bytes */${size}`, 'Content-Length': 0 });
        return r.end();
      }
      const send = (opts) => {
        const s = fs.createReadStream(f, opts);
        s.on('error', () => r.destroy()); // the file went away or shrank mid-send: drop this request, keep the server
        s.pipe(r);
      };
      if (range) {
        r.writeHead(206, { ...base, 'Content-Range': `bytes ${range.start}-${range.end}/${size}`, 'Content-Length': range.end - range.start + 1 });
        send({ start: range.start, end: range.end });
      } else {
        r.writeHead(200, { ...base, 'Content-Length': size });
        send(undefined);
      }
    } catch (e) {
      console.error(`decide: request ${q.url} failed: ${e?.message ?? e}`);
      if (!r.headersSent) r.writeHead(500);
      r.end();
    }
  };
}
