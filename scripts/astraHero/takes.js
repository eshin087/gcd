export const shots={
 brace:{dist:4,frames:100,guardReview:true,blockFrames:65},
 guard:{dist:2.5,frames:150,boss:'crane',guardReview:true,blockFrames:97},
 parry:{dist:2.1,frames:177,boss:'plumThrust',guardReview:true,counter:true},
 deflect:{dist:2.1,frames:105,boss:'plumThrust',guardReview:true},
 mistime:{dist:2.1,frames:110,boss:'plumThrust',guardReview:true,blockFrames:9},
 break:{dist:2.5,frames:210,boss:'lotus',guardReview:true,blockFrames:80},
 guardstep:{dist:4.5,frames:120,guardReview:true,blockFrames:84},
 guardlink:{dist:2.1,frames:127,boss:'plumThrust',guardReview:true,blockFrames:59},
 sprint:{dist:8,frames:115,rushReview:true,entry:'sprint'},
 roll:{dist:5,frames:112,rushReview:true,entry:'roll'},
 sprintmiss:{dist:12,frames:126,rushReview:true,entry:'sprint',exit:96},
 rollmiss:{dist:11.5,frames:108,rushReview:true,entry:'roll',exit:78},
 sprinthit:{dist:8,frames:115,rushReview:true,entry:'sprint',boss:'ashCrescent'},
 rollhit:{dist:5,frames:112,rushReview:true,entry:'roll',boss:'ashCrescent'},
 sprintlink:{dist:8,frames:131,rushReview:true,entry:'sprint',follow:61},
 rolllink:{dist:5,frames:112,rushReview:true,entry:'roll',follow:45},
 gale:{dist:4,frames:84,heavyReview:true,hold:2},
 half:{dist:4,frames:120,heavyReview:true,hold:45},
 full:{dist:4,frames:162,heavyReview:true,hold:80},
 rise:{dist:3.1,frames:108,heavyReview:true,lights:1,hold:2},
 horizon:{dist:3.1,frames:132,heavyReview:true,lights:2,hold:2},
 split:{dist:3.1,frames:160,heavyReview:true,lights:3,hold:2},
 earth:{dist:3.1,frames:184,heavyReview:true,lights:4,hold:2},
 cancel:{dist:4,frames:110,heavyReview:true,hold:51,dodgeAt:47},
 whiff:{dist:5.2,frames:64,lightReview:true,lights:1},
 pair:{dist:4.4,frames:84,lightReview:true,lights:2,boss:'ashCrescent'},
 third:{dist:3.1,frames:108,lightReview:true,lights:3},
 fourth:{dist:2.4,frames:132,lightReview:true,lights:4},
 branch:{dist:3.1,frames:132,lightReview:true,lights:2,branch:true},
 alternate:{dist:3.1,frames:200,lightReview:true,lights:5,combo:'b'},
 brake:{dist:12,frames:148,movement:true},
 reverse:{dist:8,frames:154,movement:true},
 diagonal:{dist:10,frames:170,movement:true},
 retreat:{dist:6,frames:154,movement:true},
 landing:{dist:12,frames:144,movement:true},
 stepcut:{dist:6,frames:112,movement:true},
 combo:{dist:3.1,frames:163},
 charge:{dist:4.0,frames:162},
 interrupt:{dist:3.75,frames:154},
 crane:{dist:2.5,frames:204,boss:'crane'},
 crescent:{dist:10,frames:79,fps:30,boss:'ashCrescent'},
 footwork:{dist:11,frames:228},
};

export const titles = {
  brace:'Guard entry & release', guard:'Held guard', parry:'Parry & counter',
  deflect:'Parry · recover', mistime:'Early tap · miss', break:'Guard break',
  guardstep:'Guard · sidestep', guardlink:'Block · light attack',
  sprint:'Sprint strike', roll:'Rolling cut',
  sprintmiss:'Sprint · miss & run', rollmiss:'Roll · miss & run',
  sprinthit:'Sprint · opening', rollhit:'Roll · opening',
  sprintlink:'Sprint · follow-up', rolllink:'Roll · follow-up',
  gale:'Piercing Gale · tap', half:'Cleave · half charge', full:'Cleave · full charge',
  rise:'1 → Rising Crescent', horizon:'2 → Horizon Cleave', split:'3 → Mountain Splitter',
  earth:'4 → Earthbreaker', cancel:'Charge · dodge cancel',
  combo:'Five-hit chain', whiff:'Single miss', pair:'Two hits · step in',
  third:'Three hits · recover', fourth:'Four hits · close',
  branch:'Horizon Cleave branch', alternate:'Tempest · five hits',
  brake:'Sprint & brake', reverse:'Quick reversal', diagonal:'Diagonal & lock-on',
  retreat:'Backpedal & backstep', landing:'Roll into run', stepcut:'Sidestep into cut',
  footwork:'Footwork', charge:'Charged heavy',
  interrupt:'Heavy exchange',
  crane:'Crane Spins', crescent:'Ash Crescent'
};

