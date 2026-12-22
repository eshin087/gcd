import * as I from './strokes.js';
import { rand as noise, tau as turn, gate as ramp, soft as ease, wave as bell, v3, ok, max, min } from './pen.js';
import { limb, melee, edgeRelief, firingEdge, arts } from './technique.js';
import { lifeKey, formPaint } from './metamorphosis.js';
import { respond } from './defense.js';
import { flight, spell } from './element.js';
import { vacant } from './dragonCast.js';
import { accents, contactKey, accent } from './accents.js';

// Narrow brushwork in the existing world-space ASCII field.
// All time comes from the combat clock. No simulation randomness, pooled objects or changes to bounds.

const pigments = {
  ash: [I.FIRE, I.IVORY, I.IRON],
  cinderwood: [I.FIRE, I.GOLD, I.IRON],
  interchange: [I.IRON, I.GLARE, I.STEEL],
  code: [I.CODE, I.PEARL, I.JADE],
  fox: [I.JADE, I.PEARL, I.MOON],
  veil: [I.VOID, I.BLUE, I.MOON],
  ring: [I.GOLD, I.IVORY, I.BLUE],
  grove: [I.MOON, I.IVORY, I.JADE],
  city: [I.RUBY, I.GLARE, I.STEEL],
  foundry: [I.SAINT, I.GLARE, I.IRON],
  starless: [I.VOID, I.PEARL, I.BLUE],
};
const { sin: sn, cos: cs, abs: mag, PI: pi } = Math;
const tempo = (t, in0, in1, out0, out1) => ramp(t, in0, in1) * (1 - ramp(t, out0, out1));
const cueTable = {
  'cinderwood-cataclysm': ['cast', 'Ultimate', 'cinderwood', 'cataclysm'],
  'interchange-convoy': ['cast', 'Ultimate', 'interchange', 'convoy'],
  'code-thousandHands': ['cast', 'Ultimate', 'code', 'thousandHands'],
  'fox-greatPearl': ['cast', 'Ultimate', 'fox', 'greatPearl'],
  'veil-lastNull': ['cast', 'Ultimate', 'veil', 'lastNull'],
  'ring-heavenfall': ['cast', 'Ultimate', 'ring', 'heavenfall'],
  'grove-threeAutumns': ['cast', 'Ultimate', 'grove', 'threeAutumns'],
  'foundry-verdict': ['cast', 'Ultimate', 'foundry', 'verdict'],
  'starless-storm': ['cast', 'Ultimate', 'starless', 'storm'],
  'ash-qiStorm': ['cast', 'Ultimate', 'ash', 'qiStorm'],
  'cinderwood-skyCataclysm': ['cast', 'Ultimate', 'cinderwood', 'skyCataclysm'],
  'interchange-cruise': ['cast', 'Ultimate', 'interchange', 'cruise'],
  'code-unwriting': ['cast', 'Ultimate', 'code', 'unwriting'],
  'grove-lateRain': ['cast', 'Ultimate', 'grove', 'lateRain'],
  'city-monument': ['cast', 'Ultimate', 'city', 'monument'],
  'foundry-diesIrae': ['cast', 'Ultimate', 'foundry', 'diesIrae'],
  'starless-star': ['cast', 'Ultimate', 'starless', 'star'],
  'cinderwood-firestorm': ['cast', 'Ultimate', 'cinderwood', 'firestorm'],
  'ring-thousandTide': ['cast', 'Ultimate', 'ring', 'thousandTide'],
  'starless-starlessNight': ['cast', 'Ultimate', 'starless', 'starlessNight'],
  'ash-lotus': ['cast', 'Signature', 'ash', 'lotus'],
  stomp: ['cast', 'Signature', 'cinderwood', 'stomp'],
  'interchange-cannon': ['cast', 'Signature', 'interchange', 'cannon'],
  'code-lesson': ['cast', 'Signature', 'code', 'lesson'],
  'fox-foxPearl': ['cast', 'Signature', 'fox', 'foxPearl'],
  'veil-darkSpark': ['cast', 'Signature', 'veil', 'darkSpark'],
  'ring-cometHeel': ['cast', 'Signature', 'ring', 'cometHeel'],
  'grove-oneBreath': ['cast', 'Signature', 'grove', 'oneBreath'],
  'city-redGlare': ['cast', 'Signature', 'city', 'redGlare'],
  'foundry-benediction': ['cast', 'Signature', 'foundry', 'benediction'],
  'starless-voidBolt': ['cast', 'Signature', 'starless', 'voidBolt'],
  ashCrescent: ['cast', 'Signature', 'ash', 'ashCrescent'],
  'interchange-barrage': ['cast', 'Signature', 'interchange', 'barrage'],
  'veil-violetNull': ['cast', 'Signature', 'veil', 'violetNull'],
  'city-crossedGlare': ['cast', 'Signature', 'city', 'crossedGlare'],
  'foundry-crucible': ['cast', 'Signature', 'foundry', 'crucible'],
  'starless-voidPush': ['cast', 'Signature', 'starless', 'voidPush'],
  'foundry-prostration': ['cast', 'Signature', 'foundry', 'prostration'],
  'starless-crownFall': ['cast', 'Signature', 'starless', 'crownFall'],
  'ash-emberFan': ['cast', 'Signature', 'ash', 'emberFan'],
  'fox-twinFall': ['cast', 'Spell', 'fox', 'twinFall'],
  'veil-doubleSpark': ['cast', 'Spell', 'veil', 'doubleSpark'],
  'grove-lightless': ['cast', 'Spell', 'grove', 'lightless'],
  'city-stare': ['cast', 'Spell', 'city', 'stare'],
  'foundry-anathema': ['cast', 'Spell', 'foundry', 'anathema'],
  'fox-foxRing': ['cast', 'Spell', 'fox', 'foxRing'],
  'veil-azureYank': ['cast', 'Spell', 'veil', 'azureYank'],
  'ring-skyHammer': ['cast', 'Spell', 'ring', 'skyHammer'],
  'grove-thousandLi': ['cast', 'Spell', 'grove', 'thousandLi'],
  'city-scorchedAvenue': ['cast', 'Spell', 'city', 'scorchedAvenue'],
  'foundry-requiem': ['cast', 'Spell', 'foundry', 'requiem'],
  'ash-needles': ['cast', 'Spell', 'ash', 'needles'],
  'code-pushingHands': ['cast', 'Spell', 'code', 'pushingHands'],
  'fox-allAtOnce': ['cast', 'Spell', 'fox', 'allAtOnce'],
  'veil-crimsonCast': ['cast', 'Spell', 'veil', 'crimsonCast'],
  'ring-heavenEarth': ['cast', 'Spell', 'ring', 'heavenEarth'],
  'city-meteor': ['cast', 'Spell', 'city', 'meteor'],
  'foundry-thurible': ['cast', 'Spell', 'foundry', 'thurible'],
  'ash-petals': ['cast', 'Spell', 'ash', 'petals'],
  'code-sentBack': ['cast', 'Spell', 'code', 'sentBack'],
  'fox-kiteString': ['cast', 'Spell', 'fox', 'kiteString'],
  'veil-crimsonPalm': ['cast', 'Spell', 'veil', 'crimsonPalm'],
  'ring-blastDance': ['cast', 'Spell', 'ring', 'blastDance'],
  'foundry-pentecost': ['cast', 'Spell', 'foundry', 'pentecost'],
  'ash-emberWhirl': ['cast', 'Spell', 'ash', 'emberWhirl'],
  'cinderwood-skyHunt': ['cast', 'Spell', 'cinderwood', 'skyHunt'],
  'code-leaveFloor': ['cast', 'Spell', 'code', 'leaveFloor'],
  'fox-twinPearl': ['cast', 'Spell', 'fox', 'twinPearl'],
  'veil-wreckingKnot': ['cast', 'Spell', 'veil', 'wreckingKnot'],
  'ring-goldenRain': ['cast', 'Spell', 'ring', 'goldenRain'],
  'foundry-aspergill': ['cast', 'Spell', 'foundry', 'aspergill'],
  'ash-heavenFall': ['cast', 'Spell', 'ash', 'heavenFall'],
  'code-diveWithin': ['cast', 'Spell', 'code', 'diveWithin'],
  'fox-burningBrush': ['cast', 'Spell', 'fox', 'burningBrush'],
  'ring-sunWheel': ['cast', 'Spell', 'ring', 'sunWheel'],
  'ash-burningCross': ['cast', 'Spell', 'ash', 'burningCross'],
  'cinderwood-meteorRain': ['cast', 'Spell', 'cinderwood', 'meteorRain'],
  'ring-skyVolley': ['cast', 'Spell', 'ring', 'skyVolley'],
  'starless-pushOpening': ['cast', 'Spell', 'starless', 'pushOpening'],
  'ash-zigzag': ['cast', 'Spell', 'ash', 'zigzag'],
  'cinderwood-eruptions': ['cast', 'Spell', 'cinderwood', 'eruptions'],
  'ring-thunderGates': ['cast', 'Spell', 'ring', 'thunderGates'],
  'ash-flitLotus': ['cast', 'Spell', 'ash', 'flitLotus'],
  'cinderwood-flameWall': ['cast', 'Spell', 'cinderwood', 'flameWall'],
  'ring-stormCage': ['cast', 'Spell', 'ring', 'stormCage'],
  'foundry-passingBell': ['cast', 'Spell', 'foundry', 'passingBell'],
  'cinderwood-nova': ['cast', 'Spell', 'cinderwood', 'nova'],
  'ring-skyLantern': ['cast', 'Spell', 'ring', 'skyLantern'],
  'foundry-kyrie': ['cast', 'Spell', 'foundry', 'kyrie'],
  'cinderwood-emberStorm': ['cast', 'Spell', 'cinderwood', 'emberStorm'],
  'ring-risingTide': ['cast', 'Spell', 'ring', 'risingTide'],
  'cinderwood-fanVolley': ['cast', 'Spell', 'cinderwood', 'fanVolley'],
  'ring-tideSweep': ['cast', 'Spell', 'ring', 'tideSweep'],
  'cinderwood-cinderSpit': ['cast', 'Spell', 'cinderwood', 'cinderSpit'],
  'ring-twinTide': ['cast', 'Spell', 'ring', 'twinTide'],
  'cinderwood-emberRain': ['cast', 'Spell', 'cinderwood', 'emberRain'],
  'ring-heavenTide': ['cast', 'Spell', 'ring', 'heavenTide'],
  'cinderwood-fireWheel': ['cast', 'Spell', 'cinderwood', 'fireWheel'],
  'cinderwood-fireLanes': ['cast', 'Spell', 'cinderwood', 'fireLanes'],
  'cinderwood-drakelings': ['cast', 'Spell', 'cinderwood', 'drakelings'],
  'starless-chain': ['cast', 'Spell', 'starless', 'chain'],
  'ash-phase2': ['forms', 'Phase', 'ash', 'phase2'],
  'cinderwood-phase2': ['forms', 'Phase', 'cinderwood', 'phase2'],
  'code-phase2': ['forms', 'Phase', 'code', 'phase2'],
  'fox-phase2': ['forms', 'Phase', 'fox', 'phase2'],
  'grove-phase2': ['forms', 'Phase', 'grove', 'phase2'],
  'ash-phase3a': ['forms', 'Phase', 'ash', 'phase3a'],
  'cinderwood-phase3': ['forms', 'Phase', 'cinderwood', 'phase3'],
  'code-phase3': ['forms', 'Phase', 'code', 'phase3'],
  'fox-phase3': ['forms', 'Phase', 'fox', 'phase3'],
  'veil-phase3': ['forms', 'Phase', 'veil', 'phase3'],
  'grove-phase3': ['forms', 'Phase', 'grove', 'phase3'],
  'city-phase3': ['forms', 'Phase', 'city', 'phase3'],
  'foundry-phase3': ['forms', 'Phase', 'foundry', 'phase3'],
  'cinderwood-intro': ['forms', 'Entrance', 'cinderwood', 'wake'],
  'interchange-drift': ['forms', 'Transformation', 'interchange', 'drift'],
  'code-secondHand': ['forms', 'Transformation', 'code', 'secondHand'],
  'fox-intro': ['forms', 'Entrance', 'fox', 'wake'],
  'veil-intro': ['forms', 'Entrance', 'veil', 'wake'],
  'grove-intro': ['forms', 'Entrance', 'grove', 'wake'],
  'city-intro': ['forms', 'Entrance', 'city', 'wake'],
  'foundry-phase4': ['forms', 'Phase', 'foundry', 'phase4'],
  'interchange-phase2': ['forms', 'Phase', 'interchange', 'phase2'],
  'code-intro': ['forms', 'Entrance', 'code', 'wake'],
  'foundry-intro': ['forms', 'Entrance', 'foundry', 'wake'],
  'interchange-phase3': ['forms', 'Phase', 'interchange', 'phase3'],
  'interchange-intro': ['forms', 'Entrance', 'interchange', 'wake'],
  'ash-bossDeath': ['forms', 'Defeat', 'ash', 'bossDeath'],
  'cinderwood-bossDeath': ['forms', 'Defeat', 'cinderwood', 'bossDeath'],
  'interchange-bossDeath': ['forms', 'Defeat', 'interchange', 'bossDeath'],
  'code-bossDeath': ['forms', 'Defeat', 'code', 'bossDeath'],
  'fox-bossDeath': ['forms', 'Defeat', 'fox', 'bossDeath'],
  'ring-bossDeath': ['forms', 'Defeat', 'ring', 'bossDeath'],
  'grove-bossDeath': ['forms', 'Defeat', 'grove', 'bossDeath'],
  'city-bossDeath': ['forms', 'Defeat', 'city', 'bossDeath'],
  'foundry-bossDeath': ['forms', 'Defeat', 'foundry', 'bossDeath'],
  'starless-bossDeath': ['forms', 'Defeat', 'starless', 'bossDeath'],
  finish: ['response', 'Execution', 'ash', 'finish'],
  'gcd-plunge': ['response', 'Execution', 'cinderwood', 'plunge'],
  'finish-code': ['quick', 'Execution', 'code', 'execute'],
  'finish-fox': ['quick', 'Execution', 'fox', 'execute'],
  'finish-ring': ['quick', 'Execution', 'ring', 'execute'],
  'finish-city': ['quick', 'Execution', 'city', 'execute'],
  'finish-foundry': ['quick', 'Execution', 'foundry', 'execute'],
  'finish-starless': ['quick', 'Execution', 'starless', 'execute'],
  'gcd-execute': ['response', 'Execution', 'cinderwood', 'execute'],
  'fx-killDash': ['response', 'Finisher', 'starless', 'killDash'],
  'fx-death': ['forms', 'Defeat', 'ash', 'death'],
  'fx-lastcut': ['quick', 'Finisher', 'ash', 'lastcut'],
  'ash-windStep': ['arts', 'Special', 'ash', 'windStep'],
  'cinderwood-pounce': ['arts', 'Special', 'cinderwood', 'pounce'],
  'code-threeOnAir': ['arts', 'Special', 'code', 'threeOnAir'],
  'fox-moonLadder': ['arts', 'Special', 'fox', 'moonLadder'],
  'veil-behindYou': ['arts', 'Special', 'veil', 'behindYou'],
  'ring-vanishStep': ['arts', 'Special', 'ring', 'vanishStep'],
  'grove-refusalDraw': ['arts', 'Special', 'grove', 'refusalDraw'],
  'foundry-layHands': ['arts', 'Special', 'foundry', 'layHands'],
  'ash-glideKick': ['arts', 'Special', 'ash', 'glideKick'],
  'cinderwood-frenzy': ['arts', 'Special', 'cinderwood', 'frenzy'],
  'fox-changingPlaces': ['arts', 'Special', 'fox', 'changingPlaces'],
  'veil-lazyStep': ['arts', 'Special', 'veil', 'lazyStep'],
  'ring-stormWaltz': ['arts', 'Special', 'ring', 'stormWaltz'],
  'foundry-castOut': ['arts', 'Special', 'foundry', 'castOut'],
  'ash-leapSpin': ['arts', 'Special', 'ash', 'leapSpin'],
  'cinderwood-charge': ['arts', 'Special', 'cinderwood', 'charge'],
  'code-oneRoof': ['arts', 'Special', 'code', 'oneRoof'],
  'fox-relay': ['arts', 'Special', 'fox', 'relay'],
  'veil-longStep': ['arts', 'Special', 'veil', 'longStep'],
  'ring-thousand': ['arts', 'Special', 'ring', 'thousand'],
  'grove-returning': ['arts', 'Special', 'grove', 'returning'],
  'foundry-scourge': ['arts', 'Special', 'foundry', 'scourge'],
  'ash-mirrorFeint': ['arts', 'Special', 'ash', 'mirrorFeint'],
  'cinderwood-leap': ['arts', 'Special', 'cinderwood', 'leap'],
  'code-hundredHands': ['arts', 'Special', 'code', 'hundredHands'],
  'fox-paperDive': ['arts', 'Conditional', 'fox', 'paperDive'],
  'veil-passThrough': ['arts', 'Special', 'veil', 'passThrough'],
  'grove-answerDraw': ['arts', 'Special', 'grove', 'answerDraw'],
  'foundry-votiveFist': ['arts', 'Special', 'foundry', 'votiveFist'],
  'cinderwood-roar': ['arts', 'Special', 'cinderwood', 'roar'],
  'fox-paperCross': ['arts', 'Conditional', 'fox', 'paperCross'],
  'veil-everywhere': ['arts', 'Special', 'veil', 'everywhere'],
  'ring-signStep': ['arts', 'Special', 'ring', 'signStep'],
  'grove-resheathe': ['arts', 'Conditional', 'grove', 'resheathe'],
  'foundry-rosary': ['arts', 'Special', 'foundry', 'rosary'],
  'ash-windSpin': ['arts', 'Special', 'ash', 'windSpin'],
  'cinderwood-stormFlurry': ['arts', 'Special', 'cinderwood', 'stormFlurry'],
  'code-wallStep': ['arts', 'Special', 'code', 'wallStep'],
  'veil-fiveSides': ['arts', 'Special', 'veil', 'fiveSides'],
  'ring-threeSigns': ['arts', 'Special', 'ring', 'threeSigns'],
  'ash-leapingString': ['arts', 'Special', 'ash', 'leapingString'],
  'cinderwood-cinderFlurry': ['arts', 'Special', 'cinderwood', 'cinderFlurry'],
  'code-reload': ['arts', 'Conditional', 'code', 'reload'],
  'fox-paperSlam': ['arts', 'Conditional', 'fox', 'paperSlam'],
  'fx-mikiriAsc': ['response', 'Response', 'ring', 'mikiriAsc'],
  'fx-drawParry': ['response', 'Response', 'grove', 'drawParry'],
  'foundry-censerWheel': ['arts', 'Special', 'foundry', 'censerWheel'],
  'ash-kickBrand': ['arts', 'Special', 'ash', 'kickBrand'],
  'cinderwood-wingRend': ['arts', 'Special', 'cinderwood', 'wingRend'],
  'code-lessonM': ['arts', 'Conditional', 'code', 'lessonM'],
  'fx-foxAll': ['response', 'Response', 'fox', 'foxAll'],
  'fx-drawGuard': ['response', 'Response', 'grove', 'drawGuard'],
  'foundry-vespers': ['arts', 'Special', 'foundry', 'vespers'],
  'ash-ghostDash': ['arts', 'Special', 'ash', 'ghostDash'],
  'cinderwood-skyHammer': ['arts', 'Special', 'cinderwood', 'skyHammer'],
  'code-stairKickM': ['arts', 'Conditional', 'code', 'stairKickM'],
  'fx-foxRound': ['response', 'Response', 'fox', 'foxRound'],
  'fx-drawRoll': ['response', 'Response', 'grove', 'drawRoll'],
  'cinderwood-diveBomb': ['arts', 'Special', 'cinderwood', 'diveBomb'],
  'code-closeIronM': ['arts', 'Conditional', 'code', 'closeIronM'],
  'fx-ascCatchWait': ['quick', 'Response', 'ring', 'ascCatchWait'],
  'foundry-vigil': ['arts', 'Special', 'foundry', 'vigil'],
  'code-thousandHandsM': ['arts', 'Conditional', 'code', 'thousandHandsM'],
  'fx-foxPearlBurst': ['quick', 'Response', 'fox', 'foxPearlBurst'],
  'fx-ascClash': ['response', 'Response', 'ring', 'ascClash'],
  'foundry-layHandsLift': ['arts', 'Conditional', 'foundry', 'layHandsLift'],
  'fx-ascTide': ['response', 'Response', 'ring', 'ascTide'],
  'foundry-scourgeReel': ['arts', 'Conditional', 'foundry', 'scourgeReel'],
  'fx-ascTideHit': ['response', 'Response', 'ring', 'ascTideHit'],
  'fx-ascLantern': ['response', 'Response', 'ring', 'ascLantern'],
  'fx-wokeStill': ['response', 'Response', 'code', 'wokeStill'],
  'fx-ascSuns': ['response', 'Response', 'ring', 'ascSuns'],
  'fx-wokeBurst': ['response', 'Response', 'code', 'wokeBurst'],
  'fx-wokeWall': ['response', 'Response', 'code', 'wokeWall'],
  'fx-wokeFist': ['response', 'Response', 'code', 'wokeFist'],
  'world-median': ['response', 'Material', 'interchange', 'median'],
  'surface-script': ['response', 'Footfall', 'code', 'script'],
  'ring-tileKick': ['arts', 'Arena', 'ring', 'tileKick'],
  'surface-earth': ['response', 'Footfall', 'grove', 'earth'],
  'cinderwood-tailBat': ['arts', 'Arena', 'cinderwood', 'tailBat'],
  'ring-ringBreaker': ['arts', 'Arena', 'ring', 'ringBreaker'],
  'city-throughTower': ['arts', 'Arena', 'city', 'throughTower'],
  'starless-glassRain': ['arts', 'Arena', 'starless', 'glassRain'],
  'city-seeTheWorld': ['arts', 'Arena', 'city', 'seeTheWorld'],
  'starless-plateRupture': ['arts', 'Arena', 'starless', 'plateRupture'],
  'surface-wet': ['response', 'Footfall', 'city', 'wet'],
  'ash-flagKick': ['arts', 'Arena', 'ash', 'flagKick'],
  'world-vehicle': ['response', 'Material', 'city', 'vehicle'],
  'ash-flagVolley': ['arts', 'Arena', 'ash', 'flagVolley'],
  'world-wood': ['response', 'Material', 'cinderwood', 'wood'],
  'interchange-haymaker': ['body', 'Melee', 'interchange', 'haymaker'],
  'code-stairKick': ['body', 'Combo', 'code', 'stairKick'],
  'fox-foxBite': ['body', 'Melee', 'fox', 'foxBite'],
  'veil-flick': ['body', 'Melee', 'veil', 'flick'],
  'ring-gates': ['body', 'Combo', 'ring', 'gates'],
  'grove-knock': ['body', 'Melee', 'grove', 'knock'],
  'foundry-genuflect': ['body', 'Combo', 'foundry', 'genuflect'],
  'cinderwood-swipe': ['body', 'Melee', 'cinderwood', 'swipe'],
  'interchange-combo': ['body', 'Melee', 'interchange', 'combo'],
  'code-closeIron': ['body', 'Combo', 'code', 'closeIron'],
  'fox-snapJab': ['body', 'Melee', 'fox', 'snapJab'],
  'veil-kneeShove': ['body', 'Combo', 'veil', 'kneeShove'],
  'ring-hundred': ['body', 'Combo', 'ring', 'hundred'],
  'grove-snapKnock': ['body', 'Melee', 'grove', 'snapKnock'],
  'starless-cadence': ['body', 'Combo', 'starless', 'cadence'],
  'ash-fallingStar': ['body', 'Melee', 'ash', 'fallingStar'],
  'cinderwood-clawCombo': ['body', 'Melee', 'cinderwood', 'clawCombo'],
  'code-idleHand': ['body', 'Combo', 'code', 'idleHand'],
  'fox-snapKnee': ['body', 'Melee', 'fox', 'snapKnee'],
  'ring-tiger': ['body', 'Combo', 'ring', 'tiger'],
  'foundry-rebuke': ['body', 'Melee', 'foundry', 'rebuke'],
  'ash-piercingAsh': ['body', 'Melee', 'ash', 'piercingAsh'],
  'cinderwood-rendingFlurry': ['body', 'Melee', 'cinderwood', 'rendingFlurry'],
  'ring-ironMountain': ['body', 'Combo', 'ring', 'ironMountain'],
  'foundry-litany': ['body', 'Combo', 'foundry', 'litany'],
  'fox-sweepingBrush': ['body', 'Melee', 'fox', 'sweepingBrush'],
  'ring-meteorStep': ['body', 'Melee', 'ring', 'meteorStep'],
  'grove-refusals2': ['body', 'Combo', 'grove', 'refusals2'],
  'city-tap': ['body', 'Melee', 'city', 'tap'],
  'foundry-interdict': ['body', 'Combo', 'foundry', 'interdict'],
  'ash-crane': ['body', 'Combo', 'ash', 'crane'],
  'code-longLesson': ['body', 'Combo', 'code', 'longLesson'],
  'fox-riposte': ['body', 'Counter', 'fox', 'riposte'],
  'veil-notEvenClose': ['body', 'Melee', 'veil', 'notEvenClose'],
  'ring-piercingPalm': ['body', 'Melee', 'ring', 'piercingPalm'],
  'city-riposte': ['body', 'Counter', 'city', 'riposte'],
  'foundry-penance': ['body', 'Melee', 'foundry', 'penance'],
  'ash-hesitate': ['body', 'Combo', 'ash', 'hesitate'],
  'interchange-tWheel': ['body', 'Melee', 'interchange', 'tWheel'],
  'ring-splitFist': ['body', 'Melee', 'ring', 'splitFist'],
  'grove-shutDoor': ['body', 'Melee', 'grove', 'shutDoor'],
  'cinderwood-tail': ['body', 'Melee', 'cinderwood', 'tail'],
  'interchange-tAxe': ['body', 'Melee', 'interchange', 'tAxe'],
  'ring-goldenGates': ['body', 'Combo', 'ring', 'goldenGates'],
  'grove-fordSteps': ['body', 'Combo', 'grove', 'fordSteps'],
  'code-stillHand': ['body', 'Counter', 'code', 'stillHand'],
  'fox-tripoWeave': ['body', 'Combo', 'fox', 'tripoWeave'],
  'veil-risePlant': ['body', 'Combo', 'veil', 'risePlant'],
  'ring-stillWater': ['body', 'Counter', 'ring', 'stillWater'],
  'grove-tapStone': ['body', 'Melee', 'grove', 'tapStone'],
  'city-clipHook': ['body', 'Melee', 'city', 'clipHook'],
  'ash-riposte': ['body', 'Counter', 'ash', 'riposte'],
  'cinderwood-rearGuard': ['body', 'Melee', 'cinderwood', 'rearGuard'],
  'fox-tripoHigh': ['body', 'Melee', 'fox', 'tripoHigh'],
  'veil-stomp': ['body', 'Melee', 'veil', 'stomp'],
  'ring-goldenMirror': ['body', 'Counter', 'ring', 'goldenMirror'],
  'code-answer': ['body', 'Counter', 'code', 'answer'],
  'ring-riposte': ['body', 'Counter', 'ring', 'riposte'],
  'city-clipSpinKick': ['body', 'Melee', 'city', 'clipSpinKick'],
  'ring-riposte2': ['body', 'Counter', 'ring', 'riposte2'],
  'code-answer3': ['body', 'Counter', 'code', 'answer3'],
  'code-streakHands': ['body', 'Combo', 'code', 'streakHands'],
  'ring-riposteKnee': ['body', 'Counter', 'ring', 'riposteKnee'],
  'code-streakHands2': ['body', 'Combo', 'code', 'streakHands2'],
  'ring-riposteVanish': ['body', 'Counter', 'ring', 'riposteVanish'],
  'code-streakHands3': ['body', 'Combo', 'code', 'streakHands3'],
  'ring-snapJab': ['body', 'Melee', 'ring', 'snapJab'],
  'ring-snapHook': ['body', 'Melee', 'ring', 'snapHook'],
  'ring-streakFlurry': ['body', 'Combo', 'ring', 'streakFlurry'],
  'ring-streakFlurry2': ['body', 'Combo', 'ring', 'streakFlurry2'],
  'ring-streakFlurry3': ['body', 'Combo', 'ring', 'streakFlurry3'],
  'ring-clipJab': ['body', 'Melee', 'ring', 'clipJab'],
  'ring-clipHook': ['body', 'Melee', 'ring', 'clipHook'],
  'ring-clipCross': ['body', 'Combo', 'ring', 'clipCross'],
  'ring-clipSideKick': ['body', 'Melee', 'ring', 'clipSideKick'],
  'ring-clipSpinKick': ['body', 'Melee', 'ring', 'clipSpinKick'],
  'fx-bounce': ['quick', 'Defense', 'grove', 'bounce'],
  'fx-rollAway': ['response', 'Dodge', 'cinderwood', 'rollAway'],
  'fx-pd1': ['response', 'Dodge', 'ash', 'pd1'],
  'fx-pd2': ['response', 'Dodge', 'ash', 'pd2'],
  'fx-pd3': ['response', 'Dodge', 'ash', 'pd3'],
  'fx-pd5': ['response', 'Dodge', 'ash', 'pd5'],
  'fx-pd7': ['response', 'Dodge', 'ash', 'pd7'],
  'fx-parry': ['response', 'Defense', 'ash', 'parry'],
  'fx-guard': ['response', 'Defense', 'ash', 'guard'],
};
const namedCue = {};
for (const k in cueTable) {
  const [kind, label, place, m] = cueTable[k];
  if (kind === 'quick' || kind === 'response') continue;
  namedCue[place + '/' + m] = k;
}
function makeBrush(app) {
  // Styles are fixed when the arena is built. The same decision gates
  // both the native emitter and the world-space drawing pass.
  return {
    uses(id) {
      return !app.styles.routes[id];
    },
    dimmer: 0,
    cleanTide(name) {
      return name === 'heavenTide'
        ? this.uses('fx-ascClash')
        : name === 'risingTide'
          ? this.uses('fx-ascTide') || this.uses('fx-ascTideHit')
          : name === 'thousandTide' && this.uses('ring-thousandTide');
    },
    active(id, move) {
      if (!this.uses(id)) return false;

      const d = app.game.dragon;
      return (d?.brain?.act?.name ?? app.course?.name) === move;
    },
    quietAura() {
      const move = namedCue['ring/' + app.course?.name];
      return !!cueTable[move] && this.uses(move);
    },
    on: true,
    p: app.pen,
    pulse: 0,
    origin: v3(),
    last: -3,
    scar: v3(),
    scarAt: -10,
    hopFrom: v3(),
    hopTo: v3(),
    hopAt: -10,
    tone: pigments[app.id] || pigments.ash,
    seed: 0,
    frame: -1,
    stamp: 0,
  };
}
function identify(s, c, d, e) {
  const z = s.app.ink;
  if (!z.on) return null;
  let k = lifeKey(s, c, d, e) ?? namedCue[s.id + '/' + c.name];
  if (s.id === 'fox')
    for (const h of d.clones?.list ?? vacant) {
      if (h.alive && h.state === 'pack' && h.pack?.attack && cueTable['fox-' + h.pack.attack]) {
        k = 'fox-' + h.pack.attack;
        break;
      }
    }
  const exit = e.exit.latest(),
    a = e.contacts.latest(),
    f = e.defense.latest();
  if (!k) {
    const q = e.world.latest(),
      foot = e.steps.latest();
    if (q.live && q.age < 0.81) {
      if (s.id === 'city' && q.tag === 'metal') k = 'world-vehicle';
      else if (s.id === 'interchange' && q.piece === 'median') k = 'world-median';
      else if (q.tag === 'wood') k = 'world-wood';
    }
    if (!k && foot.live && foot.age < 0.47 && cueTable['surface-' + foot.name]) k = 'surface-' + foot.name;
  }
  if (f.live && f.tag === 'roll' && f.a === 'fx-rollAway' && f.age < 0.367) k = 'fx-rollAway';
  if (f.live && f.tag === 'mikiri' && s.id === 'ring') k = 'fx-mikiriAsc';
  if (exit.live && exit.name === 'ghost' && exit.age < 0.375)
    k = exit.n >= 7 ? 'fx-pd7' : exit.n >= 5 ? 'fx-pd5' : exit.n >= 3 ? 'fx-pd3' : exit.n >= 2 ? 'fx-pd2' : 'fx-pd1';
  if (a.live && a.age < 0.45) {
    if (a.name === 'parry' && (s.p.flurry?.on || a.age < 0.24)) k = 'fx-parry';
    if (a.name === 'guard') k = 'fx-guard';
    if (a.name === 'bounce' && a.wall) k = 'fx-bounce';
    if (a.move === 'gcd-execute' || a.move === 'gcd-plunge' || a.move === 'fx-lastcut' || a.move === 'fx-killDash')
      k = a.move;
    if (a.move === 'execute') k = s.id === 'ash' ? 'finish' : s.id === 'cinderwood' ? 'gcd-execute' : 'finish-' + s.id;
  }
  if (s.id === 'grove') {
    const point = e.hits.latest(),
      dodge = e.counters.latest();
    if (point.live && point.age < 0.52 && point.name === 'oneBreath') {
      if (point.tag === 'player:guardOpen') k = 'fx-drawGuard';
      if (point.tag === 'player:parry') k = 'fx-drawParry';
    }
    if (dodge.live && dodge.age < 0.52 && dodge.name === 'oneBreath' && dodge.tag === 'player:perfectDodge')
      k = 'fx-drawRoll';
  }
  if (s.hero.key === 'gcd-plunge' || s.hero.key === 'gcd-execute') k = s.hero.key;
  if (d.mode === 'dead' || d.mode === 'dying' || (e.life.latest().name === 'death' && e.life.latest().live))
    k = s.id + '-bossDeath';
  if (s.p.state === 'dead' || s.p.alive === false) k = 'fx-death';
  if (!z.uses(k)) return null;
  return cueTable[k] ? k : null;
}
function mark(s, a, b, col, hot, r = 0.058, shape = I.SHINE, tail = 0.04, seed = 0) {
  if (s.left && hot > 0.075 && ok(a) && ok(b)) s.line(a, b, col, shape, r, hot, 0.012, tail * hot, seed);
}
function star(s, p, col, hot, r = 0.12, tilt = 0) {
  if (!s.left || hot < 0.09 || !ok(p)) return;
  const h = min(hot, 2.5);
  s.dot(p, col, r, h, I.CONTACT);
  if (s.low || hot < 0.39) return;
  const x = cs(tilt) * r,
    y = sn(tilt) * r;
  const px = s.viewX,
    pz = s.viewZ;
  mark(s, p, s.off(p, px * x * 2.9, y * 2.9, pz * x * 2.9), col, h * 0.89, r * 0.43);
  mark(s, p, s.off(p, -px * x * 1.62, -y * 1.62, -pz * x * 1.62), col, h * 0.7, r * 0.42);
  mark(s, p, s.off(p, -px * y * 1.56, x * 1.56, -pz * y * 1.56), col, h * 0.65, r * 0.38);
}
// Anchored slivers follow individual ballistic paths through ignition, apex and fall.
function shards(s, p, t, life, color, seed, n, reach, lift, cone = 1.1, dy = 0, shape = I.CHIP) {
  if (t < 0 || t > life || !s.left || !ok(p)) return;
  for (let i = 0; i < (s.low ? max(2, n >> 2) : n) && s.left; i++) {
    const j = seed + 13 * i,
      r = noise(j + 2),
      v = t / (life * (0.56 + 0.44 * r));
    if (v >= 1) continue;
    const a = (noise(j + 9) - 0.5) * 2 * cone,
      dx = sn(a),
      dz = cs(a);
    const speed = reach * (0.36 + 0.64 * noise(j + 5)),
      y = lift * (0.4 + 0.6 * noise(j + 4));
    const h = dy + v * (y - v * lift * 1.13),
      l = speed * v * (1.66 - 0.66 * v);
    if (p.y + h < 0) continue;
    const b = s.at(p, dx * l, h, dz * l),
      w = max(0, v - 0.142 * (1 - v));
    const m = speed * w * (1.66 - 0.66 * w),
      c = s.at(p, dx * m, dy + w * (y - w * lift * 1.13), dz * m);
    mark(s, b, c, color, (1.25 + 0.76 * r) * (1 - v * v), 0.033 + 0.033 * r, shape, 0.23, j);
  }
}
function dust(s, p, t, life, col, seed, reach, n) {
  if (!ok(p) || t < 0 || t >= life) return;
  const v = t / life,
    a = 1 - (1 - v) ** 3;
  for (let i = 0; i < s.count(n, 2) && s.left; i++) {
    const j = seed + i * 7,
      l = (0.31 + 0.69 * noise(j)) * reach,
      dx = sn(i * 2.4 + seed) * l,
      dz = cs(i * 2.4 + seed) * l;
    const y = 0.04 + 0.28 * bell(v) * noise(j + 2);
    mark(
      s,
      s.flat(p, dx * a, y, dz * a),
      s.flat(p, dx * a * 0.69, 0.055, dz * a * 0.69),
      col,
      (1 - v) * 0.91,
      0.078 + 0.085 * noise(j + 1),
      I.MIST,
      0.27,
      j
    );
  }
}
function vein(s, p, t, size, col, seed, ttl = 0.56, n = 4) {
  if (t < 0 || t > ttl || !ok(p)) return;
  const a = ease(t / (ttl * 0.27)),
    fade = 1 - ramp(t, ttl * 0.16, ttl);
  for (let i = 0; i < s.count(n, 2) && s.left; i++) {
    const j = i * 7 + seed,
      yaw = (noise(j + 5) - 0.5) * 4.3,
      l = (0.46 + 0.54 * noise(j)) * size;
    const x = sn(yaw) * l,
      z = cs(yaw) * l,
      k = s.flat(p, x * 0.4, 0.058, z * 0.4);
    mark(
      s,
      s.flat(p, x * 0.04, 0.05, z * 0.04),
      s.flat(p, x * 0.4 * min(1, a * 2.5), 0.054, z * 0.4 * min(1, a * 2.5)),
      col,
      1.34 * fade,
      0.065,
      I.EDGE,
      0.67,
      j
    );
    if (a > 0.4) {
      const q = (a - 0.4) * 1.66;
      mark(
        s,
        k,
        s.flat(p, x * (0.4 + 0.6 * q) - z * 0.13 * q, 0.059, z * (0.4 + 0.6 * q) + x * 0.13 * q),
        col,
        fade,
        0.048,
        I.THREAD,
        0.09,
        j
      );
    }
  }
}
function dropLeaf(s, p, t, seed, size = 0.093, col = I.JADE) {
  if (t < 0 || t > 1) return;
  const yaw = seed * 1.97 + t * 4.3;
  const a = s.off(p, sn(yaw) * size, size * 0.48 * cs(yaw * 1.6), cs(yaw) * size);
  mark(s, p, a, col, 1.26 * bell(t), size * 0.48, I.EDGE, 0.15, seed);
}
function flow(s, c, part, tone, life, hot, size, shape = I.EDGE, gap = 0.16) {
  const m = c.anchor(part);
  if (!c.n || !m || c.aborted || c.feint || c.exit > 0.075) return;
  let hot0 = hot,
    used = 0;
  for (let i = 0; i < min(c.n, 9) && s.left; i++) {
    const f = c.past[i],
      v = (s.now - f.at) / life;
    if (v >= 1 || f.strike !== c.i || f.move !== c.name) break;
    const a = c.anchor(part, i ? c.past[i - 1] : c.pose),
      b = c.anchor(part, f);
    const len = a.distanceToSquared(b);
    if (len > 6.76) break;
    if (len < 0.00044) continue;
    if (used++ >= (s.low ? 2 : 6)) break;
    mark(s, s.mix(a, b, gap), s.mix(a, b, 0.95), tone, hot0, size * (1 - 0.6 * v), shape, 0.55, 5 + i);
    hot0 = hot * (1 - v) ** 1.38;
  }
}
function lane(s, c, d, e, key, part) {
  const z = s.app.ink,
    tab = s.app.extra,
    id = s.id;
  const [h, l, shade] = z.tone;
  const kind = cueTable[key][0];
  if (kind === 'body' || kind === 'arts' || kind === 'cast') {
    if (part === tab.signatures) {
      if (edgeRelief.has(key)) firingEdge(s, c, key, h, l);
      if (kind === 'body') melee(s, c, d, e, key, h, l, shade);
      if (kind === 'arts') arts(s, c, d, e, key, h, l, shade);
      if (kind === 'cast') spell(s, c, d, e, key, h, l, shade);
      return true;
    }
    if (part === tab.flight) return flight(s, c, d, e, key, h, l, shade);
    if (part === tab.hits || part === tab.responses || part === tab.world) {
      s.fine = true;
      return false;
    }
  } else if (kind === 'forms') return formPaint(s, c, d, e, key, h, l, shade, part, tab);
  else return respond(s, c, d, e, key, h, l, shade, part, tab);
  return false;
}
function paintCue(app, s, t, f) {
  const k = contactKey(s, identify(s, app.course, s.d, app.sig), t);
  const before = s.cells;
  if (s.id === 'cinderwood' && t === app.extra.hits) {
    const z = app.ink;
    z.dimmer = z.uses(k)
      ? k === 'cinderwood-meteorRain'
        ? 0.34
        : k === 'cinderwood-phase3'
          ? 0.44
          : k === 'cinderwood-cataclysm'
            ? 0.51
            : k === 'cinderwood-flameWall'
              ? 0.65
              : 0
      : 0;
  }
  s.fine = false;
  const custom =
    k &&
    ((accents[k] && app.ink.uses(k) && accent(s, app.course, s.d, app.sig, k, t, app.extra)) ||
      lane(s, app.course, s.d, app.sig, k, t));
  if (!custom && f) f(s, app.course, s.d, app.sig);
  s.fine = false;
  if (k && s.cells > before) {
    app.ink.pulse += s.cells - before;
    if (custom) app.ink.stamp += s.cells - before;
  }
}

// Each stroke is tied to the limb history, never to an assumed sweep plane.

export {
  sn,
  cs,
  tempo,
  mark,
  star,
  shards,
  dust,
  vein,
  dropLeaf,
  flow,
  cueTable,
  namedCue,
  mag,
  pi,
  lane,
  makeBrush,
  paintCue,
};
