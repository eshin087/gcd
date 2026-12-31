# gcd — instructions for Claude agents

## Motion Lab for Codex and Claude (including Opus)

For new, existing and resumed Motion Lab reviews of character art, animation or effects, read `scripts/motion/README.md` and run `node scripts/motion/template.mjs` before editing and again before handoff. Use the current files even if the conversation references an older copy. If missing, locate the current Motion Lab checkout or fetch the updated branch without discarding local work. Apply this only to review work. Routine setup, builds and unrelated tasks do not require an animation audit.

Template, control, guide, review page and PR maintenance alone never triggers the gcd-abyss-animation skill, including when comparing spell effects or character art references. Use that skill only for actual character motion or rig work or when explicitly requested.

## Project overview

gcd is a long-term browser game (the name is written lowercase wherever a player sees it; ADR-195),
named for its hero: gcd, a mysterious being who wields the most powerful sword in all universes, the
sword that lets him defeat these legendary bosses and carries him between campfires in different worlds
and universes. It is a **wuxia skill boss rush** in the vein of Phantom Blade Zero,
with some exploring and RPG elements and fixed rewards (techniques, weapons, abilities; ADR-059),
rendered in its own ASCII look. Today: ten levels, each its own
page load (`?level=`): Cinderwood Hollow (the Cinder Wyrm, who also roars up fire spells and a brood of
fire, in a forest you can walk into), the Ashfall Courtyard (the Ash Disciple,
a three-phase human duelist), the Obsidian Throne (the Starless Lord, a four-form duelist with Void spells)
the Skybreak Ring (Tian Lei, the Last Ascendant: a bare-handed three-form duelist with ki blasts and beams)
the Foxfire Terrace (Wen Yao, the Thousand-Body Fox: a bare-handed fighter who fights beside paper copies of himself)
the Windless Grove (Lu Wusheng, the Sheathed: one draw to parry or roll, each felling the bamboo behind its cut; his reward, One Breath, is the
hero's first learned technique, `game/unlocks.js`), the Hall of Falling Script (Xin Yi, the Keeper of the Page:
two bars, one hand, then two guns, then the Source, in a hall whose three scenes morph; his reward, the Long
Second, is the second learned technique), Halcyon Plaza (Halcyon, the Last Saviour: a flier who
fights in sword reach, his eyes, a city his moves tear down; no reward yet), the Veiled Crossing
(Bai Wuji, the Untouched: a bare-handed sorcerer behind an invisible barrier, his eyes covered until phase 2,
a void he pulls the hero into; no reward yet) and the Last Foundry (Anselm, the False Saint: a calm man whose
skin is a shell over a machine, four phases of open hands, boosters, lasers, missiles and artillery that wreck a
steel mill; no reward yet).
Read this file first, every session.

- Repo: https://github.com/eshin087/gcd · Live: https://thegcd.vercel.app (updates when the owner presses **Deploy live**, not on every merge; ADR-319)
- Stack: Three.js 0.180 (WebGL2), plain ES modules, no framework, esbuild only for the release bundle.

## Start-of-session checklist
Run `npm run sync` first unless the startup hook already reported for this checkout.
Review overlaps before editing. Keep merges manual. For a new Claude task use
`npm run worktree -- <name> --claude` and work in the printed folder. See
[the worktree guide](docs/agent-sync.md) for pinned handoffs and older checkouts.

0. Read `HANDOVER.md` (the project root): what is deliberate in the game and why, the owner's picks, numbers
   tuned on purpose and what was scrapped. Do not "fix" a line of it back; if one blocks you, ask the owner.
1. See where work stands: `npm run history` (the newest of each history file), `npm run history -- devlog 5`
   (the newest DEVLOG entries: `docs/devlog/`, then `docs/DEVLOG.md`) and `npm run history -- changelog`
   (`CHANGELOG.md` → `[Unreleased]` with `changes/`).
2. Read the docs relevant to your task:
   - `docs/ARCHITECTURE.md` — module contracts, `game` context, event catalogue, frame order. **Source of truth for cross-module APIs.**
   - `docs/STYLE.md` — the ASCII art direction. Its first section, "The house style", is the rule every
     new object and character follows (the dragon look).
   - `docs/COMBAT.md` — combat rules: attack tells, block / parry / perfect dodge, balance numbers.
   - `docs/ANIMATION.md` — how to animate poses, swings, boss beats and hit feel well: the research
     (timing, overlap, posing, tells, hit-stop, springs) turned into rules for this engine and the owner's
     checklist. **Read it before animating anything.**
   - `docs/ROADMAP.md` + `docs/roadmap/` — where the project is going; pick work from here when unsure.
   - `docs/DECISIONS.md` (ADR-001 – ADR-319) + `docs/adr/` (the newer ones, `ADR-<slug>`) — architecture
     decision records (why things are the way they are).

   **The rules in ARCHITECTURE, STYLE, COMBAT and ANIMATION carry their kind (ADR-303);** each doc opens with
   how to read its own. `[hard]`: not crossed, only the owner changes it. `[contract]`: yours to change, in one
   commit with the doc and every producer and consumer. `[owner, date: scope]`: a pick about one thing; it
   binds that thing, not its neighbours, and a film may reopen it. Untagged: guidance, tuning or a description
   of today's behaviour. A rule that blocks a fix is not a reason to drop the fix: build it as an option
   behind a switch, film it, say which rule it bends. Record why a rejected thing failed, and correct the doc
   in the same PR when a pick or a contract changes.
3. `npm install` if `node_modules/` is missing.

