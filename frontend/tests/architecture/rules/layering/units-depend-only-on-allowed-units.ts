import path from "node:path";
import { extractGraph } from "archunit";
import { resolve, resolvePackageFile } from "../../infrastructure/allow-list";
import type {
  ArchitectureRule,
  Violation,
} from "../../infrastructure/architecture-rule";
import {
  moduleReferences,
  packageSourceFiles,
  relativeTo,
  resolveModule,
} from "../../infrastructure/source-files";
import {
  allowListFacts,
  checkDependency,
} from "../../infrastructure/unit-dependencies";

/**
 * ARCH-15: every import between units follows dependencies.json. Imports of
 * npm packages other than the @kcms packages are not governed by the
 * allow-list and are ignored. The allow-list also encodes the layer
 * direction, feature isolation, the plugin contract boundary, and the
 * @kcms/ui restriction, so this rule enforces those matrix rules too.
 *
 * The files of a layered package, such as @kcms/ui, are units too: they
 * are read from disk, and each import is resolved with the compiler
 * options of the tsconfig and checked against the uses of its layer.
 */
const rule: ArchitectureRule = {
  name: "UnitsDependOnlyOnAllowedUnits",
  matrixId: "ARCH-15",
  alsoEnforces: [
    "ARCH-02",
    "ARCH-03",
    "ARCH-04",
    "ARCH-05",
    "ARCH-06",
    "ARCH-11",
    "ARCH-16",
  ],
  message: {
    rule: "A unit may import only its own files and the units, packages, and package layers that docs/architecture/dependencies.json allows for it.",
    why: "The allow-list is the single source for which code may depend on which. It is checked for cycles, so code that stays within it keeps layers pointing downward and features independent of each other.",
    howToFix:
      "Import the allowed unit instead, usually the other module's public-api, or move the code into a unit the importer may use. If the dependency is really needed, change docs/architecture/dependencies.json and the ADR that explains it in the same change.",
    bad: `// features/members/presentation/view-models/use-members.ts
import { memberClient } from "../../data-access/member-client";`,
    good: `// features/members/presentation/view-models/use-members.ts
import { useMembersFacade } from "../../domain/public-api/members-facade";`,
  },
  async check(context) {
    const tsconfigDirectory = path.dirname(context.tsconfig);
    const violations = new Map<string, Violation>();

    for (const edge of await extractGraph(context.tsconfig, {
      clearCache: true,
    })) {
      if (edge.source === edge.target) {
        continue;
      }
      const source = relativeTo(
        context.sourceRoot,
        path.resolve(tsconfigDirectory, edge.source),
      );
      const sourceUnit =
        source === null ? null : resolve(context.graph, source);
      // Files outside every unit are reported by ARCH-01.
      if (source === null || sourceUnit === null) {
        continue;
      }

      const targetPath = path.resolve(tsconfigDirectory, edge.target);
      const detail = checkDependency(context, sourceUnit, targetPath);
      if (detail !== null) {
        violations.set(`${source}\0${detail}`, { file: source, detail });
      }
    }

    for (const definition of context.graph.packages.values()) {
      if (definition.layers.size === 0) {
        continue;
      }
      for (const { file, syntax } of packageSourceFiles(
        context,
        definition.id,
      )) {
        // Files outside every layer, such as tool configuration, are not
        // part of the package's code; importing them from a layer fails.
        const sourceUnit = resolvePackageFile(context.graph, file);
        if (sourceUnit === null) {
          continue;
        }
        for (const reference of moduleReferences(syntax)) {
          const targetPath =
            reference.specifier === null
              ? null
              : resolveModule(context, reference.specifier, syntax.fileName);
          const detail =
            targetPath === null
              ? null
              : checkDependency(context, sourceUnit, targetPath);
          if (detail !== null) {
            violations.set(`${file}\0${detail}`, { file, detail });
          }
        }
      }
    }

    return [...violations.values()].sort(
      (a, b) =>
        a.file.localeCompare(b.file) || a.detail.localeCompare(b.detail),
    );
  },
  facts: allowListFacts,
};

export default rule;
