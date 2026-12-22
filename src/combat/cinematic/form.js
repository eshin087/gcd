// Keep combat's top-level asynchronous imports out of visual start-up.
let read;
export function followCombo(get) {
  read = get;
}
export function comboMode() {
  return read?.() ?? 'a';
}
