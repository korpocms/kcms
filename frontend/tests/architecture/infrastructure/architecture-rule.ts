import type { Graph } from "./allow-list";
import type { LintRuleMessage } from "./lint-rule-message";

/**
 * One violation of a rule. The file is relative to the checked source root
 * and uses forward slashes.
 */
export type Violation = {
  readonly file: string;
  readonly detail: string;
};

/**
 * What a rule checks: a source root with the tsconfig that compiles it, the
 * TypeScript graph of the allow-list, the directory that package paths in
 * the allow-list are relative to, the entry file of the OpenAPI spec, and
 * the directory of the architecture rules with the rule matrix they
 * enforce.
 */
export type CheckContext = {
  readonly sourceRoot: string;
  readonly tsconfig: string;
  readonly repositoryRoot: string;
  readonly graph: Graph;
  readonly apiSpec: string;
  readonly rulesDirectory: string;
  readonly matrix: string;
};

/**
 * An automated check of one rule in the architecture enforcement matrix.
 * Each rule module default-exports one of these. Rules never fail a test
 * themselves; the assertions in assertions.ts report their violations with
 * the rule's full message.
 */
export type ArchitectureRule = {
  /** The rule's name as a sentence in PascalCase, matching its file name. */
  readonly name: string;
  /** The matrix ID of the rule this check enforces, such as "ARCH-15". */
  readonly matrixId: string;
  /** Further matrix rules this check enforces, such as those that follow from the allow-list. */
  readonly alsoEnforces?: readonly string[];
  readonly message: LintRuleMessage;
  check(context: CheckContext): Violation[] | Promise<Violation[]>;
  /** Optional facts about the failure, printed before the violations. */
  facts?(context: CheckContext, violations: readonly Violation[]): string;
};
