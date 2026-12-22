// One heat primitive per short world-space pen stroke. These are a second input
// to the game's fire field. No screen-space decals, substitute fonts or emitters
// on the simulation clock. Shared heat and character counts are charged upstream.
import * as T from 'three';
import { FIRE_PALETTES } from '../../render/firePalettes.js';

export const FIRE = 0,
  VOID = 1,
  GOLD = 2,
  JADE = 3,
  MOON = 4,
  CODE = 5,
  PEARL = 6,
  IVORY = 7,
  GLARE = 8,
  RUBY = 9,
  BLUE = 10,
  RED = 11,
  SAINT = 12,
  IRON = 13,
  STEEL = 14,
  DUSK = 15;
export const EDGE = 0,
  FLAME = 1,
  DIGITS = 2,
  CHIP = 3,
  MIST = 4,
  BEAD = 5,
  RAY = 6,
  RIFT = 7,
  THREAD = 8,
  SHINE = 9,
  GRAIN = 10,
  RUSH = 11,
  CONTACT = 12;
// Flag for a moving piece rather than shed chips. These strokes yield
// to the native flare like everything else, but retain part of their
// colour just outside it. Used for the courtyard, fox terrace and ring.
export const CARRY = 16;
const names = [
  'fire',
  'void',
  'gold',
  'foxfire',
  'moon',
  'code',
  'pearl',
  'moonWarm',
  'glare',
  'glareDeep',
  'azure',
  'crimson',
  'saint',
  'foundry',
  'steel',
  'moon',
];
const { min, max, round } = Math;
function spectrum() {
  // Cache the five house stops at byte precision. Every entry has the same
  // gain as its corresponding heat. DUSK is moonlight on a cold dark surface.
  const b = new Uint8Array(256 * 16 * 4);
  const curve = (a, z, x) => {
    const t = min(1, max(0, (x - a) / (z - a)));
    return t * t * (3 - 2 * t);
  };
  for (let j = 0; j < 16; j++) {
    const p = FIRE_PALETTES[names[j]];
    for (let i = 0; i < 256; i++) {
      const off = (j * 256 + i) * 4,
        h = i / 102;
      for (let n = 0; n < 3; n++) {
        const s = p.stops;
        let c = s[0][n];
        c += (s[1][n] - c) * curve(0.08, 0.42, h);
        c += (s[2][n] - c) * curve(0.4, 0.9, h);
        c += (s[3][n] - c) * curve(0.85, 1.45, h);
        c += (s[4][n] - c) * curve(1.4, 2.3, h);
        b[off + n] = min(255, round(c * p.hdr * (j === 15 ? 12 : 112)));
      }
      b[off + 3] = round(p.fill * 255);
    }
  }
  const t = new T.DataTexture(b, 256, 16);
  t.minFilter = t.magFilter = T.NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}
