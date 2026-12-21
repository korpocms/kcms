import { readFileSync } from "node:fs";
import path from "node:path";
import type {
  ArchitectureRule,
  CheckContext,
  Violation,
} from "./architecture-rule";
import { checkContext } from "./assertions";
import { kebabCase } from "./rules";

/**
 * The fixture tree mirrors the repository: src/ is the source root,
 * packages/ holds stand-ins for the @kcms packages, tools/openapi/dist/
 * holds a composed spec, and rules/ holds rules for the meta rules to
 * check.
 */
export const FIXTURE_ROOT = path.resolve(import.meta.dirname, "../fixtures");

/**
 * An expected violation. Without a detail, any violation in the file
 * matches.
 */
export type ExpectedViolation = {
  readonly file: string;
  readonly detail?: string;
};

export function fixtureContext(): CheckContext {
  return checkContext(
    path.join(FIXTURE_ROOT, "src"),
    path.join(FIXTURE_ROOT, "tsconfig.json"),
    FIXTURE_ROOT,
    path.join(FIXTURE_ROOT, "rules"),
  );
}

/**
 * Reads fixtures/expected/<rule-name>.json, the exact list of violations
 * the rule must report on the fixture tree.
 */
export function expectedViolations(
  rule: ArchitectureRule,
): ExpectedViolation[] {
  const file = path.join(
    FIXTURE_ROOT,
    "expected",
    `${kebabCase(rule.name)}.json`,
  );
  const data: unknown = JSON.parse(readFileSync(file, "utf8"));
  if (!Array.isArray(data)) {
    throw new Error(`Expected violations in "${file}" must be a list.`);
  }
  return data.map((entry: unknown) => {
    if (typeof entry !== "object" || entry === null) {
      throw new Error(`Every expected violation in "${file}" is an object.`);
    }
    const { file: violationFile, detail } = entry as Record<string, unknown>;
    if (typeof violationFile !== "string") {
      throw new Error(`Every expected violation in "${file}" needs a file.`);
    }
    if (detail !== undefined && typeof detail !== "string") {
      throw new Error(
        `Expected violation "${violationFile}" has a non-string detail.`,
      );
    }
    return detail === undefined
      ? { file: violationFile }
      : { file: violationFile, detail };
  });
}

/**
 * Pairs actual and expected violations one to one and returns what is left
 * on either side.
 */
export function compareViolations(
  actual: readonly Violation[],
  expected: readonly ExpectedViolation[],
): { missing: ExpectedViolation[]; unexpected: Violation[] } {
  const unexpected = [...actual];
  const missing: ExpectedViolation[] = [];
  // Exact expectations first, so a file-only one cannot take their match.
  const ordered = [...expected].sort(
    (a, b) => Number(b.detail !== undefined) - Number(a.detail !== undefined),
  );
  for (const expectation of ordered) {
    const index = unexpected.findIndex(
      (violation) =>
        violation.file === expectation.file &&
        (expectation.detail === undefined ||
          violation.detail === expectation.detail),
    );
    if (index === -1) {
      missing.push(expectation);
    } else {
      unexpected.splice(index, 1);
    }
  }
  return { missing, unexpected };
}
