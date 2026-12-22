import * as THREE from 'three';
import { COMMON_GLSL } from '../render/shaderLib.js';
import { gis } from '../render/glyphs.js';
import { GRASS } from './grassTuning.js';
import { lookOf } from '../entities/enemies/duelist/lookSwitch.js';
import { GrassSpray, sprayLook } from './grassSpray.js';
import { dgGrassOpt, dgTufted, dgCutOpt, DG, DG_U } from './dragonGrass.js';
import { DragonTufts } from './dragonTufts.js';
import { groundLook } from './ground.js';
import { DP_CELL } from '../render/dragonPrint.js';

// The cut tops (ADR: grass the sword cuts, round 2). When a tear (world/scorch.js: the sword's mow, a
// mark's blow) cuts a blade, the blade's stub stays in the meadow (grass.js: the lower part of its own
// letter) and its TOP, the very upper part of that letter, in its own colour, is handed here on the
// same frame: one instance of this batch, drawn exactly where the blade's top was, which then flies,
// topples or bursts (the look, `?mowLook=`), lands, lies a while and thins away. So a blade never pops
// from whole to stub: its top is seen leaving.
//   mowLook   'a' thrown (a spray of grass letters launched along the swing; the default)
//             'b' sliced (the tops topple off their stubs and lie; a few fly)
//             'c' shred  (each top bursts into a couple of the grass's own strokes, flung)
//             'r1'       round 1 (no tops: the stub appears at once, the shader lays a pale top beside it)
// Blades are found under a cut through a bucket grid of the grass's instances on the scorch map's cells
// (built once). A blade is cut when the bilinear torn value there x GRASS.blade.gain passes its own
// threshold: the test the grass shader makes, so the top leaves on the frame its stub shows.
// No Math.random (the module's own stream; the batch is built through a local stream for three's uuids).
// No allocation per frame: fixed typed arrays, the batch's buffers are rewritten up to the live count.

/** The cut's look (`?mowLook=a|b|c|r1`): read once when the world is built. */
export const mowLook = () => {
  const v = lookOf('mowLook', GRASS.fly.look);
  return v === 'b' || v === 'c' || v === 'r1' ? v : 'a';
};

let seed = 0x2b61d9a3;
const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const R = (a, b) => a + (b - a) * rnd();
const fract = (v) => v - Math.floor(v);
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const FLY = 0, TOPPLE = 1, LIE = 2;
const f32 = Math.fround;
/** COMMON_GLSL's hash12 on the CPU (in float32 steps): which print cells root a tuft (the chips' cells). */
function hash12(x, y) {
  let a = fract(f32(x * 0.1031)), b = fract(f32(y * 0.1031)), c = fract(f32(x * 0.1031));
  const d = f32(a * f32(b + 33.33) + b * f32(c + 33.33) + c * f32(a + 33.33));
  a = f32(a + d);
  b = f32(b + d);
  c = f32(c + d);
  return fract(f32(f32(a + b) * c));
}

