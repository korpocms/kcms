import path from "node:path";
import ts from "typescript";
import { type ResolvedUnit, resolve } from "../../infrastructure/allow-list";
import type {
  ArchitectureRule,
  CheckContext,
  Violation,
} from "../../infrastructure/architecture-rule";
import {
  lineOf,
  type ModuleReference,
  moduleReferences,
  resolveModule,
  sourceFiles,
} from "../../infrastructure/source-files";
import {
  allowListFacts,
  checkDependency,
} from "../../infrastructure/unit-dependencies";

/**
 * The units that may load code lazily: app/composition for code splitting
 * and the plugin loader for plugin bundles. Only the plugin loader may use
 * a computed specifier, because plugin bundle URLs are known only at
 * runtime; plugin code is outside the allow-list (ARCH-10).
 */
const DYNAMIC_IMPORT_UNITS = [
  {
    unitId: "app:composition",
    core: null,
    label: "app/composition",
    allowsComputedSpecifier: false,
  },
  {
    unitId: "core:internal",
    core: "plugin-loader",
    label: "core/plugin-loader/internal",
    allowsComputedSpecifier: true,
  },
];

/**
 * ARCH-15: every dependency is a static import that the allow-list check
 * can see. Re-exports, import() type expressions, and CommonJS require
 * hide or bypass dependencies; dynamic imports are allowed only where code
 * is loaded lazily, with a literal specifier whose target the allow-list
 * permits. The plugin loader may also import computed plugin bundle URLs.
 */
const rule: ArchitectureRule = {
  name: "ImportsAreStatic",
  matrixId: "ARCH-15",
  message: {
    rule: "Files import other modules only with static import declarations. Re-exports (export … from), import() type expressions, and require are forbidden. A dynamic import() is allowed only in app/composition and core/plugin-loader/internal, with a string literal whose target docs/architecture/dependencies.json allows; only core/plugin-loader/internal may import a computed plugin bundle URL.",
    why: "The allow-list check reads import declarations. A re-export makes a file a second door to another unit, so importers depend on code they do not name; import() types, require, and computed import() hide dependencies from the check entirely.",
    howToFix:
      "Import from the file that declares what you need, with import or import type. Load code lazily only from app/composition, for example a route screen, with a literal path that the allow-list permits.",
    bad: `// features/members/domain/public-api/index.ts
export * from "./members-facade";
// features/members/domain/internal/member-service.ts
type Member = import("../model/member").Member;`,
    good: `// app/presentation/routes.tsx
import { MembersScreen } from "../../features/members/presentation/entry/members-screen";
// features/members/domain/internal/member-service.ts
import type { Member } from "../model/member";`,
  },
  check(context) {
    const violations: Violation[] = [];
    for (const { file, syntax } of sourceFiles(context)) {
      const unit = resolve(context.graph, file);
      for (const reference of moduleReferences(syntax)) {
        const problem = referenceProblem(context, unit, reference);
        if (problem !== null) {
          violations.push({
            file,
            detail: `line ${lineOf(reference.node)}: ${problem}`,
          });
        }
      }
    }
    return violations;
  },
  facts: allowListFacts,
};

export default rule;

function referenceProblem(
  context: CheckContext,
  unit: ResolvedUnit | null,
  reference: ModuleReference,
): string | null {
  const specifier =
    reference.specifier === null
      ? "a computed specifier"
      : `"${reference.specifier}"`;
  switch (reference.kind) {
    case "import":
      return ts.isImportEqualsDeclaration(reference.node)
        ? `imports ${specifier} with import = require; use an import declaration`
        : null;
    case "export-from":
      return `re-exports from ${specifier}; import from the declaring file instead`;
    case "import-type":
      return `uses the type import(${specifier}); use import type`;
    case "require":
      return `calls require(${specifier}); use an import declaration`;
    case "dynamic-import":
      return dynamicImportProblem(context, unit, reference, specifier);
  }
}

function dynamicImportProblem(
  context: CheckContext,
  unit: ResolvedUnit | null,
  reference: ModuleReference,
  specifier: string,
): string | null {
  const allowedUnit = DYNAMIC_IMPORT_UNITS.find(
    (candidate) =>
      unit !== null &&
      candidate.unitId === unit.unitId &&
      candidate.core === unit.core,
  );
  if (unit === null || allowedUnit === undefined) {
    return `imports ${specifier} dynamically; only ${DYNAMIC_IMPORT_UNITS.map((candidate) => candidate.label).join(" and ")} may`;
  }
  if (reference.specifier === null) {
    return allowedUnit.allowsComputedSpecifier
      ? null
      : `imports ${specifier} dynamically; use a string literal`;
  }
  const containingFile = reference.node.getSourceFile().fileName;
  const target = resolveModule(context, reference.specifier, containingFile);
  if (target === null) {
    // Bare specifiers name npm packages, which the allow-list does not
    // govern; plugin modules are checked by ARCH-10.
    return reference.specifier.startsWith(".")
      ? `imports "${reference.specifier}" dynamically, which cannot be resolved from ${path.basename(containingFile)}`
      : null;
  }
  const problem = checkDependency(context, unit, target);
  return problem === null ? null : `dynamically ${problem}`;
}
