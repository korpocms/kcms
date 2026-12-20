import path from "node:path";
import { extractGraph } from "archunit";
import {
  allowedTargets,
  describeTarget,
  describeUnit,
  type ResolvedUnit,
  resolve,
  targetMatches,
} from "../../infrastructure/allow-list";
import type {
  ArchitectureRule,
  CheckContext,
  Violation,
} from "../../infrastructure/architecture-rule";

/**
 * ARCH-15: every import between units follows dependencies.json. Imports of
 * npm packages other than the @kcms packages are not governed by the
 * allow-list and are ignored.
 */
const rule: ArchitectureRule = {
  name: "UnitsDependOnlyOnAllowedUnits",
  matrixId: "ARCH-15",
  message: {
    rule: "A unit may import only its own files and the units and packages that docs/architecture/dependencies.json allows for it.",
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
      const source = relativeToRoot(
        context,
        path.resolve(tsconfigDirectory, edge.source),
      );
      const sourceUnit =
        source === null ? null : resolve(context.graph, source);
      // Files outside every unit are reported by ARCH-01.
      if (source === null || sourceUnit === null) {
        continue;
      }

      const targetPath = path.resolve(tsconfigDirectory, edge.target);
      const detail = checkTarget(context, sourceUnit, targetPath);
      if (detail !== null) {
        violations.set(`${source}\0${detail}`, { file: source, detail });
      }
    }

    return [...violations.values()].sort(
      (a, b) =>
        a.file.localeCompare(b.file) || a.detail.localeCompare(b.detail),
    );
  },
  facts(context, violations) {
    const units = new Map<string, ResolvedUnit>();
    for (const violation of violations) {
      const unit = resolve(context.graph, violation.file);
      if (unit !== null) {
        units.set(describeUnit(unit), unit);
      }
    }
    const lines = [...units].map(([label, unit]) => {
      const allowed = allowedTargets(context.graph, unit).map(describeTarget);
      return `- ${label}: own unit${allowed.map((target) => `, ${target}`).join("")}`;
    });
    return `Allowed for the offending units (docs/architecture/dependencies.json):\n${lines.join("\n")}`;
  },
};

export default rule;

/**
 * Returns why the import is forbidden, or null if it is allowed.
 */
function checkTarget(
  context: CheckContext,
  source: ResolvedUnit,
  targetPath: string,
): string | null {
  const target = relativeToRoot(context, targetPath);
  if (target === null) {
    const packageId = packageOf(context, targetPath);
    if (packageId === null) {
      return null;
    }
    const allowed = allowedTargets(context.graph, source).some(
      (candidate) => candidate.kind === "package" && candidate.id === packageId,
    );
    return allowed
      ? null
      : `imports ${packageId}, which ${describeUnit(source)} may not use`;
  }

  const targetUnit = resolve(context.graph, target);
  if (targetUnit === null) {
    return `imports ${target}, which belongs to no unit`;
  }
  if (sameUnit(source, targetUnit)) {
    return null;
  }
  const allowed = allowedTargets(context.graph, source).some((candidate) =>
    targetMatches(candidate, targetUnit),
  );
  return allowed
    ? null
    : `imports ${target} (${describeUnit(targetUnit)}), which ${describeUnit(source)} may not use`;
}

function sameUnit(a: ResolvedUnit, b: ResolvedUnit): boolean {
  return a.unitId === b.unitId && a.feature === b.feature && a.core === b.core;
}

/**
 * The path relative to the source root with forward slashes, or null if
 * the file is outside it.
 */
function relativeToRoot(context: CheckContext, file: string): string | null {
  const relative = path.relative(context.sourceRoot, file);
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    return null;
  }
  return relative.split(path.sep).join("/");
}

/**
 * The allow-list package a file outside the source root belongs to: by its
 * declared path, or by its module name when it is installed in
 * node_modules.
 */
function packageOf(context: CheckContext, file: string): string | null {
  const normalized = file.split(path.sep).join("/");
  for (const definition of context.graph.packages.values()) {
    const directory = path.join(context.repositoryRoot, definition.path);
    const relative = path.relative(directory, file);
    if (!relative.startsWith("..") && !path.isAbsolute(relative)) {
      return definition.id;
    }
    if (
      definition.module !== null &&
      normalized.includes(`/node_modules/${definition.module}/`)
    ) {
      return definition.id;
    }
  }
  return null;
}
