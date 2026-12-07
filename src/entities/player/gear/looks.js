import { DEFAULT_LOADOUT } from './index.js';
import { MOON_LOADOUT, MOON_SHADED_LOADOUT, MOON_TINT } from './moon.js';
import { SWALLOW_LOADOUT, SWALLOW_SHADED_LOADOUT, SWALLOW_TINT } from './swallow.js';
import { WARDEN_LOADOUT, WARDEN_SHADED_LOADOUT, WARDEN_TINT } from './warden.js';
import { REF11_LOADOUT, REF11_TINT, REF11_SLASH, REF11_PARTS, REF11_SWORD_HAND } from './ref11.js';
import { TRIPO_FIX, TRIPO_LOADOUT, TRIPO_PARTS_INK, TRIPO_TINT } from './tripo.js';
import { GAME_LOOK } from './gameLook.js';

// The hero's OUTFIT OPTIONS (ADR-089; kept for later use: the owner, 2026-11-14, "keep the new skins
// for now to be used in the future", with today's look as the default): each look is a
// loadout plus its colours (a tint on the rig's own materials, model.js tintHero). main.js reads
// `?heroLook=<id>` into `game.heroLook`; the Player wears it, the Lab's OUTFIT row and
// `game.pickHeroLook(id)` switch it live. If one is made the default later it becomes DEFAULT_LOADOUT
// (+ its tint). Nothing in gear/ imports this file.
// Each of the three new looks comes twice: its bare head with the face lit, and the same head with
// the face in shadow (`<id>-shade`, named "<look> (shaded)": the head item's `shadowsFace` twin; `of`
// = the lit look's id). At the game camera a lit face under gold hair can read as one gold mask (the
// owner's "gold face", Session 16), so the owner picks the face from renders, not from text.

export const HERO_LOOKS = Object.freeze({
  shroud: Object.freeze({ id: 'shroud', name: 'Wanderer', loadout: DEFAULT_LOADOUT, tint: null }),
  robe: Object.freeze({ id: 'robe', name: 'Moonlit Robe', loadout: MOON_LOADOUT, tint: MOON_TINT }),
  'robe-shade': Object.freeze({ id: 'robe-shade', name: 'Robe (shaded)', loadout: MOON_SHADED_LOADOUT, tint: MOON_TINT, of: 'robe' }),
  swallow: Object.freeze({ id: 'swallow', name: 'Swallow', loadout: SWALLOW_LOADOUT, tint: SWALLOW_TINT }),
  'swallow-shade': Object.freeze({ id: 'swallow-shade', name: 'Swallow (shaded)', loadout: SWALLOW_SHADED_LOADOUT, tint: SWALLOW_TINT, of: 'swallow' }),
  warden: Object.freeze({ id: 'warden', name: 'Moon Warden', loadout: WARDEN_LOADOUT, tint: WARDEN_TINT }),
  'warden-shade': Object.freeze({ id: 'warden-shade', name: 'Warden (shaded)', loadout: WARDEN_SHADED_LOADOUT, tint: WARDEN_TINT, of: 'warden' }),
  // the owner's costume reference 11 (2026-11-28, gear/ref11.js, ADR-291): the deep hood, the long cloak torn to
  // lavender rags, silver gauntlets and boots; the face in the hood's shadow by design (`hooded`: no lit twin)
  // `slash`: its slash line in lavender, not white-hot (slashFx.js reads it); its steel lights at `bladeLit` of
  // today's light on the cut (player.js), so the swing does not flare white (the sword keeps its own colours);
  // `presence`: its own presence (presence.js), by default the cloak's sway and one wisp at his side (the owner's picks);
  // ?presence= shows another
  ref11: Object.freeze({ id: 'ref11', name: 'Costume 11', loadout: REF11_LOADOUT, tint: REF11_TINT, parts: REF11_PARTS, hooded: true, slash: REF11_SLASH, bladeLit: 0.3, gemK: REF11_SWORD_HAND === 'b' ? 0.35 : 1, presence: ['sway', 'wisp'] }),
  // a Tripo AI model as the hero (2026-12-05, gear/tripo.js, ADR-tripo-hero): cut into rigid parts in Blender, printed
  // by the art pass like any outfit; hooded (the face in the hood's shadow), its lines dimmed as costume 11's (?tripoInk=raw the bright print); costume 11's slash and steel,
  // its cloak on costume 11's cloth joints (gear/tripo.js borrowCloth) and its presence (the cloak's sway, the wisp: the owner, 2026-12-05,
  // "get the same animation from the original to the new model for the cloak and character")
  tripo: Object.freeze({ id: 'tripo', name: 'Tripo segmented', loadout: TRIPO_LOADOUT, tint: TRIPO_TINT, parts: TRIPO_PARTS_INK, hooded: true, slash: REF11_SLASH, bladeLit: 0.3, presence: TRIPO_FIX ? ['sway', 'wisp'] : undefined }),
});
// DEFAULT_LOOK: the code's base rig (DEFAULT_LOADOUT, no tint), what a Player wears when it is given no look: every
// headless suite builds it. GAME_LOOK: the outfit the game starts in when the URL names none (the owner, 2026-11-28,
// of costume 11: "make it the default"; ADR-291). They differ on purpose: an outfit changes no gameplay, and another rig
// in the suites would move every seeded fight (each object draws a uuid from Math.random); costume 11 has its own
// checks (integ `looks`). `?heroLook=shroud` the Wanderer as before. The game's outfit is now the Tripo hero (the owner,
// 2026-12-06: "create a PR" to make it the default, ADR-tripo-default); `?heroLook=ref11` is costume 11 as it was.
export const DEFAULT_LOOK = 'shroud';
export { GAME_LOOK };
export const LOOK_IDS = Object.keys(HERO_LOOKS);

/** The look registered under `id`, or null. */
export const getLook = (id) => (typeof id === 'string' && Object.hasOwn(HERO_LOOKS, id) ? HERO_LOOKS[id] : null);

/** The look a URL query asks for (`?heroLook=robe`, case-insensitive); the game's (GAME_LOOK) when absent or unknown. */
export function heroLookFromSearch(search) {
  let id = null;
  try {
    const q = new URLSearchParams(search ?? '');
    id = q.get('heroLook') ?? q.get('herolook');
  } catch {
    id = null;
  }
  const k = typeof id === 'string' ? id.trim().toLowerCase() : '';
  return getLook(k) ? k : GAME_LOOK;
}

/** `href` with `?heroLook=<id>` set (removed for the game's, GAME_LOOK); other params kept. */
export function heroLookUrl(id, href) {
  const u = new URL(href);
  u.searchParams.delete('herolook');
  if (id === GAME_LOOK) u.searchParams.delete('heroLook');
  else u.searchParams.set('heroLook', id);
  return u.toString();
}
