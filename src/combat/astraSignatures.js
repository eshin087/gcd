import { forms } from './astraForms.js';
import { stars } from './astraStars.js';
import { impact } from './astraImpact.js';
import { brush } from './astraBrush.js';
import { tempest } from './astraTempest.js';
import { FIRE_KIND } from '../render/firePalettes.js';

// A signature follows a live effect or a copied strike position. Never hold an
// event object (the duelists reuse it), or consume the simulation RNG.
const { steel, fire, void: energy } = FIRE_KIND;
const { PI, sin, cos, min, max } = Math;
const MOVE = {
  ash: 'emberFan',
  starless: 'voidPush',
  fox: 'foxPearl',
  grove: 'oneBreath',
  city: 'redGlare',
  veil: 'azureDraw',
  foundry: 'benediction',
  interchange: 'cannon',
  code: 'lesson',
  ring: 'rainingSuns',
  cinderwood: 'flameRing',
};
const EMPTY = [];
const LEAF = [0.64, 1.7, 0.38],
  BLUE = [0.42, 2.2, 5.1],
  MINT = [0.16, 3.5, 1.3];

class RoundFour {
  constructor(astra) {
    this.astra = astra;
    this.level = astra.game.level.id;
    this.move = MOVE[this.level];
    this.stats = { triggers: 0, frames: 0, heat: 0, glyphs: 0 };
    this.anchor = { x: 0, y: 0, z: 0 };
    this.start = -Infinity;
    this.beat = 0;
    astra.game.events.on('game:retry', () => {
      this.start = -Infinity;
      this.beat = 0;
    });
    // The cannon announces each round at launch. Its later flash travels
    // with the shot, so sample the firing hand at the earlier event.
    const cannon = this.level === 'interchange';
    astra.game.events.on(cannon ? 'combat:tell' : 'combat:flash', e => {
      if (!this.move || e?.attack !== this.move) return;
      const d = astra.game.dragon;
      if (!d?.position) return;
      this.stats.triggers++;
      this.beat = astra.clock - this.start > 1.1 ? 0 : this.beat + 1;
      this.start = astra.clock;
      this.dx = sin(d.yaw || 0);
      this.dz = cos(d.yaw || 0);
      const pos = cannon ? (d.h?.P?.fist?.[1] ?? d.position) : e;
      this.anchor.x = Number.isFinite(pos.x) ? pos.x : d.position.x;
      this.anchor.y = Number.isFinite(pos.y) ? pos.y : d.position.y + 1.2;
      this.anchor.z = Number.isFinite(pos.z) ? pos.z : d.position.z;
      if (this.level === 'fox') {
        this.landed = d.pearl?.landed;
        this.burstAt = null;
      }
      if (this.level === 'veil') {
        const knot = d.parts?.spells?.rec?.knot;
        if (knot && Number.isFinite(knot.x + knot.y + knot.z)) {
          this.anchor.x = knot.x;
          this.anchor.y = knot.y;
          this.anchor.z = knot.z;
        }
      }
    });
  }

  update() {
    const a = this.astra,
      d = a.game.dragon;
    const age = a.clock - this.start;
    if (!d || !this.move || age > (this.level === 'cinderwood' ? 3.2 : 1.45)) return;
    const fuel = a.fuel,
      bits = a.bits;
    // Same pools as contact and flight. Leave room for the original wake.
    this.limit = min(fuel, a.low ? 10 : 42);
    this.sparks = a.emit ? min(bits, a.low ? 1 : 6) : 0;
    if (this.limit <= 0) return;
    this.gain = a.quiet > 0 ? 0.32 : 1;
    switch (this.level) {
      case 'cinderwood':
        this.bank(d);
        break;
      case 'city':
        this.glare(a.beam);
        break;
      case 'fox':
        this.pearl(d, age);
        break;
      case 'ash':
      case 'ring':
      case 'starless':
        this.flight(d);
        break;
      default:
        this.stroke(age);
    }
    if (fuel !== a.fuel || bits !== a.bits) {
      this.stats.frames++;
      this.stats.heat += fuel - a.fuel;
      this.stats.glyphs += bits - a.bits;
    }
  }

  mark(x, y, z, size, hot, mat) {
    if (!this.limit || !(hot > 0.025)) return;
    this.limit--;
    this.astra.heat(x, max(0.06, y), z, size, hot * this.gain, mat);
  }

  dust(x, y, z, vx, vy, vz, glyph, color = this.astra.palette[1], g = -9) {
    if (!this.sparks || this.gain < 1) return;
    this.sparks--;
    this.astra.fleck(x, y, z, vx, vy, vz, color, glyph, 0.28, g);
  }

  flight(d) {
    const a = this.astra,
      ash = this.level === 'ash',
      rain = this.level === 'ring';
    const shots = (rain ? d.fx?.shots : d.fx?.crescents) ?? EMPTY;
    const n = a.low ? 2 : rain ? 5 : ash ? 6 : 17;
    for (const s of shots) {
      if (!this.limit) break;
      if (!s.alive || s.attack !== this.move || (rain ? s.phase !== 'fly' : s.done)) continue;
      const dx = s.dx,
        dz = s.dz;
      if (!Number.isFinite(dx + dz + s.age)) continue;
      for (let i = 0; i < n && this.limit; i++) {
        const u = i / n,
          h = 1 - u;
        for (let j = -1; j <= 1; j += 2) {
          let side, back, y;
          if (ash) {
            side = j * (0.82 + 0.4 * sin(u * PI));
            back = 0.1 + u * 1.27;
            y = 0.65 + u * (0.9 + 0.25 * sin(21 * s.age + j));
          } else if (rain) {
            side = j * (0.28 + u * 0.57);
            back = u * 0.57;
            y = s.y + 0.26 + u * (1.15 + 0.34 * sin(14 * s.age + j));
          } else {
            side = j * (0.24 + u * 1.29);
            back = 0.15 + 0.91 * u * u;
            y = 1.04 + 0.68 * sin(u * 4.6 + s.age * 9);
          }
          const x = s.x + dz * side - dx * back,
            z = s.z - dx * side - dz * back;
          this.mark(x, y, z, 0.26 + h * 0.21, 0.4 + h * 0.72, ash ? fire : energy);
          if (i === n - 1) this.dust(x, y, z, side * dz, 2, -side * dx, '/');
        }
      }
    }
  }

  bank(d) {
    for (const h of d.hazards?.list ?? EMPTY) {
      if (!h.alive || h.attack !== this.move || h.t < h.impact || h.f >= h.r1) continue;
      const time = h.t - h.impact;
      // Follow the measured front. The hot edge remains the game's own.
      const n = this.astra.low ? 5 : 10;
      for (let i = 0; i < n && this.limit; i++) {
        const b = (i * 2 * PI) / n + time * 0.18,
          dx = sin(b),
          dz = cos(b);
        const size = 0.8 + 0.52 * sin(13 * time + i * 3.7);
        const r = h.f - h.w * 0.38;
        const x = h.x + dx * r,
          z = h.z + dz * r;
        for (let j = 0; j < 3; j++) {
          this.mark(
            x - dx * j * 0.28,
            0.38 + j * size * 0.52,
            z - dz * j * 0.28,
            0.93 - j * 0.21,
            0.81 - j * 0.2,
            fire
          );
        }
        if (!(i % 2)) this.dust(x, size, z, -dx * 2, 3, -dz * 2, '*');
      }
    }
  }

  glare(b) {
    if (!b?.active) return;
    const x = b.x + b.dx,
      z = b.z + b.dz,
      y = b.y + b.dy;
    const len = Math.hypot(b.dx, b.dz);
    if (!(len > 0)) return;
    const n = this.astra.low ? 5 : 18;
    for (let i = 0; i < n; i++) {
      const u = i / n;
      for (let j = -1; j <= 1; j += 2) {
        const side = j * u * 1.78,
          X = x + (side * b.dz) / len,
          Z = z - (side * b.dx) / len;
        const Y = y + 1.3 * sin(u * 2.7);
        this.mark(X, Y, Z, 0.42, b.k * (1 - u), energy);
        if (i % 6 === 1) this.dust(X, Y, Z, side, 2, -side, '+', undefined, -19);
      }
    }
  }

  pearl(d, age) {
    // Hollow Moon is a palm drive. The shot pool belongs to the separate
    // volley. Read the same palm sample as FoxPearl.charge until impact.
    const a = this.astra,
      p = d.pearl,
      s = this.anchor;
    if (p?.kind !== 'drive' || p.attack !== this.move) return;
    if (p.charging) {
      if (!d._tipOk) return;
      s.x = p._v.x;
      s.y = p._v.y;
      s.z = p._v.z;
    } else if (this.burstAt === null) {
      if (p.landed === this.landed) return; // interrupted
      for (const q of a.strikes)
        if (q.kind === 'sigil' && q.life > 0) {
          s.x = q.x;
          s.y = q.y + 0.5;
          s.z = q.z;
          this.burstAt = a.clock;
          break;
        }
      if (this.burstAt === null) return;
    }
    const t = this.burstAt === null ? 0 : (a.clock - this.burstAt) / 0.34;
    if (t >= 1) return;
    const n = a.low ? 5 : 20,
      fade = 1 - t;
    const r = 0.67 + 0.76 * max(0, 1 - age * 3.4) + 1.55 * (1 - fade ** 3);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n,
        b = (u - 0.5) * (2.55 - t) + 1.6 * age;
      for (let j = -1; j <= 1; j += 2) {
        const x = cos(b) * j * r,
          y = sin(b) * j * r;
        const X = s.x + x * a.rx + y * a.ux,
          Y = s.y + y * a.uy,
          Z = s.z + x * a.rz + y * a.uz;
        this.mark(X, Y, Z, 0.34, 1.3 * sin(PI * u) * fade, energy);
        if (i % 8 === 1 && fade > 0.28) this.dust(X, Y, Z, x * a.rx * 2, 2 + y, x * a.rz * 2, '*', MINT);
      }
    }
  }

  stroke(age) {
    const a = this.astra,
      p = this.anchor,
      id = this.level;
    const press = id === 'interchange',
      pull = id === 'veil',
      code = id === 'code';
    const t = age / (press ? 0.25 : pull ? 0.46 : 0.56);
    if (t >= 1) return;
    const h = 1 - t,
      rise = 1 - h ** 3,
      count = a.low ? 9 : 39;
    for (let i = 0; i < count; i++) {
      const u = i / count,
        j = i % 2 ? -1 : 1;
      let side,
        forward,
        up,
        mat = steel,
        color,
        glyph = '/';
      if (pull) {
        const b = ((i % 3) * 2 * PI) / 3 + 2.9 * (u + t);
        const r = (0.4 + u * 2.2) * h;
        side = sin(b) * r;
        forward = cos(b) * r;
        up = h * sin(3 * b) * 0.76;
        mat = energy;
        color = BLUE;
      } else if (press) {
        side = j * (0.36 + u * (0.5 + rise * 1.34));
        forward = 0.18 - u * u * (0.34 + rise * 1.1);
        up = 0.16 + sin(PI * u) * 0.28 + (this.beat % 2 ? -1 : 1) * u * 0.62;
        mat = fire;
        glyph = '7';
      } else if (code) {
        side = j * (0.44 + (i % 5) * 0.17) * rise;
        forward = 0.44 + rise * 0.58;
        up = 1.25 * u - t * t * 1.8;
        color = MINT;
        glyph = i % 2 ? '1' : '0';
      } else if (id === 'foundry') {
        side = j * cos(u * 1.46) * (0.58 + rise * 0.91);
        forward = 0.44 + 0.56 * u;
        up = sin(u * 1.46) * (1.2 + 0.46 * (this.beat % 3)) * rise;
        mat = fire;
        glyph = '+';
      } else {
        side = j * (0.15 + rise * 0.56 * sin(u * PI));
        forward = u * 4.1 * rise;
        up = 0.16 * j - 0.44 * u;
        color = LEAF;
      }
      const x = p.x + side * this.dz + forward * this.dx,
        z = p.z - side * this.dx + forward * this.dz;
      const y = p.y + up;
      this.mark(x, y, z, code ? 0.24 : press ? 0.39 : 0.32, h * (0.45 + sin(PI * u) * 0.77), mat);
      if (i % 7 === 0) this.dust(x, y, z, j * this.dz * 2, code ? -2 : 1.8, -j * this.dx * 2, glyph, color);
    }
  }
}

