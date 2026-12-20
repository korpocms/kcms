import path from "node:path";
import type {
  ArchitectureRule,
  Violation,
} from "../../infrastructure/architecture-rule";
import {
  filesOnDisk,
  lineOf,
  moduleReferences,
  relativeTo,
  resolveModule,
} from "../../infrastructure/source-files";

/**
 * ARCH-16 for TypeScript: the files of the TypeScript packages in
 * dependencies.json never import application code. Package files are read
 * from disk, because the app tsconfig does not include them.
 */
const rule: ArchitectureRule = {
  name: "PackagesDoNotUseApplicationCode",
  matrixId: "ARCH-16",
  message: {
    rule: "Code in the TypeScript packages of docs/architecture/dependencies.json, such as @kcms/ui and @kcms/plugin-api, never imports files below frontend/src.",
    why: "Packages are outside the module graph. The plugin contract is published and versioned on its own (ADR 011), and plugins install it without the application, so an import into frontend/src breaks them and ties the contract to internals that change freely. The design system must stay usable by any feature view.",
    howToFix:
      "Define what the package needs inside the package, as a type or a component prop, and let app adapt the application code to it.",
    bad: `// packages/plugin-api-ts/host-api.ts
import type { Logger } from "../../frontend/src/core/logging/public-api/logger";`,
    good: `// packages/plugin-api-ts/host-api.ts
export type PluginLogger = { info(message: string): void };`,
  },
  check(context) {
    const violations: Violation[] = [];
    for (const definition of context.graph.packages.values()) {
      const directory = path.join(context.repositoryRoot, definition.path);
      for (const { file, syntax } of filesOnDisk(directory)) {
        for (const reference of moduleReferences(syntax)) {
          if (reference.specifier === null) {
            continue;
          }
          const target =
            resolveModule(context, reference.specifier, syntax.fileName) ??
            (reference.specifier.startsWith(".")
              ? path.resolve(path.dirname(syntax.fileName), reference.specifier)
              : null);
          const application =
            target === null ? null : relativeTo(context.sourceRoot, target);
          if (application !== null) {
            violations.push({
              file: `${definition.path}/${file}`,
              detail: `line ${lineOf(reference.node)}: imports ${application}, which is application code (${definition.id})`,
            });
          }
        }
      }
    }
    return violations;
  },
};

export default rule;
