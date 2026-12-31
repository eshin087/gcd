// THE BOSS PRACTICE (`/?bossPractice=1&level=ash&phase=2&do=move:plumThrust&loop=1&anatomy=a&stage=lab`; README.md beside this
// file): one thing a boss does, again and again, with the hero in the player's hands and PREVIOUS / NEW on one key. The playable
// twin of a take of the Motion Lab: same boss, phase, marks and start.
//
// Here: what main.js and flow.js ask of `game.practice`, the address, the runner, the camera's sides. bossPracticeMoves.js: what
// there is to play and how each is staged. bossPracticePanel.js: the buttons, the keys, the pad.
//
// update() runs once per simulation step, after the flow and before the hero and the boss. It places him, holds or frees his AI
// and starts things through his own debug calls; it never writes a pose. Both versions share one fight (duelist/anatomy.js), so
// the switch only chooses the body that is drawn.
//
// Nothing here may import the levels (levels/index.js) or what they wait for (a top-level `await`, the drawn models): main.js
// loads this file while it runs, and in the built game's one file the two would wait for each other for ever.
import { Unlocks } from '../game/unlocks.js';
import { anatomy } from '../entities/enemies/duelist/anatomy.js';
import { lookOf, setLook } from '../entities/enemies/duelist/lookSwitch.js';
import {
  PARTS, SIDES, SPEEDS, busy, calm, catalogue, cut, doing, dress, falling, familyOf, find, fits, gone, hold, missing, paced, phaseFor, phasesOf, places, reach, refill, stage,
} from './bossPracticeMoves.js';
import { MENU, PracticePanel } from './bossPracticePanel.js';

const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const HERO_FREE = new Set(['idle', 'run', 'sprint']);
/** What the player does that takes the hero over from the page (a guard or a parry does not: he answers where he stands). */
const ACTS = ['attack', 'heavy', 'dodge', 'flask'];
/** What of an address is this page's own: the game itself knows none of it. */
const OWN = ['bossPractice', 'do', 'phase', 'loop', 'foe', 'hero', 'part', 'dist', 'speed', 'cam'];
/** The room he takes on the ground, m (the hero: 0.6). */
const WIDE = { duelist: 0.6, machine: 1.8, wyrm: 2.5 };
/** "As in a fight" he starts no new move after this, s. */
const LONG = 20;
/** The side camera: m off with the two together, m more per m between them, the height it looks at. */
const VIEW = { duelist: { dist: 7.2, gap: 1.15, y: 1.05 }, machine: { dist: 14, gap: 1.05, y: 2.6 }, wyrm: { dist: 28, gap: 0.9, y: 5 } };

// Nothing here is earned: a win in the practice never teaches a technique, whatever the rewards are set to.
class OwnUnlocks extends Unlocks {
  grant() {
    return false;
  }
}

export const bossPracticePlan = (search, getLevel) => new BossPractice(search, getLevel);

export class BossPractice {
  constructor(search = '', getLevel = null) {
    const q = (this.q = new URLSearchParams(search));
    const n = (k) => (q.get(k) !== null && q.get(k) !== '' && Number.isFinite(+q.get(k)) ? +q.get(k) : null);
    this.noLevel = q.get('level') && getLevel && !getLevel(q.get('level')) ? q.get('level') : null; // (a name no level has: main.js opens the default one)
    this.lesson = null; // (main.js: the level and the stage are the address's own)
    this.ask = q.get('do');
    this.phase = n('phase') ?? 0;
    this.loop = q.get('loop') !== null && q.get('loop') !== '0';
    this.foe = q.get('foe') === 'fight' ? 'fight' : 'passive';
    this.hero = q.get('hero') === 'me' ? 'me' : 'page';
    this.part = PARTS.includes(q.get('part')) ? q.get('part') : 'whole';
    this.side = SIDES[q.get('cam')] !== undefined ? q.get('cam') : null;
    this.dist = n('dist') > 0 ? clamp(n('dist'), 1, 26) : 0; // (0: each row's own)
    this.speed = n('speed') > 0 ? clamp(n('speed'), 0.05, 1) : 1;
    this.paused = false;
    this.ph = 'boot'; // boot | idle | set | walk | run | tail
    this.t = 0;
    this.count = 0; // times the row has played through
    this.late = false; // NEW was put on in the middle of what plays (flip)
    this.down = 0; // s since he fell
    this.mine = false; // the player has the hero: no mark is taken again until asked
    this.row = this.S = this.axis = this.note = null;
    this.keys = new Map();
    this.c = { x: 0, z: 0 };
    this.base = 0; // his facing the camera's side is counted from
    this.R = this._runner();
  }

