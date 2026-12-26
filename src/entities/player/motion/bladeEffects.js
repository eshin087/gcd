// The game updates the effects before the
// inspection camera and HeroPose run. Reproject the *drawing* in that final
// view. Never advance a clock, consume randomness or write a combat sample.
import { Matrix4, Vector3 } from 'three';
import { DIM } from '../model.js';
import { MYSTIC, SPELL, FLAME, GREEN, mysticMode } from '../swordMystic.js';
import { END, SWING, SLASH } from '../slashFx.js';
import { EDGE_GLINT } from '../fx.js';
import { gi } from '../../../render/glyphs.js';

const v = () => new Vector3();
const a = v(),
  b = v(),
  point = v(),
  dir = v(),
  side = v();
const bar = gi('|'),
  plus = gi('+'),
  dot = gi('•');
const blade = (p) => (p.rig.blade ?? p.rig.sword).matrixWorld;
const clamp = (n) => Math.max(0, Math.min(1, n));

// Distance from the centre of a snapped letter to the projected steel in
// hero cells. The native envelope occupies neighbouring cells, deliberately
// excluding the steel itself. The tongues above it can reach farther.
function extent(batch, n, view, matrix, stats, tongueAlpha) {
  const { camera, pipeline } = view;
  const w = pipeline.width / (pipeline.heroCell?.x || 4) / 2;
  const h = pipeline.height / (pipeline.heroCell?.y || 4) / 2;
  a.set(0, 0, DIM.forte).applyMatrix4(matrix).project(camera);
  b.set(0, 0, DIM.drawnTip).applyMatrix4(matrix).project(camera);
  const dx = (b.x - a.x) * w,
    dy = (b.y - a.y) * h,
    l2 = dx * dx + dy * dy || 1;
  let max = 0;
  for (let i = 0; i < n; ++i) {
    point.fromArray(batch.iPos.array, i * 3).project(camera);
    const x = Math.floor((1 + point.x) * w) + 0.5 - (1 + a.x) * w;
    const y = Math.floor((1 + point.y) * h) + 0.5 - (1 + a.y) * h;
    const t = clamp((x * dx + y * dy) / l2);
    const distance = Math.hypot(x - t * dx, y - t * dy);
    max = Math.max(max, distance);
    if (stats) {
      if (batch.iColor.array[i * 4 + 3] <= tongueAlpha) stats.tongues++;
      else {
        stats.coreMarks++;
        stats.coreCells = Math.max(stats.coreCells, distance);
      }
    }
  }
  return max;
}

