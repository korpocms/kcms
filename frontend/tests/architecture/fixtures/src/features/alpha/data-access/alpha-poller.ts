// Forbidden: requests outside the network module, also through window,
// globalThis, and navigator.
export const pollAlpha = async () => {
  await fetch("/api/v1/alpha.list", { method: "POST" });
  await window.fetch("/api/v1/alpha.list");
  await globalThis.fetch("/api/v1/alpha.list");
  new XMLHttpRequest().open("POST", "/api/v1/alpha.list");
  new WebSocket("wss://example.org/alpha").close();
  new EventSource("/api/v1/alpha.events").close();
  navigator.sendBeacon("/api/v1/alpha.seen");
};

// Allowed: a method of the application's own type, a local name, and a
// type position.
type AlphaSource = { fetch(): string };
export const readAlpha = (source: AlphaSource, fetch: () => void) => {
  fetch();
  return source.fetch();
};
export let alphaSocket: WebSocket | null = null;
