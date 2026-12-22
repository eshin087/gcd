import { AstraResonance } from '../astraResonance.js';
import { fixture as fixtures } from './fixtures.js';
import { heroKey, cutKey, artKey } from './steel.js';
import { stylesFor } from './profiles.js';

// Route a contact by its owner at emission time. A projectile can outlive
// the cast. The standing attack at draw time cannot identify that projectile.
function bindEvent(a, name, payload) {
  const d = a.game.dragon,
    p = a.game.player;
  if (name === 'player:hitDragon') {
    if (payload?.guarded) return p?.state === 'bounce' || p?.state === 'bounced' ? 'fx-bounce' : 'fx-guarded';
    if (d?.mode === 'dead' && p && !heroKey(p)) return 'fx-lastcut';
    return '@hero';
  }
  if (name === 'dragon:explosion' && payload?.inkMove) return payload.inkMove;
  if (name === 'dragon:attack' || name === 'dragon:spell') return payload?.name || '@boss';
  if (name === 'combat:tell' || name === 'combat:flash') return payload?.attack || '@boss';
  if (name === 'dragon:death') return 'bossDeath';
  if (name.startsWith('dragon:phase')) return name.slice(7);
  if (name === 'dragon:postureBreak') return 'fx-break';
  if (name === 'player:slam') return '@hero';
  if (name === 'world:impact') {
    const b = a.game.world?.destructibles?.list?.[payload?.id];
    const k = fixtures[b?.kind];
    if (k && (a.styles.routes[k] || payload.kind === 'topple' || (payload.kind === 'crash' && b.state === 2))) return k;
  }
  return '@boss';
}
function bindProfile(a, v, share) {
  const g = a.game,
    n = +v.slice(1);
  const shell = Object.create(g);
  const entry = { v, until: -1, live: false };
  const wake = () => {
    entry.until = a.clock + 4.5;
    entry.live = true;
  };
  entry.wake = wake;
  const bus = Object.create(g.events);
  Object.defineProperty(shell, 'events', { value: bus });
  Object.defineProperty(bus, 'on', {
    value: (name, f) =>
      g.events.on(name, e => {
        if (name === 'game:retry') {
          entry.until = -1;
          entry.live = false;
          f(e);
          return;
        }
        // The common flash attenuation also protects warnings from earlier
        // attacks. Never start a second profile's signature for the same beat.
        if (name === 'combat:flash' && entry.renderer) entry.renderer.quiet = 0.12;
        const k = bindEvent(a, name, e);
        if (a.which(k) !== v) return;
        wake();
        f(e);
      }),
  });
  const r = (entry.renderer = new AstraResonance(shell, a.reduced, n + 1));
  r.share = share;
  // Profile listeners were gated above. This guards the historical fallback
  // for silent casts, the moving rig and the independent projectile pools.
  const wrap = (method, resolve) => {
    const fn = r[method];
    if (!fn) return;
    r[method] = function (first) {
      const key = resolve(first);
      if (a.which(key) !== v) return;
      return fn.apply(this, arguments);
    };
  };
  wrap('cast', e => e?.name || '@boss');
  wrap('trail', s => s?.inkMove || s?.attack || (a.id === 'cinderwood' ? 'fireball' : '@boss'));

  wrap('gather', () => '@boss');
  return entry;
}