class Flame {
  offsets = new Map();
  originalStats = {};
  show(game, p, source, stats) {
    const m = p.mystic,
      lb = m?.lb;
    if (
      !lb ||
      mysticMode() === '0' ||
      !p.alive ||
      !p.rig.loadout?.weapon ||
      p.object3d.visible === false ||
      p.state === 'dead' ||
      p.state === 'flurry' ||
      (p.state === 'plunge' && p.pl?.phase === 0)
    )
      return;
    // Capture hosts own a render callback, while the registered batch and
    // actual grid size belong to the game behind them.
    const pipeline = m.game.pipeline?.width ? m.game.pipeline : game.pipeline;
    if (!(pipeline?.width > 8 && pipeline.height > 8) || !game.camera) return;
    if (this.batch !== lb) {
      this.batch = lb;
      this.letters = Object.create(lb);
      this.letters.p = lb.p.slice();
      this.layer = Object.assign(Object.create(m), {
        lb: this.letters,
        onEmit: null,
        game: { camera: game.camera, pipeline },
      });
      this.attrs = [lb.iPos, lb.iData, lb.iColor];
      this.backup = this.attrs.map((attr) => attr.array.slice());
      this.offsets.clear();
    }
    const f = this.layer,
      out = this.letters;
    f.game.camera = game.camera;
    f.game.pipeline = pipeline;
    const draw = blade(p),
      e = game.camera.matrixWorld.elements;
    f._cx = e[8] * MYSTIC.lift;
    f._cy = e[9] * MYSTIC.lift;
    f._cz = e[10] * MYSTIC.lift;
    f.w = f.total = f.heat = out.n = 0;
    this.original = lb.n;
    for (let i = 0; i < 3; i++) this.backup[i].set(this.attrs[i].array);
    this.active = true;
    stats.beforeMarks = m.w || Math.max(0, lb.n - lb.np);
    const tier = Math.max(m.tier, Math.min(5, Math.round(SPELL.surge * m.surge)));
    // _flame cools each rising tongue by at least 1/(4*length)
    // and caps its starting heat at .30. Its alpha encodes that heat.
    // A rite can dim the underlying marks too, so report no inferred
    // core for that special effect.
    const length = FLAME.tongue[tier] + Math.round(SPELL.tongue * m.surge);
    const maxHeat = 0.3 * (1 - 0.25 / length);
    const alpha = GREEN.alpha[0] + (GREEN.alpha[1] - GREEN.alpha[0]) * clamp((maxHeat - 0.15) / 0.4);
    const old = this.originalStats;
    old.coreCells = old.coreMarks = old.tongues = 0;
    stats.beforeCells = extent(lb, stats.beforeMarks, f.game, draw, m.front < 0 ? old : null, alpha + 1e-6);
    stats.beforeCoreCells = old.coreCells;
    stats.beforeCoreMarks = old.coreMarks;
    const stow = clamp(p.anim.stow || 0);
    if (stow < 0.97) f._flame(draw.elements, tier, 1 - stow, !!p.anim.tripoClip?.sw?.carry);
    stats.marks = out.n;
    stats.maxCells = extent(out, out.n, f.game, draw, m.front < 0 ? stats : null, alpha + 1e-6);

    // LetterBatch.flow compacts its own store (20 floats per spawned
    // letter). Use a private copy at zero elapsed time. A released lick
    // inherits the displacement once, then rises freely in world space.
    out.p.set(lb.p);
    out.np = lb.np;
    const d = out.p,
      dt = m.t - this.time;
    if (!(dt >= 0 && dt <= 0.2)) this.offsets.clear();
    this.time = m.t;
    const inv = (this.inv ??= new Matrix4());
    inv.copy(source).invert();
    for (let i = 0; i < lb.np; i++) {
      const k = i * 20,
        age = d[k + 6],
        id = d[k + 7];
      let offset = this.offsets.get(id);
      // The rite and stow use their own independent world-space marks.
      if (!offset && dt !== 0 && d[k + 15] === Math.fround(0.8) && age <= (dt > 0 ? dt : 0.02) + 1e-5) {
        a.fromArray(d, k);
        b.set(m._cx, m._cy, m._cz);
        point.fromArray(d, k + 3).multiplyScalar(age);
        a.sub(point).sub(b);
        offset = a
          .clone()
          .applyMatrix4(inv)
          .applyMatrix4(draw)
          .sub(a)
          .add(point.set(f._cx, f._cy, f._cz))
          .sub(b);
        this.offsets.set(id, offset);
      }
      if (offset) {
        offset.seen = m.t;
        point.fromArray(d, k).add(offset).toArray(d, k);
      }
    }
    for (const [id, offset] of this.offsets) if (offset.seen !== m.t) this.offsets.delete(id);
    out.flow(0, m.t);
    stats.sparks = out.n - stats.marks;
    lb.n = out.n;
    lb.end();
  }
  restore() {
    if (!this.active) return;
    this.active = false;
    for (let i = 0; i < 3; i++) this.attrs[i].array.set(this.backup[i]);
    this.batch.n = this.original;
    this.batch.end();
  }
}

// SlashFx deliberately draws a straight, staggered line once the swing
// ends. Feed its own placement functions the visible path at the original
// decision tick. Intercept the private copy's draw and queue, never the
// player's: the existing reveal, kick, hit point and particle lifetimes win.
function segments(fx, first) {
  const list = first ? [first] : [],
    d = fx.pend;
  for (let i = 0; i < fx.np; i++) {
    const k = 13 * i;
    if (d[k + 10] === 0) list.push(d.slice(k, k + 6));
  }
  return list;
}

