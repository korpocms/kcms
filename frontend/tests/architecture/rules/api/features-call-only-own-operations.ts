import ts from "typescript";
import type {
  ArchitectureRule,
  Violation,
} from "../../infrastructure/architecture-rule";
import { lineOf, sourceFiles } from "../../infrastructure/source-files";

/** An operation name of ADR 032, v<n>/<feature>.<operation>. */
const OPERATION = /^v\d+\/([^./]+)\./;

/**
 * ARCH-04 for API calls: a feature names only operations of its own
 * backend feature. Operation names are strings, so the import graph does
 * not see a call to another feature's operation; this rule checks every
 * string that looks like an operation name in a feature's files.
 */
const rule: ArchitectureRule = {
  name: "FeaturesCallOnlyOwnOperations",
  matrixId: "ARCH-04",
  message: {
    rule: "A file in features/<feature>/ names only API operations of its own feature, v<n>/<feature>.<operation> with the feature in lower camel case.",
    why: "Features never depend on each other. Calling another feature's operation is such a dependency, only hidden in a string: the feature then breaks when the other feature changes its API, and the import graph cannot show it.",
    howToFix:
      "Let app coordinate the workflow: it uses both features' facades, and each feature calls only its own operations. If the operation belongs to this feature, move it into this feature's spec.",
    bad: `// features/access/data-access/access-api-gateway.ts
await rpc.call("v1/packages.plugins.list", {});`,
    good: `// features/access/data-access/access-api-gateway.ts
await rpc.call("v1/access.session.get", {});`,
  },
  check(context) {
    const violations: Violation[] = [];
    for (const { file, syntax } of sourceFiles(context)) {
      const directory = /^features\/([^/]+)\//.exec(file)?.[1];
      if (directory === undefined) {
        continue;
      }
      const feature = directory.replace(/-([a-z0-9])/g, (_, letter: string) =>
        letter.toUpperCase(),
      );
      const visit = (node: ts.Node): void => {
        if (
          ts.isStringLiteral(node) ||
          ts.isNoSubstitutionTemplateLiteral(node)
        ) {
          const owner = OPERATION.exec(node.text)?.[1];
          if (owner !== undefined && owner !== feature) {
            violations.push({
              file,
              detail: `line ${lineOf(node)}: names the operation ${node.text} of the feature ${owner}`,
            });
          }
        }
        ts.forEachChild(node, visit);
      };
      visit(syntax);
    }
    return violations;
  },
};

export default rule;
