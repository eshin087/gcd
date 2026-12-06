// `?tripoView=plain` (with `?haulerBody=tripo`; a review aid, never in the sold build, ADR-hauler-tripo): the Tripo
// model ITSELF, its own texture and its own smooth skin, with no letters, so the owner can see the 3D model the
// letters print. The GLB is loaded from docs/art/tripo/ (not committed: the view only works where the file is), and its
// bones follow the Tripo rig's bones every frame (each kept bone: rig bone x its bind offset; the bones the rig does not
// keep, the fingers and the ends, ride on their nearest kept ancestor). Lit by a matcap: the game has no scene lights.
// The letter parts are hidden while it is drawn (the rigid batch collapses a hidden source).
//
//   attachPlain(tripo)   starts the load; returns { root, update() } at once (update is a no-op until it has loaded)
import * as THREE from 'three';
import { STORE_BUILD } from '../../../core/build.js';

export const TRIPO_GLB = 'docs/art/tripo/transformerbase.glb';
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

export function attachPlain(tripo) {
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
      // alpha is the frame's letter flag (materials.js FLAG): 0 = NONE, drawn as rendered, not printed in letters
      mm.onBeforeCompile = (sh) => {
        sh.fragmentShader = sh.fragmentShader.replace(/}\s*$/, '  gl_FragColor.a = 0.0;\n}');
      };
      mm.customProgramCacheKey = () => 'tripoPlain';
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
    for (const m of tripo.meshes ?? []) m.visible = false;
    api.ready = true;
    api.update = () => {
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
