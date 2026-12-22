// ADR-combat-ink. Exercise the live director under both budgets in every arena.
import assert from 'node:assert/strict';
import path from 'node:path';
import { makeHarness, DT } from './moveHarness.mjs';

globalThis.location = new URL('http://localhost/?wyrmModel=0');
const { build, imp, THREE, errors } = await makeHarness(path.resolve(process.argv[2] ?? '.'));
const { createDirector } = await imp('src/combat/cinematic/director.js');
const { contactKey } = await imp('src/combat/cinematic/accents.js');
const { cutKey } = await imp('src/combat/cinematic/steel.js');
const { LIGHT, HEAVY } = await imp('src/entities/player/combat.js');
const { HeroMotion } = await imp('src/entities/player/motion/index.js');

const levels = [
  'ash',
  'city',
  'ring',
  'foundry',
  'cinderwood',
  'interchange',
  'starless',
  'grove',
  'code',
  'fox',
  'veil',
];
for (const level of levels) {
  const env = build(level),
    g = env.game;
  g.flow.debug.toState('boss');
  g.THREE = THREE;
  Object.assign(g.pipeline, {
    width: 1920,
    height: 1080,
    artCell: new THREE.Vector2(6, 10),
    asciiMat: { uniforms: { uHeroHalo: { value: new THREE.Vector4() } } },
  });
  g.frameDt = DT;
  g.fx.fire.enableActorDepth(null);
  const beforeRandom = Math.random;
  const fx = (g.fx.astra = createDirector(g, false));
  assert.equal(Math.random, beforeRandom);
  assert.equal(fx.id, level);
  assert.equal(fx.which('fx-posture'), 'r9');
  assert.equal(fx.which('gcd-perfectParry'), 'r6');
  assert.equal(fx.which('fx-hit'), 'r0');
  assert.equal(fx.pass('fx-hit'), undefined);
  assert.equal(fx.pass('gcd-perfectParry').revision, 7);
  assert.equal(fx.pass('fx-ascClash'), fx);
  assert.equal(fx.which('quick-L'), 'r0');
  for (const [i, def] of LIGHT.entries()) assert.equal(cutKey({ atk: { def } }), 'quick-' + 'L'.repeat(i + 1));
  assert.equal(cutKey({ atk: { def: HEAVY[0], runningHeavy: true } }), 'quick-RH');
  const motion = (g.heroMotion = new HeroMotion(g));
  if (level === 'city') {
    assert.equal(fx.which('wildGlare'), 'r5');
    assert.equal(fx.which('noOneWatching'), 'new');
  }
  if (level === 'ring') assert.equal(fx.which('scatter'), 'r3');
  if (level === 'cinderwood') assert.equal(fx.which('breath'), 'r3');
  if (level === 'grove') assert.equal(fx.which('leaves'), 'r7');
  if (level === 'foundry') {
    assert.equal(fx.which('scourgeReel'), 'new');
    const { course, extra } = fx;
    const state = { id: level, app: fx };
    const before = course.name;
    for (const act of ['scourge', 'scourgeReel']) {
      course.name = act;
      assert.equal(contactKey(state, 'foundry-scourge', extra.flight), 'foundry-scourgeReel');
      assert.equal(contactKey(state, 'foundry-scourge', extra.actor), 'foundry-scourge');
    }
    course.name = before;
  }
  g.dragon.debug.setAI(false);
  const p = g.player;
  for (let i = 0; i < 48; i++) {
    g.settings.quality = i < 24 ? 2 : 0;
    if (i === 2) env.input.click(0);
    if (i === 8 || i === 31) fx.observeParry(p.position);
    if (i === 14) fx.mark('guard', p.position);
    if (i === 25) fx.pass('fx-posture').mark('guard', p.position);
    env.tick(DT);
    fx.update(DT);
    motion.present();
    motion.restore();
    assert.equal(fx.low, i >= 24, level);
    assert(fx.pen.cells <= (fx.low ? 48 : 196));
    assert(fx.pen.glyphs <= (fx.low ? 4 : 22));
    assert.equal(fx.pen.tally.invalid, 0);
    assert.equal(fx.stats.dropped, 0);
  }
  const at = fx.clock;
  fx.update(0);
  assert.equal(fx.clock, at);
  g.events.emit('game:retry', {});
  assert.equal(fx.clock, 0);
  assert.equal(fx.pen.layer.count, 0);
  console.log(level, fx.stats.peak);
}
assert.deepEqual(errors, []);
