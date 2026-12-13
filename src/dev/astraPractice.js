// ADR-astra-practice. The Lab places the fighters and fires one move. Only the player answers.
import { RUSH_KEY, rushUrl } from '../game/rush.js';

export const lessons = [
  { id: 'guard', level: 'ash', move: 'plumThrust', title: 'White · guard', goal: 'blocked',
    cue: 'Face the thrust. Hold {block} early, then release to refill guard.' },
  { id: 'step', level: 'ash', move: 'plumThrust', dist: 6.5, title: 'Footwork · sprint', goal: 'step',
    cue: 'Sprint sideways with {move} + {sprint} as he winds up. Keep moving.' },
  { id: 'parry', level: 'ash', move: 'plumThrust', title: 'White · parry', goal: 'parried',
    cue: 'Tap {block} once just before the point reaches you.' },
  { id: 'trade', level: 'ash', move: 'plumThrust', dist: 2.2, title: 'White · clash', goal: 'clashed',
    cue: 'Press {attack} so your cut meets his blade during the thrust.' },
  { id: 'blue', level: 'ash', move: 'fallingAsh', dist: 1.9, title: 'Blue · counter', goal: 'parried',
    cue: 'Watch the overhead cut. Tap {block} as it falls to trigger the counter.' },
  { id: 'draw', level: 'grove', move: 'oneBreath', dist: 4.5, title: 'Blue · the draw', goal: 'parried',
    cue: 'Tap {block} on the scabbard flash or click. Holding guard breaks it.' },
  { id: 'thrust', level: 'ash', move: 'piercingAsh', dist: 3.2, title: 'Red thrust · Mikiri', goal: 'mikiri',
    cue: 'Aim {move} straight at him and press {dodge} into the point as it lands.' },
  { id: 'dodge', level: 'cinderwood', move: 'tail', title: 'Red · tail sweep', goal: 'perfectDodge',
    cue: 'Guard fails. Press {dodge} just before contact for a perfect dodge.' },
  { id: 'charge', level: 'cinderwood', move: 'blackMaw', title: 'Black · charged bite', goal: 'perfectDodge',
    cue: 'Wait through the hold. Press {dodge} as the jaws snap. Guard breaks.' },
  { id: 'breath', level: 'cinderwood', move: 'breath', wyrmDist: 10, title: 'Fire · sustained breath', goal: 'blocked',
    cue: 'Face the mouth. Hold {block} to reduce damage. Some gets through. No parry.' },
  { id: 'clash', level: 'ring', move: 'heavenTide', dist: 6, title: 'Blue · beam clash', goal: 'lock',
    cue: 'Tap {block} as the beam arrives. In the lock, tap {attack} repeatedly.',
    until: t => t.t > 3 && !t.moving() && t.heroFree() && !t.d.ki?.busy, max: 16 },
];

export function adviceFor(level, { attack, tell, stream, kind }) {
  if (attack === 'burn') return 'Burn keeps ticking. Get clear and heal with {flask}.';
  if (attack === 'bladeLock') return 'In the lock, tap {attack} repeatedly to push back.';
  if (attack === 'burningGround') return 'Get off the burning ground before it ticks again.';
  if (level === 'grove' && attack === 'oneBreath') return 'Tap {block} at the scabbard flash. Holding breaks guard.';
  if (level === 'ring' && attack === 'heavenTide') return 'Parry the beam with {block}, then tap {attack} rapidly.';
  if (level === 'interchange' && attack === 'charge') return 'Sprint sideways with {sprint} to clear the truck.';
  if (level === 'interchange' && attack === 'missiles') return 'Keep moving away from the marked landing spots.';
  if (level === 'city' && attack === 'meteor') return 'Leave the landing circle before he hits the ground.';
  if (kind === 'beam') return tell === 'blue' ? 'Tap {block} as the beam first reaches you.' : 'Move across the beam and roll with {dodge} as it fires.';
  if (level === 'cinderwood') {
    if (attack === 'quakeRock') return 'Watch the ground ring. Move clear before the rock lands.';
    if (attack === 'breath') return 'Step out. Face it and hold {block} to take less. No parry.';
    if (stream && kind === 'fire') return 'Keep moving out of the fire. A roll only covers part of it.';
    if (attack === 'fireball') return 'Leave the landing spot or roll with {dodge} at impact.';
    if (attack === 'tail') return 'Roll through the sweeping tail with {dodge}. Guard fails.';
    if (attack === 'blackMaw') return 'Wait for the jaws to snap, then roll with {dodge}.';
  }
  if (tell === 'red' && ['piercingAsh', 'piercingPalm', 'tapStone'].includes(attack))
    return 'Move toward the thrust and tap {dodge} for Mikiri.';
  if (stream) return 'Move clear before the next hit lands.';
  return {
    normal: 'Face the blow and hold {block}, or dodge with {dodge}.',
    blue: 'Face the heavy blow. Tap {block} just before impact.',
    red: 'Guard fails. Leave the danger zone or dodge with {dodge}.',
    black: 'Guard breaks. Wait for the release and dodge with {dodge}.',
  }[tell];
}