  // ---------------------------------------------------------------- what main.js and flow.js ask
  /** No rush is kept, continued or ended by this page. */
  session() {
    return null;
  }
  unlocks() {
    return new OwnUnlocks({ getItem: (k) => globalThis.localStorage?.getItem?.(k) ?? null, setItem() {}, removeItem() {} });
  }
  /** Another level picked in the game's own menus: the practice of that boss, set as this one is. QUIT TO TITLE (`begin` false): the
   *  game itself. */
  fieldUrl(href, begin = true) {
    if (!begin) return this.gameUrl(href);
    const u = new URL(href, globalThis.location?.href ?? 'http://localhost/'), to = u.searchParams, now = new URL(this.address()).searchParams;
    for (const [k, v] of now) if (k !== 'level') to.set(k, v);
    // (what he plays, his phase and his distance are this boss's; no level in the address is the first of them)
    if ((to.get('level') ?? this.game?.levels?.[0]?.id) !== this.game?.level?.id) for (const k of ['do', 'phase', 'dist']) to.delete(k);
    return plain(u);
  }
  /** `href` without the practice: the same boss and looks in the game itself (QUIT TO TITLE, the pause menu's LAB). */
  gameUrl(href) {
    const u = new URL(href, globalThis.location?.href ?? 'http://localhost/');
    for (const k of OWN) u.searchParams.delete(k);
    return plain(u);
  }
  /** (he cannot die here; if he does all the same he stands up at once) */
  defeat() {
    return 'retry';
  }
  advice() {
    return null;
  }

  mount(game) {
    this.game = game;
    this.T = game.lab?.training ?? null;
    game.eligibility?.void?.('lab');
    this._input(game.input);
    // he falls and stands up again (_end): no victory screen, nothing recorded
    if (game.flow) game.flow._enterVictory = () => {};
    // (a hidden tab's pause: the page goes on where it was when it is seen again)
    globalThis.document?.addEventListener?.('visibilitychange', () => game.flow && (game.flow.autoPause = false));
    game.events?.on?.('game:retry', () => (this.stale = true));
    this.cat = catalogue(this.d, game.level?.id);
    // (every boss reads the switch as he is drawn; one whose new body is built once, at boot, says so)
    this.live = this.d.anatomyLive !== false;
    if (this.live && this.d.stepEnd) this._veil();
    const who = this.d.name ?? 'this boss', look = lookOf('anatomy', '0');
    this.row = this.noLevel ? null : find(this.cat, this.ask);
    // (a link that cannot be followed says why, long enough to be read)
    if (this.noLevel) this.say(`There is no level "${this.noLevel}": this is ${who}. Pick a boss in the menu`, null, 15);
    else if (this.ask && !this.row) this.say(`${who} has no "${this.ask}": pick one from the list`, null, 15);
    else if (look && look !== '0' && this.version === '0') this.say(`"${look}" is no new version of ${who}: PREVIOUS is drawn`, null, 15);
    if (globalThis.document) document.title = `${this.d.name ?? 'Boss'} · practice`;
    this._time();
    this.panel = new PracticePanel(game, this);
  }

  get d() {
    return this.game.dragon;
  }
  get p() {
    return this.game.player;
  }
  heroFree() {
    return this.p?.alive !== false && HERO_FREE.has(this.p?.state);
  }

  // ---------------------------------------------------------------- PREVIOUS / NEW
  /** The `?anatomy=` now: '0' is PREVIOUS (the bosses before the overhaul), 'a' NEW (what ships). A name with nothing of this boss in it
   *  draws PREVIOUS, and is called that. */
  get version() {
    if (this.hidden || !this._new()) return '0';
    const v = lookOf('anatomy', '0');
    return /^(a|all)$/i.test(v) ? 'a' : v;
  }
  _new() {
    const d = this.d, A = anatomy(), f = familyOf(d);
    return f === 'wyrm' ? A.wyrm : f === 'machine' ? A.hauler : A.body || (A.selves && d.kit.id === 'thousandFox');
  }
  /**
   * The other version, on the next step, whatever he is in the middle of. While time stands still both bodies of a duelist are
   * kept, so one instant can be looked at in either; the Hauler is drawn again where it is, and the wyrm goes one frame on (only a
   * step draws it). A boss whose new body is built at boot loads the page again at the same row.
   * PREVIOUS is exact at once: it is what the fight is played on. NEW lives by what it did before (feet that stand, weight that
   * follows): put on in the middle of something it takes the pose it finds, and is its own from the next start (`late`).
   */
  flip(to = this.version === '0' ? this.newest ?? 'a' : '0') {
    if (to === this.version) return;
    if (this.version !== '0') this.newest = this.version; // (a piece asked for by the address comes back as that piece)
    if (!this.live) {
      globalThis.location?.replace?.(this.address({ anatomy: to }));
      return;
    }
    const two = !!this.d.stepEnd;
    if (this.paused && two && this.d.drawn && (to === '0' || this.hidden)) this.hidden = to === '0';
    else {
      this.hidden = false;
      setLook('anatomy', to);
      this.fresh = this.paused && two && to !== '0';
      this.late = to !== '0' && this.ph !== 'idle' && this.ph !== 'boot' && this.foe !== 'fight';
      if (this.paused && familyOf(this.d) === 'wyrm') this.frame();
    }
    this._keep();
  }
  /** His drawn body held back for the eye: the last thing of a step is not to put it on (duelist.js stepEnd). */
  _veil() {
    const d = this.d, end = d.stepEnd;
    d.stepEnd = () => {
      if (!this.hidden) end.call(d);
    };
  }

