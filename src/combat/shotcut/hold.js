// How he holds a great beam, or the orb, off on his sword (duel.js): the game's own guard (refStance.js `refGuard`), and nothing else. Both hands on the grip by his right
// shoulder, his elbows bent and down, the blade rising across him to his left with its flat to the foe; only his weight is lower behind it and his back leg driven into
// the floor, for what leans on him. A cut tips the blade in that guard, up or down (his hands stay where they are), with a heave of his whole weight behind it and a step
// in. For the last of it he sinks into the same guard, and is pressed down in it. Poses as anim.js has them (channels
// `P`; body axes: x his left, y up, z ahead). They are written down as the beam needs them, by where the steel crosses it: the hands follow from that.
import { Euler, Quaternion, Vector3 } from 'three';
import { P, v3 } from '../../entities/player/anim.js';
import { DIM } from '../../entities/player/heroDims.js';

const F = DIM.ankle, RAD = Math.PI / 180;
/** `at`: [m to his left, up, ahead] where the steel crosses the beam; `on`: m up the steel from his right hand; `way`: [deg to his left of straight ahead, deg up] the
 *  point; `palm`: m up the steel that his left hand is at (0: on the grip); `hips` [m down, m ahead], `turn` [his hips, his chest], `bow` [his chest over his hips, his head], `tilt` his
 *  shoulders to a side; `el` which way his elbows go [right, left]; `feet` [right x, z, left x, z]; `toes`. */
const LEVEL = 1.33, HIGH = [[-1, -0.1, -0.2], [0.8, -0.6, 0.1]];
const base = { palm: 0, hips: [-0.16, 0.06], turn: [-0.25, 0.12], bow: [0.2, -0.16], tilt: 0, el: [[-0.6, -0.8, -0.15], [0.6, -0.8, -0.15]], feet: [-0.22, -0.4, 0.2, 0.34], toes: [-0.7, 0.12] };
const guard = { ...base, at: [0.27, LEVEL, 0.58], on: 0.57 };
/** One guard, the block's own (its blade: 82 deg round to his left, 32 up). The slant of the blade is all that changes from each to the next. */
export const HOLDS = [
  { ...guard, way: [82, 32] },
  { ...guard, way: [84, 11] },
  { ...guard, way: [79, 38] },
  { ...guard, way: [84, 14] },
  { ...guard, way: [80, 35] },
  { ...guard, way: [84, 9] },
];
/** ... sunk in it: what the last of it lands on; and pressed in against him. */
export const BRACE = { ...guard, way: [82, 26], hips: [-0.24, 0.1], bow: [0.28, -0.24] };
export const PRESSED = { ...BRACE, at: [0.27, LEVEL - 0.06, 0.42], way: [82, 30], hips: [-0.32, -0.1], bow: [0.04, 0], feet: [-0.24, -0.56, 0.22, 0.3] };
/** ... what a heavy comes from, over his right shoulder; and drawn down in the guard: a heavy that calls for the end of it. */
export const RAISED = { ...base, at: [-0.33, 1.72, 0.0], on: 0.46, way: [-150, 52], hips: [-0.12, -0.06], turn: [-0.35, -0.1], bow: [0.02, 0], el: HIGH, feet: [-0.22, -0.4, 0.2, 0.3] };
export const CALLED = { ...guard, way: [82, 20], hips: [-0.22, 0.02], bow: [0.26, -0.22] };

const e = new Euler(), qb = new Quaternion(), qp = new Quaternion(), qs = new Quaternion(), c = new Vector3(), g = new Vector3(), d = new Vector3(), n = new Vector3(), w = new Vector3();
const mix = (a, b, k) => a + (b - a) * k;
/** The pose of `A` on its way to `B`, `k` 0..1 of it; the blade goes round over the top. `o`: { shake [m, m], sink, heave (m ahead, all of him but
 *  his feet), step [right z, y, left z, y] }. */
