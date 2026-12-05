// The dragon-printed floors, headless (`?dpFloor=a|b`; render/dragonFloor.js, materials.js
// createCarvedGlyphMaterial): the switch builds the print into the carved material of every set and
// nothing with it off; a slab's rim (addSlabRim: per vertex 1 + the distance to its top's edge) is right
// on a known slab; every set gives its paving and its cracked / broken looks their rim at build; a
// geometry met on its first draw (Cinderwood's flagstones: forest.js does not call addSlabRims) gets its
// rim at the start of the next frame (a cracked slab's pieces, theirs as cracks); the print shares the upgrades', the prints' and the ground's
// uniforms; the shader's text carries the hooks.
// usage: node dpfloor.mjs <repoRoot> [scenario]   scenario: rim | sets | off | lazy | all
import { pathToFileURL } from 'node:url';
import './shim.mjs';

// (the switch is read from the URL when the modules load: the print on, look 'a')
globalThis.location = { search: '?dpFloor=a' };

const ROOT = process.argv[2];
const SCEN = process.argv[3] || 'all';
const imp = (p) => import(pathToFileURL(`${ROOT}/${p}`).href);
const THREE = await imp('node_modules/three/build/three.module.js');
const { createSharedUniforms, COMMON_GLSL } = await imp('src/render/shaderLib.js');
const { LightPool } = await imp('src/render/lights.js');
const { createCarvedGlyphMaterial, createPropArtMaterial, createAsciiObjectMaterial, createDragonObjectMaterial, createSurfaceGlyphMaterial, FLAG } = await imp('src/render/materials.js');
const { addSlabRim, addSlabRims, lazySlabRim, floorFlatPlan, bakeFloorRelief, RIM_MAX, CRACK_RIM, DP_FLOOR, DP_FLOOR_GLSL, DP_FLOOR_MAIN, dpFloorLook } = await imp('src/render/dragonFloor.js');
const { DRAGON_PRINT_GLSL } = await imp('src/render/dragonPrint.js');
const { DP_FX_U, DRAGON_PRINT_FX_GLSL } = await imp('src/render/dragonPrintFx.js');
const { DP_STEP_U, DRAGON_STEP_GLSL } = await imp('src/render/dragonStep.js');
const { Pipeline } = await imp('src/render/pipeline.js');
const { batchRigid } = await imp('src/render/rigidBatch.js');
const { createGround } = await imp('src/world/ground.js');
const { dgGrassGlsl } = await imp('src/world/dragonGrass.js');
const { setLook } = await imp('src/entities/enemies/duelist/lookSwitch.js');
const { Colliders } = await imp('src/world/colliders.js');
const { slabGeometry, carve, createForest, STONE } = await imp('src/world/forest.js');
const { createCourtyard } = await imp('src/world/courtyard.js');
const { createThroneHall } = await imp('src/world/throneHall.js');
const { createSkybreakRing } = await imp('src/world/skybreakRing.js');
const { createFoxTerrace } = await imp('src/world/foxTerrace.js');
const { createWindlessGrove } = await imp('src/world/windlessGrove.js');
const { createScriptHall } = await imp('src/world/scriptHall.js');
const { createHalcyonPlaza } = await imp('src/world/halcyonPlaza.js');
const { createVeiledCrossing } = await imp('src/world/veiledCrossing.js');
const { createLastFoundry } = await imp('src/world/lastFoundry.js');
const { createInterchange } = await imp('src/world/interchange.js');
const { createTrainingRoom } = await imp('src/world/trainingRoom.js');

const out = (...a) => process.stdout.write(a.join(' ') + '\n');
let fails = 0;
const assert = (c, m) => { if (!c) { fails++; out('FAIL', m); } else out('ok  ', m); };
const near = (a, b, e = 1e-3) => Math.abs(a - b) <= e;

const SETS = [
  ['Ashfall', createCourtyard], ['the Obsidian Throne', createThroneHall], ['the Skybreak Ring', createSkybreakRing],
  ['the Foxfire Terrace', createFoxTerrace], ['the Windless Grove', createWindlessGrove], ['the Hall of Falling Script', createScriptHall],
  ['Halcyon Plaza', createHalcyonPlaza], ['the Veiled Crossing', createVeiledCrossing], ['the training room', createTrainingRoom],
];

