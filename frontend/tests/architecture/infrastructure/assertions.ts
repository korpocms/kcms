import path from "node:path";
import type {
  ArchitectureRule,
  CheckContext,
  Violation,
} from "./architecture-rule";
import { loadGraph } from "./allow-list";
import { formatMessage } from "./lint-rule-message";

export const REPOSITORY_ROOT = path.resolve(import.meta.dirname, "../../../..");
export const ALLOW_LIST = path.join(
  REPOSITORY_ROOT,
  "docs/architecture/dependencies.json",
);
export const MATRIX = "docs/architecture/architecture-enforcement.md";
export const RULES_DIRECTORY = path.resolve(import.meta.dirname, "../rules");

/**
 * The failure of an architecture rule. Its message is the rule's formatted
 * lint message with the violations.
 */
export class ArchitectureViolationError extends Error {
  override readonly name = "ArchitectureViolationError";
}

/**
 * Builds the context for checking a source root. The graph comes from the
 * allow-list; package paths and the composed API spec in
 * tools/openapi/dist/ resolve against the repository root, as does the
 * rule matrix in docs/. A fixture
 * tree replaces the root with its own directory, as it replaces the rules
 * directory with its own rules.
 */
export function checkContext(
  sourceRoot: string,
  tsconfig: string,
  repositoryRoot = REPOSITORY_ROOT,
  rulesDirectory = RULES_DIRECTORY,
): CheckContext {
  return {
    sourceRoot,
    tsconfig,
    repositoryRoot,
    graph: loadGraph(ALLOW_LIST, "typescript"),
    apiSpec: path.join(repositoryRoot, "tools/openapi/dist/openapi.yaml"),
    rulesDirectory,
    matrix: path.join(repositoryRoot, MATRIX),
  };
}

/**
 * The context for the real frontend source: the graph root with the app
 * tsconfig that compiles it.
 */
export function sourceContext(): CheckContext {
  const graph = loadGraph(ALLOW_LIST, "typescript");
  return checkContext(
    path.join(REPOSITORY_ROOT, graph.root),
    path.join(REPOSITORY_ROOT, "frontend/tsconfig.app.json"),
  );
}

/**
 * Fails with the rule's message and the violations if there are any.
 */
export function assertNoViolations(
  rule: ArchitectureRule,
  violations: readonly Violation[],
  facts = "",
): void {
  if (violations.length === 0) {
    return;
  }
  throw new ArchitectureViolationError(failureMessage(rule, violations, facts));
}

/**
 * Runs the rule on the context and fails with its message if it finds
 * violations.
 */
export async function assertRulePasses(
  rule: ArchitectureRule,
  context: CheckContext,
): Promise<void> {
  const violations = await rule.check(context);
  assertNoViolations(rule, violations, rule.facts?.(context, violations));
}

export function failureMessage(
  rule: ArchitectureRule,
  violations: readonly Violation[],
  facts = "",
): string {
  const list = `Violations:${violations
    .map((violation) => `\n- ${violation.file}: ${violation.detail}`)
    .join("")}`;
  const details = facts.trim() === "" ? list : `${facts.trim()}\n\n${list}`;
  return formatMessage(rule.name, rule.matrixId, rule.message, details);
}