export function clash(p, A, B, k, o) {
  const m = (f, i) => (i === undefined ? mix(A[f], B[f], k) : mix(A[f][i], B[f][i], k)), el = m('way', 1) + 0;
  p.fill(0);
  p[P.bodyY] = m('hips', 0) - (o?.sink ?? 0);
  const h = o?.heave ?? 0;
  p[P.bodyZ] = m('hips', 1) + h;
  p[P.pelvY] = m('turn', 0);
  p[P.spX] = m('bow', 0);
  p[P.spY] = m('turn', 1);
  p[P.spZ] = m('tilt');
  p[P.hdX] = m('bow', 1);
  p[P.hdY] = -(p[P.pelvY] + p[P.spY]);
  // the point: round from the one side to the other in the plane that stands across the beam
  const up = (H) => Math.atan2(Math.sin(H.way[1] * RAD), Math.cos(H.way[1] * RAD) * Math.sin(H.way[0] * RAD)), a = mix(up(A), up(B), k), out = mix(Math.cos(A.way[1] * RAD) * Math.cos(A.way[0] * RAD), Math.cos(B.way[1] * RAD) * Math.cos(B.way[0] * RAD), k), r = Math.sqrt(Math.max(0, 1 - out * out));
  d.set(r * Math.cos(a), r * Math.sin(a), out);
  g.set(m('at', 0), m('at', 1), m('at', 2) + h).addScaledVector(d, -m('on'));
  if (o?.shake) (g.x += o.shake[0]), (g.y += o.shake[1]);
  // (into his own frame: his waist, and from there his shoulder)
  e.set(p[P.pitch], p[P.yaw], p[P.roll]);
  qb.setFromEuler(e).invert();
  g.x -= p[P.bodyX];
  g.y -= DIM.pivot + p[P.bodyY];
  g.z -= p[P.bodyZ];
  g.applyQuaternion(qb);
  d.applyQuaternion(qb);
  qp.setFromEuler(e.set(p[P.pelvX], p[P.pelvY], p[P.pelvZ]));
  qs.setFromEuler(e.set(p[P.spX], p[P.spY], p[P.spZ]));
  const S = DIM.gripShoulder;
  c.set(DIM.chest[0] - S[0], DIM.chest[1] + S[1], DIM.chest[2] + S[2]).applyQuaternion(qs).add(w.fromArray(DIM.spine)).applyQuaternion(qp).add(w.fromArray(DIM.pelvis));
  v3(p, P.rH, g.x - c.x, g.y - c.y, g.z - c.z);
  v3(p, P.lH, g.x - c.x - 0.3, g.y - c.y, g.z - c.z);
  v3(p, P.swD, d.x, d.y, d.z);
  // (its flat to the beam)
  n.set(0, 0, 1).addScaledVector(d, -d.z).normalize();
  v3(p, P.swF, n.x, n.y, n.z);
  for (let i = 0; i < 3; i++) (p[P.rP + i] = mix(A.el[0][i], B.el[0][i], k)), (p[P.lP + i] = mix(A.el[1][i], B.el[1][i], k));
  p[P.twoHand] = 1;
  p[P.offAt] = m('palm');
  const s = o?.step;
  v3(p, P.rF, m('feet', 0), F + (s ? s[1] : 0), m('feet', 1) + (s ? s[0] : 0));
  v3(p, P.lF, m('feet', 2), F + (s ? s[3] : 0), m('feet', 3) + (s ? s[2] : 0));
  v3(p, P.rK, -0.45, 0, 1);
  v3(p, P.lK, 0.2, 0, 1);
  p[P.rFy] = m('toes', 0);
  p[P.lFy] = m('toes', 1);
  p[P.rFf] = p[P.lFf] = 1;
  p[P.footFlat] = 0.92;
  return p;
}

const STANDS = { raised: RAISED, called: CALLED, brace: BRACE };
const sat = (v) => Math.min(1, Math.max(0, v)), smooth = (u) => u * u * (3 - 2 * u), sway = (t, a, b) => 0.6 * Math.sin(a * t) + 0.4 * Math.sin(b * t + 1.3);

/** What he is posed by while a great one is on his sword (`D`, duel.js), and as he meets it: the pose key 'clash' (anim.js `recast`). A pure function of the attack's
 *  clock and the clash's. */