// The stroke is made by the game's line solver. A later screen-space
// clearance adjustment can move a low result below the floor. The pool
// has already clipped its original bars, so moving those bars verbatim
// would lose the opening half of a running streak. Place the entire mark
// at one safer depth at birth. Keeping one scale for both endpoints also
// keeps the reveal and the line's direction. Leave it in world space
// afterwards, including on a moving camera.
function clearFloor(origin, delta, camera, heavy) {
  const low = origin.y + Math.min(0, delta.y);
  const floor = SLASH.floor + (heavy ? SLASH.heavy.gap : 0);
  if (low >= floor - 1e-6) return;
  const rise = floor + 0.12 - low;
  if (camera?.isPerspectiveCamera) {
    const eye = v().setFromMatrixPosition(camera.matrixWorld);
    const dy = eye.y - low;
    if (dy > 2 * rise) {
      origin.lerp(eye, rise / dy);
      delta.multiplyScalar(1 - rise / dy);
      return;
    }
  } else if (camera?.isOrthographicCamera) {
    const back = v().setFromMatrixColumn(camera.matrixWorld, 2).normalize();
    if (back.y > 0.25) {
      origin.addScaledVector(back, rise / back.y);
      return;
    }
  }
  // Shallow inspection lenses can be level with the floor.
  origin.y += rise;
}

// Three of the new paths share the game's short straight flash with the
// original. Its last hilt angle no longer tells us which way it travelled.
// The native line solver has already removed root travel and facing changes
// from these samples. Use the part passing through the front, including the
// actual follow-through while the game waits for root motion to finish.
function paintedArc(h, origin, delta) {
  const cam = h.game.camera,
    p = h.p,
    yaw = p.yaw ?? 0;
  const x = Math.sin(yaw),
    z = Math.cos(yaw);
  const f = (i) => (h.buf[3 * i] - p.position.x) * x + (h.buf[3 * i + 2] - p.position.z) * z;
  let peak = 0;
  for (let j = 1; j < h.nb; j++) if (f(j) >= f(peak)) peak = j;
  const bound = Math.max(0.2 * (p.drawScale || 1), 0.41 * f(peak));
  let start = peak,
    end = peak;
  while (start > 0 && f(start - 1) >= bound) start--;
  while (end + 1 < h.nb && f(end + 1) >= bound) end++;
  if (start === end) return;
  const station = (i) =>
    v()
      .fromArray(h.base, 3 * i)
      .lerp(v().fromArray(h.buf, 3 * i), 0.85);
  const a = station(start),
    b = station(end);
  // The same screen plane construction as the native finisher. Keep
  // the short row's scale instead of creating an additional long stroke.
  const depth = a.clone().lerp(b, 0.5).project(cam).z;
  if (!(Math.abs(depth) < 1)) return;
  a.project(cam).setZ(depth).unproject(cam);
  b.project(cam).setZ(depth).unproject(cam);
  const sc = p.drawScale || 1,
    span = a.distanceTo(b);
  if (!(span > 0.12 * sc)) return;
  const length = Math.max(delta.length(), Math.min(span * 1.3, (h.look ? 2.7 : 1.6) * sc));
  delta.subVectors(b, a).setLength(length);
  origin.copy(a).lerp(b, 0.5).addScaledVector(delta, -0.5);
}

// Keep the hot core off the hood in highly foreshortened views. For a
// line that begins there, advance it slightly along its own trajectory.
// Otherwise keep the smallest possible offset in the camera plane.
function hoodRoom(h, origin, delta) {
  const cam = h.game.camera,
    head = h.p.rig?.head;
  if (!head || !cam) return;
  const depth = origin.clone().project(cam).z;
  if (!(Math.abs(depth) < 1)) return;
  const away = v().setFromMatrixPosition(head.matrixWorld).project(cam).setZ(depth).unproject(cam);
  const pad = 0.39 * (h.p.drawScale || 1);
  away.sub(origin);
  const t = clamp(away.dot(delta) / delta.lengthSq());
  away.addScaledVector(delta, -t);
  const radius = away.length();
  if (radius >= pad) return;
  if (t < 0.07 && radius > 0.08) {
    const push = t * delta.length() + Math.sqrt(Math.max(0, pad * pad - radius * radius));
    origin.addScaledVector(delta, push / delta.length());
  } else if (radius > 0.0001) origin.addScaledVector(away, 1 - pad / radius);
}

