// Translate contact evidence to the actual floor of the game. Store a
// material point on the sole, not the ankle, so heel lift pivots around
// a planted toe. Discard incompatible marks on turns and long lunges.
import { Vector3, Quaternion } from 'three';
const v = () => new Vector3();
function fade(x) {
  x = Math.min(1, Math.max(0, x));
  return x * x * (3 - 2 * x);
}
function vertex(buffer, M) {
  const e = M.elements,
    out = v();
  let min = 1e3;
  for (let i = 0; i < buffer.length; i += 3) {
    const y = e[1] * buffer[i] + e[5] * buffer[i + 1] + e[9] * buffer[i + 2];
    if (y < min) {
      min = y;
      out.fromArray(buffer, i);
    }
  }
  return out;
}
// Carry the material contact forward from the last solved neutral pose.
// Starting a new move must not move the floor under an already planted boot.
export function fitStance(h, leg, buffer) {
  if (!buffer?.length) return {};
  const toe = leg.foot.solved,
    local = vertex(buffer, toe),
    sole = local.clone().applyMatrix4(toe);
  if (Math.abs(sole.y) > 0.023) return {};
  const point = sole.applyMatrix4(h.rig.root.matrixWorld);
  return { lock: { vertex: local, point }, last: point };
}
// Keep momentum continuous over the instant a planted vertex lets go.
// The incoming pose is local, while the floor and any platform travel
// belong in world space. Measure one constant point on the sole across
// both poses. A suddenly different lowest vertex is not a footstep.
export function carrySole(last, sole, matrix, point, floor, world, dt, amount = 1, flex = false) {
  const loc = vertex(sole, matrix),
    tip = loc.clone().applyMatrix4(matrix).sub(v().setFromMatrixPosition(matrix));
  const priorTip = last?.loc.clone().applyMatrix4(matrix).sub(v().setFromMatrixPosition(matrix));
  // Hit stop advances this clock by about three percent. Using a
  // minimum quarter tick here exhausted a full step during it.
  const n = Math.max(0.001, 60 * dt);
  let oldExtra = 0;
  if (last && amount > 0) {
    if (flex) {
      const follow = point.clone().sub(last.local).setY(0);
      const speed = follow.length() / n;
      const target = follow.clone().clampLength(0, 0.148 * n);
      const predicted = last.motion.clone().multiplyScalar(n);
      const change = target.sub(predicted);
      const ease = 0.042 * n * n;
      const size = change.length();
      if (size > ease) change.multiplyScalar(Math.min(1, ease / size + 0.11));
      const goal = predicted.add(change);
      if (speed > 0.096) goal.multiplyScalar(1 - 0.18 * fade((speed - 0.096) / 0.117));
      point.addScaledVector(goal.sub(follow), amount);
    } else {
      const jump = point.clone().sub(last.local).setY(0);
      const predicted = last.local.clone().addScaledVector(last.motion, n * 0.37);
      const d = point.clone().sub(predicted).setY(0);
      const k = fade((jump.length() / n - 0.043) / 0.12);
      const max = 0.101 * n;
      const next = predicted.add(d.clampLength(0, max)).setY(point.y);
      point.lerp(next, amount * k);
    }
    const pv = last.point;
    const here = point.clone().add(priorTip).applyMatrix4(world);
    const rate = here.sub(pv).setY(0).length() / n;
    oldExtra = Math.max(last.lift * Math.exp(-15 * dt), fade((rate - 0.031) / 0.081));
    // Moving over a new footprint is a swing, not a flat skid. Keep the
    // contact ankle height when the very same patch of sole stays put.
    point.y = Math.max(point.y, floor + 0.046 * amount * oldExtra);
  }
  const motion = last
    ? point
        .clone()
        .sub(last.local)
        .setY(0)
        .multiplyScalar(1 / n)
    : v();
  const shift = point.clone().add(tip).applyMatrix4(world);
  return { point: shift, loc, local: point.clone(), motion, lift: oldExtra };
}
// Clip clock. The shin can obscure
// the near toe for most of a hold. Reconcile the whole slow interval
// in ground space using the scanned sole, its rotation and the fitted
// travel. The planted pose minimizes changes to the knee plane, acceleration
// and slip. Deltas in 10 micrometre units, with the first sample index.
// Applied to the ankle before the fixed-length knee solve.
const studySteps = {
  HHL: [
    107,
    [
      [119, -11, -195],
      [312, -25, -532],
      [541, -62, -980],
      [775, -155, -1471],
      [987, -318, -1908],
      [1158, -526, -2192],
      [1278, -698, -2251],
      [1346, -795, -2083],
      [1384, -875, -1759],
      [1424, -1020, -1367],
      [1458, -830, -941],
      [1337, -930, -340],
      [1034, -1120, 290],
      [578, -1320, 838],
      [46, -1490, 1227],
      [-546, -1620, 1465],
      [-1138, -1950, 1543],
      [-1569, -1820, 1489],
      [-1932, -1900, 1316],
      [-2257, -1970, 1089],
      [-2525, -2030, 834],
      [-2728, -2100, 560],
      [-2864, -2170, 301],
      [-2935, -2230, 68],
      [-2932, -2280, -154],
      [-2873, -2310, -332],
      [-2717, -2520, -467],
      [-2487, -2300, -546],
      [-2165, -2240, -538],
      [-1761, -2140, -419],
      [-1277, -2020, -141],
      [-753, -1860, 268],
      [-294, -1323, 464],
      [69, -742, 460],
      [325, -180, 333],
      [477, 294, 155],
      [531, 626, -16],
      [501, 779, -138],
      [399, 741, -186],
      [251, 537, -154],
      [99, 246, -71],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [-139, 60, -232],
      [-418, 83, -645],
      [-835, 25, -1164],
      [-1365, -132, -1720],
      [-1987, -395, -2254],
      [-2664, -766, -2707],
      [-3359, -1234, -3021],
      [-4004, -1762, -3141],
      [-4518, -2274, -3023],
      [-4791, -2800, -2658],
      [-4736, -2710, -2128],
      [-4529, -2570, -1794],
      [-4179, -2390, -1607],
      [-3740, -2190, -1542],
      [-3256, -1980, -1600],
      [-2745, -1760, -1705],
      [-2229, -1560, -1860],
      [-1723, -1380, -2030],
      [-1235, -1230, -2183],
      [-790, -1120, -2270],
      [-401, -1040, -2307],
      [-79, -1000, -2251],
      [195, -990, -2121],
      [433, -1020, -1879],
      [611, -1060, -1563],
      [760, -1130, -1181],
      [849, -1210, -721],
      [898, -1310, -226],
      [919, -1400, 314],
      [894, -1480, 866],
      [824, -1550, 1407],
      [726, -1620, 1959],
      [610, -1660, 2489],
      [514, -1700, 2974],
      [446, -1710, 3513],
    ],
  ],
  CCL: [
    202,
    [
      [-33, 0, -5],
      [-95, 0, -15],
      [-185, 0, -28],
      [-300, 0, -42],
      [-436, 0, -56],
      [-592, 0, -71],
      [-760, 0, -81],
      [-929, 0, -88],
      [-1086, 0, -88],
      [-1202, 0, -80],
      [-1254, 0, -61],
      [-1297, 0, -6],
      [-1312, -40, 3],
      [-1298, -220, -18],
      [-1253, -540, -50],
      [-1183, -870, -100],
      [-1077, -1250, -186],
      [-932, -1610, -287],
      [-754, -1940, -393],
      [-543, -2200, -504],
      [-294, -2400, -581],
      [-31, -2530, -559],
      [258, -2600, -425],
      [553, -2610, -139],
      [821, -2560, 324],
      [1036, -1981, 567],
      [1169, -1357, 601],
      [1203, -765, 512],
      [1141, -281, 369],
      [1002, 74, 217],
      [809, 295, 87],
      [581, 373, -3],
      [342, 313, -38],
      [129, 158, -27],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [60, -28, -174],
      [167, -69, -496],
      [300, -123, -909],
      [439, -197, -1354],
      [563, -294, -1772],
      [649, -412, -2107],
      [669, -550, -2302],
      [602, -697, -2296],
      [428, -834, -2034],
      [129, -1070, -1476],
      [-276, -880, -654],
      [-652, -740, 108],
      [-966, -650, 754],
      [-1278, -610, 1320],
      [-1526, -600, 1781],
      [-1745, -620, 2161],
      [-1917, -650, 2446],
      [-2056, -700, 2710],
      [-2164, -750, 2939],
      [-2229, -800, 3121],
      [-2260, -830, 3299],
      [-2261, -860, 3466],
      [-2246, -880, 3645],
      [-2206, -890, 3807],
      [-2159, -900, 3959],
      [-2076, -910, 4095],
      [-2020, -910, 4234],
    ],
  ],
  CCR: [
    68,
    [
      [-16, 9, -436],
      [-54, 26, -1186],
      [-123, 4, -2100],
      [-222, -119, -3002],
      [-343, -400, -3725],
      [-464, -887, -4144],
      [-573, -1523, -4162],
      [-634, -2564, -3864],
      [-649, -3347, -3209],
      [-572, -4170, -2470],
      [-403, -3460, -1632],
      [-184, -2850, -553],
      [66, -2290, 560],
      [292, -1740, 1592],
      [486, -1210, 2473],
      [612, -720, 3171],
      [695, -330, 3701],
      [701, -70, 4091],
      [686, 0, 4383],
      [620, 0, 4553],
      [530, 0, 4605],
      [447, 0, 4540],
      [352, 0, 4414],
      [265, 0, 4075],
      [190, 0, 3578],
      [129, 0, 2997],
      [83, 0, 2391],
      [48, 0, 1801],
      [25, 0, 1257],
      [11, 0, 784],
      [3, 0, 404],
      [2, 1, 137],
    ],
  ],
  CR: [
    70,
    [
      [0, -3, -352],
      [6, 4, -912],
      [19, -12, -1542],
      [44, -83, -2113],
      [91, -180, -2500],
      [165, -661, -2732],
      [251, -1097, -2638],
      [355, -1964, -2338],
      [464, -2731, -1731],
      [580, -3370, -903],
      [700, -2860, 73],
      [807, -2370, 1022],
      [872, -1880, 1848],
      [894, -1370, 2552],
      [858, -890, 3132],
      [721, -480, 3509],
      [552, -150, 3738],
      [341, -20, 3842],
      [107, 0, 3845],
      [-147, 0, 3763],
      [-402, 0, 3602],
      [-646, 0, 3417],
      [-770, 0, 3095],
      [-786, 0, 2673],
      [-727, 0, 2206],
      [-622, 0, 1734],
      [-494, 0, 1289],
      [-360, 0, 888],
      [-232, 0, 547],
      [-124, 0, 279],
      [-43, 1, 94],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [-75, 62, -102],
      [-211, 37, -308],
      [-399, -24, -569],
      [-619, -121, -838],
      [-856, -256, -1071],
      [-1094, -436, -1222],
      [-1304, -657, -1244],
      [-1448, -899, -1101],
      [-1467, -1129, -768],
      [-1295, -1410, -247],
      [-903, -1310, 406],
      [-532, -1240, 967],
      [-177, -1170, 1363],
      [124, -1100, 1648],
      [393, -1030, 1837],
      [628, -940, 1931],
      [820, -850, 1968],
      [1002, -760, 1948],
      [1153, -660, 1907],
      [1269, -560, 1845],
      [1367, -480, 1793],
      [1428, -410, 1758],
      [1447, -360, 1736],
      [1457, -320, 1754],
      [1437, -300, 1792],
      [1390, -300, 1857],
      [1315, -263, 1837],
      [1225, -219, 1754],
      [1131, -169, 1633],
      [1038, -118, 1500],
    ],
  ],
};
export function solePlant(h, leg, cache, buffer, toe, shoe, floor, contact, weight, dt, flying, study, flex) {
  if (!buffer?.length || weight < 0.006) {
    cache.lock = null;
    cache.last = null;
    return;
  }
  const tumbling = h.graph.inversion;
  const ground = h.rig.root.matrixWorld;
  const inv = h.graph.inverse;
  const vertexLow = vertex(buffer, toe);
  const center = v().setFromMatrixPosition(toe);
  const shift = (b) => b.clone().applyMatrix4(toe).sub(center);
  const foot = shift(vertexLow);
  const guess = shoe.clone().add(foot).applyMatrix4(ground);
  const speed = cache.last ? Math.min(0.35, guess.distanceTo(cache.last) / Math.max(0.01, 60 * dt)) : 0;
  cache.last = guess;
  if (tumbling || flying > 0.32 || study) {
    cache.lock = null;
    cache.extra = 0;
  } else {
    const anchor = cache.lock;
    let grace = 0;
    if (anchor) {
      const pivot = shift(anchor.vertex),
        aim = anchor.point.clone().applyMatrix4(inv).sub(pivot).setY(floor);
      const error = aim.clone().sub(shoe).setY(0),
        drag = error.length();
      const edge = Math.abs(pivot.y + floor);
      const stress = fade((drag - 0.16) / 0.132);
      const hold = fade((contact - 0.16) / 0.5) * weight * (1 - 0.83 * stress);
      if (drag < 0.288 && edge < 0.09 && hold > 0.01) {
        shoe.addScaledVector(error, hold);
        grace = 1;
        if (edge > 0.016 || drag > 0.255)
          cache.lock = { vertex: vertexLow, point: shoe.clone().add(foot).applyMatrix4(ground) };
      } else cache.lock = null;
    }
    // Only take a new contact when the chosen sole is really near the
    // floor. The camera-facing shear is absent from these coordinates.
    if (!cache.lock && contact > 0.58 && shoe.y - floor < 0.044)
      cache.lock = { vertex: vertexLow, point: shoe.clone().add(foot).applyMatrix4(ground) };
    const trend = fade((speed - 0.043) / 0.108) * (1 - grace);
    cache.extra = Math.max((cache.extra || 0) * Math.exp(-dt * 17), trend);
  }
  // A foot traveling through the air can point down. Even if the raw toe
  // estimate overlaps the ground, the swing phase still has to clear it.
  if (!tumbling) {
    const off = 1 - fade((contact - 0.076) / 0.54);
    const rise = 0.057 * off * (0.78 + 0.22 * fade((speed - 0.01) / 0.07));
    const toeClear = 0.034 * (cache.extra || 0) * (1 - fade((contact - 0.28) / 0.57));
    shoe.y = Math.max(shoe.y, floor + Math.max(toeClear, rise) * weight);
    if (study) {
      const take = h.performance.game.offlineStudy;
      const fit = take && studySteps[take.name + (leg.left ? 'L' : 'R')];
      const d = fit && fit[1][take.index - fit[0]];
      if (d) {
        shoe.x += d[0] * 0.00001;
        shoe.y = Math.max(floor, shoe.y + d[1] * 0.00001);
        shoe.z += d[2] * 0.00001;
      }
    }
  }
  if (tumbling || study) cache.carry = null;
  else cache.carry = carrySole(cache.carry, buffer, toe, shoe, floor, ground, dt, weight, flex);
}
// The stock dash can cover more ground than a single filmed step.
// Give it a short airborne transfer only when the body actually moved,
// preserving a blocked lunge, the game's root, velocity and hit samples.
export function transfer(holder, p, c, dt, study) {
  const motion = holder.motion;
  const a = p.atk,
    ready = c?.stage === 'strike' && a && !a.pending && a.def;
  const changed = motion?.atk !== a;
  let amount = 0;
  if (motion && !changed && ready && !study && (ready.travel > 0 || p.state === 'heavy')) {
    const t = a.t * 60,
      d = p.position.distanceTo(motion.point) / Math.max(dt * 60, 0.06);
    const heavy = p.state === 'heavy',
      power = heavy ? 0.073 : 0.042;
    const front = heavy ? 2.5 : ready.name === 'sprintSlash' ? -1 : 15.5;
    const total = heavy ? 20.6 : ready.name === 'sprintSlash' ? 18 : 14;
    const u = (t - front) / total;
    const up = u > 0 && u < 1 ? 4 * u * (1 - u) : 0;
    const impulse = fade((d - 0.058) / 0.137);
    amount = power * up * Math.max(impulse, (motion.rel ?? 0) * Math.exp(-dt * 13));
    motion.rel = Math.max(impulse, (motion.rel || 0) * Math.exp(-dt * 13));
  }
  if (!motion || changed) holder.motion = { atk: a, point: p.position.clone(), rel: 0, value: 0 };
  const s = holder.motion;
  s.point.copy(p.position);
  s.value = amount > s.value ? Math.min(amount, s.value + dt * 1.53) : Math.max(amount, s.value - dt * 1.08);
  return s.value;
}

// Resolve the knee in the plane of the boot. A small angle at a nearly
// straight leg can send a measured knee to either side of the hip-ankle
// line. Use a cone around the boot, with room for the foot to be turned
// out. Signed travel around that axis keeps a pivot from going backwards.
export function fitKnee(axis, pole, across, old, dt, rolling) {
  const forward = axis.clone().cross(across);
  if (forward.lengthSq() < 0.04) return pole;
  forward.normalize();
  const twist = (a, b) => Math.atan2(a.clone().cross(b).dot(axis), a.dot(b));
  const cone = 0.61;
  const limit = (x) => Math.max(-cone, Math.min(cone, x));
  let phi = limit(twist(forward, pole));
  if (old) {
    const past = old.pole.clone().applyQuaternion(new Quaternion().setFromUnitVectors(old.line, axis));
    const angle = limit(twist(forward, past)),
      cap = dt * (rolling ? 28 : 14);
    phi = angle + Math.min(cap, Math.max(-cap, phi - angle));
  }
  return forward.applyAxisAngle(axis, phi);
}
