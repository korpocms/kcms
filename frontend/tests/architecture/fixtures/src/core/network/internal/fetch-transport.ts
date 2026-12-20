// Allowed: the network module's internal unit sends requests.
export const fetchTransport = {
  send: (url: string) => fetch(url, { method: "POST" }),
  beacon: (url: string) => navigator.sendBeacon(url),
};
