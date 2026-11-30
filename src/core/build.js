// What kind of build this is (ADR-310).
//
// STORE_BUILD is true only in the build that is sold: `npm run build:store` (scripts/build.mjs --store,
// or GCD_STORE=1) sets __GCD_STORE__ and swaps the Lab for its stand-in (dev/labStub.js). That build has
// no Lab (no god mode, no boss triggers), no `?tech=` (a technique without the kill) and none of the
// console aids (__game, __tick, __telemetry, __inspect). Everywhere else (the dev page, the tests, the
// live site's build today) it is false and nothing changes.
//
// A new dev aid or cheat (a switch that gives the player what a fight should earn, a global that hands
// the game to the console) checks STORE_BUILD and stays out of the store build.
/* global __GCD_STORE__ */
export const STORE_BUILD = typeof __GCD_STORE__ !== 'undefined' && __GCD_STORE__ === true;