  // ---------------------------------------------------------------- the controls
  pick(row, phase = this._in()) {
    if (typeof row === 'string') row = find(this.cat, row);
    if (!row) return false;
    this.row = row;
    this.again(phase);
    return true;
  }
  /** The phase a row is asked for in: the page's, or in a fight the one it has come to. */
  _in() {
    return this.foe === 'fight' && !gone(this.d) ? this.d.phase : this.phase;
  }
  /** From the marks, the page's hand on the hero again; in a fight, where the two stand (`marks`: from the marks there too). */
  again(phase = this._in(), marks = false) {
    const r = this.row;
    if (r) this.phase = phaseFor(r, phase, this.d);
    // (his walk, a hit, a fold are asked of one who stands; a blow he throws in the middle of a fight too)
    if (r && r.kind !== 'move') this.foe = 'passive';
    this.mine = false;
    this.count = 0;
    this.note = null;
    this._time(false);
    this._begin(marks);
    this._keep();
  }
  /** The next (1) or the last (-1) row of the list. */
  move(by) {
    const L = this.cat.rows.filter((r) => !r.hidden), i = L.indexOf(this.row);
    this.pick(L[(i + by + L.length) % L.length] ?? L[0]);
  }
  stop() {
    this._idle();
    this._keep();
  }
  /** Everything as the page opened: he stands in the phase asked for, whole, and nothing plays. */
  reset() {
    this.mine = false;
    this.note = null;
    if (this.foe === 'fight') this.foe = 'passive';
    this._time(false);
    this._stand(this.phase || 1);
    this._place(this.row) || this._place(null);
    this._idle();
    this._keep();
  }
  setPhase(n) {
    if (this.row && !this.row.phases.includes(n)) this.row = null;
    this.phase = n;
    this.again(n);
  }
  setLoop(on = !this.loop) {
    this.loop = on;
    if (on && this.row && this.ph === 'idle' && this.foe !== 'fight') this._begin();
    this._keep();
  }
  /** 'passive': he stands and takes the cuts; 'fight': the fight as it is played, his phases with it. */
  setFoe(foe = this.foe === 'fight' ? 'passive' : 'fight') {
    // (out of a fight he stands in the phase it had come to)
    if (foe !== 'fight') this.phase = this._in();
    this.foe = foe;
    this.note = null;
    paced(this.d, foe === 'fight');
    this._idle();
    if (gone(this.d)) this._stand(this.phase || 1);
    if (foe === 'fight') {
      this.mine = true;
      this._soft(false); // (he guards again)
      this.d.debug.setAI(true);
      if (this.d.kit) this.d.brain.gapT = Math.min(fin(this.d.brain.gapT), 1);
    } else cut(this.d);
    this._keep();
  }
  setPart(part) {
    this.part = part;
    if (this.row) this.again();
    this._keep();
  }
  /** Whose hands the hero is in while he is walked round: the page's or the player's. */
  setHero(who = this.hero === 'me' ? 'page' : 'me') {
    this.hero = who;
    if (this.row) this.again();
    this._keep();
  }
  setDist(m) {
    this.dist = m;
    this.again(undefined, true);
  }
  setSpeed(k) {
    this.speed = k;
    this._time(false);
    this._keep();
  }
  slower() {
    this.setSpeed(SPEEDS[(SPEEDS.indexOf(this.speed) + 1) % SPEEDS.length] ?? 1);
  }
  pause(on = !this.paused) {
    this._time(on);
  }
  /** One frame (1/60 s) on. */
  frame() {
    this._time(true);
    this.step = 1;
  }
  setSide(side) {
    this.side = side ?? null;
    this.base = fin(this.d.yaw);
    this.eye = null;
    if (!this.side) this.game.viewOverride = null;
    this._keep();
  }
  nextSide() {
    const L = [null, ...Object.keys(SIDES)];
    this.setSide(L[(L.indexOf(this.side) + 1) % L.length]);
  }
  goTo(level) {
    globalThis.location?.assign?.(this.address({ level, do: null, phase: null, dist: null }));
  }
  /** The row in the boss's own arena (its pieces, its hazards), or back in the training room. */
  goStage(lab) {
    globalThis.location?.assign?.(this.address({ stage: lab ? 'lab' : null }));
  }

