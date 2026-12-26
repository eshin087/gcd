import { lookOf, setLook, allOld, pickedOf } from '../entities/enemies/duelist/lookSwitch.js';
import { el, button, setClass } from './labDom.js';

// The Lab's LOOKS section: every look switch of the duelists' second pass (duelist/lookSwitch.js),
// so the owner can flip each option on a phone and judge it in the fight. A switch read at draw time
// changes live (setLook); one read when the level or his rig is built (`build`) reloads the page with
// its URL parameter. "as shipped" = no look parameter at all = the owner's picks (lookSwitch PICKED);
// "before this pass" = `?looks=old` (every redraw as `main` drew it before the second pass; a new
// thing keeps its pick). The option each switch ships with is marked `*`.
//
// [name, options, the call site's default (`def`: '0' = a redraw), pick (what ?looks=new showed),
//  build-time, levels, what it is, 'awaiting' (no pick yet: the default draws; duel.mjs knows)]
export const LOOK_SWITCHES = Object.freeze([
  ['kindle', ['a', 'b', 'c'], 'a', 'a', false, ['ash'], 'the Kindling (phase 2)'],
  ['ashp3', ['a', 'b', 'c'], 'a', 'a', false, ['ash'], 'the third phase\'s change'],
  ['qi', ['0', 'a', 'b', 'c'], '0', 'a', false, ['ash', 'starless'], 'sword qi / crescents'],
  ['flit', ['0', 'a'], '0', 'a', false, ['ash'], 'the flit'],
  ['burn', ['a', 'b'], 'a', 'a', false, ['ash'], 'burning ground'],
  ['toll', ['0', 'a', 'b'], '0', 'a', false, ['ash'], 'the bell\'s rings'],
  ['ashLook', ['0', 'a', 'b', 'c'], '0', 'b', true, ['ash'], 'Shen Hui\'s body (a reload)'],
  ['star', ['0', 'a', 'b'], '0', 'a', false, ['starless'], 'the Dark Star'],
  ['sky', ['0', 'a', 'b'], '0', 'a', false, ['starless'], 'a strike of the Starless Sky'],
  ['ignite', ['0', 'a', 'b'], '0', 'a', false, ['starless'], 'a form\'s ignition'],
  ['void', ['0', 'a'], '0', 'a', false, ['starless'], 'the smaller spells'],
  ['presence', ['0', 'a'], 'a', 'a', false, ['starless'], 'forms 2 and 3: a quiet presence'],
  ['great', ['a', 'b', 'c'], 'a', 'a', false, ['starless'], 'Starless Night\'s waves'],
  ['lordLook', ['0', 'a', 'b', 'c'], '0', 'b', true, ['starless'], 'Varr Nihil\'s body (a reload)'],
  ['outskirts', ['0', 'a', 'b', 'c', 'm'], '0', 'c', true, ['starless'], 'round the crater: 0 felled trees, a shrine, b star debris, c challengers, m all (a reload)'],
  ['floor', ['a', 'b'], 'a', 'a', true, ['ash', 'starless'], 'a broken floor slab (a reload)'],
  // The Skybreak Ring's switches. Each group's rows go directly under its own heading line.
  // --- ring: the set (the arena, its buttes, its light)
  ['ring', ['a', 'b', 'c'], 'a', 'a', true, ['ring'], 'the arena: flats, quarry, crown (a reload)'],
  //
  //
  // --- ring: Tian Lei's body (his outfit, his hair by form)
  ['ascLook', ['a', 'c', 'd', 'h', 'g', 'v', 'e', 'r', 'w'], 'a', 'e', true, ['ring'], 'Tian Lei\'s body: a tunic, c monk, d = a in the dragon look; homages h orange gi, g purple gi, v blue suit; the gi with wraps e ember, r crimson, w bone (a reload)'],
  ['ascLetters', ['0', 'a'], '0', 'a', false, ['ring'], 'Tian Lei\'s letters: 0 the bosses\' fine cell, a they follow his size as the hero\'s do'],
  ['ascHair', ['0', 'a', 'b', 'c', 'd', 'e'], '0', 'c', true, ['ring'], 'Tian Lei\'s hair (forms 2 - 3): 0 the tall gold crown, a a short crown, b his own hair risen gold; kept dark: c risen (the pick), d risen with a rim of the aura\'s gold, e risen without the lock over the brow (a reload)'],
  ['ascModel', ['0', 'tripo'], '0', 'tripo', true, ['ring'], 'Tian Lei\'s model: tripo the Tripo AI model on his rig, its own walk and run and its five clip attacks (Stepping Jab, Lead Hook, Rising Cross, Turning Kick, Spinning Heel; the pick, ADR-tripo-tian-lei); 0 as he shipped before (a reload)'],
  ['ascView', ['letters', 'a', 'b'], 'letters', 'letters', true, ['ring'], 'the Tripo model\'s letters: letters as picked (his inks, the human bosses\' print); a lighter: printed from the model\'s own texture, the model faintly between them; b mostly the model (the owner kept letters, 2026-12-06; ADR-tripo-tian-lei; a reload)'],
  ['ascLift', ['0', 'a', 'b'], 'a', 'b', true, ['ring'], 'Tian Lei\'s print: 0 as the body shipped, a lifted off the floor, b the hero\'s quieter print (a reload)'],
  //
  // --- ring: Tian Lei's effects (the aura, the beam, the blasts, the transformation)
  ['ascAura', ['a', 'b', 'c'], 'a', 'a', false, ['ring'], 'Tian Lei\'s aura (forms 2 and 3)'],
  ['ascBeam', ['a', 'b'], 'a', 'a', false, ['ring'], 'Tian Lei\'s beam'],
  ['ascOrb', ['a', 'b', 'c'], 'a', 'a', false, ['ring'], 'Heaven\'s Lantern, the great orb: a a sun, b a lantern, c the pale gathered sphere (its arms-up gather on a reload)'],
  ['ascBeamPose', ['0', 'cup'], '0', '0', true, ['ring'], 'Tian Lei\'s beams: 0 the palm thrust, cup both hands cupped at the hip (a reload)'],
  ['ascMotion', ['0', 'a', 'b'], '0', 'b', false, ['ring'], 'Tian Lei\'s motion (ADR-225): a every blue and red blow out of a held windup pose of its own, and his snap blows (Snap Jab, Snap Hook); b a, and straight limbs (the default) (ADR-248): punches long and in one line down his centre, kicks landing with the leg straight, the sweep from a drop stance turning on a planted foot; 0 as before (live, from his next move)'],
  // --- Tian Lei's audit (ADR-248; the owner's picks, 2026-11-27: motion b, pace a, the sun)
  ['ascPace', ['0', 'a'], '0', 'a', false, ['ring'], 'Tian Lei\'s pace: 0 as shipped; a COMBAT rule 10\'s floor: a move\'s first blow >= 0.7 s (form 1), blows >= 0.45 s apart, the cue 0.35 s before, the time a held cock (the default; live, from his next move)'],
  ['ascShot', ['0', 'a', 'b'], '0', 'a', false, ['ring'], 'Tian Lei\'s ki blasts: 0 as shipped; a the sun (a white heart, gold turning round it, a spinning ring, the air drawn in, a pool on the floor, a burst that folds in and breaks); b the comet (a white head on a teardrop, a tail of letters left hanging, a lit streak on the floor, a splash forward) (a the default; live)'],
  // --- the sword motion pass (ADR-226; live from his next move; the owner's pick: a)
  ['ashMotion', ['0', 'a'], '0', 'a', false, ['ash'], 'Shen Hui\'s sword motion: 0 as before; a the jian held in line with his forearm, his arms opening, blue / red blows held in their tell poses, two quick blows'],
  ['ashForm', ['0', 'a'], '0', 'a', false, ['ash'], 'Shen Hui\'s form (ADR-250; live from his next move): a thrusts on a straight arm along the blade in a real lunge, overheads one-handed on a diagonal, the low sweeps turning on his feet, the free hand quieter, the front foot down as the blow lands; 0 as before'],
  ['whirlFx', ['0', 'a', 'b', 'c'], '0', 'b', false, ['ash'], 'Ember Whirl\'s look (ADR-250): a the wheel (a ring of fire left by the point), b the cyclone (fire whirling up round him, embers off the point), c the disc (the swept width burns an instant); 0 as before'],
  ['fallFx', ['0', 'a', 'b', 'c'], '0', 'b', false, ['ash'], 'Heaven-Splitting Fall\'s look (ADR-250): a the comet (a tail of fire down, a column where he lands), b the split (a seam of fire down the cut, the floor split in fire ahead and behind), c fire rain (fire falling on the locked ring, embers thrown out as he lands); 0 as before'],
  ['lordMotion', ['0', 'a'], '0', 'a', false, ['starless'], 'Varr Nihil\'s sword motion: 0 as before; a the blades held in line with his forearms, his arms opening, blue / red blows held in their tell poses, a shake of the steel for the end twirl, two quick blows'],
  ['lordForm', ['0', 'a'], '0', 'a', false, ['starless'], 'Varr Nihil\'s form (ADR-251; live from his next move): a thrusts on a long arm along the blade out of a real lunge, the two-handed overheads down on a diagonal, the low sweeps turning on his feet, the free hand quieter, the front foot down as the blow lands; 0 as before'],
  ['lordPace', ['0', 'a'], '0', 'a', false, ['starless'], 'Varr Nihil\'s pace (ADR-251; live from his next move): 0 as shipped; a COMBAT rule 10\'s floor: a move\'s first blow >= 0.7 s (x the form\'s windup scale), blows >= 0.45 s apart, the cue 0.35 s before, the time a held cock (his quick blows, counters, flurry and ignitions keep theirs)'],
  // --- Varr Nihil after the reference pack (ADR-277; awaiting: the owner picks from the films)
  ['lordRef', ['0', 'a'], '0', 'a', true, ['starless'], 'Varr Nihil after the reference pack (a reload): a every blade split (two red-white rails, a dark slit), a cross-guard, the crimson sash and clasp, the hood, helm, plate and the whole cape kept in every form, the cape standing off him and lagging further; 0 as shipped', 'awaiting'],
  ['lordRefMove', ['0', 'a'], '0', 'a', false, ['starless'], 'Varr Nihil\'s motion after the reference pack (live from his next move): a lower, wider stances, deeper strikes, the free fist out in opposition, the staff held wide, form 4 upright with the hands under the guard, a deeper glide; the same timing, zones and root motion; 0 as shipped', 'awaiting'],
  // --- Xin Yi after the reference pack (ADR-296; awaiting: the owner picks from the films)
  ['oneRef', ['0', 'a'], '0', 'a', true, ['code'], "Xin Yi after the reference pack (a reload): a the tall split collar over a pale inner band, the coat open in every phase down to the floor, the offset jade-grey seam down his left front, jade cuffs, the glasses' jade temples, a grey streak in his hair, squarer guns (the owner's pick, ADR-298); 0 as he shipped before"],
  ['oneRefInk', ['0', 'a', 'b', 'c'], 'a', 'a', true, ['code'], "Xin Yi's colours on ?oneRef=a (a reload): a Charcoal, the sheet's values (a black coat in dim grey letters, black hair with a grey streak, a warm face and hands, bright jade); b Charcoal lit from the upper left as the hero is (the owner's pick, ADR-298); c Slate, the coat a step lighter; 0 the silver of the first look (the bosses' print lifting every fill to grey)"],
  ['oneRefBuild', ['0', 'a'], 'a', 'a', true, ['code'], "Xin Yi's build on ?oneRef=a (a reload): a fuller in the same skeleton (the head a little larger, squared coat shoulders, a broader chest, fuller sleeves and trousers, the coat's fronts closer over a wider hem); 0 the slim build of the first look (a: the owner's pick, ADR-298)"],
  ['oneRefMove', ['0', 'a'], '0', 'a', false, ['code'], "Xin Yi's motion after the reference pack (live from his next move): a the turnaround sheet's guards (the right arm out in the offer, the guns low at his sides, the open hands of the Source), hand blows landing into a lunge, the reload's arms thrown wide, bigger leans and recoils; the same timing, zones, root motion and effects (the owner's pick, ADR-298); 0 as he moved before"],
  ['boltFx', ['0', 'a', 'b', 'c'], '0', 'c', false, ['starless'], 'Void Lightning\'s look (ADR-251): a the thread (motes wound into his fingers, the bolt braided); b the tear (arcs up his arm, a tear left in the air); c the storm (the floor answers, the bolt grounds three times); 0 as shipped'],
  ['igniteFx', ['0', 'a', 'b', 'c'], '0', 'a', false, ['starless'], 'a form\'s ignition, over the shipped look (ADR-251): a the cocoon (letters rise round him, burst out flat); b the writ (the new steel written in light where it will stand); c the eclipse (a ring of dark spreads, its red rim stands up as a wall); 0 as shipped'],
  //
  //
  // --- fox: Wen Yao (ADR-147; every one read when his rigs or his effects are built: a reload)
  ['foxLook', ['a', 'b', 'c', 'd', 'h1', 'h2', 'h3'], 'h1', 'h1', true, ['fox'], 'Wen Yao\'s body: ink-line like the hero, h1 the wild fox (the default: amber jacket, vermilion scarf), h2 vermilion jacket and black scarf, h3 a long pale coat; through the art path a shrine fox, b wild fox, c pelt brawler; d = a in ink-line (a reload)'],
  ['foxLetters', ['a', 'b'], 'b', 'b', false, ['fox'], 'Wen Yao\'s letters: a a fixed cell (as the other bosses), b they follow his size on screen as the hero\'s do (the default; read every frame: live)'],
  ['foxfire', ['a', 'b', 'c'], 'c', 'c', true, ['fox'], "the Pearl's colour: a jade, b the wyrm's orange, c pale blue-white (the default; a reload)"],
  ['clones', ['a', 'b'], 'a', 'a', true, ['fox'], 'the paper selves: a as him, b a step paler (a reload)'],
  ['foxFire3', ['a', 'b'], 'a', 'a', true, ['fox'], 'phase 3\'s fire (the mantle, the Nine-Tailed Fox, its beam): a the wyrm\'s orange-red, b jade (a reload)'],
  ['foxSpirit', ['a', 'b'], 'a', 'a', true, ['fox'], 'the Nine-Tailed Fox: a a body in the wyrm\'s letters wreathed in fire, b fire and ink lines only (a reload)'],
  ['foxPearl', ['0', 'a', 'b', 'c'], '0', 'a', true, ['fox'], "the Pearl's drawing: a a ball of his own flame (jade), b a paper charm that burns, c the ball unspun in warm moon-white; no self's hands on it (the owner's pick, ADR-fox-pearl-fire); 0 as shipped (a reload)"],
  // --- grove: the Windless Grove and the Sheathed (ADR-145; the owner's picks, 2026-11-22: a / a / a)
  ['grove', ['a', 'b', 'c'], 'a', 'a', true, ['grove'], 'the grove: a moonlit mist, b grey dawn, c first snow (a reload)'],
  ['sheathLook', ['a', 'b', 'c', 'd'], 'a', 'a', true, ['grove'], 'Lu Wusheng\'s body: a mourning white, b reed cloak, c one sleeve, d the wanderer (a reload)'],
  ['drawCut', ['a', 'b'], 'a', 'a', false, ['grove'], 'the draw\'s cut: a one white line, b with an afterimage'],
  ['drawFx', ['0', 'a', 'b', 'c'], '0', '0', false, ['grove'], 'the draw\'s look (ADR-252): 0 as shipped; a the drawn breath (the air drawn into the scabbard\'s mouth, thrown out along the cut); b hanging leaves (the blade\'s arc, letters left hanging on the line, dropped on the click); c the late sound (a quiet cut; the line bursts open on the click) (0 the owner\'s pick, the default; live)'],
  // --- code: the Hall of Falling Script and Xin Yi (ADR-156, ADR-157; pending: the owner picks from the sheets)
  ['oneLook', ['a', 'b', 'c'], 'a', 'a', true, ['code'], 'Xin Yi\'s body: a the long coat, b the cassock, c the grey coat (a reload)'],
  ['hall', ['a', 'b'], 'a', 'a', true, ['code'], 'the hall: a pale marble, green-black inlay; b dark basalt, jade-lit edges (a reload)'],
  ['script', ['a', 'b', 'c'], 'a', 'a', true, ['code'], 'the script wave: a a shimmer and the full turn, b nothing until the Source, c strong from the start (a reload)'],
  // --- code: the hall's own colours and figures (awaiting: the owner picks from the sheet)
  ['scriptInk', ['0', 'a', 'b', 'c'], '0', '0', true, ['code'], 'the ink of every written thing (the script, the Source, a struck watcher, the light, his shots and bolts): 0 green on black (as shipped), a gold on ink, b paper on ink, c ember (a reload)'],
  ['watcher', ['off', '0', 'a', 'b'], '0', 'off', true, ['code'], "the watchers: off none (the owner's pick, the default), 0 the men in dark suits (as shipped before), a scribes with a scroll, b folded-paper figures (a reload)"],
  ['hallDoor', ['0', 'a'], '0', 'a', true, ['code'], 'the two doors of the north wall: 0 the metal leaves (as shipped), a a stone arch over wooden leaves (a reload)'],
  // --- code: Xin Yi more like the hero (ADR-170; pending: the owner picks from the sheets)
  ['oneLetters', ['0', 'a'], '0', 'a', false, ['code'], 'Xin Yi\'s letters: 0 the bosses\' fine cell, a they follow his size as the hero\'s do (the default; live)'],
  ['onePrint', ['0', 'a', 'b'], '0', 'a', true, ['code'], 'Xin Yi\'s print: 0 the lifted print and the shapes he shipped with; a the hero\'s quiet print, simpler shapes, a coat that stirs from phase 1 (the default); b a, and one letter size bolder on a small screen (a reload)'],
  // --- code: Xin Yi rebuilt (ADR-221; awaiting: the owner picks from the sheets and films)
  ['oneBody', ['0', 'a', 'b', 'c'], '0', 'b', true, ['code'], 'Xin Yi\'s figure: 0 as shipped; printed like the hero on a man\'s build: a the long coat closed in phase 1, b the coat open in every phase (the owner\'s pick, the default), c a duster to mid-shin (a reload)'],
  ['oneMoves', ['0', 'a', 'b'], '0', 'b', false, ['code'], "Xin Yi's moves: 0 as shipped; a the guns aimed down the arm, every blue / red blow held in its windup pose before the snap, two fast strings, straight kicks, long punches (ADR-221; live); b a, and the limbs on the line (ADR-253; the owner's pick, the default): punches down his centre, kicks held straight through the contact, the sweep crossing you, short blows that reach, the guns pointed down the line of fire with a kick"],
  ['oneGunFx', ['0', 'a', 'b'], '0', 'b', false, ['code'], "Xin Yi's gun shots (ADR-253): 0 as shipped; a the tracer: a hot cone and a spent casing at the muzzle, a thin line of strokes behind each slug with small rings of stilled air where it passed; b the script: binary digits fanned from the muzzle, each slug leaving a curtain of tiny digits falling along its way (live)"],
  ['oneBoltFx', ['0', 'a', 'b'], '0', 'a', false, ['code'], "Xin Yi's palm bolts in the Source (ADR-253): 0 as shipped; a the seed: a hot core in three thin turning rings of digits, digits falling behind it; b the fold: a core of four hot cells like a falling column, a ring of stilled air left across its way every few steps (live)"],
  // --- grove: Lu Wusheng readable (ADR-152): the palette picked; the print's five steps and the mark wait for the owner
  ['sheathArt', ['0', '1', '2', '3', 'a'], '0', 'a', true, ['grove'], 'Lu Wusheng\'s print, five steps: 0 the wyrm\'s digits as shipped, 1 digits in his colours, 2 digits lit and outlined, 3 ink-line flattened, a the hero\'s ink-line art (the default since ADR-194; a reload)'],
  ['sheathTone', ['a', 'b', 'c'], 'a', 'a', true, ['grove'], 'the Wanderer\'s palette: a indigo and sand, b pale and cold, c moss and rust (a reload)'],
  ['sheathMark', ['a', 'b', '0'], 'a', 'a', true, ['grove'], 'his mark: a a torn strip on the scabbard, b a white streak in the hair, 0 none (a reload)', 'awaiting'],
  // --- Lu Wusheng on his Tripo model (ADR-sheath-tripo; the owner's picks, 2026-12-08: the model, its hit reactions, the kneel)
  ['wsModel', ['0', 'tripo'], '0', 'tripo', true, ['grove'], "Lu Wusheng's body: tripo the rigged model (his coat, scarf and sleeves; a straight sword with a cross guard in a black scabbard; the model's walk, run and hit reactions; the owner's pick, 2026-12-08); 0 the Wanderer before (a reload; the dev server only: the headless suites keep the Wanderer)"],
  ['wsPrint', ['0', 'a'], 'a', 'a', true, ['grove'], "his letters on the Tripo model: a one step finer, following his size on screen (Wen Yao's pick, shipped with the model); 0 the bosses' cell (a reload; only with wsModel=tripo)"],
  ['wsDeath', ['0', 'a'], '0', '0', true, ['grove'], "his death on the Tripo model: 0 the kneel (the owner's pick, 2026-12-08: it ends the grove); a the model's fall (he collapses onto his back; a reload; only with wsModel=tripo)"],
  // --- the motion pass (ADR-223; live; the owner picked a for all, 2026-11-26): held blue / red windups, the quick blows
  ['sheathMotion', ['0', 'a', 'b'], '0', 'a', false, ['grove'], "Lu Wusheng's blue / red blows: 0 as shipped; a held at the cock, blue tall, red sunk; b held only"],
  ['sheathQuick', ['0', 'a'], '0', 'a', false, ['grove'], 'Before the Word: a quick white pommel snap from his carry (a: in his moves)'],
  // --- Lu Wusheng's audit (ADR-252; the owner's picks, 2026-11-27: the form a, the pace and the draw's look as shipped)
  ['sheathForm', ['0', 'a'], '0', 'a', false, ['grove'], 'Lu Wusheng\'s form: 0 as shipped; a the fist on the hilt, the scabbard pulled back as he draws, a real lunge at the cut\'s end, thrusts on a long arm in line, the overhead on a diagonal, the sweep turning on his feet, the free hand half the travel (the owner\'s pick, the default; live, from his next move)'],
  ['sheathPace', ['0', 'a'], '0', '0', false, ['grove'], 'Lu Wusheng\'s pace: 0 as shipped; a COMBAT rule 10\'s floor: a move\'s first blow >= 0.7 s, blows >= 0.45 s apart, the cue 0.35 s before, the time a held cock; the draws as before (0 the owner\'s pick, the default; live, from his next move)'],
  ['foxMotion', ['0', 'a', 'b'], '0', 'a', false, ['fox'], "Wen Yao's blue / red blows: 0 as shipped; a held at the cock, blue tall, red sunk, the feet no longer jump; b held only"],
  ['foxQuick', ['0', 'a'], '0', 'a', false, ['fox'], 'Fox Snap and Fox Knee: quick white blows from his guard (a: in his moves)'],
  // --- the boss motion audit (ADR-249; the owner picked a for both from the films, 2026-11-27)
  ['foxLimbs', ['0', 'a'], '0', 'a', true, ['fox'], "Wen Yao's limbs at the contact: 0 as shipped; a straight punches on one line, straight kicks and sweeps, leaps that land the heel / fists on you (his paper selves too; the owner's pick, the default; a reload)"],
  ['foxCues', ['0', 'a'], '0', 'a', false, ['fox'], "Paper Rain's last blow: 0 an uppercut (white); a a backfist, so the uppercut is only ever the blue flare (the owner's pick, the default)"],
  ['wyrmMotion', ['0', 'a', 'b'], '0', 'a', false, ['cinderwood'], "the wyrm's blue / red blows in its strings: 0 as shipped; a held at the cock, blue rears its head up, red sinks low, tail up; b held only"],
  ['wyrmQuick', ['0', 'a'], '0', 'a', false, ['cinderwood'], 'Snap swipe: a quick white paw from its stance (a: in its moves)'],
  ['wyrmStrike', ['0', 'a'], '0', 'a', false, ['cinderwood'], "the wyrm's strikes (ADR-257): a in every bite its body surges first and the head snaps onto the beat (the owner's pick); 0 as shipped"],
  ['wyrmFix', ['0', 'a'], '0', 'a', false, ['cinderwood'], "the wyrm's motion audit fixes (motionFix.js, ADR-281): a the wings out of the ground, no teleporting paws / feet / head, the head on its neck, turns that speed up, a smooth tail, planted landings (the owner asked for them all, the default); 0 the wyrm before them"],
  ['wyrmNeck', ['0', 'a'], '0', 'a', true, ['cinderwood'], "the wyrm's neck (a reload; ADR-wyrm-neck; the owner's pick, 2026-12-04): a the chest turns and dips after the head, a collar joins the neck to the chest (no gap, no neck sinking into the body), a foe behind it is lost (no flipping or wringing; the body turns to find him), the look holds through the flash cuts; 0 as shipped"],
  ['wyrmSlam', ['0', 'a'], '0', 'a', false, ['cinderwood'], "the slam after the first perfect dodge (ADR-wyrm-neck; the owner's pick, 2026-12-04, round 4): a the head turns with the body through the spin, looks along its body at the ground in the slam and the thrash, finds the hero as it rises, on a loose neck thrown into the ground; 0 as before (the head held one way through the spin, the look on the hero every frame)"],
  ['wyrmNeckMoves', ['0', 'a'], '0', 'a', false, ['cinderwood'], "the neck in every move but the flights (ADR-wyrm-neck; the owner's pick, 2026-12-05): a the neck rolls on itself no faster than ~340 deg/s (the flights keep it free: held, the sky hunt's head looked detached), the tail whip's spin (pivot lash, cinder rake, rear guard, cataclysm) carries the head round with the body (the neck no longer wrung ~175 deg); 0 as before"],
  ['pawBlue', ['0', 'a', 'b', 'c'], '0', 'a', false, ['cinderwood'], "the wyrm's BLUE paw blow (pawTells.js; the owner, 2026-11-27: the blue and red paw blows must be completely different): 0 the overhead as shipped; a the scythe (wound out wide and back, swept across; the owner's pick, the default); b the jab (crouched, the paw tucked under, a straight punch); c the uppercut (claws dragged low, swept up)"],
  ['pawRed', ['0', 'a', 'b'], '0', 'a', false, ['cinderwood'], "the wyrm's RED stomp (pawTells.js): 0 the rear-up as shipped; a the leap (crouch, the whole body jumps up with a wing beat, falls on both paws; the owner's pick, the default); b the quake (sunk low, wings flat, paws pressed wide, a shudder, then the heave and the slam)"],
  ['wyrmPaws', ['0', 'c', 'd', 'e', 'f'], 'f', 'f', true, ['cinderwood'], "the wyrm's claw swipes and white overhead (pawTells.js; a reload): 0 as shipped; c moved by the body (ADR-wyrm-paws; turned down 2026-12-07, still stiff); d keyed like an animator's curves (ADR-wyrm-claws): the body coils and leads, the paw lifts curled, sweeps across with the claws snapped forward, follows through, turns on its wrist and lands softly (turned down 2026-12-07: the paw bent down unnaturally); e d's keys with the paw and the elbow left to the leg: the paw in line with its forearm, bending only at the shoulder, elbow and wrist as the other paw blows do (2026-12-07: 'much better', still stiff, hits the air); f e's arm with the swipe as a swat: cocked out wide with the elbow folded and the wrist curled, swung across into the ground (dust, a gash, a small shake), the body falling onto the planted paw, the raised paw's bottom rolled toward the hero, no trail (the owner's pick, 2026-12-07)"],
  // --- the wyrm polish pass (2026-12-10/11; the owner's picks from the decision pages; each 0 = as shipped)
  ['tailFlow', ['0', 'a', 'b', 'c'], 'b', 'b', true, ['cinderwood'], "the wyrm's tail (a reload): b an open curve that sways and answers the hips, a smooth whip, no hooked tip, and a slow dog's wag side to side at rest (the owner's pick, 2026-12-11); a the curve without the wag; c b and a lift up and down; 0 as before"],
  ['wyrmHind', ['0', 'a'], 'a', 'a', true, ['cinderwood'], "the wyrm's hind legs (a reload): a they carry the weight: rock and re-plant standing, crouch and push in the bites and swats, hop round the tail spin (the owner's pick, 2026-12-11); 0 as before"],
  ['fireMouth', ['0', 'a'], 'a', 'a', true, ['cinderwood'], "the wyrm's fire (a reload): a the fire builds in the jaws through the windup and is pulled out of them (the owner's pick, 2026-12-11); 0 as before"],
  ['clawWrist', ['0', 'a', 'b'], 'a', 'a', true, ['cinderwood'], "the swat's paw (a reload): a no longer folds limp under the landing (the owner's pick, 2026-12-11); b also eases its landing (smoother wrist, claws touch down a beat late); 0 as before"],
  ['wyrmHead', ['0', 'a'], '0', 'a', false, ['cinderwood'], "the meteors' roar (ADR-258): a the neck rises up and forward, the snout to the sky ahead of it; 0 the head tipped back past upright"],
  // --- city: Halcyon Plaza and Halcyon (ADR-161; every one waits for the owner, read when built: a reload)
  ['halLook', ['a', 'b', 'c'], 'a', 'a', true, ['city'], 'Halcyon\'s body: a blue suit and red cape, b the idol, c tomorrow\'s tyrant (a reload)'],
  ['halRef', ['0', 'a'], 'a', 'a', true, ['city'], 'Halcyon after his reference pack (ADR-289): a the anchor: blond, a navy suit with gold seams and a gold strap, gold clasps, bare hands, navy boots with gold toes, the long red cape, the eyes dim until they kindle; 0 as today (over halLook; a reload)'],
  ['halRefMove', ['0', 'a'], 'a', 'a', false, ['city'], 'Halcyon\'s poses after his reference pack (ADR-289): a his reactions flown (no planted stance in the air), a brake and a bank in his glide, Meteor\'s three-point landing, the car on his right palm, the statue\'s arm thrown from his right hand; 0 as today (live, from his next move or reaction)'],
  ['halModel', ['0', 'tripo'], 'tripo', 'tripo', true, ['city'], 'Halcyon from the Tripo model (ADR-hal-tripo): tripo one skinned body on his rig, his cape on its spring, his colours, the beams from its eyes (the default in the game, the pick of the owner 2026-12-05; kept out of PICKED, read headless, so the suites keep the body before); 0 as before (a reload; the dev server only)', 'awaiting'],
  ['halLand', ['0', 'a'], 'a', 'a', false, ['city'], "Halcyon on the Tripo model lands between moves (ADR-hal-tripo; the default with the model, the owner's pick 2026-12-05; kept out of PICKED as halModel is): a after a punch or a kick that no move follows straight on, and in slow footwork near the hero, he settles to the street and stands or walks, up again for his next move; 0 he always hovers", 'awaiting'],
  ['halClips', ['0', 'a', 'keys'], 'a', 'a', true, ['city'], "Halcyon on the Tripo model throws Tian Lei models boxing and kicks (ADR-hal-tripo; the default with the model, the owner's pick 2026-12-05; kept out of PICKED as halModel is): a five new blows on the street (Stepping Jab, Lead Hook, Rising Cross, Turning Kick, Spinning Heel), the clips played over them; keys the same blows on the game poses (to compare); 0 none (a reload)", 'awaiting'],
  ['halZip', ['0', 'a'], 'a', 'a', true, ['city'], "Halcyon's super speed (ADR-295): a his glide between blows about three times as fast, a long dash at the hero flown up off the street in an arc, pitched like a flier; his blows, windups and cues as today; 0 as today (a reload)"],
  ['halTouch', ['0', 'a', 'b'], '0', 'b', false, ['city'], "Halcyon comes down out of his dash (ADR-hal-touch; with the model and halLand a; live, from his next dash): b he rights himself, lands on one foot, then the other, plants himself deep, his arms out, rises and walks round (the owner's pick, 2026-12-22, the default); a the same way down, then he runs on round the hero at the speed he circled at; 0 as before: he never touches the street"],
  ['halBackhand', ['0', 'a', 'b'], '0', 'b', false, ['city'], "Halcyon's Backhand (ADR-hal-backhand; live, from his next one): b the arm raised across him, the fist over his head, the whole body drawn back, thrown down across (the owner's pick, 2026-12-22, the default); a the arm drawn straight across him, the fist out past his far shoulder, whipped level across; in both the hips go first, then the chest, then the arm, and the arm carries on; 0 as before"],
  ['halAscii', ['0', 'a', 'b', 'c'], 'b', 'b', true, ['city'], "Halcyon more ASCII (ADR-289): b (the owner's pick) his letters two cells bolder on every screen, a one cell, c b's letters and a flat light (no glints or fold shadows, a quiet rim); 0 his letters by the hero's rule (c a reload)"],
  ['halCape', ['0', '1', '2', '3'], '3', '3', true, ['city'], 'his cape and colours at game size: 0 as first built, 1 brighter, 2 + a wide flared cape, 3 + its billow and a long trail (a reload)'],
  ['halLetters', ['0', 'a'], 'a', 'a', false, ['city'], 'his letters: a follow his size as the hero\'s do, 0 the bosses\' fixed fine cell'],
  ['halPrint', ['0', 'a', 'b'], 'a', 'a', true, ['city'], 'his print: 0 the lit step-3 figure, a the hero\'s quieter print, b between (a reload)'],
  ['halCapeSize', ['0', 'a', 'b', 'c'], 'b', 'b', true, ['city'], 'his cape\'s size: 0 as picked, a ~80 %, b ~65 %, c ~50 % (to the back of his knees) (a reload)'],
  ['glare', ['a', 'b', 'c'], 'a', 'a', true, ['city'], 'his eyes\' heat: a crimson, white core; b crimson alone; c orange fire (a reload)'],
  ['halSuit', ['0', 'a', 'b', 'c'], '0', 'c', true, ['city'], "Halcyon's suit and cape colours (on halRef a; ADR-halcyon-colours): c (the owner's pick) the navy suit and gold kept, the cape gold; 0 as before, a the golden saint (ivory suit, pale gold edge, ivory cape), b black and chrome with the crimson cape (a reload)"],
  ['halHeat', ['0', 'a', 'b'], '0', 'a', true, ['city'], "Halcyon's eye heat colour (his eyes, beams, sparks, the molten spot, the screens; ADR-halcyon-colours): a (the owner's pick) white-gold; 0 the crimson before, b white-hot (a reload)"],
  ['city', ['a', 'b', 'c'], 'a', 'a', true, ['city'], 'the city: a neon rain, b golden hour, c lockdown (a reload)'],
  // --- veil: the Veiled Crossing and Bai Wuji (the owner's picks, 2026-11-25)
  // Bai Wuji: body rows
  ['wjLook', ['a', 'b', 'c'], 'c', 'c', true, ['veil'], 'Bai Wuji\'s body: a the black high-collared coat and a black band, b a long indigo-black robe and a white cloth band, c a bone-white coat with a dark collar and band (a reload)'],
  ['wjHair', ['a', 'b'], 'b', 'b', true, ['veil'], 'his white hair: a a tall swept crown over the band (phase 1), long soft locks once it falls; b a shorter spikier burst, a choppier fringe (a reload)'],
  ['wjHead', ['0', 'a', 'b'], '0', 'b', true, ['veil'], 'his head after the v02 sheet of the owner (a reload): the white hair swept back to a low tie, a smoked-black wraparound visor on a woven band with two ribbon tails; from phase 2 a the visor pushed up onto his brow, b the visor hung at his neck and a few locks loose; 0 the spiky hair and the cloth band'],

  // Bai Wuji: motion rows (round 3; awaiting: the owner picks from the sheets and films)
  ['wjMotion', ['0', 'a', 'b', 'c'], 'b', 'b', false, ['veil'], 'his melee motion: 0 as shipped; a pocket kicks (upright, planted, the leg straight at the contact, a blink when the hero slid away); b glide (the same blows, every later beat of a string out of a blink round the hero); c turned away (back kicks, spinning heels, backhand flicks, looking over his shoulder). Every take: blue / red held, snap blows, short recoveries, the hands in his pockets in phase 1, one out in phase 2, both in phase 3 (live, from his next move)'],

  ['wjPolish', ['0', 'a'], 'a', 'a', false, ['veil'], 'his motion audit (ADR-255): a the kicks ease back to the chamber (no snap off a dead stop), the palm, the poke, Dark Spark and the fist of the Yank land on the line to your chest; 0 round 3 as built (live, from his next move)'],
  ['wjCastHand', ['0', 'a', 'b'], 'a', 'a', false, ['veil'], 'in phase 1, the Draw and the Yank: a his right hand out of its pocket for the whole cast (the finger raised, the reach); b out only for the pull and the flick at the end; 0 kept in the pocket (live)'],

  // Bai Wuji: fx rows
  ['wjShell', ['a', 'b', 'c'], 'a', 'a', false, ['veil'], 'his barrier while up: a all but invisible, it shows where the blade comes at it; b a faint standing shell of sparse strokes; c two faint rings that breathe (live)'],
  ['wjStrike', ['0', 'a'], 'a', 'a', false, ['veil'], 'a cut stopped on his barrier: a a faint patch of the shell where it landed, a net of strokes gone in 0.22 s (the owner); 0 the ripple of rings as first shipped (live)'],
  ['wjNull', ['a', 'b'], 'a', 'a', false, ['veil'], 'the Null\'s body: a a hard-edged slab, crisp strokes along both edges; b a round bore, brightest at its core, rings running down it (live)'],
  ['wjSpells', ['0', 'a', 'b', 'c'], '0', 'c', false, ['veil'], 'his three spells (the pull, the push, the beam) in one colour family of his own: a moon (a moon-white pull, a pale-rimmed push round a dark core, a white beam with a black heart), b bone and ink (the colours of his coat), c cold jade; the red floor telegraphs and the red cues stay; his eyes follow at the next reload; 0 blue, red and violet as shipped (live)'],

  // Bai Wuji: world rows
  ['wjCity', ['a', 'b', 'c'], 'a', 'a', true, ['veil'], 'the crossing: a ash moon (cold moonlit ash-grey), b last lamps (sodium amber, dead screens), c black wet (wet black asphalt, pale bars) (a reload)'],
  ['wjVoid', ['a', 'b', 'c'], 'b', 'b', true, ['veil'], 'the void: a drifts (star clumps only), b the ring (a great pale ring on the floor round the fight), c the fall (stars falling as streaks, a line of light where the floor ends) (a reload)'],
  // --- foundry: the Last Foundry and the False Saint (ADR-286; awaiting the owner's picks: each draws its call
  // site's default until then)
  ['fsLook', ['a', 'b'], 'a', 'a', true, ['foundry'], 'the False Saint\'s third milestone: a both legs plated (the second sheet\'s 03), b the right leg plated, the left trouser whole until phase 4 (the first sheet\'s 03) (a reload)', 'awaiting'],
  ['fsLetters', ['0', 'a'], 'a', 'a', false, ['foundry'], 'his letters: a they follow his size on screen as the hero\'s do, 0 the bosses\' fixed fine cell (live)', 'awaiting'],
  ['fsMark', ['target', 'disc', 'ring'], 'target', 'target', false, ['foundry'], 'the marks of his missiles and shells on the floor: target a thin dotted ring, four brackets closing in, a centre dot (the owner asked for subtler marks, 2026-11-29), disc a dim red disc under the ring that fills as it comes, ring a ring of red blobs and a ring closing in (live)', 'awaiting'],
  ['fsMetal', ['0', 'a', 'b', 'c', 'd'], 'd', 'd', true, ['foundry'], 'his frame: d (the default) broad dark bands, silver midtones, narrow highlights, quiet outlines; c a mirror of hard black and near-white bands in cool steel, b the same in neutral silver, a one dark band and a streak, 0 the matte titanium he shipped with (a reload)', 'awaiting'],
  ['fsReveal', ['0', 'a', 'b'], 'b', 'b', false, ['foundry'], 'how his disguise goes: b (the default) the skin torn off where the blows land, as much as his health allows, nothing bared at a change; a driven by damage in the reference\'s order (cheek and forearm first) with the pieces falling at a change, 0 a cut chips where it lands (live)', 'awaiting'],
  ['fsBody', ['0', 'ref'], 'ref', 'ref', true, ['foundry'], 'his frame: ref (the default) after the owner\'s cyborg sheet (a thin green slit, plain fists with a thumb, narrow sleeves, a lapel, a slimmer torso), 0 the frame before (a reload)', 'awaiting'],
  ['fsHead', ['a', 'b'], 'a', 'b', true, ['foundry'], 'his bare head: b one faceted helmet after the owner\'s sheet (tall and narrow, a keel down the face, a crown ridge swept back, cheek planes, a pointed chin, the thin slit), grown from inside his face as the last of it goes (the default); a the faceplate, cranium and jaw plates before (a reload)', 'awaiting'],
  ['fsForms', ['0', 'a', 'b'], 'a', 'b', true, ['foundry'], 'his weapons: b the forms MACHINED after the transformer prototype (cut-corner chamfered plates, dark gunmetal, green lamps lit at the lock, parts that overshoot and settle, a rock at the lock, recoil on each shot; the default), a the forms before, 0 the small weapons he shipped with (a reload)', 'awaiting'],

  ['halMotion', ['0', 'a', 'b'], '0', 'a', false, ['city'], 'Halcyon\'s motion: b (ADR-254, the default) a plus straight punches on the line to the hero, straight kicks, long trailing legs, a level fly-by at chest height; a (ADR-225) a flier\'s legs in his blows, each blow aimed down at the hero (he dips into it), his arms open at the end, the held windups, his snap blows (Flick, Tap); 0 as before (live, from his next move)'],
  ['halEyes', ['0', 'a', 'b'], '0', 'a', false, ['city'], 'Halcyon\'s eye beams (ADR-254): a heat vision (the default), twin threads meeting in one hard crimson line, a shimmer rising, a molten spot spitting sparks; b the crimson pulse, rings racing down it, a scorch ring on the beat; 0 Tian Lei\'s beam in crimson (live)'],
  ['halShock', ['0', 'a', 'b'], '0', 'a', false, ['city'], 'Halcyon\'s shockwaves, Applause and Meteor (ADR-254): a a thunderclap ring of air, dust shoved ahead of it (the default); b a dome of pressure swelling out, grit lifted; 0 the dust front (live)'],
  ['halPace', ['0', 'a'], '0', 'a', false, ['city'], 'Halcyon\'s pace (ADR-254): 0 the pace he shipped with (the default, the owner\'s pick); a COMBAT rule 10\'s floor, a first blow >= 0.7 s, blows >= 0.45 s apart, the cue 0.35 s before (a held cock) (live)'],
  // --- every boss's motion audit (ADR-302; the owner kept a, 2026-11-29)
  ['bossMotion', ['0', 'a', 'b'], 'a', 'a', false, ['ash', 'starless', 'ring', 'fox', 'grove', 'code', 'city', 'veil', 'foundry'], 'every boss motion audit (ADR-302): a joints that snapped in one frame eased, feet that jumped or skated planted, elbows and knees kept where they bend, limbs kept out of the body; b the same and the overlap, the hips leading each move, the chest after them, the head and the free hand trailing; 0 as before (live, from his next move)'],
  // --- the body behind every duelist's blows (ADR-boss-body; the owner's pick b, 2026-12-22)
  ['bossBody', ['0', 'a', 'b'], '0', 'b', false, ['ash', 'starless', 'ring', 'fox', 'grove', 'code', 'city', 'veil', 'foundry'], 'the body behind the blows (live): a he turns to the hero with weight, steps into a blow and is planted as it lands, winds away from it and drives through from the hips, steps back when he is knocked back, gathers way when he walks, breathes; every hit at the same moment and place as before; b (the default, the owner\'s pick) the same, and in a blow he leans and shifts his weight about twice as far, so it shows from the game camera; 0 as before. One piece at a time by the URL: ?bossBody=chain,turn,lunge,joins,ground,steps,foot,hold'],
  // --- Shen Hui's and Varr Nihil's free hand on a wrist (ADR-311; the owner's pick, 2026-12-22: b)
  ['freeWrist', ['0', 'a', 'b'], '0', 'b', false, ['ash', 'starless'], 'the free hand on a wrist (live): a the fingers kept out of the chest and hips, the walking free arm taken round the shoulder (it went through his flank and up to his face in one frame); b the same and a raised hand cocked toward the foe; 0 the hand rigid on the forearm, as before; the owner\'s pick: b'],
  // --- how every boss is built and moves (ADR-boss-anatomy; the owner's pick, 2026-12-25: a)
  ['anatomy', ['0', 'a'], '0', 'a', false, ['cinderwood', 'ash', 'starless', 'ring', 'fox', 'grove', 'code', 'city', 'veil', 'foundry', 'interchange'], 'his body as he is drawn (live): a he walks and stands with weight, his feet hold the floor, joints, trunk, hands and cloth that move as a body does, his moves redrawn where they broke; the fight is played on the old pose, the same frame for frame (0: every boss as before)'],
  // --- the slam (ADR-arena-throws; awaiting the owner's pick: 0 plays until then): the hero's charged cleave and his
  // riposte's last blow throw a duelist into the set
  ['slam', ['0', 'a'], '0', 'a', false, ['ash', 'starless', 'ring', 'fox', 'grove', 'code', 'city', 'veil', 'foundry'], 'the slam (live): a the charged cleave and the riposte last blow throw him 1.6 - 3 m back; a piece of the set in the way takes his body (a full charge breaks a pillar) and his stagger starts over, 0.25 s longer; 0 the stagger own step back'],
  // --- the clarity pass: he keeps facing a hero who runs at him (ADR-face-the-hero), limbs that jump less
  // (ADR-limb-memory), two straight punches (ADR-straight-punch)
  ['face', ['0', 'a'], '0', 'a', false, ['ash', 'starless', 'ring', 'fox', 'grove', 'code', 'city', 'veil', 'foundry'], 'he keeps facing you when you run at him (live): a his aim goes round his own body, as you will, and looks at most 60 degrees ahead of you; 0 he aims where you will be in half a second, and when you run straight at him that is behind his own back, so he turns away from you; the owner\'s pick: a'],
  ['limbs', ['0', 'a'], '0', 'a', false, ['ash', 'starless', 'ring', 'fox', 'grove', 'code', 'city', 'veil', 'foundry'], 'limbs that jump less (live, from his next move): a an arm or a leg no longer crosses up to 1.3 m in one frame just before a hit or as a rush starts (about half of all such jumps gone); every hit at the same moment and place; 0 as before; the owner\'s pick: a'],
  ['straight', ['0', 'a'], '0', 'a', false, ['ring', 'fox'], 'straight punches (live, from his next move): a Tian Lei\'s Snap Jab goes out and comes back on one line, Wen Yao\'s Fox Bite lands and is held with a long arm; 0 as before; the owner\'s pick: a'],
  // --- every human boss (ADR-194)
  ['bossPrint', ['0', 'a', 'b'], '0', 'b', false, ['ash', 'starless', 'ring', 'fox', 'grove', 'code', 'city', 'veil'], 'the bosses printed the hero\'s way: b in their own colours (the default), a in the hero\'s greys, 0 as before (lit letter bodies, his strokes and dotted rims, the pale hem below the knee)'],
  // --- drawn in the hero's style (ADR-220): per boss, 0 as he shipped, a shaded as the hero is, b outlined as the
  // hero is (his line width), c both; his colours, outfit and letters kept (live). The owner's picks: c for
  // Shen Hui, Varr Nihil and Lu Wusheng, a for Tian Lei and Halcyon (whose lines are the hero's already)
  ['ashHero', ['0', 'a', 'b', 'c'], '0', 'c', false, ['ash'], 'Shen Hui in the style of the hero: a his shading, b his outline, c both (his colours and outfit kept)'],
  ['lordHero', ['0', 'a', 'b', 'c'], '0', 'c', false, ['starless'], 'Varr Nihil in the style of the hero: a his shading, b his outline, c both (his colours and outfit kept)'],
  ['ascHero', ['0', 'a', 'b', 'c'], '0', 'a', false, ['ring'], 'Tian Lei in the style of the hero: a his shading, b his outline, c both (his colours and outfit kept)'],
  ['sheathHero', ['0', 'a', 'b', 'c'], '0', 'c', false, ['grove'], 'Lu Wusheng in the style of the hero: a his shading, b his outline, c both (his colours and outfit kept)'],
  ['halHero', ['0', 'a', 'b', 'c'], '0', 'a', false, ['city'], 'Halcyon in the style of the hero: a his shading, b his outline, c both (his colours and outfit kept)'],
  // --- the title (ADR-196)
  ['menu', ['0', 'a', 'b', 'c'], '0', 'c', true, ['cinderwood', 'ash', 'starless', 'ring', 'fox', 'grove', 'code', 'city', 'veil', 'foundry'], 'the title: c the sword\'s path (the default), a the world list, b the campfire grid, 0 the title before (a reload)'],
]);

