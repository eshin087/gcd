// contactFilm.mjs's half in the page: one move against a hero who is hit, guards, parries, rolls or is not there, played once
// per look of the switch from the same start and the same random numbers, and the two of them drawn as bare bodies.
import { createViews, viewFor, leanOf } from './geometry.js';

const g = window.__game, T = g.THREE, DT = 1 / 60, PI = Math.PI;
/** Where the camera stands: [yaw off the way from him to the hero, pitch]. */
const VIEWS = { side: [-PI / 2, 0], left: [PI / 2, 0], top: [0, PI / 2 - 0.02], cam: [0, 0.95], front: [0, 0], fr: [-PI / 4, 0.2], fl: [PI / 4, 0.2], back: [PI, 0] };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
let setLook = null, onFrame = null, lit = false;

function seed(s) {
  Math.random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const tick = (n = 1) => {
  for (let i = 0; i < n; i++) {
    g.flow.resume?.();
    window.__tick(DT, 1);
  }
};

/** (the pose the picture is drawn with: read as the pipeline starts on it) */
function hook() {
  const pl = g.pipeline, render = pl.render, zoom = pl.updateZoomArt;
  if (pl.__contact) return;
  pl.__contact = true;
  let seen = false;
  pl.updateZoomArt = function (...a) {
    if (!seen) (seen = true), onFrame?.();
    return zoom.apply(this, a);
  };
  pl.render = function (...a) {
    seen = false;
    if (lit) {
      const u = pl.finalMat?.uniforms?.uHurt;
      if (u) u.value = 0;
      return render.apply(this, a);
    }
    onFrame?.();
    return undefined;
  };
}

export async function open() {
  ({ setLook } = await import('/src/entities/enemies/duelist/lookSwitch.js'));
  hook();
  g.player.debug.god = true;
  g.player.debug.noRiposte = true;
  return true;
}

const busy = (d) => d.mode !== 'foot' || !!d.brain.act;
const free = () => { g.input.releaseVirtual?.(); };

function home(dist) {
  const d = g.dragon, p = g.player;
  d.debug.setAI(false);
  free();
  for (let i = 0; i < 300 && busy(d); i++) tick();
  d.posture = 0; // (what the last take's parries left on him would end this one's move)
  for (let i = 0; i < 50; i++) {
    d.position.x = 0;
    d.position.z = -dist / 2;
    d.yaw = 0;
    p.debug.teleport(0, dist / 2);
    p.yaw = PI;
    p.debug.heal?.();
    tick();
  }
  g.cameraRig?.snap?.(p.position);
}

function setPhase(n) {
  const d = g.dragon;
  if (n <= 1 || d.phase === n) return;
  if (d.debug.setForm) d.debug.setForm(n);
  else {
    d.enterPhase(n);
    d.phase = n;
  }
  tick(40);
}

export async function take(o) {
  const d = g.dragon, p = g.player, K = d.kit, mv = K.MOVES[o.name];
  if (!mv) throw new Error('no move ' + o.name);
  const band = mv.band ?? [0, 4], dist = o.hero === 'none' ? 14 : o.dist ?? clamp((band[0] + Math.min(band[1], 8)) / 2, 2, 6);
  const [tw, th] = o.tile ?? [170, 170], half = o.half ?? 1.25 * (d.drawScale ?? 1), before = o.before ?? 8, after = o.after ?? 9, every = o.every ?? 1;
  setPhase(o.phase ?? 1);
  const boss = createViews(g, { width: tw, height: th, ghost: !!o.ghost, soles: false }), hero = createViews(g, { width: 8, height: 8, actor: p, soles: false });
  // (the hero is one colour, his blade another, so that the two are told apart)
  const green = new T.MeshStandardMaterial({ color: 0x4fae74, side: T.DoubleSide, roughness: 0.85, flatShading: true }), pale = new T.MeshStandardMaterial({ color: 0xc8ffd9, side: T.DoubleSide, roughness: 0.6 });
  boss.scene.add(hero.body);
  const heroOn = (o.hero ?? 'hit') !== 'none';
  const runs = [];
  let err = null, say = [];
  const log = [];
  try {
    for (const look of o.looks) {
      setLook('anatomy', look);
      home(dist);
      // (what the body just put on him loads by itself, a model's own clips, is there a moment later)
      await new Promise((r) => setTimeout(r, 250));
      home(dist);
      seed(91);
      const R = { look, shots: new Map(), blows: [] };
      runs.push(R);
      let n = 0, told = '';
      const hit = d.hitPlayer;
      d.hitPlayer = function (...a) {
        const r = hit.apply(this, a);
        told = r;
        return r;
      };
      onFrame = () => {
        try {
          if (!R.want) return;
          boss.collect();
          if (heroOn) {
            hero.collect();
            for (const m of hero.body.children) if (m.material !== hero.low) m.material = m.material === hero.mats.weapon || m.material === pale ? pale : green;
          } else hero.body.clear();
          const dx = p.position.x - d.position.x, dz = p.position.z - d.position.z, a = heroOn ? Math.atan2(dx, dz) : d.yaw, l = Math.min(1.1, Math.hypot(dx, dz) / 2);
          const s = { n, t: d.brain.act?.t ?? -1, shown: d.drawn?.on && look !== '0' ? d.drawn.shown : d.pilot.animT, clip: d.brain.clipT, told, freeze: g.dt < DT * 0.5, tiles: {} };
          const lean = leanOf(d);
          for (const v of o.views) {
            if (!VIEWS[v]) continue;
            const [y, pi] = VIEWS[v];
            const cv = boss.draw(viewFor({ center: [d.position.x + Math.sin(a) * l, pi > 1 ? 0 : (o.mid ?? 1.0 * (d.drawScale ?? 1)) + d.position.y * 0.8, d.position.z + Math.cos(a) * l], yaw: a + y, pitch: pi, half, aspect: tw / th, lean }));
            const c = new OffscreenCanvas(tw, th);
            c.getContext('2d').drawImage(cv, 0, 0);
            s.tiles[v] = c;
          }
          s.at = [d.position.x + Math.sin(a) * l, 1.0, d.position.z + Math.cos(a) * l];
          R.shots.set(n, s);
        } catch (e) {
          err ??= e;
        }
      };
      lit = !!o.ascii;
      if (d.debug.trigger(o.name) === false || !d.brain.act) throw new Error('refused');
      const A = d.brain.act, done = new Set(), told0 = [];
      // (a move that a parry ends goes on a while: he is thrown back out of it)
      for (let past = 0; n < 900 && (d.brain.act === A || (told0.length && past++ < after)); n++) {
        const act = A;
        p.debug.heal?.();
        if (p.guard !== undefined) p.guard = p.maxGuard ?? p.guard;
        // (he looks at him, whatever the camera does)
        g.mouseGround?.set?.(d.position.x, 0, d.position.z);
        if (o.hero === 'none') p.debug.teleport(0, dist / 2);
        const b = act.beats.find((x) => !x.feint && x.impact > act.t && !done.has(x) && x.def.zone);
        if (o.hero === 'guard') g.input.setVirtual('@block', true);
        else if (o.hero === 'parry') {
          if (b && b.impact - act.t <= 0.1) done.add(b), g.input.setVirtual('@block', true);
          else g.input.setVirtual('@block', false);
        } else if (o.hero === 'dodge') {
          if (b && b.impact - act.t <= 0.28) {
            done.add(b);
            g.input.setVirtualAxis(done.size & 1 ? 1 : -1, 0);
            g.input.setVirtual('@dodge', true);
          } else g.input.setVirtual('@dodge', false);
        }
        // is this one of the frames asked for?
        const near = act.beats.some((x) => !x.feint && x.def.zone && (o.blow === undefined || x.index === o.blow) && x.impact - act.t <= before * DT + 1e-6 && (told0[x.index] === undefined ? act.t - x.impact <= after * DT : n - told0[x.index] <= after));
        R.want = (o.from === undefined && o.to === undefined ? near : n >= (o.from ?? 0) && n <= (o.to ?? 1e9)) && n % every === 0;
        told = '';
        const st = act.striking;
        tick();
        const k = (act.striking ?? st)?.index, q = d.drawn?.clock;
        if (o.trace && look !== '0' && q) log.push(`${look} f${n} t ${act.t.toFixed(3)} clip ${d.brain.clipT.toFixed(3)} shown ${q.s.toFixed(3)} to ${q.tc.toFixed(3)} from ${q.from.toFixed(3)} kind ${q.kind} ${told} · ` + Array.from({ length: q.n }, (_, i) => `${q.ts[i].toFixed(3)}:${q.gs[i].toFixed(2)}`).join(' '));
        for (const x of act.beats) if (x.impact <= act.t && told0[x.index] === undefined && (d.brain.act === A || told)) told0[x.index] = n, R.blows.push({ n, i: x.index, told, k });
        if (lit && R.want) {
          const s = R.shots.get(n);
          if (s) {
            const src = g.renderer.domElement, v = new T.Vector3(...s.at).project(g.camera), side = o.crop ?? 200;
            const cx = clamp((v.x * 0.5 + 0.5) * src.width, side / 2, src.width - side / 2), cy = clamp((0.5 - v.y * 0.5) * src.height, side / 2, src.height - side / 2);
            const c = new OffscreenCanvas(tw, th), x = c.getContext('2d');
            x.imageSmoothingEnabled = side > tw * 1.4;
            x.drawImage(src, cx - side / 2, cy - (side * th) / tw / 2, side, (side * th) / tw, 0, 0, tw, th);
            s.tiles.game = c;
          }
        }
      }
      d.hitPlayer = hit;
      delete d.hitPlayer;
      onFrame = null;
      free();
      say.push(`${look}: ${R.blows.map((b) => `#${b.i} f${b.n} ${b.told || '-'}`).join(' ')}`);
      if (err) throw err;
    }
  } finally {
    onFrame = null;
    lit = false;
    free();
    if (Object.hasOwn(d, 'hitPlayer')) delete d.hitPlayer;
    boss.scene.remove(hero.body);
    boss.dispose();
    hero.dispose();
    green.dispose();
    pale.dispose();
  }
  const files = await sheets(o, runs, [...o.views, ...(o.ascii ? ['game'] : [])], [tw, th]);
  return { files, say: say.join(' | ') + (log.length ? '\n' + log.join('\n') : '') };
}

async function sheets(o, runs, views, [tw, th]) {
  const cols = o.cols ?? 9, lab = 13, head = 18, ns = [...new Set(runs.flatMap((r) => [...r.shots.keys()]))].sort((a, b) => a - b);
  const rows = views.flatMap((v) => runs.map((r) => [v, r])), high = lab * runs.length + rows.length * th, per = Math.max(1, Math.floor(1900 / high)) * cols;
  const files = [], font = '10px monospace';
  for (let k = 0; k * per < ns.length; k++) {
    const part = ns.slice(k * per, (k + 1) * per), strips = Math.ceil(part.length / cols), c = document.createElement('canvas');
    c.width = cols * tw;
    c.height = head + strips * high;
    const x = c.getContext('2d');
    x.fillStyle = '#07090c';
    x.fillRect(0, 0, c.width, c.height);
    x.font = 'bold 12px monospace';
    x.fillStyle = '#fff';
    x.fillText(`${g.dragon.name ?? ''} · ${o.name} P${o.phase ?? 1} · hero: ${o.hero} · rows: ${rows.map(([v, r]) => `${v} ${r.look}`).join(', ')}${k ? ` · part ${k + 1}` : ''}`, 5, 13);
    part.forEach((n, i) => {
      const cx = (i % cols) * tw, cy = head + Math.floor(i / cols) * high;
      runs.forEach((r, j) => {
        const s = r.shots.get(n), hit = r.blows.some((b) => b.n === n && b.told);
        x.font = font;
        x.fillStyle = hit ? '#ff6a5a' : s?.freeze ? '#8fc4ff' : '#9aa3ad';
        if (s) x.fillText(`${r.look} f${n} ${s.t.toFixed(3)} at ${s.shown.toFixed(3)}${hit ? ' ' + s.told.toUpperCase() : s.freeze ? ' freeze' : ''}`, cx + 3, cy + 10 + j * lab);
      });
      rows.forEach(([v, r], j) => {
        const s = r.shots.get(n), t = s?.tiles[v];
        if (t) x.drawImage(t, cx, cy + lab * runs.length + j * th);
        x.strokeStyle = r.blows.some((b) => b.n === n && b.told) ? '#ff4b3a' : '#1f262e';
        x.strokeRect(cx + 0.5, cy + lab * runs.length + j * th + 0.5, tw - 1, th - 1);
      });
    });
    const file = `${o.out}${ns.length > per ? '-' + (k + 1) : ''}.jpg`;
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.86));
    await fetch(`/__moves/save?f=${encodeURIComponent(file)}`, { method: 'POST', body: blob });
    files.push(file);
  }
  return files;
}
