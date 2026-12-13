// Read combat clocks, never pose time. A held contact or hitstop can freeze the
// drawn pose while the simulation advances. Active windows alone are not hits.
const title = id => String(id || 'Unknown').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase());
const states = {
  block: 'Guard', run: 'Move', foot: 'Move', stagger: 'Interrupted', knockdown: 'Interrupted',
  guardBreak: 'Interrupted', bounce: 'Interrupted', broken: 'Interrupted',
};

// Keep the recorded move IDs intact, including the finisher sequence prefix.
// Expand only the UI caption so old and new recordings read the same way.
export function actionCaption(phase) {
  const name = phase.name.replace(/^db:(.)/i, (_, c) => 'Finisher · ' + c.toUpperCase());
  return phase.beat ? name + ' · ' + phase.beat : name;
}

export function actionPhase(actor, game) {
  const hero = actor === game.player;
  const state = hero ? actor.state : actor.mode ?? actor.state;
  const out = {
    label: states[state] ?? title(state), name: title(state), beat: null,
    // Whether the hero's current state accepts a guard press. A new attack
    // requires a separate chain window. Neither flag predicts queued inputs.
    cancel: hero && actor._canGuard ? actor.db?.phase !== 'combo' && actor._canGuard() : null,
    chain: null, hitstop: game.hitstopTimer > 0,
  };
  if (hero) {
    const a = actor.atk;
    if (!a?.def || (state !== 'attack' && state !== 'heavy')) return out;
    const d = a.def, end = d.windup + d.active;
    out.name = d.label || title(d.name ?? d.kind);
    out.beat = d.combo > 0 ? d.combo : null;
    out.chain = !a.pending && !a.wstop && a.t >= end + (d.chain ?? 0) * d.recovery;
    if (a.pending) out.label = 'Windup';
    else if (a.t < d.windup) out.label = a.shaped && a.lunge != null ? 'Commit' : 'Windup';
    else if (a.t <= end) out.label = 'Active';
    else out.label = out.chain ? 'Recovery' : 'Follow-through';
    return out;
  }

  const brain = actor.brain, a = brain?.act;
  // Wyrm actions use named subphases. The Hauler drives its fold and travel
  // stages separately from its robot melee list. Read both from the sim.
  if (brain?.action?.phase) {
    out.name = title(brain.action.name);
    out.label = title(brain.action.phase);
  } else if (actor.h && actor.move?.stage) {
    const move = actor.move;
    out.name = move.def?.label || title(move.name);
    out.label = title(move.stage);
    if (move.def?.kind === 'melee' && Array.isArray(move.def.hits)) {
      const i = move.def.hits.findIndex((_, ix) => !move.struck[ix]);
      out.beat = i < 0 ? null : i + 1;
      // A struck hit is a discrete resolution, not a guessed active window.
      out.label = i < 0 ? 'Recovery' : move.flashed[i] ? 'Commit' : 'Windup';
    }
  } else if (state === 'react') {
    const kind = brain?.react?.kind;
    out.name = title(kind ?? state);
    out.label = ['backstep', 'sidestep'].includes(kind) ? 'Move' : actor.guarding ? 'Guard' : 'Interrupted';
  } else if (state === 'foot') {
    const velocity = actor.pilot?.groundVel;
    if (brain?.wardK > 0.5) out.label = 'Guard';
    else if (velocity && Math.hypot(velocity.x, velocity.z) < 0.01) out.label = 'Idle';
    out.name = 'Footwork';
  } else if (state === 'act' && Array.isArray(a?.beats)) {
    // Match duelist/brain.js on the realised beats, including shifted holds,
    // authored feints and releases converted to melee at close range.
    out.name = a.def?.label || title(a.name);
    const index = a.beats.findIndex(b => a.t < b.end + 1e-6);
    const b = a.beats[index];
    if (!b) {
      const last = a.beats.at(-1);
      out.label = last && !last.feint && a.t < last.impact + last.F ? 'Follow-through' : 'Recovery';
    }
    else if (a.t < b.start && index > 0) out.label = 'Follow-through';
    else {
      out.beat = index + 1;
      if (b.feint) out.label = 'Feint';
      else if (a.t < b.impact) out.label = b.flashed || actor.guarding === false ? 'Commit' : 'Windup';
      else if (b.def.cast || (b.def.release && !b.cut)) out.label = 'Release';
      else out.label = 'Active';
    }
  }
  return out;
}

