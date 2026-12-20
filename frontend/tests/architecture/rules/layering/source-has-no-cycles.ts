import path from "node:path";
import { projectFiles, ViolatingCycle } from "archunit";
import type {
  ArchitectureRule,
  CheckContext,
} from "../../infrastructure/architecture-rule";

/**
 * ARCH-09: no import cycles between source files. The allow-list check
 * keeps units free of cycles; this rule also catches cycles between files.
 */
const rule: ArchitectureRule = {
  name: "SourceHasNoCycles",
  matrixId: "ARCH-09",
  message: {
    rule: "Source files must not import each other in a cycle, directly or through other files.",
    why: "Files in a cycle cannot be understood, tested, or loaded in isolation, and module evaluation order inside the cycle decides whether a value is still undefined when it is used.",
    howToFix:
      "Move the code both files need into a third file that neither of them is imported by, or pass the dependency in from the caller instead of importing it.",
    bad: `// member.ts
import { formatMember } from "./member-format";
// member-format.ts
import type { Member } from "./member";`,
    good: `// member.ts
export type Member = { name: string };
// member-format.ts
import type { Member } from "./member";`,
  },
  async check(context) {
    const tsconfigDirectory = path.dirname(context.tsconfig);
    const folder = path
      .relative(tsconfigDirectory, context.sourceRoot)
      .split(path.sep)
      .join("/");

    const violations = await projectFiles(context.tsconfig)
      .inFolder(`${folder}/**`)
      .should()
      .haveNoCycles()
      .check({ clearCache: true });

    return violations.map((violation) => {
      if (!(violation instanceof ViolatingCycle)) {
        return {
          file: folder,
          detail: `cannot be checked: ${JSON.stringify(violation)}`,
        };
      }
      const files = violation.cycle.map((edge) =>
        toRoot(context, tsconfigDirectory, edge.sourceLabel),
      );
      const [first = ""] = files;
      return { file: first, detail: `${[...files, first].join(" → ")}` };
    });
  },
};

export default rule;

function toRoot(
  context: CheckContext,
  tsconfigDirectory: string,
  file: string,
): string {
  return path
    .relative(context.sourceRoot, path.resolve(tsconfigDirectory, file))
    .split(path.sep)
    .join("/");
}