// Release families are explicitly keyed so a future move cannot accidentally
// opt into an unrelated strike. 0 edge, 1 thrust, 2 fall, 3 turn, 4 cast,
// 5 rush, 6 ground crest, 7 kick. Unlisted moves retain the previous pass.
const FORM = {
  ash: {
    plumThrust: 1,
    fallingAsh: 2,
    fallingStar: 2,
    piercingAsh: 1,
    ashRain: 6,
    swallow: 6,
    crane: 0,
    hesitate: 0,
    lotus: 0,
    windStep: 5,
    severingWind: 6,
    twinEmbers: 0,
    glideKick: 7,
    leapSpin: 5,
    mirrorFeint: 0,
    chaseRain: 5,
    windSpin: 6,
    partingWind: 6,
    pillarFall: 2,
    lanternKick: 7,
    bellToll: 4,
    swallowReturn: 6,
    flagKick: 7,
    flagVolley: 4,
    flagFan: 4,
    streakFlurry: 0,
    riposte: 0,
    needles: 1,
    petals: 0,
    emberWhirl: 3,
    heavenFall: 2,
    burningCross: 1,
    zigzag: 0,
    leapingString: 5,
    kickBrand: 7,
    ashString: 6,
    ashFlurry: 0,
    qiStorm: 6,
    ghostDash: 5,
    flitLotus: 5,
    needleDart: 1,
    wristFlick: 1,
  },
  starless: {
    litany: 0,
    cadence: 0,
    dirge: 0,
    lunge: 1,
    skyfall: 6,
    reap: 0,
    voidBolt: 4,
    grasp: 0,
    grip: 1,
    severance: 0,
    meridian: 0,
    nightfall: 2,
    riposte: 0,
    veiledHand: 1,
    voidVerse: 0,
    drawnIn: 1,
    pushOpening: 1,
    crushingVerse: 5,
    hollowStep: 5,
    tempest: 3,
    gale: 6,
    pinwheel: 7,
    scissor: 0,
    glaive: 0,
    reap2: 0,
    riposte2: 0,
    wheelingBlade: 7,
    wingedPursuit: 5,
    crossedTides: 6,
    twinCartwheel: 7,
    cyclone: 3,
    mill: 3,
    starfall: 2,
    debris: 6,
    voidHurl: 2,
    glassRain: 6,
    plateRupture: 6,
    plateHalo: 6,
    undertow: 0,
    rift: 0,
    parting: 0,
    riposte3: 0,
    walkingMountain: 2,
    stoneWheel: 7,
    starHand: 4,
    grindingWheel: 7,
    judgment: 2,
    eclipse: 6,
    rend: 0,
    chain: 0,
    tide: 6,
    storm: 6,
    star: 4,
    riposte4: 0,
    voidWaltz: 3,
    thunderVerse: 0,
    hollowCrown: 4,
    redEclipse: 6,
    starlessNight: 4,
    streakFlurry: 0,
    streakFlurry2: 0,
    streakFlurry3: 0,
    streakFlurry4: 0,
    emberRise: 0,
    vigilFall: 2,
  },
  fox: {
    foxBite: 1,
    snapJab: 1,
    snapKnee: 7,
    brushstrokes: 5,
    moonLadder: 0,
    sweepingBrush: 5,
    changingPlaces: 0,
    twinFall: 2,
    riposte: 0,
    streakFlurry: 0,
    relay: 0,
    buryingLeaves: 0,
    foxRing: 6,
    allAtOnce: 0,
    kiteString: 6,
    twinPearl: 4,
    pearlRain: 6,
    burningBrush: 5,
    foxPounce: 5,
    greatPearl: 4,
    foxVerdict: 2,
    tripoJab: 1,
    tripoWeave: 0,
    tripoHigh: 0,
    tripoSpin: 3,
  },
  grove: {
    knock: 1,
    snapKnock: 1,
    lintel: 0,
    refusals: 0,
    refusals2: 0,
    reedCutter: 0,
    shutDoor: 0,
    fordSteps: 5,
    tapStone: 1,
    answer: 0,
    lightless: 0,
    leaves: 0,
    moonRise: 0,
    thousandLi: 0,
    refusalDraw: 0,
    falseSettle: 0,
    returning: 3,
    answerDraw: 0,
    threeAutumns: 0,
    lateRain: 6,
  },
  city: {
    meetAndGreet: 0,
    backhand: 1,
    smile: 0,
    stare: 4,
    flyBy: 5,
    curbside: 0,
    flick: 1,
    tap: 1,
    riposte: 0,
    streakFlurry: 0,
    flyBy2: 5,
    throughTower: 5,
    blink: 5,
    applause: 6,
    seeTheWorld: 0,
    scorchedAvenue: 4,
    meteor: 2,
    flyBy3: 5,
    fallingSky: 6,
    monument: 0,
    crossedGlare: 4,
    clipJab: 1,
    clipHook: 0,
    clipCross: 1,
    clipSideKick: 7,
    clipSpinKick: 7,
  },
  veil: {
    flick: 1,
    kneeShove: 7,
    behindYou: 5,
    threeCount: 0,
    axeHeel: 7,
    lazyStep: 5,
    longStep: 5,
    palm: 1,
    notEvenClose: 0,
    tooSlow: 0,
    darkSpark: 4,
    fourSides: 0,
    passThrough: 5,
    risePlant: 2,
    stomp: 2,
    twoHands: 1,
    feintPalm: 1,
    everywhere: 0,
    fiveSides: 0,
    doubleSpark: 4,
    azureYank: 4,
    crimsonCast: 4,
    crimsonPalm: 4,
    wreckingKnot: 4,
    violetNull: 4,
    lastNull: 4,
    curbPull: 0,
    bringDown: 6,
    theOrbit: 0,
    roadItself: 0,
    overhead: 0,
    castOff: 0,
  },
  foundry: {
    genuflect: 0,
    layHands: 1,
    longWalk: 0,
    rebuke: 0,
    litany: 0,
    interdict: 0,
    castOut: 0,
    penance: 0,
    lauds: 0,
    anathema: 0,
    sanctus: 0,
    scourge: 0,
    requiem: 0,
    votiveFist: 1,
    rosary: 0,
    descent: 2,
    censerWheel: 7,
    thurible: 0,
    vespers: 0,
    lastRite: 0,
    pentecost: 0,
    aspergill: 0,
    vigil: 2,
    absolution: 0,
    triptych: 0,
    choir: 4,
    passingBell: 5,
    kyrie: 0,
    verdict: 2,
    revelation: 6,
    offertory: 0,
    relic: 0,
    diesIrae: 0,
  },
  interchange: {
    haymaker: 0,
    combo: 0,
    stomp: 2,
    tJab: 1,
    tOverhand: 1,
    tString: 6,
    tWheel: 7,
    tAxe: 7,
    missiles: 4,
    charge: 5,
    convoy: 5,
    barrage: 4,
    salvo: 4,
    dive: 2,
    wheelie: 7,
    cruise: 5,
    drift: 5,
  },
  code: {
    stairKick: 7,
    closeIron: 5,
    thousandHands: 1,
    idleHand: 1,
    threeOnAir: 0,
    skyTurns: 6,
    craneWater: 0,
    moonOver: 0,
    oneRoof: 0,
    hundredHands: 1,
    longLesson: 1,
    stormStep: 5,
    brushOff: 5,
    lowWind: 6,
    wallStep: 5,
    stillHand: 1,
    snapHands: 1,
    quickFoot: 7,
    answer: 0,
    answer2: 0,
    answer3: 0,
    streakHands: 1,
    streakHands2: 1,
    streakHands3: 1,
  },
  ring: {
    gates: 3,
    hundred: 0,
    tiger: 1,
    ironMountain: 2,
    meteorStep: 5,
    cometHeel: 7,
    piercingPalm: 1,
    splitFist: 1,
    goldenGates: 3,
    vanishStep: 5,
    auraBurst: 0,
    sunbreaker: 2,
    skyHammer: 6,
    stormWaltz: 6,
    thousand: 0,
    heavenEarth: 0,
    mirage: 0,
    heavenfall: 2,
    signStep: 5,
    threeSigns: 0,
    stillWater: 0,
    goldenMirror: 0,
    thunderMirror: 0,
    riposte: 0,
    riposte2: 0,
    riposte3: 0,
    riposteKnee: 7,
    riposteVanish: 5,
    riposteBolt: 4,
    snapJab: 1,
    snapHook: 1,
    streakFlurry: 0,
    streakFlurry2: 0,
    streakFlurry3: 0,
    blastDance: 3,
    goldenRain: 6,
    sunWheel: 7,
    skyVolley: 6,
    thunderGates: 3,
    lance: 4,
    stormCage: 6,
    skyLantern: 6,
    risingTide: 6,
    tideSweep: 6,
    twinTide: 6,
    heavenTide: 6,
    thousandTide: 6,
    tileKick: 7,
    ringBreaker: 6,
    stoneStorm: 6,
    clipJab: 1,
    clipHook: 0,
    clipCross: 1,
    clipSideKick: 7,
    clipSpinKick: 7,
  },
  cinderwood: {
    bite: 1,
    swipe: 0,
    clawCombo: 0,
    rendingFlurry: 0,
    hesitantMaw: 1,
    wingBuffet: 0,
    tailLash: 0,
    pounce: 5,
    frenzy: 0,
    tail: 0,
    charge: 5,
    leap: 5,
    roar: 6,
    stormFlurry: 6,
    cinderFlurry: 0,
    blackMaw: 1,
    wingRend: 0,
    pivotLash: 0,
    rearGuard: 0,
    skyHammer: 6,
    furnaceMaw: 1,
    cinderRake: 0,
    cataclysm: 0,
    snapSwipe: 1,
    skyStrafe: 6,
    diveBomb: 2,
    hoverBarrage: 4,
    skyHunt: 6,
    skyFurnace: 6,
    skyCataclysm: 6,
    meteorRain: 6,
    eruptions: 6,
    flameWall: 6,
    nova: 6,
    emberStorm: 6,
    fanVolley: 4,
    cinderSpit: 4,
    emberRain: 6,
    fireWheel: 7,
    fireLanes: 6,
    hurl: 2,
    tailBat: 0,
    fireBrand: 6,
    drakelings: 4,
    wisps: 4,
    fireSerpent: 4,
    firestorm: 6,
  },
};
const SPARK_RED = [5.8, 0.12, 0.3];
const HOT_GOLD = [7.8, 3.7, 0.68];
const SOOT = [0.018, 0.045, 0.035],
  SILVER = [3.8, 4.9, 5.5];
