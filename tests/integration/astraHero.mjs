// Standalone review checks. Run from the repository root with
// node tests/integration/astraHero.mjs [--all] [--gpu] [--no-entry] [--variants]
// or pass a few take names. Visual acceptance still needs a real draw.
import assert from 'node:assert/strict';
import { makeHarness } from './moveHarness.mjs';
import { shots, titles, schedule } from '../../scripts/astraHero/takes.js';
import { installHero } from '../../scripts/astraHero/index.js';
import { canEase } from '../../scripts/astraHero/entry.js';

const args = process.argv.slice(2);
const gpu = args.includes('--gpu'), entry = !args.includes('--no-entry');
globalThis.location = new URL('http://localhost/?level=ash&wyrmModel=0&tripoSkin=' + (+gpu) + '&astraEntry=' + (+entry));
const H = await makeHarness(process.cwd(), { seed: 633 });
const { Vector3, Quaternion } = H.THREE;
const { setCombo } = await H.imp('src/entities/player/combos.js');
const { setGuard, setGuardSink, GUARD_SINK_IDS } = await H.imp('src/entities/player/refStance.js');
const { setParryWeight, PARRY_WEIGHT_IDS } = await H.imp('src/combat/parryWeight.js');
const { setParryMove } = await H.imp('src/entities/player/parryMove.js');
const { setDbMoves, setDbLock } = await H.imp('src/entities/player/deathblow.js');
const { setAntics } = await H.imp('src/entities/player/antics.js');
const { setRiposteMode } = await H.imp('src/entities/player/riposteCut.js');
const { STREAK_FX } = await H.imp('src/combat/streak.js');
const { setFigureSeed } = await H.imp('src/entities/player/flurry.js');
const { setFxSeed, fxSeed } = await H.imp('src/entities/player/flurryFx.js');
const defFx = STREAK_FX.dodgefx, seed = fxSeed();
const deg = 180 / Math.PI;

function stage(name) {
  const shot = shots[name], q = shot.query;
  // The flurry path and particles have their own independent streams.
  setFigureSeed(0x3c6ef372);
  setFxSeed(seed);
  setCombo(q.combo ?? H.combo);
  setDbMoves(q.dbMoves ?? '0');
  setDbLock(q.dbLock ?? 'combo');
  setAntics(q.antics ?? 'toss,shoulder,glance,perch');
  setRiposteMode(q.parryRiposte ?? 'deathblow');
  STREAK_FX.dodgefx = q.dodgefx ?? defFx;
  const h = H.build(shot.level);
  const { game: g, input } = h, { player: p, dragon: d } = g;
  g.unlocks = { has: k => k === 'oneBreath' ? q.tech === 'draw' : k === 'longSecond' && q.tech === 'lean' };
  input.setVirtual = (code, down) => down ? input.hold(code) : input.release(code);
  input.setVirtualAxis = (x,y) => { input.axis.x = x; input.axis.y = y; };
  h.allowHitstop = true;
  h.run(.2);
  g.flow.debug.toState('boss');
  d.debug.setAI(false);
  p.debug.god = true;
  h.run(20/60);
  d.debug.setAI(false);
  const z = shot.dist/2;
  p.debug.teleport(0,z);
  p.yaw = shot.aimBack ? 0 : Math.PI;
  d.position.set(0,0,-z);
  g.cameraRig.snap(p.position);
  const tick = () => {
    g.flow.resume?.();
    g.mouseGround.set(d.position.x,0,shot.aimBack ? p.position.z + 3 : d.position.z);
    h.tick(1/(shot.fps ?? 60));
  };
  for (let i = 0; i < 71; i++) tick();
  p.debug.god = false;
  const act = schedule(g,name);
  const events = [];
  h.watch = (event, data) => events.push(event, data?.name, data?.art, data?.damage, data?.guarded);
  return { g, p, r: p.rig, frame(f) {
    events.length = 0;
    act(f);
    tick();
    const a = p.atk, s = p.sweep;
    return [p.state,p.stateT,p.anim.key,p.anim.time,p.isInvulnerable(),p.hp,p.guard,p.yaw,...p.position,
      p.groundVel.x,p.groundVel.z,a?.t,a?.def.name,a?.hit,a?.hitAt,a?.pending,s.valid,s.a.x,s.a.y,s.a.z,s.b.x,s.b.y,s.b.z,p.slashFx.nb,
      d.hp,d.posture,...d.position,g.hitstopTimer,g.timeScale,...g.camera.position,...events];
  } };
}

