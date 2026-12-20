// Forbidden: a rule that enforces rows the matrix does not list (ARCH-99,
// ARCH-98) or that do not name TypeScript (ARCH-03). It explains itself,
// though.
export default {
  name: "EnforcesUnlistedRules",
  matrixId: "ARCH-99",
  alsoEnforces: ["ARCH-03", "ARCH-98"],
  message: {
    rule: "fetch is used only in core/network/internal.",
    why: "The network module is the one place that sends requests.",
    howToFix: "Use the http client of core/network/public-api.",
    bad: "await fetch(url);",
    good: "await httpClient.post(url, body);",
  },
  check: () => [],
};
