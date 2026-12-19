// Wild Forks. Follow the presented blade in world space. Only width is set in pixels.
import { vert, frag } from './boltShader.js';
import {
  Vector3,
  BufferGeometry,
  BufferAttribute,
  DynamicDrawUsage,
  Mesh,
  ShaderMaterial,
  DoubleSide,
  AdditiveBlending,
} from 'three';
const cap = (t) => Math.min(1, Math.max(0, t)),
  ease = (x) => cap(x) ** 2 * (3 - 2 * cap(x));
function h(n) {
  n = Math.imul(n ^ 0x35e73c9d, 0x21f0aaad);
  n = Math.imul(n ^ (n >>> 16), 0x735a2d97);
  return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
}
function value(x, seed) {
  const i = Math.floor(x),
    a = x - i;
  return h(i + seed) * (1 - a) + h(i + 1 + seed) * a - 0.5;
}
// Distance parameterized, through *both* measured endpoints of the blade.
function path(u, key, d, q) {
  const i = q.ring,
    n = q.count;
  let k = n - 1;
  while (k > 1 && i[k - 1].d < d) k--;
  const a = i[k],
    b = i[k - 1],
    l = i[Math.min(n - 1, k + 1)],
    r = i[Math.max(0, k - 2)];
  const dd = b.d - a.d,
    t = cap((d - a.d) / Math.max(dd, 1e-6)),
    s = 1 - t;
  const x = (dd * t * s * s) / Math.max(1e-6, b.d - l.d),
    y = (-dd * t * t * s) / Math.max(1e-6, r.d - a.d);
  return u
    .lerpVectors(a[key], b[key], ease(t))
    .addScaledVector(b[key], x)
    .addScaledVector(l[key], -x)
    .addScaledVector(r[key], y)
    .addScaledVector(a[key], -y);
}

const v = () => new Vector3(),
  axisUp = new Vector3(0, 1, 0);
const profile = { px: 1.69, amp: 1.67, tooth: 0.211, z: 0.157, turn: 0.197, period: 1.63, branch: 1.012, reach: 1.14 };
const arrays = { position: 3, along: 3, brush: 4, lane: 2 },
  max = 768;
