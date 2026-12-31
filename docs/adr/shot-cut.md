## ADR-shot-cut — The blade answers projectiles: cut, send back, win the clash (2026-12-24)

**Context.** The owner asked for a defence that is also an attack: a perfect light cuts a projectile, a perfect heavy
sends it back faster and harder, a charged one more so; the huge beams need the charged heavy, or a run of perfect
lights that cuts them down; rewards by streak; "make it look epic/cool/anime stunning moment like the perfect dodge".
Astra builds the same feature on its own, and the owner compares. Asked, the owner chose: red shots can be answered
too; slow motion for the big moments only; Tian Lei and the Cinder Wyrm first.

Round 1 banked a white shard per cut behind him, thrown by a perfect heavy, and showed a beam's next beat with arrows.
The owner turned both down on its films (2026-12-25), and said why: the shards and the great sword read as "random white
sword projectiles"; a cut shot must not just vanish; what goes back must be the shot itself, not a new thing; the arrows
and white lines stuck out; nothing showed why he is not hit by a beam he stands in.

Round 2 let the green go as one giant slash, blew a cut beam back so that it rushed in again, and caught a heavy's shot at
arm's length. The owner turned those down too (2026-12-26): the cut shot "looks like it got bigger" and its halves always
ended the same way; the flame made the sword "look twice as long, seems like its bugged out"; the giant slash was "too big
huge"; "projectile should never bounce like this"; the clash was "just visual mess". Asked, they chose: the heavy at a shot
is a lunging swing; the camera pushes in slowly on the great beam; and films of all four green hits and all three ways to
cut a beam, to pick from.

Of round 3 they kept the shots, the lunging swing and green `a`, and turned down all three ways to cut a beam ("scrap", "i dont like this",
"scrap") and how it was driven back: "right now it looks like the projectile is going back in time and backwards and looks bad". They wanted one
clash he can be seen to fight, "blocking and splitting the beam in different guard poses", and asked what sets it off, so that it does not
overlap what the game has. Asked, they chose: a guard, a light or a heavy in time, on the ultimate and the giant orb only, in the place of
the old mashed locks; he climbs it surge by surge and ends it when he dares; all that is left comes as one last mass and one swing
sends it back; one miss throws the clash away.

Round 4's clash kept its rules and lost its ending (2026-12-27): the beam broke, there was a gap, and a second one came. "i dont want it to be a
disconnect between the beams. it needs to be a natural good looking transition to reflect it back with 1 swing." The small beam was to come faster and its
halves to be half as thick; the sword had to be seen to strike what it sends back; what landed in the boss looked "like its just randomly piercing him"; and the
green hit `d` was to be "way cooler epic anime/mana like. kinda like the deathblow effect".

Of round 6 (2026-12-28): the halves of a cut beam "continue offscreen", the tearing "more on the point of contact", the small beam straight, met on the middle of the sword and struck rather than reversed, and
more to the hit of the orb and of `d`.

Of round 5 (2026-12-27) the rules stayed again, and the notes were on how it moves: the guards had to flow into each other; the beam, "a perfect line being split", looked unnatural
and needed sparks where it meets the sword; on the way back "the beam randomly goes onto his sword during mid cut"; a miss looked "like the beam going right through him"; a small beam had
to go back dead straight; the orb was to have no beam behind it; and `d` was to end in a burst, "i dont want a thick beam".

Of round 7 (2026-12-28): "never have the beam change angles"; the sparks at the sword "way more epic then these tiny sparks. make it looks like a manga clash"; the way back to the boss "needs better transition"; the orb looked "like the orb
projectile is floating mid air"; the small beam's pause "a bit too long"; `d` "too many sparks and too long. make it look more impactful powerful deadly hit".

Of round 8 (2026-12-28): the clash "much better but the sword is barely visible", the split beams were to "move based on his movement", the pulse to be natural, not "really fat and uneven"; the miss "looks like 2 separate hits"; of the orb, "doesn't make sense for bits to be
shaved off. the orb should not get bigger during the clash. the original size is reflected back"; "some subtle cool effect to show you perfect hit it"; and of `d`, "the spikes are too long and thick ... make the sword hit show a cool vfx to show the transfer from the sword to the boss". Asked, they chose: the halves
follow the sword and ask nothing new of the player; each cut knocks the whole orb back a step; the sign on every perfect hit; and two versions of the green hit to pick from.

Of round 9 (2026-12-29): "i didn't mean the beams to get wavy. i still want it straight when its split. i mean the split beams angle should change as the sword moves"; "the way he's holding it doesn't look right"; the beam pushed back "way too late ... has to happen during the swing"; the small beam "seems like theres a pause in time
due to the vfx", and the glint a colour that can be seen; of the orb, "i dont want a bouncy effect. i want the orb to be constantly clashing and pressuring gcd"; of `d`, "impact needs to happen right way. vfx too small and boring"; and of `e`, scrap it.