const vertexShader = /*glsl*/ `
  attribute vec4 iA;
  attribute vec4 iB;
  attribute vec4 iInk;
  uniform vec2 uSize;
  uniform vec2 uCell;
  uniform vec2 uFrame;
  uniform float uNear;
  varying vec4 vA;
  varying vec4 vB;
  varying vec4 vInk;
  void main() {
    vec4 a=projectionMatrix*viewMatrix*vec4(iA.xyz,1.);
    vec4 b=projectionMatrix*viewMatrix*vec4(iB.xyz,1.);
    float nz=max(uNear*1.005,.045);
    if(max(a.w,b.w)<nz){gl_Position=vec4(8.,8.,1.,1.);return;}
    if(a.w<nz)a=mix(a,b,(nz-a.w)/(b.w-a.w));
    if(b.w<nz)b=mix(b,a,(nz-b.w)/(a.w-b.w));
    vec2 pa=(a.xy/a.w+.0+1.)*uFrame*.5;
    vec2 pb=(b.xy/b.w+1.)*uFrame*.5;
    float scale=.5*uFrame.y*projectionMatrix[1].y;
    float floorR=uCell.y*.68;
    float ceiling=uFrame.y*.155;
    vec2 rad=clamp(vec2(iA.w/a.w,iB.w/b.w)*scale,floorR,ceiling);
    vec2 delta=pb-pa;
    float len=length(delta);
    vec2 along=len<.0001?vec2(1.,0.):delta/len;
    vec2 across=vec2(-along.y,along.x);
    float pad=max(rad.x,rad.y)+uCell.y;
    vec2 ref=mix(pa,pb,uv.x)+pad*(along*(2.*uv.x-1.)+across*(2.*uv.y-1.));
    gl_Position=vec4(2.*ref/(uSize*uCell)-1.,.5,1.);
    vA=vec4(pa,rad.x,1./a.w);
    vB=vec4(pb,rad.y,1./b.w);
    vInk=iInk;
  }
`;
const fragmentShader = /*glsl*/ `
  uniform sampler2D uDepth, tScene;
  uniform vec2 uFrame,uCell;
  uniform float uNear,uFar,uTime;
  uniform vec4 uTintA[2],uTintC[2];
  varying vec4 vA,vB,vInk;
  float hash12(vec2 p){
    vec3 p3=fract(vec3(p.xyx)*.1031);
    p3+=dot(p3,p3.yzx+33.33);
    return fract((p3.x+p3.y)*p3.z);
  }
  void main(){
    vec2 px=gl_FragCoord.xy*uCell;
    vec2 ab=vB.xy-vA.xy;
    float l2=dot(ab,ab);
    float along=clamp(dot(px-vA.xy,ab)/max(l2,.0001),0.,1.);
    vec4 c=mix(vA,vB,along);
    vec2 dc=px-c.xy;
    float d2=dot(dc,dc)/(c.z*c.z);
    if(d2>1.)discard;
    vec2 uv=px/uFrame;
    float depth=texture2D(uDepth,uv).r;
    float meters=uNear*uFar/(uFar-depth*(uFar-uNear));
    // Only a close, surface-bound spark may clear the steel that made it.
    // The contact projects to exactly the same cell in all five cameras.
    float shape=vInk.w;
    #ifdef FX_COURT
      #ifdef FX_SPOOL
      float carried=step(32.,shape);
      shape-=carried*16.;
      #else
      float carried=step(16.,shape);
      #endif
      shape-=carried*16.;
    #endif
    float ahead=meters-1./c.w+(shape>=12.?.222:0.);
    if(ahead<-.045)discard;
    float tag=texture2D(tScene,uv).a;
    if(shape<12.&&((tag>.42&&tag<.45)||(tag>.46&&tag<.55)))discard;
    float air=smoothstep(-.045,.16,ahead);
    #ifdef FX_COURT
      float minimumAir=air*.72*carried;
    #endif
    for(int j=0;j<2;j++){
      vec2 p=(px-uTintA[j].xy)/max(uTintA[j].zw,vec2(1.));
      air*=1.-(1.-smoothstep(.65,1.42,dot(p,p)))*uTintC[j].w;
    }
    #ifdef FX_COURT
      // Keep the depth rejection and silhouette mask, even on the rim.
      // FireField admits these glyphs only in unoccupied heat cells.
      air=max(air,minimumAir);
    #endif
    vec2 xy=floor(gl_FragCoord.xy);
    float tone=floor(vInk.z+.1);
    float kind=floor(shape);
    float seed=fract(shape)*37.;
    float roll=hash12(xy+seed);
    float tick=floor(uTime*9.+roll*2.);
    float m=hash12(xy+tick*11.);
    float h=mix(vInk.x,vInk.y,along)*air;
    float side=sqrt(d2);
    float idx=-1.;
    float base=max(0.,1.-d2);
    vec2 dir=abs(ab);
    float tang=dir.y<dir.x*.42?28.:dir.x<dir.y*.42?30.:ab.x*ab.y>0.?29.:31.;
    if(kind<.5){                                      // polished edge
      h*=base*(.72+.38*base);
      if(h<1.18)idx=tang;
    }else if(kind<1.5){                               // rising serrated combustion
      float strand=sin(xy.x*2.4+seed+sin(xy.y*.4-uTime*6.));
      h*=base*max(.0,1.05+.22*strand+.6*(m-.5)-.29*side);
      if(h<.32)idx=roll<.57?30.:roll<.76?29.:31.;
    }else if(kind<2.5){                               // columns of falling binary
      float row=xy.y+floor(uTime*(12.+mod(seed,8.)));
      float r=hash12(vec2(xy.x+seed,row));
      h*=base*(r>.16?.62+.65*r:.055);
      idx=r>.65?24.:r>.25?1.:r<.11?8.:19.;
    }else if(kind<3.5){                               // torn fragments
      h*=base*(.52+.68*roll);
      idx=roll<.25?2.:roll<.62?7.:roll<.79?10.:tang;
    }else if(kind<4.5){                               // ash, grit, trailing vapour
      h*=base*base*(.2+.8*m);
      idx=1.+floor(roll*9.);
    }else if(kind<5.5){                               // vitreous membrane, empty centre
      h*=(1.-smoothstep(.52,1.,side))*(.2+.84*smoothstep(.18,.61,side));
      idx=roll<.25?21.:roll<.55?24.:tang;
    }else if(kind<6.5){                               // scar of current, intermittent capillaries
      h*=base*(.74+.45*m);
      if(h<1.45)idx=tang;
    }else if(kind<7.5){                               // light bent around an absence
      h*=base*(.85+.2*m);
      if(side<.41){tone=15.;idx=6.+floor(m*4.);}
      else{h*=1.44;idx=tang;}
    }else if(kind<8.5){                               // a thread separates into loose fibres
      h*=base*(roll<.22?.14:.76+.47*m);
      idx=roll<.13?5.:tang;
    }else if(kind<9.5){                               // hot filament
      h*=sqrt(base);
      idx=h>1.8?21.:tang;
    }else if(kind<10.5){                              // low, clumped surface
      h*=base*(.21+.91*roll);
      idx=roll<.5?1.+floor(roll*12.):10.+floor(roll*9.);
    }else if(kind<11.5){                              // high pressure stream
      h*=base*(.85+.15*sin(along*11.-uTime*28.+seed));
      if(h<.85)idx=tang;
    }else{
      h*=sqrt(base);
      idx=h>1.81?21.:tang;
    }
    if(h<.078)discard;
    if(idx<0.)idx=h<.45?1.+floor(m*9.):h<1.?10.+floor(m*10.):20.+floor(m*8.);
    // This small field has its own depth attachment for resolving crossings.
    // The scene's depth is read only. Brighter filaments win without stacking.
    gl_FragDepth=1.-clamp(.36*h+.001,.001,.999);
    gl_FragColor=vec4(min(.999,h*.4),idx/32.,(tone+.5)/16.,kind>=12.? .94:.82);
  }
`;
export class FireStrokes {
  constructor(fire, courtyard = false, spool = false) {
    this.fire = fire;
    const atlas = spectrum(),
      f = fire.flameMat.uniforms,
      p = fire.printMat.uniforms,
      b = fire.blobMat.uniforms;
    const base = new T.PlaneGeometry(1, 1);
    const geo = (this.geo = new T.InstancedBufferGeometry());
    geo.index = base.index;
    geo.setAttribute('position', base.attributes.position);
    geo.setAttribute('uv', base.attributes.uv);
    const buf = (this.buffer = new T.InstancedInterleavedBuffer(new Float32Array(196 * 12), 12).setUsage(
      T.DynamicDrawUsage
    ));
    const fields = ['iA', 'iB', 'iInk'];
    for (let i = 0; i < 3; i++) geo.setAttribute(fields[i], new T.InterleavedBufferAttribute(buf, 4, i * 4));
    geo.instanceCount = 0;
    this.range = { start: 0, count: 0 };
    this.scene = new T.Scene();
    this.target = new T.WebGLRenderTarget(1, 1, {
      type: T.UnsignedByteType,
      depthBuffer: true,
      minFilter: T.NearestFilter,
      magFilter: T.NearestFilter,
    });
    this.target.texture.name = 'Astra · stroke heat';
    const mat = new T.ShaderMaterial({
      defines: courtyard ? { FX_COURT: 1 } : spool ? { FX_COURT: 1, FX_SPOOL: 1 } : {},
      vertexShader,
      fragmentShader,
      uniforms: {
        uSize: f.uCells,
        uFrame: fire.U.uResolution,
        uCell: p.uCell,
        uTime: f.uTime,
        uNear: b.uNear,
        uFar: b.uFar,
        uDepth: b.uDepth,
        tScene: p.tFxScene,
        uTintA: p.uTintA,
        uTintC: p.uTintC,
      },
      depthTest: true,
      depthWrite: true,
      blending: T.NoBlending,
    });
    const mesh = new T.Mesh(geo, mat);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    f.uStrokeLive = { value: 0 };
    f.tStrokeHeat = { value: this.target.texture };
    p.tStrokeRamp = { value: atlas };
    fire.flameMat.defines.FX_STROKE_HEAT = fire.printMat.defines.FX_STROKE_HEAT = 1;
    fire.flameMat.needsUpdate = fire.printMat.needsUpdate = true;
    fire.strokes = this;
    this.reset();
  }
  reset() {
    this.count = 0;
    this.geo.instanceCount = 0;
    this.maxRadius = 0;
  }
  put(ax, ay, az, bx, by, bz, ra, rb, ha, hb, palette, shape, seed) {
    const buf = this.buffer;
    const o = 12 * this.count++;
    const d = buf.array;
    d[o] = ax;
    d[o + 1] = ay;
    d[o + 2] = az;
    d[o + 3] = ra;
    d[o + 4] = bx;
    d[o + 5] = by;
    d[o + 6] = bz;
    d[o + 7] = rb;
    d[o + 8] = ha;
    d[o + 9] = hb;
    d[o + 10] = palette;
    d[o + 11] = shape + ((seed * 61 + 53) & 255) / 256;
    this.maxRadius = max(this.maxRadius, ra, rb);
  }
  flush() {
    this.geo.instanceCount = this.count;
    if (this.count) {
      this.range.count = this.count * 12;
      const r = this.buffer.updateRanges;
      if (r[0] !== this.range) {
        r.length = 0;
        r.push(this.range);
      }
      this.buffer.needsUpdate = true;
    }
  }
  draw(renderer, camera) {
    const n = this.geo.instanceCount,
      field = this.fire;
    field.flameMat.uniforms.uStrokeLive.value = n ? 1 : 0;
    if (!n) return;
    const t = this.target;
    if (t.width !== field.alloc.x || t.height !== field.alloc.y) t.setSize(field.alloc.x, field.alloc.y);
    t.viewport.set(0, 0, field.cells.x, field.cells.y);
    renderer.setRenderTarget(t);
    renderer.render(this.scene, camera);
  }
}