const finite = Number.isFinite;

export class AstraSignatures extends RoundFour {
  constructor(astra) {
    super(astra);
    this.next = astra.revision >= 6;
    if (!this.next) return;
    if (astra.revision >= 8 && (this.level === 'ash' || this.level === 'grove' || this.level === 'ring')) {
      this.edgeHistory = Array.from({ length: 12 }, () => ({}));
      this.edgeHead = 0;
    }
    if (astra.revision >= 8 && this.level === 'code') {
      this.handTrail = Array.from({ length: 8 }, () => ({ x: 0, y: 0, z: 0, t: 0 }));
    }
    this.forms = FORM[this.level];
    if (this.astra.revision >= 7 && this.level === 'city') this.stats.carFrames = 0;
    if (this.astra.revision >= 7 && this.level === 'interchange') {
      this.impact = { time: -Infinity, x: 0, y: 0, z: 0 };
      this.stats.cannonHits = 0;
    }
    this.cut = { x: 0, y: 0, z: 0 };
    this.trail = { x: 0, y: 0, z: 0 };
    this.resetNext();
    const bus = astra.game.events;
    bus.on('game:retry', () => this.resetNext());
    // These two attacks can miss the hero entirely. Arm only on their own
    // tell, then wait for the actual released crescents or the press front.
    this.tracked = this.level === 'starless' ? 'parting' : this.level === 'foundry' ? 'diesIrae' : null;
    if (this.tracked)
      bus.on('combat:tell', e => {
        if (e?.attack === this.tracked) this.watchUntil = astra.clock + 4;
      });
    bus.on('combat:flash', e => {
      const m = e?.attack;
      if (this.tracked && m === this.tracked) return;
      if (m === this.move) {
        this.releaseAt = -Infinity;
        this.openAt = astra.clock;
        this.ready = false;
        this.wait = 0.23;
        const a = astra.game.dragon?.brain?.act;
        if (a?.name === m)
          for (const b of a.beats ?? EMPTY) {
            if (!b.feint && b.impact >= a.t - 0.015) {
              this.livePart = b.def?.part;
              this.wait = max(0, min(0.55, b.impact - a.t));
              break;
            }
          }
      } else if (astra.revision >= 10 && this.level === 'ring' && m === 'heavenEarth') {
        // The ground beat in the middle of this string only emits a flash.
        this.queue(m, e, 0.18);
      } else if (astra.revision >= 10 && this.level === 'starless' && (m === 'crossedTides' || m === 'pinwheel')) {
        // A pair of crescents announces itself on the same tick.
        if (this.fired !== m || astra.clock > this.releaseAt + 0.15) this.queue(m, e, 0);
      } else if (this.forms?.[m] !== undefined && this.fired !== m) {
        this.queue(m, e, 0.18);
      }
    });
    // A flame ring is cast before its travel cue for distant targets.
    if (this.level === 'cinderwood')
      bus.on('dragon:spell', e => {
        if (e?.name === 'flameRing') this.start = astra.clock;
      });
  }

  resetNext() {
    this.inkStamp = this.redStamp = this.slapAt = -Infinity;
    if (this.impact) this.impact.time = -Infinity;
    this.strokeStart = -Infinity;
    this.watchUntil = -Infinity;
    this.following = false;
    this.fired = null;
    this.edgeN = 0;
    this.releaseAt = this.openAt = -Infinity;
    this.ready = false;
    this.wait = 0.23;
  }

  muzzle(p, aim) {
    if (!this.next || !finite(p.x + p.y + p.z + aim.x + aim.y + aim.z)) return;
    this.anchor.x = p.x;
    this.anchor.y = p.y;
    this.anchor.z = p.z;
    this.dx = aim.x;
    this.dz = aim.z;
    this.dy = aim.y;
    this.start = this.astra.clock;
    this.releaseAt = -Infinity;
  }

  release(e) {
    if (!this.next) return false;
    const m = e?.name;
    if (this.tracked && m === this.tracked) {
      this.watchUntil = this.astra.clock + 4;
      return true;
    }
    if (m === this.move) {
      if (this.level === 'ash' || this.level === 'ring' || this.level === 'veil') return false;
      if (this.level === 'starless') this.start = this.astra.clock;
      return true;
    }
    if (!Number.isInteger(this.forms?.[m])) return false;
    this.queue(m, e, min(0.18, max(0, e.impactIn || 0)));
    return true;
  }

  queue(m, e, wait) {
    const a = this.astra,
      d = a.game.dragon;
    if (!d?.position) return;
    // The flash and sound lead these three releases. Their exact positions
    // are available only when the spell launches or the punch extends.
    if (a.revision >= 8 && (m === 'voidBolt' || m === 'pearlRain' || m === 'darkSpark')) return;
    // The pounce announces takeoff well before its first flash. Wait for the landing beat.
    if (
      m === 'pounce' &&
      a.revision >= 10 &&
      this.level === 'cinderwood' &&
      d.brain?.action?.beats?.[0]?.flashed === false
    )
      return;
    const p = this.cut,
      pt = d.rig?.pt;
    let part;
    if (this.level === 'cinderwood') {
      part = /tail|lash/i.test(m) ? pt?.tail?.at?.(-1) : /swipe|claw|rake/i.test(m) ? pt?.arms?.[0]?.toe : pt?.mouth;
    }
    const contact = part ?? e;
    p.x = finite(contact.x) ? contact.x : d.position.x;
    p.z = finite(contact.z) ? contact.z : d.position.z;
    p.y = finite(contact.y) ? contact.y : d.position.y + (this.forms[m] === 7 ? 0.56 : 1.22);
    this.fired = m;
    this.form = this.forms[m];
    this.right = sin(d.yaw || 0);
    this.forward = cos(d.yaw || 0);
    this.sign = ++this.stats.triggers % 2 ? 1 : -1;
    this.releaseAt = a.clock + wait;
    this.heading = d.yaw || 0;
  }

  update() {
    if (!this.next) return super.update();
    const a = this.astra,
      d = a.game.dragon;
    if (!d) return;
    const age = a.clock - this.start,
      elapsed = a.clock - this.releaseAt;
    const id = this.level;
    // The bike starts its tell while folding. Its moving trail lasts through the skid.
    const skidding = this.fired === 'wheelie' && a.revision >= 10 && id === 'interchange' && d.move?.name === 'wheelie';
    if (
      elapsed > 0.48 &&
      !skidding &&
      !(
        this.fired === 'pearlRain' &&
        a.revision >= 8 &&
        d.pearl?.attack === 'pearlRain' &&
        d.pearl.flying &&
        (a.revision >= 9 || !d.pearl.flashed)
      )
    )
      this.fired = null;
    if (!this.fired && (id === 'ash' || id === 'ring' || id === 'veil')) return super.update();
    const beam = id === 'city' && a.beam?.active;
    const watch = a.clock < this.watchUntil;
    if (!watch && !beam && !this.fired && age > (id === 'cinderwood' ? 3.2 : 1.45)) return;
    const fuel = a.fuel,
      bits = a.bits;
    this.limit = min(fuel, a.low ? 10 : 42);
    this.sparks = a.emit ? min(bits, a.low ? 1 : 6) : 0;
    if (!this.limit) return;
    this.gain = a.quiet > 0 ? 0.32 : 1;
    if (beam) this.laser(a.beam);
    else if (this.fired) {
      if (elapsed >= 0) this.family(elapsed);
    } else if (id === 'cinderwood') this.ignition(d);
    else if (id === 'starless') this.pressure(d);
    else if (id === 'fox') {
      if (!d.pearl?.charging) this.pearl(d, age);
    } else if (id === 'interchange') this.vent(age);
    else if (id === 'grove') this.blade(d, age - this.wait);
    else if (id === 'foundry') this.censer(age - this.wait);
    else if (id === 'code') this.lesson(d, age - this.wait);
    if (watch && this.limit > 0) {
      const live = id === 'starless' ? this.parting(d) : this.pressFront(d);
      if (live && !this.following) this.stats.triggers++;
      if (!live && this.following) this.watchUntil = -Infinity;
      this.following = live;
    }
    if (fuel !== a.fuel || bits !== a.bits) {
      this.stats.frames++;
      this.stats.heat += fuel - a.fuel;
      this.stats.glyphs += bits - a.bits;
    }
  }

  parting(d) {
    let live = false;
    const n = this.astra.low ? 3 : 11;
    for (const s of d.fx?.crescents ?? EMPTY) {
      if (!s.alive || s.done || s.attack !== 'parting') continue;
      live = true;
      // A hooked silver tip sweeps back into each blade's violet trail.
      const sign = s.dx * cos(d.yaw) - s.dz * sin(d.yaw) < 0 ? -1 : 1;
      for (let i = 0; i < n && this.limit; i++) {
        const u = i / n,
          curl = sin(2.15 * u);
        const side = sign * (0.22 + 0.78 * curl),
          back = u * u * 1.14;
        const x = s.x + side * s.dz - back * s.dx,
          z = s.z - side * s.dx - back * s.dz;
        const y = 0.74 + 0.46 * curl + 0.18 * u * sin(12 * s.age);
        this.mark(x, y, z, 0.34 - 0.13 * u, 0.98 - 0.59 * u, i < 2 ? steel : energy);
        if (i === n - 1) this.dust(x, y, z, -2 * s.dx, 1.8, -2 * s.dz, '/', SILVER);
      }
    }
    return live;
  }