function near(a,b,epsilon = 1e-7) { assert(Math.abs(a-b) < epsilon, a + ' vs ' + b); }
function sameMatrix(a,b) {
  a.elements.forEach((v,i) => near(v,b.elements[i]));
}
function read(r,fill) {
  const base = r.chest.matrixWorld.clone().invert();
  const at = (n,len=0) => new Vector3(0,-len,0).applyMatrix4(n.matrixWorld).applyMatrix4(base);
  const R = r.arms.R, L = r.arms.L;
  const mid = at(R.fore), start = at(R.upper), wrist = at(R.fore,.27);
  near(mid.distanceTo(start),R.fore.position.length());
  near(mid.distanceTo(wrist),.27);
  near(at(L.fore).distanceTo(at(L.wrist)),.24);
  const axis = wrist.clone().sub(start), reach = axis.length();
  axis.normalize();
  const pole = mid.clone().sub(start).projectOnPlane(axis);
  const m = R.fore.matrixWorld.clone().invert().multiply(fill.glove.matrixWorld);
  const head = r.root.matrixWorld.clone().invert().multiply(r.head.matrixWorld);
  const chin = new Vector3(0,.095,.036).applyMatrix4(r.head.matrixWorld).applyMatrix4(base);
  const arm = wrist.clone().sub(mid);
  const t = Math.max(0,Math.min(1,chin.clone().sub(mid).dot(arm)/arm.lengthSq()));
  const clearance = arm.multiplyScalar(t).add(mid).distanceTo(chin);
  return { axis, pole, reach, mid, clearance, gaze: new Quaternion().setFromRotationMatrix(head).normalize(),
    socket: fill.nB.clone().negate().transformDirection(m), seam: fill.uB.clone().transformDirection(m),
    wrist: wrist.applyMatrix4(r.chest.matrixWorld), elbow: mid.clone().applyMatrix4(r.chest.matrixWorld) };
}

class Peaks {
  turn = 0;
  twist = 0;
  angle = 0;
  step = 0;
  gaze = 0;
  hand = 0;
  elbow = 0;
  see(next) {
    const prev = this.prev;
    this.prev = next;
    if (!prev) return;
    const carry = (axis,dir,key) => {
      const q = new Quaternion().setFromUnitVectors(prev[axis],next[axis]);
      this[key] = Math.max(this[key],deg*prev[dir].applyQuaternion(q).angleTo(next[dir]));
    };
    if (Math.min(prev.reach,next.reach) >= .05 && Math.min(prev.pole.length(),next.pole.length()) >= .04 &&
        prev.axis.dot(next.axis) >= .5) carry('axis','pole','turn');
    carry('socket','seam','twist');
    this.angle = Math.max(this.angle,deg*prev.socket.angleTo(next.socket));
    this.step = Math.max(this.step,prev.mid.distanceTo(next.mid));
    this.gaze = Math.max(this.gaze,deg*prev.gaze.angleTo(next.gaze));
    this.hand = Math.max(this.hand,prev.wrist.distanceTo(next.wrist));
    this.elbow = Math.max(this.elbow,prev.elbow.distanceTo(next.elbow));
  }
}