  /** Time as set: `paused`, else the speed. */
  _time(paused = this.paused) {
    this.paused = !!paused;
    this.step = 0;
    if (!this.paused && this.hidden) {
      // (time goes on in the version chosen while it stood)
      this.hidden = false;
      setLook('anatomy', '0');
    }
    const v = this.paused ? 0 : this.speed;
    if (this.game?.lab?.setTimeScale) this.game.lab.setTimeScale(v);
    else if (this.game) this.game.debugTimeScale = v;
    this.panel?.refresh();
  }

  // ---------------------------------------------------------------- the address
  /** This page as it stands, as a link; `o` changes some of it (null drops one). */
  address(o = {}) {
    const u = new URL(globalThis.location?.href ?? 'http://localhost/'), q = u.searchParams, r = this.row;
    const now = {
      bossPractice: 1, level: this.game?.level?.id ?? null, phase: this.phase || null, do: r?.id ?? null, loop: this.loop ? 1 : null, anatomy: this.version, foe: this.foe === 'fight' ? 'fight' : null,
      hero: this.hero === 'me' ? 'me' : null, part: this.part === 'whole' ? null : this.part, dist: this.dist || null, speed: this.speed === 1 ? null : this.speed, cam: this.side, ...o,
    };
    for (const [k, v] of Object.entries(now)) {
      if (v === null || v === undefined || v === '') q.delete(k);
      else q.set(k, v);
    }
    return plain(u);
  }
  /** (the address stays the page's own state: a reload or a copied link opens the same thing) */
  _keep() {
    try {
      globalThis.history?.replaceState?.(null, '', this.address());
    } catch {
      // (a page with no address of its own)
    }
    this.panel?.refresh();
  }

  /** `secs` it stays, unless it offers something (the panel counts them, from when the page is up). */
  say(text, offer = null, secs = 6) {
    this.note = text ? { text, offer, left: secs } : null;
    this.panel?.refresh();
  }

  // ---------------------------------------------------------------- per step
  update(rdt) {
    const g = this.game, d = this.d;
    if (!d || g.state === 'paused') return this.panel?.update(rdt);
    if (!this.T?.running === !!this.away) {
      // (the Training menu or the Lab plays something: he is theirs until it is over)
      this.away = !this.away;
      this._let();
      if (this.away) this._soft(false);
      else this.stale = true;
    }
    if (this.away) return this.panel?.update(rdt);
    if (this.step === 1) {
      g.debugTimeScale = Math.min(4, 1 / 60 / Math.max(1e-4, rdt));
      this.step = 2;
    } else if (this.step === 2 && g.dt > 0) {
      g.debugTimeScale = 0;
      this.step = 0;
    }
    if (this.p?.debug) this.p.debug.god = true;
    if (this.fresh && d.drawn && !d.drawn.on) {
      // (put on while time stands still: one pose of its own, no time lived)
      d.drawn.owe(0);
      this.fresh = false;
    }
    if (this.ph === 'boot') this._open(rdt);
    else if (this.stale || g.state !== 'boss') {
      // (the title, a respawn, the Lab's own state buttons): the fight again
      this._stand(this.phase || 1);
      if (this.row && this.loop) this._begin();
      else this._idle();
    }
    const dt = Math.min(fin(g.dt), 0.05);
    if (dt > 0 && this.ph !== 'boot') this._live(dt);
    this._look(rdt);
    this.panel?.update(rdt);
  }

  /** The page is up: straight to the fight, and to the row the link names once his model has come. */
  _open(rdt) {
    const g = this.game, d = this.d;
    if (!this.opened) {
      this.opened = true;
      this.phase = this.row ? phaseFor(this.row, this.phase, d) : clamp(Math.round(this.phase || 1), 1, phasesOf(d));
      this._stand(this.phase);
      this._place(this.row);
      this._keep();
    }
    this.t += rdt;
    if (d.glb && !d.glb.ready && this.t < 12) return;
    this.t = 0;
    this._idle();
    if (this.foe === 'fight') this.setFoe('fight');
    else if (this.row) this._begin();
    g.cameraRig?.snap?.(this.p.position);
  }

