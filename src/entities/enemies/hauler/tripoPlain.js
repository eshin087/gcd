// `?tripoView=plain|a|b` (with `?haulerBody=tripo`; review aids, never in the sold build, ADR-hauler-tripo): the Tripo
// model ITSELF, its own texture and its own smooth skin. `plain` draws it with no letters, so the owner can see the 3D
// model the letters print. `a` / `b` keep the letters but lighter, so the model's detail shows: the letters are printed
// from the model's own texture (FLAG.ART, in place of the cut's six flat materials) and the model shows between them
// (the pipeline's uArtUnder: `a` faint, `b` stronger with the letters dimmed; numbers in TRIPO_VIEW).
// The GLB is loaded from docs/art/tripo/ (not committed: the views only work where the file is), and its
// bones follow the Tripo rig's bones every frame (each kept bone: rig bone x its bind offset; the bones the rig does not
// keep, the fingers and the ends, ride on their nearest kept ancestor). Lit by a matcap: the game has no scene lights.
// The letter parts are hidden while it is drawn (the rigid batch collapses a hidden source); they still give the
// letter pass its screen box (`userData.boxHidden`), or a lunge out of the block rig's box prints black.
//
//   attachPlain(tripo, kind, U)   kind 'plain' | 'a' | 'b', U the shared uniforms; starts the load; returns
//                                 { root, update() } at once (update is a no-op until it has loaded)
import * as THREE from 'three';
import { STORE_BUILD } from '../../../core/build.js';

export const TRIPO_GLB = 'docs/art/tripo/transformerbase.glb';
// per view: gain = the model's brightness into the letter pass (the cut's materials print brighter than a plain
// matcap), under = [how bright the model shows between the letters, how much the letters dim] (pipeline uArtUnder)
export const TRIPO_VIEW = {
  a: { gain: 1.9, under: [0.1, 0] },
  b: { gain: 1.9, under: [0.2, 0.1] },
};
// (a specifier esbuild leaves alone: the loader is a dev aid and must not be bundled)
const LOADER = 'three/addons/loaders/GLTFLoader.js';

function matcap() {
  // a soft studio ball: a key light up and to the left, a cool fill, a dark rim
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(46, 40, 4, 64, 64, 64);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.35, '#c9c4bd');
  g.addColorStop(0.75, '#5d5a58');
  g.addColorStop(1, '#141418');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function attachPlain(tripo, kind = 'plain', U = null) {
  const view = TRIPO_VIEW[kind] ?? null;
  const api = { root: null, ready: false, error: null, update() {} };
  if (STORE_BUILD || typeof document === 'undefined') return api;
  const plainRoot = new THREE.Group();
  plainRoot.name = 'hauler:tripoPlain';
  tripo.root.add(plainRoot);
  api.root = plainRoot;
  (async () => {
    const { GLTFLoader } = await import(/* @vite-ignore */ LOADER);
    const gltf = await new GLTFLoader().loadAsync(TRIPO_GLB);
    const scene = gltf.scene;
    scene.updateMatrixWorld(true);
    let mesh = null;
    scene.traverse((o) => {
      if (o.isSkinnedMesh && !mesh) mesh = o;
    });
    if (!mesh) throw new Error('no skinned mesh in the model');
    const sk = mesh.skeleton;
    const mc = matcap();
    const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).map((m) => {
      const mm = new THREE.MeshMatcapMaterial({ map: m.map ?? null, matcap: mc, color: m.color ?? 0xffffff });
      // alpha is the frame's letter flag (materials.js FLAG): plain writes 0 = NONE (drawn as rendered, no letters);
      // a / b write 0.5 = ART, so the creatures' letter pass prints the model
      const tail = view ? `  gl_FragColor.rgb *= ${view.gain.toFixed(3)};\n  gl_FragColor.a = 0.5;\n}` : '  gl_FragColor.a = 0.0;\n}';
      mm.onBeforeCompile = (sh) => {
        sh.fragmentShader = sh.fragmentShader.replace(/}\s*$/, tail);
      };
      mm.customProgramCacheKey = () => `tripoPlain:${kind}`;
      return mm;
    });
    mesh.material = mats.length === 1 ? mats[0] : mats;
    mesh.frustumCulled = false;
    // the bones' bind poses in the model's space (where the mesh's bound vertices live), and the file space's
    // (tripoParts.js: the Blender cut's metres, game axes): the hips' height says the scale between them
    const bind = sk.boneInverses.map((m) => m.clone().invert());
    const byName = new Map(sk.bones.map((b, i) => [b.name.replace(/^mixamorig:?/, ''), i]));
    const hipsI = byName.get('Hips');
    const hipG = new THREE.Vector3().setFromMatrixPosition(bind[hipsI]);
    const hipF = tripo.headB[tripo.index.Hips];
    const s = Math.abs(hipG.y) > 1e-6 ? hipF.y / hipG.y : 1;
    const F = new THREE.Matrix4().makeScale(s, s, s);
    // each model bone: the rig bone that carries it and its offset from that bone (both at bind, in file space)
    const kept = sk.bones.map((b) => {
      for (let o = b; o; o = o.parent) {
        const n = o.name?.replace(/^mixamorig:?/, '');
        if (n && tripo.index[n] !== undefined) return tripo.index[n];
      }
      return tripo.index.Hips;
    });
    const off = sk.bones.map((b, i) => {
      const k = kept[i];
      const T = new THREE.Matrix4().makeTranslation(tripo.headB[k].x, tripo.headB[k].y, tripo.headB[k].z);
      return T.invert().multiply(F).multiply(bind[i]);
    });
    for (const b of sk.bones) {
      b.matrixAutoUpdate = false;
      b.matrixWorldAutoUpdate = false;
    }
    mesh.removeFromParent();
    mesh.matrixAutoUpdate = false;
    mesh.matrix.identity();
    plainRoot.add(mesh);
    // (hidden, but still the letter pass's screen box: the model is drawn where they are; pipeline _updateActorBoxes)
    for (const m of tripo.meshes ?? []) (m.visible = false), (m.userData.boxHidden = true);
    if (view && U) U.uArtUnder ??= { value: new THREE.Vector2() };
    api.ready = true;
    api.update = () => {
      // (the lighter print is a shared uniform over every creature's letters: on only while the model is the body shown,
      // so the truck and the other forms print as before)
      if (view && U) U.uArtUnder.value.set(tripo.shown ? view.under[0] : 0, tripo.shown ? view.under[1] : 0);
      tripo.root.updateMatrixWorld(true);
      for (let i = 0; i < sk.bones.length; i++) sk.bones[i].matrixWorld.multiplyMatrices(tripo.bones[kept[i]].matrixWorld, off[i]);
    };
    api.update();
  })().catch((err) => {
    api.error = err;
    console.warn('[hauler] the plain Tripo view could not load', TRIPO_GLB, err?.message ?? err);
    plainRoot.removeFromParent();
  });
  return api;
}