## Commands
```bash
npm run dev      # http://localhost:5173 (zero-dependency static server, no build step; this PC only.
                 # `-- --lan` also answers the home network, for the owner's phone, and prints the link)
npm test         # headless integration sims (real game modules, mocked DOM/WebGL) + glyph check,
                 # side by side (tests/run.mjs; --serial or --jobs N after `npm test --`;
                 #  --shard I/N one of CI's parallel shares, --list shows the shares; ADR-153)
                 # (one suite: node tests/integration/lord.mjs . <scenario>, also integ.mjs / duel.mjs / world.mjs / asc.mjs / fox.mjs / city.mjs / veil.mjs / saint.mjs;
                 #  `duel.mjs . pace` / `lord.mjs . pace`: the duelists' pressure meter, GCD_PSEEDS / GCD_PSECS;
                 #  woke.mjs: Xin Yi, `woke.mjs . strategy` opt-in; tripohands.mjs: the Tripo hero's hand fixes,
                 #  `--q=<switch>=0` one fix off, `--table` the numbers; ADR-tripo-hands-test)
                 # --only integ,life: only those tasks (names from --list). Locally every run
                 # shares 8 slots machine-wide (ABYSS_JOBS) at low priority; CI is unchanged (ADR-205)
                 # --changed: only the tasks that cover what this branch changed since origin/main
                 #  (--list: the pick and why; --base <ref>; rules in tests/changed.mjs; ADR-276)
npm run perf     # what a frame costs on THIS machine's GPU: draw calls / triangles by pass, GPU ms at 1080p and the phone's size,
                 # script ms by module (--all, --levels ash,city, --4k, --save a baseline, --check; ADR-206)
npm run build    # single-file dist/index.html (what Vercel serves)
npm run history  # the history files (changes/, docs/devlog|adr|roadmap/): -- changelog | devlog 5 | adr | check | release X.Y.Z
npm run build:store  # the build that is sold: no Lab, no ?tech=, no console aids (STORE_BUILD; ADR-310)
npm run hero-parts  # regenerate src/entities/player/heroParts.js (needs Blender 4.2+; ADR-037)
node scripts/keep-moving.mjs --dry  # which waiting PR the Keep moving bot would update next, and why (reads only; ADR-325)
```
Levels: `?level=ash` loads the Ashfall Courtyard, `?level=starless` the Obsidian Throne, `?level=ring` the Skybreak Ring, `?level=fox` the Foxfire Terrace, `?level=grove` the Windless Grove (`?tech=draw`: One Breath without the kill), `?level=code` the Hall of Falling Script (`?tech=lean`: the Long Second without the kill), `?level=city` Halcyon Plaza, `?level=veil` the Veiled Crossing, `?level=foundry` the Last Foundry (default:
Cinderwood); the title screen and the Lab pick one too. The hero's idles and guard after the owner's reference footage (ADR-207): `?idles=new|old`
(ADR-186's rests, habits and tricks / the hand on the belt; default `ref`: the one-handed stand, the two-handed fight hold, the put-away
and draw) and `?guard=ward` (the cross ward; default `ref`: the braced guard, the blade across his face); no fight stance: he fights from his stand at ease (ADR-no-fight-stance, the owner's call 2026-12-01; `?stance=fight` brings the fight stance back; the headless suites keep it); the fight stance's hold `?hold=a|e|l|ref|...` (ADR-275, ADR-guard-hands; default `k`, the owner's pick 2026-12-01: the middle guard fixed, chest square, fists ahead and to the right, the point at the throat; `e` the coiled guard before it, `a` the middle guard before that and the headless suites' hold, `l` the low guard to try) (Lab: `idles`, `guard`, `hold`, `idle ▸`). The parry's motion `?parryMove=old|a` (ADR-307; default `b`, the owner's pick: he meets the blow in front, steps in and beats it down and away; `old` the parry before, `a` a smaller knock) (Lab: `parry`). The guard's feet `?guardFeet=today|b` (default `a`, the owner's pick: they stay where he stands; `b` the rear one braces back; `today` the swap before) and the roll's get-up `?rollRise=today|a` (default `b`, the owner's pick: the blade keeps its line out at his side and rises with the hand; `a` the point ahead; `today` before) (ADR-308; Lab: `gFeet`, `rise`). The roll into a run `?rollRun=0|a` (ADR-roll-run; default `b`, the owner's pick: with the stick held the run comes in from the end of the roll's turn, the kneel skipped; `a` the run over the kneel; `0` the kneel, then the run after the lock) (Lab: `rRun`). The roll's knee `?rollKnee=0` (ADR-roll-knee; default `a`: the kneel spots turn over with him, the knee comes down in front; `0` the right knee flipping round behind) (Lab: `rKnee`). The end of the roll's turn `?rollTurn=0|b` (ADR-roll-turn; default `a`, the owner's pick: the turn eases into upright; `b` carried past and settled back; `0` it stops dead) (Lab: `rTurn`). The idle antics `?antics=0|all|<names>` (default `toss,shoulder,glance,perch`, the
owner's picks; kata, stretch, palm, shoo behind it) and the fairy's ways `?fairy=0|all|<ways>` (default
`loops,perch,explore,startle`; `burst` behind it), `?fairyHide=1` the fairy hidden behind him (ADR-322; Lab: `antics`, `fairy`).
The blade against projectiles `?shotcut=1` (ADR-shot-cut; off by default, awaiting the owner's pick: a timed light cuts a shot, a heavy lunges out and sends it back, a charged heavy harder; a small beam in one hit; his ultimate beam or giant orb met in time by a guard, a light or a heavy starts the clash: cut its surges, one miss ends it, a heavy sends all that is left back; the streak grows the green on the sword, let go by the next hit on the boss; Tian Lei and the wyrm; what that hit looks like `?greenHit=b|c|d`, default `a`, the owner's pick; practice it at `?show=cut-all`, `cut-volley`, `cut-ultimate` ..., `-demo` to watch).
The Tripo hero (the game's look) carries the owner's knight sword at size e (b's width, 12 cm shorter; ADR-knight-sword, ADR-sword-106, ADR-sword-100, ADR-tripo-guard-run; `?knightSize=d|b` the lengths before; `?sword=today` the crystal blade). The other looks' sword is the crystal blade D, glacier (ADR-318; `?blade=0` the dark steel before, `a|b|c` the looks turned down,
at the length before the crystal looks (ADR-sword-b, the owner's pick B: 1.12 m; `?bladeLen=` metres added, -0.25 .. 0.3, `0.116` the glacier's length before; `?bladeW=` the blade's width factor); Lab: `blade`; the headless suites build the steel before).
The hero wears the Tripo segmented look by default (ADR-tripo-default, `GAME_LOOK`, the owner's call 2026-12-06; its fixes are on, `?tripoFix=0` the raw model; `?heroLook=ref11` costume 11, the default before, ADR-291; the headless suites build the Wanderer, `DEFAULT_LOOK`):
`?heroLook=shroud` the Wanderer as before; kept for later use (ADR-089): `?heroLook=robe|swallow|warden`
(`-shade`: the face in shadow) and `?sword=sheet|ribbon|crescent` dress the hero (Lab: OUTFIT, sword);
`?wyrmTop=0|a|b` the drake head from above before the owner's pick `c` (ADR-189); `?wyrmFace=old` gives the wyrm the face it had before the drake (ADR-124), `skull|loong|demon` (ADR-120)
and `tyrant|viper|revenant` (ADR-124) the heads the owner passed on. The owner's picks with the options turned down behind them: `?wyrmLook=0|a|b` (c: the
wyrm's lean build; 0 = the wyrm before; ADR-123), `?zoomArt=a|c` (b: the letters
follow the zoom) and `?ablaze=off|a|c` (b: the wyrm's phase 3 fire). The impact pass's pieces (ADR-149): `?impact=off|all|stamp,ripple,react,thump` (default all; Lab: the 'impact' row), and
`?calm=0..3` the light at the contact (default 1; 0 = as before; Lab: the row's `calm` button). The streak pass's switches (ADR-167): `?streakfx=off|all|storm,tiers,aura,counter,sound,world`,
`?tempo=0` (the storm without its tempo: the pace of ADR-167), `?chain=0` (the flurry's passes teleport round the ring again, with the crescents and the 'A' shards: the paths before the chain), `?figure=any|star|zigzag|cage|spiral|cross` (the shape the chained passes draw; default any: a different one each flurry), `?perfect=today|sharp|cinema` (default sharp), `?burst=0..3` (default 2), `?streakCount=` and `?auraFire=` (Lab: the 'streak' row); the flurry's cuts ripping the picture `?rip=off|tear|strip|ghosts|negative` (default strip, the owner's pick; player/timeRip.js; Lab: the streak row's `rip`); the perfect parry's spark spit `?parryFx=0|a` (default a; ADR-181; Lab: the streak row's `parryFx`). The tells' looks (ADR-271; the owner's picks are the defaults): `?black=0|a|b|c|d|e` (default d, the owner's pick 2026-12-02: a black blow cuts the picture to dark grey at once on its cue, the boss lit, and it fades back over 0.3 s after the strike; `b` the dark building through the charge before; `0` = the violet charge; ADR-black-blow-d), `?redTrail=0|a|b` (default a: a red string's cuts leave a red crescent) and `?blackImpact=0|a` (default a: a black blow lands a crater and a shock, hit or miss) (Lab: the streak row's `black`, `redTrail`, `blackImpact`). Bites (a blow knocks the bricks, the letters, out of
a piece where it struck; the hero's blade goes clean through what it does not fell, chipping it along
the cut) are on: `?chip=0` turns them off (ADR-132); `?cutStop=1` gives back the blade that stops there
(ADR-177; Lab: WORLD → Blade). Floor marks (every boss blow that meets the ground leaves a mark of its
kind until the reset; ADR-177): `?marks=0` leaves today's cracks only; `?coolRubble=0|1` lays metal rubble orange or cold grey in any level (grey on the Crossing and Halcyon Plaza; ADR-243). Grass the sword cuts (the hero's
blade mows what it passes low through, every floor mark tears the grass out in its shape; ADR-180):
`?mow=0` leaves the grass as before. The grove's bamboo: the dense grove `e` by default (the owner's pick: thin canes in tight
bundles across irregular stands up to the paving, swaying aside from a body; ADR-316), `?bamboo=f` near-continuous,
`?bamboo=a|b|0` the groves before (ADR-151). Lu Wusheng's blows throw air that fells the bamboo, unseen until it moves:
`?airPulse=0` the draw's crescent lines before and no air from his other blows; `?fan=0` no air at all. The fire-and-forest pass (ADR-197; defaults first: the owner kept every default, 2026-11-25): `?incant=a|b`,
`?incantInk=script|fire|blood`, `?drakeling=a|b`, `?serpent=a|b`, `?vortex=a|b`, `?forestEnd=a|b|c`,
`?meteorSource=b|a|off`, `?wallSource=a|b|off`, `?crack=off`, `?fireTrail=off` (every fire trail as before). The clearing's hazards in the wyrm's fight (ADR-terrain-hazards): `?hazards=off|all|fall,burn,cover,quake` (default all;
trees fall, burning debris, cover and the charge's crash, rocks and phase-3 pits; `?pit=b` a pit as a pool of fire). The living world (ADR-163): `?life=off|all|<pieces>` (a comma list of
`wind, litter, steps, weather, creatures, air, arrival, answer`) and `?lifeK=0.25..2` its strength; ON by
default (the owner's pick; `?life=off` turns it all off; Lab: WORLD → the 'life' rows and the layers' buttons).
The attack sounds: the default plays the ElevenLabs sounds the owner picked for gcd and the Cinder Wyrm over the
first synth's cues (a tick on every tell; ADR-eleven-sfx, the owner's call 2026-12-12); `?sfx=old` the first synth
sounds alone (ADR-176); `?sfx=new` the recorded and designed ones (cues only on blue / red blows, every boss's blade
or fist through the air; Lab: the 'sfx' row).
The duelists' look switches (`?kindle=`, `?qi=`, `?ashLook=`, `?lordLook=`, `?floor=` ...; ADR-122): no
parameter draws the owner's picks, `?looks=old` the looks before that pass, one switch its option
(Lab: LOOKS); the table is STYLE.md → "The look switches". In the dev server: append `?lab` to the URL (or press **F1**) for the **Lab** — trigger any boss
ability / phase / transition, god mode, time scale, hitbox overlay. Console: `__game` (everything),
`__tick(dt, frames)` (step the sim even when the tab is hidden), `__inspect(x, y, w, h)` (magnify).
In Claude Code the preview config is `.claude/launch.json` (`gcd-dev`).

## Rules
- **Contracts first.** Cross-module APIs and event names live in `docs/ARCHITECTURE.md`. If you
  change one, update that doc in the same commit and grep every producer/consumer.
- **Content is data.** Attack definitions (timings, damage, tell type), tuning numbers and enemy
  stats live in `tuning.js` / data files, not buried in logic. New enemies reuse the shared combat
  system (`src/combat/`) and the actor contract.
- **One art design: the dragon look.** The owner's reference for how this game is drawn is the
  Cinder Wyrm as it ships ("the perfect ascii look im aiming for"; ADR-093, ADR-100). Read
  `docs/STYLE.md` → "The house style" before making anything visible. In short: small fine digits, a
  dark body with brighter digits only where light catches, an outline made of stroke characters, no
  blank cell inside a shape.
  - Every NEW background object (stone, metal, bone, a building, a statue, a prop) is drawn through
    the prop art path: `createPropArtMaterial`, or `FLAG.ART_PROP` on a screen-grid prop.
  - Every NEW creature or character is drawn through the wyrm's art path (`FLAG.ART`).
  - Every NEW effect that burns, glows or strikes as a body (fire, a spell, a bolt, a blade's trail,
    a timing cue) is heat in the fire field (`game.fx.fire`, STYLE.md "The fire field"): it prints
    in the same small letters. Glyph particles are for small things that fly on their own (embers,
    sparks, dust, debris), about one letter cell in size. No big glowing glyph sprites.
  - Do not invent another glyph style, letter size, ramp or font for something new.
  - Do not restyle what exists and is not in that look (the hero, the human bosses) unless the owner
    asks: each was their call. The ground, the floors, the grass, the props and the trees are printed
    in the dragon print (ADR-198, `render/dragonPrint.js`, STYLE.md "The dragon print"): a new ground,
    floor or mark on it prints through it, never a new floor shader.
  - Any change to how something looks: render before / after options and let the owner pick first.
- **ASCII look is a feature.** Anything visible must go through the glyph systems described in
  `docs/STYLE.md` (the art pass, screen-grid ASCII, carved floors, the fire field, glyph particles). No plain shaded
  meshes. Only glyphs in the world atlas may be passed to `gi()` / materials / particles — `npm test` checks.
- **The world breaks, letter by letter (ADR-107, ADR-132, ADR-177).** Every background object in every
  level is destructible, and a hit knocks its letters off exactly where it lands ("bites"); the hero's
  blade goes CLEAN THROUGH what it does not fell (its swing runs as in open air; the piece is chipped
  along the cut; `?cutStop=1` keeps the old stop). Follow the checklist in `docs/ARCHITECTURE.md` →
  "Destruction" → "Making a new object destructible". In short:
  - Anything new that stands in a level and could be hit is listed in its set's `breakables` (not
    merged into the static meshes), with a finite `hp`, a `mat` and a footprint `r` that matches what
    is drawn (the circle the blade crosses and chips).
  - Build it from non-indexed triangle geometry through one of the two drawing paths (`look: 'range'`
    in a set's merged mesh, or `'prop'` / `'grid'` through the breakables' rigid batch). Bites are made
    from its triangles; do not pre-split it into cubes, and do not hand-shrink its triangles (the
    level is cut to brick size at build time).
  - Anything new that hits (a blow, a projectile, fire) calls the world: `world.impact`,
    `world.ignite`, `world.destructibles.strike / sweep / stop`, guarded with `?.`. Pass the blow's
    real height (`y`, or a blade's `ya` / `yb`) so the bite lands where it struck. Its power goes in the
    fighter's tuning.
  - Anything new that hits the FLOOR calls `world.groundBlow(x, z, { kind, power, ... })` (a duelist's
    beat may give its own `groundMark` instead), so the floor keeps a mark of its kind; it damages
    nothing (ARCHITECTURE.md "Floor marks").
  - Anything new that drifts or lives in the air (dust, smoke, a flock, an animal) prints through
    `LetterBatch` (`world/life/letterBatch.js`) in the tiny-letter look: many tiny faint letters in a
    clump, never bigger or brighter ones (STYLE.md "The living world").
  - A new level is covered by the world test `bite` with no change (it walks the level registry): it
    fails if a level lists no breakables, or a piece gets no bricks. Only an object the owner decided
    stays whole is left out of `breakables`, and the decision is written down (today: the bonfires,
    the sect gate, the bell (it only rings), the throne and its dais, the fallen star, the seal, and
    the whole training room).
  See also `docs/COMBAT.md` → "The world breaks".
- **No invisible walls; the whole map is the fight (ADR-roam-whole-map).** The owner: "don't ever have the player
  run into invisible walls". Every level ends at something drawn (`world/border.js`: a ring of crags, concrete
  heaps, the grove's canes; the cathedral's houses) and its ground (a walk edge) is the hero's AND the boss's:
  duelists follow the hero anywhere. A new level gets a `BORDERS` row or its own `edge`; anything that closes a
  map has colliders with no gap the hero fits through. The world test `roam` walks the registry.
- **The world is alive, by one wind (ADR-163).** Anything new that drifts, falls, hangs, smokes or
  sounds like air reads `game.world?.life?.wind` (`at(x, z, out)`, `dirX / dirZ / speed / level`; the
  shaders `uWind` / `uWindFronts` through `WIND_GLSL`; cloth through `hangFrom`) instead of inventing its
  own drift. A new layer follows THE CONTRACT in `src/world/life/life.js` (`docs/ARCHITECTURE.md` →
  "The living world"): GPU objects only through `life.build`, on its first update with the piece on;
  never `Math.random` (`life.rand`); nothing on screen and no uniform written with its piece off; no new
  event. A new one-shot sound of the world goes through `lifeSay` / `life.sound` and a recipe in
  `LIFE_SFX` (`audio/lifeSfx.js`, its numbers in `lifeSfxTuning.js`; ADR-180), never Math.random. A new level gets a block in each `<layer>Tuning.js`; without one it gets a quiet default:
  a 0.8 m/s breeze with no fronts, no weather, litter or creatures, the steps' fallback ground, the
  answer's and the air's defaults, and an arrival shot that looks at the origin (give it a block). The
  `life` suite walks the level registry.
- **Combat must be readable.** Every enemy attack declares a tell type (`normal` / `blue` parry /
  `red` perfect-dodge) and a windup long enough to react to. See `docs/COMBAT.md`.
- **The site's page has a policy (ADR-310).** The built page carries a Content-Security-Policy
  (`scripts/page.mjs`): it runs only the scripts it was built with, talks only to its own site and loads
  fonts only from Google Fonts. So: no inline handler in `index.html` (`onclick="..."`; set it from a
  script), no `eval` / `new Function`, and a new outside host (a CDN, an API) is added to `POLICY` there.
  The dev page has no policy, so check a change of this kind on the built page (`npm run build`, then
  `/dist/index.html` through the dev server). `vercel.json` sends the site's headers (no other site may
  frame the game or read its files). The built game starts only on the owner's sites (the site lock,
  `scripts/sitelock.mjs`: a new host it is served from goes in `SITES`). A new dev aid or cheat (a switch
  that gives what a fight should earn, a `window.__*` global) checks `STORE_BUILD` (`src/core/build.js`) so
  it stays out of the build that is sold. `tests/pagecheck.mjs` holds all of it; `docs/ARCHITECTURE.md` →
  "The release page and the site's headers".