Of round 10 (2026-12-29): "the sword distinct glow is a little too much. the sword angle looks unnatural especially since you can't see the arms. keep it near the same guard angle pose but different angles to not have such drastic different poses/stances. have the sword and beam
clash intersection area have a bit more sparks"; of the perfect sign, "do a different color than purple"; and of `d`, "this is too much. the impact needs to look more dynamic and not come out so much".

Of round 11 (2026-12-30): "the sword coloring, angle, sword angle/holding doesnt look like a natural guard pose ... this sword guard angle and arm hand placements looks bad"; of the small beam, "get rid of the line streak showing on the ground. the impact on the boss needs to be a bit more than just sparks"; of `d`, "vfx looks boring and doesn't
seem like a powerful hit". So the holds are the game's own guard; the drawn sword is laid over the light in its own shape and colours; the beams leave no line; and what is hit moves: he goes further, down on a knee, and the floor breaks behind him.

**Decision.**
- One rule for every shot: a swing MEETS what is in the blade's reach while its window is open. The window belongs to
  the swing (from the frame the drawn blade crosses his front), not to the press, so it is the blade the player sees that
  cuts. One swing goes through several of them one after the other, each as the steel is at it: when all in reach came apart at
  once, half of them where no sword was, nobody could tell what had been cut (the owner on round 2's onslaught: "right now cant tell whats
  going on"). **A heavy at a shot is a lunging swing** (`SWAT`, `SWAT_FULL`, `SWAT_HOLD` in `player/combat.js`: his own sprint cut and
  whirl, chosen as the press is made), so the sword's end smacks it well clear of his body; the thrust it was before had
  the shot at arm's length and nothing swinging through it. No clip is new.
- It runs between the hero's update and the boss's. What the blade met is gone before his shots look for the hero, so
  neither his hit rules nor the guard's had to change; with the rule off nothing is read or drawn.
- The shots of a boss are read into one shape by a small reader each (`shots.js`). His beams and the orb ask the blade
  themselves and stand still in their own move while it holds them (a duel with a host), as the beam clash does.
- **A cut shot is two halves of that shot** (`pieces.js`): each drawn as the half it was, never larger than the whole, at its speed,
  round him. Both end the same way, and which way is drawn by lot for each shot: both into the ground behind him, or both
  off the picture. Fire comes apart in tongues and drops burning bits on the grass; what is cut cools, so live fire is
  always the brighter.
- **What goes back is the shot itself**, drawn by its own boss's code, turned round and faster. A beam goes home as his own shaft.
- **The reward is the sword's green flame** (the owner: "making the sword green glow bigger for a stronger attack based on the
  streak"). It grows wider and fiercer, never longer than the steel. Every answered shot feeds it; the first light or heavy
  that lands on the boss lets all of it into him. A swing at a shot never spends it, a hit on the hero loses it, no guard
  stops it. It acts IN the boss, not in the air before him: he stands still for a breath, then it bursts and throws him. The owner picked
  `a` of four (cracks of light, a pause, then all of it out of his back); `?greenHit=b|c|d` keeps the others. `d` is the big, instant one (below).
- **Two kinds of beam, and one rule for the great ones.** A small beam is a shot like any other: one hit cuts it off or sends all of it back. His ultimate
  and his giant orb start the clash, whichever of the three buttons meets the front of them in time, and only then. A single door is what
  makes it a rule the player can learn; the mashed locks it stands in for asked for a perfect guard and then for speed, not for timing.
- **The clash is a wager.** Each surge cut makes the end worth more (140 to 320) and the next one comes sooner, and one miss loses it all. A heavy calls for the end at any time.
- **He is seen to fight it.** The beam is split on the drawn blade in five different guards, a step closer each time; its halves run on past the
  camera; the surge is the one white thing on a golden beam, for a miss costs everything.
- **There is one beam, from the first of it to the last.** He holds it still, the boss puts all he has left into it, and that comes down it as one front; it lies on the steel
  while the world stands still, and the same swing turns it round, up its own line, over what still comes. Round 3 let the beam's front climb back up it by itself:
  whoever looked saw time run backwards. Round 4 gave what goes back an end of its own by breaking the beam first: then there were two, and a hole between them. What
  makes a beam that turns round believable is neither: it is the stop, all of it on the steel, and the blade seen to go through. Round 5 had him wind up with the beam turned aside past his hip, and
  the swing hook it again: two changes of place in half a second, and nobody could say when it had got onto the sword. Now he never leaves it: he turns the blade flat, it is driven in against
  his chest, and he heaves it off him.
