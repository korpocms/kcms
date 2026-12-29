import path from "node:path";
import type {
  ArchitectureRule,
  Violation,
} from "../../infrastructure/architecture-rule";
import { packageFiles } from "../../infrastructure/design-system";
import {
  lineOf,
  moduleReferences,
  packageSourceFiles,
  relativeTo,
  resolveModule,
} from "../../infrastructure/source-files";

const APPLICATION_LIBRARIES = /^@tanstack\//;

/**
 * ARCH-16 for TypeScript: the files of the TypeScript packages in
 * dependencies.json never import application code, and the design system
 * never imports the application's routing and server state libraries.
 * Package files are read from disk, because the app tsconfig does not
 * include them. That the design system imports no other application code
 * follows from its units in the allow-list (ARCH-15).
 */
const rule: ArchitectureRule = {
  name: "PackagesDoNotUseApplicationCode",
  matrixId: "ARCH-16",
  message: {
    rule: "Code in the TypeScript packages of docs/architecture/dependencies.json, such as @kcms/plugin-api, never imports files below frontend/src. The design system in frontend/src/design-system never imports @tanstack packages.",
    why: "Packages are outside the module graph. The plugin contract is published and versioned on its own (ADR 011), and plugins install it without the application, so an import into frontend/src breaks them and ties the contract to internals that change freely. The design system must stay usable by any feature view and by plugins, and previewable from fixed states in Storybook (ADR 034): routing and server state (TanStack Router and Query) belong to the application, so a component that reads them works only inside the app.",
    howToFix:
      "Define what the package needs inside the package, as a type or a component prop, and let app adapt the application code to it. A design system component takes data and callbacks as props; the feature view gets them from its view model, which loads them through core/query.",
    bad: `// packages/plugin-api-ts/host-api.ts
import type { Logger } from "../../frontend/src/core/logging/public-api/logger";`,
    good: `// packages/plugin-api-ts/host-api.ts
export type PluginLogger = { info(message: string): void };`,
  },
  check(context) {
    const violations: Violation[] = [];
    for (const definition of context.graph.packages.values()) {
      for (const { file, syntax } of packageSourceFiles(
        context,
        definition.id,
      )) {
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
              file,
              detail: `line ${lineOf(reference.node)}: imports ${application}, which is application code (${definition.id})`,
            });
          }
        }
      }
    }
    for (const { file, syntax } of packageFiles(context)) {
      for (const reference of moduleReferences(syntax)) {
        if (
          reference.specifier !== null &&
          APPLICATION_LIBRARIES.test(reference.specifier)
        ) {
          violations.push({
            file,
            detail: `line ${lineOf(reference.node)}: imports ${reference.specifier}, which only the application may use`,
          });
        }
      }
    }
    return violations;
  },
};

export default rule;