const NAMES = LOOK_SWITCHES.map((s) => s[0]);

/** The option drawn now for switch row `s`. */
const now = (s) => lookOf(s[0], s[2], s[3]);

/** Reload with the look parameters changed (`set`: name → value, null removes). */
function reloadWith(set, clearAll = false) {
  try {
    const u = new URL(globalThis.location.href);
    if (clearAll) {
      u.searchParams.delete('looks');
      for (const n of NAMES) u.searchParams.delete(n);
    }
    for (const [k, v] of Object.entries(set)) {
      if (v == null) u.searchParams.delete(k);
      else u.searchParams.set(k, v);
    }
    u.searchParams.set('lab', ''); // (the Lab opens again after the reload)
    globalThis.location.assign(u.toString());
  } catch (err) {
    console.error('[lab] looks reload failed', err);
  }
}

/** Build the section's rows into `body` for level `levelId`; returns a sync() that marks the options drawn now. */
export function buildLooks(body, levelId, status) {
  const rows = LOOK_SWITCHES.filter((s) => s[5].includes(levelId));
  if (!rows.length) return null;
  const btns = [];
  const top = el('div', 'lab-grid c2', null, body);
  button(top, 'as shipped', () => reloadWith({}, true)).title = 'every look as it ships: the owner\'s picks (no look parameter; a reload)';
  button(top, 'before this pass', () => reloadWith({ looks: 'old' }, true)).title = 'every redraw as it was before the duelists\' second pass (?looks=old; a new thing keeps its pick; a reload)';
  for (const s of rows) {
    const [name, opts, , , build, , what] = s;
    const shipped = pickedOf(name);
    const row = el('div', 'lab-row', null, body);
    const lbl = el('span', 'lab-lbl', name, row);
    lbl.title = `${what} (?${name}=)`;
    if (lbl.style) lbl.style.minWidth = '50px';
    const grid = el('div', `lab-grid c${Math.max(2, opts.length)}`, null, row);
    if (grid.style) grid.style.flex = '1';
    for (const v of opts) {
      const b = button(grid, `${v === '0' ? 'old' : v}${v === shipped ? '*' : ''}`, () => {
        if (build) {
          reloadWith({ [name]: v });
          return;
        }
        setLook(name, v);
        status?.(`look ${name} = ${v}`);
        sync();
      });
      b.title = `${what}: ${v === '0' ? 'as it was before this pass' : `option ${v}`}${v === shipped ? ' (as shipped: the owner\'s pick)' : ''}${build ? ' (a reload)' : ''}`;
      btns.push({ s, v, el: b });
    }
  }
  el('div', 'lab-note', `${allOld() ? 'showing the looks before this pass (?looks=old) · ' : ''}* = as shipped (the owner's pick) · old = before this pass · body / floor: a reload`, body);
  const sync = () => {
    for (const B of btns) setClass(B.el, 'on', now(B.s) === B.v);
  };
  sync();
  return sync;
}
