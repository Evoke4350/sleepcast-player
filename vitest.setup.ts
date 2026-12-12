// Node 22+ defines its own `localStorage` global: a getter that returns undefined unless
// Node is started with --localstorage-file. Vitest's jsdom environment copies jsdom's
// globals onto the test global but leaves any key that already exists alone, so the
// tests saw `undefined.clear()`. Give the global a real Web Storage from jsdom instead,
// on the test window's own Storage.prototype so a test can still spy on setItem there.
// @ts-expect-error jsdom ships no types and none are worth adding for one line.
import { JSDOM } from "jsdom";

if (!globalThis.localStorage) {
  const { window } = new JSDOM("", { url: "http://localhost/" });
  const storage = window.localStorage;
  if (typeof globalThis.Storage === "function") Object.setPrototypeOf(storage, globalThis.Storage.prototype);
  Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true, writable: true });
}
