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

// Reuse the duel schedules. Drive the real input buffer and let combat decide outcomes.
// The parry reacts to the actual beat, and the counter depends on a confirmed parry.
export function schedule(game, name) {
  const {dragon:d,input:i} = game;
  const {fps=60,boss,lights=0,branch,hold,dodgeAt,entry,exit,follow,blockFrames,counter} = shots[name];
  let guardAt=-1, riposte=-1, current=-1;
  const key=(code,down)=>i.setVirtual('@'+code,down);
  game.events.on('player:parry',()=>{riposte=current});
  return frame => {
   current=frame;
   const f=frame-Math.round(.12*fps);
   if(f===0&&boss&&!d.debug.trigger(boss))throw Error('move refused '+boss);
   if(f>=0){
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
    if(name==='parry'||name==='deflect'){
      const action=d.brain.act,beat=action?.beats.find(b=>!b.feint);
      if(guardAt<0&&beat&&beat.impact-action.t<=.045){guardAt=f;key('block',true)}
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