export function promptText(game, text) {
  const pad = game.gamepad, keys = game.input.bindings;
  return text?.replace(/\{(\w+)\}/g, (_, action) => {
    if (pad?.active) return action === 'move' ? 'LS' : pad.actionText(action) || action;
    if (game.touch?.active) return ({ move: 'stick', block: 'BLOCK', pause: '||', sprint: 'stick rim' })[action] || action;
    return action === 'move' ? keys.moveText() : keys.keyText(action);
  });
}

export function practicePlan(search) {
  const q = new URLSearchParams(search);
  // Rush and the Lab's own scripted takes keep sole control of their pages.
  if (['rush', 'training', 'show', 'lab', 'hauler'].some(k => q.has(k))) return new Practice(null);
  const lesson = lessons.find(x => x.id === q.get('drill')) ?? (q.has('level') || q.get('drill') === 'field' ? null : lessons[0]);
  return new Practice(lesson);
}

// A quake rock can land before a perfectly answered sweep. Show both outcomes.
export function verdict(lesson, attempt) {
  const focus = attempt.answers.filter(a => a.attack === lesson.move);
  const extra = attempt.answers.find(a => a.attack !== lesson.move && a.result === 'hit');
  const result = response(lesson, attempt, focus);
  if (!extra) return result;
  return result + (extra.attack === 'quakeRock' ? ' · hit by debris' : ' · another hit landed');
}

function response(lesson, { mikiri, stepped, rolled, fired, lock, clash }, answers) {
  if (lesson.goal === 'lock' && lock === 'won') return 'Beam clash won';
  if (lesson.goal === 'lock' && lock === 'lost') return 'Lock lost · tap attack faster';
  if (!fired) return 'No cue yet';
  if (answers.some(a => a.result === 'hit')) return 'Hit · try again';
  if (lesson.goal === 'clashed' && clash) return 'Blades clashed';
  if (lesson.goal === 'step') return stepped && !rolled && !answers.length ? 'Clear sidestep' : 'Try moving sideways';
  if (lesson.goal === 'mikiri') return mikiri ? 'Mikiri' : 'Roll straight in';
  const result = answers[0]?.result;
  if (result === lesson.goal) return { clashed: 'Blades clashed', blocked: 'Guard held', parried: 'Parried', perfectDodge: 'Perfect dodge' }[result];
  if (lesson.goal === 'lock') return 'Parry the first contact';
  if (result === 'blocked' && lesson.id === 'draw') return 'Guard broken · tap on the flash';
  if (result === 'blocked' && lesson.id === 'charge') return 'Guard broken · roll instead';
  if (result === 'perfectDodge') return 'Perfect dodge · try the target response';
  return { blocked: 'Blocked · tap later', parried: 'Parried · hold earlier', dodged: 'Dodged · try later' }[result] || 'No contact';
}

// A drill accepts a held guard before the cue and after contact. Waiting for idle
// here would turn a correct hold into the Lab's settle / completion timeout.
function lessonRunner(game) {
  // Reuse the installed Lab's Training class without importing its async module graph a second time.
  const Training = game.lab.training.constructor;
  class LessonRunner extends Training {
    _heroFree() {
      return this.p?.state === 'block' || super._heroFree();
    }
  }
  return new LessonRunner(game);
}

