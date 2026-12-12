// THE TRIPO HERO'S BODY SKINNED (`?tripoSkin=b`, ADR-tripo-body-skin): the body's rigid pieces lifted into one mesh the GPU
// bends (gear/tripoBodySkin.js). Built as the page builds it with the switch on, driven through the moves where seams opened
// (the stand, the guard, the heavy's charge and release, the light combo, the run, the roll), every other frame.
// The seam: points of two joints' pieces that meet at rest (within 4 mm; or the closest, within 1 cm, where none touch), and how far apart they come. Each point is placed
// twice per frame from the same joints: on its own joint alone (the rigid pieces, as without the skin) and with its
// weights (the shader's sum, three's skinning). A FAIL: a seam the skin should close opens (> 1.5 cm), or the measure no
// longer sees the seams it closes (the rigid pieces part by less than 5 cm: then it is measuring nothing).
//
// usage: node tests/integration/bodyskin.mjs <repoRoot> [--q=<extra query>]
const extraQ = process.argv.find((a) => a.startsWith('--q='))?.slice(4) ?? '';
globalThis.location = new URL('http://localhost/?tripoSkin=b' + (extraQ ? '&' + extraQ : ''));
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const ROOT = path.resolve(process.argv[2]);
console.warn = () => {};
const out = (...a) => process.stdout.write(a.join(' ') + '\n');
let fails = 0;
const assert = (c, m) => { if (!c) { fails++; out('FAIL', m); } else out('ok  ', m); };
const { makeHarness } = await import(pathToFileURL(path.join(ROOT, 'tests/integration/moveHarness.mjs')).href);
const H = await makeHarness(ROOT);
const G = H.build('ash');
const { game, input } = G;
const p = game.player, r = p.rig, d = game.dragon;
G.run(0.2); game.flow.debug.toState('boss'); d.debug.setAI?.(false); p.debug.god = true;
d.position.set(0, 0, -14); p.debug.teleport(0, 0); p.yaw = Math.PI;
const aim = () => { game.mouseGround.set(p.position.x, 0, p.position.z - 60); d.position.set(0, 0, -14); };
G.run(1.0, aim);
let skm = null; r.root.traverse((o) => { if (o.userData.bodySkin) skm = o; });
assert(!!skm, 'the body is one skinned mesh with ?tripoSkin=b');
if (!skm) process.exit(1);
const B = skm.userData.bodySkin, n = B.rest.length / 3, R = B.rest, OWN = B.own;
let badW = 0;
for (let i = 0; i < n; i++) { let t = 0; for (let k = 0; k < 4; k++) { const w = B.wts[i * 4 + k]; if (!(w >= 0)) badW++; t += w; } if (Math.abs(t - 1) > 1e-4) badW++; }
assert(badW === 0, `every point's four weights are finite and sum to 1 (${badW} bad)`);
let nSkinned = 0; r.root.traverse((o) => { if (o.isSkinnedMesh) nSkinned++; });
out(`skinned meshes ${nSkinned}, bone texture ${skm.skeleton.bones.length} bones`);
const S = new Float32Array(B.joints * 12), P = new Float32Array(n * 3);
const _ri = new H.THREE.Matrix4(), _m = new H.THREE.Matrix4();
const sk = { update() {
  r.root.updateMatrixWorld(true);
  _ri.copy(r.root.matrixWorld).invert();
  for (let j = 0; j < B.joints; j++) { const e = _m.multiplyMatrices(_ri, B.nodes[j].matrixWorld).multiply(B.binv[j]).elements, o = j * 12;
    S[o] = e[0]; S[o+1] = e[4]; S[o+2] = e[8]; S[o+3] = e[12]; S[o+4] = e[1]; S[o+5] = e[5]; S[o+6] = e[9]; S[o+7] = e[13]; S[o+8] = e[2]; S[o+9] = e[6]; S[o+10] = e[10]; S[o+11] = e[14]; }
  for (let i = 0; i < n; i++) { const x = R[i*3], y = R[i*3+1], z = R[i*3+2]; let px = 0, py = 0, pz = 0;
    for (let k = 0; k < 4; k++) { const w = B.wts[i*4+k]; if (!w) continue; const o = B.idx[i*4+k] * 12;
      px += w * (S[o]*x+S[o+1]*y+S[o+2]*z+S[o+3]); py += w * (S[o+4]*x+S[o+5]*y+S[o+6]*z+S[o+7]); pz += w * (S[o+8]*x+S[o+9]*y+S[o+10]*z+S[o+11]); }
    P[i*3] = px; P[i*3+1] = py; P[i*3+2] = pz; } } };