class Path {
  lines = [];
  begin(s) {
    const h = (this.history = Object.create(s));
    for (const name of ['base', 'buf', 'mid', 'root', 'yaw', 'spd', 'pend', 'T', 'H']) h[name] = s[name].slice();
    h.game = { camera: s.game.camera, time: s.game.time };
    h._draw = (...args) => {
      h.first = args;
    };
    h.rec = s.rec;
    h.nb = h.peak = h.np = 0;
    h.pi = -1;
    h.oldLines = s.lines;
  }
  sample(p, stats, motion) {
    const s = p.slashFx;
    if (!s?.rec) {
      this.history = null;
      return;
    }
    if (this.history?.rec !== s.rec) this.begin(s);
    const h = this.history,
      at = s.rec,
      d = at.def;
    if (h.done) {
      if (h.game.time === s.game.time) stats.line = h.line ?? null;
      return;
    }
    if (!s.nb || !h._blade()) return;
    const arc = s.kind === 2 && true && (motion.take === 'HH' || motion.take === 'RH' || motion.take === 'LLLL');
    if ((s.nb !== h.observed || (arc && s.st && at.t !== h.sampleTime)) && h.nb < h.spd.length) {
      h.sampleTime = at.t;
      h.observed = s.nb;
      const i = h.nb++,
        k = 3 * i;
      h.yaw[i] = p.yaw;
      p.position.toArray(h.root, k);
      for (let j = 0; j < 3; j++) {
        h.base[k + j] = h.H[j];
        h.buf[k + j] = h.T[j];
        h.mid[k + j] = h.H[j] + (h.T[j] - h.H[j]) * END.at;
      }
      if (i) {
        a.fromArray(h.buf, k).sub(p.position);
        b.fromArray(h.buf, k - 3).sub(point.fromArray(h.root, k - 3));
        h.spd[i] = a.distanceTo(b);
        if (at.t >= SWING.peakFrom * d.windup && h.spd[i] > h.peak) {
          h.pi = i;
          h.peak = h.spd[i];
        }
      } else h.spd[i] = 0;
    }
    if (s.st !== 2) return;
    h.done = true;
    if (h.nb < 2) return;
    h.game.time = s.game.time;
    h._finish(at, d, at.t, d.windup, d.active, h.nb - 1);
    const src = segments(s, s.lines > h.oldLines ? s.last : null);
    const dst = segments(h, h.first);
    for (let i = 0; i < Math.min(src.length, dst.length); i++) {
      // Read these plain rows by hand. Vector3.fromArray also reads matrix
      // columns, and once V8 has seen it take a plain array it re-types the
      // matrices too: every matrix product in the game then makes garbage.
      const row = src[i],
        moved = dst[i];
      const from = new Vector3(row[0], row[1], row[2]),
        to = new Vector3(moved[0], moved[1], moved[2]);
      const axis = new Vector3(row[3], row[4], row[5]).sub(from),
        next = new Vector3(moved[3], moved[4], moved[5]).sub(to);
      if (!(axis.lengthSq() > 1e-6 && next.lengthSq() > 1e-6)) continue;
      if (arc) paintedArc(h, to, next);
      if (s.kind === 2) hoodRoom(h, to, next);
      clearFloor(to, next, s.game.camera, s.look === 1);
      const line = { from, to, axis, next, ratio: next.length() / axis.length(), heavy: s.look === 1 };
      this.lines.unshift(line);
      if (this.lines.length > 16) this.lines.pop();
      h.line = stats.line = {
        from: from.toArray(),
        end: from.clone().add(axis).toArray(),
        revised: to.toArray(),
        revisedEnd: to.clone().add(next).toArray(),
        samples: h.nb,
      };
    }
  }
}

function spin(axis, camera) {
  const e = camera.matrixWorld.elements;
  const x = axis.x * e[0] + axis.y * e[1] + axis.z * e[2];
  const y = axis.x * e[4] + axis.y * e[5] + axis.z * e[6];
  return Math.atan2(y, x) - Math.PI / 2;
}

// GlyphParticles compacts its 26-float source records before rendering.
// Only touch the live GPU attributes. Require a stationary bar exactly
// on an original slash row, so independent hit and finish bursts survive.
function alignLine(row, point, camera) {
  a.subVectors(point, row.from);
  const t = a.dot(row.axis) / row.axis.lengthSq();
  if (!(t > 0 && t < 1)) return false;
  a.addScaledVector(row.axis, -t);
  const gap = a.length();
  if (gap > 0.0001 && !(row.heavy && Math.abs(gap - SLASH.heavy.gap) < 0.0001)) return false;
  point.copy(row.to).addScaledVector(row.next, t);
  if (gap > 0.0001) {
    side.setFromMatrixColumn(camera.matrixWorld, 2).cross(row.next).normalize();
    point.addScaledVector(side, a.dot(side) < 0 ? -gap : gap);
  }
  return true;
}

