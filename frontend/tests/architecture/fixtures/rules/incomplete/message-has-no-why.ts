// Forbidden: a message without a reason.
export default {
  name: "MessageHasNoWhy",
  matrixId: "ARCH-01",
  message: {
    rule: "fetch is used only in core/network/internal.",
    why: "",
    howToFix: "Use the http client of core/network/public-api.",
    bad: "await fetch(url);",
    good: "await httpClient.post(url, body);",
  },
  check: () => [],
};