// Review inputs only. None of these fixtures is loaded by the playable opt-in.
// Begin the same way in each page, with a settled, unlocked hero facing the boss.
// The capture host loads shot.level and shot.query before the game modules.
function add(name, title, frames, options = {}) {
  shots[name] = { level: 'ash', dist: 2.1, frames, query: {}, ...options };
  titles[name] = title;
}
for (const s of Object.values(shots)) {
  s.level = 'ash';
  s.query = s.combo ? { combo: s.combo } : {};
}
for (const [name, combo, title] of [
  ['mountain', 'c', 'Mountain'], ['dancer', 'd', 'Dancer'],
]) add(name, title + ' · five hits', 228, { combo, query: { combo }, lights: 5, dist: 3.1 });

for (const variant of [0, 1, 2]) {
  const label = ['Original chain', 'Original chain · alternate', 'Original chain · rising'][variant];
  add(variant ? 'legacy' + variant : 'legacy', label, 228, { query: { combo: '0' }, combo: '0', lights: 5, dist: 3.1, variant });
}
add('guardcharge', 'Guard into charged cleave', 204, { dist: 3.6, query: { tech: 'none' } });
add('reverselight', 'Reverse · cut', 139, { dist: 5.1, movement: true });
add('walk', 'Walk · turn · stop', 144, { dist: 6, movement: true });
add('idle', 'Stand at ease', 177, { dist: 7 });
add('lockon', 'Take guard · release lock', 142, { dist: 6 });
add('draw', 'One Breath · draw', 146, { dist: 3.2, query: { tech: 'draw' } });
add('drawcancel', 'One Breath · roll out', 112, { dist: 4.6, query: { tech: 'draw' } });
add('lean', 'The Long Second', 101, { dist: 4.6, query: { tech: 'lean' } });
add('leanperfect', 'The Long Second · perfect dodge', 171, { boss: 'plumThrust', query: { tech: 'lean' }, evade: true });
add('ghostep', 'Ghostep · dodge', 149, { boss: 'plumThrust', evade: true });
add('ghostcut', 'Ghostep · quick cut', 160, { boss: 'plumThrust', evade: true });
add('mikiri', 'Mikiri · step on the thrust', 156, { boss: 'piercingAsh', evade: true });
add('lock', 'Blade lock · push through', 205, { boss: 'fallingAsh', parry: true, query: { dbLock: 'lock' } });
add('lockloss', 'Blade lock · forced back', 250, { boss: 'fallingAsh', parry: true, query: { dbLock: 'lock' } });
add('blue', 'Falling Ash · parry only', 156, { boss: 'fallingAsh', parry: true });
add('planted', 'Planted riposte', 166, { boss: 'plumThrust', parry: true, query: { parryRiposte: 'planted' } });
add('riposte', 'Riposte · flash cuts', 192, { boss: 'plumThrust', parry: true, query: { parryRiposte: 'old' } });
add('counter', 'Counter · flash cuts', 192, { boss: 'fallingAsh', parry: true, counterArt: true, query: { parryRiposte: 'old' } });
for (const [name, mode, title] of [
  ['deathblow', '0', 'Blows'], ['iai', 'iai', 'Draw'], ['phantom', 'phantom', 'Phantom'], ['rgrip', 'rgrip', 'Reverse grip'],
]) add(name, 'Deathblow · ' + title, mode === 'rgrip' ? 480 : 397, { boss: 'fallingAsh', parry: true, finisher: true, query: { dbMoves: mode } });