// StreakFx's slim, constant-size edge stroke is queued after the pool
// upload. Read it at emission so its anchor is known on the next draw.
function streakEdge(d, k) {
  return (
    d[k + 18] === bar &&
    d[k + 8] === d[k + 9] &&
    d[k + 16] === d[k + 17] &&
    d[k + 10] === d[k + 13] &&
    d[k + 11] === d[k + 14] &&
    d[k + 10] >= 0.54 &&
    d[k + 10] <= 0.86 &&
    Math.abs(d[k + 11] - (0.85 + ((d[k + 10] - 0.55) * 2) / 3)) < 1e-5 &&
    Math.abs(d[k + 12] - (1.25 + (d[k + 10] - 0.55) / 3)) < 1e-5
  );
}

// The charged pulse is placed at .95 of the simulation segment. Even
// before a pose change, that is well beyond the short visible model.
// Keep the original event, field, pool, size and lifetime. Map distances
// along the live sweep to equivalent fractions of the *drawn* length.
// No duplication of the emitter or of random choices.
const f32 = Math.fround,
  ring = gi('°');
const violet = [1.7, 0.5, 3.4].map(f32),
  violetEnd = [0.45, 0.08, 0.9].map(f32);
const cold = [0.7, 1.7, 3].map(f32),
  fade = [0.2, 0.5, 1.6].map(f32);
const cyan = [1.1, 2.1, 3.1].map(f32),
  white = [2.6, 3, 3.8].map(f32);
const facets = [3.4, 2.2, 4.6].map(f32);
const same = (a, k, b) => a[k] === b[0] && a[k + 1] === b[1] && a[k + 2] === b[2];
const drawnAt = (t) => DIM.bladeBase + clamp(t) * (DIM.drawnTip - DIM.bladeBase);
const residual = v(),
  swept = v(),
  backdrop = v(),
  lamp = v(),
  intended = v();
const sigil = gi('·');
const chargeStroke = new Set([gi('/'), gi('\\'), gi('^'), gi("'")]);
const gather = new Set([sigil, gi("'"), gi('.'), plus]);
function gemMark(raw, k, glyph, life) {
  if (glyph === plus)
    return life === f32(0.16) && raw[k + 20] === 3 && same(raw, k + 10, facets) && same(raw, k + 13, violet);
  if (glyph !== dot && glyph !== ring) return false;
  if (raw[k + 16] !== 0.5 || !same(raw, k + 10, violet) || !same(raw, k + 13, violetEnd)) return false;
  return glyph === dot ? raw[k + 17] === f32(0.15) && raw[k + 9] === f32(0.04) : life === f32(0.1) && !raw[k + 17];
}

