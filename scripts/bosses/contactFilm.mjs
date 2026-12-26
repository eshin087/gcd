// A blow and the hero it meets, frame by frame, in the real game: both of them as bare bodies (the hero green), seen close from
// the side, from above and as the player sees them, the figure of the fight (the one before) over the drawn one (ADR-boss-anatomy, the piece
// `contact`; scripts/bosses/contactMeter.mjs counts what these pictures show).
//
//   node scripts/bosses/contactFilm.mjs --level=ash --moves=wristFlick,crane --phase=1 --hero=hit --slots=4
// Options: --hero=hit|guard|parry|dodge|none · --looks=0,contact (the switch `?anatomy=` of each row) · --views=side,top,left,cam,front
//   --blow=n (the blow of the move, from 0; default: every one) · --before=8 --after=9 (frames round the blow) · --every=1 · --from= --to= (frames
//   of the move, instead of round a blow) · --tile=170x170 · --cols=9 · --half=m · --ascii (the game's own picture as well) · --trace (the drawn clock, frame by frame) · --dist=m · --out= · --port= --cdp= (else 5451 and 9751 + the film slot)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import url from 'node:url';
import { slot } from './film.mjs';
import { Rig } from '../moves/sheet.mjs';

const REPO = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..', '..');
const opt = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => {
  const i = a.indexOf('=');
  return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)];
}));
const num = (k) => (opt[k] === undefined ? undefined : Number(opt[k])), pair = (k, d) => (typeof opt[k] === 'string' ? opt[k].split('x').map(Number) : d);

const out = path.resolve(opt.out ?? path.join('.moves', 'overhaul', 'film', 'contact'));
fs.mkdirSync(out, { recursive: true });
const turn = await slot();
try { os.setPriority(process.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* as it is */ }
// (a port of its own per slot, so two films never meet)
const rig = new Rig({ port: num('port') ?? 5451 + turn.i, cdp: num('cdp') ?? 9751 + turn.i, size: pair('size', opt.ascii ? [1920, 1080] : [640, 360]), outRoot: out, seed: num('seed') ?? 633 });
const t0 = Date.now();
let bad = 0;
try {
  await rig.start();
  const page = "(async () => { window.__C = await import('/scripts/bosses/contactFilm.js?v=" + Date.now() + "'); return window.__C.open(); })()";
  await rig.load(path.resolve(opt.root ?? REPO), opt.level ?? 'ash', String(opt.query ?? ''));
  await rig.eval(page);
  for (const name of String(opt.moves ?? '').split(',').filter(Boolean)) {
    for (const hero of String(opt.hero ?? 'hit').split(',')) {
      const o = {
        name, hero, phase: num('phase') ?? 1, looks: String(opt.looks ?? '0,contact').split(','), views: String(opt.views ?? 'side,top').split(','), blow: num('blow'), before: num('before'), after: num('after'), every: num('every'), from: num('from'), to: num('to'),
        tile: pair('tile'), cols: num('cols'), half: num('half'), mid: num('mid'), ascii: !!opt.ascii, trace: !!opt.trace, dist: num('dist'), ghost: !!opt.ghost, crop: num('crop'), out: `${opt.level ?? 'ash'}-${name}-P${num('phase') ?? 1}-${hero}${opt.suffix ? '-' + opt.suffix : ''}`,
      };
      try {
        const r = await rig.eval(`window.__C.take(${JSON.stringify(o)})`, 240000);
        console.log(`${name} ${hero} · ${r.files.join(' ')} · ${r.say}`);
      } catch (e) {
        bad++;
        console.log(`${name} ${hero}: ${String(e.message ?? e).split('\n').slice(0, 3).join(' | ')}`);
      }
    }
  }
} finally {
  await rig.stop();
  turn.free();
}
console.log(`${opt.level ?? 'ash'}: ${((Date.now() - t0) / 1000).toFixed(0)} s, ${bad} failed`);
process.exit(bad ? 1 : 0);