export class MowFx {
  /** `grass`: world.grass (createGrass's result, with `blades`); `scorch`: the map it reads. */
  constructor(game, grass, scorch) {
    this.game = game;
    this.grass = grass;
    this.sc = scorch;
    this.look = mowLook();
    const F = GRASS.fly;
    // the look's own lying, thinning and light (b, sliced: quieter: GRASS.fly.slice)
    // (a, thrown, round 4: quiet too: GRASS.fly.throw; c keeps round 2's)
    const SL = this.look === 'b' ? F.slice : this.look === 'a' ? F.throw : F;
    this._lieT = SL.lie;
    this._thin = SL.thin;
    this._lit = SL.lit;
    const M = (this.max = F.max);
    this.n = 0;
    // per piece (SoA): position of its base, velocity, screen-plane rotation and spin, quad, colour
    this.px = new Float32Array(M); this.py = new Float32Array(M); this.pz = new Float32Array(M);
    this.vx = new Float32Array(M); this.vy = new Float32Array(M); this.vz = new Float32Array(M);
    this.rot = new Float32Array(M); this.spin = new Float32Array(M); this.rot0 = new Float32Array(M);
    this.lieRot = new Float32Array(M); this.age = new Float32Array(M); this.lie = new Float32Array(M);
    this.w = new Float32Array(M); this.h = new Float32Array(M); this.v0 = new Float32Array(M); this.v1 = new Float32Array(M);
    // (a chip of the spray: its colour is the blade's top's throughout, `tipMin`, and its own light)
    this.tipMin = new Float32Array(M); this.lit0 = new Float32Array(M); this.lit1 = new Float32Array(M);
    this.grav = new Float32Array(M); // (m/s2: a top falls as GRASS.fly.gravity, a chip lighter, GRASS.spray.gravity)
    // (code, `?grassSpray=m|m2|m3`: 1 a code glyph, 2 a top that turns to code at `turnAt` s; the next re-roll)
    this.code = new Uint8Array(M); this.flipT = new Float32Array(M); this.turnAt = new Float32Array(M);
    this.glyph = new Float32Array(M); this.colv = new Float32Array(M); this.fade = new Float32Array(M);
    this.state = new Uint8Array(M); this.t0 = new Float32Array(M); this.y0 = new Float32Array(M);
    this.born = new Float32Array(M); // (game time it was cut: the oldest lying piece gives way first)
    this._all = [this.px, this.py, this.pz, this.vx, this.vy, this.vz, this.rot, this.spin, this.rot0, this.lieRot, this.age, this.lie, this.w, this.h, this.v0, this.v1, this.tipMin, this.lit0, this.lit1, this.grav, this.code, this.flipT, this.turnAt, this.glyph, this.colv, this.fade, this.state, this.t0, this.y0, this.born];
    this.thrown = 0; // pieces spawned since the last read (mowStats)
    this.total = 0;
    this.dropped = 0;
    this.arcCut = 0; // blades the drawn arc cut (the tests', the Lab's)
    this._frag = gis(F.shred.glyphs);
    // the blades: a bucket grid of instance indices on the scorch map's cells (CSR).
    // skipped when 3D grass blades are lazy/empty (N === 0, ?lazyGrass=1, ADR-317), saving ~2.5 MB + boot work.
    const B = grass.blades, S = scorch.size, N = B.n;
    const gu = grass.mesh.material.uniforms;
    this._texDirty = false;
    this._cutAny = false;
    if (N > 0) {
      // the blade's top has left (255; cleared with the map): also a texture the grass shader reads by its
      // instance (a blade the sword's arc cut is a stub, exactly the blades it crossed, not a cell's share)
      const TW = GRASS.arc.tex;
      this.cut = new Uint8Array(TW * Math.ceil(N / TW));
      this.cutTex = new THREE.DataTexture(this.cut, TW, this.cut.length / TW, THREE.RedFormat, THREE.UnsignedByteType);
      this.cutTex.magFilter = this.cutTex.minFilter = THREE.NearestFilter;
      this.cutTex.generateMipmaps = false;
      this.cutTex.needsUpdate = true;
      if (gu.uCutTex) {
        gu.uCutTex.value = this.cutTex;
        gu.uCutOn.value = 1;
      }
      const cnt = new Int32Array(S * S + 1);
      const cellOf = new Int32Array(N);
      for (let i = 0; i < N; i++) {
        const c = scorch._idx(B.root[i * 4], B.root[i * 4 + 1]);
        cellOf[i] = c;
        if (c >= 0) cnt[c + 1]++;
      }
      for (let c = 0; c < S * S; c++) cnt[c + 1] += cnt[c];
      this.start = cnt;
      this.idx = new Int32Array(N);
      const fill = Int32Array.from(cnt.subarray(0, S * S));
      for (let i = 0; i < N; i++) if (cellOf[i] >= 0) this.idx[fill[cellOf[i]]++] = i;
      this._seen = new Uint32Array(S * S);
    } else {
      this.cut = null;
      this.cutTex = null;
      this.start = null;
      this.idx = null;
      this._seen = null;
    }
    this._stamp = 0;
    // the batch: one quad per piece, billboarded as the blades are
    const quad = new THREE.BufferGeometry();
    quad.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
    quad.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    quad.setIndex([0, 1, 2, 0, 2, 3]);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = quad.index;
    geo.setAttribute('position', quad.attributes.position);
    geo.setAttribute('uv', quad.attributes.uv);
    // (instances: the pieces, and after them the code trails' glyphs, `?grassSpray=m2`)
    const MI = (this.maxI = M * (1 + GRASS.spray.code.trailRoom));
    this.aP = new THREE.InstancedBufferAttribute(new Float32Array(MI * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.aS = new THREE.InstancedBufferAttribute(new Float32Array(MI * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.aC = new THREE.InstancedBufferAttribute(new Float32Array(MI * 4), 4).setUsage(THREE.DynamicDrawUsage);
    // (a code glyph's own colour, rgb and 1; 0: the grass's colour path)
    this.aK = new THREE.InstancedBufferAttribute(new Float32Array(MI * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aP', this.aP);
    geo.setAttribute('aS', this.aS);
    geo.setAttribute('aC', this.aC);
    this.aT = new THREE.InstancedBufferAttribute(new Float32Array(MI), 1).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aT', this.aT);
    geo.setAttribute('aK', this.aK);
    this._rP = { start: 0, count: 0 };
    this._rS = { start: 0, count: 0 };
    this._rC = { start: 0, count: 0 };
    this._rK = { start: 0, count: 0 };
    this._rT = { start: 0, count: 0 };
    geo.instanceCount = 0;
    this.geo = geo;
    const U = game.U;
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: U.uTime, uMoonDir: U.uMoonDir, uMoonColor: U.uMoonColor, uAmbient: U.uAmbient,
        uFogColor: U.uFogColor, uFogNear: U.uFogNear, uFogFar: U.uFogFar, uFocus: U.uFocus,
        uCamPos: U.uCamPos, uPLPos: U.uPLPos, uPLCol: U.uPLCol, uPLRad: U.uPLRad,
        uShadowMap: U.uShadowMap, uShadowMatrix: U.uShadowMatrix, uShadowTexel: U.uShadowTexel,
        uGlyphAtlas: U.uGlyphAtlas, uScorch: U.uScorch, uScorchBounds: U.uScorchBounds, uGlass: U.uGlass, uGlassWall: U.uGlassWall, uGlassTint: U.uGlassTint,
        uCamRight: U.uCamRight, uBladeUp: U.uBladeUp,
        uAsh: grass.mesh.material.uniforms.uAsh,
      },
      vertexShader: /* glsl */ `
        ${COMMON_GLSL}
        attribute vec4 aP; // base x, y, z, screen-plane rotation
        attribute vec4 aS; // the blade's quad w, h, the cut (share of the quad under it), glyph
        attribute vec4 aC; // colour var, thinning (0..1), the band's top (uv; 1 = the letter's top), brightness
        attribute float aT; // the lowest height on the blade its colour is taken from (a chip: the blade's top)
        attribute vec4 aK;  // a code glyph's colour (w 1), else the grass's
        uniform vec3 uCamRight;
        uniform vec3 uBladeUp;
        uniform float uAsh;
        varying vec2 vUv;
        varying vec3 vCol;
        varying float vGlyph;
        varying float vFade;
        void main() {
          float v0 = aS.z;
          // the upper part of the blade's letter: its quad from the cut up, its uv the same rows
          float span = aC.z - v0;
          vec2 q = vec2(position.x * aS.x, position.y * aS.y * span);
          float c = cos(aP.w), s = sin(aP.w);
          q = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
          vec3 wp = aP.xyz + uCamRight * q.x + uBladeUp * q.y;
          // the grass's own colour at that height (grass.js), lit as the blades are
          float tip = max(aT, v0 + span * position.y);
          vec3 rootC = vec3(0.010, 0.018, 0.013);
          vec3 tipC = mix(vec3(0.1, 0.16, 0.072), vec3(0.132, 0.188, 0.08), aC.x);
          tipC = mix(tipC, vec3(0.12, 0.144, 0.104), step(0.82, aC.x));
          tipC = mix(tipC, mix(vec3(0.105, 0.1, 0.095), vec3(0.14, 0.13, 0.115), aC.x), uAsh);
          rootC = mix(rootC, vec3(0.012, 0.011, 0.011), uAsh);
          vec3 alb = mix(rootC, tipC, tip);
          vec3 at = vec3(aP.x, max(aP.y, 0.0) + 0.3, aP.z);
          float sh = shadowAtFast(at);
          vec3 L = uAmbient * 1.6 + uMoonColor * 0.62 * sh + pointLights(at, vec3(0.0, 1.0, 0.0), 1.0);
          vCol = applyFog(aK.w > 0.5 ? aK.rgb : alb * L * aC.w, wp);
          vUv = vec2(uv.x, v0 + span * uv.y);
          vGlyph = aS.w;
          vFade = aC.y;
          gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uGlyphAtlas;
        varying vec2 vUv;
        varying vec3 vCol;
        varying float vGlyph;
        varying float vFade;
        void main() {
          vec2 uv = clamp(vUv, 0.03, 0.97);
          float col = mod(vGlyph, 16.0);
          float row = floor(vGlyph / 16.0);
          float m = texture2D(uGlyphAtlas, vec2((col + uv.x) / 16.0, (7.0 - row + uv.y) / 8.0)).a;
          // (thinning away: the letter's thin parts go first, a letter to the end, never a smear)
          if (m < 0.42 + 0.55 * vFade) discard;
          gl_FragColor = vec4(vCol * (0.55 + 0.45 * m), 0.0);
        }
      `,
      blending: THREE.NoBlending,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    // keep on layer 1 until rendered once so WebGL2 compiles the program on frame 1 instead of
    // stalling on the first sword cut through grass (ADR-317)
    this._drawn = false;
    this.mesh.onAfterRender = () => {
      this._drawn = true;
      delete this.mesh.onAfterRender;
    };
    this.mesh.name = 'grassTops';
    this._fling = { on: false, ux: 0, uz: 0, k: 1 };
    // the grass spray (round 5, `?grassSpray=`): letters thrown off what the arc cuts; c cuts a bolder line
    const sl = sprayLook();
    this.chips = ['a', 'a2', 'm', 'm0', 'm2', 'm3', 'm4'].includes(sl) && this.look !== 'r1' ? GRASS.spray[sl] : null;
    // the code look (the Hall of Falling Script's rain, world/scriptHall.js: its glyphs, its greens)
    this._code = this.chips?.code ? gis(GRASS.spray.code.glyphs) : null;
    this._codeTops = !!this.chips?.tops;
    // (the code's colours and flicker: the variant's own, else GRASS.spray.code's)
    this._cc = this.chips?.col ?? GRASS.spray.code;
    this._chipAcc = 0;
    this.chipped = 0; // chips thrown (the tests', the Lab's)
    this.spray = sl === '0' || this.look === 'r1' || this.chips ? null : new GrassSpray(game, sl);
    this._wide = this.spray?.T.wide ?? 1;
    if (this.spray?.T.fresh2 != null && gu.uMowFresh2) gu.uMowFresh2.value = this.spray.T.fresh2;
    // the dragon ground's printed tufts (world/dragonGrass.js, `?ground=b&dgGrass=a|a2|c`) read the scorch
    // map's A, not the blades' bytes: the arc's cut is written there too. No cut top flies with any of the
    // dragon grass (a, a2: a hidden blade's; b, c: a letter as big as the blade over a meadow printed in
    // digits): the code chips do
    const dgo = groundLook() === 'b' ? dgGrassOpt() : '0';
    this._printTear = dgo === 'a' || dgo === 'a2' || dgo === 'c' || dgo.startsWith('a3d');
    this._noTops = dgo !== '0';
    // (the printed grass: smaller chips, DG.cut.chipK / tipK; 1 with the 3D blades)
    this._chipK = dgo !== '0' ? DG.cut.chipK : 1;
    this._tipK = dgo !== '0' ? DG.cut.tipK : 1;
    // the cut IN the printed tufts (dgCut a / b, world/dragonGrass.js): the arc's exact path is cut into a
    // fine map of its own (not the coarse A), its last strokes kept for the line's flash, and the tufts it
    // shears throw their tips as chips of their own letters
    this._dgCut = dgTufted(dgo) && dgCutOpt() !== '0';
    this._dgStep = DG.step[dgo] ?? DG.step.a;
    this._arcN = 0;
    if (this._dgCut) {
      this._printTear = false;
      const C = DG.cut;
      // (R8: 255 cut, 1 .. 250 cut on that frame of a 250-frame clock while the line glows: DG_U)
      this.cutMap = new Uint8Array(C.size * C.size);
      this.cutMapTex = new THREE.DataTexture(this.cutMap, C.size, C.size, THREE.RedFormat, THREE.UnsignedByteType);
      // (the cells still glowing: settled to 255 once DG.cut.flash s is past, so the clock never wraps on them)
      this._glow = dgCutOpt() === 'b';
      this._fresh = new Int32Array(1 << 15);
      this._freshF = new Float64Array(1 << 15);
      this._fh = 0;
      this._ft = 0;
      this.cutMapTex.magFilter = this.cutMapTex.minFilter = THREE.NearestFilter;
      this.cutMapTex.generateMipmaps = false;
      this.cutMapTex.needsUpdate = true;
      DG_U.uDgCut.value = this.cutMapTex;
      DG_U.uDgCutBox.value.set(scorch.min, scorch.min, scorch.extent, C.size);
      this._mapDirty = false;
      this._mapAny = false;
      this._tipG = gis('\\|/');
      this._digG = gis('1740');
      this.tuftChipped = 0; // tips thrown off the printed tufts (the tests', the Lab's)
    }
    // a3d3: the tufts stand (world/dragonTufts.js), drawn as a child of this batch (in the scene with it)
    this.tufts = null;
    if (dgo === 'a3d3') {
      this.tufts = new DragonTufts(game, dgo);
      this.mesh.add(this.tufts.mesh);
    }
  }

  /** Is the print's cell at (x, z) cut by the sword (dgCut's map)? */
  cutPrintAt(x, z) {
    if (!this.cutMap) return false;
    const S = DG.cut.size, sc = this.sc;
    const i = Math.floor(((x - sc.min) / sc.extent) * S), j = Math.floor(((z - sc.min) / sc.extent) * S);
    return i >= 0 && j >= 0 && i < S && j < S && this.cutMap[j * S + i] > 0;
  }

  /**
   * dgCut: the arc's stroke (a, b on the ground, as cutArc sees it) shears the printed tufts under it: the
   * tufts rooted in the strip that still stand throw their tips (chips of their own letters, the grass's
   * colour), then the strip goes into the fine map (the ground and the standing tufts read it on this very
   * frame) and the stroke into the flash's list.
   */
  _cutPrint(ax, az, bx, bz, ux, uz) {
    const C = DG.cut, S = C.size, sc = this.sc, hw = C.w * 0.5;
    const ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez;
    const dist = (x, z) => {
      const t = l2 > 1e-9 ? Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / l2)) : 0;
      return Math.hypot(ax + ex * t - x, az + ez * t - z);
    };
    // 1) the tips leave (before the map marks the cells: a tuft is shorn once)
    const sx = DP_CELL[0], sy = DP_CELL[1], st = this._dgStep, T = DG.tuft;
    const x0 = Math.min(ax, bx) - hw, x1 = Math.max(ax, bx) + hw, z0 = Math.min(az, bz) - hw, z1 = Math.max(az, bz) + hw;
    const cap = Math.round(C.maxChips * this._q());
    let made = 0;
    for (let r = Math.floor(-z1 / sy); r <= Math.floor(-z0 / sy) && made < cap; r++) {
      const off = hash12(r, 3.7);
      for (let c = Math.floor(x0 / sx + off); c <= Math.floor(x1 / sx + off) && made < cap; c++) {
        const x = (c + 0.5 - off) * sx, z = -(r + 0.5) * sy;
        // (the cell is shorn when the map's texel under it is cut: the same test the stamp below makes)
        const tcx = sc.min + (Math.floor(((x - sc.min) / sc.extent) * S) + 0.5) * (sc.extent / S), tcz = sc.min + (Math.floor(((z - sc.min) / sc.extent) * S) + 0.5) * (sc.extent / S);
        if (dist(tcx, tcz) > hw || this.cutPrintAt(x, z)) continue;
        const d = (this.grass.densityAt?.(x, z) ?? 1) * (1 - Math.min(1, sc.burnAt(x, z)));
        if (!(d > 0.02)) continue;
        const hr = hash12(c, r);
        if (hr >= T.show[0] + T.show[1] * d) continue;
        const n = Math.floor(d * (st.h[0] + st.h[1] * 0.5) * (0.7 + 0.6 * fract(hr * 7.31 + 0.19)) + 0.5);
        if (n < 2) continue;
        if (!this.idx && made < 3) this.game.fx?.astra?.pass('world-mow')?.cutGrass?.(x, n * C.cell[1] * 0.9, z, ux, uz);
        let k = C.chips * Math.pow(1 / Math.max(0.4, this._q()), 0.5);
        while (k > 0 && made < cap) {
          if (k < 1 && rnd() > k) break;
          k -= 1;
          made++;
          this._tuftChip(x, z, n * C.cell[1] * 0.9, rnd() < 0.75 ? this._tipG[Math.floor(rnd() * 3)] : this._digG[Math.floor(rnd() * 4)], ux, uz);
        }
        // when 3D grass blades were lazily skipped (?lazyGrass=1, ADR-317), still throw code/spray chips off shorn tufts
        if (!this.idx) {
          const th = Math.max(0.25, n * C.cell[1]);
          if (this.spray) this.spray.cut(x, th, z, ux, uz);
          else if (this.chips) this._chipAt(x, z, th, ux, uz, this._digG[Math.floor(rnd() * 4)], fract(hr * 13.7), 0);
        }
      }
    }
    // 2) the strip into the map, stamped with this frame while the line glows (dgCut b)
    const cs = sc.extent / S, M = this.cutMap;
    const fr = Math.floor((this.game.U?.uTime?.value ?? 0) * 60);
    const v = this._glow ? (fr % 250) + 1 : 255;
    const i0 = Math.max(0, Math.floor((x0 - sc.min) / cs)), i1 = Math.min(S - 1, Math.floor((x1 - sc.min) / cs));
    const j0 = Math.max(0, Math.floor((z0 - sc.min) / cs)), j1 = Math.min(S - 1, Math.floor((z1 - sc.min) / cs));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const o = j * S + i;
        if (M[o]) continue;
        if (dist(sc.min + (i + 0.5) * cs, sc.min + (j + 0.5) * cs) > hw) continue;
        M[o] = v;
        this._mapDirty = true;
        this._mapAny = true;
        if (this._glow) {
          const k = this._ft++ & (this._fresh.length - 1);
          this._fresh[k] = o;
          this._freshF[k] = fr;
          if (this._ft - this._fh > this._fresh.length) this._fh = this._ft - this._fresh.length;
        }
      }
    }
    this._arcN++;
  }

  /** dgCut b: the cells whose line has stopped glowing settle to plain cut (255). */
  _settle() {
    const fr = Math.floor((this.game.U?.uTime?.value ?? 0) * 60), lim = DG.cut.flash * 60 + 2;
    const L = this._fresh.length - 1, M = this.cutMap;
    while (this._fh < this._ft) {
      const k = this._fh & L;
      if (fr - this._freshF[k] < lim && fr >= this._freshF[k]) break;
      const o = this._fresh[k];
      if (M[o] > 0 && M[o] < 251) {
        M[o] = 255;
        this._mapDirty = true;
      }
      this._fh++;
    }
  }

  /** A tip shorn off a printed tuft: one print cell of its letter, the grass's colour, thrown along the swing. */
  _tuftChip(x, z, y, glyph, ux, uz) {
    const j = this._slot();
    if (j < 0) return;
    const C = DG.cut, S = GRASS.spray;
    this.total++;
    this.chipped++;
    this.tuftChipped++;
    this.px[j] = x + R(-0.06, 0.06);
    this.py[j] = Math.max(0.05, y * R(0.55, 1));
    this.pz[j] = z + R(-0.06, 0.06);
    this.w[j] = C.cell[0] * this._tipK;
    this.h[j] = C.cell[1] * this._tipK;
    this.v0[j] = 0;
    this.v1[j] = 1;
    this.tipMin[j] = 0.85;
    this.grav[j] = S.gravity;
    this.lit0[j] = 1.35;
    this.lit1[j] = 1.0;
    this.glyph[j] = glyph;
    this.code[j] = 0;
    this.flipT[j] = 0;
    this.colv[j] = rnd();
    this.fade[j] = 0;
    this.age[j] = 0;
    this.born[j] = this.game.time ?? 0;
    this.rot[j] = this.rot0[j] = R(-0.3, 0.3);
    this.y0[j] = this.py[j];
    this.lieRot[j] = (rnd() < 0.5 ? -1 : 1) * (Math.PI * 0.5 + R(-0.5, 0.5));
    const fl = R(C.fling[0], C.fling[1]), side = R(-1, 1) * S.side;
    this.state[j] = FLY;
    this.vx[j] = ux * fl - uz * side;
    this.vz[j] = uz * fl + ux * side;
    this.vy[j] = R(C.up[0], C.up[1]);
    this.spin[j] = R(3, 9) * (rnd() < 0.5 ? -1 : 1);
    this.lie[j] = R(S.lie[0], S.lie[1]);
  }

  /** The swing's way for the cuts that follow (grass.js mowSwing): unit (ux, uz), k its strength. */
  setFling(ux, uz, k = 1) {
    const f = this._fling;
    f.on = Number.isFinite(ux + uz);
    f.ux = ux;
    f.uz = uz;
    f.k = k;
  }

  clearFling() {
    this._fling.on = false;
  }

  /** The torn value the GPU samples at (x, z): the map's A, bilinear between cell centres. */
  _tornAt(x, z) {
    const sc = this.sc, S = sc.size;
    const fx = (x - sc.min) / sc.cellSize - 0.5, fz = (z - sc.min) / sc.cellSize - 0.5;
    const ix = Math.floor(fx), iz = Math.floor(fz), tx = fx - ix, tz = fz - iz;
    const a00 = this._a(ix, iz, S), a10 = this._a(ix + 1, iz, S), a01 = this._a(ix, iz + 1, S), a11 = this._a(ix + 1, iz + 1, S);
    const a = a00 + (a10 - a00) * tx, b = a01 + (a11 - a01) * tx;
    return a + (b - a) * tz;
  }

  _a(i, j, S) {
    return i < 0 || j < 0 || i >= S || j >= S ? 0 : this.sc.data[(j * S + i) * 4 + 3] / 255;
  }

  /**
   * A tear just wrote these cells (scorch.js, `n` cell indices): every blade the change reaches whose
   * cut threshold it passed loses its top now. (cx, cz): the tear's middle (the way a blow throws when
   * no swing gives one); `out`: a blow that tears the grass out (thrown harder, from the root).
   */
  cells(list, n, cx, cz) {
    if (!n || this.look === 'r1' || !this.idx) return;
    const sc = this.sc, S = sc.size, B = this.grass.blades, G = GRASS.blade, BA = G.bare;
    const visible = Math.min(B.n, this.grass.mesh.geometry.instanceCount);
    const stamp = ++this._stamp;
    const seen = this._seen;
    let made = 0;
    const cap = Math.round(GRASS.fly.perTear * this._q());
    // (the cells in a strided order: when a big tear passes `cap`, the tops that fly are spread over all of
    // it, not the first rows)
    for (let k = 0; k < n; k++) {
      const c0 = list[(k * 7919) % n], ci = c0 % S, cj = (c0 - ci) / S;
      // (bilinear: a cell's value reaches the blades of the cells round it)
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          const i2 = ci + di, j2 = cj + dj;
          if (i2 < 0 || j2 < 0 || i2 >= S || j2 >= S) continue;
          const c = j2 * S + i2;
          if (seen[c] === stamp) continue;
          seen[c] = stamp;
          for (let p = this.start[c], e = this.start[c + 1]; p < e; p++) {
            const i = this.idx[p];
            if (this.cut[i] || i >= visible || B.data[i * 4 + 3] > 0.5) continue;
            const x = B.root[i * 4], z = B.root[i * 4 + 1], rw = B.root[i * 4 + 3];
            const torn = this._tornAt(x, z);
            if (!(torn > 0.004)) continue;
            // (grass.js: mown = step(r3 x 0.92 + 0.04, torn x gain))
            const r3 = fract(rw * 3.17 + 0.37);
            if (torn * G.gain < r3 * 0.92 + 0.04) continue;
            this.cut[i] = 255;
            this._cutAny = true;
            this._texDirty = true;
            if (sc.burnAt(x, z) > 0.55) continue; // (a burnt blade's top is ash: nothing flies)
            const r2 = fract(rw * 7.31);
            const bare = smooth(BA[0], BA[1], torn);
            const stubK = r2 < Math.max(G.low, bare * 0.85) ? 0.04 : G.stub * (1 - 0.5 * bare) + G.jitter * (r2 - 0.5) * 2;
            const v0 = G.ink[0] + (G.ink[1] - G.ink[0]) * stubK;
            if (made++ < cap) this._spawn(i, x, z, v0, cx, cz, bare);
            else this.dropped++; // (a big mark past the cap: this blade's top is not seen leaving)
          }
        }
      }
    }
  }

  _q() {
    const q = this.game.world?.quality;
    return Number.isFinite(q) ? Math.max(0.3, q) : 1;
  }

  /** A free slot: a new one, else the oldest piece already lying (it was going to thin away). */
  _slot() {
    if (this.n < Math.round(this.max * this._q())) return this.n++;
    let best = -1, bt = Infinity;
    for (let j = 0; j < this.n; j++) if (this.state[j] === LIE && this.born[j] < bt) { bt = this.born[j]; best = j; }
    return best;
  }

  /**
   * The grass spray in the grass's own letters (`?grassSpray=a|a2`; GRASS.spray[look]): the blade at
   * instance i, cut at (x, z) by a stroke going (ux, uz), throws `per` chips on average: small pieces of
   * ITS letter (its glyph, its colour field, lit as the grass is), a whole small letter or a band of its
   * strokes (`frag` of them), `size` x the blade, thrown along the swing and up, tumbling, landing to
   * lie a moment and thin away. A phone throws more a blade (GRASS.spray.lowQ).
   */
  _chip(i, x, z, ux, uz) {
    const B = this.grass.blades;
    this._chipAt(x, z, B.root[i * 4 + 2], ux, uz, B.data[i * 4], B.data[i * 4 + 2], B.data[i * 4 + 1]);
  }

  _chipAt(x, z, h, ux, uz, glyph, colv, tilt) {
    const T = this.chips, S = GRASS.spray, q = this._q();
    this._chipAcc += T.per * Math.pow(1 / Math.max(0.4, q), S.lowQ);
    const G = GRASS.blade;
    while (this._chipAcc >= 1) {
      this._chipAcc -= 1;
      const j = this._slot();
      if (j < 0) return;
      this.total++;
      this.chipped++;
      // (a phone draws the meadow smaller: the variant's `phone` sizes, when it has them)
      const Z = q < 0.75 && T.phone ? T.phone.size : T.size;
      const frag = !this._code && rnd() < T.frag, k = R(Z[0], Z[1]);
      let v0 = 0, v1 = 1;
      if (frag) {
        // a band of the letter's strokes (its ink spans GRASS.blade.ink of the cell)
        const band = R(T.band[0], T.band[1]);
        v0 = R(G.ink[0], G.ink[1] - band);
        v1 = v0 + band;
      }
      this.px[j] = x + R(-0.1, 0.1);
      this.py[j] = h * R(0.35, 0.85);
      this.pz[j] = z + R(-0.1, 0.1);
      this.w[j] = h * 0.92 * k * this._chipK;
      this.h[j] = h * k * this._chipK; // (a band is drawn at the letter's own scale: its strokes, not stretched)
      this.v0[j] = v0;
      this.v1[j] = v1;
      this.tipMin[j] = T.tip;
      this.grav[j] = S.gravity;
      this.lit0[j] = T.lit[0];
      this.lit1[j] = T.lit[1];
      this.glyph[j] = this._code ? this._codeGlyph() : glyph;
      this.code[j] = this._code ? 1 : 0;
      this.flipT[j] = R((this._cc.flip0 ?? this._cc.flip)[0], (this._cc.flip0 ?? this._cc.flip)[1]);
      this.colv[j] = colv;
      this.fade[j] = 0;
      this.age[j] = 0;
      this.born[j] = this.game.time ?? 0;
      // (a code glyph stays near upright, as the rain's do: it flickers rather than tumbles)
      this.rot[j] = this.rot0[j] = this._code ? R(-0.15, 0.15) : tilt + R(-0.5, 0.5);
      this.y0[j] = this.py[j];
      this.lieRot[j] = (rnd() < 0.5 ? -1 : 1) * (Math.PI * 0.5 + R(-0.6, 0.6));
      const fl = R(S.fling[0], S.fling[1]), side = R(-1, 1) * S.side;
      this.state[j] = FLY;
      this.vx[j] = ux * fl - uz * side;
      this.vz[j] = uz * fl + ux * side;
      this.vy[j] = R(S.up[0], S.up[1]);
      this.spin[j] = this._code ? R(-0.6, 0.6) : R(T.spin[0], T.spin[1]) * (rnd() < 0.5 ? -1 : 1);
      if (this._code) this.lieRot[j] = R(-0.2, 0.2); // (a code glyph lies upright, darkening)
      this.lie[j] = R(S.lie[0], S.lie[1]);
    }
  }

  _codeGlyph() {
    return this._code[Math.floor(rnd() * this._code.length)];
  }

  _spawn(i, x, z, v0, cx, cz, bare) {
    if (this._noTops) return;
    const B = this.grass.blades, U = this.game.U, F = GRASS.fly, look = this.look;
    const h = B.root[i * 4 + 2], tilt = B.data[i * 4 + 1];
    const rx = U.uCamRight.value, up = U.uBladeUp.value;
    // where the top was: the blade's base + its quad's cut height, along the blade's own lean
    const oy = v0 * h, qx = -Math.sin(tilt) * oy, qy = Math.cos(tilt) * oy;
    const pieces = look === 'c' ? 1 + (rnd() < F.shred.extra ? 2 : 1) : 1;
    // the way it goes: along the swing, else out from the tear's middle
    const f = this._fling;
    let ux, uz, k;
    if (f.on) { ux = f.ux; uz = f.uz; k = f.k; } else {
      const dx = x - cx, dz = z - cz, l = Math.hypot(dx, dz);
      ux = l > 1e-3 ? dx / l : 1; uz = l > 1e-3 ? dz / l : 0; k = 0.6 + 0.6 * bare;
    }
    for (let p = 0; p < pieces; p++) {
      const j = this._slot();
      if (j < 0) return;
      this.total++;
      this.thrown++;
      const frag = p > 0;
      this.px[j] = x + rx.x * qx + up.x * qy;
      this.py[j] = Math.max(0.02, rx.y * qx + up.y * qy);
      this.pz[j] = z + rx.z * qx + up.z * qy;
      this.rot[j] = this.rot0[j] = tilt;
      this.w[j] = h * 0.92 * (frag ? F.shred.size : 1);
      this.h[j] = h * (frag ? F.shred.size : 1);
      this.v0[j] = frag ? 0 : v0;
      this.v1[j] = 1;
      this.code[j] = this._codeTops && !frag ? 2 : 0;
      this.turnAt[j] = R(GRASS.spray.code.turn[0], GRASS.spray.code.turn[1]);
      this.flipT[j] = 0;
      this.tipMin[j] = 0;
      this.grav[j] = F.gravity;
      this.lit0[j] = this._lit[0];
      this.lit1[j] = this._lit[1];
      this.glyph[j] = frag ? this._frag[Math.floor(rnd() * this._frag.length)] : B.data[i * 4];
      this.colv[j] = B.data[i * 4 + 2];
      this.fade[j] = 0;
      this.age[j] = 0;
      this.born[j] = this.game.time ?? 0;
      this.y0[j] = this.py[j];
      // (a sideways sign on screen: the way the swing crosses the view)
      const sx = Math.sign(ux * rx.x + uz * rx.z) || (rnd() < 0.5 ? -1 : 1);
      // (b: most tops topple off their stubs, F.slice.fly of them are thrown; a: F.throw.share are thrown,
      // the rest topple as in b)
      const topple = !frag && (look === 'b' ? rnd() > F.slice.fly : look === 'a' ? rnd() > F.throw.share : false);
      this.lieRot[j] = topple ? sx * R(F.slice.lean[0], F.slice.lean[1]) : sx * (Math.PI * 0.5 + R(-0.25, 0.25));
      const side = R(-1, 1);
      const T = look === 'c' ? F.shred : F.throw;
      if (topple) {
        // sliced: it topples off its stub to the side the blade went, and lies
        this.state[j] = TOPPLE;
        this.t0[j] = R(F.slice.time[0], F.slice.time[1]);
        this.vx[j] = ux * F.slice.drift * k; this.vz[j] = uz * F.slice.drift * k; this.vy[j] = 0;
        this.spin[j] = 0;
      } else {
        this.state[j] = FLY;
        const s = R(T.fling[0], T.fling[1]) * k;
        this.vx[j] = ux * s - uz * side * T.side;
        this.vz[j] = uz * s + ux * side * T.side;
        this.vy[j] = R(T.up[0], T.up[1]) * (0.7 + 0.3 * k);
        this.spin[j] = R(T.spin[0], T.spin[1]) * (rnd() < 0.5 ? -1 : 1);
      }
      this.lie[j] = R(this._lieT[0], this._lieT[1]);
    }
  }

  /** The fight's reset: every top is gone, every blade whole again (with the map). */
  clear() {
    this.n = 0;
    this.geo.instanceCount = 0;
    this.spray?.clear();
    if (this._cutAny && this.cut) {
      this.cut.fill(0);
      this._texDirty = true;
    }
    this._cutAny = false;
    // (dgCut: the fine map whole again, no line left to flash)
    if (this._mapAny) {
      this.cutMap.fill(0);
      this._fh = this._ft = 0;
      this._mapDirty = true;
      this._mapAny = false;
    }
    this._arcN = 0;
  }

  /**
   * The sword's drawn arc crossed the grass this sub-step (player/fx.js trail: its EDGE stroke from
   * (ax, ay, az) to (bx, by, bz), the line the player watches): every blade the stroke passes over, as
   * the camera sees it, is cut now and its top leaves along the stroke's way. Only where the stroke is
   * low enough to be in the grass (GRASS.arc). Precise to the blade (its root within w/2 of the stroke's
   * footprint), not a map cell's share. Returns the blades it cut.
   */
  cutArc(ax, ay, az, bx, by, bz, heavy = false) {
    if (this.look === 'r1' || !Number.isFinite(ax + ay + az + bx + by + bz)) return 0;
    const A = GRASS.arc, B = this.grass.blades, G = GRASS.blade, S = this.sc.size, cs = this.sc.cellSize;
    const top = this.grass.heightAt((ax + bx) * 0.5, (az + bz) * 0.5) * A.top;
    if (!(top > 0.02)) return 0;
    const lim = top + A.above;
    if (ay >= lim && by >= lim) return 0;
    // the part of the stroke low enough to be in the grass
    if (ay > lim) {
      const c = (ay - lim) / (ay - by);
      ax += (bx - ax) * c; az += (bz - az) * c; ay = lim;
    } else if (by > lim) {
      const c = (by - lim) / (by - ay);
      bx += (ax - bx) * c; bz += (az - bz) * c; by = lim;
    }
    // where it sits on screen: along the camera's ray down to the blades' middle height
    const cam = this.game.camera?.position, hm = top * A.mid;
    if (cam && Number.isFinite(cam.y) && cam.y > lim + 1) {
      let t = (hm - cam.y) / (ay - cam.y);
      ax = cam.x + (ax - cam.x) * t; az = cam.z + (az - cam.z) * t;
      t = (hm - cam.y) / (by - cam.y);
      bx = cam.x + (bx - cam.x) * t; bz = cam.z + (bz - cam.z) * t;
    }
    const ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez, el = Math.sqrt(l2);
    const hw = (heavy ? A.wHeavy : A.w) * 0.5 * this._wide;
    const f = this._fling;
    f.on = el > 1e-4;
    f.ux = f.on ? ex / el : 0;
    f.uz = f.on ? ez / el : 0;
    f.k = 1;
    let n = 0;
    if (this.idx && B.n > 0) {
      const visible = Math.min(B.n, this.grass.mesh.geometry.instanceCount);
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - hw - this.sc.min) / cs)), i1 = Math.min(S - 1, Math.floor((Math.max(ax, bx) + hw - this.sc.min) / cs));
      const j0 = Math.max(0, Math.floor((Math.min(az, bz) - hw - this.sc.min) / cs)), j1 = Math.min(S - 1, Math.floor((Math.max(az, bz) + hw - this.sc.min) / cs));
      const cap = Math.round(GRASS.fly.perTear * this._q());
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const c = j * S + i;
          for (let p = this.start[c], e = this.start[c + 1]; p < e; p++) {
            const k = this.idx[p];
            if (this.cut[k] || k >= visible || B.data[k * 4 + 3] > 0.5) continue;
            const x = B.root[k * 4], z = B.root[k * 4 + 1];
            const t = l2 > 1e-9 ? Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / l2)) : 0;
            const dx = ax + ex * t - x, dz = az + ez * t - z;
            if (dx * dx + dz * dz > hw * hw) continue;
            this.cut[k] = 255;
            this._cutAny = true;
            this._texDirty = true;
            if (this.sc.burnAt(x, z) > 0.55) continue;
            if ((n & 7) === 0) this.game.fx?.astra?.pass('world-mow')?.cutGrass?.(x, B.root[k * 4 + 2], z, f.ux, f.uz);
            if (this.spray) this.spray.cut(x, B.root[k * 4 + 2], z, f.ux, f.uz);
            else if (this.chips) this._chip(k, x, z, f.ux, f.uz);
            const r2 = fract(B.root[k * 4 + 3] * 7.31);
            const stubK = r2 < G.low ? 0.04 : G.stub + G.jitter * (r2 - 0.5) * 2;
            if (n++ < cap) this._spawn(k, x, z, G.ink[0] + (G.ink[1] - G.ink[0]) * stubK, ax, az, 0);
          }
        }
      }
    }
    const ux = f.ux, uz = f.uz;
    f.on = false;
    // (the printed tufts: the strip the arc cut, mown in A, after the blades so their chips fly first;
    // dgCut: the exact strip in the fine map instead)
    if (this._printTear) this.sc.tearLine(ax, az, bx, bz, hw, GRASS.mow.maxK);
    if (this._dgCut) this._cutPrint(ax, az, bx, bz, ux, uz);
    this.arcCut += n;
    return n;
  }

  update(dt) {
    if (this._texDirty && this.cutTex) {
      this.cutTex.needsUpdate = true;
      this._texDirty = false;
    }
    if (this._glow && this._fh < this._ft) this._settle();
    if (this._mapDirty) {
      this.cutMapTex.needsUpdate = true;
      this._mapDirty = false;
    }
    this.spray?.update(dt);
    // (the code's colours: on a phone the variant's `phone` ones, when it has them)
    if (this.chips) this._cc = (this._q() < 0.75 && this.chips.phone?.col) || this.chips.col || GRASS.spray.code;
    if (!(dt > 0)) return;
    const F = GRASS.fly, g = F.gravity, drag = Math.exp(-F.drag * dt);
    const P = this.aP.array, Sa = this.aS.array, C = this.aC.array;
    let n = this.n;
    for (let j = 0; j < n; ) {
      this.age[j] += dt;
      const st = this.state[j];
      if (st === FLY) {
        this.vy[j] -= this.grav[j] * dt;
        this.vx[j] *= drag;
        this.vz[j] *= drag;
        this.px[j] += this.vx[j] * dt;
        this.py[j] += this.vy[j] * dt;
        this.pz[j] += this.vz[j] * dt;
        this.rot[j] += this.spin[j] * dt;
        if (this.py[j] <= 0.02 && this.vy[j] < 0) {
          // landed: it lies on its side where it fell
          this.py[j] = 0.02;
          this.state[j] = LIE;
          this.age[j] = 0;
          this.rot0[j] = this.rot[j];
        }
      } else if (st === TOPPLE) {
        // over t0 s it tips about its base to lie, its base sinking to the floor
        const u = Math.min(1, this.age[j] / this.t0[j]), e = u * u;
        this.rot[j] = this.rot0[j] + (this.lieRot[j] - this.rot0[j]) * e;
        this.py[j] = Math.max(0.02, this.y0[j] * (1 - e));
        this.px[j] += this.vx[j] * dt * (1 - u);
        this.pz[j] += this.vz[j] * dt * (1 - u);
        if (u >= 1) {
          this.state[j] = LIE;
          this.age[j] = 0;
          this.rot0[j] = this.rot[j];
        }
      } else {
        // lying: it settles flat over a moment, lies, then thins away
        const s = Math.min(1, this.age[j] / F.settle);
        this.rot[j] = this.rot0[j] + (this.lieRot[j] - this.rot0[j]) * (s * (2 - s));
        const t = this.age[j] - this.lie[j];
        this.fade[j] = t > 0 ? t / this._thin : 0;
        if (this.fade[j] >= 1) {
          // gone: the last live piece takes its slot
          n--;
          this._move(n, j);
          continue;
        }
      }
      // code: the glyph re-rolls now and then while it flies (the rain's head); a top turns to code
      const cd = this.code[j];
      if (cd === 2 && this.age[j] >= this.turnAt[j] && this.state[j] !== LIE) {
        // (the cut top leaves as code: the whole cell, at the height it had)
        this.code[j] = 1;
        this.h[j] *= this.v1[j] - this.v0[j];
        this.w[j] = this.h[j] * 0.92;
        this.v0[j] = 0;
        this.v1[j] = 1;
        this.glyph[j] = this._codeGlyph();
        this.flipT[j] = this.age[j] + R((this._cc.flip0 ?? this._cc.flip)[0], (this._cc.flip0 ?? this._cc.flip)[1]);
        this.lieRot[j] = R(-0.2, 0.2);
        this.spin[j] *= 0.15;
      } else if (cd === 1 && this.age[j] >= this.flipT[j] && this.state[j] !== LIE) {
        this.glyph[j] = this._codeGlyph();
        this.flipT[j] = this.age[j] + R(this._cc.flip[0], this._cc.flip[1]);
      }
      const o = j * 4;
      P[o] = this.px[j]; P[o + 1] = this.py[j]; P[o + 2] = this.pz[j]; P[o + 3] = this.rot[j];
      Sa[o] = this.w[j]; Sa[o + 1] = this.h[j]; Sa[o + 2] = this.v0[j]; Sa[o + 3] = this.glyph[j];
      // (a top in the air catches the light; lying it calms to the grass's own tone over `calm` s)
      const lying = this.state[j] === LIE;
      C[o] = this.colv[j]; C[o + 1] = Math.min(1, this.fade[j]); C[o + 2] = this.v1[j];
      const L0 = this.lit0[j], L1 = this.lit1[j];
      C[o + 3] = lying ? L1 + (L0 - L1) * Math.max(0, 1 - this.age[j] / F.calm) : L0;
      this.aT.array[j] = this.tipMin[j];
      if (this.code[j] === 1) this._codeCol(j, 0, this.aK.array, o);
      else this.aK.array[o + 3] = 0;
      j++;
    }
    this.n = n;
    // the code trails (m2): behind each code glyph in the air, a few fading glyphs back along its way
    const tr = this.chips?.trail | 0;
    const ni = tr > 0 ? this._trails(n, tr) : n;
    this.geo.instanceCount = ni;
    // skip empty draw after first compile/render without hiding child `this.tufts` (layers are not inherited in three.js)
    this.mesh.layers.mask = ni > 0 || !this._drawn ? 1 : 0;
    if (ni) {
      this._up(this.aP, this._rP, ni);
      this._up(this.aS, this._rS, ni);
      this._up(this.aC, this._rC, ni);
      this._up(this.aK, this._rK, ni);
      this._up(this.aT, this._rT, ni);
    }
  }

  /** A code glyph's colour (GRASS.spray.code: the hall's rain, tamed): the head's bright green, cooling
   *  to the tail's as it flies, to the deep green as it lies; `k` dims a trail's glyphs. */
  _codeCol(j, k, K, o) {
    const CO = this._cc, lying = this.state[j] === LIE;
    let a, b, t;
    if (lying) {
      a = CO.tail; b = CO.deep; t = Math.min(1, this.age[j] / Math.max(0.05, Math.min(this.lie[j], CO.darken)));
    } else {
      a = CO.head; b = CO.tail; t = Math.min(1, this.age[j] / CO.cool);
    }
    const m = 1 - k;
    K[o] = (a[0] + (b[0] - a[0]) * t) * m;
    K[o + 1] = (a[1] + (b[1] - a[1]) * t) * m;
    K[o + 2] = (a[2] + (b[2] - a[2]) * t) * m;
    K[o + 3] = 1;
  }

  /** m2's trails: `tr` glyphs behind each flying code glyph, back along its way, fading; written after
   *  the pieces (instances n ..). Returns the instance count. */
  _trails(n, tr) {
    const P = this.aP.array, Sa = this.aS.array, C = this.aC.array, K = this.aK.array, T = this.aT.array;
    const CO = GRASS.spray.code, L = this._code.length;
    let w = n;
    for (let j = 0; j < n && w + tr <= this.maxI; j++) {
      if (this.code[j] !== 1 || this.state[j] !== FLY) continue;
      const vx = this.vx[j], vy = this.vy[j], vz = this.vz[j], vl = Math.hypot(vx, vy, vz);
      if (!(vl > 0.3)) continue;
      const step = (this.h[j] * CO.trailStep) / vl;
      for (let i = 1; i <= tr; i++) {
        const o = w * 4;
        P[o] = this.px[j] - vx * step * i; P[o + 1] = this.py[j] - vy * step * i; P[o + 2] = this.pz[j] - vz * step * i; P[o + 3] = 0;
        Sa[o] = this.w[j]; Sa[o + 1] = this.h[j]; Sa[o + 2] = 0;
        // (each trail glyph flickers through the set on its own clock)
        Sa[o + 3] = this._code[(j * 7 + i * 3 + Math.floor((this.age[j] + i * 0.37) * CO.trailHz)) % L];
        C[o] = 0; C[o + 1] = 0; C[o + 2] = 1; C[o + 3] = 1;
        T[w] = 0;
        this._codeCol(j, (i / (tr + 1)) * CO.trailDim, K, o);
        w++;
      }
    }
    return w;
  }

  _up(a, r, n) {
    r.start = 0;
    r.count = n * a.itemSize;
    const R = a.updateRanges;
    if (R.length !== 1 || R[0] !== r) {
      R.length = 0;
      R.push(r);
    }
    a.needsUpdate = true;
  }

  _move(from, to) {
    if (from === to) return;
    const L = this._all;
    for (let k = 0; k < L.length; k++) L[k][to] = L[k][from];
  }
}