add('heal', 'Flask · recover', 101, { dist: 5, heal: true });
add('walkheal', 'Flask · move', 123, { dist: 6, heal: true });
add('healhit', 'Flask · interrupted', 134, { boss: 'plumThrust', heal: true });
add('stagger', 'Stagger · regain balance', 112, { boss: 'plumThrust' });
add('open', 'Guard meter depleted', 241, { boss: 'plumThrust', blockFrames: 56 });
add('knockdown', 'Knockdown · rise', 172, { boss: 'lotus' });
add('prone', 'Fall forward · rise', 172, { boss: 'lotus', aimBack: true });
add('execute', 'Execution thrust', 139);
add('flick', 'Combo · finishing flick', 269, { lights: 5, dist: 3.1 });
add('death', 'Death · standing', 211, { boss: 'plumThrust' });
add('down', 'Death · on the ground', 211, { boss: 'lotus' });
add('trade', 'Light cut · crossed blades', 114, { boss: 'plumThrust' });
add('dodge', 'Roll · return to stance', 99, { dist: 7, movement: true });
add('wound', 'Charge · interrupted', 137, { boss: 'plumThrust', hold: 59 });
add('cleavemiss', 'Charged cleave · miss', 171, { dist: 11, hold: 80 });
add('cleaveclose', 'Charged cleave · in close', 171, { dist: 1.5, hold: 80 });
add('galeedge', 'Piercing Gale · reach', 106, { dist: 4.3, hold: 2 });
add('galeclose', 'Piercing Gale · in close', 106, { dist: 1.5, hold: 2 });
add('lightedge', 'Light cut · reach', 90, { dist: 3.7, lights: 1 });

for (const [name, title, air = false] of [
  ['passing', 'Passing Cut'], ['rising', 'Rising Moon'], ['falling', 'Falling Leaf'], ['thrust', 'Thunder Thrust'],
  ['skyfall', 'Skyfall', true], ['severing', 'Severing Line', true], ['heavensplit', 'Heaven Splitter', true],
]) add(name, title, air ? 328 : 223, {
  level: air ? 'cinderwood' : 'ash', dist: air ? 7 : 4, art: name, air, query: name === 'thrust' ? { dodgefx: 'a' } : {},
});
for (const execution of [false, true]) add(execution ? 'execution' : 'plunge',
  execution ? 'Execution plunge' : 'Plunge', 254, { level: 'cinderwood', dist: 7, air: true, execution });

// Durations in the current idle lists, plus a short settle on each side.
for (const [act, dur] of Object.entries({
  regrip: 2.6, shoulders: 3.2, flex: 2.8, brush: 2.6, look: 3.4, inspect: 3.8,
  spin: 2.4, eight: 3, salute: 3.4, flick: 2.8, rite: 4.4, sigil: 4.2, breath: 4.6, stow: 3.6,
  toss: 2.8, shoulder: 3.8, glance: 3.2, perch: 5.6, kata: 3, stretch: 3.6, palm: 5.4, shoo: 4.2,
  grip: 1.8, shift: 2.4, loosen: 2.4,
})) {
  const locked = ['grip', 'shift', 'loosen'].includes(act);
  const hidden = ['kata', 'stretch', 'palm', 'shoo'].includes(act);
  add('idle_' + act, (locked ? 'Guard' : 'Idle') + ' · ' + act, Math.ceil(dur * 60) + (locked ? 82 : 43),
    { dist: 7, act, locked, query: hidden ? { antics: 'all' } : {} });
}

