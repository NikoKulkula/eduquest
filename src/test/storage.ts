// Node 25+ has its own experimental localStorage/sessionStorage, which hide jsdom's and don't
// work without --localstorage-file. Use jsdom's: Vitest exposes the jsdom instance as `jsdom`.
// This runs before setup.ts, because the stores pick their storage when they are created.
const dom = (globalThis as unknown as { jsdom: { window: Window } }).jsdom;
for (const name of ['localStorage', 'sessionStorage'] as const) {
  Object.defineProperty(globalThis, name, { value: dom.window[name], configurable: true, writable: true });
}
