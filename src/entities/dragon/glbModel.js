import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ANATOMY as A } from './tuning.js';
import { TAIL_GIVE, TAIL_SETTLE } from './tailGive.js';
import { tailFlowGlbFrame, tailFlowGlbPoint, tailFlowSwayK, tailFlowDevK } from './polish/tail.js'; // (?tailFlow=a: the tail's flow)
import { LAYER_CASTER } from '../../render/pipeline.js';
import { clawWristW, clawWristLift, clawWristPaw } from './polish/clawwrist.js';

// The wyrm drawn from a rigged 3D model (the owner's Tripo dragon, assets/models/wyrm-tripo.glb) instead of the
// procedural drake: the default since 2026-12-05 (the owner's pick, ADR-wyrm-glb). The procedural rig (model.js)
// still runs underneath and does everything (AI, attacks, hit spheres, IK feet, the points every effect comes
// from); its meshes are hidden once the file has loaded, and every frame the GLB's skeleton is aimed at the
// rig's joints (sync below), so the model moves with the fight it already has. If the file cannot load (the
// page opened from disk), the drake stays drawn.
//
//   (default)         the GLB in its own texture, printed by the ASCII pass as a lit prop (alpha 1: big letters
//                     whose brightness is the texture's, outline strokes at its edges; why it reads white: the
//                     prop path lifts what it prints, and the hide is painted mid grey)
//   ?wyrmModel=tripo  the GLB printed in the wyrm's own letters (its hide and membrane materials, skinned)
//   ?wyrmModel=0      the procedural drake, as before
//   ?wyrmScale=       the GLB's size against the rig (1 = its hips at the drake's hip height)
//
//   ?wyrmTail=0       the tail's bones follow the rig's tail stiffly (no springs)
//
// Retarget: each GLB bone points where the rig's chain points (see `add` in setup). The export has five tail
// bones and no jaw: setup re-skins the tail onto TAIL_N bones and the lower jaw onto a jaw bone (reskinTail /
// reskinJaw), so the tail bends smoothly and the mouth opens with the drake's jaw.

const glbUrl = 'assets/models/wyrm-tripo.glb';

/**
 * 'tex' (the default, the owner's pick 2026-12-05: the GLB in its own texture), 'tripo' (the GLB in the wyrm's
 * letters) or '0' (the procedural drake, `?wyrmModel=0`). No `location` (the headless suites, which cannot load
 * the file): '0', so the seeded sims do not move.
 */
export function wyrmModelSwitch() {
  if (!globalThis.location) return '0';
  const v = new URLSearchParams(globalThis.location.search ?? '').get('wyrmModel');
  return v === '0' || v === 'tripo' ? v : 'tex';
}

const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _a = new THREE.Vector3();
const _d = new THREE.Vector3();

/**
 * Start loading the GLB and wire it to `model` (buildDrake's result). Returns a handle whose sync() is
 * called after the rig has posed the joints each drawn frame; it does nothing until the file has loaded.
 */
export function attachWyrmGlb(model, mode, game, dragon) {
  const h = { ready: false, sync() {}, mode };
  const q = new URLSearchParams(globalThis.location?.search ?? '');
  const userScale = Number(q.get('wyrmScale')) > 0 ? Number(q.get('wyrmScale')) : 1;
  new GLTFLoader()
    // the embedded texture through an <img> (TextureLoader), not fetch(): the built page's policy lets the page
    // fetch only its own site (connect-src 'self', ADR-310), and the loader's default reads the texture by
    // fetching a blob: URL; img-src allows blob:
    .register((parser) => {
      parser.textureLoader = new THREE.TextureLoader(parser.options.manager);
      return { name: 'gcd_texture_by_img' };
    })
    .loadAsync(glbUrl)
    .then((gltf) => {
      try {
        setup(h, model, gltf, mode, userScale, dragon);
        // the ASCII pass prints wyrm letters only inside the box round the wyrm's rigid meshes: this one is skinned
        // (only the lettered mode needs them: the textured one prints as a prop, anywhere)
        if (h.ready && mode === 'tripo' && game?.pipeline) (game.pipeline.wyrmExtras ??= new Set()).add(h.holder);
      } catch (e) {
        console.error('[wyrmModel] setup failed', e);
      }
    })
    .catch((e) => console.error('[wyrmModel] could not load', glbUrl, e));
  return h;
}