// Only offer a return for a coherent, unfinished scored run. Never give Rush the
// real session here. Even its constructor can remove a completed or stale run.
function savedRush(raw, levels = []) {
  let s;
  try { s = JSON.parse(raw); } catch { return null; }
  if (s?.v !== 1 || s.done !== false || s.void !== null || typeof s.live !== 'boolean' || typeof s.id !== 'string') return null;

  const count = n => Number.isSafeInteger(n) && n >= 0;
  if (!count(s.index) || !count(s.deaths) || !count(s.flasks) || !Number.isFinite(s.levelMs) || s.levelMs < 0) return null;
  const { order, index, splits } = s;
  if (!Array.isArray(order) || index >= order.length || order.length > levels.length ||
      new Set(order).size !== order.length || !order.every(id => levels.some(l => l.id === id))) return null;
  if (!Array.isArray(splits) || splits.length !== index ||
      !splits.every((split, i) => split?.level === order[i] && split.eligible !== false &&
        count(split.timeMs) && count(split.deaths))) return null;
  return { level: levels.find(l => l.id === order[index]), live: s.live };
}

class Practice {
  // Only Exit can inspect the scored key. The field's own Rush stays on its separate key.
  session(storage) {
    this.readRush = () => storage?.getItem(RUSH_KEY);
    if (!storage || this.lesson) return null;
    return {
      getItem: k => storage.getItem('practice.' + k),
      setItem: (k, v) => storage.setItem('practice.' + k, v),
      removeItem: k => storage.removeItem('practice.' + k),
    };
  }

  constructor(lesson) {
    this.lesson = lesson;
  }

  fieldUrl(href) {
    const url = new URL(href);
    url.searchParams.set('drill', 'field');
    url.searchParams.delete('stage');
    return url.href;
  }

  // Check again on click, including after browser history restores this page.
  // A changed destination or death warning needs a fresh click.
  refreshExit() {
    let raw;
    try { raw = this.readRush?.() ?? null; } catch {
      if (!this.resume) return false;
      this.exit.textContent = 'Retry';
      this.hint.textContent = 'Could not check your saved Rush. Try again.';
      this.lastRush = undefined;
      return true;
    }
    if (raw === this.lastRush) return false;
    this.lastRush = raw;
    const saved = raw && savedRush(raw, this.game.levels);
    if (!saved && !this.resume) return false;
    this.resume = saved;
    this.exit.textContent = saved ? 'Resume Rush' : 'Exit';
    this.exit.setAttribute('aria-describedby', saved ? 'astra-rush-return' : '');
    this.hint?.remove();
    if (this.note) {
      this.note.style.whiteSpace = saved ? 'normal' : 'nowrap';
      this.note.style.width = saved ? 'max-content' : '';
      this.note.style.maxWidth = saved ? 'calc(100vw - 24px)' : '';
    }
    if (saved) {
      const hint = this.hint = document.createElement('small');
      hint.id = 'astra-rush-return';
      hint.style.display = 'block';
      hint.textContent = saved.level.name + (saved.live ? ' · Resuming mid-fight counts as one death.' : '');
      this.exit.parentNode.append(hint);
    }
    return true;
  }

  leave() {
    if (this.refreshExit()) return;
    const url = new URL(location.href);
    if (this.resume) {
      // Lab, technique and other practice switches could void the resumed run.
      url.search = url.hash = '';
      location.assign(rushUrl(this.resume.level.id, url.href));
      return;
    }
    for (const key of ['astraPractice', 'drill', 'stage', 'rush']) url.searchParams.delete(key);
    location.assign(url.href);
  }

  advice(kill) {
    const source = this.source?.attack === kill.attack ? this.source : kill;
    return promptText(this.game, adviceFor(this.game.level.id, source));
  }