  pressFront(d) {
    const f = d.parts?.terrain?.front;
    if (!f?.live || f.quiet || f.wait > 0 || !(f.R > 0)) return false;
    const p = this.astra.game.player?.position ?? d.position;
    const axis = Math.atan2(p.x - f.x, p.z - f.z);
    const n = this.astra.low ? 5 : 15;
    // Keep the original front clear. Low amber seams ride the plates behind it.
    const span = min(1.2, 5.7 / f.R);
    for (let i = 0; i < n; i++) {
      const u = (2 * i) / (n - 1) - 1,
        b = axis + u * span;
      const dx = sin(b),
        dz = cos(b),
        r = f.R - 0.44;
      const x = f.x + r * dx,
        z = f.z + r * dz;
      const h = 0.42 + 0.24 * sin(i * 5.31 + f.t * 21);
      this.mark(x, 0.19, z, 0.58, 0.59 + h * 0.5, fire);
      this.mark(x - dx * 0.33, h, z - dz * 0.33, 0.32, 0.52 * h, fire);
      if (i % 4 === 2) this.dust(x, 0.17, z, dx * 2.4, 2.6 + h, dz * 2.4, '-', undefined, -17);
    }
    return true;
  }

  // A moving split front with a hollow middle. Both hooks share the game's
  // crescent tangent and half width, including a turned or deflected wave.
  pressure(d) {
    const n = this.astra.low ? 5 : 21;
    for (const s of d.fx?.crescents ?? EMPTY) {
      if (!s.alive || s.done || s.attack !== 'voidPush') continue;
      for (let i = 0; i < n; i++) {
        const u = i / n,
          w = sin(PI * u);
        for (let j = -1; j <= 1; j += 2) {
          const side = j * (s.half ?? 2.4) * (0.11 + 0.89 * sin(u * 2.05));
          const back = 0.12 + 1.95 * u ** 3;
          const x = s.x + s.dz * side - s.dx * back,
            z = s.z - s.dx * side - s.dz * back;
          const y = 0.22 + w * (1.2 + 0.49 * j) + 0.35 * u * sin(s.age * 19 + 9 * u);
          this.mark(x, y, z, 0.62 - 0.32 * u, 0.68 + 0.56 * w, i % 7 === 4 ? steel : energy);
          if (i % 7 === 3) this.dust(x, y, z, -4 * s.dx + side * s.dz, 3, -4 * s.dz - side * s.dx, '/', SILVER);
        }
      }
    }
  }

  // The beam already ends at the first blocking collider. Sample its actual
  // end each frame, including frames between world damage ticks.
  carSparks() {
    const a = this.astra,
      hit = a.game.dragon?.glare?.B;
    if (
      !hit?.on ||
      hit.phase !== 'lit' ||
      hit.attack !== 'redGlare' ||
      hit.coverPiece?.kind !== 'car' ||
      !finite(hit.ex + hit.ey + hit.ez)
    )
      return false;
    const x = hit.ex,
      y = hit.ey,
      z = hit.ez;
    const side = hit.w0 < 0 ? -1 : 1;
    const n = a.low ? 1 : 3,
      branches = a.low ? 2 : 4;
    const pulse = 0.5 + 0.5 * sin(a.clock * 81);
    const gain = this.gain;
    this.gain = 1;
    this.stats.carFrames++;
    this.mark(x, y, z, 0.62 + pulse * 0.23, 1.86, steel);
    for (let j = 0; j < branches; j++) {
      // Sparks are sheared back along the sweep, clear of the incoming line.
      const spread = (j === 1 ? side : -side) * (0.32 + 0.21 * j + 0.29 * sin(j * 9.1 + hit.t * 49));
      const up = 0.49 + 0.68 * (0.5 + 0.5 * sin(hit.t * 59 + j * 3.7));
      const dx = hit.dz * spread - hit.dx * 0.41,
        dz = -hit.dx * spread - hit.dz * 0.41;
      for (let i = 1; i <= n; i++) {
        const u = i / n;
        this.mark(x + dx * u, y + up * u, z + dz * u, 0.42 - 0.18 * u, 1.4 - 0.64 * u, i === 1 ? steel : fire);
      }
      this.dust(x, y, z, dx * 8, up * 7.2, dz * 8, spread < 0 ? '/' : '-', j & 1 ? HOT_GOLD : SILVER, -32);
    }
    this.gain = gain;
    return true;
  }

  cannonContact(x, y, z) {
    if (!this.impact || !finite(x + y + z)) return;
    const q = this.impact;
    q.x = x;
    q.y = y;
    q.z = z;
    q.time = this.astra.clock;
    this.stats.cannonHits++;
  }

  // Every streak is a short, rigid sample of one live shot, using exactly the
  // same start and end as its travelling cue. Draw the leading edge of every
  // round before spending any remaining budget on tails, pressure and sparks.
  copperSalvo(age) {
    const a = this.astra,
      d = a.game.dragon,
      flying = d.fx?.flying ?? EMPTY;
    const hit = this.impact,
      impact = (a.clock - hit.time) / 0.19;
    const rig = d.h?.cannonVisual,
      gain = this.gain;
    this.gain = 1;
    const rounds = min(flying.length, 8);
    const trail = a.low ? 2 : min(8, Math.floor(26 / max(1, rounds)));
    for (let i = 0; i < trail && this.limit; i++) {
      for (let j = 0; j < rounds && this.limit; j++) {
        const s = flying[j];
        if (s.kind !== 'bullet' || !(s.T > 0) || s.visualX === undefined) continue;
        const u = min(1, s.t / s.T) - ((0.092 / s.T) * i) / (trail - 1);
        if (u < 0) continue;
        const x = s.visualX + (s.bx - s.visualX) * u;
        const y = s.visualY + (s.by - s.visualY) * u;
        const z = s.visualZ + (s.bz - s.visualZ) * u;
        const w = 1 - i / trail;
        this.mark(x, y, z, i ? 0.245 + 0.11 * w : 0.48, i ? 0.45 + 0.71 * w : 2.05, steel);
      }
    }

    // A bright bore, a short tongue on its axis and two backward vents.
    if (rig?.active && age < 0.126 && this.limit) {
      const tip = rig.tip,
        v = rig.axis,
        h = 1 - age / 0.126;
      const n = a.low ? 1 : 4;
      for (let i = 0; i < n; i++) {
        const u = i / n,
          r = u * (0.43 + 0.91 * h);
        this.mark(
          tip.x + v.x * r,
          tip.y + v.y * r,
          tip.z + v.z * r,
          (0.81 + 0.26 * h) * (1 - 0.7 * u),
          (2.25 - 0.93 * u) * h,
          i ? fire : steel
        );
      }
      if (!a.low)
        for (let side = -1; side <= 1; side += 2) {
          for (let i = 1; i <= 4; i++) {
            const u = i / 4,
              s = side * (0.08 + u * (0.56 + h * 0.48)),
              r = 0.27 - u * u * 0.62;
            const x = tip.x + v.x * r + v.z * s,
              y = tip.y + v.y * r + 0.17 * u,
              z = tip.z + v.z * r - v.x * s;
            this.mark(x, y, z, 0.6 - 0.25 * u, (1.81 - 0.79 * u) * h, fire);
            if (i === 4 && h > 0.48) this.dust(x, y, z, v.z * s * 4, 1.38, -v.x * s * 4, '/', HOT_GOLD, -14);
          }
        }
    }
    if (impact < 1 && this.limit) {
      const h = 1 - impact,
        k = 1 - h * h * h;
      this.mark(hit.x, hit.y, hit.z, 0.34 + h * 0.51, 1.72 * h, steel);
      // Keep the descending centre open so the following round stays distinct.
      const n = a.low ? 2 : 6;
      for (let i = 0; i < n && this.limit; i++) {
        const side = i % 2 ? 1 : -1,
          up = 0.33 + (i >> 1) * 0.41;
        const r = side * (0.39 + (i >> 1) * 0.28);
        const x = hit.x + a.rx * r * k,
          y = hit.y + up * k,
          z = hit.z + a.rz * r * k;
        this.mark(x, y, z, 0.3 + 0.12 * h, 1.52 * h, i < 2 ? steel : fire);
        if (impact < 0.25) this.dust(x, y, z, a.rx * r * 5, up * 4.5, a.rz * r * 5, i % 3 ? '/' : '*', HOT_GOLD, -23);
      }
    }
    this.gain = gain;
  }

  // No fade to zero before contact. The red warning still fires on the
  // middle pearl. Shorten the wakes for that cue and keep all three heads.
  trackedRain(pearl) {
    if (!pearl?.flying || pearl.quiet || pearl.attack !== 'pearlRain') return;
    const a = this.astra,
      gain = this.gain,
      cue = pearl.flashed;
    this.gain = 1;
    for (let j = 0; j < pearl.n && this.limit; j++) {
      const s = pearl.shots[j];
      if (s.live) this.mark(s.x, s.y, s.z, cue ? 0.61 : 0.72, 1.96, steel);
    }
    const n = a.low ? 2 : 13;
    for (let j = 0; j < pearl.n && this.limit; j++) {
      const s = pearl.shots[j];
      if (!s.live || !(s.T > 0)) continue;
      const f = min(1, s.t / s.T),
        dx = s.tx - s.x0,
        dz = s.tz - s.z0;
      const tail = min(f, (cue ? 1.62 : 2.44) / max(0.1, Math.hypot(dx, dz)));
      const dir = j - (pearl.n - 1) * 0.5;
      for (let i = 0; i < n && this.limit; i++) {
        const u = i / n,
          w = 1 - u,
          v = f - tail * u;
        const sway = sin(PI * u) * (cue ? 0.09 : 0.24);
        const a0 = 4.6 * u + 5.6 * f + dir,
          side = sway * (dir + cos(a0));
        const x = s.x0 + v * dx + a.rx * side,
          z = s.z0 + v * dz + a.rz * side;
        const y = s.y0 * (1 - v) + v * 0.9 + 2.2 * v * (1 - v) + sway * (1.1 + sin(a0));
        this.mark(x, y, z, (cue ? 0.23 : 0.27) + 0.31 * w, (cue ? 1.21 : 1.62) * w + 0.11, energy);
        if (i === 6 && !cue) this.dust(x, y, z, -dx * 0.07, 0.46, -dz * 0.07, ',', MINT, -3);
      }
    }
    this.gain = gain;
  }

