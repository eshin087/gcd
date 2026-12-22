import { v3, ok, min, max, bone, empty, hypot, sat, validNumber } from './pen.js';

const parts = [
  'tip',
  'hand',
  'off',
  'foot',
  'other',
  'spine',
  'base',
  'head',
  'wing',
  'left',
  'rear',
  'inner',
  'second',
];
const frame = () => Object.fromEntries(parts.map(n => [n, v3()]));
const copy = (a, b) => {
  for (const k of parts) a[k].copy(b[k]);
  return a;
};
function solve(o, d, a) {
  const p = d.position,
    r = d.rig,
    pt = r?.pt;
  o.base.copy(p);
  o.rear.copy(d.phase === 3 && d._ptsOk && ok(d._backTip) ? d._backTip : p);
  o.inner.copy(d._tipOk && ok(d._hilt) ? d._hilt : p);
  o.second.copy(d._ptsOk && ok(d._offHilt) ? d._offHilt : p);
  if (pt?.mouth) {
    o.tip.copy(pt.mouth);
    if (r.tail?.p) {
      o.rear.copy(r.tail.p[r.tail.n]);
      o.inner.copy(r.tail.p[max(0, r.tail.n - 3)]);
    }
    o.head.copy(pt.head ?? pt.mouth);
    o.hand.copy(pt.arms?.[1]?.toe ?? pt.mouth);
    o.off.copy(pt.arms?.[0]?.toe ?? pt.mouth);
    o.foot.copy(pt.legs?.[1]?.toe ?? p);
    o.other.copy(pt.legs?.[0]?.toe ?? p);
    o.spine.copy(pt.chest ?? p);
    o.wing.copy(pt.wings?.[1]?.knuckles?.[1] ?? pt.wings?.[1]?.tip ?? o.hand);
    o.left.copy(pt.wings?.[0]?.knuckles?.[1] ?? pt.wings?.[0]?.tip ?? o.off);
    // A turning flight needs the leading tips, not merely the two wrists.
    // Reuse the two inactive anchors of these five moves. The tail and
    // both rear feet keep their normal samples on the ground.
    const key = a?.name;
    if (
      key === 'skyStrafe' ||
      key === 'hoverBarrage' ||
      key === 'skyHunt' ||
      key === 'skyFurnace' ||
      key === 'skyCataclysm'
    ) {
      o.inner.copy(pt.wings[0].tips[0]);
      o.second.copy(pt.wings[1].tips[0]);
    } else if (
      r.tail?.p &&
      (key === 'tail' ||
        key === 'tailLash' ||
        key === 'pivotLash' ||
        key === 'rearGuard' ||
        key === 'cinderRake' ||
        key === 'tailBat')
    ) {
      // Midpoint used for the actual body-turn reading (tailSweepHit).
      // Its travel is much shorter than the end's in a fast pivot.
      o.second.copy(r.tail.p[min(9, r.tail.n)]);
    }
  } else if (d.h?.P) {
    const h = d.h,
      m = h.P;
    o.hand.copy(m.fist?.[1] ?? p);
    o.off.copy(m.fist?.[0] ?? p);
    o.tip.copy(h.cannonVisual?.sleeve.visible ? h.cannonVisual.tip : o.hand);
    o.spine.copy(m.chest ?? p);
    o.head.copy(m.head ?? o.spine);
    o.rear.copy(m.heel?.[1] ?? m.foot?.[1] ?? p);
    o.foot.copy(m.foot?.[1] ?? p);
    o.other.copy(m.foot?.[0] ?? p);
    o.wing.copy(m.shoulder?.[1] ?? o.hand);
    o.left.copy(m.shoulder?.[0] ?? o.off);
    // These strikes have no hilts. Reuse the two free samples for the
    // moving contact patches, or for the two back-plate extensions.
    if (a?.name === 'salvo') {
      bone(o.inner, h.J?.bxL, p, 0.83);
      bone(o.second, h.J?.bxR, p, 0.83);
    } else if (a?.name === 'drift' || a?.name === 'wheelie' || a?.name === 'charge') {
      o.inner.copy(m.wheel?.[3] ?? o.other);
      o.second.copy(m.wheel?.[5] ?? o.foot);
      if (a.name === 'wheelie' && m.wheel?.length) {
        let at = null,
          best = -Infinity;
        for (const w of m.wheel)
          if (w.y < 1.4) {
            const score = (h.x - w.x) * Math.sin(h.yaw) + (h.z - w.z) * Math.cos(h.yaw) - 0.48 * w.y;
            if (score > best) {
              best = score;
              at = w;
            }
          }
        if (at) o.inner.copy(at);
      }
    }
  } else {
    const arms = r?.arms,
      legs = r?.legs;
    bone(o.spine, r?.chest, p);
    bone(o.head, r?.head, p);
    bone(o.hand, arms?.R?.fore, p, -0.27);
    bone(o.off, arms?.L?.fore, p, -0.27);
    bone(o.wing, arms?.R?.upper, p);
    bone(o.left, arms?.L?.upper, p);
    bone(o.foot, legs?.R?.foot, p);
    bone(o.other, legs?.L?.foot, p);
    o.tip.copy(d._tipOk && ok(d._tip) ? d._tip : o.hand);
    if (d._ptsOk && ok(d._hand)) {
      o.hand.copy(d._hand);
      if (ok(d._handL)) o.off.copy(d._handL);
      if (!d._tipOk) o.tip.copy(d._hand);
      if (d.phase === 2 && ok(d._offTip)) o.off.copy(d._offTip);
    }
  }
  for (const name of parts) if (!ok(o[name])) o[name].copy(p);
}
// Positions come from the current pose. The archive holds only solved points,
// never a mutable action object that another handler can reuse.
export class Course {
  constructor() {
    this.pose = frame();
    this.enter = frame();
    this.load = frame();
    this.pin = frame();
    this.past = Array.from({ length: 28 }, frame);
    this.clear();
  }
  clear() {
    this.act = null;
    this.n = 0;
    this.age = 0;
    this.i = -1;
    this.name = '';
    this.t = 0;
    this.cast = 0;
    this.lastBeat = -1;
    this.after = 10;
    this.trigger = false;
    this.part = null;
    this.fresh = false;
    this.linger = 0;
    this.exit = 5;
    this.hasPin = false;
    this.just = false;
    this.aborted = false;
  }
  before(s) {
    if (this.act && !this.aborted) {
      let last = this.past[0];
      if (!this.n || s.now - last.at >= 1 / 90) {
        this.n = min(this.n + 1, this.past.length);
        last = this.past[this.n - 1];
        for (let j = this.n - 1; j > 0; j--) this.past[j] = this.past[j - 1];
        this.past[0] = last;
      }
      copy(last, this.pose);
      last.at = s.now - s.dt;
      last.strike = this.i;
      last.move = this.name;
    }
  }
  update(s, d, a, name) {
    this.before(s);
    solve(this.pose, d, a);
    // The deployed blade extends far beyond the fist stored in _tip. Read
    // the same visible endpoint as the actor's own strike before sampling.
    if ((name === 'twoHands' || name === 'risePlant') && d._tipOk && d.tellPoint) {
      // The wrist offsets used for cloth are short of both fingertips.
      // Use exactly the two drawn limb ends that feed the paired glint.
      d.tellPoint('fistR', this.pose.hand);
      d.tellPoint('fistL', this.pose.off);
      if (!ok(this.pose.hand)) this.pose.hand.copy(this.pose.tip);
      if (!ok(this.pose.off)) this.pose.off.copy(this.pose.hand);
    }
    const striking =
      s.id === 'ring' &&
      d._ptsOk &&
      d._limbSeg &&
      (name === 'gates' ||
        name === 'goldenGates' ||
        name === 'hundred' ||
        name === 'meteorStep' ||
        name === 'tiger' ||
        name === 'ironMountain' ||
        name === 'piercingPalm' ||
        name === 'splitFist' ||
        name === 'stillWater' ||
        name === 'goldenMirror' ||
        name === 'thunderMirror' ||
        name === 'riposte' ||
        name === 'riposte2' ||
        name === 'riposte3' ||
        name === 'riposteKnee' ||
        name === 'riposteVanish' ||
        name === 'riposteBolt' ||
        name === 'snapJab' ||
        name === 'snapHook' ||
        name === 'streakFlurry' ||
        name === 'streakFlurry2' ||
        name === 'streakFlurry3' ||
        name === 'clipJab' ||
        name === 'clipHook' ||
        name === 'clipCross' ||
        name === 'clipSideKick' ||
        name === 'clipSpinKick');
    if (
      s.id === 'ring' &&
      d._ptsOk &&
      d.tellPoint &&
      (striking ||
        name === 'ascend2' ||
        name === 'ascend3' ||
        name === 'sunbreaker' ||
        name === 'auraBurst' ||
        name === 'blastDance' ||
        name === 'skyHammer' ||
        name === 'heavenEarth' ||
        name === 'thunderGates' ||
        name === 'vanishStep' ||
        name === 'stormWaltz' ||
        name === 'thousand' ||
        name === 'mirage' ||
        name === 'signStep' ||
        name === 'threeSigns' ||
        name === 'tileKick' ||
        name === 'stoneStorm' ||
        name === 'ringBreaker' ||
        name === 'risingTide' ||
        name === 'heavenTide' ||
        name === 'tideSweep' ||
        name === 'twinTide')
    ) {
      // Two handed charge, hammer and crossed fists use the visible ends
      // of each forearm. The knee and elbow keep their own drawn tips.
      d.tellPoint('fistR', this.pose.hand);
      d.tellPoint('fistL', this.pose.off);
    }
    if (s.id === 'city' && d._ptsOk && d.tellPoint && (name === 'riposte' || name === 'smile')) {
      d.tellPoint('fistR', this.pose.hand);
      d.tellPoint('fistL', this.pose.off);
    }
    if (name === 'sanctus' && d._ptsOk && d.tellPoint) {
      d.tellPoint('fistR', this.pose.tip);
      if (!ok(this.pose.tip)) this.pose.tip.copy(this.pose.hand);
    }
    this.d = d;
    this.just = false;
    this.fresh = false;
    this.prev = this.past[0];
    this.trigger = false;
    const gap = s.sig.displaced.latest();
    // The outward flight can exceed the teleport cutoff for several
    // consecutive 30 Hz samples. Only join contiguous poses on a single
    // run of the tower curve. A displacement always breaks the stroke.
    const stride =
      name === 'throughTower' && a && a === this.act ? max(7.6, (0.63 + min(s.dt, 0.062) * 147) ** 2) : 7.6;
    if (this.n && ((gap.live && gap.at === s.now) || this.pose.base.distanceToSquared(this.prev.base) > stride))
      this.n = 0;
    const prior = this.act;
    if (!a || !name) {
      this.act = null;
      this.aborted = d.mode === 'dead' || d.mode === 'stagger' || d.mode === 'break';
      if (this.aborted) this.n = 0;
      this.exit += s.dt;
      this.after += s.dt;
      this.age += s.dt;
      this.hot = false;
      this.form = false;
      this.open = 0;
      this.u = 1;
      return;
    }
    if (a !== prior || this.name !== name) {
      this.act = a;
      this.name = name;
      this.i = -1;
      this.lastBeat = -1;
      this.cast++;
      this.n = 0;
      this.age = 0;
      this.after = -1;
      this.exit = 0;
      this.newMove = true;
      this.fresh = true;
      this.hasPin = false;
      this.aborted = false;
      copy(this.enter, this.pose);
      this.yaw0 = d.yaw || 0;
    } else this.newMove = false;
    this.age += s.dt;
    this.exit = 0;
    this.phase = d.phase ?? 1;
    this.yaw = d.yaw || 0;
    this.t = validNumber(a.T) && a.list ? a.T : (a.t ?? this.age);
    this.charge = a.k ?? 0;
    this.stage = a.phase ?? a.stage ?? '';
    // Hauler's boxing cues are absolute clip times. Let a through-swing live for
    // 180 ms before beginning to draw the next load.
    const blows = d.h && a.def?.kind === 'melee' ? a.def.hits : null;
    const B = blows ?? a.beats ?? empty;
    let i = 0;
    for (let k = 1; k < B.length; k++) {
      if (this.t + 1e-5 < (blows ? blows[k - 1].at + 0.18 : (B[k].start ?? B[k].at ?? 0))) break;
      i = k;
    }
    if (!B.length) i = a.i ?? a.shot ?? 0;
    const beat = (this.beat = B[i] ?? null);
    const b = (this.b = beat?.def ?? beat ?? a.def ?? {});
    if ((name === 'benediction' || name === 'anathema') && d._ptsOk && d.tellPoint && b.part) {
      d.tellPoint(b.part, this.pose.tip);
      if (!ok(this.pose.tip)) this.pose.tip.copy(this.pose.hand);
    }
    // A quick change of limb can leave the actor's normal guard point
    // on the right fist during the last few samples of a kick. The
    // outgoing arc belongs to the beat that paid for it.
    if (striking && b.part && d._part !== b.part) d._limbSeg(b.part, this.pose.inner, this.pose.tip);
    this.last = B.length ? i === B.length - 1 : !a.list || i === a.list.length - 1;
    this.size = B.length || a.list?.length || 1;
    this.feint = !!(beat?.feint || b.feint);
    if (this.i !== i) {
      this.just = true;
      this.i = i;
      this.hasPin = false;
      copy(this.load, this.pose);
      this.yaw1 = this.yaw;
      this.origin = this.pose.base;
    }
    const start = blows
      ? i
        ? blows[i - 1].at + 0.18
        : 0
      : (beat?.start ?? beat?.at ?? (a.list ? this.t - (a.t || 0) : 0));
    let hit = blows ? beat.at : (beat?.impact ?? (beat?.impactIn != null ? start + beat.impactIn : NaN));
    if (!validNumber(hit))
      hit = a.list
        ? a.phase?.startsWith('active')
          ? start
          : start + a.dur
        : (a.hitAt ?? a.def?.windup ?? a.def?.cue ?? 0.38);
    if (!validNumber(hit)) hit = 0.38;
    this.lead = hit - start;
    this.u = sat((this.t - start) / max(0.001, this.lead));
    this.after = this.t - hit;
    this.open = this.after < 0 ? this.u : 0;
    this.form = !this.feint && this.after < 0;
    this.hot = !this.feint && this.after >= 0 && this.t <= (beat?.end ?? hit + 0.16);
    if (!this.hasPin && this.after >= 0 && !this.feint) {
      this.yaw2 = this.yaw;
      copy(this.pin, this.pose);
      this.hasPin = this.trigger = true;
      this.lastBeat = i;
    }
    this.part = b.part ?? b.shape ?? 'tip';
  }
  anchor(label = this.part, pose = this.pose) {
    switch (label) {
      case 'fistR':
      case 'handR':
      case 'palmR':
      case 'hand':
        return pose.hand;
      case 'fistL':
      case 'handL':
      case 'palmL':
      case 'off':
        return pose.off;
      case 'footL':
      case 'other':
        return pose.other;
      case 'footR':
      case 'foot':
        return pose.foot;
      case 'chest':
      case 'body':
      case 'spine':
        return pose.spine;
      case 'head':
        return pose.head;
      case 'heelR':
      case 'rear':
        return pose.rear;
      case 'inner':
        return pose.inner;
      case 'second':
        return pose.second;
      case 'wing':
        return pose.wing;
      case 'left':
        return pose.left;
      case 'feet':
      case 'base':
        return pose.base;
      default:
        return pose.tip;
    }
  }
}