// Preserve the release point of the loose sparks. While charging the
// moving target of a gathering mote follows its original axial station.
// After release its local correction freezes, so the existing drift plays
// out freely. The ready glyph itself stays seated on the moving mesh.
class ChargeDisplay {
  offsets = new Map();
  sourceLight = v();
  ready = v();
  reset() {
    this.offsets.clear();
    this.pulse = null;
  }
  begin(p, draw, cam) {
    this.held = p.state === 'charge';
    this.ready.set(0, 0, drawnAt(0.95)).applyMatrix4(draw);
    this.cam = cam;
    this.draw = draw;
    this.sweep = p.sweep;
  }
  project(raw, k, glyph, life, id, stamp, stats) {
    if (!same(raw, k + 13, cold) && !same(raw, k + 13, fade)) return false;
    const bright =
      glyph === plus &&
      life === f32(0.18) &&
      raw[k + 20] === 4 &&
      raw[k + 8] === 0.75 &&
      same(raw, k + 10, white) &&
      same(raw, k + 13, cold);
    const rim =
      glyph === ring &&
      life === f32(0.12) &&
      raw[k + 8] === f32(0.35) &&
      raw[k + 9] === f32(0.8) &&
      same(raw, k + 10, cold) &&
      same(raw, k + 13, fade);
    if (bright || rim) {
      stats.ready++;
      stats.readyShift = Math.max(stats.readyShift, this.ready.distanceTo(point));
      this.sourceLight.copy(point);
      this.pulse = this.ready;
      // The game draws glyphs with a soft depth fade near the surface.
      // Move along this exact view ray. Screen position stays unchanged.
      point.copy(this.ready);
      if (this.cam.isPerspectiveCamera) backdrop.subVectors(this.cam.position, point).normalize();
      else backdrop.setFromMatrixColumn(this.cam.matrixWorld, 2).normalize();
      point.addScaledVector(backdrop, 0.31);
      return true;
    }
    const bolt = raw[k + 23] === 0.5 && chargeStroke.has(glyph) && same(raw, k + 10, cyan) && same(raw, k + 13, cold);
    const mote = raw[k + 17] === f32(0.1) && gather.has(glyph) && same(raw, k + 10, cold) && same(raw, k + 13, fade);
    if (!bolt && !mote) return false;
    let link = this.offsets.get(id);
    const age = raw[k + 6];
    if (!link || age < link.age || life !== link.life) {
      // The same motes can be emitted by an unrelated, airborne move.
      // Only accept births during the player's actual charge.
      const sw = this.sweep;
      if (!this.held || !sw?.valid) return false;
      swept.subVectors(sw.b, sw.a);
      const l2 = swept.lengthSq();
      if (!(l2 > 0.01)) return false;
      // The particle integrator has already advanced this frame's age.
      intended.copy(point);
      if (mote) intended.addScaledVector(residual.fromArray(raw, k + 3), life - age);
      const fraction = clamp(residual.subVectors(intended, sw.a).dot(swept) / l2);
      const base = sw.a.clone().addScaledVector(swept, fraction);
      if (base.distanceToSquared(intended) > 0.16) return false;
      this.offsets.set(id, (link = { fraction, base, delta: v(), life }));
    }
    link.age = age;
    link.stamp = stamp;
    if (this.held) link.delta.set(0, 0, drawnAt(link.fraction)).applyMatrix4(this.draw).sub(link.base);
    point.add(link.delta);
    if (bolt) stats.bolts++;
    else stats.gather++;
    return true;
  }
  end(p, stamp, stats) {
    for (const [id, link] of this.offsets) if (link.stamp !== stamp) this.offsets.delete(id);
    if (!this.pulse) return;
    // Follow only the shader slot for this exact pulse. Preserve the
    // light pool's ranking, clock, live position and any unrelated lights.
    const lights = p.game.lights,
      U = lights?.U;
    if (!U?.uPLPos || !U.uPLRad || !U.uPLCol) return;
    const active = lights.lights.find(
      (l) =>
        l.life === 0.25 &&
        l.radius === 4 &&
        l.intensity === 2.2 &&
        l.color[0] === 0.5 &&
        l.color[1] === 0.75 &&
        l.color[2] === 1.4 &&
        lamp.set(l.x, l.y, l.z).distanceToSquared(this.sourceLight) < 1e-8
    );
    if (!active) {
      this.pulse = null;
      return;
    }
    for (let i = 0; i < lights.used; ++i) {
      const slot = U.uPLPos.value[i],
        rgb = U.uPLCol.value[i];
      if (
        U.uPLRad.value[i] !== 4 ||
        slot.distanceToSquared(this.sourceLight) > 1e-8 ||
        Math.abs(rgb.x - 0.5 * active.current) > 1e-5 ||
        Math.abs(rgb.z - 1.4 * active.current) > 1e-5
      )
        continue;
      this.original ??= v();
      this.original.copy(slot);
      this.slot = slot;
      slot.copy(this.pulse);
      stats.lamp++;
      break;
    }
  }
  restore() {
    if (this.slot) this.slot.copy(this.original);
    this.slot = null;
  }
}