function setup(h, model, gltf, mode, userScale, dragon) {
  const root = model.root;
  const scene = gltf.scene;
  let src = null;
  scene.traverse((o) => {
    if (o.isSkinnedMesh && !src) src = o;
  });
  if (!src) throw new Error('no skinned mesh in the GLB');
  const bones = {};
  src.skeleton.bones.forEach((b) => (bones[b.name] = b));
  const B = (n) => bones[n] ?? bones[`tripo::${n}`] ?? bones[`tripo${n}`] ?? null; // (GLTFLoader drops the colons)

  // size: the GLB's hips (Spine_0) at the drake's hip height
  scene.updateMatrixWorld(true);
  const spine0 = B('Spine_0');
  const hipY = spine0.getWorldPosition(new THREE.Vector3()).y;
  const g = (A.hipY / hipY) * userScale; // model units per GLB unit
  const holder = new THREE.Group();
  holder.name = 'wyrmGlb';
  holder.scale.setScalar(g);
  holder.add(scene);

  // ---- bones the export lacks: a finer tail and a lower jaw (re-skinned from the bones that held them)
  const tail = reskinTail(src, B);
  const jawBone = reskinJaw(src, B);
  const hands = [1, -1].map((s) => reskinWing(src, B, s)); // [left, right]: { bones (4 fingers), hand, lens } | null
  for (const b of [...(tail?.bones ?? []), jawBone, ...hands.flatMap((x) => x?.bones ?? [])]) if (b) bones[b.name] = b;

  // ---- the meshes: hide (the drake's scales) and membrane (its sails), split by the texture's red
  const geo = src.geometry;
  let meshes;
  if (mode === 'tex') {
    emberMask(src, B);
    const look = texLook(src.material?.map ?? null, dragon);
    src.material = look.material;
    h.look = look.uniforms;
    src.frustumCulled = false;
    src.castShadow = true;
    meshes = [src];
  } else {
    addGUV(geo, src.skeleton, g);
    const red = redTriangles(geo, src.material?.map?.image);
    const [hideGeo, memGeo] = splitGeometry(geo, red);
    const mk = (gg, mat) => {
      const m = new THREE.SkinnedMesh(gg, mat);
      m.bind(src.skeleton, src.bindMatrix);
      m.frustumCulled = false;
      m.castShadow = true;
      m.receiveShadow = true;
      return m;
    };
    meshes = [mk(hideGeo, model.mats.scales)];
    if (memGeo) {
      const n = memGeo.attributes.position.count;
      memGeo.setAttribute('aEdge', new THREE.BufferAttribute(new Float32Array(n).fill(0.25), 1));
      memGeo.setAttribute('aBone', new THREE.BufferAttribute(new Float32Array(n).fill(0.7), 1));
      meshes.push(mk(memGeo, model.mats.membrane));
    }
    src.parent.add(...meshes);
    src.visible = false;
  }

  // ---- hide the drake's own meshes (the rig and its joints stay: they drive everything)
  root.traverse((o) => {
    if ((o.isMesh || o.isSkinnedMesh) && !meshes.includes(o) && o !== src) o.visible = false;
  });
  root.add(holder);
  for (const m of meshes) m.layers.enable(LAYER_CASTER); // (the moon's shadow; its depth material skins)

  // ---- the retarget table: GLB bone -> where its chain runs on the rig
  const J = (o) => o ?? null;
  const chains = [];
  // spine (Root holds the hips' turn; Spine_0..2 run hips -> chest -> neck base)
  chains.push({ bones: ['Spine_0', 'Spine_1', 'Spine_2'], end: 'bone_4', rig: [model.hips, model.chest, model.neckBase], frame: model.hips });
  // (the neck and the skull, bone_4 / bone_5 / bone_6, are not a chain: see `neck` below)
  // the tail: the re-skinned chain (TAIL_N bones), each on a spring toward where the rig's tail points there
  if (tail) chains.push({ spring: true, bones: tail.names, end: tail.end, rig: [model.hips, model.tailBase, ...model.tail, model.tailTip], frame: model.tailBase });
  else chains.push({ bones: ['bone_35', 'Tail_0', 'Tail_1', 'Tail_2', 'bone_39'], end: null, rig: [model.hips, model.tailBase, ...model.tail, model.tailTip], frame: model.tailBase });
  for (const s of [1, -1]) {
    const side = s > 0 ? 'Left' : 'Right';
    const arm = model.arms.find((a) => a.side === s);
    const leg = model.legs.find((l) => l.side === s);
    const wing = model.wings.find((w) => w.side === s);
    if (arm) chains.push({ direct: true, leg: 'arms', k: s > 0 ? 0 : 1, bones: [`0_${side}_Limb_0`, `0_${side}_Limb_1`, `0_${side}_Limb_2`], end: `0_${side}_Limb_3`, rig: [model.chest, arm.humerus, arm.forearm, arm.hand], tip: arm.hand });
    if (leg) chains.push({ direct: true, leg: 'legs', k: s > 0 ? 0 : 1, bones: [`1_${side}_Limb_0`, `1_${side}_Limb_1`, `1_${side}_Limb_2`, `1_${side}_Limb_3`], end: `1_${side}_Limb_4`, rig: [model.hips, leg.thigh, leg.shin, leg.meta, leg.toe], tip: leg.toe });
    const wb = s > 0 ? ['bone_15', 'bone_16', 'bone_17', 'bone_18'] : ['bone_20', 'bone_21', 'bone_22', 'bone_23'];
    const wend = s > 0 ? 'bone_19' : 'bone_24';
    // (the arm stretched to the drake's, so the GLB's wrist is on the drake's: its fingers fan from there)
    // (keep: the least the joint stays out on its own side, root units: the elbow, the wrist and beyond; WING.keep)
    if (wing) chains.push({ direct: true, twist: true, side: s, keep: [null, null, 0, 1, 1], bones: wb, end: wend, rig: [model.chest, wing.humerus, wing.forearm, wing.wrist, wing.distal?.[1] ?? wing.fingers[1]], tip: wing.wrist });
  }
  chains.push({ bones: [], end: null, head: true }); // (the head below)

  // rest: everything in the drake root's own frame
  root.updateMatrixWorld(true);
  const rootQInv = root.getWorldQuaternion(new THREE.Quaternion()).invert();
  const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const relQ = (o, out) => out.copy(rootQInv).multiply(o.getWorldQuaternion(_q2));
  const relP = (o, out) => o.getWorldPosition(out).applyMatrix4(rootInv);

  const entries = []; // in parent-first order
  const restRel = new Map(); // GLB bone -> rest rotation in the root's frame
  const glbRest = (b) => {
    if (!restRel.has(b)) restRel.set(b, relQ(b, new THREE.Quaternion()));
    return restRel.get(b);
  };
  const childDir = (b) => {
    const c = b.children.find((k) => k.isBone);
    return c ? c.position.clone().normalize() : new THREE.Vector3(0, 1, 0);
  };
  // Two ways a bone takes its turn before it is aimed:
  //  - swing (all but the wings): its own rest turn under its parent, then only the swing that points it down
  //    the rig's chain. No twist comes from the rig: the drake's limb joints roll freely about their own axis
  //    (its IK does not care), and copying that roll twisted the GLB's front legs at random angles mid-fight.
  //  - twist (the wings): the rig joint's turn since the build, carried over (D), then aimed; the wing's roll is
  //    what folds and spreads its membrane.
  // `lag` (s, the tail): the bone eases toward its target, a little more toward the tip (overlap), which also
  // smooths the drake's fast tail flicks.
  // a two-bone leg's bend at rest: its middle joint's offset off the line from its first joint to its end
  // (root-local), the side the knee / elbow points to
  const restBend = (b1, b2, end) => {
    const A0 = relP(b1, new THREE.Vector3()), B0 = relP(b2, new THREE.Vector3()), C0 = relP(end, new THREE.Vector3());
    const d0 = C0.sub(A0).normalize();
    const v = B0.sub(A0);
    v.addScaledVector(d0, -v.dot(d0));
    return v.lengthSq() > 1e-12 ? v.normalize() : new THREE.Vector3(0, 0, 1);
  };
  const add = (bone, frame, from, to, o = {}) => {
    if (!bone || !frame) return;
    const procRest = relQ(frame, new THREE.Quaternion());
    const D = procRest.clone().invert().multiply(glbRest(bone)); // GLB rest = proc rest * D
    entries.push({
      bone, frame, D, from, to, axis: childDir(bone), rel: new THREE.Quaternion(),
      swing: o.swing === true, restLocal: bone.quaternion.clone(), lag: o.lag ?? 0, sq: new THREE.Quaternion(), init: false,
      spring: o.spring ?? null, av: new THREE.Vector3(), raw: new THREE.Quaternion(), parentEntry: null,
      side: o.side ?? 0, keepFrom: o.keepFrom ?? null, keepTo: o.keepTo ?? null,
    });
  };

  // Root: the hips' turn, placed so Spine_0 sits on the drake's hips
  const rootBone = B('Root');
  const rootEntry = { bone: rootBone, frame: model.hips, D: relQ(model.hips, new THREE.Quaternion()).invert().multiply(glbRest(rootBone)), rel: new THREE.Quaternion() };
  const spineOff = spine0.position.clone(); // Spine_0 in Root's frame (GLB units)

  // fit (default; ?wyrmFit=0 keeps the GLB's own lengths): the GLB's spine, tail and upper legs stretched to the
  // drake's, so its tail and body are where the rig's hit spheres are (the wings keep theirs; the neck always
  // reaches the drake's head and the feet always stand on its contacts: the neck and feet passes below)
  const fit = new URLSearchParams(globalThis.location?.search ?? '').get('wyrmFit') !== '0';
  const legDefs = []; // the four legs, for the feet's IK pass
  const tailState = { w: 0, calm: 0 }; // (w: how much the tail is the weapon now, 0 .. 1, TAIL.weapon; calm: its settle, TAIL.settleZ)
  const stretch = []; // [bone, factor]: its offset from its parent, scaled after the table is built
  const clampR = (r) => Math.min(2.5, Math.max(0.5, Number.isFinite(r) ? r : 1));
  for (const c of chains) {
    if (c.head) continue;
    const gb = c.bones.map(B);
    if (gb.some((b) => !b)) continue;
    const rig = c.rig.filter(Boolean);
    if (c.direct && rig.length === gb.length + 1) {
      const endB = B(c.end);
      gb.forEach((b, i) => add(b, rig[i], { j: rig[i] }, { j: rig[i + 1] }, { swing: c.twist !== true, side: c.side, keepFrom: c.keep?.[i], keepTo: c.keep?.[i + 1] }));
      // a leg's feet: placed by the IK pass in sync (see `legs` below)
      if (c.leg && endB && c.tip) legDefs.push({ bones: gb, end: endB, proc: c.tip, kind: c.leg, k: c.k, hG: relP(endB, new THREE.Vector3()).y, bend: restBend(gb[gb.length - 2], gb[gb.length - 1], endB) });
      if (fit && c.fit !== false) {
        const seq = [...gb, endB];
        // (a leg's last two segments keep the GLB's own lengths: the feet's IK places them)
        const nFit = c.leg ? gb.length - 2 : gb.length;
        for (let i = 0; i < nFit; i++) {
          if (!seq[i + 1]) continue;
          const gl = relP(seq[i], new THREE.Vector3()).distanceTo(relP(seq[i + 1], new THREE.Vector3()));
          const pl = relP(rig[i], new THREE.Vector3()).distanceTo(relP(rig[i + 1], new THREE.Vector3()));
          stretch.push([seq[i + 1], clampR(pl / gl)]);
        }
      }
      if (endB && c.tip) add(endB, c.tip, null, null);
    } else {
      // by arc length: GLB bone i spans fraction [f0, f1] of its chain; it aims along the rig's chain there
      const pts = gb.map((b) => relP(b, new THREE.Vector3()));
      const endB = c.end ? B(c.end) : null;
      if (endB) pts.push(relP(endB, new THREE.Vector3()));
      else pts.push(pts[pts.length - 1].clone().multiplyScalar(2).sub(pts[pts.length - 2]).lerp(pts[pts.length - 1], 0.5));
      const cum = [0];
      for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
      const rp = rig.map((j) => relP(j, new THREE.Vector3()));
      const rcum = [0];
      for (let i = 1; i < rp.length; i++) rcum.push(rcum[i - 1] + rp[i].distanceTo(rp[i - 1]));
      const at = (f) => {
        const L = f * rcum[rcum.length - 1];
        let i = 0;
        while (i < rcum.length - 2 && rcum[i + 1] < L) i++;
        const t = (L - rcum[i]) / Math.max(1e-6, rcum[i + 1] - rcum[i]);
        return { a: rig[i], b: rig[i + 1], t: Math.min(1, Math.max(0, t)) };
      };
      gb.forEach((b, i) => {
        const f0 = cum[i] / cum[cum.length - 1], f1 = cum[i + 1] / cum[cum.length - 1];
        const s0 = at(f0), s1 = at(f1);
        add(b, s0.t < 0.5 ? s0.a : s0.b, s0, s1, { swing: true, lag: c.lag?.[i] ?? 0, spring: c.spring ? tailSpring(i / Math.max(1, gb.length - 1), tailState) : null });
      });
      if (fit) {
        const R = clampR(rcum[rcum.length - 1] / cum[cum.length - 1]);
        for (const b of [...gb.slice(1), endB]) if (b) stretch.push([b, R]);
      }
    }
  }
  for (const [b, r] of stretch) b.position.multiplyScalar(r);
  h.fit = stretch.map(([b, r]) => `${b.name} x${r.toFixed(2)}`);

  const P0 = new THREE.Vector3(), P1 = new THREE.Vector3(), PA = new THREE.Vector3(), PB = new THREE.Vector3();
  const pointOf = (s, out) => {
    if (s.j) return relP(s.j, out);
    relP(s.a, PA);
    relP(s.b, PB);
    return out.copy(PA).lerp(PB, s.t);
  };
  const parentRel = (b) => {
    const e = entries.find((x) => x.bone === b.parent);
    if (e) return e.rel;
    if (b.parent === rootBone) return rootEntry.rel;
    return null;
  };
  // cache parents
  for (const e of entries) {
    e.parentRel = parentRel(e.bone);
    e.parentEntry = entries.find((x) => x.bone === e.bone.parent) ?? null;
  }

  // The feet. The legs' bones aim along the drake's legs, but the GLB's wrist / toe stands higher above its
  // claws than the drake's does (aimed straight at the drake's, the front claws went half a metre into the
  // floor). A two-bone IK on each leg's last two bones puts the end joint where the drake's foot is, raised to
  // the GLB's own rest height above the ground; the drake's planted height is the lowest its foot has been
  // (its contacts sit on y = 0), so a step lifts the GLB's foot by as much as the drake's.
  const legs = [];
  for (const L of legDefs) {
    const n = L.bones.length;
    const b1 = L.bones[n - 2], b2 = L.bones[n - 1];
    const e1 = entries.find((e) => e.bone === b1), e2 = entries.find((e) => e.bone === b2), eEnd = entries.find((e) => e.bone === L.end);
    if (e1 && e2 && eEnd && e1.parentRel) {
      legs.push({
        b1, b2, end: L.end, e1, e2, eEnd, proc: L.proc, kind: L.kind, k: L.k, hG: L.hG, minY: Infinity,
        bend: L.bend.clone().applyQuaternion(glbRest(rootBone).clone().invert()), pv: L.bend.clone(),
        // the foot planted: its rest turn against the body's (Root's), so it stays flat on the ground
        flat: glbRest(rootBone).clone().invert().multiply(glbRest(L.end)),
        // (a fore paw) its claws in the paw bone's own frame: the axis from the wrist and the length (model units)
        claw: L.kind === 'arms' ? clawAxis(src, L.end, g) : null,
        padS: 0, // (the pad's turn, eased)
        // (a fore paw) its pad: straight down at rest (the GLB stands on its pads), in the paw bone's own frame
        sole: L.kind === 'arms' ? new THREE.Vector3(0, -1, 0).applyQuaternion(glbRest(L.end).clone().invert()) : null,
      });
    }
  }
  const LA = new THREE.Vector3(), LB = new THREE.Vector3(), LC = new THREE.Vector3(), LT = new THREE.Vector3();
  const NB = new THREE.Vector3(), NC = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
  const _u = new THREE.Vector3(), _w = new THREE.Vector3();
  const qFlat = new THREE.Quaternion(), qFollow = new THREE.Quaternion();
  const CD = new THREE.Vector3(), CT = new THREE.Vector3(), CE = new THREE.Vector3();
  const LIFT_FULL = 1.2 / 1.875; // (model units) a foot this high off the ground follows its leg fully
  // (the swat) the lifted paw's pad turned toward the hero: at most `max` rad about the forearm, `fore` of it as the
  // forearm's roll (the rest at the wrist), aimed at the hero `y` m above his feet. One way round only (the left paw one
  // way, the right mirrored): the shorter way round flipped between the two ways in 0.1 s as the forearm rose. A target
  // a little the other way (`back` rad) eases the turn to 0. (`?wyrmPad=up`: rolled the other way, palm up toward the
  // game's camera, 60 degrees above the line to the hero: the owner 2026-12-07 "no its doing it the opposite way";
  // `?wyrmPad=0`: the paw as the owner first saw `f`, its pad out to the side)
  const padQ = new URLSearchParams(globalThis.location?.search ?? '').get('wyrmPad');
  const PAD_TURN = { max: Math.PI / 2, fore: 0.5, y: 2, rise: Math.PI / 3, up: padQ === 'up', back: Math.PI / 3, rate: 8, on: padQ !== '0' };
  const footIK = (dt = 1 / 60) => {
    for (const L of legs) {
      clawWristW(L, dragon, dt); // (`?clawWrist=a|b`: the swat's weight on this paw, polish/clawwrist.js)
      relP(L.b1, LA);
      relP(L.b2, LB);
      relP(L.end, LC);
      relP(L.proc, LT);
      // the height: the drake's claw tip (rig.pt.<legs|arms>[k].toe, world: on the ground while planted, raised
      // through a step) plus the GLB's wrist / toe height over its own claws; without it, the lowest the
      // drake's wrist has been (a fallback: it dips while the wyrm wakes)
      const toe = dragon?.rig?.pt?.[L.kind]?.[L.k]?.toe;
      let up = 0; // how high the drake's claws are off the ground
      if (toe && Number.isFinite(toe.y)) {
        up = _w.copy(toe).applyMatrix4(rootInv).y;
        LT.y = up + L.hG;
      } else {
        if (LT.y < L.minY) L.minY = LT.y;
        LT.y += L.hG - L.minY;
      }
      // (`?wyrmPaws=d`, ADR-wyrm-claws) a keyed claw blow (pose.pawAim): the claws ON the rig's toe (the hit sphere), the
      // paw along the blow's own claw direction, the elbow to the rig's elbow side; blended by how much the blow holds it
      let aw = 0;
      if (L.claw && toe) {
        const rs = dragon?.rig?.s, pa = dragon?.pose?.pawAim?.[L.k];
        if (rs && pa) aw = Math.min(1, (rs.pawAimW?.[L.k] ?? 0) * Math.max(rs.pawW?.[L.k] ?? 0, rs.rear ?? 0, rs.airborne ?? 0));
        if (aw > 0.001) {
          CD.copy(pa.dir).applyQuaternion(rootQInv).normalize();
          CT.copy(toe).applyMatrix4(rootInv).addScaledVector(CD, -L.claw.len);
          LT.lerp(CT, aw);
        } else aw = 0;
      }
      const a = LA.distanceTo(LB), b = LB.distanceTo(LC);
      _d.subVectors(LT, LA);
      let dist = _d.length();
      if (!(dist > 1e-6) || !(a > 1e-6) || !(b > 1e-6)) continue;
      _d.divideScalar(dist);
      dist = Math.min(a + b - 1e-4, Math.max(Math.abs(a - b) + 1e-4, dist));
      // the bend: the GLB's own elbow / hock side as exported, carried with the body. (Bent toward the drake's
      // elbow instead, the arm flipped 40-50 degrees in a frame whenever the drake's planted arm stood nearly
      // straight: its elbow crossed the shoulder-to-foot line from one side to the other.)
      _v.copy(L.bend).applyQuaternion(rootEntry.rel);
      // ADR-combat-ink. Rotate the hind knee pole around the planted
      // hip-to-toe axis. The foot target and gameplay skeleton stay fixed.
      const stomp = dragon?.brain?.action;
      if (L.kind === 'legs' && stomp?.name === 'stomp' && dragon.game?.fx?.astra?.pass('stomp')?.revision >= 3) {
        const t = Math.max(0, Math.min(1, stomp.k || 0)), u = t * t * (3 - 2 * t);
        const sign = L.k ? -1 : 1;
        const load = stomp.phase === 'windup' ? 0.32 * u + 0.09 * Math.sin(Math.PI * t)
          : stomp.phase === 'active' ? 0.32 - 0.51 * u
          : -0.19 * (1 - u) + 0.12 * Math.sin(Math.PI * t) * (1 - t);
        _v.applyAxisAngle(_d, load * sign * (L.k ? 0.84 : 1));
      }
      if (aw > 0) {
        // the rig's elbow off the shoulder -> wrist line, unit, blended in
        const el = dragon.rig.pt.arms?.[L.k]?.elbow;
        if (el) {
          CE.copy(el).applyMatrix4(rootInv).sub(LA);
          CE.addScaledVector(_d, -CE.dot(_d));
          if (CE.lengthSq() > 1e-8) _v.normalize().lerp(CE.normalize(), aw);
        }
      }
      _v.addScaledVector(_d, -_v.dot(_d));
      if (_v.lengthSq() > 1e-6) L.pv.copy(_v.normalize());
      else _v.copy(L.pv);
      const x = (a * a - b * b + dist * dist) / (2 * dist);
      const y = Math.sqrt(Math.max(0, a * a - x * x));
      NB.copy(LA).addScaledVector(_d, x).addScaledVector(_v, y);
      NC.copy(LA).addScaledVector(_d, dist);
      q1.setFromUnitVectors(_u.subVectors(LB, LA).normalize(), _w.subVectors(NB, LA).normalize());
      L.e1.rel.premultiply(q1);
      L.e2.rel.premultiply(q1);
      _u.subVectors(LC, LB).applyQuaternion(q1).normalize();
      q2.setFromUnitVectors(_u, _w.subVectors(NC, NB).normalize());
      L.e2.rel.premultiply(q2);
      L.b1.quaternion.copy(inv.copy(L.e1.parentRel).invert().multiply(L.e1.rel));
      L.b2.quaternion.copy(inv.copy(L.e1.rel).invert().multiply(L.e2.rel));
      // the foot: flat with the body while planted, following its leg as it lifts (a swipe, a step)
      up = clawWristLift(L, up, LIFT_FULL, dt); // (`?clawWrist=b`: the swat paw's lift let go over frames, polish/clawwrist.js)
      qFlat.copy(rootEntry.rel).multiply(L.flat);
      qFollow.copy(L.e2.rel).multiply(L.eEnd.restLocal);
      qFlat.slerp(qFollow, Math.min(1, Math.max(0, up / LIFT_FULL)));
      if (aw > 0) {
        // the paw swung (from following its forearm) so its claws point along the blow's direction: the wrist curls
        // and snaps with the keys
        _u.copy(L.claw.axis).applyQuaternion(qFollow);
        q1.setFromUnitVectors(_u, CD);
        q2.copy(qFollow).premultiply(q1);
        qFlat.slerp(q2, aw);
      }
      // (`?wyrmPaws=f`, the swat) the wrist's curl: the paw turned about the wrist's hinge (across the forearm and the
      // elbow's bend side), as much as it is lifted. + cocks it back, the claws up: measured on the GLB's bones the
      // wrist's bend reaches -23 degrees at the swat's cock, inside the -39 .. 6 of the stomps and the pounce; the other
      // way (+23) folded the paw back under itself, as the owner turned down on `d`
      const cu = L.claw ? dragon?.rig?.s?.pawCurl?.[L.k] ?? 0 : 0;
      if (Math.abs(cu) > 1e-3 && Number.isFinite(cu)) {
        _u.subVectors(NC, NB).normalize();
        _w.crossVectors(_u, L.pv);
        if (_w.lengthSq() > 1e-8) {
          q1.setFromAxisAngle(_w.normalize(), cu * Math.min(1, Math.max(0, up / LIFT_FULL)));
          qFlat.premultiply(q1);
        }
      }
      if (L.claw && L.cwW > 1e-3) clawWristPaw(L, qFlat, _u.subVectors(NC, NB).normalize(), up / LIFT_FULL); // (`?clawWrist=a|b`: the wrist kept in range)
      // (`?wyrmPaws=f`, the swat; the owner 2026-12-07: "the paw bottom needs to be showing when it lifts its paw") the
      // pad turned toward the hero while the paw is raised: the forearm and the paw rolled about the forearm (the
      // wrist's turn, shared so neither joint twists past what the stomps do), by the keyed weight (pose.pawSole) and
      // how far the paw is lifted. Cocked out wide without it, the pad faced out to the side and a little down
      const so = L.sole && PAD_TURN.on ? dragon?.rig?.s?.pawSole?.[L.k] ?? 0 : 0;
      const hp = dragon?.game?.player?.position;
      if (so > 1e-3 && Number.isFinite(so) && hp && Number.isFinite(hp.x)) {
        _u.subVectors(NC, NB).normalize();
        CT.copy(L.sole).applyQuaternion(qFlat); // the pad now
        if (PAD_TURN.up) {
          // (`?wyrmPad=up`: up, and toward the hero)
          CE.copy(hp).applyMatrix4(rootInv).sub(NC).setY(0);
          if (CE.lengthSq() > 1e-8) CE.normalize().multiplyScalar(Math.cos(PAD_TURN.rise));
          CE.y = Math.sin(PAD_TURN.rise);
        } else CE.set(hp.x, hp.y + PAD_TURN.y, hp.z).applyMatrix4(rootInv).sub(NC); // (at the hero)
        CT.addScaledVector(_u, -CT.dot(_u));
        CE.addScaledVector(_u, -CE.dot(_u));
        if (CT.lengthSq() > 1e-8 && CE.lengthSq() > 1e-8) {
          CT.normalize();
          CE.normalize();
          // (the turn its one way, 0 .. 2 pi; past `max` held there, the last `back` of the circle easing back to 0:
          // continuous all the way round)
          const sg = (L.k === 0 ? -1 : 1) * (PAD_TURN.up ? -1 : 1);
          let a = Math.atan2(_w.crossVectors(CT, CE).dot(_u), CT.dot(CE)) * sg;
          if (a < 0) a += 2 * Math.PI;
          const M = PAD_TURN.max, B2 = 2 * Math.PI - PAD_TURN.back;
          a = a <= M ? a : a < B2 ? M : (M * (2 * Math.PI - a)) / PAD_TURN.back;
          // (eased, `rate` 1/s: as the paw swept past the hero in the strike the aim swung 38 degrees and back in three
          // frames, a pop at the wrist)
          if (Number.isFinite(a)) L.padS += (a - L.padS) * (1 - Math.exp(-PAD_TURN.rate * Math.max(0, Math.min(0.1, dt))));
          const ang = L.padS * sg * Math.min(1, so) * Math.min(1, Math.max(0, up / LIFT_FULL));
          if (Number.isFinite(ang) && Math.abs(ang) > 1e-4) {
            q1.setFromAxisAngle(_u, ang * PAD_TURN.fore);
            L.e2.rel.premultiply(q1);
            L.b2.quaternion.copy(inv.copy(L.e1.rel).invert().multiply(L.e2.rel));
            q1.setFromAxisAngle(_u, ang);
            qFlat.premultiply(q1);
          }
        }
      } else if (L.claw) L.padS = 0;
      L.end.quaternion.copy(inv.copy(L.e2.rel).invert().multiply(qFlat));
    }
  };

  // The neck and the skull. In the GLB, bone_5 is the back of the skull and bone_6 its front: the face's
  // vertices are weighted between the two (about a fifth on bone_5), so any bend or stretch between them
  // folds the face. They turn as ONE piece, exactly as the drake's head joint is turned (its frame: +Z the
  // snout, +Y up, the GLB head's own rest frame in the root's space), and bone_4 (the neck) aims from where
  // it sits at the drake's head joint and stretches every frame so the skull sits on it (the bite's hit
  // sphere). (Turning the head by the drake's change since its BUILD pose tipped it ~100 degrees up and
  // back: the drake is built with its neck straight up and the rig bends it forward.)
  const b4 = B('bone_4'), b5 = B('bone_5'), b6 = B('bone_6');
  const sp2Entry = entries.find((e) => e.bone === B('Spine_2'));
  const neck = b4 && b5 && b6 && sp2Entry && model.head && model.neckBase
    ? {
        D4: relQ(model.neckBase, new THREE.Quaternion()).invert().multiply(glbRest(b4)),
        R5: glbRest(b5).clone(),
        axis4: childDir(b4),
        dir5: b5.position.clone().normalize(),
        len5: b5.position.length(),
        q6: b6.quaternion.clone(),
        mouth5: mouthIn(src, b5),
        Q4: new THREE.Quaternion(),
        Q5: new THREE.Quaternion(),
      }
    : null;

  // The eyes: the model's own two red dots (held in the skull bone's frame); the wyrm's eye glints
  // (fx.eyeGlints) burn there. At the game camera the painted eyes are smaller than a letter.
  const eyes = findEyes(src, B('bone_6'));
  h.eyes = eyes ? eyes.local.map(() => new THREE.Vector3()) : null;

  const jaw = jawBone && model.jaw && model.head
    ? {
        bone: jawBone,
        rest: glbRest(jawBone).clone(),
        H: new THREE.Quaternion(), L: new THREE.Quaternion(), D: new THREE.Quaternion(), P: new THREE.Quaternion(),
        // where the fire leaves: the middle of the open mouth, between the upper lip (on the skull) and the lower
        // (on the jaw), a little way in from the tip (FIRE)
        up: mouthIn(src, b6, FIRE.up),
        lo: mouthIn(src, jawBone, FIRE.lo),
        shift: new THREE.Vector3(),
      }
    : null;

  // the wings' fingers (reskinWing): each pairs with the drake's finger of the same rank, leading edge first
  const fingers = [];
  hands.forEach((H, j) => {
    const k = model.wings.findIndex((w) => w.side === (j ? -1 : 1));
    if (H && k >= 0) fingers.push({ k, side: j ? -1 : 1, hand: H.hand, bones: H.bones, lens: H.lens, rest: H.bones.map((b) => b.quaternion.clone()), QH: new THREE.Quaternion(), Q: new THREE.Quaternion() });
  });

  const hipsP = new THREE.Vector3();
  const inv = new THREE.Quaternion();
  const rootW = new THREE.Quaternion(), rootWInv = new THREE.Quaternion();
  const springsOn = new URLSearchParams(globalThis.location?.search ?? '').get('wyrmTail') !== '0';
  let swayT = 0;
  const aimFingers = (ends) => {
    for (const F of fingers) {
      // each finger from the GLB's wrist to the drake's finger tip there (rig.pt.wings[k].tips[i], world), swung
      // from its rest under the hand and stretched along itself to reach it: the membrane folds, spreads and
      // beats with the drake's wing and lies on its hit volumes
      const tips = ends?.[F.k] ?? dragon?.rig?.pt?.wings?.[F.k]?.tips;
      if (!tips) continue;
      relP(F.hand, P0);
      relQ(F.hand, F.QH);
      for (let i = 0; i < F.bones.length; i++) {
        const t = tips[i], b = F.bones[i];
        if (!t || !Number.isFinite(t.x + t.y + t.z)) continue;
        keepSide(_d.copy(t).applyMatrix4(rootInv), F.side, 2).sub(P0);
        const len = _d.length();
        if (!(len > 1e-5)) continue;
        _d.divideScalar(len);
        F.Q.copy(F.QH).multiply(F.rest[i]);
        _a.set(0, 1, 0).applyQuaternion(F.Q);
        _q.setFromUnitVectors(_a, _d);
        F.Q.premultiply(_q);
        b.quaternion.copy(inv.copy(F.QH).invert().multiply(F.Q));
        b.scale.set(1, Math.min(WING.maxStretch, Math.max(WING.minStretch, len / (F.lens[i] * g))), 1);
      }
    }
  };
  h.sync = (dt = 1 / 60) => {
    root.updateMatrixWorld(true);
    rootQInv.copy(root.getWorldQuaternion(_q)).invert();
    rootInv.copy(root.matrixWorld).invert();
    root.getWorldQuaternion(rootW);
    rootWInv.copy(rootW).invert();
    // Root: the hips' turn; Spine_0 on the hips (Root's parents are identity under the holder of scale g)
    relQ(rootEntry.frame, rootEntry.rel).multiply(rootEntry.D);
    rootBone.quaternion.copy(rootEntry.rel);
    relP(model.hips, hipsP);
    _v.copy(spineOff).applyQuaternion(rootEntry.rel).multiplyScalar(g);
    rootBone.position.copy(hipsP).sub(_v).divideScalar(g);
    swayT += Math.min(Math.max(dt, 0), 0.1);
    const rs = dragon?.rig?.s;
    // the tail as the weapon (a beat struck with its tip, up to its recovery): it follows the drake's tail closely,
    // only its tip a little behind, so the swing reads as the attack drawn (TAIL.weapon); eased in and out
    const act = dragon?.brain?.action;
    const wpn = act?.cur?.part === 'tailTip' && act.phase !== 'recovery' ? 1 : 0;
    tailState.w += (wpn - tailState.w) * (1 - Math.exp(-Math.min(Math.max(dt, 0), 0.1) * TAIL.weapon.rate));
    const tw = tailState.w;
    tailState.calm = rs?.tailCalm ?? 0;
    const couple = TAIL.couple * (1 - (1 - TAIL.weapon.couple) * tw), devK = (1 - (1 - TAIL.weapon.dev) * tw) * tailFlowDevK();
    const swayK = rs ? Math.min(SWAY.max, Math.max(0, (rs.tailWave ?? 0) / SWAY.ref)) * (1 - (rs.sleep ?? 0)) * (1 - (rs.dead ?? 0)) * tailFlowSwayK() : 0;
    tailFlowGlbFrame(model, rootInv);
    for (const e of entries) {
      const Q = e.swing && e.parentRel ? e.rel.copy(e.parentRel).multiply(e.restLocal) : relQ(e.frame, e.rel).multiply(e.D);
      if (e.from && e.to) {
        if (!(e.spring && tailFlowGlbPoint(e.from, P0))) pointOf(e.from, P0);
        if (!(e.spring && tailFlowGlbPoint(e.to, P1))) pointOf(e.to, P1);
        if (e.side) {
          keepSide(P0, e.side, e.keepFrom);
          keepSide(P1, e.side, e.keepTo);
        }
        _d.subVectors(P1, P0);
        if (_d.lengthSq() > 1e-10) {
          _d.normalize();
          _a.copy(e.axis).applyQuaternion(Q);
          _q.setFromUnitVectors(_a, _d);
          Q.premultiply(_q);
        }
      }
      if (e.spring && springsOn) {
        // Each bone springs toward the rig's bend from the bone before it, laid on where that bone has got to
        // (TAIL.couple of it; the rest toward the rig's own direction), so a swing starts at the base and runs
        // down to the tip like a whip, each bone a beat behind the one before (each easing alone toward the rig,
        // the tail moved as one stiff piece). In the world's frame, so a turn of the body leaves it behind.
        // Each bone stays within TAIL.maxDev of the rig's own direction there, so the tail's hit spheres (on the
        // rig's tail) stay on the drawn tail through the fastest sweep.
        // the sway: a slow wave running down the tail, as much as the drake's tailWave asks (it is 0 when its
        // tail is the weapon, asleep or dead); the drake's own wave is a few degrees, still on the thicker tail
        if (swayK > 0) {
          const t = e.spring.t, a = swayK * (SWAY.amp[0] + (SWAY.amp[1] - SWAY.amp[0]) * t);
          const ph = 2 * Math.PI * SWAY.hz * swayT - SWAY.lag * t;
          _q.setFromAxisAngle(_Y, a * Math.sin(ph));
          _q2.setFromAxisAngle(_X, a * SWAY.pitch * Math.sin(0.73 * ph + 1.1));
          Q.premultiply(_q2).premultiply(_q);
        }
        e.raw.copy(Q);
        const pe = e.parentEntry;
        if (pe?.spring && couple > 0) {
          _q2.copy(pe.raw).invert().premultiply(pe.rel).multiply(Q); // parent sprung * inv(parent raw) * raw
          Q.slerp(_q2, couple);
        }
        Q.premultiply(rootW);
        stepSpring(e, Q, dt);
        _q2.copy(e.raw).premultiply(rootW); // (the rig's own, world)
        const dev = e.sq.angleTo(_q2), lim = devK * (TAIL.maxDev[0] + (TAIL.maxDev[1] - TAIL.maxDev[0]) * e.spring.t);
        if (dev > lim) {
          e.sq.rotateTowards(_q2, dev - lim);
          e.av.multiplyScalar(0.6);
        }
        Q.copy(e.sq).premultiply(rootWInv);
      } else if (e.lag > 0) {
        if (!e.init || !(dt > 0)) e.sq.copy(Q);
        else e.sq.slerp(Q, 1 - Math.exp(-Math.min(dt, 0.1) / e.lag));
        e.init = true;
        Q.copy(e.sq);
      }
      if (e.parentRel) e.bone.quaternion.copy(inv.copy(e.parentRel).invert().multiply(Q));
      else e.bone.quaternion.copy(Q);
    }
    if (neck) {
      rootBone.updateMatrixWorld(true); // (where bone_4 sits now)
      relP(b4, P0);
      const Q5 = relQ(model.head, neck.Q5).multiply(neck.R5);
      // where the skull's back (bone_5) must be for the GLB's mouth to sit on the rig's mouth (the fire, the
      // bite and the roar come from there); without the mouth, on the rig's head joint
      if (neck.mouth5 && model.mouth) relP(model.mouth, P1).sub(_v.copy(neck.mouth5).applyQuaternion(Q5).multiplyScalar(g));
      else relP(model.head, P1);
      _d.subVectors(P1, P0);
      const chord = _d.length();
      const Q4 = relQ(model.neckBase, neck.Q4).multiply(neck.D4);
      if (chord > 1e-5) {
        _d.divideScalar(chord);
        _a.copy(neck.axis4).applyQuaternion(Q4);
        _q.setFromUnitVectors(_a, _d);
        Q4.premultiply(_q);
      }
      b4.quaternion.copy(inv.copy(sp2Entry.rel).invert().multiply(Q4));
      b5.position.copy(neck.dir5).multiplyScalar(Math.min(neck.len5 * 4, Math.max(neck.len5 * 0.5, chord / g)));
      b5.quaternion.copy(inv.copy(Q4).invert().multiply(Q5));
      b6.quaternion.copy(neck.q6); // the skull's front stays as exported against its back
    }
    if (jaw) {
      // the jaw opens as the drake's does: its hinge turn (model.jaw.rotation.x, 0 .. 0.7 rad; +x opens, the head's
      // axes: +Z the snout, +Y up), applied to the jaw's rest under the skull's turn
      const H = relQ(model.head, jaw.H);
      jaw.L.setFromAxisAngle(_X, (model.jaw.rotation.x || 0) * JAW.gain);
      jaw.D.copy(H).multiply(jaw.L).multiply(jaw.rest);
      b6.updateWorldMatrix(true, false);
      jaw.bone.quaternion.copy(relQ(b6, jaw.P).invert().multiply(jaw.D));
      // the fire's start (fx.mouthShift, visual only): the drake's mouth is the model's lip line at the snout's tip,
      // so its fire burst out over the nose; it leaves from between the jaws instead. The hit cones keep rig.pt.mouth.
      const fx = dragon?.fx, m = dragon?.rig?.pt?.mouth;
      if (fx && m && jaw.up && jaw.lo) {
        jaw.bone.updateWorldMatrix(false, false);
        _v.copy(jaw.up).applyMatrix4(b6.matrixWorld);
        jaw.shift.copy(jaw.lo).applyMatrix4(jaw.bone.matrixWorld).add(_v).multiplyScalar(0.5).sub(m);
        if (jaw.shift.lengthSq() < FIRE.max * FIRE.max) fx.mouthShift = jaw.shift;
        else fx.mouthShift = null;
      }
    }
    if (legs.length) {
      if (!neck) rootBone.updateMatrixWorld(true);
      footIK(dt);
    }
    aimFingers();
    if (eyes) {
      eyes.bone.updateWorldMatrix(true, false);
      for (let i = 0; i < eyes.local.length; i++) h.eyes[i].copy(eyes.local[i]).applyMatrix4(eyes.bone.matrixWorld);
    }
  };
  h.ready = true;
  h.holder = holder;
  h.heatFingers=fingers;h.tune = { TAIL, WING, SWAY }; // (the Lab / a console can tune these live; the springs read TAIL each frame)
  // (what the drawn body stands on, drawn/body.js; `sails`: the fingers aimed at the drake's again, once it has moved the wings, or at ends of its own;
  // `face`: the eyes, once it has moved the skull. Where the fire leaves the jaws, jaw.shift, stays the retarget's: shots start there;
  // `gape`: how far the jaw is open, rad)
  h.parts = { mesh: src, g, sails: aimFingers, gape: () => (jaw ? (model.jaw.rotation.x || 0) * JAW.gain : 0), face() {
    if (eyes) for (let i = 0; i < eyes.local.length; i++) h.eyes[i].copy(eyes.local[i]).applyMatrix4(eyes.bone.matrixWorld);
  } };
  h.sync();
}