  // Dark Spark breaks at the loaded knuckles. The sparks separate from a
  // black centre, then die from the inside out as the fist recoils.
  darkPulse(age) {
    const a = this.astra,
      p = this.cut,
      t = age / 0.385;
    if (t >= 1) return;
    const h = 1 - t,
      lift = 1 - h ** 4,
      size = 0.32 + 0.87 * lift;
    this.mark(p.x, p.y, p.z, 0.54 * h + 0.19, 2.24 * h, steel);
    // A foreshortened, broken crimson flash in the punch plane. Keep the
    // warm sparks ragged, with a single staccato white glint on the rim.
    const branches = a.low ? 5 : 9,
      steps = a.low ? 1 : 4;
    for (let j = 0; j < branches && this.limit; j++) {
      const angle = (j * 2 * PI) / branches + 0.24 + sin(j * 19) * 0.14;
      const reach = size * (0.79 + 0.29 * sin(3.73 * j + 1));
      const side = cos(angle),
        up = sin(angle);
      for (let i = 0; i < steps && this.limit; i++) {
        const u = (i + 1) / steps;
        const r = (1 - (1 - u) * h) * reach,
          front = 0.42 * lift * u;
        const kink = i === 1 ? 0.12 : 0;
        const x = p.x + a.rx * (side * r + up * kink) + this.right * front;
        const y = p.y + up * r - side * kink;
        const z = p.z + a.rz * (side * r + up * kink) + this.forward * front;
        this.mark(x, y, z, 0.23 + 0.26 * h - 0.09 * u, (1.46 + 0.34 * u) * h, j % 4 === 1 && i === 2 ? steel : fire);
        if (i === steps - 1 && t < 0.28)
          this.dust(x, y, z, a.rx * side * 3, up * 3, a.rz * side * 3, j % 2 ? '*' : '/', SPARK_RED, -8);
      }
    }
    if (!a.low && t > 0.09) this.mark(p.x, p.y, p.z, 0.28 + 0.52 * h, 1.1 * h, FIRE_KIND.smoke);
  }

  // Each blow leaves vertical packets of falling script where the hand or
  // foot actually passed. On the last palm the columns divide around gcd.
  scriptLesson(t, beat) {
    const a = this.astra,
      trail = this.handTrail,
      p = this.anchor,
      palm = beat === 4;
    const limit = palm ? 0.68 : 0.31,
      elapsed = max(0, t);
    const load = min(1, (t + 0.2) * 7),
      fade = load * (1 - elapsed / limit);
    const split = 1 - (1 - min(1, elapsed / 0.24)) ** 3;
    const root = a.game.player.position,
      columns = a.low ? 4 : palm ? 8 : 6;
    const pitch = max(0.224, min(0.275, a.size * 1.22));
    // One small flash on the striking joint. Nothing travels through gcd.
    if (t < 0.09) this.mark(p.x, p.y, p.z, 0.48, fade * 1.8, steel);
    const direction = beat === 0 || beat === 3 ? 1 : -1;
    for (let i = 0; i < columns && this.limit; i++) {
      const u = i / (columns - 1);
      const j = Math.round(u * (this.samples - 1));
      const q = trail[(this.head - j + trail.length) % trail.length];
      const rank = (i >> 1) / (columns / 2 - 1);
      const offset = palm
        ? (i % 2 ? -1 : 1) * (0.23 + 0.38 * split + rank * (0.55 + 0.79 * split))
        : direction * (0.23 - u) * (beat === 3 ? 1.66 : 1.24);
      const x = (palm ? p.x : q.x) + a.rx * offset;
      const z = (palm ? p.z : q.z) + a.rz * offset;
      // Offset each column's phase and rate independently. Head cells are
      // bright and the preceding digits decay to dark emerald.
      const seed = i * 17 + 31 * beat,
        cycle = 0.5 + 0.5 * sin(seed * 0.87);
      const fall = (t + 0.2) * (5 + cycle * 3) + cycle * 5;
      const step = Math.floor(fall),
        drop = (fall - step) * pitch;
      const y =
        (palm ? p.y : q.y) +
        (palm ? 0.97 : 0.51) * cycle -
        drop -
        (palm ? 2.36 : 2.15) * elapsed +
        (palm ? 0.28 * split : 0);
      const lateral = (x - root.x) * a.rx + (z - root.z) * a.rz;
      const vertical = (x - root.x) * a.ux + (y - root.y - 0.91) * a.uy + (z - root.z) * a.uz;
      const clear = min(1, 0.18 + 1.63 * lateral * lateral + 0.53 * vertical * vertical);
      const strength = fade * clear * (palm ? 1.18 : 1.23 - 0.42 * u);
      const rows = a.low ? 2 : 5 + (i % 3);
      for (let k = 0; k < rows && this.limit; k++) {
        if (k === 2 && (step + i) % 3 === 0) continue;
        const v = k * pitch,
          lum = 1 - k / rows;
        this.mark(
          x + a.ux * v,
          y + a.uy * v,
          z + a.uz * v,
          k ? 0.235 : 0.35,
          strength * (k ? 1.39 * lum : 1.97),
          energy
        );
      }
      if (strength > 0.28 && (i + step) % 2 === 0)
        this.dust(x, y, z, 0, -1.9 - cycle, 0, (i + step + beat) % 4 === 0 ? '1' : '0', MINT, -2);
    }
  }

  cannonBurst(age) {
    if (this.astra.revision >= 9) return this.copperSalvo(age);
    const a = this.astra,
      hit = this.impact;
    const rig = a.revision >= 8 ? a.game.dragon?.h?.cannonVisual : null;
    const muzzle = rig?.active ? rig : null;
    const p = muzzle ? muzzle.tip : this.anchor;
    const dx = muzzle ? muzzle.axis.x : this.dx,
      dz = muzzle ? muzzle.axis.z : this.dz;
    const dy = muzzle ? muzzle.axis.y : (this.dy ?? 0);
    const h = 1 - age / 0.129;
    const gain = this.gain;
    // The next shot's warning often overlaps this shot. Keep the copper core
    // bright at the barrel and reserve the wider silhouette for the first kick.
    if (h > 0 && finite(dx + dy + dz)) {
      this.gain = 1;
      const n = a.low ? 3 : 8,
        jets = a.low ? 1 : 4;
      for (let i = 0; i < n; i++) {
        const u = i / n,
          d = muzzle ? u * (0.55 + 0.76 * h) : 0.12 + u * (1.16 + h * 1.6);
        this.mark(
          p.x + d * dx,
          p.y + d * dy,
          p.z + d * dz,
          (1.12 - 0.63 * u) * (0.7 + h * 0.3),
          h * (2.05 - 0.88 * u),
          i < n / 3 ? steel : fire
        );
      }
      for (let j = -1; j <= 1; j += 2) {
        for (let i = 1; i <= jets; i++) {
          const u = i / jets,
            side = j * (0.17 + 1.02 * u * h);
          const d = 0.49 - 0.61 * u * u;
          const x = p.x + d * dx + dz * side,
            z = p.z + d * dz - dx * side;
          this.mark(x, p.y + 0.25 * u, z, 0.53 - 0.18 * u, h * (1.21 - 0.52 * u), fire);
          if (i === jets && h > 0.56) this.dust(x, p.y, z, dz * j * 5, 1.8, -dx * j * 5, '/', HOT_GOLD, -17);
        }
      }
    }
    this.gain = gain;
    // The short glint trails a live projectile. Never extrapolate past cover.
    const d = a.game.dragon;
    if (d.move?.name === 'cannon') {
      const n = a.low ? 1 : 3;
      let rounds = a.low ? 2 : 4;
      for (const s of d.fx?.flying ?? EMPTY) {
        if (s.kind !== 'bullet' || !(s.T > 0)) continue;
        for (let i = 0; i < n; i++) {
          const u = min(1, max(0, (s.t - i * 0.012) / s.T));
          const x = s.visualX ?? s.ax,
            y = s.visualY ?? s.ay,
            z = s.visualZ ?? s.az;
          this.mark(x + u * (s.bx - x), y + u * (s.by - y), z + u * (s.bz - z), 0.61 - i * 0.1, 1.92 - i * 0.25, steel);
        }
        if (!--rounds) break;
      }
    }
    // Use only the last contact when several rounds land on one draw.
    const t = (a.clock - hit.time) / 0.149;
    if (t >= 1 || !finite(dx + dz)) return;
    this.gain = 1;
    const reach = 1 - (1 - t) ** 3,
      n = a.low ? 1 : 5;
    this.mark(hit.x, hit.y, hit.z, 0.99 - 0.46 * t, 1.54 * (1 - t), steel);
    for (let j = -1; j <= 1; j += 2) {
      for (let i = 1; i <= n; i++) {
        const u = i / n,
          l = j * reach * u;
        const x = hit.x + dz * l - dx * u * 0.4,
          z = hit.z - dx * l - dz * u * 0.4;
        const y = hit.y + u * (j < 0 ? 0.7 : 0.31) * reach;
        this.mark(x, y, z, 0.49 - 0.14 * u, (1 - t) * (1.68 - 0.54 * u), i % 2 ? steel : fire);
        if (i === n && t < 0.36) this.dust(x, y, z, dz * j * 5, 3, -dx * j * 5, '-', SILVER, -24);
      }
    }
    this.gain = gain;
  }

  laser(b) {
    const car = this.astra.revision >= 7 && this.carSparks();
    const n = car ? this.limit : this.astra.low ? 10 : 42;
    const pulse = (this.astra.clock * 3.5) % 1;
    // Match the sampling stride even on the low setting. The beam is
    // rectilinear in world space across its full sweep.
    const step = Math.hypot(b.dx, b.dy, b.dz) / n;
    const width = min(this.astra.low ? 1.18 : 0.78, max(0.49, step * 1.71));
    for (let i = 1; i <= n; i++) {
      const u = i / n,
        shine = max(0, 1 - 10 * Math.abs(u - pulse));
      const x = b.x + u * b.dx,
        y = b.y + u * b.dy,
        z = b.z + u * b.dz;
      this.mark(
        x,
        y,
        z,
        width + 0.15 * shine,
        min(1.6, b.k * 2.8) * (0.87 + 0.68 * shine),
        shine > 0.71 ? steel : energy
      );
      if (!car && i === n && b.k > 0.4)
        for (let j = -1; j <= 1; j += 2) this.dust(x, y, z, 2.3 * j, 3.1, -2 * j, '/', undefined, -18);
    }
  }

  vent(age) {
    if (this.astra.revision >= 7) return this.cannonBurst(age);
    const h = 1 - age / 0.12;
    if (h <= 0) return;
    const p = this.anchor;
    for (let i = 0; i < 9; i++) {
      const u = i / 9,
        r = u * h * 1.04;
      const x = p.x + r * this.dx,
        y = p.y + r * (this.dy ?? 0),
        z = p.z + r * this.dz;
      this.mark(x, y, z, 0.36 - 0.2 * u, h * (0.9 - u * 0.5), i === 0 ? steel : fire);
      if (i === 4) this.dust(x, y, z, this.dz * 3, 1.6, -this.dx * 3, '/', undefined, -18);
    }
  }