export class Lightning {
  constructor(pool) {
    this.pool = pool;
    const geo = (this.geo = new BufferGeometry());
    for (const [name, dim] of Object.entries(arrays)) {
      const a = new BufferAttribute(new Float32Array(max * dim), dim);
      a.setUsage(DynamicDrawUsage);
      geo.setAttribute(name, a);
    }
    const order = new Uint16Array(max * 3);
    geo.setIndex(new BufferAttribute(order, 1).setUsage(DynamicDrawUsage));
    const u = (this.uniforms = { first: { value: v() }, last: { value: v() }, weight: { value: 0 } });
    for (const key of ['uNear', 'uFar', 'uRes', 'uDepth']) u[key] = pool.uniforms[key];
    this.mat = new ShaderMaterial({
      uniforms: u,
      vertexShader: vert,
      fragmentShader: frag,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
      premultipliedAlpha: true,
    });
    this.mat.forceSinglePass = true;
    const m = (this.mesh = new Mesh(geo, this.mat));
    m.name = 'Wild Forks';
    m.frustumCulled = false;
    m.matrixAutoUpdate = false;
    m.visible = false;
    this.pt = v();
    this.temp = v();
    this.l = v();
    this.delta = v();
    this.hilt = v();
    this.up = v();
    this.perp = v();
    this.tilt = v();
    this.tangent = v();
    this.channels = Array.from({ length: 32 }, () => ({ p: v(), face: v(), normal: v(), u: 0 }));
    this.twigs = Array.from({ length: 16 }, v);
    this.wings = Array.from({ length: 6 }, v);
    this.rod = Array.from({ length: 48 }, v);
    this.across = v();
    this.height = v();
    this.hop = v();
    this.offset = v();
    this.normalBolt = v();
    this.inPlane = v();
  }
  hide() {
    this.mesh.visible = false;
    this.mesh.removeFromParent();
  }
  dispose() {
    this.hide();
    this.geo.dispose();
    this.mat.dispose();
  }
  add(pos, tangent, x, y, layer, alpha, w) {
    const a = this.geo.attributes,
      i = this.i++;
    if (i >= max) throw Error('Cut mesh vertex budget');
    a.position.setXYZ(i, pos.x, pos.y, pos.z);
    a.along.setXYZ(i, tangent.x, tangent.y, tangent.z);
    a.brush.setXYZW(i, x, y, layer, alpha);
    a.lane.setXY(i, 0, w);
  }
  join(connected) {
    if (!connected) return;
    const a = this.geo.index.array,
      j = this.i - 4,
      o = this.o;
    a[o] = j;
    a[o + 1] = j + 1;
    a[o + 2] = j + 2;
    a[o + 3] = j + 2;
    a[o + 4] = j + 1;
    a[o + 5] = j + 3;
    this.o += 6;
  }
  strand(x, tangent, u, layer, energy, width, connected) {
    this.add(x, tangent, u, -1, layer, energy, width);
    this.add(x, tangent, u, 1, layer, energy, width);
    this.join(connected);
  }
  distance(t, point) {
    const q = this.delta.subVectors(point, t.base);
    return q.addScaledVector(t.lane, -cap(q.dot(t.lane) / Math.max(0.00001, t.lane.lengthSq()))).length();
  }
  emit(t, p, dir, u, k, power, width, connected) {
    if (this.boost) {
      // A short moving current on the heavy returns. Leave every air gap
      // and fork attached to its real place on the recorded cutting plane.
      const phase = cap((t.travel + 0.72) / (t.limit + 0.2));
      const hot = 1 - ease(Math.abs(u - (0.12 + 0.81 * phase)) / 0.316);
      width *= (1.23 + 0.22 * hot) * (k > 2 ? 1.13 : 1);
      power *= (1.12 + 0.47 * hot) * (k > 2 ? 1.21 : 1);
    }
    const clear = this.distance(t, p);
    if (clear < 0.161 || p.y < 0.019 || !Number.isFinite(clear)) return false;
    const visible = ease((clear - 0.16) / 0.094) * ease((p.y - 0.017) / 0.083);
    this.strand(p, dir, u, k, power * visible, width, connected);
    return true;
  }
  // Extend a taper from an actual break in direction. Lateral forks have no
  // free endpoints drifting in from other frames. Keep their tangential reach
  // within the parent island even as the base becomes partially visible.
  streamer(t, pts, j, key, hand, energy, width, size, split) {
    const a = pts[j],
      dir = this.perp;
    dir.subVectors(pts[j + 1].p, pts[j - 1].p).normalize();
    const b = this.twigs;
    const sweep = (h(key + 56) > 0.45 ? 1 : -1) * Math.min(a.pad * 0.67, size * (0.075 + 0.17 * h(key + 27)));
    const rise = hand * size * (0.194 + 0.21 * h(key + 2));
    const depth = size * (h(key + 32) > 0.54 ? 1 : -1) * (0.056 + 0.184 * h(key + 8));
    const kick = (h(key + 378) - 0.5) * 0.2 * size,
      fork = 3 + (h(key + 4) > 0.5 ? 1 : 0);
    const n = 8;
    b[0].copy(a.p);
    for (let i = 1; i <= n; i++) {
      const u = i / n,
        bend = Math.max(0, u - fork / n),
        wobble = size * (1 - (1 - u) ** 3);
      b[i]
        .copy(a.p)
        .addScaledVector(a.face, u * rise + wobble * (0.083 * value(3 * u, key) + 0.035 * value(7.1 * u, key + 70)))
        .addScaledVector(a.normal, depth * (u - 1.23 * bend) + wobble * 0.09 * value(4.22 * u, key + 6))
        .addScaledVector(dir, sweep * u + kick * bend + wobble * 0.071 * value(5.42 * u, key + 20));
    }
    this.twig(t, b, n, a.u, 2.51, energy, width, key);
    if (split) {
      const w = this.wings;
      w[0].copy(b[fork]);
      for (let i = 1; i <= 5; i++) {
        const u = i * 0.2;
        w[i]
          .copy(w[0])
          .addScaledVector(a.face, 0.38 * rise * u + size * 0.041 * value(4.3 * u, key + 42))
          .addScaledVector(a.normal, 0.58 * depth * u + size * 0.047 * value(3.21 * u, key + 54))
          .addScaledVector(dir, -sweep * 0.66 * u + size * 0.042 * value(2.81 * u, key + 67));
      }
      this.twig(t, w, 5, a.u, 3, energy * 0.52, width * 0.69, key + 773);
    }
  }
  twig(t, pts, n, u, layer, energy, width, key) {
    let link = false;
    for (let i = 0; i <= n; i++) {
      const f = i / n,
        fade = (1 - f) ** 0.79;
      const dir = this.tangent.subVectors(pts[Math.min(n, i + 1)], pts[Math.max(0, i - 1)]).normalize();
      // Do not stack a second white bead on the trunk where the fork starts.
      const strength = (i ? 0.77 + 0.28 * h(key + i * 13) : 0.4) * fade;
      link = this.emit(t, pts[i], dir, u, layer, energy * strength, width * (0.275 + 0.535 * fade), link);
    }
  }

