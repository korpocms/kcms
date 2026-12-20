import path from "node:path";
import type {
  ArchitectureRule,
  Violation,
} from "../../infrastructure/architecture-rule";
import { AUTOMATED_IN, loadMatrix } from "../../infrastructure/matrix";
import {
  enforcedIds,
  isArchitectureRule,
  readRuleFiles,
} from "../../infrastructure/rules";

const RUNTIME = "TypeScript";

/**
 * ARCH-21 for TypeScript: the rows whose "Automated in" column names
 * TypeScript against the TypeScript rules. The PHP rule of the same name
 * checks the PHP side, so each runtime reads only its own rules. Files that
 * RulesSelfExplain rejects are skipped.
 */
const rule: ArchitectureRule = {
  name: "EveryMatrixRuleIsEnforced",
  matrixId: "ARCH-21",
  message: {
    rule: "Every row of the rule matrix whose Automated in column names TypeScript is enforced by at least one TypeScript architecture rule, no TypeScript rule enforces a row that does not name TypeScript, and every TypeScript rule enforces only rows the matrix lists.",
    why: "The matrix is the list of rules the project relies on. A row without a rule looks enforced but is not, and a rule without a row enforces something nobody agreed on, so readers cannot find its reason.",
    howToFix:
      "Add a rule for the row, or set its Automated in column to the runtimes that really check it (— for none) and describe the review or runtime check in its Enforcement column. For a rule that enforces further rows, list them in alsoEnforces. Give a new rule a row in docs/architecture/architecture-enforcement.md first.",
    bad: `| ARCH-13 | Browser storage only in core/storage. | React/TypeScript | ... | TypeScript |
(no TypeScript rule has matrixId "ARCH-13" or lists it in alsoEnforces)`,
    good: `| ARCH-13 | Browser storage only in core/storage. | React/TypeScript | ... | TypeScript |
const rule: ArchitectureRule = { name: "OnlyStorageUsesBrowserStorage", matrixId: "ARCH-13", ... };`,
  },
  async check(context) {
    const relative = (file: string): string =>
      path.relative(context.repositoryRoot, file).split(path.sep).join("/");
    const matrix = loadMatrix(context.matrix);
    const violations: Violation[] = [];
    const enforcedBy = new Map<string, string[]>();

    for (const { file, exported } of await readRuleFiles(
      context.rulesDirectory,
    )) {
      if (!isArchitectureRule(exported)) {
        continue;
      }
      for (const id of enforcedIds(exported)) {
        if (!matrix.has(id)) {
          violations.push({
            file: relative(path.join(context.rulesDirectory, file)),
            detail: `enforces ${id}, which the matrix does not list`,
          });
        }
        enforcedBy.set(id, [...(enforcedBy.get(id) ?? []), exported.name]);
      }
    }

    for (const [id, runtimes] of matrix) {
      const names = [...new Set(enforcedBy.get(id) ?? [])];
      const file = `${relative(context.matrix)}#${id}`;
      if (runtimes.has(RUNTIME) && names.length === 0) {
        violations.push({
          file,
          detail: `names ${RUNTIME} in its ${AUTOMATED_IN} column, but no ${RUNTIME} rule enforces it`,
        });
      } else if (!runtimes.has(RUNTIME) && names.length > 0) {
        violations.push({
          file,
          detail: `does not name ${RUNTIME} in its ${AUTOMATED_IN} column, but ${names.join(", ")} enforces it`,
        });
      }
    }
    return violations;
  },
};

export default rule;
