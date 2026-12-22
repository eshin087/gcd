// Foot contact in the level courtyard. The boot mesh can roll past the flat
// reference in rig.js. Inspect the actual foot vertices on both WebGL draws.
// Index lists are per rig. Positions are sampled anew after skinning.
const vertices = new WeakMap();

function findBoot(rig, foot) {
  const body = rig.root.children.find(n=>n.userData.bodySkin);
  const mesh = rig.latest?.meshes[0] ?? body;
  const skin = rig.latest ?? body?.userData.bodySkin;
  const bone = skin?.nodes.indexOf(foot) ?? -1;
  const groups = [];
  if (bone >= 0 && mesh?.isSkinnedMesh) {
    // The material draws share the same vertex attributes. Count each once.
    const indices = [];
    for(let i=0;i<skin.verts;i++) if(skin.own[i]===bone) indices.push(i);
    if(indices.length) groups.push({mesh,indices});
  } else {
    // The rigid batch retains the original source geometries on their joints.
    foot.traverse(node=>{
      if (!node.isMesh || node.userData.rigidBatch || !node.geometry?.attributes.position) return;
      groups.push({mesh:node,indices:null});
    });
  }
  return groups;
}

export function bootPoint(actor, side, THREE) {
  const r = actor.rig, foot = r.legs[side].foot;
  if(!vertices.has(foot)) vertices.set(foot,findBoot(r,foot));
  const v = new THREE.Vector3();
  let min=Infinity, point=null;
  for (const {mesh,indices} of vertices.get(foot)) {
    const count=indices?.length ?? mesh.geometry.attributes.position.count;
    for(let i=0;i<count;i++) {
      mesh.getVertexPosition(indices ? indices[i] : i,v).applyMatrix4(mesh.matrixWorld);
      if(v.y<min) {min=v.y; point=v.toArray()}
    }
  }
  return point;
}

// The foot keeps its authored inclination. Project the ankle goal along the
// vertical only, then let the existing two-bone solve enforce reach. A tiny
// positive gap can close during support. Never lower a swinging foot.
export function floorGoal(goal, original, low, planted, scale) {
  if(!low) return;
  const y = low[1]/scale + goal.y-original.y;
  if(y<0) goal.y+=Math.min(.055,-y);
  else if(planted && y<.012) {
    const t=Math.min(1,(.012-y)/.006);
    goal.y-=y*t*t*(3-2*t);
  }
}

// The inner torso capsule is deliberately smaller than the jacket in heroDims.
// A positive depth is a reason to look at the sleeve from another angle.
export function armOverlap(actor,side,THREE) {
  const r=actor.rig, inv=r.root.matrixWorld.clone().invert();
  const at=(node,y=0)=>new THREE.Vector3(0,y,0).applyMatrix4(node.matrixWorld).applyMatrix4(inv);
  const center=at(r.spine), spine=at(r.chest,.20).sub(center);
  const a=at(r.arms[side].fore), arm=at(r.arms[side].fore,-.27).sub(a);
  const near = v=>Math.max(0,Math.min(1,v));
  const point = new THREE.Vector3(), axis = new THREE.Vector3();
  let depth=0, spot=null;
  for(let j=0;j<=16;j++) {
    const t=j/16;
    point.copy(a).addScaledVector(arm,t);
    const u=near(axis.subVectors(point,center).dot(spine)/Math.max(1e-8,spine.lengthSq()));
    axis.copy(center).addScaledVector(spine,u);
    const penetration=.094+.057-.009*t-point.distanceTo(axis);
    if(penetration>depth) {
      depth=penetration;
      spot=point.clone().applyMatrix4(r.root.matrixWorld).toArray();
    }
  }
  return {depth:depth*(actor.drawScale??1),spot};
}

// A one-frame detour past both neighbours can be a snap or a deliberate
// change in direction. Count only actual reversals, never continuous arcs.
export function overshoot(a,b,c) {
  if(!a||!b||!c) return 0;
  const u=a.map((x,i)=>x-b[i]), v=c.map((x,i)=>x-b[i]);
  const dot=u.reduce((n,x,i)=>n+x*v[i],0);
  return Math.max(0,dot)/Math.max(1e-8,Math.hypot(...u),Math.hypot(...v));
}