/** Per triangle: does the texture under it read as the crimson membrane? (null when the image can't be read) */
function redTriangles(geo, image) {
  const idx = geo.index, uv = geo.attributes.uv;
  const nTri = (idx ? idx.count : geo.attributes.position.count) / 3;
  const out = new Uint8Array(nTri);
  if (!image || !uv || typeof document === 'undefined') return out;
  const W = 512, H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const cx = c.getContext('2d', { willReadFrequently: true });
  cx.drawImage(image, 0, 0, W, H);
  const px = cx.getImageData(0, 0, W, H).data;
  const vi = (t, k) => (idx ? idx.getX(t * 3 + k) : t * 3 + k);
  for (let t = 0; t < nTri; t++) {
    let r = 0, gg = 0, b = 0;
    for (let k = 0; k < 3; k++) {
      const v = vi(t, k);
      const x = Math.min(W - 1, Math.max(0, Math.floor(uv.getX(v) * W)));
      const y = Math.min(H - 1, Math.max(0, Math.floor(uv.getY(v) * H)));
      const o = (y * W + x) * 4;
      r += px[o];
      gg += px[o + 1];
      b += px[o + 2];
    }
    out[t] = r > 150 && r > gg * 1.7 && r > b * 1.7 ? 1 : 0;
  }
  return out;
}