/** The meshes of a set's group drawn with its carved (slab) material. */
const slabMeshes = (set) => {
  const mat = set.slabMaterial, list = [];
  set.group.traverse((o) => { if (o.isMesh && o.material === mat) list.push(o); });
  return { mat, list };
};

function rim() {
  out('\n== DP FLOOR RIM');
  // a 2 x 2 m square slab (inset 0.07, chamfer drop 0.04) round the origin
  const g = slabGeometry([[-1, -1], [1, -1], [1, 1], [-1, 1]], { top: 0.04, inset: 0.07, drop: 0.04 });
  carve(g, { col: STONE });
  addSlabRim(g);
  const a = g.attributes.aRim, p = g.attributes.position;
  assert(a && a.count === p.count, `addSlabRim gives every corner its rim (${a?.count} of ${p.count})`);
  let topC = 0, rimC = 0, centre = null, okEdge = true, inRange = true;
  for (let i = 0; i < p.count; i++) {
    const v = a.getX(i);
    if (!(v >= 1 && v <= 1 + RIM_MAX + 1e-6)) inRange = false;
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (near(y, 0.04) && near(x, 0) && near(z, 0)) centre = v; // the top fan's centre
    else if (near(y, 0.04)) {
      topC++;
      if (!near(v, 1)) okEdge = false; // the top's ring: on its edge
    } else {
      rimC++;
      if (!near(v, 1)) okEdge = false; // the chamfer and the walls: all rim
    }
  }
  assert(inRange, 'every rim value lies in 1 .. 1 + RIM_MAX');
  // (the fan's centre takes its distance to the edge its triangle stands on, uncapped: slabGeometry insets
  // the corners 0.07 m along the diagonal, so the top's edge lies 1 - 0.07 / sqrt(2) m from the middle)
  const want = 1 - 0.07 / Math.SQRT2;
  assert(centre !== null && near(centre, 1 + want, 1e-3), `the top's centre lies ${centre === null ? '?' : (centre - 1).toFixed(3)} m inside its edge (${want.toFixed(3)})`);
  assert(okEdge && topC > 0 && rimC > 0, `the top's ring (${topC}) and the chamfer and walls (${rimC}) are rim`);
  // idempotent; indexed geometry left alone
  const before = g.attributes.aRim;
  addSlabRim(g);
  assert(g.attributes.aRim === before, 'a second addSlabRim keeps the rim it has');
  const ix = new THREE.BoxGeometry(1, 1, 1);
  addSlabRim(ix);
  assert(!ix.attributes.aRim, 'an indexed geometry gets no rim (the print leaves its rim alone)');
}

function sets() {
  out('\n== DP FLOOR SETS');
  assert(dpFloorLook() === 1, `?dpFloor=a reads as look 1 (${dpFloorLook()})`);
  for (const [name, make] of SETS) {
    const set = make(createSharedUniforms(), new Colliders());
    const { mat, list } = slabMeshes(set);
    const u = mat?.uniforms ?? {};
    assert(mat?.defines?.DP_FLOOR === 1, `${name}: its floor's material prints (DP_FLOOR ${mat?.defines?.DP_FLOOR})`);
    assert(u.uDigs && u.uDpBody && u.uDpRelief && u.uDpLift && u.uDpRim && u.uDpView && u.uDpAsh, `${name}: the print's uniforms are there`);
    assert(u.uDpFxOn === DP_FX_U.uDpFxOn && u.uDpSteps === DP_STEP_U.uDpSteps, `${name}: the upgrades' and the prints' uniforms are the shared ones`);
    const body = u.uDpBody?.value;
    assert(body && [body.x, body.y, body.z, body.w].every(Number.isFinite) && body.w > 0, `${name}: its body numbers are finite (k ${body?.w})`);
    // every slab mesh (the paving and the floor's cracked / broken looks) has its rim from the build
    let n = 0, withRim = 0, inside = 0, bad = 0, cracked = 0;
    for (const m of list) {
      n++;
      const a = m.geometry.attributes.aRim;
      if (!a) continue;
      withRim++;
      // (a cracked slab's pieces, floor.js 'pavingCracked': every edge a crack, from CRACK_RIM)
      const base = /Cracked$/.test(m.name) ? CRACK_RIM : 1;
      if (base !== 1) cracked++;
      for (let i = 0; i < a.count; i++) {
        const v = a.getX(i);
        if (!(v >= base && v <= base + RIM_MAX + 1e-6)) bad++;
        else if (v > base + 0.05) inside++;
      }
    }
    assert(n > 0 && withRim === n && bad === 0, `${name}: ${withRim} of ${n} slab meshes have their rim at build, all in range`);
    // (the training room's floor stays whole: no cracked look)
    assert(cracked === (make === createTrainingRoom ? 0 : 1), `${name}: its cracked slabs' pieces are marked as cracks (${cracked} mesh)`);
    assert(inside > 0, `${name}: some of the floor lies inside its slabs' rims (${inside} corners)`);
  }
}