let tris = 0; r.root.traverse((o) => { if (o.isMesh && o.visible) tris += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; });
out(`query ${location.search}: ${B.verts} verts, ${B.pieces} pieces, ${B.mats} mats, ${B.joints} joints, visible tris ${Math.round(tris)}`);
// pairs: points of two different joints' pieces within 4 mm at rest (the seam), grouped by the joint pair
const cell = 0.01, grid = new Map(), key = (x, y, z) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`;
for (let i = 0; i < n; i++) { const k = key(R[i*3], R[i*3+1], R[i*3+2]); (grid.get(k) ?? grid.set(k, []).get(k)).push(i); }
// (each point paired with its nearest point of another joint's piece, if one lies within a cell: a seam's two edges, not
// the surface either side of it, which stretches round a bend without opening)
const pairs = [], seen = new Set();
for (let i = 0; i < n; i++) {
  const cx = Math.floor(R[i*3]/cell), cy = Math.floor(R[i*3+1]/cell), cz = Math.floor(R[i*3+2]/cell);
  let bj = -1, bd = cell;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
    for (const j of grid.get(`${cx+a},${cy+b},${cz+c}`) ?? []) {
      if (OWN[i] === OWN[j]) continue;
      const dd = Math.hypot(R[i*3]-R[j*3], R[i*3+1]-R[j*3+1], R[i*3+2]-R[j*3+2]);
      if (dd < bd) { bd = dd; bj = j; }
    }
  }
  if (bj < 0) continue;
  const k2 = i < bj ? `${i}_${bj}` : `${bj}_${i}`;
  if (seen.has(k2)) continue;
  seen.add(k2);
  pairs.push([i, bj, [B.names[OWN[i]], B.names[OWN[bj]]].sort().join('-'), bd]);
}
// (per pair of joints, the pairs that touch at rest (within 4 mm); where none do (the sword arm's elbow: its forearm piece
// sits 7 mm off), the 40 closest: a layer 1 cm in (the trousers' lining) is not the seam, and stretches round a bend)
{
  const by = new Map();
  for (const q of pairs) (by.get(q[2]) ?? by.set(q[2], []).get(q[2])).push(q);
  pairs.length = 0;
  for (const list of by.values()) {
    const touch = list.filter((q) => q[3] <= 0.004);
    pairs.push(...(touch.length ? touch : list.sort((a, b) => a[3] - b[3]).slice(0, 40)));
  }
}
const groups = [...new Set(pairs.map((q) => q[2]))].sort();
out(`seam pairs ${pairs.length} in ${groups.length} joint pairs`);
// per frame: rigid (each point on its own joint) and skinned (the buffer) separations
const rigid = (i, o) => { const s = OWN[i] * 12, x = R[i*3], y = R[i*3+1], z = R[i*3+2];
  o[0] = S[s]*x+S[s+1]*y+S[s+2]*z+S[s+3]; o[1] = S[s+4]*x+S[s+5]*y+S[s+6]*z+S[s+7]; o[2] = S[s+8]*x+S[s+9]*y+S[s+10]*z+S[s+11]; };
const a = [0,0,0], b = [0,0,0];
const M = {};
const sample = (move) => {
  sk.update();
  const m = M[move] ??= Object.fromEntries(groups.map((g) => [g, [0, 0]]));
  for (const [i, j, g, d0] of pairs) {
    rigid(i, a); rigid(j, b);
    const dr = Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]) - d0;
    const ds = Math.hypot(P[i*3]-P[j*3], P[i*3+1]-P[j*3+1], P[i*3+2]-P[j*3+2]) - d0;
    if (dr > m[g][0]) m[g][0] = dr; if (ds > m[g][1]) m[g][1] = ds;
  }
};
const over = (move, sec, drive) => { let f = 0; G.run(sec, () => { aim(); drive?.(f); if (f++ % 2 === 0) sample(move); }); };
const settle = () => { input.up(1); input.up(2); input.axis = { x: 0, y: 0 }; G.run(1.2, aim); };
over('stand', 0.5);
input.press(1); G.run(0.3, aim); over('guard', 0.5);
input.press(2); over('charge', 1.2); input.up(2); over('release', 0.8); settle();
{ let k = 0; over('combo', 3.0, () => { if (k++ % 24 === 0) input.click(0); }); } settle();
input.axis = { x: 0, y: 1 }; G.run(0.6, aim); over('run', 1.0); input.tap('Space'); over('roll', 0.8); settle();
// cost

const bends = { knee: /shin.-thigh/, ankle: /foot.-shin/, elbow: /fore.-upper/ };
out('worst seam opening (cm), rigid → skinned, per move:');
out('bend      ' + Object.keys(M).map((k) => k.padStart(13)).join(''));
for (const [bn, re] of Object.entries(bends)) {
  const gs = groups.filter((g) => re.test(g) && g.slice(-1) === g.split('-')[0].slice(-1)); // (one leg's, one arm's)
  let rig = 0, skn = 0;
  out(bn.padEnd(10) + Object.keys(M).map((mv) => { let x = 0, y = 0; for (const g of gs) { x = Math.max(x, M[mv][g][0]); y = Math.max(y, M[mv][g][1]); } rig = Math.max(rig, x); skn = Math.max(skn, y); return `${(x*100).toFixed(1)}→${(y*100).toFixed(1)}`.padStart(13); }).join(''));
  assert(gs.length > 0, `${bn}: the seam is found (${gs.join(' ')})`);
  assert(rig > 0.05, `${bn}: the rigid pieces part by ${(rig * 100).toFixed(1)} cm at worst (> 5: the measure sees the seam)`);
  // (1.5 cm: the sword arm's elbow, whose two pieces sit 7 mm apart at rest, opens 1.0 in the combo; rigid, 13.9)
  assert(skn <= 0.015, `${bn}: skinned, it opens ${(skn * 100).toFixed(1)} cm at worst (<= 1.5)`);
}
// a new loadout (the Lab, a look) builds the hero again: the old skinned body's buffers and its skeleton are freed
{
  const old = [], skels = new Set();
  let freed = 0, skFreed = 0;
  r.root.traverse((o) => { if (o.isSkinnedMesh) { old.push(o); o.geometry.addEventListener('dispose', () => freed++); skels.add(o.skeleton); } });
  for (const k of skels) { const d = k.dispose.bind(k); k.dispose = () => { skFreed++; d(); }; }
  p.setLoadout({ ...r.loadout });
  let now = 0;
  p.rig.root.traverse((o) => { if (o.isSkinnedMesh) now++; });
  assert(old.length > 0 && freed === old.length && skFreed === skels.size, `a new loadout frees the old body's ${old.length} skinned meshes (${freed}) and its skeleton (${skFreed} of ${skels.size})`);
  assert(now === old.length, `and builds its own skinned body (${now} meshes)`);
}
out(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