/** Two indexed geometries sharing the vertex buffers: triangles with red[t] 0, and those with 1 (null if none). */
function splitGeometry(geo, red) {
  const idx = geo.index;
  const nTri = red.length;
  const a = [], b = [];
  for (let t = 0; t < nTri; t++) {
    const dst = red[t] ? b : a;
    for (let k = 0; k < 3; k++) dst.push(idx ? idx.getX(t * 3 + k) : t * 3 + k);
  }
  const mk = (list) => {
    const g2 = new THREE.BufferGeometry();
    for (const k in geo.attributes) g2.setAttribute(k, geo.attributes[k]);
    g2.setIndex(list);
    return g2;
  };
  return [mk(a), b.length ? mk(b) : null];
}

/**
 * aGUV for the wyrm's art source ([along the body, around it], in drake model units): each vertex measured
 * along and around the bone that carries most of its weight.
 */
function addGUV(geo, skeleton, g) {
  const pos = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
  const n = pos.count;
  const out = new Float32Array(n * 2);
  const bones = skeleton.bones;
  // rest heads and axes, from the bind inverses
  const heads = [], axes = [], ups = [], along0 = [];
  const m = new THREE.Matrix4();
  bones.forEach((b, i) => {
    m.copy(skeleton.boneInverses[i]).invert();
    const hd = new THREE.Vector3().setFromMatrixPosition(m);
    heads.push(hd);
  });
  bones.forEach((b, i) => {
    const c = b.children.find((k) => k.isBone);
    const ci = c ? bones.indexOf(c) : -1;
    const pi = bones.indexOf(b.parent);
    const ax = new THREE.Vector3();
    if (ci >= 0) ax.subVectors(heads[ci], heads[i]);
    else if (pi >= 0) ax.subVectors(heads[i], heads[pi]);
    if (ax.lengthSq() < 1e-12) ax.set(0, 0, 1);
    ax.normalize();
    axes.push(ax);
    const up = Math.abs(ax.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    up.sub(ax.clone().multiplyScalar(up.dot(ax))).normalize();
    ups.push(up);
    // distance from the chain's start
    let d = 0, k = i;
    while (k >= 0 && bones[k].parent?.isBone) {
      const p = bones.indexOf(bones[k].parent);
      d += heads[k].distanceTo(heads[p]);
      k = p;
    }
    along0.push(d);
  });
  const side = new THREE.Vector3();
  for (let v = 0; v < n; v++) {
    let best = 0, bw = -1;
    for (let k = 0; k < 4; k++) {
      const w = sw.getComponent(v, k);
      if (w > bw) {
        bw = w;
        best = si.getComponent(v, k);
      }
    }
    _v.fromBufferAttribute(pos, v).sub(heads[best]);
    const ax = axes[best], up = ups[best];
    const al = _v.dot(ax);
    _v2.copy(_v).addScaledVector(ax, -al);
    side.crossVectors(ax, up);
    const ang = Math.atan2(_v2.dot(side), _v2.dot(up));
    const r = Math.max(0.01, _v2.length());
    out[v * 2] = (along0[best] + al) * g;
    out[v * 2 + 1] = ang * r * g;
  }
  geo.setAttribute('aGUV', new THREE.BufferAttribute(out, 2));
}

/**
 * (`?wyrmPaws=d`) A fore paw's claws in its bone's own frame: the unit axis from the wrist to the claw tips (the mean of
 * the paw's farthest 8 % of vertices, those the paw bone holds most) and that length in model units (x g). Null when the
 * mesh does not say.
 */
function clawAxis(mesh, bone, g) {
  const sk = mesh.skeleton, geo = mesh.geometry;
  const bi = sk.bones.indexOf(bone);
  const pos = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
  if (bi < 0 || !pos || !si || !sw) return null;
  const inv = sk.boneInverses[bi];
  const pts = [];
  for (let v = 0; v < pos.count; v++) {
    let best = -1, bw = -1;
    for (let k = 0; k < 4; k++) {
      const w = sw.getComponent(v, k);
      if (w > bw) {
        bw = w;
        best = si.getComponent(v, k);
      }
    }
    if (best !== bi || bw < 0.6) continue;
    pts.push(new THREE.Vector3().fromBufferAttribute(pos, v).applyMatrix4(inv));
  }
  if (pts.length < 10) return null;
  pts.sort((a, b) => b.lengthSq() - a.lengthSq());
  const n = Math.max(3, Math.round(pts.length * 0.08));
  const tip = new THREE.Vector3();
  for (let i = 0; i < n; i++) tip.add(pts[i]);
  tip.divideScalar(n);
  const len = tip.length();
  if (!(len > 1e-5)) return null;
  return { axis: tip.clone().divideScalar(len), len: len * g };
}

// Where this GLB's eyes are, in its mesh space: two small red dots low on the snout, found by rendering the
// exported model and picking the reddest pixels of each side of the head. The atlas is cut in hundreds of
// scattered islands and each eye is a few texels, so a search of the texture alone found the mouth instead.
const EYES_MESH = [
  [0.021, 0.278, 0.458],
  [-0.022, 0.278, 0.455],
];

/**
 * The two eyes, each a point in the skull bone's frame (bind pose: boneInverse * bindMatrix * p), so that
 * skull.matrixWorld * point follows the skinned surface. Null when the skull bone is missing.
 */
function findEyes(mesh, head) {
  const bi = head ? mesh.skeleton.bones.indexOf(head) : -1;
  if (bi < 0) return null;
  const toHead = new THREE.Matrix4().copy(mesh.skeleton.boneInverses[bi]).multiply(mesh.bindMatrix);
  return { bone: head, local: EYES_MESH.map((p) => new THREE.Vector3(...p).applyMatrix4(toHead)) };
}

// ---------------------------------------------------------------- bones the export lacks
// All of these are in the GLB's own mesh space (its bind pose; bindMatrix is identity), in GLB units.

/** How many bones the tail is re-skinned onto (the export has five, each a fifth of the tail: it bent in kinks). */
const TAIL_N = 12;
/**
 * The lower jaw. The skull's vertices are split by which they are nearer to ALONG THE SURFACE: the jaw's underside
 * (`lower`: ahead of z, below y) or the snout's top (`upper`: ahead of z, above y); the mouth's slit lies between
 * them, so the split follows it, teeth and all (a flat cut through the head took the snout's tip with the jaw). The
 * split blends over `blend` (of the two distances' difference over their sum) and fades in from z0 to z1 along the
 * head, behind which nothing moves. `hinge`: the bone's pivot under the mouth's corner. Read off renders of the model.
 */
const JAW = {
  hinge: [0, 0.242, 0.405],
  region: 0.38, // (z) the skull's part searched
  upper: { z: 0.45, y: 0.258 },
  lower: { z: 0.44, y: 0.221 },
  blend: 0.15,
  z0: 0.405,
  z1: 0.43,
  gain: 0.75, // of the drake's hinge angle (its 0.7 rad wide open hung the long GLB jaw down past the chin)
};
const _X = new THREE.Vector3(1, 0, 0);
const _one = new THREE.Vector3(1, 1, 1);
/**
 * The wings. The export's hand is two bones (bone_18 at the wrist, bone_19 beyond it) holding the whole membrane,
 * so it could not fold or spread. reskinWing fans it onto four finger bones from the wrist, one per drake finger:
 * each membrane vertex shared between the two fingers either side of its angle round the wrist (in the membrane's
 * own plane), the hand near the wrist (`rigid` .. `soft`, GLB units) kept on the wrist bone. The fingers lie on
 * the membrane's angular spread (`spread`: the quantiles of the angles of the vertices farther than `far`, so a
 * stray vertex or a short flap does not set it; `outer`: the shortest a finger is), leading edge (the higher end) first; each one's length is the membrane's farthest reach within `window`
 * (rad) of it. `minStretch` / `maxStretch`: how far a finger may stretch to reach the drake's tip.
 */
const WING = {
  rigid: 0.04, soft: 0.11, outer: 0.2, far: 0.32, spread: [0.03, 0.97], window: 0.22, minStretch: 0.3, maxStretch: 2.5,
  keep: [0.8, 1.2, 1.4], // (root units, see keepSide: the elbow, the wrist, the finger tips)
  keepW: 0.35,
};
/**
 * The wings keep apart. The drake's beat raises both wings over its back and its chest twist crosses them there (a
 * buffet's windup: the wrists swap sides by up to ~2.5 m), which its thin bones hid; the GLB's membranes went
 * through each other. A wing's joint (`k`: WING.keep's index) stays out on its own side (`side` 1: +x in the root's
 * frame): x * side eases to no less than keep[k], from keepW above it (smooth, untouched farther out). In place.
 */
function keepSide(p, side, k) {
  const m = k == null ? null : WING.keep[k];
  if (m == null || !side) return p;
  const u = p.x * side, w = WING.keepW;
  if (u < m + w) p.x = side * (m + w * Math.exp((u - m - w) / w));
  return p;
}
/** The mouth's front, between the jaws at the snout: placed on the drake's mouth joint (rig.pt.mouth). */
const MOUTH_MESH = [0, 0.234, 0.488];
/**
 * Where the fire leaves the mouth (mesh space, the head's +Z the snout): the middle of `up` (the upper lip, on the
 * skull) and `lo` (the lower, on the jaw) as the jaw opens, a little way in from the tip (0.488) so the jaws frame it;
 * `max` (m): a shift larger than this is ignored (a pose gone wrong).
 */
const FIRE = { up: [0, 0.254, 0.462], lo: [0, 0.226, 0.462], max: 2.5 };

/**
 * The tail's springs: each bone's by where it is along the tail (0 base .. 1 tip; Hz and damping ratio from f0 / z0
 * to f1 / z1), stiff at the base, loose at the tip. `couple`: how much a bone's target follows the bone before it
 * (1: wholly; the lag then adds up down the tail, a whip) rather than the rig's direction (0: each bone alone);
 * `maxDev` (rad, base .. tip): the farthest a bone may lag from the rig's direction (the hit spheres ride the rig).
 */
const TAIL = {
  f0: 9, f1: 4.2, z0: 0.65, z1: 0.5, couple: 0.7, maxDev: [0.08, 0.22], // (maxDev: rad, base .. tip)
  // while the tail strikes (owner, 2026-12-05: in the tail lash it lagged and curved off the attack): x `f` the
  // springs' Hz, x `couple` the coupling, x `dev` the lag allowed; `rate` (1/s) how fast it eases in and out
  weapon: { f: TAIL_GIVE.glbF, couple: 0.35, dev: TAIL_GIVE.glbDev, rate: 8 } /* (?tailGive: tailGive.js) */,
  // as the drake's tail settles after a strike (its rig.s.tailCalm, rig/anim.js TAIL_STRIKE.settle) the damping goes to
  // this (tailGive.js TAIL_SETTLE.glbZ, ?tailSettle=)
  get settleZ() { return TAIL_SETTLE.glbZ; },
};
/**
 * The tail's sway, on top of the drake's tail: each bone turned side to side (and `pitch` of that up and down) by
 * `amp` (rad, base .. tip) x the drake's s.tailWave / `ref` (its resting wave; at most `max` x), `hz` times a second,
 * the wave reaching the tip `lag` rad behind the base.
 */
const SWAY = { amp: [0.02, 0.11], hz: 0.36, lag: 2.6, pitch: 0.35, ref: 0.07, max: 2.5 };
const _Y = new THREE.Vector3(0, 1, 0);
function tailSpring(t, st) {
  return {
    t,
    get f() { return (TAIL.f0 + (TAIL.f1 - TAIL.f0) * t) * (1 + (TAIL.weapon.f - 1) * (st?.w ?? 0)); },
    get z() { const z = TAIL.z0 + (TAIL.z1 - TAIL.z0) * t; return z + (TAIL.settleZ - z) * (st?.calm ?? 0); },
  };
}

const _sq = new THREE.Quaternion(), _se = new THREE.Vector3();
/** One spring step: e.sq (a world rotation) and e.av (its angular velocity) pulled toward `target`. */
function stepSpring(e, target, dt) {
  if (!e.init || !(dt > 0)) {
    e.sq.copy(target);
    e.av.set(0, 0, 0);
    e.init = true;
    return;
  }
  const w = 2 * Math.PI * e.spring.f, k = w * w, c = 2 * e.spring.z * w;
  let left = Math.min(dt, 0.1);
  while (left > 1e-6) {
    const h = Math.min(left, 1 / 240); // (fine enough for the weapon's stiffer springs: c * h < 1)
    left -= h;
    _sq.copy(e.sq).invert().premultiply(target); // target * inv(sq)
    if (_sq.w < 0) _sq.set(-_sq.x, -_sq.y, -_sq.z, -_sq.w);
    const sinH = Math.sqrt(_sq.x * _sq.x + _sq.y * _sq.y + _sq.z * _sq.z);
    const ang = 2 * Math.atan2(sinH, _sq.w);
    if (sinH > 1e-9) _se.set(_sq.x, _sq.y, _sq.z).multiplyScalar(ang / sinH);
    else _se.set(0, 0, 0);
    e.av.addScaledVector(_se, k * h).multiplyScalar(Math.max(0, 1 - c * h));
    const a = e.av.length() * h;
    if (a > 1e-9) {
      _se.copy(e.av).normalize();
      _sq.setFromAxisAngle(_se, a);
      e.sq.premultiply(_sq).normalize();
    }
  }
}

/** A point given in mesh space (default the mouth's front), in `bone`'s own frame (bind pose), or null. */
function mouthIn(mesh, bone, p = MOUTH_MESH) {
  const i = mesh.skeleton.bones.indexOf(bone);
  if (i < 0) return null;
  return new THREE.Vector3(...p).applyMatrix4(new THREE.Matrix4().copy(mesh.skeleton.boneInverses[i]).multiply(mesh.bindMatrix));
}

/**
 * Add bones to a skinned mesh's skeleton: defs = [{ name, parent (a Bone, or the index of an earlier def), at
 * (mesh space), q (optional: its turn in mesh space at bind) }], axis-aligned in mesh space at bind without q. Rebinds the mesh to a new skeleton; returns the bones.
 */
function extendSkeleton(mesh, defs) {
  const sk = mesh.skeleton;
  const bones = sk.bones.slice(), invs = sk.boneInverses.map((m) => m.clone());
  const out = [], bindW = [];
  for (const d of defs) {
    const parent = typeof d.parent === 'number' ? out[d.parent] : d.parent;
    const pw = typeof d.parent === 'number' ? bindW[d.parent] : new THREE.Matrix4().copy(invs[bones.indexOf(parent)]).invert();
    const w = d.q ? new THREE.Matrix4().compose(d.at, d.q, _one) : new THREE.Matrix4().makeTranslation(d.at.x, d.at.y, d.at.z);
    const b = new THREE.Bone();
    b.name = d.name;
    pw.clone().invert().multiply(w).decompose(b.position, b.quaternion, b.scale);
    parent.add(b);
    bones.push(b);
    invs.push(w.clone().invert());
    out.push(b);
    bindW.push(w);
  }
  mesh.bind(new THREE.Skeleton(bones, invs), mesh.bindMatrix);
  return out;
}

/** Rewrite every vertex's four bone weights through fn(map index -> weight, vertex) (keeps the heaviest four). */
function reweight(geo, fn) {
  const si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
  const m = new Map();
  for (let v = 0; v < si.count; v++) {
    m.clear();
    for (let k = 0; k < 4; k++) {
      const w = sw.getComponent(v, k);
      if (w > 0) m.set(si.getComponent(v, k), (m.get(si.getComponent(v, k)) ?? 0) + w);
    }
    if (!fn(m, v)) continue;
    const top = [...m].filter(([, w]) => w > 1e-5).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = top.reduce((t, [, w]) => t + w, 0) || 1;
    for (let k = 0; k < 4; k++) {
      si.setComponent(v, k, top[k]?.[0] ?? 0);
      sw.setComponent(v, k, (top[k]?.[1] ?? 0) / sum);
    }
  }
  si.needsUpdate = true;
  sw.needsUpdate = true;
}

const bindPos = (mesh, b) => new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(mesh.skeleton.boneInverses[mesh.skeleton.bones.indexOf(b)]).invert());

