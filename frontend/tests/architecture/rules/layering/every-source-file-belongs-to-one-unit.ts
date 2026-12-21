import { readdirSync } from "node:fs";
import { resolve } from "../../infrastructure/allow-list";
import type { ArchitectureRule } from "../../infrastructure/architecture-rule";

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
 */
const rule: ArchitectureRule = {
  name: "EverySourceFileBelongsToOneUnit",
  matrixId: "ARCH-01",
  message: {
    rule: "Every TypeScript file below frontend/src, except the entry file main.tsx, must be inside a unit that docs/architecture/dependencies.json declares.",
    why: "Dependency rules are written per unit. A file outside every unit is not covered by them, so it could import anything and be imported by anything.",
    howToFix:
      "Move the file into the unit it belongs to, for example features/<feature>/domain/model/, app/presentation/, or design-system/atoms/. If none fits, add the unit to docs/architecture/dependencies.json and its ADR first.",
    bad: `frontend/src/components/member-list.tsx
frontend/src/features/members/helpers/format.ts
frontend/src/design-system/helpers/format.ts`,
    good: `frontend/src/features/members/presentation/views/member-list.tsx
frontend/src/features/members/domain/model/format.ts
frontend/src/design-system/atoms/text/format.ts`,
  },
  check(context) {
    return readdirSync(context.sourceRoot, {
      recursive: true,
      encoding: "utf8",
    })
      .map((file) => file.split("\\").join("/"))
      .filter((file) => /\.tsx?$/.test(file) && file !== ENTRY_FILE)
      .filter((file) => resolve(context.graph, file) === null)
      .sort()
      .map((file) => ({ file, detail: "belongs to no unit" }));
  },
};

export default rule;
