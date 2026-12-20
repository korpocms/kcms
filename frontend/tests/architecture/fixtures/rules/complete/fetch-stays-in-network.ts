// Allowed: a rule that explains itself.
export default {
  name: "FetchStaysInNetwork",
  matrixId: "ARCH-01",
  message: {
    rule: "fetch is used only in core/network/internal.",
    why: "The network module is the one place that sends requests.",
    howToFix: "Use the http client of core/network/public-api.",
    bad: "await fetch(url);",
    good: "await httpClient.post(url, body);",
  },
  check: () => [],
};