/**
 * The tail on TAIL_N bones: a chain laid along the export's five tail bones (to its farthest vertex), each vertex's
 * tail weight shared between the two new bones either side of where it lies along the tail. Null if the export's
 * tail bones are missing. Returns { names, end, bones }.
 */
export function reskinTail(mesh, B) {
  const tb = ['bone_35', 'Tail_0', 'Tail_1', 'Tail_2', 'bone_39'].map(B);
  if (tb.some((b) => !b)) return null;
  const sk = mesh.skeleton, geo = mesh.geometry, pos = geo.attributes.position;
  const ti = tb.map((b) => sk.bones.indexOf(b));
  const tiSet = new Set(ti);
  const poly = tb.map((b) => bindPos(mesh, b));
  // the tip: the farthest vertex held by the last tail bone, along the last segment
  const last = poly[4].clone().sub(poly[3]).normalize();
  const p = new THREE.Vector3();
  let far = 0.02;
  reweight(geo, (m, v) => {
    if ((m.get(ti[4]) ?? 0) > 0.5) far = Math.max(far, p.fromBufferAttribute(pos, v).sub(poly[4]).dot(last));
    return false;
  });
  poly.push(poly[4].clone().addScaledVector(last, far));
  const cum = [0];
  for (let i = 1; i < poly.length; i++) cum.push(cum[i - 1] + poly[i].distanceTo(poly[i - 1]));
  const L = cum[cum.length - 1];
  const at = (s) => {
    let i = 0;
    while (i < poly.length - 2 && cum[i + 1] < s) i++;
    return poly[i].clone().lerp(poly[i + 1], Math.min(1, Math.max(0, (s - cum[i]) / Math.max(1e-9, cum[i + 1] - cum[i]))));
  };
  const defs = [];
  for (let i = 0; i <= TAIL_N; i++) defs.push({ name: `wyrmTail_${i}`, parent: i ? i - 1 : tb[0].parent, at: at((L * i) / TAIL_N) });
  const nb = extendSkeleton(mesh, defs);
  const base = mesh.skeleton.bones.indexOf(nb[0]);
  const seg = new THREE.Vector3(), q = new THREE.Vector3();
  reweight(geo, (m, v) => {
    let wt = 0;
    for (const [i, w] of m) if (tiSet.has(i)) wt += w;
    if (wt <= 0) return false;
    for (const i of ti) m.delete(i);
    // where along the tail: the nearest point of the polyline
    p.fromBufferAttribute(pos, v);
    let best = Infinity, s = 0;
    for (let i = 0; i < poly.length - 1; i++) {
      seg.subVectors(poly[i + 1], poly[i]);
      const len2 = Math.max(1e-12, seg.lengthSq());
      const t = Math.min(1, Math.max(0, q.subVectors(p, poly[i]).dot(seg) / len2));
      const d = q.copy(poly[i]).addScaledVector(seg, t).distanceToSquared(p);
      if (d < best) {
        best = d;
        s = cum[i] + t * Math.sqrt(len2);
      }
    }
    const u = Math.min(TAIL_N - 1, Math.max(0, (s / L) * TAIL_N - 0.5)); // (a bone's middle holds it fully)
    const i0 = Math.min(TAIL_N - 1, Math.floor(u)), f = i0 < TAIL_N - 1 ? u - i0 : 0;
    m.set(base + i0, (m.get(base + i0) ?? 0) + wt * (1 - f));
    if (f > 0) m.set(base + i0 + 1, (m.get(base + i0 + 1) ?? 0) + wt * f);
    return true;
  });
  return { names: nb.slice(0, TAIL_N).map((b) => b.name), end: nb[TAIL_N].name, bones: nb };
}

