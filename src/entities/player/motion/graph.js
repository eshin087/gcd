// The animator poses the upright skeleton. Work in that same space, never
// decomposing the final camera-facing shear into a joint rotation.
import { clothIndex, bindTies } from './garment.js';
import { foldHem, finishMantle, RollContact } from './floor.js';
import { Matrix4, Vector3 } from 'three';

export class Frame {
  source = new Matrix4();
  solved = new Matrix4();
  local = new Matrix4();
  original = new Matrix4();
  position = new Vector3();
  constructor(node) {
    this.node = node;
  }
  read(inverseRoot) {
    this.source.multiplyMatrices(inverseRoot, this.node.matrixWorld);
    this.solved.copy(this.source);
    this.position.setFromMatrixPosition(this.source);
  }
  relative(parent) {
    this.local.copy(parent.solved).invert().multiply(this.solved);
  }
  show() {
    this.original.copy(this.node.matrix);
    this.auto = this.node.matrixAutoUpdate;
    this.node.matrixAutoUpdate = false;
    this.node.matrix.copy(this.local);
  }
  restore() {
    this.node.matrix.copy(this.original);
    this.node.matrixAutoUpdate = this.auto;
  }
}

// The hero has one stateful glove filter, one stateless wrist surface and
// one CPU coat skin. Only the latter two depend on the corrected matrices.
// The coat gets a private palette and collision scratch, reused across draws.
class Surface {
  constructor(skin, geo, pelvis) {
    this.skin = skin;
    this.attributes = [geo.attributes.position, geo.attributes.normal];
    this.backup = this.attributes.map((a) => a.array.slice());
    if (skin.joints) {
      this.garment = clothIndex(skin);
      const scratch = (this.skin = Object.create(skin));
      if (this.garment) bindTies(scratch, pelvis);
      scratch.S = skin.S.slice();
      scratch._ri = new Matrix4();
      scratch._m = new Matrix4();
      const p = skin.push;
      if (p) scratch.push = { ...p, legs: p.legs.map((l) => ({ ...l })), hit: p.hit.slice(), list: p.list.slice() };
    }
  }
  show() {
    if (this.skin.mesh) this.visible = this.skin.mesh.visible;
    for (let i = 0; i < this.attributes.length; i++) this.backup[i].set(this.attributes[i].array);
    this.active = true;
    this.skin.update();
    if (this.garment) {
      this.beforeIndex = this.skin.geo.index;
      this.skin.geo.setIndex(this.garment);
    }
  }
  restore() {
    if (!this.active) return;
    if (this.garment && this.skin.geo.index === this.garment) this.skin.geo.setIndex(this.beforeIndex);
    if (this.skin.mesh) this.skin.mesh.visible = this.visible;
    for (let i = 0; i < this.attributes.length; i++) {
      this.attributes[i].array.set(this.backup[i]);
      this.attributes[i].needsUpdate = true;
    }
    this.active = false;
  }
}

export class Graph {
  frames = [];
  surfaces = [];
  palettes = [];
  inverse = new Matrix4();
  constructor(rig) {
    this.root = rig.root;
    this.rollContact = new RollContact(rig);
    this.rig = rig;
    for (const s of rig.skins) {
      if (s.joints && s.binv && s.geo) {
        this.coat = s;
        this.surfaces.push(new Surface(s, s.geo, rig.pelvis));
      } else if (s.fore && s.glove && s.cA && s.cB) {
        this.wrist = s;
        this.surfaces.push(new Surface(s, s.mesh.geometry));
      } else if (s.end && s.mesh === rig.offHand.grip) this.off = s;
    }
    const skeletons = new Set();
    rig.root.traverse((n) => {
      if (n.isSkinnedMesh && n.skeleton) skeletons.add(n.skeleton);
    });
    for (const skeleton of skeletons) this.palettes.push({ skeleton, saved: skeleton.boneMatrices.slice() });
  }
  add(node) {
    const f = new Frame(node);
    this.frames.push(f);
    return f;
  }
  read() {
    this.inverse.copy(this.root.matrixWorld).invert();
    for (const f of this.frames) f.read(this.inverse);
  }
  show() {
    for (const f of this.frames) {
      const e = f.local.elements;
      for (let i = 0; i < 16; i++) if (!Number.isFinite(e[i])) return false;
    }
    for (const f of this.frames) f.show();
    this.active = true;
    this.root.updateMatrixWorld(true);
    if (this.bodyLift > 0) {
      this.rig.body.matrix.elements[13] += this.bodyLift;
      this.root.updateMatrixWorld(true);
    }
    if (this.inversion) this.rollContact.place();
    for (const p of this.palettes) {
      // Three may pad the palette the first time it creates a bone texture.
      if (p.saved.length !== p.skeleton.boneMatrices.length) p.saved = p.skeleton.boneMatrices.slice();
      else p.saved.set(p.skeleton.boneMatrices);
      p.active = true;
      p.skeleton.update();
    }
    for (const s of this.surfaces) {
      s.show();
      if (this.withFloor) foldHem(s.skin, this.rig, this.inverse, this.stitch);
    }
    if (this.withFloor) for (const s of this.surfaces) if (s.garment) finishMantle(s.skin, this.rig, this.inverse);
    this.stitch = 0;
    return true;
  }
  restore() {
    if (!this.active) return;
    for (const f of this.frames) f.restore();
    this.root.updateMatrixWorld(true);
    for (const p of this.palettes) {
      if (!p.active) continue;
      p.skeleton.boneMatrices.set(p.saved);
      if (p.skeleton.boneTexture) p.skeleton.boneTexture.needsUpdate = true;
      p.active = false;
    }
    for (const s of this.surfaces) s.restore();
    this.active = false;
  }
}
