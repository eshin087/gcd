// ADR-astra-cast. This module belongs to the source viewer only. The scene has
// already simulated combat, including the contact searches, when render runs.
import { DuelPose } from './duel.js';
import { WyrmPose, HaulerPose } from './creatures.js';

class DrawFrame {
  constructor() {
    this.bones = [];
    this.count = 0;
  }

  save(node) {
    let s = this.bones[this.count++];
    if (!s) {
      s = { node, p: node.position.clone(), q: node.quaternion.clone() };
      this.bones.push(s);
    } else {
      s.node = node;
      s.p.copy(node.position);
      s.q.copy(node.quaternion);
    }
    return s;
  }

  restore() {
    while (this.count) {
      const s = this.bones[--this.count];
      s.node.position.copy(s.p);
      s.node.quaternion.copy(s.q);
    }
  }
}

export function installAstraCast(game) {
  if (game.astraCast) return game.astraCast;
  const d = game.dragon;
  const pose = d.h ? new HaulerPose(d) : d.model ? new WyrmPose(d) : new DuelPose(d);
  const root = d.h?.root ?? d.object3d;
  const data = d.rig?.root?.userData;
  const skin = data?.tripoSkin ?? data?.halSkin;
  const draw = new DrawFrame();
  const info = { enabled: true, held: false, applied: false, skip: '', weight: 0 };
  const pipeline = game.pipeline, render = pipeline.render;
  let last = -Infinity;
  const api = game.astraCast = {
    enabled: true,
    onPose: null,
    reset() {
      last = -Infinity;
      pose.reset();
    },
    dispose() {
      if (pipeline.render === wrapped) pipeline.render = render;
      if (game.astraCast === api) delete game.astraCast;
      api.onPose = null;
    },
  };

  function wrapped() {
    const dt = game.time - last;
    last = game.time;
    info.enabled = api.enabled;
    // Hit stop can freeze or slow the simulation. Keep the fitted pose and
    // use only game time for its motion, even when the camera still moves.
    info.held = game.hitstopTimer > 0;
    info.applied = false;
    info.weight = 0;
    info.skip = !api.enabled ? 'baseline' : (game.duelContact?.active || game.parryPass?.active) ? 'contact'
      : !root.visible ? 'hidden' : '';
    const frames = skin?.frames;
    try {
      if (dt < 0 || dt > 0.1 || info.skip) pose.reset();
      if (!info.skip) {
        info.weight = pose.apply(draw, Math.min(0.1, Math.max(0, dt)));
        info.applied = draw.count > 0;
      }
      if (draw.count || api.onPose) root.updateMatrixWorld(true);
      if (draw.count) skin?.update();
      api.onPose?.(game, info);
      return render.call(this);
    } finally {
      if (draw.count) {
        draw.restore();
        root.updateMatrixWorld(true);
        skin?.update();
        if (frames !== undefined) skin.frames = frames;
      }
    }
  }
  pipeline.render = wrapped;
  return api;
}
