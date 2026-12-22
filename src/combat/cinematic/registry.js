import { ash } from './ash.js';
import { cinderwood } from './cinderwood.js';
import { interchange, road } from './interchange.js';
import { code, written } from './code.js';
import { fox, pearls } from './fox.js';
import { veil } from './veil.js';
import { ring, solar } from './ring.js';
import { grove, calligraphy } from './grove.js';
import { city, plaza } from './city.js';
import { foundry, forge } from './foundry.js';
import { starless, cosmos } from './starless.js';
export const scores = { ash, cinderwood, interchange, code, fox, veil, ring, grove, city, foundry, starless };
export { phase } from './lifecycle.js';
export { player, contact } from './responses.js';
export { environment } from './earth.js';
export const routes = {
  interchange: road,
  code: written,
  fox: pearls,
  ring: solar,
  grove: calligraphy,
  city: plaza,
  foundry: forge,
  starless: cosmos,
};
import { cargo } from './cargo.js';
const layers = {};
export function travel(s, c, d, e) {
  routes[s.id]?.(s, c, d, e);
  // Give each hurled object its own moving glint before spending on dust.
  if (s.id === 'cinderwood') fleck(s, c, d, e);
  if (s.left) cargo(s, e);
  const others = layers[s.id];
  if (others) for (const f of others) if (s.left) f(s, c, d, e);
}
function attach(id, book, trail) {
  const list = scores[id];
  for (const k of Object.keys(book)) {
    if (list[k]) throw new Error('Two cinematic designs for ' + id + '.' + k);
    list[k] = book[k];
  }
  if (trail) (layers[id] ??= []).push(trail);
}
import { incense, burns } from './incense.js';
attach('ash', incense, burns);
import { magma, lava } from './magma.js';
attach('cinderwood', magma, lava);
import { rotary } from './rotary.js';
attach('interchange', rotary);
import { cursor, cascade } from './cursor.js';
attach('code', cursor, cascade);
import { origami, paperFox } from './origami.js';
attach('fox', origami, paperFox);
import { gravity } from './gravity.js';
attach('veil', gravity);
import { monsoon, tempest } from './monsoon.js';
attach('ring', monsoon, tempest);
import { measured } from './measured.js';
attach('grove', measured);
import { mercury, asphalt } from './mercury.js';
attach('city', mercury, asphalt);
import { patina, volley } from './patina.js';
attach('foundry', patina, volley);
import { obsidian, current } from './obsidian.js';
attach('starless', obsidian, current);
import { ratchet } from './ratchet.js';
attach('interchange', ratchet);
import { quill, lastRain } from './quill.js';
attach('ash', quill, lastRain);
import { terrestrial } from './terrestrial.js';
attach('cinderwood', terrestrial);
import { script, reply } from './script.js';
attach('code', script, reply);
import { reflection, bloom } from './reflection.js';
attach('fox', reflection, bloom);
import { crease } from './crease.js';
attach('veil', crease);
import { goldwork, groundWire } from './goldwork.js';
attach('ring', goldwork, groundWire);
import { settle, parting } from './settle.js';
attach('grove', settle, parting);
import { flyover } from './flyover.js';
attach('city', flyover);
import { vestry } from './vestry.js';
attach('foundry', vestry);
import { aphelion } from './aphelion.js';
attach('starless', aphelion);
import { bronze, tolls } from './bronze.js';
attach('ash', bronze, tolls);
import { brimstone, shingle, fleck } from './brimstone.js';
attach('cinderwood', brimstone, shingle);
import { pavement, seams } from './pavement.js';
attach('ring', pavement, seams);
import { panes, skyline } from './panes.js';
attach('city', panes, skyline);
import { offering, brokenLip } from './offering.js';
attach('foundry', offering, brokenLip);
import { loadstone, downforce } from './loadstone.js';
attach('veil', loadstone, downforce);
import { astrolabe, succession } from './astrolabe.js';
attach('starless', astrolabe, succession);
import { drawing, partingFlights } from './drawing.js';
attach('ash', drawing, partingFlights);
import { keratin } from './keratin.js';
attach('cinderwood', keratin);
import { diecast } from './diecast.js';
attach('interchange', diecast);
import { abacus } from './abacus.js';
attach('code', abacus);
import { mulberry } from './mulberry.js';
attach('fox', mulberry);
import { refraction } from './refraction.js';
attach('veil', refraction);
import { electrum } from './electrum.js';
attach('ring', electrum);
import { willow } from './willow.js';
attach('grove', willow);
import { shutter } from './shutter.js';
attach('city', shutter);
import { votive } from './votive.js';
attach('foundry', votive);
import { binary, returnFlight } from './binary.js';
attach('starless', binary, returnFlight);
