import { readdirSync } from "node:fs";
import path from "node:path";
import { resolve, resolvePackageFile } from "../../infrastructure/allow-list";
import type {
  ArchitectureRule,
  CheckContext,
  Violation,
} from "../../infrastructure/architecture-rule";
import { filesOnDisk } from "../../infrastructure/source-files";

/**
 * The frontend entry file, directly in the source root. It is the only
 * file outside every unit: it mounts app/composition (ADR 026), and the
 * shared resolution cases resolve it to no unit.
 */
const ENTRY_FILE = "main.tsx";

/**
 * ARCH-01: every source file belongs to exactly one unit. The resolver
 * picks one unit per path, so a file is covered at most once; this rule
 * checks that it is covered at all.
 *
 * The layers of a layered package, such as @kcms/ui, are units too. Its
 * source directories are the directories its layers lie in, such as
 * packages/ui/src; every file in them must belong to a layer. Files
 * elsewhere in the package, such as tool configuration, are not source.
 */
const rule: ArchitectureRule = {
  name: "EverySourceFileBelongsToOneUnit",
  matrixId: "ARCH-01",
  message: {
    rule: "Every TypeScript file below frontend/src, except the entry file main.tsx, must be inside a unit that docs/architecture/dependencies.json declares. Every TypeScript file in the source directory of a layered package, such as packages/ui/src, must be inside one of its layers.",
    why: "Dependency rules are written per unit. A file outside every unit is not covered by them, so it could import anything and be imported by anything.",
    howToFix:
      "Move the file into the unit it belongs to, for example features/<feature>/domain/model/ or app/presentation/, or into the layer of the package it belongs to, for example packages/ui/src/atoms/. If none fits, add the unit or layer to docs/architecture/dependencies.json and its ADR first.",
    bad: `frontend/src/components/member-list.tsx
frontend/src/features/members/helpers/format.ts
packages/ui/src/helpers/format.ts`,
    good: `frontend/src/features/members/presentation/views/member-list.tsx
frontend/src/features/members/domain/model/format.ts
packages/ui/src/atoms/text/format.ts`,
  },
  check(context) {
    const sourceViolations = readdirSync(context.sourceRoot, {
      recursive: true,
      encoding: "utf8",
    })
      .map((file) => file.split("\\").join("/"))
      .filter((file) => /\.tsx?$/.test(file) && file !== ENTRY_FILE)
      .filter((file) => resolve(context.graph, file) === null)
      .sort()
      .map((file) => ({ file, detail: "belongs to no unit" }));
    return [...sourceViolations, ...packageViolations(context)];
  },
};

export default rule;

/**
 * The files in the source directories of layered packages that belong to
 * no layer. Paths are relative to the repository root.
 */
function packageViolations(context: CheckContext): Violation[] {
  const violations: Violation[] = [];
  for (const definition of context.graph.packages.values()) {
    const sourceDirectories = new Set(
      [...definition.layers.values()].map((layer) =>
        path.posix.dirname(layer.path),
      ),
    );
    for (const directory of [...sourceDirectories].sort()) {
      const prefix = `${definition.path}/${directory}`;
      for (const { file } of filesOnDisk(
        path.join(context.repositoryRoot, prefix),
      )) {
        const repositoryPath = `${prefix}/${file}`;
        if (resolvePackageFile(context.graph, repositoryPath) === null) {
          violations.push({
            file: repositoryPath,
            detail: `belongs to no layer of ${definition.id}`,
          });
        }
      }
    }
  }
  return violations;
}
