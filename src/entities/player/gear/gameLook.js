// THE GAME'S LOOK, with no imports (ADR-tripo-default): the outfit the game starts in when the URL names none, and the
// look a URL asks for, for modules that must not import gear/looks.js (it pulls in every outfit: swings.js and combos.js
// would make an import cycle). gear/looks.js re-exports GAME_LOOK from here and checks the id against its table.

/** The look the game starts in when the URL names none (the owner, 2026-12-06: the Tripo segmented look). */
export const GAME_LOOK = 'tripo';

/** The look id a URL query names (`?heroLook=`, case-insensitive), or GAME_LOOK when it names none. An id that is not a
 *  look comes back as written (gear/looks.js heroLookFromSearch then falls back to GAME_LOOK). */
export function searchLook(search) {
  try {
    const q = new URLSearchParams(search ?? '');
    const id = q.get('heroLook') ?? q.get('herolook');
    const k = typeof id === 'string' ? id.trim().toLowerCase() : '';
    return k || GAME_LOOK;
  } catch {
    return GAME_LOOK;
  }
}