function extraInput(game, name, f, key) {
  const { player: p, dragon: d, input } = game;
  const { act, locked, art, execution, heal, finisher, counterArt } = shots[name];
  if (!f) {
    if (Number.isInteger(shots[name].variant)) p.anim.forceVariant = shots[name].variant;
    if (act && !locked) p.debug.fightStance = false;
    if (locked || name === 'lockon') p.takeLock();
    if (act && !locked && !p.anim.playIdle(act)) throw Error('Unavailable idle ' + act);
    if (name === 'blue') p.debug.noRiposte = true;
    if (name === 'open') p.guard = 1;
    if (name === 'death') p.hp = 1;
    if (heal) p.hp = p.maxHp / 3;
    if (name === 'execute') d.debug.postureBreak();
    if (finisher) {
      // Six prior parries let the real blue parry start the full seven-blow sequence.
      d.posture = 20;
      d.postureTimer = 0;
      p.parryRun = 6;
    }
    if (art && !p.debug.flurry(3, art)) throw Error('Flurry refused ' + art);
    if (counterArt) p.debug.streak(2);
    if (execution !== undefined && !p.debug.plunge(execution)) throw Error('Plunge refused');
  }
  if (name === 'guardcharge') {
    if (f === 0 || f === 48) key('block', f === 0);
    if (f === 28 || f === 110) key('heavy', f === 28);
  }
  if (name === 'walk') {
    if (f === 0) input.setVirtualAxis(0, .4);
    if (f === 43) input.setVirtualAxis(.35, -.15);
    if (f === 96) input.setVirtualAxis(0, 0);
  }
  if (name === 'reverselight') {
    if (f === 0) input.setVirtualAxis(-1, 0);
    if (f === 36) input.setVirtualAxis(1, 0);
    if (f === 52) input.setVirtualAxis(0, 0);
    if (f === 48 || f === 50) key('attack', f === 48);
  }
  if (name === 'execute' && (f === 15 || f === 17)) key('attack', f === 15);
  if (locked && f === 39 && !p.anim.playIdle(act)) throw Error('Unavailable locked idle ' + act);
  if (name === 'lockon' && (f === 79 || f === 81)) key('lockOn', f === 79);
  if (name === 'down' && p.state === 'knockdown' && p.stateT > .48) p.debug.kill();
  if (name === 'draw' || name === 'drawcancel') {
    if (f === 0 || f === 20) key('block', f === 0);
    if (f === 13 || f === 57) key('heavy', f === 13);
    if (name === 'drawcancel') {
      if (f === 39 || f === 52) input.setVirtualAxis(f === 39 ? 1 : 0, 0);
      if (f === 40 || f === 42) key('dodge', f === 40);
    }
  }
  if (name === 'lean' || name === 'leanperfect') {
    if (f === 0 || f === (name === 'lean' ? 27 : 54)) key('block', f === 0);
    if (name === 'lean' && (f === 21 || f === 23)) key('dodge', f === 21);
  }
  if (name === 'dodge') {
    if (f === 0 || f === 17) input.setVirtualAxis(0, f === 0 ? 1 : 0);
    if (f === 3 || f === 5) key('dodge', f === 3);
  }
  if (heal) {
    const at = name === 'healhit' ? 26 : 0;
    if (f === at || f === at + 2) key('flask', f === at);
    if (name === 'walkheal' && (f === 0 || f === 71)) input.setVirtualAxis(f === 0 ? .67 : 0, 0);
  }
}