export function bindStyles(a) {
  const game = a.game,
    id = a.id,
    mix = stylesFor(id);
  const share = { heat: 0, bits: 0, early: 0 },
    entries = [],
    active = Object.create(null);
  a.styles = mix;
  function hero() {
    const p = game.player;
    if (!p) return '';
    if (p.flurry?.on) return artKey(p.flurry);
    if (p.state === 'iai') return 'gcd-draw';
    if (p.state === 'lock') return 'gcd-lock';
    if (p.state === 'mikiri') return 'gcd-mikiri';
    if (p.state === 'charge') return 'fx-fullCharge';
    return heroKey(p) || cutKey(p) || '';
  }
  function boss() {
    const d = game.dragon;
    if (d?.mode === 'dead') return 'bossDeath';
    return (d?.brain?.act ?? d?.brain?.action ?? d?.move)?.name || a.course.name || '';
  }
  function resolve(k, part) {
    let d = game.dragon,
      p = game.player;
    switch (k) {
      case '@hero':
        k = hero();
        break;
      case '@boss':
        k = boss();
        break;
      case '@parry':
        k = p?.state === 'mikiri' ? 'gcd-mikiri' : p?.deflect?.perfect ? 'gcd-perfectParry' : 'parry';
        break;
      case '@surface':
        // Reflect printStep's level-specific look before deciding which
        // visual to call. Gameplay ground classification stays native.
        k =
          'surface-' +
          (part === 'stone' && id === 'code' ? 'script' : part === 'stone' && id === 'city' ? 'wet' : part);
        break;
      case '@material':
        k = fixtures[part?.kind] || boss();
        break;
      case '@beam':
        k = d?.parts?.arsenal?.B?.a?.name || boss();
        break;
      case '@glare':
        k = d?.glare?.B?.attack || boss();
        break;
      case '@null':
        k = d?.parts?.spells?.lit?.last ? 'lastNull' : 'violetNull';
        break;
      case '@chain':
        k = 'prostration';
        break;
    }
    const root = mix.aliases[k] || k || '';

    // In live combat the waiting stance is a selectable look. As soon
    // as it catches a swing the counter owns the rest of this cast.
    if (root === 'ring-goldenMirror' || root === 'ring-thunderMirror' || root === 'city-smile') {
      const act = d?.brain?.act || a.course.act;
      if (act?.name === (k === '@boss' ? boss() : k) || mix.aliases[act?.name] === root) {
        const open = act?.beats?.[0];
        if (open && !open.caught) return root + '-wait';
      }
    }

    return root;
  }
  a.route = resolve;
  a.which = (k, b) => mix.routes[resolve(k, b)] || 'new';
  a.pass = (k, b) => {
    const v = a.which(k, b);
    if (v === 'new') return a;
    if (v === 'r0') return;
    const entry = active[v];
    entry.wake();
    return entry.renderer;
  };
  // Record the actual crossing once, even if the player chose an older
  // parry. The original contact still drives dust, guard clearance and
  // replies. The NEW spark itself stays gated by allows() in responses.
  a.observeGuard = p => {
    const renderer = a.pass('fx-guard');
    if (renderer !== a && id === 'ring' && boss() === 'rainingSuns' && a.which('fx-ascSuns') === 'new')
      a.mark('guard', p);
    renderer?.mark?.('guard', p);
  };
  a.observeParry = p => {
    a.mark('parry', p);
    const renderer = a.pass('@parry');
    if (renderer && renderer !== a) renderer.mark?.('parry', p);
  };
  a.allows = k => a.which(k) === 'new';
  a.responds = a.allows;

  // Leave a reserve for contact and warning particles in dense demolition.
  const keepForHits = id === 'veil' ? 512 : id === 'grove' ? 160 : 256;
  const nativeDust = {
    write(pool, p) {
      if (pool !== game.fx.alpha || pool.count < pool.max - keepForHits) pool.spawn(p);
    },
  };
  a.impactDust = b => (a.pass('@material', b) === a ? a.grit : nativeDust);
  const base = a.score,
    checked = (a.score = Object.create(null));
  for (const key of Object.keys(base)) {
    const f = base[key];
    checked[key] = (s, c, d, e) => {
      if (a.allows(key)) f(s, c, d, e);
    };
  }
  for (const v of mix.required) {
    const e = (active[v] = bindProfile(a, v, share));
    entries.push(e);
  }
  const next = a.update;
  a.update = dt => {
    next.call(a, dt);
    if (!(dt > 0) || !game.player || !game.dragon) return;
    const pen = a.pen;
    share.heat = pen.allow;
    share.bits = pen.loose;
    share.early = a.low ? 16 : 40;
    const main = a.which('@boss'),
      player = a.which('@hero');

    for (const entry of entries) {
      const r = entry.renderer;
      if (player === entry.v || main === entry.v) entry.wake();
      if (!entry.live || a.clock > entry.until) {
        entry.live = false;
        r.clock = a.clock;
        r.quiet = 0;
        continue;
      }
      r.worldFxDt = a.worldFxDt;
      r.update(dt);
      share.heat -= r.initialHeat - r.fuel;
      share.bits -= r.initialBits - r.bits;
    }
  };
  return a;
}