  _live(dt) {
    const { d, S } = this;
    this.t += dt;
    this.down = gone(d) ? this.down + dt : 0;
    for (const [code, until] of this.keys) {
      if (this.game.time < until) continue;
      this.keys.delete(code);
      this.T?._key?.(code, false);
    }
    this._hands();
    this.axis = null;
    const fight = this.foe === 'fight';
    switch (this.ph) {
      case 'set':
        // both on their marks, still, until each is free: what they were in the middle of is over
        hold(d, dt);
        if (this.placed) this._pin();
        if (gone(d) || this.t > 5) this._again('would not stand free');
        else if (this.t >= (this.placed ? 0.55 : 0.35) && !busy(d) && (this.mine || this.heroFree())) this._near() ? this._go() : this._to('walk');
        break;
      case 'walk':
        // (the hero has walked off: he comes into reach on his own feet)
        calm(d);
        if (this._near() || this.t > 4.5) this._go();
        break;
      case 'run':
        this._run(dt);
        break;
      case 'tail':
        if (!fight) hold(d, dt);
        // (what he threw or brought down is seen to its end)
        if (this.t >= S.tail && !(this.row?.arena && falling(d) && this.t < 4)) this._end();
        break;
      default:
        if (fight) this._fight();
        else this._passive(dt);
    }
    if (this.sprint !== this.wantSprint) {
      this.sprint = this.wantSprint;
      this.T?._key?.('@sprint', !!this.sprint);
    }
    this.wantSprint = false;
  }

  _to(ph) {
    this.ph = ph;
    this.t = 0;
  }

  /** He stands there: he turns to the hero, takes his cuts, never dies. */
  _passive(dt) {
    const d = this.d;
    if (gone(d)) {
      // (a deathblow ends him all the same)
      if (this.down > 3.5) this._stand(this.phase || 1);
      return;
    }
    this._soft(true);
    hold(d, dt);
  }
  /** The game's own fight: nothing is held. When he falls he stands up again in the phase the page was asked for. */
  _fight() {
    const d = this.d;
    if (gone(d)) {
      if (this.down < 4) return;
      this._stand(this.phase || 1);
    }
    if (!d.debug.aiEnabled) d.debug.setAI(true);
  }
  /** His guard down and what else would turn the hero's cuts aside, while he is a target; both as in the fight otherwise. */
  _soft(on) {
    const d = this.d, B = d.barrier;
    this.T?._guardDown?.(on && this.foe !== 'fight');
    if (!B?.open) return;
    if (on) {
      if (B.up) B.open('debug', 2);
      B.openT = Math.max(fin(B.openT), 1);
    } else if (this.shut && !B.up) B.close();
    this.shut = on;
  }

  // ---------------------------------------------------------------- one row, played
  _begin(marks = false) {
    const d = this.d, r = this.row;
    this._let();
    this.S = null;
    this.tries = 0;
    this.late = false;
    paced(d, this.foe === 'fight');
    if (!r) {
      if (this.phase !== d.phase || gone(d) || !cut(d)) this._stand(this.phase || 1);
      this._place(null);
      return this._idle();
    }
    if (this.foe === 'fight') {
      // (he throws it where the fight has brought the two; a phase he is not in, or what only a reset ends, is a fight set up new)
      const fresh = this.phase !== d.phase || gone(d) || !cut(d);
      if (fresh) this._stand(this.phase || 1);
      if (fresh || marks) this._place(r);
      this.placed = false;
      return this._go();
    }
    this.phase = phaseFor(r, this.phase, d);
    this._soft(false);
    if (gone(d) || this.game.state !== 'boss' || !cut(d) || !dress(d, this.phase)) this._stand(this.phase);
    this._bar();
    this._quiet();
    d.debug.setAI(false);
    this.placed = false;
    if (!this.mine && !this._place(r)) return this._again('did not start it');
    this._to('set');
  }
  /** The same row once more from a fight set up new, the arena whole again: he was held by something, or had nothing left to throw. */
  _again(why) {
    if (this.tries++ > 1) return this._refused(why);
    // (refused in a phase he has no use for it in, his street gone in the void: in the last before it that has one)
    const F = this.row.phases;
    if (!F.includes(this.phase)) {
      this.phase = F.findLast((f) => f < this.phase) ?? F[0];
      this._keep();
    }
    this._stand(this.phase);
    this.placed = false;
    if (!this.mine && !this._place(this.row)) return this._refused(why);
    this._to('set');
  }