function off() {
  out('\n== DP FLOOR OFF');
  setLook('dpFloor', '0');
  try {
    const U = createSharedUniforms();
    const mat = createCarvedGlyphMaterial(U, {});
    assert(mat.defines.DP_FLOOR === 0, `?dpFloor=0: the carved material does not print (DP_FLOOR ${mat.defines.DP_FLOOR})`);
    assert(!mat.uniforms.uDigs && !mat.uniforms.uDpBody && !mat.uniforms.uDpFxOn, '... and has none of the print\'s uniforms');
    assert(mat.onBeforeRender === THREE.Material.prototype.onBeforeRender, '... and no first-draw hook');
    const set = createCourtyard(U, new Colliders());
    const { list } = slabMeshes(set);
    assert(list.length > 0 && list.every((m) => !m.geometry.attributes.aRim), `... a set's floor gets no rim (${list.length} meshes)`);
  } finally {
    setLook('dpFloor', null);
  }
  // look b, and a set's own numbers over the look's
  setLook('dpFloor', 'b');
  try {
    const mat = createCarvedGlyphMaterial(createSharedUniforms(), { dp: { k: 0.33 } });
    assert(mat.defines.DP_FLOOR === 2, `?dpFloor=b: look 2 (${mat.defines.DP_FLOOR})`);
    assert(near(mat.uniforms.uDpBody.value.w, 0.33) && near(mat.uniforms.uDpRelief.value.x, DP_FLOOR.b.wear), "... the set's k over b's, b's relief kept");
  } finally {
    setLook('dpFloor', null);
  }
  // an explicit option wins over the switch
  const m0 = createCarvedGlyphMaterial(createSharedUniforms(), { dpFloor: '0' });
  assert(m0.defines.DP_FLOOR === 0, "a material built with { dpFloor: '0' } does not print under the switch");
}

function lazy() {
  out('\n== DP FLOOR LAZY');
  // Cinderwood: forest.js builds its flagstones with the carved material and does not call addSlabRims
  const set = createForest(createSharedUniforms(), new Colliders());
  const { mat, list } = slabMeshes(set);
  assert(mat?.defines?.DP_FLOOR === 1 && list.length >= 1, `Cinderwood's flagstones print (${list.length} meshes)`);
  const flags = list.find((m) => m.visible) ?? list[0];
  assert(!flags.geometry.attributes.aRim, '... their rim is not made at build');
  const scene = new THREE.Scene();
  let calls = 0;
  scene.onBeforeRender = () => { calls++; };
  // its first draw: made, held for the next frame (added during a draw it would never be bound)
  mat.onBeforeRender(null, scene, null, flags.geometry, flags, null);
  assert(!flags.geometry.attributes.aRim, 'the first draw makes the rim but does not add it during the draw');
  scene.onBeforeRender(null, scene, null, null);
  assert(!!flags.geometry.attributes.aRim && calls === 1, `the next frame's start adds it (the scene's own hook still runs: ${calls})`);
  // once only; never throws on what it cannot use
  mat.onBeforeRender(null, scene, null, flags.geometry, flags, null);
  let threw = false;
  try {
    lazySlabRim(scene, null);
    lazySlabRim(scene, new THREE.BoxGeometry(1, 1, 1));
    lazySlabRim(null, new THREE.BufferGeometry());
  } catch {
    threw = true;
  }
  assert(!threw, 'a missing, indexed or empty geometry, or no scene: nothing, no throw');
  // addSlabRims on a set that prints: every mesh of the material
  addSlabRims(set.group, mat);
  assert(list.every((m) => !!m.geometry.attributes.aRim), `addSlabRims gives every flagstone mesh its rim (${list.length})`);
}