// Reuse the duel schedules. Drive the real input buffer and let combat decide outcomes.
// The parry reacts to the actual beat, and the counter depends on a confirmed parry.
export function schedule(game, name) {
  const {dragon:d,input:i} = game;
  const {fps=60,boss,lights=0,branch,hold,dodgeAt,entry,exit,follow,blockFrames,counter} = shots[name];
  let evadeAt=-1, quickAt=-1, guardAt=-1, riposte=-1, current=-1;
  const key=(code,down)=>i.setVirtual('@'+code,down);
  const stop = counter && game.events.on('player:parry', () => { riposte = current; });
  return frame => {
   if (stop && frame >= shots[name].frames-1) stop();
   current=frame;
   const f=frame-Math.round(.12*fps);
   if(f===0&&boss&&!d.debug.trigger(boss))throw Error('move refused '+boss);
   if (f >= 0) {
    extraInput(game, name, f, key);
    const shot = shots[name];
    if (shot.evade || name === 'trade') {
      const action = d.brain.act, beat = action?.beats.find(b => !b.feint);
      const cut = name === 'trade', button = cut ? 'attack' : 'dodge';
      if (evadeAt < 0 && beat && beat.impact - action.t <= (cut ? .13 : .088)) {
        evadeAt = f;
        if (name === 'mikiri') i.setVirtualAxis(0, 1);
        key(button, true);
      }
      if (evadeAt >= 0 && f === evadeAt + 2) {
        key(button, false);
        i.setVirtualAxis(0, 0);
      }
      if (name === 'ghostcut' && game.player.state === 'ghostep' && quickAt < 0) quickAt = f + 10;
      if (quickAt >= 0 && (f === quickAt || f === quickAt + 2)) key('attack', f === quickAt);
    }
    if (name === 'lock') key('attack', game.player.state === 'lock' && f % 5 === 0);
    if(name==='brake'){
      if(f===0)i.setVirtualAxis(0,.4);
      if(f===24)i.setVirtualAxis(0,1);
      if(f===44)key('sprint',true);
      if(f===85){i.setVirtualAxis(0,0);key('sprint',false)}
    }
    if(name==='reverse'){
      if(f===0){game.player.takeLock();i.setVirtualAxis(1,0)}
      if(f===42)i.setVirtualAxis(-1,0);
      if(f===84)i.setVirtualAxis(.85,0);
      if(f===107)i.setVirtualAxis(0,0);
    }
    if(name==='diagonal'){
      if(f===0)i.setVirtualAxis(-.7,.7);
      if(f===32)game.player.takeLock();
      if(f===50)i.setVirtualAxis(.7,.7);
      if(f===96){key('lockOn',true);i.setVirtualAxis(.7,-.7)}
      if(f===98)key('lockOn',false);
      if(f===130)i.setVirtualAxis(0,0);
    }
    if(name==='retreat'){
      if(f===0){game.player.takeLock();i.setVirtualAxis(0,-.43)}
      if(f===40)i.setVirtualAxis(0,-1);
      if(f===73)i.setVirtualAxis(0,0);
      if(f===92)key('dodge',true);
      if(f===94)key('dodge',false);
    }
    if(name==='landing'){
      if(f===0)i.setVirtualAxis(0,1);
      if(f===22)key('dodge',true);
      if(f===24)key('dodge',false);
      if(f===55)i.setVirtualAxis(.7,.7);
      if(f===96)i.setVirtualAxis(0,0);
    }
    if(name==='stepcut'){
      if(f===0){game.player.takeLock();i.setVirtualAxis(-1,0)}
      if(f===37)key('attack',true);
      if(f===39){key('attack',false);i.setVirtualAxis(0,0)}
    }
    // Preserve the accepted light cadence. Start the heavy press in the next
    // slot and allow the input buffer to choose the branch or begin charging.
    if(lights && f<lights*24 && f%24<=1) key('attack',f%24===0);
    if(hold && (f===lights*24 || f===lights*24+hold))key('heavy',f===lights*24);
    if(dodgeAt && (f===dodgeAt || f===dodgeAt+2)) key('dodge',f===dodgeAt);
    if(branch && (f===48||f===50)) key('heavy',f===48);
    if(name==='combo'&&f<=96&&f%24===0)key('attack',true);
    if(name==='combo'&&f%24===1)key('attack',false);
    if(name==='charge'||name==='interrupt'){if(f===0)key('heavy',true);if(f===80)key('heavy',false)}
    if(name==='interrupt'&&f===63&&!d.debug.trigger('plumThrust'))throw Error('refused');
    // Break uses the real Lotus Sweep against a held guard at full meter.
    // The shorter tap in mistime releases before Plum Thrust arrives.
    if(blockFrames && (f===0||f===blockFrames))key('block',f===0);
    if(name==='guardstep'){
      if(f===12){game.player.takeLock();i.setVirtualAxis(1,0)}
      if(f===40)i.setVirtualAxis(-1,0);
      if(f===70)i.setVirtualAxis(0,0);
    }
    if(name==='guardlink' && (f===55||f===57))key('attack',f===55);
    if(shot.parry||name==='parry'||name==='deflect'){
      const action=d.brain.act,beat=action?.beats.find(b=>!b.feint);
      if(guardAt<0&&beat&&beat.impact-action.t<=.045){
        // A posture break here prevents the perfect parry becoming a lock.
        if(name==='blue'||shot.counterArt) d.posture = d.maxPosture - 1;
        guardAt=f;key('block',true)
      }
      if(guardAt>=0&&f===guardAt+3)key('block',false);
      if(counter&&riposte>=0&&frame===riposte+15)key('attack',true);
      if(counter&&riposte>=0&&frame===riposte+17)key('attack',false);
    }
    // Keep the original taps on each entry. The opening takes let the
    // existing boss attack create a gap in guard. Only the miss takes
    // retain forward input through recovery, then release it after the run.
    if(entry==='sprint'){
     if(f===0){key('sprint',true);i.setVirtualAxis(0,1)}
     if(f===40)key('attack',true);
     if(f===42){key('attack',false);if(!exit)i.setVirtualAxis(0,0);key('sprint',false)}
    }
    if(entry==='roll'){
     if(f===0){i.setVirtualAxis(0,1);key('dodge',true)} if(f===1)key('dodge',false);
     if(f===22)key('attack',true);
     if(f===27){key('attack',false);if(!exit)i.setVirtualAxis(0,0)}
    }
    if(exit && f===exit)i.setVirtualAxis(0,0);
    // Queue a light in follow-through, four frames before the second move.
    if(follow && (f===follow||f===follow+2))key('attack',f===follow);
    if(name==='footwork'){
     if(f===0)i.setVirtualAxis(0,.41); if(f===35)i.setVirtualAxis(0,1);
     if(f===86)i.setVirtualAxis(0,0); if(f===104)i.setVirtualAxis(1,0);
     if(f===146)i.setVirtualAxis(-1,0); if(f===187)i.setVirtualAxis(0,0);
    }
   }
  };
}