  _go() {
    const r = this.row, d = this.d;
    this.S = stage(r, this.R);
    this.rest = 0;
    this._to('run');
    let ok = false;
    try {
      if (this.S.ai) calm(d);
      ok = this.S.start();
    } catch (err) {
      console.error('[practice]', r.id, err);
    }
    this._bar();
    // (once in a fight, he says of some: a fight set up new has it again)
    if (!ok) return r.arena && this._lab() ? this._refused('did not start it') : this._again('did not start it');
    r.many = this.S.blows?.() > 1; // (the panel: only then is "first blow" a part of it)
  }
  _lab() {
    return /[?&]stage=lab\b/.test(globalThis.location?.search ?? '');
  }
  _refused(why) {
    const r = this.row;
    if (!this.placed && !this.mine && this.foe !== 'fight') this._place(null); // (nowhere here for it: they stand as for any other)
    this._idle();
    if (r.arena && this._lab()) this.say(`${r.label} needs the boss's own arena: what it throws or brings down is not in the training room`, 'arena');
    else if (r.arena && this.mine) this.say(`${r.label}: nothing of the arena in reach here. AGAIN finds a place for it`);
    else this.say(`${this.d.name ?? 'He'} ${why}: ${r.label}`);
  }

  _run(dt) {
    const { S, d, t, row: r } = this, fight = this.foe === 'fight', chain = this.part === 'chain' && r.kind === 'move' && !r.to && !fight;
    // (a change of phase runs as the fight runs it: Xin Yi's is a fall with his bar empty)
    if (!fight && !r.to) {
      if (S.ai) calm(d);
      else if (chain && t < LONG) this._chain();
      else hold(d, dt);
    }
    if (r.arena && missing(d) && !fight) return this._again('did not start it');
    S.each?.(t, dt);
    // his walk and the hero's run round him: the page's run, until the player takes the stick
    const free = r.foot && (this.mine || (this.hero === 'me' && r.walks));
    if (S.path && !free) this._follow(S.path(t));
    if (r.walks) this._locked(r.name === 'circle' || r.name === 'crowd');
    // (up to its first blow: he stands again from there, once he is on the ground)
    if (this.part === 'first' && S.first?.() && !(d.kit && d.position.y > 0.4)) {
      if (d.kit) d.brain._toFoot(0.4);
      else cut(d);
      if (!busy(d)) return this._to('tail');
    }
    // (as in a fight: the next move comes a step after the last, a breather is longer)
    this.rest = busy(d) ? 0 : this.rest + dt;
    const on = free || (chain ? t < 0.2 || this.rest < 0.1 : S.alive(t));
    if (on && (free || t < (chain ? LONG + 12 : S.max))) return;
    this._to('tail');
  }
  /** He goes on as in a fight: his next move at once, until he takes a breather (or LONG s: some take none). */
  _chain() {
    const d = this.d, b = d.brain;
    if (gone(d)) return;
    if (!d.debug.aiEnabled) d.debug.setAI(true);
    if (d.kit) {
      b.pendingPhase = 0;
      if (d.mode === 'act') b.gapT = 0;
    }
    refill(d, 0.35);
  }

  _end() {
    const d = this.d, r = this.row;
    this.count++;
    this._let();
    if (gone(d)) this._stand(this.phase || 1);
    // (the change has been made: he is in the next phase, unless it plays again)
    if (this.loop && this.foe !== 'fight') return this._begin();
    this._idle();
    if (r?.to) this.phase = d.phase;
    this._keep();
  }
  _idle() {
    this._let();
    this.S = null;
    this.placed = false;
    if (this.foe !== 'fight') this.d.debug.setAI(false);
    this._to('idle');
    this.panel?.refresh();
  }
  /** The page's hands off the hero. */
  _let() {
    for (const code of this.keys.keys()) this.T?._key?.(code, false);
    this.keys.clear();
    this.axis = null;
    if (this.sprint) this.T?._key?.('@sprint', false);
    this.sprint = this.wantSprint = false;
  }