  mount(game) {
    this.game = game;
    game.eligibility.void('lab');
    game.events.on('player:hurt', e => { if (e.hp <= 0) this.kind = e.kind; });
    game.events.on('combat:answer', e => {
      if (e.dead) this.source = { ...e, kind: this.kind };
      if (this.runner?.ph === 'run') this.answers.push(e);
    });
    game.events.on('game:retry', () => { this.kind = this.source = null; });
    const style = document.createElement('style');
    style.textContent = `
      #astra-field { position:fixed; top:env(safe-area-inset-top,0px); left:50%; transform:translateX(-50%);
        z-index:30; background:#17130fef; color:#efd29d; font:12px/1.5 monospace; white-space:nowrap;
        box-sizing:border-box; padding:0 8px; pointer-events:auto }
      .ab-title.gm > #astra-field { z-index:auto }
      @media(max-width:1180px) {
        .ab-title.gm > #astra-field { position:static; transform:none; flex:none; align-self:center;
          text-align:center; margin-bottom:5px; max-width:100% !important }
      }
      @media(max-width:540px) {
        .ab-title.gm > #astra-field ~ .gm-top { flex-wrap:wrap; justify-content:center; gap:6px 14px }
        .ab-title.gm > #astra-field ~ .gm-top .gm-corner { flex-wrap:wrap; justify-content:center; gap:4px }
      }
      .ab-banner .recap.on { white-space:normal; overflow-wrap:anywhere; padding:0 3vw; color:#ddd6c8 }
      #astra-practice { position:fixed; z-index:18; top:18%; left:2vw; width:min(350px,42vw);
        box-sizing:border-box; padding:10px 13px; border-left:2px solid #dcad68; color:#fff7df;
        background:#100e0df0; font:14px/1.38 Consolas,monospace; pointer-events:none }
      #astra-practice strong { color:#f6c47b; font-size:.9em; letter-spacing:.06em }
      #astra-practice div { margin:5px 0 }
      #astra-practice small:not([hidden]) { display:block; color:#c7c3b9 }
      #astra-practice button { pointer-events:auto; background:#26221d; color:#ffe2ae; cursor:pointer;
        border:1px solid #77634a; font:inherit; padding:5px 8px; margin:4px 5px 2px 0 }
      #astra-practice button:focus-visible, #astra-practice button:hover { outline:1px solid #ffdba6 }
      @media(max-width:650px) { #astra-practice { width:96vw; font-size:12px; padding:6px 8px; top:16% } }
      @media(max-height:500px) { #astra-practice { width:36vw; font-size:11px; padding:4px 6px; top:12% }
        #astra-practice button { padding:4px 5px; margin-right:3px }
        .ab-banner .recap.on { margin-top:58px; line-height:14px } }
    `;
    document.head.append(style);
    if (!this.lesson) {
      const note = document.createElement('aside');
      note.id = 'astra-field';
      note.textContent = 'PRACTICE · no saved progress ';
      const exit = document.createElement('button');
      exit.style.cssText = 'background:#26221d;color:#ffe2ae;border:1px solid #77634a;font:inherit;cursor:pointer';
      exit.textContent = 'Exit';
      exit.onclick = () => this.leave();
      note.append(exit);
      document.body.append(note);
      this.note = note;
      this.title = document.querySelector?.('.ab-title.gm');
      this.exit = exit;
      this.refreshExit();
      return;
    }
    this.runner = lessonRunner(game);
    this.panel = document.createElement('section');
    this.panel.id = 'astra-practice';
    document.body.append(this.panel);
    const add = tag => this.panel.appendChild(document.createElement(tag));
    this.heading = add('strong');
    this.cue = add('div');
    this.status = add('div');
    this.status.setAttribute('role', 'status');
    this.controls = add('small');
    this.buttons = add('nav');
    const button = (label, fn) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.onpointerdown = e => e.stopPropagation();
      b.onmousedown = e => e.stopPropagation();
      b.onclick = () => { b.blur(); fn(); };
      this.buttons.append(b);
      return b;
    };
    this.retry = button('Start', () => this.run());
    button('Next', () => this.next());
    button('Field', () => location.assign(this.fieldUrl(location.href)));
    this.exit = button('Exit', () => this.leave());
    this.refreshExit();
    game.events.on('combat:clash', () => { if (this.runner.ph === 'run') this.clash = true; });
    game.events.on('player:mikiri', () => { if (this.runner.ph === 'run') this.mikiri = true; });
    game.events.on('player:lock', e => { if (this.runner.ph === 'run') this.lock = e.phase; });
    game.events.on('game:retry', () => { this.resetPending = true; });
    this.attempt = 0;
    this.ready();
  }

  ready() {
    const game = this.game;
    this.runner.stop();
    this.running = this.resetPending = false;
    this.hold = 0;
    this.firstPoll = true;
    this.result = '';
    game.flow.debug.toState('boss');
    game.dragon.debug.setAI(false);
    this.origin = game.dragon.position.clone();
    this.facing = game.dragon.yaw;
    const gap = this.lesson.level === 'cinderwood' ? 6 : 3;
    game.player.debug.teleport(this.origin.x + Math.sin(this.facing) * gap, this.origin.z + Math.cos(this.facing) * gap);
    game.cameraRig.snap(game.player.position);
    this.paint();
  }

  next() {
    const url = new URL(location.href);
    url.searchParams.set('drill', lessons[(lessons.indexOf(this.lesson) + 1) % lessons.length].id);
    location.assign(url.href);
  }

  run() {
    if (this.game.state !== 'boss' || this.running) return;
    this.hold = 0;
    this.game.flow.moves.reset();
    this.running = true;
    this.attempt++;
    this.answers = [];
    this.lock = null;
    this.clash = this.mikiri = this.stepped = this.rolled = this.fired = false;
    this.result = '';
    this.runner.run({
      ...this.lesson, answer: 'none', god: false, streak: 0, tail: 0.25,
      at: t => {
        t.d.position.copy(this.origin);
        t.d.yaw = this.facing;
      },
      go: t => {
        if (this.lesson.goal === 'lock' && t.d.phase !== 3) t.d.debug.setForm(3);
        this.start = t.p.position.clone();
        this.fired = t.d.debug.trigger(this.lesson.move) !== false;
      },
      tick: t => {
        if (t.p.state === 'roll') this.rolled = true;
        if (t.p.state === 'sprint' && Math.abs(t.p.position.x - this.start.x) > 0.8) this.stepped = true;
      },
    });
    this.paint();
  }

  update(dt) {
    const g = this.game;
    if (!this.lesson) {
      // On narrow titles, make space in the layout. A fixed notice can
      // otherwise cover the logo and the buttons in the top corner.
      if (this.title) {
        const host = g.state === 'title' ? this.title : document.body;
        if (this.note.parentNode !== host) host.prepend(this.note);
      }
      const hidden = !['title', 'paused', 'dead', 'victory'].includes(g.state);
      if (this.note.hidden !== hidden) this.note.hidden = hidden;
      return;
    }
    if (this.resetPending && g.state !== 'paused') this.ready();
    const hidden = g.state !== 'boss' || g.lab.open;
    if (this.panel.hidden !== hidden) this.panel.hidden = hidden;
    if (this.panel.hidden) {
      this.hold = 0;
      return;
    }
    // Each gesture starts here. A pad held across navigation reports a press on its first poll.
    const pressed = g.input.actPressed('interact') && !(this.firstPoll && g.gamepad?.active);
    this.firstPoll = false;
    if (this.running) {
      this.runner.update(dt);
      if (this.runner.ph === 'done') {
        this.running = false;
        this.result = verdict(this.lesson, this);
        this.runner.stop();
        this.paint();
      }
    } else if (pressed || (this.hold && g.input.act('interact'))) {
      this.hold += dt;
      if (this.hold >= 0.65) { this.hold = 0; this.next(); }
    } else if (this.hold) this.run();
    const device = g.gamepad?.active ? g.gamepad.layout : g.touch.active ? 'touch' : 'keys';
    const key = device + ':' + g.input.bindings.version + ':' + g.prefs.get('hud');
    if (this.key !== key) { this.key = key; this.paint(); }
  }

  paint() {
    const g = this.game, l = this.lesson;
    const text = s => promptText(g, s);
    this.heading.textContent = `PRACTICE  ${lessons.indexOf(l) + 1}/${lessons.length}  ·  ${l.title}`;
    this.cue.textContent = text(l.id === 'step' && g.touch.active && !g.gamepad?.active
      ? 'Push the stick sideways to the rim as he winds up. Keep sprinting.' : l.cue);
    this.status.textContent = this.running || this.result
      ? `#${this.attempt}  ${this.result || g.flow.moveLabel(l.move)}`
      : 'No saved progress';
    this.buttons.hidden = this.running;
    this.controls.hidden = this.running;
    this.retry.textContent = this.attempt ? 'Retry' : 'Start';
    this.controls.textContent = text((g.touch.active && !g.gamepad?.active ? '' : 'Tap {interact} to play · hold for next\n') +
      '{pause} Settings · tell labels, shake, HUD size');
    this.controls.style.whiteSpace = 'pre-line';
    this.panel.style.fontSize = `clamp(11px, ${14 * g.prefs.get('hud')}px, min(4vw, 3.4vh))`;
  }
}