class Strokes {
  charge = new ChargeDisplay();
  gemNoise = new Map();
  path = new Path();
  attached = new Map();
  show(p, source, stats, motion) {
    const pool = p.game.fx?.add,
      cam = p.game.camera;
    if (!pool?.data || !cam || pool.data.length !== pool.max * 26) return;
    this.path.sample(p, stats, motion);
    const count = pool.geometry.instanceCount;
    if (this.pool !== pool) {
      this.pool = pool;
      this.saved = new Float32Array(pool.max * 6);
    }
    const P = pool.iPos.array,
      D = pool.iData.array,
      raw = pool.data;
    const saved = this.saved;
    this.used = 0;
    const draw = blade(p),
      inv = (this.inv ??= new Matrix4());
    inv.copy(source).invert();
    dir.setFromMatrixColumn(draw, 2);
    const angle = spin(dir, cam);
    this.charge.begin(p, draw, cam);
    const stamp = (this.stamp = (this.stamp || 0) + 1);
    for (let i = 0; i < count; i++) {
      const k = i * 26,
        o = i * 3,
        j = i * 4;
      const glyph = raw[k + 18],
        life = raw[k + 7],
        seed = raw[k + 24];
      let rot = D[j + 2],
        stretch = D[j + 3];
      point.fromArray(P, o);
      // A finite lifetime, colour, and glyph distinguish the cold running
      // edge and the loose white star from contact sparks and flash bars.
      const edge =
        (glyph === bar || glyph === plus) &&
        life <= EDGE_GLINT.life[1] + 1e-5 &&
        raw[k + 13] === Math.fround(EDGE_GLINT.colorEnd[0]) &&
        raw[k + 15] === Math.fround(EDGE_GLINT.colorEnd[2]);
      const star =
        glyph === plus &&
        life === Math.fround(0.09) &&
        raw[k + 16] === Math.fround(0.95) &&
        Math.abs(raw[k + 9] - raw[k + 8] * 0.2) < 1e-6;
      const sparkle =
        glyph === plus && life === Math.fround(0.2) && raw[k + 16] === Math.fround(0.85) && raw[k + 20] === 3;
      const gem =
        glyph === dot &&
        life === Math.fround(0.06) &&
        raw[k + 10] === Math.fround(0.6) &&
        raw[k + 11] === Math.fround(0.15) &&
        raw[k + 12] === Math.fround(1.4);
      const streak = streakEdge(raw, k);
      const fitted =
        glyph === bar &&
        life <= f32(EDGE_GLINT.flash.life) &&
        raw[k + 25] === f32(EDGE_GLINT.flash.stretch) &&
        raw[k + 10] === 3 &&
        raw[k + 11] === 3.5 &&
        raw[k + 12] === f32(4.3) &&
        raw[k + 13] === f32(0.14) &&
        raw[k + 14] === f32(0.1) &&
        raw[k + 15] === f32(0.8);
      if (this.charge.project(raw, k, glyph, life, seed, stamp, stats)) {
        // Mapped on this draw only. The ordinary save and restore below
        // also covers the charge pair, which has two different lifetimes.
      } else if (gem || gemMark(raw, k, glyph, life)) {
        if (!gem && glyph === dot) {
          // Keep each tiny violet mote's own noise and vertical drift
          // relative to the actual gem, not the old hilt velocity.
          const age = raw[k + 6];
          let mark = this.gemNoise.get(seed);
          if (!mark || age < mark.age) {
            const offset = point
              .clone()
              .addScaledVector(a.fromArray(raw, k + 3), -age)
              .sub(p._gem);
            offset.clampLength(0, 0.026);
            const rise = Math.min(0.15, Math.max(0, raw[k + 4] - (p.gemVel?.y || 0)));
            this.gemNoise.set(seed, (mark = { offset, rise }));
          }
          mark.age = age;
          mark.stamp = stamp;
          point.setFromMatrixPosition(p.rig.gem.matrixWorld).add(mark.offset);
          point.y += mark.rise * age;
        } else point.setFromMatrixPosition(p.rig.gem.matrixWorld);
        stats.glints++;
        stats.gems++;
      } else if (edge || fitted || star || sparkle || streak) {
        let local = this.attached.get(seed);
        if (!local) {
          local = point.clone();
          if (sparkle) local.addScaledVector(a.fromArray(raw, k + 3), -raw[k + 6]);
          local.applyMatrix4(inv);
          if (Math.abs(local.x) > 0.16 || Math.abs(local.y) > 0.16 || local.z < 0.09 || local.z > 1.6) continue;
          this.attached.set(seed, local);
        }
        local.stamp = stamp;
        point.copy(local).applyMatrix4(draw);
        if (streak) point.addScaledVector(side.setFromMatrixColumn(cam.matrixWorld, 2), 0.6);
        if (glyph === bar) rot = angle;
        stats.glints++;
      } else if (glyph === bar && stretch > 0 && raw[k + 3] === 0 && raw[k + 4] === 0 && raw[k + 5] === 0) {
        let line;
        for (const row of this.path.lines) {
          if (alignLine(row, point, cam)) {
            line = row;
            break;
          }
        }
        if (!line) continue;
        rot = spin(line.next, cam);
        stretch = Math.min(40, stretch * line.ratio);
        stats.minimumStroke = Math.min(stats.minimumStroke, point.y);
        stats.strokes++;
      } else continue;
      const slot = this.used;
      saved[slot] = i;
      saved[slot + 1] = P[o];
      saved[slot + 2] = P[o + 1];
      saved[slot + 3] = P[o + 2];
      saved[slot + 4] = D[j + 2];
      saved[slot + 5] = D[j + 3];
      this.used += 6;
      point.toArray(P, o);
      D[j + 2] = rot;
      D[j + 3] = stretch;
    }
    for (let i = count; i < pool.count; i++) {
      const k = i * 26;
      if (!streakEdge(raw, k)) continue;
      const id = raw[k + 24];
      let local = this.attached.get(id);
      if (!local) {
        local = v().fromArray(raw, k);
        const m = p.mystic;
        if (m?._cz || m?._cx) side.set(m._cx, m._cy, m._cz).normalize();
        else side.setFromMatrixColumn(cam.matrixWorld, 2);
        local.addScaledVector(side, -0.6).applyMatrix4(inv);
        this.attached.set(id, local);
      }
      local.stamp = stamp;
    }
    this.charge.end(p, stamp, stats);
    for (const [id, x] of this.gemNoise) if (x.stamp !== stamp) this.gemNoise.delete(id);
    for (const [id, x] of this.attached) if (x.stamp !== stamp) this.attached.delete(id);
    if (this.used) pool.iPos.needsUpdate = pool.iData.needsUpdate = true;
  }
  restore() {
    this.charge.restore();
    if (!this.used) return;
    const P = this.pool.iPos.array,
      D = this.pool.iData.array,
      saved = this.saved;
    for (let k = 0; k < this.used; k += 6) {
      const i = saved[k],
        o = 3 * i,
        j = 4 * i;
      P[o] = saved[k + 1];
      P[o + 1] = saved[k + 2];
      P[o + 2] = saved[k + 3];
      D[j + 2] = saved[k + 4];
      D[j + 3] = saved[k + 5];
    }
    this.used = 0;
    this.pool.iPos.needsUpdate = this.pool.iData.needsUpdate = true;
  }
}