/**
 * One wing's membrane on four finger bones from its wrist (see WING). side 1 left (bone_15..19), -1 right
 * (bone_20..24). Returns { bones (leading edge first), hand (the wrist bone), lens (GLB units) }, or null.
 */
export function reskinWing(mesh, B, side) {
  const o = side > 0 ? 15 : 20;
  const hand = B(`bone_${o + 3}`), beyond = B(`bone_${o + 4}`);
  if (!hand || !beyond) return null;
  const sk = mesh.skeleton, geo = mesh.geometry, pos = geo.attributes.position;
  const ih = sk.bones.indexOf(hand), ib = sk.bones.indexOf(beyond);
  const W = bindPos(mesh, hand), Hd = bindPos(mesh, beyond).sub(W);
  const p = new THREE.Vector3();
  // the membrane's plane: the least-spread axis of the vertices the hand holds (a 3x3 Jacobi)
  const pts = [];
  reweight(geo, (m, v) => {
    if ((m.get(ih) ?? 0) + (m.get(ib) ?? 0) > 0.5) pts.push(p.fromBufferAttribute(pos, v).clone());
    return false;
  });
  if (pts.length < 20) return null;
  const c = new THREE.Vector3();
  for (const q of pts) c.add(q);
  c.divideScalar(pts.length);
  const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const q of pts) {
    const d = [q.x - c.x, q.y - c.y, q.z - c.z];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) C[i][j] += d[i] * d[j];
  }
  const N = leastAxis(C);
  const u = Hd.clone().addScaledVector(N, -Hd.dot(N)).normalize(), w = new THREE.Vector3().crossVectors(N, u);
  const angOf = (d) => Math.atan2(d.dot(w), d.dot(u));
  // the fingers' angles: the outer membrane's spread, the higher end (the leading edge) first
  const outer = [];
  for (const q of pts) {
    const d = q.clone().sub(W);
    if (d.length() > WING.far) outer.push(angOf(d));
  }
  if (outer.length < 8) return null;
  outer.sort((a, b) => a - b);
  const qa = (f) => outer[Math.min(outer.length - 1, Math.max(0, Math.round(f * (outer.length - 1))))];
  let a0 = qa(WING.spread[0]), a1 = qa(WING.spread[1]);
  const dirAt = (a) => u.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a));
  if (dirAt(a0).y < dirAt(a1).y) [a0, a1] = [a1, a0];
  const angs = [0, 1, 2, 3].map((i) => a0 + ((a1 - a0) * i) / 3);
  const lens = angs.map((a) => {
    const r = dirAt(a);
    let far = WING.outer;
    for (const q of pts) {
      const d = q.clone().sub(W);
      if (Math.abs(angOf(d) - a) < WING.window) far = Math.max(far, d.dot(r));
    }
    return far;
  });
  // bind: each finger's +Y along its ray, +Z the plane's normal
  const defs = angs.map((a, i) => {
    const y = dirAt(a), x = new THREE.Vector3().crossVectors(y, N).normalize(), z = new THREE.Vector3().crossVectors(x, y);
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    return { name: `wyrmFinger_${side > 0 ? 'L' : 'R'}${i}`, parent: hand, at: W, q };
  });
  const nb = extendSkeleton(mesh, defs);
  const base = mesh.skeleton.bones.indexOf(nb[0]);
  const span = a1 - a0; // (signed)
  reweight(geo, (m, v) => {
    const wt = (m.get(ih) ?? 0) + (m.get(ib) ?? 0);
    if (wt <= 0) return false;
    m.delete(ib);
    p.fromBufferAttribute(pos, v).sub(W);
    const out = wt * smooth(WING.rigid, WING.soft, p.length());
    m.set(ih, wt - out);
    if (out <= 0) return true;
    // where in the fan: 0 the leading finger .. 3 the trailing one
    const f = Math.min(3, Math.max(0, ((angOf(p) - a0) / span) * 3));
    const i0 = Math.min(2, Math.floor(f)), t = f - i0;
    m.set(base + i0, (m.get(base + i0) ?? 0) + out * (1 - t));
    m.set(base + i0 + 1, (m.get(base + i0 + 1) ?? 0) + out * t);
    return true;
  });
  return { bones: nb, hand, lens };
}

