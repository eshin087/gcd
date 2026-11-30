// No blows at empty air (ADR-301, `?air=0|a`). The owner (2026-11-29): "if they are mid combo and the
// player is really far, they look stupid ... hitting empty air and looks lame". With `a` (the default) every
// boss watches the hero through each blow's windup, up to its glint, and a blow that could no longer reach
// where the hero is going is not thrown: the string stops there and he does something with it (a link to a
// move that reaches, a sprint or a dash in, or a reset). `0`: as before (only Tian Lei, Xin Yi, Bai Wuji and
// the False Saint watched, each from 0.06 s into a windup; the wyrm played its strings out).
//   the duelists: duelist/brain.js (the reach watch, `airPursue`), director.js (the pick's forecast)
//   the wyrm: dragon/ai.js (_airWatch)
// Read live (the Lab's 'air' row switches it in a running fight).

export const AIR_IDS = ['a', '0'];
export const DEFAULT_AIR = 'a';
let mode = DEFAULT_AIR;
{
  let q = null;
  try {
    q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('air') : null;
  } catch {
    q = null;
  }
  if (q && AIR_IDS.includes(q)) mode = q;
}
export const airMode = () => mode;
/** The watch is on (every boss, every blow of a string). */
export const airOn = () => mode !== '0';
export function setAirMode(m) {
  if (!AIR_IDS.includes(m)) return false;
  mode = m;
  return true;
}