  blade(d, t) {
    if (t < -0.055 || t > 0.26 || !d._tipOk) return;
    const tip = d._tip,
      hilt = d._hilt,
      before = d._tipPrev;
    if (!tip || !hilt || !before || !finite(tip.x + hilt.y + before.z)) return;
    const n = this.astra.low ? 5 : 19,
      h = min(1, 1 - t / 0.26);
    const dx = tip.x - before.x,
      dy = tip.y - before.y,
      dz = tip.z - before.z;
    const safe = min(1, 1.25 / (Math.hypot(dx, dy, dz) || 1));
    for (let i = 0; i < n; i++) {
      const u = i / n;
      this.mark(
        tip.x + (hilt.x - tip.x) * u,
        tip.y + (hilt.y - tip.y) * u,
        tip.z + (hilt.z - tip.z) * u,
        0.21,
        h * (0.87 - u * 0.63),
        steel
      );
      const v = u * safe,
        x = tip.x - dx * v,
        y = tip.y - dy * v,
        z = tip.z - dz * v;
      this.mark(x, y, z, 0.33 - u * 0.16, 0.73 * h * (1 - u), steel);
      if (i % 8 === 2) this.dust(x, y, z, dx * safe * 2, 0.82, dz * safe * 2, '/', LEAF, -4);
    }
  }

  censer(t) {
    if (t < -0.11 || t > 0.41) return;
    const p = this.anchor,
      h = min(1, (t + 0.11) * 10, 1 - t / 0.41);
    const n = this.astra.low ? 2 : 8;
    for (let j = -2; j <= 2; j++) {
      const v = t * 11 + 2.1 * j;
      for (let i = 0; i < n; i++) {
        const u = i / n,
          side = j * 0.35 * (1 - 0.55 * u) + u * 0.26 * sin(v + 3.5 * u);
        const y = p.y - 0.42 + u * (1.5 + 0.59 * sin(v)) * h + t * 1.1;
        const x = p.x + this.dz * side - this.dx * u * 0.4;
        const z = p.z - this.dx * side - this.dz * u * 0.4;
        this.mark(x, y, z, 0.67 - 0.36 * u, h * (0.79 - 0.48 * u), fire);
        if (i === n - 1 && h > 0.4) this.dust(x, y, z, sin(v), 2.7, cos(v), ':', undefined, -3);
      }
    }
  }

  // Two hand cuts, a rising kick, a full turning kick and a palm release.
  // The arc belongs to the striking limb. The last hit sends a separate
  // compressed front along the captured facing, then sheds loose digits.
  firstLesson(d, t) {
    const a = this.astra,
      p = this.anchor;
    const beat = this.beat % 5,
      last = beat === 4;
    if (t < -0.18 || t > (last ? 0.54 : 0.29)) return;
    if (t <= 0.04 && d.tellPoint && this.livePart) {
      const b = d.tellPoint(this.livePart, a.tip);
      if (b && finite(b.x + b.y + b.z)) {
        p.x = b.x;
        p.y = b.y;
        p.z = b.z;
      }
    }
    const dx = this.dx,
      dz = this.dz,
      turn = beat === 3;
    const wind = min(1, max(0, (t + 0.18) / 0.18));
    const time = max(0, t);
    const k = time / (last ? 0.54 : 0.29),
      fade = 1 - k;
    const speed = 1 - fade ** 3;
    const h = wind * fade;
    if (h <= 0) return;
    const core = max(0, 1 - Math.abs(t) * 7.5);
    const cx = p.x,
      cy = p.y,
      cz = p.z;
    if (core) this.mark(cx, cy, cz, last ? 1.22 : 0.74, core * 2.36, steel);
    if (!last) {
      const n = a.low ? 7 : 30;
      const side = beat === 1 || turn ? -1 : 1;
      const span = turn ? 4.7 : beat === 2 ? 2.04 : 2.28;
      const radius = turn ? 2.56 : beat === 2 ? 1.68 : 1.92;
      const start = (wind - 1) * 0.78 + speed * (turn ? 1.9 : 0.91);
      // A single tapered crescent rolls out of the step and turns edge on.
      for (let i = 0; i < n; i++) {
        const u = i / n,
          angle = start - u * span;
        const r = radius * (1 + 0.21 * speed - 0.28 * u);
        const x = side * sin(angle) * r;
        const front = cos(angle) * r - radius + 0.57 * speed;
        const y = cy + (beat === 2 ? -sin(-angle) * 0.8 : (beat === 1 ? 1 : -1) * sin(u * 3.4) * 0.51) + 0.32 * speed;
        const px = cx + x * dz + dx * front,
          pz = cz - x * dx + dz * front;
        const width = 1 - u * 0.84;
        this.mark(px, y, pz, 0.22 + 0.49 * width, h * (0.51 + width * 1.17), energy);
        if (i % 4 === 1 && u < 0.8) this.mark(px, y + 0.14, pz, 0.32, h * 1.74, steel);
        if (i % 5 === 2 && time < 0.16)
          this.dust(px, y, pz, -side * dz * 3.2 + dx, 1.3 - u, side * dx * 3.2 + dz, u < 0.5 ? '/' : '1', MINT, -8);
      }
      return;
    }
    // The heel of the palm closes a jade spiral. Paired pressure arcs
    // peel from the advancing core on successive beats of the release.
    const n = a.low ? 6 : 28,
      distance = 0.28 + 4.55 * speed;
    const radius = t < 0 ? 0.37 + 1.51 * (1 - wind) : 0.48 + 1.45 * speed;
    for (let i = 0; i < n; i++) {
      const u = i / n,
        theta = u * PI * 2 + wind * 3.6 + speed * 2.4;
      const r = radius * (0.85 + 0.14 * cos(theta * 3 - t * 13));
      const x = r * cos(theta),
        y = cy + r * 0.8 * sin(theta);
      const front = distance * (0.63 + 0.37 * u) - 0.88 * (1 - wind);
      const px = cx + dz * x + dx * front,
        pz = cz - dx * x + dz * front;
      this.mark(
        px,
        y,
        pz,
        (0.64 - 0.22 * u) * (0.88 + 0.36 * speed),
        h * (1.15 + 0.81 * sin(u * PI)),
        i % 7 === 3 ? steel : energy
      );
      if (i % 5 === 0 && t > 0 && this.sparks && this.gain === 1) {
        this.sparks--;
        a.fleck(
          px,
          y,
          pz,
          dx * 3.7 + dz * x,
          1.1 + 2 * sin(theta),
          dz * 3.7 - dx * x,
          k < 0.35 ? MINT : SOOT,
          i % 2 ? '0' : '1',
          0.33,
          -11,
          k >= 0.35
        );
      }
    }
    const m = a.low ? 3 : 13;
    for (let i = 0; i < m; i++) {
      const u = i / m,
        advance = u * distance;
      this.mark(
        cx + dx * advance,
        cy + 0.06 * sin(PI * u),
        cz + dz * advance,
        0.58 + 0.32 * u,
        h * (1.78 - 0.85 * k),
        i % 4 === 2 ? energy : steel
      );
    }
  }

  // A trace is limited to the live beat. A flit, interruption, or a new
  // beat starts cleanly instead of drawing a line between two poses.
  tracedBlow(d) {
    const a = this.astra,
      act = d.brain?.act;
    if (!act || act.name !== this.fired || !d._tipOk) return;
    const kick = this.level === 'ring',
      leaves = this.level === 'grove';
    const linger = kick ? 0.26 : leaves ? 0.14 : 0.29;
    let beat;
    for (const b of act.beats) {
      const u = act.t - b.impact;
      if (b.flashed && !b.feint && u >= -0.17 && u < linger) {
        beat = b;
        break;
      }
    }
    if (!beat || (leaves && d.sheath !== 'carry')) return;
    const t = act.t - beat.impact;
    const history = this.edgeHistory,
      p = d._tip,
      h = d._hilt;
    if (!p || !h || !finite(p.x + p.y + p.z + h.x + h.y + h.z)) return;
    if (this.edgeAt !== beat.impact || act.t < this.edgeTime || a.clock - this.edgeClock > 0.12) this.edgeN = 0;
    this.edgeAt = beat.impact;
    this.edgeTime = act.t;
    this.edgeClock = a.clock;
    // Once the kick has planted, the rig returns to a guard fist. Leave
    // the last sample on the ground as the point of the descending wake.
    let head = history[this.edgeHead];
    if (!kick || ((d._part === 'footR' || d._part === 'footL') && (!this.edgeN || !head.landed))) {
      if (this.edgeN && Math.hypot(d.position.x - head.px, d.position.z - head.pz) > 1.7) this.edgeN = 0;
      if (!this.edgeN || a.clock - head.stamp > 0.011) {
        this.edgeHead = (this.edgeHead + 1) % history.length;
        head = history[this.edgeHead];
        head.stamp = a.clock;
        this.edgeN = min(history.length, this.edgeN + 1);
      }
      head.px = d.position.x;
      head.pz = d.position.z;
      head.x = p.x;
      head.y = max(0.14, p.y);
      head.z = p.z;
      head.dx = p.x - h.x;
      head.dy = p.y - h.y;
      head.dz = p.z - h.z;
      head.landed = kick && t >= 0 && p.y - d.position.y < 0.65;
    }
    if (!this.edgeN) return;
    const glow = min(1, (t + 0.17) * 13, (linger - t) * (kick ? 6 : leaves ? 23 : 10));
    const span = kick ? 0.135 : leaves ? 0.106 : 0.125;
    // Reserve contact samples even on the narrowest pool.
    const count = a.low ? (kick && head.landed ? 3 : 5) : 17;
    let segment = 0,
      newer = head;
    // Sample an equal amount of time at every presentation rate.
    for (let i = 0; i < count && this.limit; i++) {
      const u = i / count,
        age = u * span;
      let older = newer;
      while (segment + 1 < this.edgeN) {
        older = history[(this.edgeHead + history.length - segment - 1) % history.length];
        if (head.stamp - older.stamp >= age) break;
        newer = older;
        segment++;
      }
      if (head.stamp - older.stamp + 0.0001 < age) break;
      const k = max(0, min(1, (age - head.stamp + newer.stamp) / max(0.001, newer.stamp - older.stamp)));
      const x = newer.x + (older.x - newer.x) * k;
      const y = newer.y + (older.y - newer.y) * k;
      const z = newer.z + (older.z - newer.z) * k;
      const dx = newer.dx + (older.dx - newer.dx) * k;
      const dy = newer.dy + (older.dy - newer.dy) * k;
      const dz = newer.dz + (older.dz - newer.dz) * k;
      const power = glow * (1 - u);
      if (kick) {
        // The planted heel burns white. The gold skirt narrows as the
        // trail cools, then a fork follows the floor under the foot.
        const fade = max(0, 1 - max(0, t) * 8.5);
        const curl = sin(PI * u) * sin(6.8 * u + 10 * t) * 0.74;
        this.mark(x, y, z, 0.71 - 0.28 * u, 1.67 * power * fade, energy);
        this.mark(x + a.rx * curl, y + 0.04, z + a.rz * curl, 0.43, 1.44 * power * fade, steel);
      } else if (leaves) {
        // Fold a pair of tapered leaves off the lacquered scabbard's edge.
        const blade = sin(PI * u * 2) * 0.58;
        const offset = -0.22 - 0.4 * sin(PI * u) + blade * 0.42;
        this.mark(x, y, z, 0.47 - 0.16 * u, power * 1.52, steel);
        this.mark(x - dx * offset, y - dy * offset + blade * 0.4, z - dz * offset, 0.34, power * 1.34, steel);
        if (i % 5 === 1 && u < 0.75) this.dust(x, y, z, 2.6 * dx, 1.23 + blade, 2.6 * dz, '/', MINT, -4);
      } else {
        // Lotus Sweep. Three pointed ember petals peel from the low
        // blade path. The silver lip stays on the moving tip.
        const petal = Math.abs(sin(PI * 3 * u)) * 0.58;
        this.mark(x, y + 0.07, z, 0.43 - 0.12 * u, 1.59 * power, steel);
        this.mark(x + dx * petal, y + dy * petal + 0.09, z + dz * petal, 0.54 - u * 0.15, power * (1.24 + petal), fire);
        if (i % 6 === 2 && t < 0.2) this.dust(x, y, z, 0.58 * dx, 0.87 + petal, 0.58 * dz, '.', HOT_GOLD, -6);
      }
    }
    if (kick && head.landed) {
      const open = 1 - (1 - max(0, t) / linger) ** 3;
      const steps = a.low ? 2 : 4;
      for (let i = 0; i < steps * 2 && this.limit; i++) {
        const u = ((i >> 1) + 0.5) / steps,
          side = i % 2 ? -1 : 1;
        const r = (0.32 + 1.39 * u * open) * side;
        const x = head.x + this.forward * r - this.right * u * 0.41;
        const z = head.z - this.right * r - this.forward * u * 0.41;
        this.mark(x, head.y + 0.15 + 0.19 * u, z, 0.58 - u * 0.15, glow * (1 - open * 0.69) * 1.8, energy);
        if (i < 2 && t < 0.07)
          this.dust(x, head.y, z, this.forward * side * 2, 1.63, -this.right * side * 2, '/', HOT_GOLD);
      }
    }
  }