/** The unit eigenvector of a symmetric 3x3 matrix with the smallest eigenvalue (Jacobi rotations). */
function leastAxis(M) {
  const A = M.map((r) => r.slice()), V = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let s = 0; s < 40; s++) {
    let p = 0, q = 1;
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) if (Math.abs(A[i][j]) > Math.abs(A[p][q])) [p, q] = [i, j];
    if (Math.abs(A[p][q]) < 1e-14) break;
    const th = 0.5 * Math.atan2(2 * A[p][q], A[q][q] - A[p][p]), cs = Math.cos(th), sn = Math.sin(th);
    for (let k = 0; k < 3; k++) {
      const a = A[k][p], b = A[k][q];
      A[k][p] = cs * a - sn * b;
      A[k][q] = sn * a + cs * b;
    }
    for (let k = 0; k < 3; k++) {
      const a = A[p][k], b = A[q][k];
      A[p][k] = cs * a - sn * b;
      A[q][k] = sn * a + cs * b;
    }
    for (let k = 0; k < 3; k++) {
      const a = V[k][p], b = V[k][q];
      V[k][p] = cs * a - sn * b;
      V[k][q] = sn * a + cs * b;
    }
  }
  const i = [0, 1, 2].sort((a, b) => A[a][a] - A[b][b])[0];
  return new THREE.Vector3(V[0][i], V[1][i], V[2][i]).normalize();
}

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The lower jaw: a bone at the hinge under the skull's front, holding the skull's vertices below the mouth. */
export function reskinJaw(mesh, B) {
  const b5 = B('bone_5'), b6 = B('bone_6');
  if (!b5 || !b6) return null;
  const jaw = extendSkeleton(mesh, [{ name: 'wyrmJaw', parent: b6, at: new THREE.Vector3(...JAW.hinge) }])[0];
  const bones = mesh.skeleton.bones, i5 = bones.indexOf(b5), i6 = bones.indexOf(b6), ij = bones.indexOf(jaw);
  const geo = mesh.geometry, pos = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
  const N = pos.count;
  const headW = (v) => {
    let w = 0;
    for (let k = 0; k < 4; k++) {
      const b = si.getComponent(v, k);
      if (b === i5 || b === i6) w += sw.getComponent(v, k);
    }
    return w;
  };
  // the skull's front, its vertices welded where they share a place (the texture's seams split them)
  const inReg = new Uint8Array(N);
  const weld = new Int32Array(N).fill(-1);
  const at = new Map();
  for (let v = 0; v < N; v++) {
    if (pos.getZ(v) < JAW.region || headW(v) < 0.3) continue;
    inReg[v] = 1;
    const key = `${Math.round(pos.getX(v) * 1e5)},${Math.round(pos.getY(v) * 1e5)},${Math.round(pos.getZ(v) * 1e5)}`;
    if (!at.has(key)) at.set(key, v);
    weld[v] = at.get(key);
  }
  const adj = new Map();
  const link = (a, b) => {
    if (!inReg[a] || !inReg[b]) return;
    a = weld[a];
    b = weld[b];
    if (a === b) return;
    if (!adj.has(a)) adj.set(a, []);
    if (!adj.has(b)) adj.set(b, []);
    adj.get(a).push(b);
    adj.get(b).push(a);
  };
  const idx = geo.index;
  const nIdx = idx ? idx.count : N;
  for (let t = 0; t < nIdx; t += 3) {
    const a = idx ? idx.getX(t) : t, b = idx ? idx.getX(t + 1) : t + 1, c = idx ? idx.getX(t + 2) : t + 2;
    link(a, b);
    link(b, c);
    link(c, a);
  }
  const up = [], lo = [];
  for (const v of at.values()) {
    const y = pos.getY(v), z = pos.getZ(v);
    if (z > JAW.upper.z && y > JAW.upper.y) up.push(v);
    if (z > JAW.lower.z && y < JAW.lower.y) lo.push(v);
  }
  if (!up.length || !lo.length) return jaw;
  const DU = surfaceDistance(N, adj, pos, up), DL = surfaceDistance(N, adj, pos, lo);
  reweight(geo, (m, v) => {
    if (!inReg[v]) return false;
    const du = DU[weld[v]], dl = DL[weld[v]];
    if (!Number.isFinite(dl)) return false;
    const r = Number.isFinite(du) ? (du - dl) / (du + dl + 1e-9) : 1;
    const f = smooth(-JAW.blend, JAW.blend, r) * smooth(JAW.z0, JAW.z1, pos.getZ(v));
    if (f <= 0) return false;
    const w5 = m.get(i5) ?? 0, w6 = m.get(i6) ?? 0;
    if (w5) m.set(i5, w5 * (1 - f));
    if (w6) m.set(i6, w6 * (1 - f));
    m.set(ij, (w5 + w6) * f);
    return true;
  });
  return jaw;
}

/** Distances along the mesh's edges from the seeds (Dijkstra; Infinity where it cannot reach). */
function surfaceDistance(N, adj, pos, seeds) {
  const D = new Float64Array(N).fill(Infinity);
  const heap = [];
  const push = (d, v) => {
    heap.push([d, v]);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p][0] <= heap[i][0]) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p;
    }
  };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ; ) {
        const a = 2 * i + 1, b = a + 1;
        let s = i;
        if (a < heap.length && heap[a][0] < heap[s][0]) s = a;
        if (b < heap.length && heap[b][0] < heap[s][0]) s = b;
        if (s === i) break;
        [heap[s], heap[i]] = [heap[i], heap[s]];
        i = s;
      }
    }
    return top;
  };
  for (const s of seeds) {
    D[s] = 0;
    push(0, s);
  }
  const ax = (v) => pos.getX(v), ay = (v) => pos.getY(v), az = (v) => pos.getZ(v);
  while (heap.length) {
    const [d, v] = pop();
    if (d > D[v]) continue;
    for (const u of adj.get(v) ?? []) {
      const nd = d + Math.hypot(ax(u) - ax(v), ay(u) - ay(v), az(u) - az(v));
      if (nd < D[u]) {
        D[u] = nd;
        push(nd, u);
      }
    }
  }
  return D;
}

// ---------------------------------------------------------------- the textured look's tells
/**
 * The fire inside (texLook): where it shows (aEmber, per vertex, from the bones that hold it and which way it faces
 * at bind: the body's `body` share plus `down` more where it faces down, the neck's and the tail's `neck` / `tail` x
 * facing down), where it burns (on dark hide only, luminance `abs` from full to none: along veins, the edges of
 * Voronoi cells `cells` per GLB unit on the bind pose, `width` wide, and `base` x the texture's own cracks, texels
 * darker than the ring `ring` texels round them by `dark`, none to full) and how hot (`gain` x uGlow).
 */
const EMBER = { body: 0.4, down: 0.6, neck: 0.8, tail: 0.5, abs: [0.1, 0.35], cells: 38, width: 0.09, base: 0.6, dark: [0.005, 0.05], ring: 3, gain: 1.7 };
function emberMask(mesh, B) {
  const geo = mesh.geometry, nrm = geo.attributes.normal, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
  const n = geo.attributes.position.count, out = new Float32Array(2*n);
   const wing07=mesh.skeleton.bones.map(b=>b.name.startsWith('wyrmFinger_')?1: /^bone_(1[6789]|2[1234])$/.test(b.name)?.84:0);
  const idx = (names) => new Set(names.map(B).filter(Boolean).map((b) => mesh.skeleton.bones.indexOf(b)));
  const body = idx(['Root', 'Spine_0', 'Spine_1', 'Spine_2']), neck = idx(['bone_4', 'bone_5']);
  const tail = new Set(mesh.skeleton.bones.map((b, i) => (b.name.startsWith('wyrmTail_') ? i : -1)).filter((i) => i >= 0));
  for (let v = 0; v < n; v++) {
    let wb = 0, wn = 0, wt = 0;
    for (let k = 0; k < 4; k++) {
      const b = si.getComponent(v, k), w = sw.getComponent(v, k);
      out[2*v+1]+=wing07[b]*w; if (body.has(b)) wb += w;
      else if (neck.has(b)) wn += w;
      else if (tail.has(b)) wt += w;
    }
    const down = nrm ? smooth(0.3, -0.5, nrm.getY(v)) : 0.5;
    out[v*2] = Math.min(1, wb * (EMBER.body + EMBER.down * down) + wn * EMBER.neck * down + wt * EMBER.tail * down);
  }
  geo.setAttribute('aEmber', new THREE.BufferAttribute(out, 2));
}
/**
 * The textured GLB's material: its own texture (printed by the ASCII pass as a lit prop), plus everything the
 * drake's materials showed on its body, driven by Dragon._applyMaterials through h.look (the same values it
 * gives the drake's uniforms): the red / black tell's glow (uWarn), the hit flash (uFlash), the death's
 * dissolve (uDissolve, a cell at a time), the painted embers smouldering and brightening in phase 2 and death
 * (uGlow), and the throat charge before a breath or a roar (uThroat), which fills from the deep chest up the
 * neck to the mouth with the drake's own front (uWyrmHeat / uWyrmHeatFrom, shared with its materials).
 */