export class Hold {
  constructor(D) {
    this.D = D;
    this.A = this.B = HOLDS[0];
    this.atk = null;
    this.gone = null; // the swing that throws it back: from there on that is an attack as any other
    this.o = { shake: [0, 0], sink: 0, heave: 0, step: [0, 0, 0, 0] };
    this.pose = this.pose.bind(this);
  }

  /** The pose `key` that he is about to go into, if this has it: anim.js `play`. */
  takes(key, p) {
    const D = this.D, great = D.on && D.big;
    return (key === 'attack' && p.atk?.def?.clash && p.atk !== this.gone) || (great && (key === 'block' || key === 'loco')) ? 'clash' : key;
  }

  /** Held from now on, with nothing under way. */
  sets(at = 0) {
    this.A = this.B = HOLDS[at];
    this.atk = null;
  }

  pose(P0, anim) {
    const D = this.D, a = anim.player.atk, d = a?.def, o = this.o, s = anim.rig?.root?.scale?.z || 1;
    if (d?.clash && a !== this.atk) {
      const [from, to] = d.clash;
      this.atk = a;
      this.A = from === 'raised' ? RAISED : this.B;
      this.B = STANDS[to] ?? HOLDS[to];
    }
    let A = this.A, B = this.B, k = 1;
    o.heave = 0;
    if (D.on && D.phase === 'pile') {
      A = BRACE;
      B = PRESSED;
      k = 1 - (1 - D.piled) ** 2;
    } else if (d?.clash) {
      const w = d.windup, met = d.clash[0] === 'raised', t = a.pending ? 0 : a.t, T = met ? w : d.clash[1] === 'brace' ? 0.95 * w : 2 * w, u = sat(t / T);
      // (down into it, and stopped dead by it; or round in it, through the surge as it is half way round, a breath too far, and back)
      k = met ? u ** 1.7 : smooth(u) + (u < 1 || d.clash[1] === 'brace' ? 0 : 0.09 * Math.exp(-11 * (t - T)) * Math.sin(17 * (t - T)));
      // (and his weight goes through with it: back off it a little, and his hips and hands thrown into it together as it cuts)
      if (!met && d.clash[1] !== 'brace') o.heave = t < 0.55 * w ? -0.05 * smooth(sat(t / (0.55 * w))) : t < w ? mix(-0.05, 0.13, smooth((t - 0.55 * w) / (0.45 * w))) : 0.13 * Math.exp(-7 * (t - w));
    }
    const on = D.on && D.big ? 1 : 0, f = on * (D.phase === 'pile' ? D.piled : 0.35 + 0.8 * Math.max(0, D.surge) ** 3 + 0.9 * D.fill), c = D.t + D.rt;
    // (it leans on him, harder and harder till the cut; he shivers under that, and sinks behind the steel)
    o.shake[0] = 0.011 * f * sway(c, 61, 97);
    o.shake[1] = 0.009 * f * sway(c, 71, 113);
    o.sink = on * (0.05 * Math.max(0, D.surge) ** 3 + 0.04 * D.fill + 0.05 * Math.exp(-14 * Math.max(0, D.t - D.cutAt)));
    // his step up it: the foot in front goes first, and is down as the blade cuts; the other is drawn up after it
    const G = D.go, S = o.step;
    S[0] = S[1] = S[2] = S[3] = 0;
    if (on && G.m > 0 && G.el < 2 * G.T) {
      const v = G.el / G.T, gone = G.m * smooth(sat(v)), l = sat(v / 0.6), r = sat((v - 0.45) / 0.8);
      S[2] = (G.m * smooth(l) - gone) / s;
      S[3] = (0.13 * Math.min(1, G.m) * Math.sin(Math.PI * l)) / s;
      S[0] = (G.m * smooth(r) - gone) / s;
      S[1] = (0.1 * Math.min(1, G.m) * Math.sin(Math.PI * r)) / s;
    }
    return clash(P0, A, B, k, o);
  }
}