- **His hold on it is a pose made for it, not a frame of a swing** (`hold.js`). Until round 9 he stood in frames borrowed from the middle of his swings, one hand on the sword, the blade pointing wherever that swing had it: "the way he's holding it doesn't look right". Now the pose is worked out from the steel back: right across the beam at arm's length, both hands on the grip,
  his weight behind it; for the last of it the blade lies flat and his left palm is against the back of it.
- **A guard is turned, not left and taken up again.** Each cut turns the blade in the beam from the hold it is in over the top into the next, and where the beam breaks slides along the edge of
  the drawn blade (`Duel.hold`). The cuts between the guards were whole swings before, and the beam waited in the air for the end of them.
- **It tears at the edge, and its halves are straight.** What the edge stops is thrown back off it. The halves are two bars as solid as the beam they come from; what keeps them from being geometry is that they turn with the sword, all of each at once.
- **A miss is a hit.** The beam ends on his chest: he folds over it, is laid back on it and carried off his feet, and lands on his back (`struck.js`). It costs what it did.
- **The orb pushes by itself, and is one orb of one size.** A cut does not take a piece off it, and it does not go away from it either: it lies on the steel all the while and leans on him harder and harder until the next cut (a step back and in again was "a bouncy effect"). The white front that runs down over it to the steel is the cue. What goes home is what came. The beam that fed it is gone: it burns ragged at the rim, is heavy (it keeps to its own line and only leans after the sword) until his last swing takes it
  onto the middle of the blade, and goes home as a comet.
- **A small beam never bends to him; he goes to it.** The heavy's blade is never square across straight ahead of him, only out at his left, so the beam had to lean ~8 degrees to be met on it, and the owner saw
  that twice ("not have it angled", "make the sword hit it on the center"). As a batter does he steps beside its line while he swings (`ShotCut._sidles`, 0.9 m at most, worked out from the measured swing, never from
  the drawing). For the beam he still stands on that line (`beside`, `kiBeam._lit`): the step dodges nothing.
- **It is not turned round, it is struck.** What of a small one is still on its way runs into the steel while the blow drives through it, and springs off with its
  weight ahead (`beamFx.slug`). A beam that only went the other way was "a flat reversal"; one that stood still on the steel first, with the world, was "a pause in time". The swing never stops.
- **The great beam lies on one line, and never leaves it** (`Duel.line`, level, 1.45 m up). It is fixed in the step it is met; and while its head waits on a swing that is on its way (`B.waitT`), the great beam neither sweeps after him nor turns to look for the blade, so its first picture lies on that line too. From then on he, his guards and the swing that ends it come to the line: each guard says how far ahead of him and to which
  side its blade crosses it, and he shifts his feet by that. It goes home along the same line, and on a miss it breaks over him along it. Before, its end followed the drawn blade, and it turned with every guard.
- **A clash is drawn, not sprayed** (`manga.js`). At the steel stands a jagged star of long, uneven wedges with black ink inside them (`black.js`, the one thing here that darkens the picture), held for a twelfth of a second and drawn anew, bigger the harder it is
  pressed; lightning off it, wind past him, stones coming up round his feet, and a handful of thick sparks. Hundreds of small ones say that something fizzes, not that something is held.
- **The way back is a beam struggle that he wins.** The star itself goes up the line, slowly while he pushes and then all at once (`rushes`), eating the boss's beam before it, his own streaming in behind; it goes through him without a cut in between.
- **The orb is a weight** (`kiShots._cutFrame`). It lies flat against the edge, flatter the harder it is driven, trembles, works its way in on him and is held again. Struck, it springs off longer than it is
  broad, and is pressed flat on the boss for a tenth of a second before it goes through him.
- **What lands in the boss is one blow** (`manga.js` `Blow`): a star behind him, five broad blades out of his back, sixteen letters, over in half a second; at the end every blade thins to a needle.
- **The green is seen to pass from the sword into him.** Before, a light passed through him and then something green happened to him: nothing joined the two, and the more of it there was the more it hid. In `d` his point goes into him and stays (`POURED`), the steel is what is lit, and it goes dark
  from hilt to point as the light tears out of his back, in the same picture: a breath between the two (round 9) made the blow late and small. What comes out is short and all of it flies: what stands there, however big, is a picture of a hit and not a hit. The damage is the same whichever it is.
