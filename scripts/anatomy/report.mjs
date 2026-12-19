// A flag is an inspection cue. Keep the frame on both sides of the event,
// and separate deliberate breaks from contiguous world motion.
const rounded = v => +v.toFixed(3);
export function summarize(frames) {
  const peak = {}, events = [], keys = new Set(), states = new Set(), clips = new Set();
  const breaks = [];
  let visible = 0, skipped = 0, surfaceFrames = 0, nearFloor = 0;
  const high = (k, v, i) => {
    if (!Number.isFinite(v)) throw Error('nonfinite ' + k + ' at ' + i);
    if (!peak[k] || peak[k].v < v) peak[k] = { i, v };
  };
  for (const f of frames) {
    const { i, m } = f;
    if (f.clip) clips.add(f.clip);
    keys.add(f.key);
    states.add(f.state);
    if (f.visible) visible++;
    if (f.surface && f.visible) surfaceFrames++;
    if (m.lowFeet && f.visible) nearFloor++;
    if (!i) continue;
    const p = frames[i - 1];
    if (!f.visible || !p.visible || f.jump) {
      skipped++;
      if (f.jump) breaks.push({ i, travel: rounded(f.travel), from: p.key, to: f.key });
      continue;
    }
    const flag = (kind, side, value, step) => events.push({
      i, kind, side, value: rounded(value), step: step == null ? undefined : rounded(step),
      from: p.clip ?? p.key, to: f.clip ?? f.key, yawStep: rounded(f.yawStep), lifted: f.lift > .05
    });
    for (const [k, v] of Object.entries(m)) {
      if (v == null) continue;
      if ((f.toss || p.toss) && k.startsWith('cuff')) continue;
      high(k, v, i);
    }
    for (const s of ['R', 'L']) {
      for (const k of ['elbow', 'knee']) {
        const turn = m[k + 'Turn' + s], step = m[k + 'Step' + s], axis = m[k + 'Axis' + s];
        if (turn > 65 && step > 10) flag(k + ' pole', s, turn, step);
        if (axis > 60 && step > 15) flag(k + ' sweep', s, axis, step);
      }
      if (m['floor' + s] != null) high('depth' + s, Math.max(0, -m['floor' + s]), i);
    }
    if (Math.abs(f.yawStep) > 50) flag('actor facing', null, f.yawStep);
    if (m.headWorld > 50) flag('head in world', null, m.headWorld);
    if (m.head > 50) flag('neck', null, m.head);
    if (!f.toss && !p.toss && m.cuffTurn > 80) flag('cuff direction', 'R', m.cuffTurn);
    if (!f.toss && !p.toss && m.cuffRoll > 110) flag('cuff roll', 'R', m.cuffRoll);
  }
  for (const k in peak) peak[k].v = rounded(peak[k].v);
  return {
    visible, skipped, surfaceFrames, nearFloor, breaks, keys: [...keys], states: [...states], clips: [...clips],
    peak, events
  };
}
export function report(take, result, frames = false) {
  if (result.kind !== 'human') return { take, ...result };
  const { original, proposed, ...meta } = result;
  const row = { take, ...meta, source: summarize(original) };
  if (proposed) row.candidate = summarize(proposed);
  if (frames) row.trace = { original, proposed };
  return row;
}