export class BladeEffects {
  source = new Matrix4();
  flame = new Flame();
  strokes = new Strokes();
  stats = {};
  reset(keepFlame = false) {
    if (!keepFlame) {
      this.flame.offsets.clear();
      this.flame.time = NaN;
    }
    this.strokes.path.history = null;
    this.strokes.path.lines.length = 0;
    this.strokes.attached.clear();
    this.strokes.gemNoise.clear();
    this.strokes.charge.reset();
  }
  read(p) {
    if (this.rig !== p.rig) {
      this.reset();
      this.rig = p.rig;
    }
    this.source.copy(blade(p));
    // An orbit camera reapplies the actor's horizontal camera lean after
    // simulation. Recover the earlier projection from the gem, which the
    // game's FX pass sampled at the same instant as the original marks.
    if (p._gem && p.rig.gem) {
      a.setFromMatrixPosition(p.rig.gem.matrixWorld);
      const y = a.y - p.position.y;
      if (Math.abs(y) > 0.04 && Math.abs(a.y - p._gem.y) < 0.0001) {
        const dx = (p._gem.x - a.x) / y,
          dz = (p._gem.z - a.z) / y;
        const e = this.source.elements;
        for (let k = 0; k < 16; k += 4) {
          const h = e[k + 1] - (k === 12 ? p.position.y : 0);
          e[k] += dx * h;
          e[k + 2] += dz * h;
        }
      }
    }
  }
  show(game, p, flameOnly = false) {
    const s = this.stats;
    s.marks = s.sparks = s.beforeMarks = s.beforeCells = s.maxCells = 0;
    s.glints = s.strokes = s.coreCells = s.coreMarks = s.tongues = 0;
    s.beforeCoreCells = s.beforeCoreMarks = 0;
    s.ready = s.readyShift = s.bolts = s.gather = s.lamp = s.gems = 0;
    s.line = null;
    s.minimumStroke = Infinity;
    a.set(0, 0, DIM.drawnTip).applyMatrix4(this.source);
    b.set(0, 0, DIM.drawnTip).applyMatrix4(blade(p));
    s.tipShift = a.distanceTo(b);
    const emitter = flameOnly && p.mystic?.emitter ? p.mystic.emitter : this.source;
    this.flame.show(game, p, emitter, s);
    if (!flameOnly) this.strokes.show(p, this.source, s, game.heroAction);
    return s;
  }
  restore() {
    try {
      this.strokes.restore();
    } finally {
      this.flame.restore();
    }
  }
}