function restoration() {
  const { g, p, r, frame } = stage('brace');
  const draw = () => { throw Error('simulated render failure'); };
  g.pipeline.render = draw;
  const api = installHero(g);
  for (let f = 0; f < 36; f++) frame(f);
  r.root.updateMatrixWorld(true);
  const nodes = [], skins = [], palettes = [];
  r.root.traverse(node => {
    nodes.push([node,node.matrix.clone(),node.matrixWorld.clone(),node.matrixAutoUpdate,node.visible]);
    if (node.isSkinnedMesh) palettes.push([node.skeleton,node.skeleton.boneMatrices.slice()]);
  });
  if (gpu) assert(palettes.length > 0);
  for (const s of r.skins) {
    const geo = s.geo ?? s.mesh?.geometry;
    if (geo) for (const a of [geo.attributes.position,geo.attributes.normal]) skins.push([a,a.array.slice()]);
  }
  const hands = [r.sword.userData.swordGlove,r.offHand.grip];
  const shadow = r.root.children.find(n => n.userData.rigidBatch && n.name === 'rigidShadow');
  const rigid = new Map();
  for (const hand of hands) {
    for (const geom of [hand.geometry,hand.userData.batchRun.mesh.geometry,shadow?.geometry]) {
      if (!geom) continue;
      for (const attr of [geom.attributes.position,geom.attributes.normal]) {
        if (attr && !rigid.has(attr)) rigid.set(attr,attr.array.slice());
      }
    }
  }
  function handsDrawn(m) {
    assert.equal(m.fingers,api.fingers ? 2 : 0);
    for (const hand of hands) {
      const pos = hand.geometry.attributes.position, src = rigid.get(pos);
      const { mesh, v0, n } = hand.userData.batchRun;
      const batch = mesh.geometry.attributes;
      assert.deepEqual(pos.array,batch.position.array.subarray(3*v0,3*(v0+n)));
      assert.deepEqual(hand.geometry.attributes.normal.array,batch.normal.array.subarray(3*v0,3*(v0+n)));
      if (shadow) {
        const depth = shadow.geometry.attributes;
        const start = depth.aRigid.array.indexOf(batch.aRigid.getX(v0));
        if (start >= 0) assert.deepEqual(pos.array,depth.position.array.subarray(3*start,3*(start+n)));
      }
      let moved = 0;
      for (let i = 0; i < src.length; i += 3) {
        const dx = src[i]-pos.array[i], dy = src[i+1]-pos.array[i+1];
        const amount = Math.hypot(dx,dy);
        assert.equal(pos.array[i+2],src[i+2]);
        const radius = Math.hypot(src[i],src[i+1]);
        if (radius >= .08 || radius <= .026) assert.equal(amount,0);
        assert(amount < .02);
        if (amount > .001) moved++;
      }
      if (api.fingers) assert(moved > 100);
      else assert.deepEqual(pos.array,src);
    }
  }
  function restored() {
    for (const [node,local,world,auto,visible] of nodes) {
      sameMatrix(node.matrix,local);
      sameMatrix(node.matrixWorld,world);
      assert.equal(node.matrixAutoUpdate,auto);
      assert.equal(node.visible,visible);
    }
    for (const [a,values] of rigid) assert.deepEqual(a.array,values);
    for (const [a,values] of skins) assert.deepEqual(a.array,values);
    for (const [s,values] of palettes) assert.deepEqual(s.boneMatrices,values);
  }
  const glove = r.skins.find(s => s.mesh === r.offHand.grip);
  glove.update = () => assert.fail('the second hand advanced twice');
  let first;
  api.onPose = (game,m) => {
    assert.equal(game.player,p);
    assert(m.applied);
    handsDrawn(m);
    if (first) {
      sameMatrix(r.chest.matrixWorld,first);
      assert.equal(m.dt,0);
    } else first = r.chest.matrixWorld.clone();
  };
  for (let i = 0; i < 2; i++) {
    assert.throws(() => g.pipeline.render(),/simulated render failure/);
    restored();
  }
  api.fingers = false;
  assert.throws(() => g.pipeline.render(),/simulated render failure/);
  restored();
  api.fingers = true;
  api.onPose = () => { throw Error('failed inspector'); };
  assert.throws(() => g.pipeline.render(),/failed inspector/);
  restored();
  for (const reason of ['duel contact','contact release','parry contact','contact release','baseline','other costume']) {
    api.enabled = reason !== 'baseline';
    g.duelContact = { active: reason === 'duel contact' };
    g.parryPass = { active: reason === 'parry contact' };
    if (reason === 'other costume') r.offHand.gripReach = null;
    let seen;
    api.onPose = (_,m) => {
      seen = m.reason;
      assert(!m.applied);
      assert(!m.entry);
      assert.equal(m.fingers,0);
      assert.equal(m.dip,0);
      restored();
    };
    assert.throws(() => g.pipeline.render(),/simulated render failure/);
    assert.equal(seen,reason);
    restored();
  }
  // Changing equipment rebuilds the rig under the existing root.
  for (const weapon of [null,'knight.sword']) {
    p.equip('weapon',weapon);
    assert.notEqual(p.rig,r);
    frame(36);
    api.onPose = (_,m) => {
      if (weapon) assert(m.fingers >= 1);
      else assert.equal(m.fingers,0);
    };
    assert.throws(() => g.pipeline.render(),/simulated render failure/);
  }
  api.dispose();
  assert.equal(g.pipeline.render,draw);
  assert.equal(g.astraHero,undefined);
}