  // Copy only values. Both the contact vectors and the attack payloads
  // are scratch objects and will be reused before the next rendered frame.
  spellOrigin(name, p, target) {
    if (!p || !finite(p.x + p.y + p.z)) return;
    const a = this.astra,
      c = this.cut;
    if (target) {
      const dx = target.x - p.x,
        dy = target.y - p.y,
        dz = target.z - p.z;
      const length = Math.hypot(dx, dy, dz);
      if (!(length > 0.35)) return;
      // Stop well before the defender or a piece of cover.
      const f = min(0.57, 3.6 / length);
      this.boltX = dx * f;
      this.boltY = dy * f;
      this.boltZ = dz * f;
    }
    c.x = p.x;
    c.y = p.y;
    c.z = p.z;
    const yaw = a.game.dragon.yaw || 0;
    this.right = sin(yaw);
    this.forward = cos(yaw);
    this.fired = name;
    this.releaseAt = a.clock;
    this.stats.triggers++;
  }

  // Void Lightning. Two broken violet leaders grow beside the bolt's
  // existing white core. A silver return pulse retraces the fracture.
  splitBolt(age) {
    const a = this.astra,
      c = this.cut,
      t = age / 0.32;
    if (t >= 1) return;
    const n = a.low ? 5 : 17,
      full = min(1, 0.21 + 4.8 * t);
    const close = 1 - t * t,
      back = 1.45 - t * 1.84;
    for (let i = 0; i < n && this.limit; i++) {
      const u = i / (n - 1);
      if (u > full) break;
      const shell = 4 * u * (1 - u),
        hot = max(0, 1 - Math.abs(u - back) * 5);
      for (let j = -1; j <= 1 && this.limit; j += 2) {
        const bend = sin(17 * u + j) + 0.57 * sin(37 * u - 3 * j);
        const side = j * (0.06 + shell * (1.04 + 0.38 * bend) * close);
        const x = c.x + u * this.boltX + a.rx * side;
        const z = c.z + u * this.boltZ + a.rz * side;
        const y = c.y + u * this.boltY + shell * (0.34 + 0.27 * bend) * close;
        this.mark(x, y, z, 0.48 + 0.16 * hot, close * (1.29 + hot), energy);
        if (!a.low && hot > 0.31) this.mark(x, y + 0.05, z, 0.26, 1.82 * hot * close, steel);
        if (i % 6 === 3 && hot > 0.42) this.dust(x, y, z, side * a.rx * 3, 1.15, side * a.rz * 3, j > 0 ? '/' : '|');
      }
    }
  }

  // Pearl Rain. Reconstruct a short section of the actual flight arc.
  // Each curling strip follows its own pearl. Clear all three at the red cue.
  pearlWakes(pearl) {
    if (this.astra.revision >= 9) return this.trackedRain(pearl);
    if (!pearl?.flying || pearl.attack !== 'pearlRain' || pearl.flashed || pearl.quiet) return;
    const a = this.astra,
      n = a.low ? 3 : 12;
    for (let j = 0; j < pearl.n && this.limit; j++) {
      const s = pearl.shots[j];
      if (!s?.live || !(s.t > 0)) continue;
      const f = s.t / s.T,
        dx = s.tx - s.x0,
        dz = s.tz - s.z0;
      const span = min(f, 2.75 / max(0.01, Math.hypot(dx, dz)));
      const side = j === 1 ? -1 : 1;
      const gain = min(1, 6 * f) * min(1, 5 * (1 - f));
      for (let i = 0; i < n && this.limit; i++) {
        const u = (i + 0.25) / n,
          v = f - span * u;
        const angle = 4.9 * u + 4.2 * f + 1.6 * j,
          arc = sin(PI * u);
        const curl = side * arc * (0.35 + 0.36 * cos(angle));
        const x = s.x0 + v * dx + a.rx * curl;
        const z = s.z0 + v * dz + a.rz * curl;
        const y = s.y0 * (1 - v) + v * 0.9 + 2.2 * v * (1 - v) + arc * (0.41 + 0.36 * sin(angle));
        this.mark(x, y, z, 0.33 + 0.2 * arc, gain * (1.64 - u), energy);
        if (i === 2 && !a.low) this.mark(x, y, z, 0.27, gain * 1.62, steel);
        if (i === n - 2 && f < 0.58) this.dust(x, y, z, -dx * 0.08, 0.75, -dz * 0.08, ',', MINT, -3);
      }
    }
  }

  // Dark Spark. Two tapered red cuts peel backwards off the extended
  // knuckles. The uneven outer lips split as the straight punch recoils.
  sparkShear(age) {
    if (this.astra.revision >= 9) return this.darkPulse(age);
    const t = age / 0.31;
    if (t >= 1) return;
    const a = this.astra,
      p = this.cut,
      n = a.low ? 5 : 16;
    const k = 1 - (1 - t) ** 3,
      h = 1 - t * t;
    const dx = this.right,
      dz = this.forward;
    for (let i = 0; i < n && this.limit; i++) {
      const u = i / (n - 1),
        lip = sin(u * PI);
      for (let j = -1; j <= 1 && this.limit; j += 2) {
        const side = j * (0.11 + (0.36 + 1.52 * k) * u + 0.38 * lip);
        const back = (0.22 + k) * u * u + 0.22 * lip;
        const x = p.x + dz * side - dx * back,
          z = p.z - dx * side - dz * back;
        const y = p.y + j * (0.61 * u + 0.45 * lip) + 0.21 * k;
        this.mark(x, y, z, 0.33 + lip * 0.29, h * (1.4 - 0.63 * u), fire);
        if (!a.low && i % 4 === 1) this.mark(x, y + j * 0.13, z, 0.28, h * 1.26, steel);
        if (i % 7 === 3 && t < 0.47) this.dust(x, y, z, dz * side * 3, 1.5 * j, -dx * side * 3, '/');
      }
    }
  }

  // A short trail of the actual hand or heel. Sample by elapsed time so a
  // long hit stop does not replace the entire sweep with a single pose.
  inkLesson(d, t) {
    const a = this.astra,
      trail = this.handTrail,
      beat = this.beat % 5,
      palm = beat === 4;
    if (t < -0.2 || t >= (a.revision >= 9 ? (palm ? 0.68 : 0.31) : palm ? 0.39 : 0.23)) return;
    if (this.strokeStart !== this.start) {
      this.strokeStart = this.start;
      this.samples = 0;
      this.head = 0;
    }
    const hit = this.anchor;
    if (t <= 0.055 || !this.samples) {
      const b = this.livePart && d.tellPoint?.(this.livePart, a.tip);
      if (b && finite(b.x + b.y + b.z)) {
        hit.x = b.x;
        hit.y = b.y;
        hit.z = b.z;
      }
      if (!this.samples || t - trail[this.head].t >= 0.021) {
        this.head = (this.head + 1) % trail.length;
        this.samples = min(this.samples + 1, trail.length);
        const sample = trail[this.head];
        sample.x = hit.x;
        sample.y = hit.y;
        sample.z = hit.z;
        sample.t = t;
      }
    }
    if (a.revision >= 9) return this.scriptLesson(t, beat);
    const fade = min(1, (t + 0.2) * 7) * (1 - max(0, t) / (palm ? 0.39 : 0.23));
    const k = min(1, max(0, t / 0.24)),
      lift = beat === 2;
    const turn = beat === 3,
      side = beat === 1 || turn || lift ? -1 : 1;
    const dx = this.dx,
      dz = this.dz;
    if (!palm) {
      const n = a.low ? 8 : min(23, 5 + this.samples * 4);
      // Follow the real travel of the limb, rounding only the trailing
      // edge. The toe of the stroke stays registered to the drawn joint.
      for (let i = 0; i < n && this.limit; i++) {
        const u = i / n,
          pos = u * (this.samples - 1),
          j = Math.floor(pos);
        const b = (this.head - j + trail.length) % trail.length;
        const p = trail[b],
          q = trail[(b + trail.length - 1) % trail.length];
        const f = pos - j,
          w = 1 - u;
        const bow = sin(PI * u) * (turn ? 1.08 : lift ? 0.97 : 0.74);
        const lead = u * (turn ? 0.45 : lift ? 0.09 : 0.27);
        const x = p.x + (q.x - p.x) * f + side * dz * bow - dx * lead;
        const z = p.z + (q.z - p.z) * f - side * dx * bow - dz * lead;
        const y = p.y + (q.y - p.y) * f + (lift ? -0.15 : 0.21 * side) * sin(PI * u);
        const glow = fade * (0.43 + 0.83 * w);
        this.mark(x, y, z, (lift || turn ? 0.39 : 0.31) + 0.27 * w, glow * (lift || turn ? 1.61 : 1.28), energy);
        if (i % 3 === 1) this.mark(x, y + w * 0.16, z, 0.23, glow * 0.71, steel);
        if (i % 6 === 2 && t > -0.07 && t < 0.06)
          this.dust(x, y, z, side * dz * 1.45, 0.74 + w, -side * dx * 1.45, lift ? '1' : '/', MINT);
      }
      return;
    }
    // The palm opens like two brush strokes around an open center.
    // Bring the tips back along the forearm instead of sending a blast
    // through the other fighter. Fall away over the projected hero.
    const root = a.game.player.position,
      n = a.low ? 5 : 16;
    const open = 1 - (1 - k) ** 3,
      radius = 0.32 + 0.87 * open + max(0, -t) * 1.75;
    for (let s = -1; s <= 1; s += 2) {
      for (let i = 0; i < n && this.limit; i++) {
        const u = i / n,
          theta = 0.1 + u * 1.87 + open * 0.78 - max(0, -t) * 5;
        const r = radius * (1 - 0.53 * u),
          wing = s * r * cos(theta);
        const back = 0.1 + 0.36 * u + 0.21 * open;
        const x = hit.x + dz * wing - dx * back,
          z = hit.z - dx * wing - dz * back;
        const y = hit.y + s * r * sin(theta) * 0.87 + 0.16 * open;
        const ax = x - root.x,
          az = z - root.z;
        const across = ax * a.rx + az * a.rz;
        const up = ax * a.ux + (y - root.y - 0.94) * a.uy + az * a.uz;
        const clear = min(1, 0.12 + 1.86 * across * across + 0.68 * up * up);
        const h = fade * clear * (1.57 - u);
        this.mark(x, y, z, 0.48 - 0.23 * u, h, energy);
        if (i % 5 === 1) this.mark(x, y + 0.09, z, 0.21, h * 0.67, steel);
        if (i % 6 === 2 && clear > 0.56 && t > 0 && t < 0.12)
          this.dust(x, y, z, dz * wing * 2.4, 0.98 + 0.9 * s, -dx * wing * 2.4, s > 0 ? '1' : '0', MINT, -5);
      }
    }
  }