  draw(t, p, s) {
    this.boost = ['HH', 'CC', 'RH'].includes(t.token);
    this.uniforms.weight.value = t.poke ? 2 : this.boost ? 1 : 0;
    if (t.poke) return this.thrust(t, p, s);

    const q = t.ring[0],
      fit = profile;
    if (!q || t.count < 2 || q.speed < 0.053) return;
    const top = q.d,
      tip = top - 0.284,
      tail = t.ring[t.count - 1].d;
    const budget = t.cut[4] * 1.033;
    const first = Math.max(tail, top - budget),
      span = tip - first;
    if (span < 0.085) return;
    const clock = Math.max(0, t.travel),
      wind = t.limit - clock;
    const power =
      (0.43 + 0.57 * ease((clock + 0.55) / 1.23)) *
      (0.08 + 0.92 * ease((wind + 0.16) / 1.62)) *
      (0.86 + 0.14 * cap(q.speed / 0.69)) *
      (t.charged ? 1.13 : t.token === 'HH' ? 1.08 : 1);
    const envelope = fit.amp * power,
      thick = fit.px * (t.charged ? 1.14 : t.token === 'HH' ? 1.08 : 1);
    const ui = this.uniforms,
      scale = ui.uRes.value;
    for (const key of ['first', 'last']) {
      const pp = ui[key].value.copy(key === 'first' ? t.base : t.head).project(p.game.camera);
      pp.set((pp.x + 1) * 0.5 * scale.x, (pp.y + 1) * 0.5 * scale.y, 0);
    }

    this.i = this.o = 0;
    let breaks = 0,
      forks = 0,
      longest = 0;
    // Keep the same broken reach through a cut. Subdivide from a
    // stable origin in the measured history, even when the tip changes speed.
    const pulse = t.noise + 2 * 13127 + t.flashKey;
    const size = t.token === 'Roll' ? 0.78 : 1;
    const pitch = 1.563 * size;
    const ranges = (s.spans = []);
    for (let g = Math.max(0, Math.floor(first / pitch) - 1); g * pitch < tip + 0.08; g++) {
      const bias = pulse + g * 619;
      const start = 0.099 + pitch * g + size * (g ? 0.135 * (h(bias + 77) - 0.5) : 0.038 * h(bias + 26));
      const length = 1.007 * size * (0.903 + 0.14 * h(bias + 21));
      const low = Math.max(first, start),
        high = Math.min(tip, start + length),
        len = high - low;
      if (len < 0.094) continue;
      const key = bias + 2 * 6037;
      const phase = clock / (fit.period * (0.79 + 0.42 * h(key + 815))) + h(key + 609);
      const beat = Math.floor(phase),
        age = phase - beat;
      const seed = key + beat * 7919;
      const points = this.channels,
        count = Math.max(5, Math.ceil(len * 23));

      const burst = 0.72 + 0.438 * (1 - ease(age));
      const tailPower = 0.64 + 0.36 * ease((start + length - first) / 0.86);
      const strength = envelope * burst * tailPower * (0.94 + 0.11 * h(bias + 31)) * ease(len / 0.272);
      const side = h(key + 279) > 0.5 ? 1 : -1;
      const swing = (h(seed + 17) - 0.5) * 0.158;
      const r = ease(len / 0.32);
      const snap = 0.24 + 0.49 * h(key + 401);
      for (let j = 0; j <= count; j++) {
        const a = points[j];
        const x = low + (len * (j + (j && j < count ? (h(key + 3 * j) - 0.5) * 0.49 : 0))) / count;
        const f = (x - start) / length;
        a.u = (x - first) / span;
        a.pad = Math.min(x - start, start + length - x);
        path(a.p, 'tip', x, t);
        a.face.subVectors(a.p, path(this.hilt, 'base', x, t)).normalize();
        const near = path(this.tilt, 'tip', Math.max(tail, x - 0.029), t);
        this.up.subVectors(path(this.temp, 'tip', Math.min(top, x + 0.029), t), near).normalize();
        a.normal.crossVectors(this.up, a.face).normalize();
        // Coarse bends stay in the ionized path. Smaller steps only shift
        // on an electrical beat. Each leader has one sharp, irregular dogleg.
        const bend = Math.max(0, 1 - Math.abs(f - snap) * 5.91);
        const rise = side * fit.turn * (f - 0.5 + 0.392 * bend);
        const tooth = value(4.21 * f, key) + 0.626 * value(9.32 * f, key + 182) + 0.425 * value(19.9 * f, seed + 13);
        const lift = value(3.73 * f, key + 56) + 0.57 * value(10.11 * f, seed + 65);
        const jag = (h(seed + Math.round(f * 27) * 167) - 0.5) * 0.029;
        a.p
          .addScaledVector(a.face, -0.061 + r * (fit.tooth * tooth + rise + jag))
          .addScaledVector(a.normal, r * (lift * fit.z + side * 0.072 + swing));
      }
      const begin = this.o;
      let live = false;
      const flashAt = 0.09 + 0.83 * age;
      for (let j = 0; j <= count; j++) {
        const center = points[j],
          f = j / count;
        const dir = this.tangent.subVectors(points[Math.min(j + 1, count)].p, points[Math.max(0, j - 1)].p).normalize();
        const fade = ease(f / 0.142) * ease((1 - f) / 0.15);
        const flash = Math.max(0, 1 - 5.8 * Math.abs(f - flashAt));
        const charge = (0.855 + 0.367 * h(seed + j * 5)) * (0.68 + 0.207 * fade + flash * 0.33);
        const width = thick * (0.47 + 0.536 * fade) * (0.91 + 0.163 * h(seed + j * 13));
        live = this.emit(t, center.p, dir, center.u, 2, strength * charge * fade, width, live);
      }
      if (this.o === begin) continue;
      ranges.push([low, high]);
      breaks++;
      longest = Math.max(longest, len / budget);
      const forkSeed = seed;
      const n = len < 0.39 || h(forkSeed + 64) < 0.16 ? 1 : 2;
      for (let j = 0; j < n; j++) {
        const at = Math.round(count * (0.219 + 0.215 * h(forkSeed + 49 + j) + 0.345 * j));
        let best = -1,
          cut = at;
        for (let k = Math.max(1, at - 1); k <= Math.min(count - 1, at + 1); k++) {
          const bend =
            1 -
            this.up
              .subVectors(points[k].p, points[k - 1].p)
              .normalize()
              .dot(this.tilt.subVectors(points[k + 1].p, points[k].p).normalize());
          if (bend > best) {
            best = bend;
            cut = k;
          }
        }
        const fseed = forkSeed + 293 + j * 2539;
        const hot = j === 0 && len > 0.5 && h(fseed + 95) < 0.79;
        const arc = 0.89 + 0.244 * h(seed + 51 + j);
        this.streamer(
          t,
          points,
          cut,
          fseed,
          (j ? 1 : -1) * (h(forkSeed + 551) > 0.5 ? 1 : -1),
          strength * fit.branch * arc,
          thick,
          fit.reach * ease(len / 0.55),
          hot
        );
        forks++;
      }
    }

    this.upload(t, s, span, breaks, forks, longest);
  }
  // Use a fixed forward axis with independent bends in two transverse dimensions.
  thrust(t, p, s) {
    this.boost = false;

    const q = t.ring[0];
    if (!t.aligned || !q || t.count < 2 || q.speed < 0.053) return;
    const top = q.d,
      first = Math.max(0, top - t.cut[4] * 0.923),
      last = top - 0.128,
      span = last - first;
    if (span < 0.36) return;
    const charged = t.charged,
      clock = Math.max(0, t.travel);
    const key = t.noise + t.flashKey + 61553,
      hand = h(key + 51) < 0.45 ? 1 : -1;
    const strength =
      (0.7 + 0.3 * ease((clock + 0.31) / 1.26)) *
      (0.13 + 0.87 * ease((t.limit - clock + 0.23) / 1.85)) *
      (0.84 + 0.16 * cap(q.speed / 0.46)) *
      (charged ? 2.54 : 2.23);
    const width = charged ? 3.99 : 3.64;
    const ui = this.uniforms,
      scale = ui.uRes.value;
    for (const key of ['first', 'last']) {
      const pp = ui[key].value.copy(key === 'first' ? t.base : t.head).project(p.game.camera);
      pp.set((pp.x + 1) * 0.5 * scale.x, (pp.y + 1) * 0.5 * scale.y, 0);
    }

    this.i = this.o = 0;
    // 'plane' is now a fixed one-sided boundary. The channel bends both
    // across it and in depth, without rotating a frame around the blade.
    const right = this.across.crossVectors(axisUp, t.line).normalize();
    const up = this.height.crossVectors(t.line, right).normalize();
    const plane = this.normalBolt
      .copy(right)
      .multiplyScalar(0.742 * hand)
      .addScaledVector(up, 0.6704)
      .normalize();
    const across = this.inPlane.crossVectors(t.line, plane).normalize();
    const rail = this.offset.copy(t.start).addScaledVector(plane, 0.304);
    const ranges = (s.spans = []);
    let forks = 0,
      longest = 0;
    // Index by distance from the original seated point. A dark gap stays
    // dark across successive frames, including under stop and re-strikes.
    for (let id = 0; id < 8; id++) {
      const tag = key + id * 733;
      const start = 0.041 + id * 1.123 + (id ? 0.123 * value(id, key + 3) : 0.018 * h(tag + 215));
      if (start >= last) break;
      const end = start + 0.584 + 0.15 * h(tag + 129);
      const low = Math.max(first, start),
        high = Math.min(end, last),
        length = high - low;
      if (length < 0.135) continue;
      const phase = clock / (1.56 * (0.88 + 0.24 * h(tag + 66))) + h(tag + 803);
      const seed = tag + Math.floor(phase) * 5171,
        age = phase % 1;
      const edge = ease(length / 0.39);
      const fresh = ease((end - first) / 0.64);
      const pulse = 0.72 + 0.44 * (1 - ease(age / 0.68)) + 0.16 * (1 - ease(Math.abs(age - 0.79) / 0.17));
      const power = strength * pulse * (0.57 + 0.43 * fresh) * edge;
      const r = this.rod;
      const n = Math.min(21, Math.max(6, Math.ceil(length * 21)));
      // Give the two non-collinear changes of direction their own stations.
      // A short lightning step in one projection can still turn in the other.
      const side = h(tag + 311) < 0.5 ? -1 : 1;
      const depth = h(tag + 17) < 0.5 ? 1 : -1;
      const a = 0.25 + 0.13 * h(tag + 21),
        b = 0.59 + 0.13 * h(tag + 81);
      const flip = h(tag + 93) > 0.5;
      const pulseAt = (x, c, r, l) => cap((x - c + r) / r) - cap((x - c) / l);
      let live = false;
      for (let j = 0; j <= n; j++) {
        const f = (j + (j === 0 || j === n ? 0 : 0.49 * value(j, tag + 113))) / n;
        const x = low + length * f;
        const u = flip ? 1 - f : f;
        const strike = pulseAt(u, a, 0.24, 0.128);
        const kick = pulseAt(u, b, 0.14, 0.238);
        const ring = pulseAt(u, 0.5 * (a + b), 0.105, 0.115);
        const fade = ease(length / 0.405);
        const rough = 0.069;
        const w =
          fade *
            (side * (0.175 * strike - 0.083 * kick - 0.022) +
              0.07 * value(u * 3.6, tag + 73) +
              rough * value(u * 12, seed + 298)) +
          0.061 * value(0, tag + 65);
        const d =
          fade *
          (depth * (0.107 * kick - 0.081 * ring + 0.061 * strike - 0.019) +
            0.036 * value(3.1 * u, tag + 31) +
            rough * 0.73 * value(u * 11, seed + 133));
        const v = Math.min(0.198, Math.max(-0.198, w));
        r[j]
          .copy(rail)
          .addScaledVector(t.line, x)
          .addScaledVector(across, v)
          .addScaledVector(plane, Math.min(0.107, Math.max(-0.099, d)));
      }
      const offset = this.o,
        baseIndex = this.i;
      for (let j = 0; j <= n; j++) {
        const u = j / n,
          fade = ease(u / 0.19) * ease((1 - u) / 0.19);
        const dir = this.tangent.subVectors(r[Math.min(n, j + 1)], r[Math.max(0, j - 1)]).normalize();
        const flash = 1 - ease(Math.abs(u - (0.18 + 0.68 * age)) / 0.25);
        const drive = (0.85 + 0.3 * h(seed + 173 * j) + 0.29 * flash) * fade;
        const w = width * (0.41 + 0.59 * fade) * (0.921 + 0.144 * h(seed + 639 * j));
        live = this.emit(t, r[j], dir, (low + length * u - first) / span, 2, power * drive, w, live);
      }
      if (this.o === offset) {
        this.i = baseIndex;
        continue;
      }
      ranges.push([low, high]);
      longest = Math.max(longest, length / span);
      if (length < 0.31) continue;
      // Find an actual bend and split there. Every end, including the fine
      // secondary fork, is clamped longitudinally inside this lit interval.
      const count = 1 + (length > 0.515 && h(seed + 708) > 0.36 ? 1 : 0);
      for (let b = 0; b < count; b++) {
        const originSeed = seed + 603 * b;
        const lead = count === 1 ? 0.24 + 0.47 * h(originSeed + 133) : 0.22 + 0.4 * b + 0.126 * h(originSeed + 911);
        const a = Math.round(lead * n);
        let best = -1,
          at = a;
        for (let j = Math.max(2, a - 1); j <= Math.min(n - 2, a + 1); j++) {
          if (this.distance(t, r[j]) < 0.188) continue;
          const change =
            1 -
            this.up
              .subVectors(r[j], r[j - 1])
              .normalize()
              .dot(this.tilt.subVectors(r[j + 1], r[j]).normalize());
          if (change > best) {
            best = change;
            at = j;
          }
        }
        if (best < 0) continue;
        const z = originSeed + 743;
        const root = r[at],
          f = at / n,
          sgn = (b ? 1 : -1) * side;
        const turn = h(z + 67) > 0.24 ? 1 : -1;
        const reach = sgn * (0.146 + 0.14 * h(z + 39) + 0.051) * ease(length / 0.5);
        const along = turn * (0.13 + 0.215 * h(z + 507));
        const dx = this.temp.subVectors(root, t.start).dot(t.line);
        const originD = this.temp.dot(plane);
        const lift = (originD > 0.334 ? -0.116 : 0.183) * (0.71 + 0.48 * h(z + 751));
        const shoot = (point, x, y, d) =>
          point
            .copy(root)
            .addScaledVector(t.line, Math.min(high - 0.012 - dx, Math.max(low + 0.012 - dx, x)))
            .addScaledVector(across, y)
            .addScaledVector(plane, Math.max(0.181 - originD, Math.min(0.553 - originD, d)));
        const twigs = this.twigs,
          wings = this.wings;
        const split = 3 + (h(z + 16) > 0.38 ? 1 : 0);
        twigs[0].copy(root);
        for (let j = 1; j <= 8; j++) {
          const k = j / 8,
            fl = ease(3 * k),
            elbow = Math.max(0, k - split / 8);
          shoot(
            twigs[j],
            along * (k - 0.69 * elbow) + fl * 0.068 * value(4.56 * k, z),
            reach * (k + 0.24 * elbow) + fl * (0.08 * value(4.56 * k, z + 16) + 0.042 * value(7.33 * k, seed + 91)),
            lift * (k + 0.39 * pulseAt(k, 0.47, 0.22, 0.13)) + fl * 0.072 * value(k * 5.7, z + 399)
          );
        }
        const gain = power * 1.28;
        this.twig(t, twigs, 8, f, 2.5, gain, width, z);
        if (b === 0) {
          wings[0].copy(twigs[split]);
          const u = this.temp.subVectors(wings[0], root).dot(t.line),
            v = this.temp.dot(across),
            d = this.temp.dot(plane);
          for (let j = 1; j <= 5; j++) {
            const k = j / 5;
            shoot(
              wings[j],
              u - 0.55 * k * along + 0.052 * value(k * 3, z + 811),
              v + 0.38 * reach * k + 0.056 * value(3.44 * k, z + 949),
              d - k * lift * 0.86 + 0.066 * value(4.15 * k, z + 62)
            );
          }
          this.twig(t, wings, 5, f, 3, gain * 0.67, width * 0.772, z + 41);
        }
        forks++;
      }
    }
    this.upload(t, s, span, ranges.length, forks, longest);
  }
  upload(t, s, span, breaks, forks, longest) {
    if (!this.o) return;
    const attr = this.geo.attributes;
    for (const b of [...Object.values(attr), this.geo.index]) {
      b.clearUpdateRanges();
      b.addUpdateRange(0, b === this.geo.index ? this.o : this.i * b.itemSize);
      b.needsUpdate = true;
    }
    this.geo.setDrawRange(0, this.o);
    s.bands = this.o / 6;
    s.surface = this.i;
    s.reach = span;
    s.leaders = breaks;
    s.forks = forks;
    s.longest = longest;
    for (let j = 0; j < this.i; j += 2) {
      const w = this.pt.fromArray(attr.position.array, j * 3);
      s.gap = Math.min(s.gap, this.distance(t, w));
      s.energy += attr.brush.getW(j);
    }
    this.mesh.visible = true;
    this.pool.mesh.parent?.add(this.mesh);
  }
}
