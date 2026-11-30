// The Lab's stand-in in the store build (core/build.js STORE_BUILD, ADR-308): scripts/build.mjs --store
// bundles this file in place of dev/lab.js, so the Lab, the training panel and everything only they
// import are not in the build that is sold. It has what the game reads of the Lab outside src/dev
// (main.js, the frame loop): tests/pagecheck.mjs fails when the game starts to read a member this lacks.
export class Lab {
  constructor() {
    this.open = false;
    this.viewer = null;
  }

  update() {}

  postUpdate() {}

  postRender() {}
}
