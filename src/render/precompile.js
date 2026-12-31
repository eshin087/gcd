import * as THREE from 'three';

// THE SHADERS, COMPILED BEFORE THE FIRST FRAME (the loading screen's last step; main.js). Drawn the
// ordinary way, the first frame compiles each program the moment it first draws, one after another, and
// the GPU driver's compiler is slow on big programs (the art pass, the ground: seconds each on Windows'
// D3D): the owner saw "a really long time on shaders to load the game for the first time". Here every
// program the frame needs is started at once (WebGLRenderer.compile on each visible object, and on a
// full-screen quad per pipeline pass), so the driver compiles them side by side where it can
// (KHR_parallel_shader_compile), and the frame that follows finds them ready.
//
//   precompile(renderer, scene, camera, pipeline, maxMs)  → a promise: resolved when every program reports
//   ready, or after maxMs (the first frame then waits for the rest as before). Never rejects, never throws.
//
// Hidden objects (the 3D grass under the dragon print, a look not drawn) are left out: compiling them would
// only add work. Something shown later compiles when it first draws, as before, unless it is handed over as `extra`:
// a body a boss keeps hidden for the fight (`game.dragon.warmBodies()`: the fox of the Howl) is compiled with the rest here
// and drawn once by warmCombat (`bodies`).
//
//   warmDraw(renderer, scene, camera)  → how many meshes: the set's REMAINS, hidden until a piece first
//   breaks (a floor's cracked and broken slabs, the grove's cut bamboo: `userData.foldAway` / `autoHide` meshes of
//   destructibles.js, 38 000 - 130 000 vertices each), drawn once now into a 1 x 1 target, so their buffers
//   are on the GPU and their bounds known before the fight. Drawn first in the fight, they cost that frame
//   1 - 2.5 ms of bounds and the upload of a few MB of vertices (ADR-209). Never throws.

export function precompile(renderer, scene, camera, pipeline, maxMs = 30000, extra = []) {
  const mats = new Set();
  const add = (set) => {
    if (set) for (const m of set) mats.add(m);
  };
  try {
    if (typeof renderer?.compile !== 'function') return Promise.resolve(0);
    scene.traverseVisible((o) => {
      if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite) || !o.material) return;
      add(renderer.compile(o, camera, scene));
    });
    // A hidden attack mesh can be detached from the scene until contact.
    for (const mesh of extra) if (mesh) add(renderer.compile(mesh, camera, scene));
    // the pipeline's passes: full-screen quads of their own materials (their programs depend on the
    // material only, not on what they are drawn on)
    if (pipeline) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
      const holder = new THREE.Scene();
      for (const k of Object.keys(pipeline)) {
        const m = pipeline[k];
        if (m?.isShaderMaterial) add(renderer.compile(new THREE.Mesh(geo, m), camera, holder));
      }
    }
  } catch (err) {
    console.warn('[precompile] skipped', err);
  }
  const props = renderer?.properties;
  const t0 = performance.now();
  const n = mats.size;
  return new Promise((resolve) => {
    const check = () => {
      try {
        for (const m of mats) {
          const p = props?.get(m)?.currentProgram;
          if (!p || p.isReady()) mats.delete(m);
        }
      } catch {
        mats.clear();
      }
      if (!mats.size || performance.now() - t0 > maxMs) {
        resolve(n);
        return;
      }
      setTimeout(check, 16);
    };
    check();
  });
}

export function warmDraw(renderer, scene, camera) {
  const list = [];
  try {
    scene?.traverse?.((o) => {
      if (o.isMesh && o.visible === false && (o.userData?.foldAway || o.userData?.autoHide) && o.geometry?.attributes?.position) list.push(o);
    });
  } catch {
    return 0;
  }
  if (!list.length || typeof renderer?.render !== 'function' || typeof renderer?.setRenderTarget !== 'function') return 0;
  const rt = new THREE.WebGLRenderTarget(1, 1);
  const prev = renderer.getRenderTarget?.() ?? null;
  let n = 0;
  try {
    renderer.setRenderTarget(rt);
    for (const m of list) {
      const g = m.geometry;
      if (!g.boundingSphere) g.computeBoundingSphere();
      const vis = m.visible, fc = m.frustumCulled;
      m.visible = true;
      m.frustumCulled = false;
      try {
        renderer.render(m, camera);
        n++;
      } finally {
        m.visible = vis;
        m.frustumCulled = fc;
      }
    }
  } catch (err) {
    console.warn('[warmDraw] skipped', err);
  } finally {
    renderer.setRenderTarget(prev);
    rt.dispose();
  }
  return n;
}

// The first Quick cut can otherwise link both programs in one combat frame.
// Prime the actual formats and vertex layouts with empty geometry at boot.
// Neither target is presented. The first real draw overwrites its contents.
export function warmCombat(renderer, camera, pipeline, bolt, strokes, inks = null, bodies = null) {
  const previous = renderer.getRenderTarget();
  try {
    // Both shaders read the scene depth. Set up its texture before sampling.
    renderer.setRenderTarget(pipeline.sceneRT);
    if (strokes && !strokes.geo.instanceCount && strokes.fire.alloc.x && strokes.fire.alloc.y) {
      const live = strokes.fire.flameMat.uniforms.uStrokeLive;
      const value = live.value;
      try {
        strokes.geo.instanceCount = 1;
        strokes.draw(renderer, camera);
      } finally {
        strokes.geo.instanceCount = 0;
        live.value = value;
      }
    }
    if (bolt && !bolt.visible) {
      const { start, count } = bolt.geometry.drawRange;
      try {
        renderer.setRenderTarget(pipeline.compRT);
        bolt.visible = true;
        bolt.geometry.setDrawRange(0, 3);
        renderer.render(bolt, camera);
      } finally {
        bolt.visible = false;
        bolt.geometry.setDrawRange(start, count);
      }
    }
    // (the ink of the blade against shots, combat/shotcut/black.js: one stroke of no size)
    if (inks?.mesh && !inks.geometry.instanceCount) {
      try {
        renderer.setRenderTarget(pipeline.compRT);
        inks.geometry.instanceCount = 1;
        renderer.render(inks.mesh, camera);
      } finally {
        inks.geometry.instanceCount = 0;
      }
    }
    // (a body its boss keeps hidden, `warmBodies`: its bones are not placed yet, so nothing of it lands in the picture,
    // but its program is linked for the scene's target and its vertices are on the GPU)
    if (bodies?.length) {
      renderer.setRenderTarget(pipeline.sceneRT);
      for (const mesh of bodies) {
        const seen = mesh.visible;
        try {
          mesh.visible = true;
          renderer.render(mesh, camera);
        } finally {
          mesh.visible = seen;
        }
      }
    }
    renderer.getContext().flush();
  } catch (err) {
    console.warn('[warmCombat] skipped', err);
  } finally {
    renderer.setRenderTarget(previous);
  }
}
