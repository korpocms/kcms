import path from "node:path";
import type {
  ArchitectureRule,
  Violation,
} from "../../infrastructure/architecture-rule";
import {
  isArchitectureRule,
  kebabCase,
  MATRIX_ID,
  readRuleFiles,
} from "../../infrastructure/rules";

const MESSAGE_FIELDS = ["rule", "why", "howToFix", "bad", "good"] as const;

/**
 * ARCH-20: every module in the rules directory default-exports a rule that
 * explains itself. The rules directory is part of the check context, so
 * the fixtures can bring their own rules.
 */
const rule: ArchitectureRule = {
  name: "RulesSelfExplain",
  matrixId: "ARCH-20",
  message: {
    rule: "Every module in frontend/tests/architecture/rules default-exports an architecture rule that is named like its file, names the matrix rule it enforces in the form ARCH-NN, and has a message with every field filled and different bad and good examples.",
    why: "A failing rule is often read by someone who did not write it, or by a coding agent. Its message is the only explanation they get: without the reason, the fix, and a contrasting pair of examples, they work around the rule instead of following it. The matrix ID links the failure to the agreed rule and its ADR.",
    howToFix:
      "Default-export one ArchitectureRule per module. Name the file after the rule in kebab-case, return the ID of the rule in docs/architecture/architecture-enforcement.md, and fill every message field; show a violation in bad and its fix in good. Shared code belongs in tests/architecture/infrastructure.",
    bad: `const rule: ArchitectureRule = {
  name: "NoFetch",
  matrixId: "ARCH-1",
  message: { rule: "No fetch.", why: "", howToFix: "", bad: "fetch(url)", good: "fetch(url)" },
  check: () => [],
};`,
    good: `const rule: ArchitectureRule = {
  name: "OnlyNetworkUsesFetch",
  matrixId: "ARCH-12",
  message: {
    rule: "fetch is used only in core/network/internal.",
    why: "The network module is the one place that sends requests.",
    howToFix: "Use the http client of core/network/public-api.",
    bad: "await fetch(url);",
    good: "await httpClient.post(url, body);",
  },
  check: (context) => [...],
};`,
  },
  async check(context) {
    const directory = path
      .relative(context.repositoryRoot, context.rulesDirectory)
      .split(path.sep)
      .join("/");
    const violations: Violation[] = [];
    for (const { file, exported } of await readRuleFiles(
      context.rulesDirectory,
    )) {
      for (const detail of problems(file, exported)) {
        violations.push({ file: `${directory}/${file}`, detail });
      }
    }
    return violations;
  },
};

export default rule;

function problems(file: string, exported: unknown): string[] {
  if (exported === undefined) {
    return ["has no default export; export one ArchitectureRule as default"];
  }
  if (!isArchitectureRule(exported)) {
    return [
      "does not default-export an ArchitectureRule with a name, a matrix ID, a message, and a check",
    ];
  }

  const found: string[] = [];
  if (kebabCase(exported.name) !== path.basename(file, ".ts")) {
    found.push(
      `exports the rule "${exported.name}"; name the file "${kebabCase(exported.name)}.ts"`,
    );
  }
  if (!MATRIX_ID.test(exported.matrixId)) {
    found.push(
      `has the matrix ID "${exported.matrixId}"; use the form ARCH-NN`,
    );
  }
  const message = exported.message as Record<string, unknown>;
  for (const field of MESSAGE_FIELDS) {
    const value = message[field];
    if (typeof value !== "string" || value.trim() === "") {
      found.push(`has an incomplete message: field "${field}" is empty`);
    }
  }
  const { bad, good } = message;
  if (
    typeof bad === "string" &&
    typeof good === "string" &&
    bad.trim() !== "" &&
    bad.trim() === good.trim()
  ) {
    found.push("shows the same code as bad and good example");
  }
  return found;
}