function texLook(map, dragon) {
  const U = dragon?.game?.U;
  const uniforms = {
    uFlash: { value: 0 },
    uDissolve: { value: 0 },
    uWarn: { value: new THREE.Vector4(1, 0.1, 0.05, 0) },
    uGlow: { value: 0 },
    uThroat: { value: 0 },
    // A short-lived travelling light on the existing skin. Only the
    // cinematic director can supply a positive radius / intensity.
    uCinderChest: { value: new THREE.Vector4(0, 0, 0, 0) },
    uCinderSnout: { value: new THREE.Vector4(0, 0, 0, 0) },
    uSail:{value:0},uCinderFold: { value: new THREE.Vector4(0, 0, 0, 0) },
    uWyrmHeat: U?.uWyrmHeat ?? { value: new THREE.Vector4() },
    uWyrmHeatFrom: U?.uWyrmHeatFrom ?? { value: new THREE.Vector4() },
    // the line from the deep chest to the front (Dragon.heatLine): the glow keeps to the throat round it
    uHeatLine: { value: dragon?.heatLine?.pts ?? new Float32Array(36) },
    uHeatLineN: { value: 0 },
    uTime: U?.uTime ?? { value: 0 },
  };
  const material = new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide });
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWyrmW;\nattribute vec2 aEmber; varying float vSail;\nvarying float vEmber;\nvarying vec3 vBind;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n  vWyrmW = (modelMatrix * vec4(transformed, 1.0)).xyz;\n  vEmber = aEmber.x; vSail = aEmber.y;\n  vBind = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vWyrmW;
varying float vEmber;
varying vec3 vBind;
varying float vSail; uniform float uSail; uniform float uFlash, uDissolve, uGlow, uThroat, uTime;
uniform vec4 uCinderChest, uCinderSnout, uCinderFold;
uniform vec4 uWarn, uWyrmHeat, uWyrmHeatFrom;
uniform vec3 uHeatLine[12];
uniform float uHeatLineN;
#define EMBER_DARK0 ${EMBER.dark[0].toFixed(3)}
#define EMBER_DARK1 ${EMBER.dark[1].toFixed(3)}
#define EMBER_GAIN ${EMBER.gain.toFixed(3)}
#define EMBER_ABS0 ${EMBER.abs[0].toFixed(3)}
#define EMBER_ABS1 ${EMBER.abs[1].toFixed(3)}
#define EMBER_BASE ${EMBER.base.toFixed(3)}
#define EMBER_CELLS ${EMBER.cells.toFixed(3)}
#define EMBER_W ${EMBER.width.toFixed(3)}
#define EMBER_R ${(EMBER.ring / (map?.image?.width || 2048)).toFixed(6)}
// cracks: the edges of 3D Voronoi cells laid on the model's bind pose (they ride the skin); 1 on an edge
float emberVeins(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  float d1 = 8.0, d2 = 8.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 o = vec3(float(x), float(y), float(z));
    vec3 h = fract(sin(vec3(dot(i + o, vec3(127.1, 311.7, 74.7)), dot(i + o, vec3(269.5, 183.3, 246.1)), dot(i + o, vec3(113.5, 271.9, 124.6)))) * 43758.5453);
    float d = length(o + h - f);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
  }
  return 1.0 - smoothstep(0.0, EMBER_W, d2 - d1);
}
float heatLineDist(vec3 p) {
  float d = 1e9;
  for (int i = 0; i < 11; i++) {
    if (float(i) >= uHeatLineN - 1.0) break;
    vec3 a = uHeatLine[i], b = uHeatLine[i + 1], ab = b - a;
    float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
    d = min(d, distance(p, a + ab * t));
  }
  return d;
}`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
  {
    // the death: whole cells of the body let go (0.45 m), as the drake's letters do
    if (uDissolve > 0.0 && fract(sin(dot(floor(vWyrmW / 0.45), vec3(12.9898, 78.233, 37.719))) * 43758.5453) < uDissolve) discard;
    vec3 c = diffuseColor.rgb;
    // the painted embers: bright, saturated orange texels (the hide is a warm grey: too little saturation; the
    // membranes a dark red: too dark, too little green)
    float gr = c.g / max(c.r, 1e-3), sat = (c.r - c.b) / max(c.r, 1e-3);
    float ember = smoothstep(0.35, 0.6, c.r) * smoothstep(0.55, 0.75, sat) * smoothstep(0.12, 0.25, gr) * (1.0 - smoothstep(0.5, 0.65, gr));
    vec3 hot = vec3(1.0, 0.42, 0.08);
    c += hot * ember * uGlow;
    // the fire inside: the dark cracks between the scales of the chest, belly, throat and tail's underside
    // (vEmber, emberMask) glow as the drake's ember cracks did, smouldering cell by cell; uGlow carries the
    // phases (a smoulder in phase 1, brighter in 2 and 3, hottest as it dies). The texture paints few embers.
    // a crack: a texel darker than the ring of texels round it (a dark patch as a whole is not one)
    const vec3 LW = vec3(0.3, 0.59, 0.11);
    float lum = dot(c, LW);
    float ring = lum;
#ifdef USE_MAP
    ring = 0.0;
    for (int k = 0; k < 6; k++) {
      float an = float(k) * 1.0472;
      ring += dot(texture2D(map, vMapUv + vec2(cos(an), sin(an)) * EMBER_R).rgb, LW) / 6.0;
    }
#endif
    // (the texture's own dark cracks, and veins between the scales where the hide is dark; the belly's texels
    // are all alike dark, and lit by the texture alone it glowed as one plate)
    float dark = 1.0 - smoothstep(EMBER_ABS0, EMBER_ABS1, lum);
    float vein = vEmber > 0.01 ? emberVeins(vBind * EMBER_CELLS) : 0.0;
    // (some veins burn, some barely: patches a few cells across, so the cracks read as cracks, not a net)
    vein *= 0.25 + 0.75 * fract(sin(dot(floor(vBind * EMBER_CELLS * 0.34), vec3(41.3, 289.1, 97.7))) * 43758.5453);
    float crack = dark * max(vein, EMBER_BASE * smoothstep(EMBER_DARK0, EMBER_DARK1, ring - lum));
    float cell = fract(sin(dot(floor(vWyrmW / 0.7), vec3(7.13, 157.1, 113.7))) * 43758.5453);
    float flick = 0.7 + 0.3 * sin(uTime * (1.3 + cell) + cell * 6.283);
    c += mix(vec3(0.9, 0.22, 0.04), hot, crack) * vEmber * crack * flick * uGlow * EMBER_GAIN;
    // the throat charge: along the line from the deep chest up the neck to the front (as the drake's throat parts
    // were the only ones to glow), hottest round the front itself; with no line, nowhere
    float fill = uHeatLineN > 1.5 ? 1.0 - smoothstep(1.2, 2.4, heatLineDist(vWyrmW)) : 0.0, rise = 0.0;
    ember = max(ember, vEmber * crack); // (the charge burns brightest in the cracks too)
    if (uWyrmHeat.w > 0.0) {
      float rf = distance(uWyrmHeat.xyz, uWyrmHeatFrom.xyz);
      fill *= mix(1.0, 1.0 - smoothstep(rf - 1.0, rf + 0.3, distance(vWyrmW, uWyrmHeatFrom.xyz)), uWyrmHeat.w);
      vec3 hd = (vWyrmW - uWyrmHeat.xyz) / 2.0;
      rise = uWyrmHeatFrom.w * exp(-dot(hd, hd));
    }
    c += hot * uThroat * fill * (0.3 + 1.6 * ember) * (1.0 + 0.6 * rise);
    // The ordinary warnings and hit flash stay above the travelling
    // light. Use the neighbours already read for the ember mask. There
    // are no extra texture reads, noise loops, draws or time sources.
    if (uCinderFold.w > 2.5) {
      // Two independent highlights anchored to the striking limb. Same
      // surface and texture taps as the scorch wave. Falloffs are finite,
      // so a wing crossing the camera doesn't pick up the claw beneath it.
      vec3 da = vWyrmW - uCinderChest.xyz;
      vec3 db = vWyrmW - uCinderSnout.xyz;
      vec2 contact = max(vec2(0.0), vec2(1.0) - vec2(dot(da,da),dot(db,db)) * uCinderFold.xy);
      float lit = dot(contact * contact, vec2(uCinderChest.w,uCinderSnout.w));
      float stroke = smoothstep(0.008,0.107,abs(lum-ring));
      vec3 tip = mix(vec3(1.0,0.82,0.61), vec3(1.0,0.203,0.027), uCinderFold.z);
      c += tip * lit * (0.27 + 0.78 * stroke) * (1.0 - 0.91 * clamp(uWarn.a,0.0,1.0));
    } else if (uCinderFold.w > 0.0) {
      float rr = distance(vWyrmW, uCinderChest.xyz);
      float nearFace = 1.0 - smoothstep(1.0, 4.6, distance(vWyrmW, uCinderSnout.xyz));
      float across = 1.0 - smoothstep(0.19, uCinderFold.z, abs(rr - uCinderFold.x));
      float hotWeb = smoothstep(0.42, 0.71, sat) * (1.0 - smoothstep(0.20, 0.54, gr));
      float seam = smoothstep(0.006, 0.112, ring - lum);
      float spot = uCinderChest.w * (1.0 - smoothstep(1.2, 6.0, rr));
      float face = nearFace * uCinderSnout.w;
      float waveFront = uCinderFold.y * across;
      float through = (spot + face) * (0.086 + 0.69 * seam)
                    + waveFront * (0.112 + 0.73 * seam + 0.34 * hotWeb);
      float flecks = smoothstep(0.53, 0.89, cell) * (0.13 + 0.41 * seam);
      float coals = through * (0.84 + 0.28 * flick) + flecks * waveFront;
      vec3 lamp = mix(vec3(1.0,0.158,0.023), vec3(1.0,0.53,0.137), smoothstep(0.17,1.15,coals));
      // A white-hot centre only for the third phase, along the same
      // sweeping seam, underneath the red cue.
      if (uCinderFold.w > 1.5) {
        lamp = mix(lamp, vec3(1.34,1.18,0.88), smoothstep(0.25,1.14,coals));
        coals += 0.42 * seam * waveFront;
      }
      c += lamp * coals * (1.0 - 0.86 * clamp(uWarn.a,0.0,1.0));
    }
    if(uSail>0.001 && vSail>0.015){
      float sail=smoothstep(.09,.93,vSail);
      float grad=dot(abs(vBind),vec3(3.1,1.9,1.6));
      float breath=.82+.18*sin(grad-uTime*2.6);
      float warm=sail*breath*uSail*(1.-.86*clamp(uWarn.a,0.,1.));
      float fold=smoothstep(.009,.102,abs(lum-ring))*.22+.78*smoothstep(.036,.262,lum);
      float edge=fold*fold*(.58+.42*breath);
      c+=(vec3(.179,.024,.001)+vec3(.61,.139,.003)*fold+vec3(5.64,1.64,.093)*edge)*warm;
    }
    c += vec3(1.0, 0.92, 0.85) * uFlash * 0.8;
    c += uWarn.rgb * uWarn.a * 0.45;
    diffuseColor.rgb = c;
  }`,
      );
  };
  return { material, uniforms };
}