- **One guard, tipped.** Through a clash his feet, hips and hands stay as they are in the block, elbows out to where the camera behind him can see them; a cut tips the blade 25 to 35 degrees across the beam with a heave of his whole weight. A new stance for each cut read as a man changing his mind.
- **The sword is laid over the light it stands in**, and the one sign for a perfect hit is a glint on that steel, in the green that such a hit stores there: it is where the player is looking, and it hides nothing.
- **What the beam does after the sword is up to the sword.** Its halves go the way the drawn steel throws them, straight, and turning the blade turns both. The beam that comes at him never turns.
- **What is thrown leaves from the steel, with the swing.** The steel has it for as long as it is on its way ahead (`flung`), and lets it go a third of the way round, not at the end. To the last picture of the heave the beam's end, or the orb, lies on the drawn blade, and it goes from there; the one straight line of the parting and its sparks go the way the drawn blade goes.
- **A beam is one solid bar with a hard edge.** Everything loose that round 2 hung on it (crests, flanks, wings of flame) is gone:
  at the game camera it merged into one silhouette nobody could read. One thing happens at a time.
- **No line of an effect touches the hero or runs on from his steel.** To whoever looks, that is a longer sword: the cut's line lies on
  the shot alone, a heavy at a shot draws none, and the green begins in the boss and leaves by his back.
- **Whoever is hit is bent by it before the game stops on it.** A freeze that begins on the pose he threw in shows a man the blow has not
  touched. His own aura goes out while he reels, so that he is seen reeling.
- **Every contact is laid on the sword that is seen.** The hero on the screen is posed apart from the one his hits are read
  from, and a quickened swing is drawn frames behind its own clock: flashes laid by the clock sat 0.5 to 2.5 m off the
  steel. So the shot is drawn to the blade of the picture, the one nearest it is the one he cuts, and a swing is quickened so
  that the two come to the same place in the same step. The slant of a cut is measured from the drawn swings, not worked
  out from the clock; every human is drawn sheared away from the camera (`model.js`), and the measured ways carry that lean.
- **What goes home moves the boss**: his own beam carries him back, a charged return throws him. A blow that big that left him
  standing where he was did not read as one.
- The help: a late swing is quickened, an early one waits a breath, and mashing gets a quarter of the window.
- **On, for every boss** (2026-12-30: "i approve everything. can we incorporate this for all bosses with projectiles"); `?shotcut=0` is the game before it.
- **A shot stays the shot of whoever threw it.** One reader for each way of throwing (`sources/`), not one for each boss: Tian Lei's shots and Xin Yi's bullets are the same code, and so are all the stones, cars and
  relics. What is cut or sent back keeps its boss's colour (`tone.js`) and its shape: a torn-up stone goes back as that stone.
- **One host for all their beams** (`held.js`): a boss's beam asks one question before it strikes, and stands aside while the answer is yes. The Howl comes out of the great fox, not out of Wen Yao, and is thrown back down its throat.
- **What is not a thing in the air is left alone**: a wave along the floor, a ring, a grip, lightning that is there at once, a beam that sweeps. A sword can meet a thing on its way to him; for the rest there is the roll.
- **A sword is not cut in two.** The Lord's own, thrown, is knocked away or sent home. While it wheels round him it is in his hand still, and nothing answers it.

**Consequences.**
- A new boss with shots needs a reader (`sources/`, if he throws in a way of his own) and his kinds' weights; one with a beam, a `HeldBeam`. His kinds need a look
  in `pieces.js` (`LOOK`) for their halves.
- The light combo's slow last blow is left out while shots keep coming, or the beat would break.
- A heavy thrown at a shot is another swing than one thrown at the boss. `nextHeavy` and `nextCharge` choose; with no shot on
  its way both give back today's.
- `CameraRig.near` is new: a held, slow push-in. It is asked for every frame, and eases out by itself when nobody asks.
- The wyrm is so deep that anything drawn inside it is hidden. What the green does to it is drawn before its body along the
  camera's own ray (`Pen.clear`), where it sits at the same spot on the picture.
- The drawn swings are written down (`sweeps.js`): a change to one of the hero's clips fails `shotcut` until the table is
  made again (`sweeps update`).
- `player/motion` has two new doors: `hurry(s)`, so a swing this rule quickens is quickened in the picture too, and
  `arrive()`, so the one picture in which it meets a shot is the clip's own (its joints' speed limits held the arm up to
  110 degrees behind). Nothing calls them with the rule off.
- The powered hit counts as a crushing blow: it goes through a duelist's guard, which stops every other frontal hit.
- Not covered: called lightning, the wyrm's breath. Bai Wuji's barrier turns the green as it turns any blow: it stays on the sword until a cut lands on him.
- It is there in every fight: the wyrm's and every duelist's shots are now something to swing at, so a boss who throws feeds a careful player. Numbers: `SHOTCUT.dmgK`.
- With the rule on, THE CLASH and THE PUSH of the ascendant are never reached; with it off both are as they were (`asc` plays them).
