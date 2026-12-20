// Forbidden: a matrix ID without two digits.
export default {
  name: "MatrixIdIsMalformed",
  matrixId: "ARCH-1",
  message: {
    rule: "fetch is used only in core/network/internal.",
    why: "The network module is the one place that sends requests.",
    howToFix: "Use the http client of core/network/public-api.",
    bad: "await fetch(url);",
    good: "await httpClient.post(url, body);",
  },
  check: () => [],
};
