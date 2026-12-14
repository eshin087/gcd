// Source-page review only. A capture can read the entire final graph from
// onPose with the correction either enabled or bypassed (ADR-astra-hero).
import { HeroPose } from './pose.js';

export function installHero(game) {
  const pipeline = game.pipeline, render = pipeline.render;
  let pose, drawing = false, handingBack = false, releasedAt = NaN;
  const meta = { enabled: true, applied: false, reason: '', dt: 0 };
  const api = {
    enabled: true,
    fingers: new URLSearchParams(globalThis.location?.search).get('astraFingers') !== '0',
    entry: new URLSearchParams(globalThis.location?.search).get('astraEntry') !== '0',
    onPose: null,
    reset() {
      pose?.reset();
      handingBack = false;
      releasedAt = NaN;
    },
    dispose() {
      if (pipeline.render === draw) pipeline.render = render;
      if (game.astraHero === api) delete game.astraHero;
      api.onPose = null;
      api.enabled = false;
    },
  };
  function draw(...args) {
    if (drawing) return render.apply(this,args);
    drawing = true;
    try {
      const p = game.player, r = p.rig;
      r.root.updateMatrixWorld(true);
      meta.enabled = !!api.enabled;
      meta.fingers = 0;
      meta.applied = meta.entry = false;
      meta.dt = meta.pitch = meta.side = meta.yaw = meta.lift = meta.dip = 0;
      meta.grip = !!r.offHand?.grip?.visible;
      const contact = game.duelContact?.active ? 'duel contact' : game.parryPass?.active ? 'parry contact' : '';
      meta.reason = !api.enabled ? 'baseline' : contact ||
        (!r.offHand?.gripReach || !r.sword?.userData.swordGlove ? 'other costume' : '');
      if (meta.reason) {
        api.reset();
        handingBack = api.enabled && !!contact;
      } else {
        // Keep the first released pose intact, including all repaints in
        // hit pause. No spring may carry momentum through another solver.
        if (handingBack) releasedAt = p.anim.time;
        handingBack = false;
        if (releasedAt === p.anim.time) meta.reason = 'contact release';
      }
      if (!meta.reason) {
        if (pose?.rig !== r) pose = new HeroPose(game);
        pose.apply(p, meta, api.entry);
        if (meta.applied) meta.fingers = pose.grip.show(p,api.fingers);
      }
      api.onPose?.(game, meta);
      return render.apply(this,args);
    } finally {
      try { pose?.restore(); } finally { drawing = false; }
    }
  }
  game.astraHero = api;
  pipeline.render = draw;
  return api;
}