function check(name) {
  const shot = shots[name];
  assert(shot && titles[name], name);
  const baseline = stage(name);
  // The fairy independently draws a side when it visits. Replay that
  // external gaze target, otherwise the same wave can look left or right.
  const fairy = ['shoo','palm','perch','glance'].includes(shot.act) && [];
  const expected = Array.from({ length: shot.frames }, (_,f) => {
    if (fairy) {
      const { x,y,z,on } = baseline.p.presence.wp;
      fairy.push({ x,y,z,on });
    }
    return baseline.frame(f);
  });
  const { g, p, r, frame } = stage(name);
  const raw = new Peaks(), after = new Peaks();
  const fill = r.skins.find(s => s.cA && s.cB && s.glove);
  const off = r.skins.find(s => s.mesh === r.offHand.grip);
  const sword = r.sword.matrixWorld.clone();
  let visits = 0, drew = 0, moved = 0;
  const gather = { held: false, samples: 0, wrist: 0, elbow: 0, clearance: Infinity };
  g.pipeline.render = function () { assert.equal(this,g.pipeline); drew++; };
  const api = installHero(g);
  assert.equal(api.entry,entry);
  api.onPose = (game,meta) => {
    assert(meta.applied, name + ' ' + visits + ' ' + meta.reason);
    if (p.anim.toss?.eff > 0 || (Number.isFinite(p.anim.revToss) && p.anim.revToss < 1)) assert.equal(meta.fingers,0);
    if (!off.mesh.visible) assert(meta.fingers <= 1);
    if (meta.entry) {
      assert(entry && canEase(p));
      assert(!p.atk.hit && p.atk.t < p.atk.def.windup-.06);
      assert(!p.slashFx.nb && !p.slashFx.np);
      moved++;
    } else sameMatrix(r.sword.matrixWorld,sword);
    for (const n of [r.head,r.chest,r.sword,off.fore,r.legs.R.foot,r.legs.L.foot]) {
      assert(n.matrixWorld.elements.every(Number.isFinite));
    }
    const pose = read(r,fill);
    if (name === 'combo' && entry && p.anim.atkAnim?.clip === 'straightThrustB' && !gather.held) {
      const prev = after.prev;
      gather.samples++;
      gather.wrist = Math.max(gather.wrist,prev.wrist.distanceTo(pose.wrist));
      gather.elbow = Math.max(gather.elbow,prev.elbow.distanceTo(pose.elbow));
      gather.clearance = Math.min(gather.clearance,pose.clearance);
      gather.held = !!p.atk?.hit;
    }
    after.see(pose);
    visits++;
  };
  for (let f=0; f < shot.frames; f++) {
    if (fairy) Object.assign(p.presence.wp,fairy[f]);
    assert.deepEqual(frame(f),expected[f],name + ' event or simulation change at ' + f);
    r.root.updateMatrixWorld(true);
    sword.copy(r.sword.matrixWorld);
    raw.see(read(r,fill));
    const angle = off.a, shown = off.shown;
    g.pipeline.render();
    assert.equal(off.a,angle);
    assert.equal(off.shown,shown);
    sameMatrix(r.sword.matrixWorld,sword);
    assert(r.chest.matrixAutoUpdate);
  }
  assert.equal(visits,shot.frames);
  assert.equal(drew,visits);
  api.dispose();
  const report = ['turn','step','angle','twist','gaze','hand','elbow']
    .map(k => k + '=' + raw[k].toFixed(3) + '→' + after[k].toFixed(3)).join(' ');
  console.log(name,visits,'gathers=' + moved,report);
  if (name === 'combo') {
    assert(after.turn < 32 && after.turn < raw.turn/2);
    assert(after.angle < raw.angle && after.twist < raw.twist);
    assert(after.step < raw.step && after.gaze < raw.gaze);
    if (entry) {
      assert(moved > 0 && after.hand < raw.hand && after.elbow < raw.elbow);
      assert(gather.samples >= 5 && gather.held,JSON.stringify(gather));
      assert(gather.wrist < .65 && gather.elbow < .62 && gather.clearance > .16,JSON.stringify(gather));
    }
  }
  if (name === 'brace' && !args.includes('--variants')) assert(after.angle < 45 && after.angle < raw.angle / 2);
  if (name === 'knockdown') assert(after.turn < raw.turn / 2);
  return visits;
}

const names = args.filter(a => !a.startsWith('--') && a !== '.');
const defaults = ['combo','brace','guardlink','parry','knockdown','healhit','gale','sprint','roll','trade','plunge'];
const list = args.includes('--all') ? Object.keys(shots) : names.length ? names : args.includes('--variants') ? [] : defaults;
restoration();
let frames = 0, takes = list.length;
for (const n of list) frames += check(n);
if (args.includes('--variants')) {
  for (const mode of GUARD_SINK_IDS) {
    setGuardSink(mode);
    frames += check('brace');
    takes++;
  }
  setGuard('ward');
  frames += check('guard');
  takes++;
  setGuard('ref');
  setGuardSink(null);
  for (const motion of ['old','a','b']) {
    setParryMove(motion);
    for (const weight of PARRY_WEIGHT_IDS) {
      setParryWeight(weight);
      frames += check('deflect');
      takes++;
    }
  }
}
console.log('Astra hero review passed',takes,'takes and',frames,'matched frames');