- **Never freeze the frame.** Per-frame code must not throw; `main.js` isolates module errors, but
  guard optional references and avoid NaN. No heavy per-frame allocations.
- **Verify visually.** Rendering/feel changes need a browser check (dev server + screenshots, the
  Lab, `__tick`). Logic changes need `npm test` green. Add/extend tests in `tests/` for new systems.
- **Review links (ADR-review-links).** When the owner must look at a change (an animation, a look, a feel), send a
  link that lands ON it, never "load the level and walk up to him": your checkout's dev server (its own port),
  `?level=<id>&show=<situation>&stage=lab&review=<what changed>` (`show=move-<ability>` a boss move, `show=dummy`
  free play on a boss who stands and takes the hero's cuts, `&speed=0.5`; variants spelled out, one full link each).
  `&stage=lab` (the training room, quicker to load) is the default, the owner's pick 2026-12-01: drop it only when
  the change depends on the arena (a look against its level's light and ground, a floor mark, the set itself). Then run `node scripts/review-wait.mjs` in the background: it ends when the owner
  presses APPROVE (exit 0: go on to the PR) or CHANGES (exit 1: read `note`) in the page's bar. Approval in chat counts too.
- **Show the owner videos, close and from the player's view (the owner's rule, 2026-12-01).** Every change
  the owner will see or feel (a look, an effect, a motion, an attack's timing, a hazard) is handed over as a
  VIDEO comparison, not stills alone: before vs after (or each option), side by side and in sync, at real
  speed and slowed (~0.4x), in TWO framings: a close shot of the thing itself, and the player's view (the
  game camera behind the hero, as he plays it). Seed `Math.random` and step the page with `__tick` so every
  take is the same moment; label each tile. Stills are for a quick look on top, never instead.
- **Hand every comparison over as a decision page, never as a pile of files (the owner's rule, 2026-12-02,
  ADR-review-pages).** The owner was lost in fourteen clips and a list of letters. Whenever the owner must watch
  and decide, build ONE page with `node scripts/moves/decide.mjs <spec.json> --lan --port <yours>` (grid helper:
  `decide.mjs grid <clip.mp4>`; the spec's format is at the top of the script and in `scripts/moves/README.md`),
  run it in the background, and give the owner its link (the phone opens it too). The page holds, per DECISION:
  a one-line heading, one plain sentence on what to look at (top = today, bottom = new), the clip with a
  **blinking yellow box and a label on the thing to watch that fades after ~2.5 s** so the animation itself is
  clean, **the player's camera (the game camera, as he plays it) beside the close-up, and the other angles (right,
  front, behind)**, and the question ("keep today's, or turn on `x`?"). A close-up alone is never enough (the owner,
  2026-12-02: the roll came with no player view): the tool is fed a `sheet.mjs --base` folder, whose `compare.mp4`
  has both views and whose `compare-<angle>.mp4` are the angles, and it refuses a bare clip.
  Rules: one clip per decision, two decisions per page at most unless the owner asks for more; no variants the owner need not choose between (drop the ones you
  measured worse, say so in a line); say in one or two plain sentences what changed and what each answer means,
  with no jargon; never `.mp4` through the dev server (it cannot seek) and never a folder path as the hand-over.
  Stop the page's server once the owner has answered. Cost: one command and a short spec, a few thousand tokens;
  do not hand-roll ffmpeg or HTML for this.
  **Every page takes the owner's answers (the owner's rule, 2026-12-03: "very helpful").** Under each clip the owner
  taps a choice (the spec's `choices`, default Yes / No) and may write a note; your questions go in the spec's
  `questions` (tap-to-answer, recommended option first, each with a note); one yellow button copies everything for a
  Claude session. Write the spec's `brief` so that paste ALONE lets a fresh chat carry on: the worktree and branch, what
  was built or found, the tools and commands, the measured numbers, the rules that apply (the page adds where it was
  built). Use the same page when you only found problems and changed nothing yet (an audit: `"choices": ["Yes, fix
  it", "No, leave it"]`, the clips of today with the player's camera). Away from home the owner cannot open it: send
  small phone copies of the clips with `SendUserFile` and ask in the chat.
- **Performance is a budget (ADR-206): the owner wants 60 fps on every device.** `npm test` holds a cost
  budget per level (`tests/integration/cost.mjs`, `tests/cost-baseline.json`: triangles, shadow triangles,
  meshes, bones, breakables, colliders, geometry memory, counted from the real build, never timed). A
  change that makes a level heavier by more than 3 % fails it. Lighten the change first; raise the
  budget (`node tests/integration/cost.mjs . update`, commit the file) only on purpose, and say in the PR
  what it buys and what it costs. A change that draws something new (a look, an effect, a level, a boss)
  also runs `npm run perf` before and after (`--save` before, then compare) and reports the GPU ms and
  script ms it adds in the PR; the target is a frame under 16.7 ms of GPU and of script on a weak device,
  and AUTO quality (ADR-200) is the safety net, not a licence to spend. A new level gets a baseline row.
- **Go easy on the owner's PC (ADR-205).** Many agents share one machine, and the owner games on it.
  - While working, test only what you changed: one suite (`node tests/integration/<suite>.mjs . <scenario>`)
    or `npm test -- --only <names>`. Before opening the PR, run `npm test -- --changed` (the tasks
    that cover what the branch changed; `--changed --list` shows the pick and why; ADR-276), not the
    full set: CI runs every task on every PR and it cannot merge until they pass. When `--changed`
    says "everything" (shared code: combat, the hero, the duelist engine, core, render, main.js), run
    the suites your change is about with `--only` and let CI run the rest. A CI failure after the PR
    is open is fixed on the branch like any other. A new boss or level gets a rule in
    `tests/changed.mjs` (`changedcheck` fails until it has one).
  - Never start a second `npm test` while one of yours is still running. If a test command times out,
    check whether it is still running (and wait for it or stop it) before running it again.
  - Run long test commands in the background and wait for them; do not start another meanwhile.
  - Before you finish, stop every dev server, preview (`preview_stop`) and background process you
    started. Leave nothing running that no one will read. The one that stays: a local server the owner
    is testing on ("Showing the owner a change", below), until they have answered.
  - Keep the E drive clear. Nothing cleans session scratch (`E:\Vibe Coding\.claude-temp`) on its own,
    and the owner wants no scheduled cleanup task: agents tidy up when it makes sense. (On 2026-11-29
    it held 269 GB, almost all PNG frames left behind by capture rigs.)
    - When a clip, sheet or screenshot is made, delete the frames and scratch copies it came from. Keep
      only what the owner still needs, in the project if it must last.
    - **Make every Claude worktree under `.claude/worktrees/<name>`** (it is git-ignored).
      Codex uses its own `$CODEX_HOME/worktrees/<name>/<repo>` via `--codex`.
      Keep worktrees out of sibling folders, session scratch (`.claude-temp`) and other tools' folders.
      Sibling folders pile up unseen next to the
      repo and nothing cleans them (the owner's call, 2026-12-07: 9 of them, several GB).
    - When a worktree's work is done (its PR merged or closed), remove it with `git worktree remove`.
      The branch stays.
    - When the scratch folder has grown to tens of GB, delete other sessions' folders whose newest file
      is days old, never one written in the last day.
      `E:\Vibe Coding\Claude Code\Custom Scripts\clean-claude-temp.ps1 -Days 3` does this (run it with
      `-DryRun` first).
    - Before deleting any scratch or worktree folder recursively, unlink its junctions
      (`[IO.Directory]::Delete(path, $false)` on each). Scratch checkouts link `node_modules` to the
      real checkouts, and following that link empties them.
- **"Archive this chat" means: clean up, then archive** (the owner's call, 2026-11-30). When the owner
  says it, in any words, do all of this without being asked for each part, then report in a few lines
  what you removed, what you kept and why:
  1. **Stop what this chat started:** dev servers, previews (`preview_stop`), background commands,
     headless browsers, captures, watchers, scheduled wake-ups. Then look at what is still running for
     this repo (`node` with `serve.mjs` or `tests/run.mjs`, headless Edge, `ffmpeg`): stop anything of
     this chat's that is left, and name any other that looks abandoned (its folder, how long it has run).
     Never stop another chat's process.
  2. **Check that nothing would be lost:** uncommitted changes, commits that were never pushed, an open
     PR, a stash of this chat's. Any of these is reported and kept, and you ask what to do with it.
     Nothing unsaved is deleted on the word "archive".
  3. **Delete what this chat made and no one needs:** its worktrees (`git worktree remove`, then
     `git worktree prune`) and their local branches once merged or pushed, its scratch files (review
     pages under `.claude/`, screenshots, films, logs, a temporary `launch.json` entry) and the files it
     left untracked in the root checkout. Only what this chat created: never another chat's worktree,
     the owner's own untracked files or art, `.env.local`, or the memory folder.
  4. **Leave the history right:** the DEVLOG entry is written (`docs/devlog/`), and what is worth knowing next time is
     saved to memory.
  5. **Archive the chat** with the app's archive action, or say it is ready to archive when you cannot.
- **Keep history: one NEW FILE per entry, never an edit to the shared lists** (ADR-history-fragments).
  Every PR used to add its entry at the same spot in the same files, so any two open PRs conflicted. The
  big files (`docs/DEVLOG.md`, `docs/DECISIONS.md`, `CHANGELOG.md` → `[Unreleased]`, the LATEST list in
  `src/ui/changelog.js`, new sections of `docs/ROADMAP.md`) are closed: `npm test` (`changelogcheck`)
  fails on a new entry in them and says where it goes. Every working session ends by adding:
  1. `docs/devlog/<YYYY-MM-DD>-<slug>.md`: the DEVLOG entry, first line `## <date> — <title> (<branch>,
     ADR-...)` (what changed, why, which files, which test covers it (`**Files:**`, `**Tested by:**`),
     what's next, open issues);
  2. `changes/<YYYY-MM-DD>-<slug>.md`: the CHANGELOG headline (`- **Title** (date, ADR-...). *Added:* ...
     *Changed:* ... *Fixed:* ... *Removed:* ...`), then `## What's new` and the short player-facing notes
     (plain text) the game's WHAT'S NEW list shows under the same title. The game reads the folder
     through the dev server and the build; nothing to edit in `src/ui/changelog.js`. No count to update
     (`npm run history -- changelog` computes it);
  3. for a significant design choice, `docs/adr/<slug>.md`, first line `## ADR-<slug> — <title>
     (<date>)`, then Context / Decision / Consequences, cited in code and docs as `ADR-<slug>`. The
     numbers stopped at ADR-325: never claim a new number (`npm test` fails on one), and never renumber
     an old one;
  4. for a new ROADMAP section (a milestone, follow-ups left open), `docs/roadmap/<YYYY-MM-DD>-<slug>.md`
     (a `## ` heading and the checklist, no milestone number); ticking a box that already exists, in
     `docs/ROADMAP.md` or a file there, is an edit in place.
  5. when the change makes, moves or reverses a deliberate choice (an owner's pick, a number tuned on
     purpose, something turned down), its line in `HANDOVER.md`, edited in place (ADR-handover). That file
     is the one shared file every such PR edits: keep the edit to your line(s).
  The formats with an example are in each folder's `README.md`; `npm run history -- check` checks them in
  a second. Same date, same slug for the four files of one piece of work is the habit.
- **Commits**: small, imperative subject (`combat: add parry window`), body explains why. Area
  prefixes: `render`, `world`, `player`, `dragon`, `enemies`, `level`, `combat`, `ui`, `flow`, `audio`,
  `lab`, `docs`, `build`, `test`.
- **Every change goes through a PR — `main` is protected** (no direct pushes, even for admins;
  required check `test-and-build` = `npm test` (six parallel `tests I/6` jobs, the first also running
  `npm run build`) on an up-to-date branch, passed at once for a docs-only PR (docs/, *.md, .claude/;
  ADR-153), red on a draft (ADR-313); linear
  history, squash/rebase merge, branches auto-delete). Flow: branch → push → `gh pr create` → CI
  (no Vercel preview unless one is called for: "Showing the owner a change", below) → squash-merge into `main`
  (the live site, thegcd.vercel.app, updates only through **Deploy live**, below). Never bypass the protection. The squash commit takes the PR's title and
  description, so write them as the commit message. Every PR auto-merges: `.github/workflows/automerge.yml` sets squash
  auto-merge when a PR is opened (the owner's call, ADR-185), so it merges as soon as `test-and-build` is
  green on an up-to-date branch. To hold one back for the owner to look first, open it as a draft or with
  `gh pr create --label hold`. **When `main` moves, do nothing: the Keep moving bot** (`keep-moving.yml`,
  ADR-325) brings the auto-merge PRs up to date one at a time, oldest first, and starts their CI; do not
  run `gh pr update-branch` yourself (a second PR updated at once reruns CI only to fall behind again).
  It skips a PR whose last run is red (fix it and push) and two cases it cannot do: a **conflict** (it
  leaves one comment; merge `origin/main` into the branch, resolve, push) and an update GitHub refuses
  because `main` changed a workflow file (it comments; run `gh pr update-branch <n>` once, as yourself).
- **A full CI run will cost money once the repo is private (ADR-313): spend one per finished PR.** CI
  runs nothing on a DRAFT PR (its gate fails with a note). If you expect to push to a PR more than once
  (review fixes, a branch still in progress), open it with `gh pr create --draft` and push freely; when
  it is finished, `gh pr ready <n>`: the full run starts then and auto-merge is set. Batch your fixes
  into one push. An update of a ready PR with main is a full run too: the bot does it once, when it can merge.
- **Deploy live: the site updates only when the owner asks (ADR-319).** Vercel's production branch is
  `live`, not `main`: a merge to `main` builds and deploys nothing. The **Deploy live** workflow
  (`.github/workflows/deploy-live.yml`) points `live` at the newest `main` and Vercel builds it, about a
  minute. The owner presses it (the repo's Actions tab → Deploy live → Run workflow, on the PC or the
  GitHub app); an agent runs it ONLY when the owner asks for a deploy: `gh workflow run deploy-live.yml`,
  then `gh run watch` and check https://thegcd.vercel.app. There is no schedule (the owner's call,
  2026-11-30). Never push to `live` by hand, and never deploy with the Vercel CLI (`vercel deploy`).
  Retention: the owner chose the shortest Vercel offers for preview, canceled and errored deployments.
- **Testing what is merged: `play-latest` (the owner's call, 2026-11-30).** Before the owner presses Deploy
  live they play the newest `main` locally. The way is the script `E:\Vibe Coding\play-latest.cmd` (it
  runs `play-latest.ps1` beside it, outside the repo, so it works with no PR): it clones or resets
  `E:\Vibe Coding\gcd-latest` to `origin/main`, runs `npm install` and serves it on
  **http://localhost:5180/** (`?level=foundry` and the rest as usual). Two servers never mix: 5173 is the
  work-in-progress dev server, 5180 is latest main. When the owner asks to see or test what is merged, or
  "the latest", point them to it. Never tell them to `git pull` in the main checkout (`E:\Vibe Coding\Claude
  Code\gcdAbyss`): it often holds someone's unfinished edits and the pull refuses. Never edit, commit in or
  start work from `gcd-latest`: the script resets it to `main` every run (`checkout -f`, `clean`), so
  anything there is lost. If you change how the script works, change the file and this bullet together.
- **Releases**: `npm run history -- release X.Y.Z [--summary "..."]` folds `changes/` into `CHANGELOG.md`
  (`[Unreleased]` becomes `## [X.Y.Z] - date` with its count) and `src/ui/changelog.js` (the LATEST
  release becomes that version), bumps `version` in `package.json` and `GAME_VERSION`, and empties
  `changes/`; then `npm test -- --only changelogcheck`, commit, tag `vX.Y.Z`.

## Showing the owner a change: a local server first, a Vercel preview last (cost control)
The owner's Vercel plan has a monthly limit and every preview build spends it (the owner's call, 2026-11-29).
* **Show a change on a local server, not on a preview build.** Serve YOUR checkout on a port of its own, in
  the background (5173 may be another checkout's server, and `preview_start` `gcd-dev` serves the root
  checkout), check that the page comes from your folder, and iterate there. Push the branch once the
  owner has approved.
* **Every link you hand the owner opens from the phone too** (the owner's call, 2026-11-30: they read the
  chat on the phone and click). The server whose links go to the owner is started with `--lan`
  (`PORT=5200 node scripts/serve.mjs --lan`): it then also answers the home network and prints the PC's
  address there (the `Ethernet` line; it can change, so read it each time). Write every link with that
  address, never `localhost`, as a full markdown link, one per line, one per variant, every switch
  spelled out: `[Ashfall, the cross ward](http://192.168.1.79:5200/?level=ash&guard=ward)`. The same link
  opens on the PC. Say once that the links work on the home Wi-Fi while your server runs.
  - A server for your own checks runs without `--lan`: it answers this PC only.
  - On every address the server refuses `.env*`, `.git`, `.vercel`, `.npmrc` and `settings.local.json`
    (`tests/servecheck.mjs`); everything else in the folder is readable by the home network while `--lan`
    is up, so stop that server once the owner has answered.
* **A Vercel preview only when** the owner asks for one, or a check on the phone matters and the home link
  cannot do it (the owner is away from home, or the link does not load on the phone). Say why in one line
  before you push it.
* A server the owner has a link to stays up until they have answered; stop it then. The server itself costs
  the PC nothing (an idle `node`, about 50 MB). A page that is drawing the game costs GPU: close your own
  preview tab (`preview_stop`) as soon as you have your proof, and run one capture (headless Edge, `ffmpeg`,
  `npm run perf`) at a time.
* **A branch push builds nothing unless its last commit message holds `[preview]`** (the gate:
  `vercel.json`'s `ignoreCommand` runs `scripts/vercel-ignore.mjs`; `tests/gatecheck.mjs`). A merge to
  `main` builds nothing either; `live` (moved only by Deploy live, above) always builds. The words
  "motion", "anim" and "playtest" in a branch name or a message decide nothing.
  - When a preview is called for (the rule above):
    `git commit --allow-empty -m "chore: preview [preview]"`, then push. Never add `[preview]` to an
    ordinary commit, and do not push again just to refresh a preview.
  - The gate is read from the pushed commit: a branch cut before 2026-11-30 does not have it, and every
    push of code from it still builds. Bring the branch up to date with main before you push it.
  - A canceled deployment on a branch push is the gate at work, not a failure.

## Layout
```
src/core       config, input, camera rig, math, rng, events
src/render     glyph atlases, shared shader lib, materials, particles, lights, frame pipeline
src/world      ground, grass, forest/stones/bones/bonfire, landmarks (the big set pieces), scorch map,
               atmosphere, colliders, destruction (destructibles, fire, scars, breakTuning),
               life/ (the living world: life.js + a layer and its tuning each) and hang.js; with
               audio/air.js (the air's sound) and game/arrival.js (the arrival shot)
src/combat     shared combat rules: hit resolution, guard/parry/dodge, attack tells
src/entities   player/ (gear/ = equipment slot items)  dragon/  enemies/duelist/ (the engine human
               bosses share)  enemies/ashDisciple/  enemies/starlessLord/  enemies/ascendant/  enemies/thousandFox/
               enemies/sheathed/  enemies/wokenOne/  enemies/halcyon/  enemies/untouched/  enemies/falseSaint/
               (future: npcs/)
src/levels     level registry (?level=): the set, the boss, the flow's lines per level
src/ui         HUD, menus, WHAT'S NEW (changelog.js)   src/game   flow (title, boss intro, death, victory)
src/audio      procedural WebAudio  src/dev    Lab / debug tools
tests/         headless integration sims + static checks
docs/          ARCHITECTURE, STYLE, COMBAT, ROADMAP, DECISIONS, DEVLOG (closed: new entries are files in
               docs/devlog/, docs/adr/, docs/roadmap/)
changes/       one file per CHANGELOG headline + its WHAT'S NEW notes (scripts/history.mjs reads them)
```