function pointOf(v) {
  return v && Number.isFinite(v.x + v.y + v.z) ? [v.x, v.y, v.z] : undefined;
}

// Drain once per presentation frame, which can contain multiple simulation ticks.
// Only combat:answer and enemy HP changes carry damage. player:hurt, hitDragon,
// flurryHit and counter often describe those same exchanges a second time.
export function watchEvents(game) {
  const queue = [], subscriptions = [];
  let hp = game.dragon.hp, parry, clash, contact;
  function on(event, handler) {
    subscriptions.push(game.events.on(event, handler));
  }
  function add(type, label, target, damage, point) {
    const event = { type, label, target };
    if (Number.isFinite(damage)) event.damage = Math.max(0, damage);
    if (point) event.point = point;
    queue.push(event);
    return event;
  }
  for (const type of ['tell', 'flash']) {
    on('combat:' + type, e => add(type, title(type) + ' · ' + title(e.attack), 'player', null, pointOf(e)));
  }
  on('player:parry', e => { parry = pointOf(e); });
  on('combat:clash', e => {
    // A trade can originate with either fighter. Only the player's defensive
    // trade has a second combat:answer record.
    clash = add('clashed', 'Clash', 'boss', 0, pointOf(e));
  });
  on('combat:answer', e => {
    if (e.result === 'clashed' && clash) {
      clash.target = 'player';
      clash = null;
      return;
    }
    const label = e.perfect ? 'Perfect parry' : title(e.result);
    add(e.result, label + ' · ' + title(e.attack), 'player', e.damage, e.result === 'parried' ? parry : undefined);
    parry = null;
  });
  on('dragon:hurt', e => {
    // Phase gates and overkill can reduce the nominal damage.
    const after = e.hp ?? game.dragon.hp;
    contact = add('hit', 'Hit · ' + title(e.part ?? 'boss'), 'boss', hp - after);
    hp = after;
  });
  on('dragon:guard', e => {
    contact = add('guarded', e.deflect ? 'Deflected' : 'Guarded', 'boss', 0);
  });
  on('player:hitDragon', e => {
    const point = pointOf(e.point);
    if (contact && point) contact.point = point;
    contact = null;
  });
  return {
    drain() {
      hp = game.dragon.hp;
      parry = clash = contact = null;
      return queue.splice(0);
    },
    dispose() {
      for (const off of subscriptions.splice(0)) off();
    },
  };
}

// Gameplay time can freeze or slow during impact. Keep wall-clock playback
// separate. A delta belongs to the frame which follows that interval. The
// first delta is therefore the hold between the last frame and a new loop.
export function playbackClock(take){
  const {frames,fps}=take;
  if(frames[0].displayDt==null)return {
    variable:false,seconds:i=>i/fps,
    advance:(i,dt)=>Math.floor(i+Math.max(0,dt)*fps)
  };
  const times=[0];
  for(let i=1;i<frames.length;i++)times.push(times[i-1]+frames[i].displayDt);
  const duration=times.at(-1)+frames[0].displayDt;
  function advance(i,dt){
    const time=times[i]+Math.max(0,dt);
    const loops=Math.floor(time/duration);
    const t=time-loops*duration;
    let lo=0,hi=times.length;
    while(lo+1<hi){
      const mid=(lo+hi)>>1;
      if(times[mid]<=t)lo=mid;
      else hi=mid;
    }
    return loops*frames.length+lo;
  }
  return {variable:true,seconds:i=>times[i],advance};
}
