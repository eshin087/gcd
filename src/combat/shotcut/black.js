// The ink of a drawing (ADR-shot-cut, rounds 8 and 9; what draws with it: manga.js, beamFx.js `blade`): strokes laid over all the light there is, as
// sharp as the lines of light are (ink.js `line`), one over the other in the order they were put. Black, and only ever cut INTO something bright (on
// the floor it would be a hole in it); or a colour of its own: the hero's steel, that nothing he fights with it may hide.
// For one drawn frame at a time: `put` as many as there are, then `flush`. Built the first time that any is asked for (the switch off: never).
import * as THREE from 'three';
import { HERO_ART } from '../../render/materials.js';

const MAX = 160, F = 15; // strokes a frame; numbers of each: a, b, the side it is broad to, half as broad as it is, its shape, how black, its colour
const BLACK = [0.004, 0.003, 0.005];
/** The shape `put` takes for his sword as the game itself prints it: a patch wide enough to hold it, a → b. Which of the picture's pixels are sword is read off the
 *  scene (its part of the player's print, materials.js HERO_ART, model.js HERO_INK `blade` and `gem`), so it has the sword's own outline, its point and its guard. */
export const OWN = 3;

export class Black {
  constructor(U) {
    this.n = this.laid = 0;
    this.d = new Float32Array(MAX * F);
    const base = new THREE.PlaneGeometry(1, 1), geo = new THREE.InstancedBufferGeometry(), buf = new THREE.InstancedInterleavedBuffer(this.d, F).setUsage(THREE.DynamicDrawUsage);
    geo.index = base.index;
    geo.setAttribute('position', base.attributes.position);
    geo.setAttribute('iA', new THREE.InterleavedBufferAttribute(buf, 3, 0));
    geo.setAttribute('iB', new THREE.InterleavedBufferAttribute(buf, 3, 3));
    geo.setAttribute('iN', new THREE.InterleavedBufferAttribute(buf, 3, 6));
    geo.setAttribute('iW', new THREE.InterleavedBufferAttribute(buf, 3, 9));
    geo.setAttribute('iC', new THREE.InterleavedBufferAttribute(buf, 3, 12));
    geo.instanceCount = 0;
    this.buf = buf;
    this.geometry = geo;
    this.uniforms = { uRes: U.uResolution, uDepth: { value: null }, uNear: { value: 1 }, uFar: { value: 200 }, uScene: { value: null }, uPix: { value: 1 }, uGlowA: { value: null }, uGlowB: { value: null }, uGlow: { value: 0 }, uCap: { value: 0.5 } };
    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: /* glsl */ `
        attribute vec3 iA, iB, iN, iW, iC;
        varying vec2 vP; // across it, -1 .. 1 at its broadest; 0 .. 1 along it
        varying vec2 vW;
        varying vec3 vC;
        varying float vZ;
        void main() {
          vC = iC;
          vP = vec2(position.x * 2.0, position.y + 0.5);
          vW = iW.yz;
          vec4 mv = viewMatrix * vec4(mix(iA, iB, vP.y) + iN * iW.x * vP.x, 1.0);
          vZ = -mv.z;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uDepth;
        uniform vec2 uRes;
        uniform float uNear, uFar, uPix;
        uniform sampler2D uScene, uGlowA, uGlowB;
        uniform float uGlow, uCap;
        varying vec2 vP, vW;
        varying vec3 vC;
        varying float vZ;
        // the sword's own pixel n of the print's pixels away: 0 none of it, 1 its steel, 2 its edge band (an id of its own, half a part up), 3 the gem
        float steel(vec2 q, vec2 n) {
          float id = (texture2D(uScene, (q + n * uPix) / uRes).a - A0) / STEP, part = floor(id * 0.5 + 0.25);
          return part == 17.0 ? 1.0 + mod(floor(id + 0.5), 2.0) : part == 18.0 ? 3.0 : 0.0;
        }
        /** As his print has it (pipeline.js): a line of light one of its pixels wide all round and down the ridge, dark crystal between with a stroke here and there. Black
         *  for two pixels round it, or it would run into what it is held in. */
        vec4 own() {
          vec2 q = (floor(gl_FragCoord.xy / uPix) + 0.5) * uPix;
          float c = steel(q, vec2(0.0)), l = steel(q, vec2(-1.0, 0.0)), r = steel(q, vec2(1.0, 0.0)), d = steel(q, vec2(0.0, -1.0)), u = steel(q, vec2(0.0, 1.0));
          if (c < 0.5) {
            float near = l + r + d + u, far_ = steel(q, vec2(-2.0, 0.0)) + steel(q, vec2(2.0, 0.0)) + steel(q, vec2(0.0, -2.0)) + steel(q, vec2(0.0, 2.0)) + steel(q, vec2(1.0, 1.0)) + steel(q, vec2(-1.0, 1.0)) + steel(q, vec2(1.0, -1.0)) + steel(q, vec2(-1.0, -1.0));
            return vec4(INK, near > 0.5 ? 0.9 : far_ > 0.5 ? 0.6 : 0.0);
          }
          if (c > 2.5) return vec4(0.6, 0.25, 1.1, 1.0);
          bool rim = min(min(l, r), min(d, u)) < 0.5, ridge = !rim && (l != c || d != c);
          vec2 cell = floor(q / uPix / vec2(3.0, 4.0));
          float on = fract(sin(dot(cell, vec2(12.99, 78.23))) * 43758.5);
          vec3 lit = rim ? RIM : ridge ? RIDGE : on > 0.62 ? MARK : BODY;
          return vec4(lit, 1.0);
        }
        void main() {
          if (vW.x > 2.5) {
            vec4 s = own();
            s.a *= vW.y;
            if (s.a < 0.02) discard;
            // (the glow of what he holds off is laid over the whole picture after this, and washed him and his sword out: most of it, as the last picture had it, is
            //  taken off beforehand)
            vec2 uv = gl_FragCoord.xy / uRes;
            s.rgb -= min(CLEAR * uGlow * (texture2D(uGlowA, uv).rgb * 0.6 + texture2D(uGlowB, uv).rgb * 0.9), vec3(uCap)); // (no more than that: as it swings, the last picture is not this one)
            gl_FragColor = vec4(s.rgb * s.a, s.a);
            return;
          }
          float broad = vW.x > 1.5 ? min(1.0, (1.0 - vP.y) * 5.0) : vW.x > 0.5 ? vP.y : sin(3.14159 * vP.y), in_ = clamp((broad - abs(vP.x)) / max(fwidth(vP.x), 1e-4) + 0.5, 0.0, 1.0);
          float z = texture2D(uDepth, gl_FragCoord.xy / uRes).r * 2.0 - 1.0, scene = (2.0 * uNear * uFar) / (uFar + uNear - z * (uFar - uNear));
          float a = in_ * vW.y * clamp((scene - vZ) / 0.12 + 1.0, 0.0, 1.0);
          if (a < 0.02) discard;
          gl_FragColor = vec4(vC * a, a);
        }
      `,
      defines: { CLEAR: '0.76', A0: (HERO_ART.a0 - HERO_ART.self).toFixed(4), STEP: HERO_ART.step.toFixed(4), INK: 'vec3(0.004, 0.003, 0.005)', RIM: 'vec3(0.62, 0.88, 1.08)', RIDGE: 'vec3(0.34, 0.6, 0.86)', MARK: 'vec3(0.2, 0.42, 0.72)', BODY: 'vec3(0.02, 0.06, 0.13)' },
      side: THREE.DoubleSide,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      premultipliedAlpha: true,
      blending: THREE.NormalBlending,
    });
    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
  }

  clear() {
    this.n = this.laid = this.geometry.instanceCount = 0;
  }

  /** a → b, `r` m half as broad to the side (nx, ny, nz); `shape` 0: a point at both ends, 1: broad at b, 2: a blade's, even and then a point at b, OWN. */
  put(ax, ay, az, bx, by, bz, nx, ny, nz, r, shape, k, c = BLACK) {
    if (this.n >= MAX) return;
    this.d.set([ax, ay, az, bx, by, bz, nx, ny, nz, r, shape, k, c[0], c[1], c[2]], F * this.n++);
  }

  /** What was put since the last one is what is seen. */
  flush() {
    this.laid = this.n;
    this._shows();
  }

  /** ... and what is put from here on, over all of that, in the same picture, once he is posed for it; then `end`. (asked for again in it: laid anew) */
  over() {
    this.n = this.laid;
  }

  end() {
    this._shows();
  }

  _shows() {
    this.geometry.instanceCount = this.n;
    if (this.n) this.buf.needsUpdate = true;
    this.n = 0;
  }
}