/** Strip disabled `#ifdef` / `#ifndef` blocks for a simple compile-time discard check. */
function compiledLines(src, defs = {}) {
  const stack = [true], active = () => stack.every(Boolean), out = [];
  for (const line of src.split('\n')) {
    const t = line.trim();
    const mIf = /^#ifdef\s+(\w+)/.exec(t);
    const mNif = /^#ifndef\s+(\w+)/.exec(t);
    if (mIf) { stack.push(defs[mIf[1]] !== undefined); continue; }
    if (mNif) { stack.push(defs[mNif[1]] === undefined); continue; }
    if (/^#if\b/.test(t)) { stack.push(true); continue; }
    if (/^#else\b/.test(t)) { stack[stack.length - 1] = !stack[stack.length - 1]; continue; }
    if (/^#endif\b/.test(t)) { if (stack.length > 1) stack.pop(); continue; }
    if (active()) out.push(line);
  }
  return out.join('\n');
}

function shaders() {
  out('\n== SHADER & FLOOR BAKE & ASCII EARLY-OUT INVARIANTS (ADR-312)');
  const U = createSharedUniforms();
  // 1. Opaque materials with !fadeNearPlayer compile ZERO discard (restores Early-Z / Apple TBDR HSR)
  for (const [name, mat] of [
    ['carved floor (dp)', createCarvedGlyphMaterial(U, {})],
    ['carved floor (off)', createCarvedGlyphMaterial(U, { dpFloor: '0' })],
    ['prop art (dp)', createPropArtMaterial(U, { dp: 'a' })],
    ['prop art (plain)', createPropArtMaterial(U, { dp: '0' })],
    ['ascii object', createAsciiObjectMaterial(U, {})],
    ['dragon object', createDragonObjectMaterial(U, { props: 'a', trees: 'a' })],
    ['surface glyph (dissolve: false)', createSurfaceGlyphMaterial(U, { dissolve: false })],
  ]) {
    const compiled = compiledLines(mat.fragmentShader, mat.defines ?? {});
    assert(!/\bdiscard\b/.test(compiled), `${name}: compiles with zero discard`);
  }
  // ... while fadeNearPlayer: true and default dissolve keep their discard intact
  for (const [name, mat] of [
    ['carved floor (fadeNearPlayer)', createCarvedGlyphMaterial(U, { fadeNearPlayer: true })],
    ['prop art (fadeNearPlayer)', createPropArtMaterial(U, { fadeNearPlayer: true })],
    ['dragon object (fadeNearPlayer)', createDragonObjectMaterial(U, { fadeNearPlayer: true })],
    ['surface glyph (default dissolve)', createSurfaceGlyphMaterial(U, {})],
  ]) {
    const compiled = compiledLines(mat.fragmentShader, mat.defines ?? {});
    assert(/\bdiscard\b/.test(compiled), `${name}: retains discard when enabled`);
    if (name.includes('fadeNearPlayer')) {
      const op = mat.userData?.opaqueVariant;
      const opCompiled = op ? compiledLines(op.fragmentShader, op.defines ?? {}) : 'discard';
      assert(!!op && op.uniforms === mat.uniforms && !/\bdiscard\b/.test(opCompiled), `${name}: opaqueVariant shares uniforms and eliminates discard`);
    }
  }
  // static vertex wind skip
  const treeMat = createDragonObjectMaterial(U, { trees: 'a' });
  assert(treeMat.vertexShader.includes('if (s > 0.001)'), 'createDragonObjectMaterial vertex shader skips wind work when aSway <= 0.001');

  // 2. Floor relief bake plan & headless fallback
  for (const [name, make, wantY, wantY1] of [
    ['Halcyon Plaza', createHalcyonPlaza, 0.03, 0.12],
    ['Veiled Crossing', createVeiledCrossing, 0.03, 0.12],
    ['Hall of Falling Script', createScriptHall, 0.04, null],
    ['Last Foundry', createLastFoundry, 0.035, null],
    ['The Interchange', createInterchange, 0.03, 0.055],
    ['Training Room', createTrainingRoom, 0.03, null],
  ]) {
    const set = make(createSharedUniforms(), new Colliders());
    assert(set.slabMaterial.defines.FADE_NEAR_PLAYER === undefined, `${name}: floor material has no FADE_NEAR_PLAYER discard`);
    const plan = floorFlatPlan(set.group, set.slabMaterial, set.slabMaterial.uniforms.uDpView.value.x);
    const tier1Ok = wantY1 === null ? true : (!!plan?.tier1 && near(plan.tier1.y0, wantY1, 1e-3));
    assert(!!plan && near(plan.y0, wantY, 1e-3) && tier1Ok && plan.width > 10 && plan.height > 10 && plan.width <= 2048 && plan.height <= 2048,
      `${name}: floorFlatPlan y0=${plan?.y0?.toFixed(3)} (want ${wantY})${plan?.tier1 ? `, y1=${plan.tier1.y0.toFixed(3)}` : ''}, ${plan?.width}x${plan?.height} tex (${((plan?.totalCoverage ?? 0) * 100).toFixed(0)}% flat)`);
    assert(bakeFloorRelief(null, set.slabMaterial, set.group) === null && set.slabMaterial.defines.DP_FLOOR_BAKE === 0,
      `${name}: bakeFloorRelief falls back cleanly on headless renderer (DP_FLOOR_BAKE 0)`);
  }
  assert(DP_FLOOR_MAIN.includes('uDpFxOn[3] > 0.5 && dpT >= uDpRidge.y'), 'DP_FLOOR_MAIN guards dpRidge with dpT >= uDpRidge.y');
  assert(!/for\s*\(/.test(DP_FLOOR_GLSL.slice(DP_FLOOR_GLSL.indexOf('dpAshAt'), DP_FLOOR_GLSL.indexOf('dpAshAt') + 120)), 'dpAshAt uses direct WebGL2 indexing');

  // 3. Ground, grass, print, light shader optimizations
  const gMesh = createGround(createSharedUniforms(), 'b');
  const gfs = gMesh.material.fragmentShader;
  assert(gfs.includes('#if GROUND_LOOK == 1 || GROUND_LOOK == 4') && gfs.includes('uDpFxOn[3] > 0.5 && t >= uDpRidge.y'), 'ground.js guards Lg and dpRidge');
  assert(!/for\s*\(/.test(gfs.slice(gfs.indexOf('pick6'), gfs.indexOf('vnoise'))), 'ground.js pick5/pick6/pick16 use direct WebGL2 indexing');
  const gg = dgGrassGlsl('a', 'b');
  assert(gg.indexOf('dgCover(cw') > gg.indexOf('if (dgCutAt(cw) > 0.5)'), 'dragonGrass.js calls dgCover after bare/mown/dgCutAt early returns');
  assert(COMMON_GLSL.includes('if (r <= 0.0) break;'), 'shaderLib pointLights breaks on zero radius');
  assert(DRAGON_PRINT_FX_GLSL.includes('if (F.w <= 0.0) break;'), 'dragonPrintFx dpContact breaks on zero fighter weight');
  assert(!/for\s*\(/.test(DRAGON_PRINT_GLSL) && !/for\s*\(/.test(DRAGON_STEP_GLSL.slice(0, DRAGON_STEP_GLSL.indexOf('vec3 dpStep'))), 'dragonPrint / dragonStep use direct WebGL2 indexing');
  // LightPool contiguous packing guarantee (even with dim/zero-radius lights ahead of live lights)
  const lpU = createSharedUniforms();
  const lp = new LightPool(lpU);
  lp.add({ x: 0, y: 1, z: 0, intensity: 0.0005, radius: 100 }); // dim: skipped, must not leave hole at slot 0
  lp.add({ x: 0, y: 1, z: 0, intensity: 5, radius: 0 }); // zero radius: skipped
  lp.add({ x: 5, y: 1, z: 5, intensity: 2, radius: 8 });
  lp.add({ x: -3, y: 1, z: 2, intensity: 3, radius: 6 });
  lp.update(1 / 60, new THREE.Vector3(0, 0, 0));
  const rads = lpU.uPLRad.value;
  assert(lp.used === 2 && rads[0] > 0 && rads[1] > 0 && rads.slice(2).every((v) => v === 0), `LightPool packs active lights contiguously with no holes (${rads.join(',')})`);

  // 4. ASCII post-pass uBossBox / uWyrmBox / uHasHumanBoss / uHasWyrm
  const mockRenderer = {
    extensions: { has: () => true },
    setPixelRatio() {}, setSize() {}, setRenderTarget() {}, setClearColor() {}, clear() {}, render() {},
    domElement: { addEventListener() {} },
  };
  const pU = createSharedUniforms();
  const scene = new THREE.Scene(), fxScene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(45, 16 / 9, 0.5, 200);
  cam.position.set(0, 20, 20);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld(true);
  const pipe = new Pipeline(mockRenderer, scene, fxScene, cam, pU);
  pipe.width = 1280; pipe.height = 720;
  pipe.asciiMat.uniforms.uRes.value.set(1280, 720);
  // empty scene (no rigid sets): conservative full-screen fallback
  pipe._updateActorBoxes();
  const au = pipe.asciiMat.uniforms;
  assert(au.uHasHumanBoss.value === 1 && au.uHasWyrm.value === 1 && au.uBossBox.value.x < -1e6, 'ASCII boxes fall back to full-screen when no rigid sets exist');
  // helper to register a batched actor in scene
  const makeActor = (mat, x, y, z) => {
    const root = new THREE.Group();
    root.position.set(x, y, z);
    const geo = new THREE.BoxGeometry(1, 2, 1).toNonIndexed();
    geo.setAttribute('aGUV', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    root.add(new THREE.Mesh(geo, mat));
    scene.add(root);
    const b = batchRigid(pU, root);
    scene.updateMatrixWorld(true);
    return { root, b };
  };
  const selfActor = makeActor(createSurfaceGlyphMaterial(pU, { flag: FLAG.ART_HERO, heroArt: { part: 1 }, heroSelf: true }), 0, 1, 4);
  const wyrmActor = makeActor(createSurfaceGlyphMaterial(pU, { flag: FLAG.ART, wyrm: { ink: [0.3, 0.3, 0.3] } }), 0, 1, -2);
  pipe._updateActorBoxes();
  assert(au.uHasHumanBoss.value === 0 && au.uHasWyrm.value === 1 && au.uWyrmBox.value.x > 0 && au.uWyrmBox.value.z < 1280,
    `Cinderwood-like scene (player + wyrm): uHasHumanBoss=0, uHasWyrm=1, box=[${au.uWyrmBox.value.toArray().map((n) => Math.round(n)).join(',')}]`);
  // swap wyrm hidden, add human boss + clone
  wyrmActor.root.visible = false;
  const bossActor = makeActor(createSurfaceGlyphMaterial(pU, { flag: FLAG.ART_HERO, heroArt: { part: 2 }, heroSelf: false }), -3, 1, -2);
  const cloneActor = makeActor(createSurfaceGlyphMaterial(pU, { flag: FLAG.ART_HERO, heroArt: { part: 2 }, heroSelf: false }), 5, 1, -2);
  pipe._updateActorBoxes();
  const unionW = au.uBossBox.value.z - au.uBossBox.value.x;
  assert(au.uHasHumanBoss.value === 1 && au.uHasWyrm.value === 0 && unionW > 150,
    `Human boss + visible clone: uHasWyrm=0, uHasHumanBoss=1, union box width=${Math.round(unionW)} px`);
  // hide clone: box shrinks to boss alone; show FoxSpirit (wyrmActor): uHasWyrm turns back on
  cloneActor.root.visible = false;
  wyrmActor.root.visible = true;
  pipe._updateActorBoxes();
  const singleW = au.uBossBox.value.z - au.uBossBox.value.x;
  assert(au.uHasHumanBoss.value === 1 && singleW < unionW && au.uHasWyrm.value === 1,
    `Hidden clone shrinks boss box (${Math.round(singleW)} < ${Math.round(unionW)} px) and visible FoxSpirit enables uHasWyrm=1`);
  // near-plane touch -> conservative full-screen fallback
  wyrmActor.root.position.set(0, 20, 19.5);
  scene.updateMatrixWorld(true);
  pipe._updateActorBoxes();
  assert(au.uHasWyrm.value === 1 && au.uWyrmBox.value.x < -1e6, 'Actor touching camera near plane falls back conservatively to full-screen');
  // clean up batches
  selfActor.b.dispose(); wyrmActor.b.dispose(); bossActor.b.dispose(); cloneActor.b.dispose();
}

const RUN = { rim, sets, off, lazy, shaders };
for (const [k, f] of Object.entries(RUN)) if (SCEN === 'all' || SCEN === k) f();
out(fails ? `\n${fails} dp floor check(s) FAILED` : '\nall dp floor checks passed');
process.exit(fails ? 1 : 0);