  /** The fight set up new, in phase `n`: he stands, whole, his arena with him. */
  _stand(n) {
    const g = this.game, d = this.d;
    this._let();
    this._soft(false);
    g.world?.restore?.();
    d.reset();
    g.flow?.debug?.toState?.('boss');
    d.debug.setAI(false);
    dress(d, clamp(n, 1, phasesOf(d)));
    this._bar();
    this._quiet();
    this.middle = null;
    const p = g.player;
    if (p?.debug) {
      p.debug.god = true;
      p.debug.infiniteFlasks = true;
      p.debug.heal?.();
    }
    this.stale = false;
  }
  /** What the page itself takes off his bar (a phase put on, his death) is no blow: the HUD counts every loss as one. */
  _bar() {
    const H = this.game.hud;
    if (H) H.bossHpLast = this.d.hp;
  }
  /** A phase put on is not a phase won: its banner is not shown, its music plays. */
  _quiet() {
    const F = this.game.flow, d = this.d;
    if (!F?.queue) return;
    F.queue = F.queue.filter((n) => !/^dragon:phase\d$/.test(n));
    const two = d.phase >= 2;
    if (F.phase2 !== two || this.music !== two) this.game.audio?.setMusic?.(two ? 'boss2' : 'boss');
    F.phase2 = this.music = two;
  }

  // ---------------------------------------------------------------- the marks
  /** The ground they stand on: the clear place nearest the middle of the arena, or for what needs a piece of it the nearest with
   *  one in his reach. */
  _ground(r, half) {
    const T = this.T, W = this.game.world, q = { x: 0, y: 0, z: 0 }, wide = WIDE[familyOf(this.d)];
    const free = (x, z, m) => {
      [q.x, q.z] = [x, z];
      W?.resolve?.(q, m, Infinity);
      return Math.hypot(q.x - x, q.z - z) < 0.25;
    };
    const both = ([x, z]) => free(x, z - half, wide) && free(x, z + half, 0.6);
    if (r?.arena && !r.to) return [[this.c.x, this.c.z], ...places(this.d, r, half)].find((c) => both(c) && fits(this.d, r, { him: { x: c[0], z: c[1] - half }, hero: { x: c[0], z: c[1] + half } })) ?? null;
    // (one place for every row, until a row's own distance does not fit there)
    const ok = (c) => both(c) && !T?._crowded?.(c[0], c[1] - half) && !T?._crowded?.(c[0], c[1] + half);
    if (this.middle && ok(this.middle)) return this.middle;
    const all = places(this.d, null, half);
    return (this.middle = all.find(ok) ?? all.find(both) ?? all[0]);
  }
  /** Both on their marks: he looks down the ground at the hero, who stands where the row wants him. False: nowhere here for it. */
  _place(r) {
    const { d, game: g } = this, p = this.p, half = (this.dist || r?.dist || { duelist: 3.4, machine: 8, wyrm: 10 }[familyOf(d)]) / 2, at = this._ground(r, half);
    if (!at) return false;
    const [x, z] = ([this.c.x, this.c.z] = at);
    this.mark = { him: { x, z: z - half }, hero: { x, z: z + half } };
    if (d.kit || d.h) d.position.y = 0;
    this._pin(true);
    const far = Math.hypot(p.position.x - x, p.position.z - z - half);
    if (far > 0.02) p.debug?.teleport?.(x, z + half);
    p.yaw = Math.PI;
    p.debug?.heal?.();
    d.posture = 0;
    d.emitPosture?.(true);
    this.base = 0;
    if (far > 1.5) {
      g.cameraRig?.snap?.(p.position);
      this.eye = null;
    }
    if (!this.unlocked) p.takeLock?.();
    return (this.placed = true);
  }
  _pin(first = false) {
    const d = this.d, p = this.p, m = this.mark.him, h = this.mark.hero;
    if (first) this.pins = 0;
    d.position.x = m.x;
    d.position.z = m.z;
    d.yaw = 0;
    if (first && d.object3d) d.object3d.rotation.y = 0;
    if (d.h) d.h.show?.(m.x, m.z, 0);
    // (thrown or pushed off his mark by the last one: back on it once he is on his feet; twice, or something there holds him off)
    if (!first && this.pins < 2 && this.heroFree() && Math.hypot(p.position.x - h.x, p.position.z - h.z) > 0.4) {
      this.pins++;
      p.debug?.teleport?.(h.x, h.z);
      p.yaw = Math.PI;
      this.t = Math.min(this.t, 0.3);
    }
  }
  /** Is he near enough for the row to be worth starting where the two stand? */
  _near() {
    const m = this.mine ? reach(this.row, this.d) : null, p = this.p.position, h = this.d.position;
    return m === null || Math.hypot(p.x - h.x, p.z - h.z) <= m;
  }

  // ---------------------------------------------------------------- the hero's hands
  _runner() {
    const P = this;
    return {
      get d() {
        return P.d;
      },
      get p() {
        return P.p;
      },
      c: P.c,
      heroFree: () => P.heroFree(),
      tap: (code, secs = 0.05) => {
        P.T?._key?.(code, true);
        P.keys.set(code, P.game.time + secs);
      },
      set: (x, z, yaw) => {
        P.p.debug.teleport(x, z);
        P.p.yaw = yaw;
        P.game.cameraRig?.snap?.(P.p.position);
      },
    };
  }