  lesson(d, t) {
    if (this.handTrail) return this.inkLesson(d, t);
    if (this.astra.revision >= 7) return this.firstLesson(d, t);
    if (t < -0.15 || t > 0.36) return;
    const a = this.astra,
      p = this.anchor,
      n = a.low ? 5 : 20;
    // The first four hits close quickly. Hold the white core for the last palm.
    const last = this.beat >= 4,
      q = this.livePart;
    if (q && t <= 0.045 && d.tellPoint && a.tip) {
      const point = d.tellPoint(q, a.tip);
      if (point && finite(point.x + point.y + point.z)) {
        p.x = point.x;
        p.y = point.y;
        p.z = point.z;
      }
    }
    const dx = sin(d.yaw || 0),
      dz = cos(d.yaw || 0);
    const rush = min(1, max(0, (t + 0.15) / 0.19));
    const h = min(1, (t + 0.15) / 0.1, 1 - t / (last ? 0.36 : 0.24));
    if (h <= 0) return;
    const size = last ? 1.77 : 1.16;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n,
        w = sin(PI * u);
      for (let j = -1; j <= 1; j += 2) {
        const side = j * size * (0.06 + (1 - u) * (1.62 - rush) * (0.65 + 0.35 * w));
        const front = size * (u * 1.72 - 2.51 + 0.92 * rush + max(0, t) * 3.5);
        const y = p.y + (1 - u) * j * cos(4.2 * u + t * 11) * 0.58 - t * t * 2;
        const x = p.x + dz * side + dx * front,
          z = p.z - dx * side + dz * front;
        const core = u > 0.68 && t > -0.04 && t < 0.09;
        this.mark(x, y, z, size * (0.25 + u * 0.23), h * (core ? 1.44 : 0.62 + w * 0.73), core ? steel : energy);
        if (i % 7 === 2 && this.sparks && this.gain === 1) {
          if (t <= 0.06) this.dust(x, y, z, dx * 6, j * 0.9, dz * 6, '/', MINT, -4);
          else {
            this.sparks--;
            a.fleck(x, y, z, dx * 2.2, -0.74, dz * 2.2, SOOT, j < 0 ? '0' : '1', 0.25, -12, true);
          }
        }
      }
    }
  }

  ignition(d) {
    const chest = d.rig?.pt?.chest;
    const n = this.astra.low ? 5 : 18;
    // Feed each ring separately, even if the previous one is still expanding.
    for (const h of d.hazards?.list ?? EMPTY) {
      if (!h.alive || h.attack !== 'flameRing') continue;
      const time = h.t - h.impact;
      if (time < -0.49 || time > 0.18 || !chest) continue;
      const advance = min(1, (time + 0.49) / 0.49);
      const intensity = min(1, advance * 4, 1 - time / 0.18);
      for (let i = 0; i < n; i++) {
        const u = i / n;
        const k = max(0, min(1, advance * 2.2 - u));
        const radial = max(0, (k - 0.31) / 0.69);
        const theta = i * 2.4 + time * 1.6;
        const x = chest.x + (h.x - chest.x) * k;
        const z = chest.z + (h.z - chest.z) * k;
        const y = 0.28 + max(0, (chest.y - 0.3) * (1 - k * 2.65));
        for (let j = -1; j <= 1; j += 2) {
          const r = j * (0.18 + h.r0 * radial);
          this.mark(
            x + sin(theta) * r,
            y + 0.22 * u,
            z + cos(theta) * r,
            0.75 + 0.43 * k,
            (0.85 - u * 0.47) * intensity,
            fire
          );
        }
      }
    }
    if (this.limit) this.bank(d);
  }

  family(age) {
    const a = this.astra,
      id = this.level,
      s = this.form,
      p = this.cut;
    if (
      a.revision >= 10 &&
      (forms(this, a.game.dragon, age) || stars(this, a.game.dragon, age) || impact(this, a.game.dragon, age))
    )
      return;
    if (a.revision >= 9 && (brush(this, a.game.dragon, age) || tempest(this, a.game.dragon, age))) return;
    if (
      a.revision >= 8 &&
      ((id === 'ash' && this.fired === 'lotus') ||
        (id === 'grove' && this.fired === 'leaves') ||
        (id === 'ring' && this.fired === 'cometHeel'))
    )
      return this.tracedBlow(a.game.dragon);
    if (a.revision >= 8) {
      if (this.fired === 'voidBolt') return this.splitBolt(age);
      if (this.fired === 'pearlRain') return this.pearlWakes(a.game.dragon.pearl);
      if (this.fired === 'darkSpark') return this.sparkShear(age);
    }
    const t = age / (s === 6 ? 0.44 : s === 4 || s === 2 ? 0.34 : 0.24);
    const h = 1 - t;
    if (!(h > 0)) return;
    const k = 1 - h ** 3,
      n = a.low ? 8 : 26;
    const dx = this.right,
      dz = this.forward,
      dir = this.sign;
    const mat = a.palette[0],
      tint = id === 'grove' ? LEAF : a.palette[1];
    const glyph = id === 'code' ? '1' : id === 'interchange' ? '-' : id === 'ring' ? '*' : '/';
    for (let i = 0; i < n && this.limit; i++) {
      const u = (i + 0.5) / n,
        v = 2 * u - 1,
        w = 1 - v * v;
      const j = i % 2 ? 1 : -1;
      let side, front, up, theta;
      switch (s) {
        case 0: // edge
          theta = dir * (v * 1.14 + 1.3 * k - 0.65);
          side = 1.25 * sin(theta);
          front = 1.27 * cos(theta);
          up = 0.55 * v;
          break;
        case 1: // thrust
          side = j * (0.05 + u ** 2 * 0.3);
          front = (1 - u) * (0.82 + 0.83 * k);
          up = u * 0.23 * cos(u * PI);
          break;
        case 2: // falling impact
          side = j * (0.14 + u * k * 1.2);
          front = 0.36 + 0.38 * w;
          up = u * 1.16 - k * 1.6 + 0.14 * sin(u * 7);
          break;
        case 3: // turning stroke
          theta = u * 4.85 + k * 2.18;
          side = dir * sin(theta) * (0.43 + u);
          front = cos(theta) * (0.43 + u);
          up = v * 0.5;
          break;
        case 4: // release
          side = j * (0.35 + u * 0.53 + k * w * 0.48);
          front = 0.17 + k * (1 - u);
          up = u * (0.93 + k * 0.45) - 0.4;
          break;
        case 5: // passing wake
          side = j * (0.32 + 0.37 * w);
          front = (0.32 - u * 1.78) * k;
          up = j * 0.17 - u * 0.44;
          break;
        case 6: // shallow triplet of banks
          theta = v * 1.4;
          side = sin(theta) * (0.62 + 1.72 * k);
          front = cos(theta) * (0.62 + 1.72 * k);
          up = 0.16 + 0.38 * h * Math.abs(sin(3 * PI * u)) - p.y;
          break;
        case 7: // heel
          side = dir * (0.15 + u * w * 0.96);
          front = 0.34 + u * (0.73 + k * 0.58);
          up = 0.72 * w - u * k * 0.44;
          break;
      }
      let r = 0.31,
        strength = 0.34 + 0.53 * w;
      // Each encounter changes the silhouette of the same body motion.
      switch (id) {
        case 'ash':
          front -= (i % 4) * 0.1 * h;
          up += 0.15 * w;
          break;
        case 'starless':
          side *= 1.21;
          up += 0.28 * sin(u * 8 + k);
          if (i % 7 === 2) continue;
          break;
        case 'fox':
          side += 0.16 * j;
          up += 0.26 * j * w;
          r = 0.24;
          break;
        case 'grove':
          up *= 0.53;
          r = 0.19;
          break;
        case 'city':
          front += (1 - u) * k * 0.44;
          r = 0.23;
          break;
        case 'veil':
          side += j * (0.28 + 0.12 * sin(k * 5));
          up += j * v * 0.31;
          break;
        case 'foundry':
          up += 0.62 * k * (1 + 0.36 * sin(18 * u));
          r = 0.49;
          break;
        case 'interchange':
          front -= k * (i % 3) * 0.24;
          r = 0.34;
          break;
        case 'code':
          up -= 0.28 * t * t;
          r = 0.19;
          break;
        case 'ring':
          front += (i % 3) * k * 0.22;
          up += (i % 3) * 0.12;
          break;
        case 'cinderwood':
          side *= 1.7;
          front *= 1.37;
          up += 0.36 * w;
          r = 0.65;
          strength *= 0.81;
          break;
      }
      const x = p.x + side * dz + front * dx,
        z = p.z - side * dx + front * dz;
      const y = max(0.12, p.y + up);
      this.mark(x, y, z, r, strength * h, mat);
      if (i % 7 === 1 && h > 0.4) this.dust(x, y, z, side * dz, 1.6 + w, -side * dx, glyph, tint);
    }
  }
}
