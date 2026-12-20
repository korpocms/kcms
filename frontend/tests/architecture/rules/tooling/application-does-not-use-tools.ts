import path from "node:path";
import type {
  ArchitectureRule,
  CheckContext,
  Violation,
} from "../../infrastructure/architecture-rule";
import {
  lineOf,
  moduleReferences,
  relativeTo,
  resolveModule,
  sourceFiles,
} from "../../infrastructure/source-files";

/**
 * ARCH-14 for TypeScript: nothing in the source root imports publisher
 * tooling or test code. Test code is the frontend's tests/ and e2e/
 * directories next to the source root.
 */
const rule: ArchitectureRule = {
  name: "ApplicationDoesNotUseTools",
  matrixId: "ARCH-14",
  message: {
    rule: "Application code in frontend/src never imports files in the repository's tools/ directory or in the frontend's tests/ and e2e/ directories.",
    why: "tools/ holds publisher tooling that builds and checks release packages, and the test directories hold test code. Neither is part of a release (ADR 014), so application code that uses them breaks the build or ships test code to every installation.",
    howToFix:
      "Move the code the application needs into a core module or a feature. Only tests may use the tools and test helpers.",
    bad: `// app/composition/container.ts
import { fakeClock } from "../../../tests/support/fake-clock";`,
    good: `// tests/architecture/rules.test.ts
import { fakeClock } from "../support/fake-clock";`,
  },
  check(context) {
    const forbidden = forbiddenDirectories(context);
    const violations: Violation[] = [];
    for (const { file, syntax } of sourceFiles(context)) {
      for (const reference of moduleReferences(syntax)) {
        if (reference.specifier === null) {
          continue;
        }
        const target =
          resolveModule(context, reference.specifier, syntax.fileName) ??
          (reference.specifier.startsWith(".")
            ? path.resolve(path.dirname(syntax.fileName), reference.specifier)
            : null);
        const directory =
          target === null
            ? undefined
            : forbidden.find(
                (candidate) => relativeTo(candidate.path, target) !== null,
              );
        if (directory !== undefined) {
          violations.push({
            file,
            detail: `line ${lineOf(reference.node)}: imports "${reference.specifier}", which is in ${directory.label}`,
          });
        }
      }
    }
    return violations;
  },
};

export default rule;

function forbiddenDirectories(
  context: CheckContext,
): { readonly label: string; readonly path: string }[] {
  const frontend = path.dirname(context.sourceRoot);
  return [
    { label: "tools/", path: path.join(context.repositoryRoot, "tools") },
    { label: "the frontend tests", path: path.join(frontend, "tests") },
    { label: "the frontend e2e tests", path: path.join(frontend, "e2e") },
  ];
}