  /** The stick: the player's own first, turned to the camera's side; else where the page walks him. */
  _input(inp) {
    const own = inp.moveAxis.bind(inp), roll = inp.dodgeToward?.bind(inp);
    const turn = (x, y) => {
      if (!this.side || !this.eye) return { x, y };
      const s = Math.sin(this.eye.h), c = Math.cos(this.eye.h);
      return { x: x * c - y * s, y: x * s + y * c };
    };
    this.stick = own;
    inp.moveAxis = () => {
      const a = own();
      return a.x || a.y ? turn(a.x, a.y) : this.axis ?? a;
    };
    if (roll) {
      inp.dodgeToward = (x, y) => {
        const a = turn(x, y);
        roll(a.x, a.y);
      };
    }
  }
  _hands() {
    const I = this.game.input, a = this.stick();
    if (I.actPressed?.('lockOn')) this.unlocked = !!this.p.lockOn; // (let go by the player: not taken again)
    if (this.mine || !(a.x || a.y || (!this.keys.size && ACTS.some((k) => I.actPressed?.(k))))) return;
    this.mine = true;
    this.panel?.refresh();
  }
  /** Run him along a path: what the path does now, and back onto it. */
  _follow(P) {
    this.axis = null;
    if (!P) return;
    const p = this.p.position, k = 3.5, x = P.vx + (P.x - p.x) * k, z = P.vz + (P.z - p.z) * k, v = Math.hypot(x, z);
    if (v < 0.25) return;
    this.wantSprint = v > (this.sprint ? 4.4 : 4.9);
    const share = Math.min(1, v / (this.wantSprint ? 7.2 : 4.6)) / v;
    this.axis = { x: x * share, y: -z * share };
  }
  _locked(on) {
    const p = this.p;
    if (this.unlocked || !!p.lockOn === on || this.mine) return;
    if (on) p.takeLock?.();
    else p._setLock?.(false);
  }

  // ---------------------------------------------------------------- the camera's sides
  /** Beside him instead of above the hero (game.viewOverride): low, near, the two of them in it. The stick turns with it. */
  _look(rdt) {
    if (!this.side) return;
    const { d, game: g } = this, h = d.position, p = this.p.position, V = VIEW[familyOf(d)];
    const yaw = this.base + (SIDES[this.side] * Math.PI) / 180, gap = Math.hypot(p.x - h.x, p.z - h.z), far = gap > 14, air = Math.max(0, fin(d.h ? d.h.alt : h.y));
    const k = far ? 0 : 0.42, zoom = fin(g.cameraRig?.targetDistance / g.cameraRig?.defaultDistance, 1);
    const want = { x: h.x + (p.x - h.x) * k, y: V.y + air * 0.6, z: h.z + (p.z - h.z) * k, dist: (V.dist + (far ? 6 : gap) * V.gap + air * 0.7) * clamp(zoom, 0.4, 2.5), h: yaw };
    const E = (this.eye ??= { ...want }), f = 1 - Math.exp(-7 * Math.max(0, rdt));
    for (const c of ['x', 'y', 'z', 'dist']) E[c] += (want[c] - E[c]) * f;
    E.h = yaw;
    // (a narrow screen: from further off, so both stay in it; the menu open beside them: they stand in the middle of what is left)
    const w = fin(globalThis.innerWidth, 1280), ratio = w / fin(globalThis.innerHeight, 720), D = E.dist * Math.max(1, 1 / ratio);
    const aside = this.panel?.open && w > 900 ? (MENU / w) * D * Math.tan(((fin(g.camera?.fov, 32) / 2) * Math.PI) / 180) * ratio : 0;
    const s = Math.sin(yaw), c = Math.cos(yaw), up = 0.3, r = D * Math.cos(up), x = E.x + c * aside, z = E.z - s * aside;
    g.viewOverride = { pos: { x: x + s * r, y: E.y + D * Math.sin(up), z: z + c * r }, target: { x, y: E.y, z }, focus: { x: E.x, y: 0, z: E.z } };
  }

  /** What is on, for the panel and the tests. */
  now() {
    return { ph: this.ph, row: this.row?.id ?? null, phase: this.d.phase, version: this.version, doing: doing(this.d), count: this.count };
  }
}

/** A readable link: `do=move:x`, not `do=move%3Ax`. */
const plain = (u) => u.toString().replace(/%3A/gi, ':').replace(/%2C/gi, ',');
