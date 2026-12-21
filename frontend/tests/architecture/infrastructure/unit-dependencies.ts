import path from "node:path";
import {
  allowedTargets,
  describeTarget,
  describeUnit,
  type ResolvedUnit,
  resolve,
  resolvePackageFile,
  targetMatches,
} from "./allow-list";
import type { CheckContext, Violation } from "./architecture-rule";
import { relativeTo } from "./source-files";

/**
 * The allow-list check of a single dependency (ARCH-15), shared by every
 * rule that finds dependencies between units.
 */

/**
 * Returns why the source unit may not depend on the target file, or null
 * if it may. Files outside the source root count only if they belong to a
 * package of the allow-list; npm packages other than the @kcms packages
 * are not governed by it.
 */
export function checkDependency(
  context: CheckContext,
  source: ResolvedUnit,
  targetPath: string,
): string | null {
  const target = relativeTo(context.sourceRoot, targetPath);
  if (target === null) {
    const packageId = packageOf(context, targetPath);
    if (packageId === null || packageId === source.unitId) {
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

/**
 * Facts for a failure: what the units of the offending files may use.
 * Files of packages are relative to the repository root.
 */
export function allowListFacts(
  context: CheckContext,
  violations: readonly Violation[],
): string {
  const units = new Map<string, ResolvedUnit>();
  for (const violation of violations) {
    const unit =
      resolve(context.graph, violation.file) ??
      resolvePackageFile(context.graph, violation.file);
    if (unit !== null) {
      units.set(describeUnit(unit), unit);
    }
  }
  const lines = [...units].map(([label, unit]) => {
    const allowed = allowedTargets(context.graph, unit).map(describeTarget);
    return `- ${label}: own unit${allowed.map((target) => `, ${target}`).join("")}`;
  });
  return `Allowed for the offending units (docs/architecture/dependencies.json):\n${lines.join("\n")}`;
}

function sameUnit(a: ResolvedUnit, b: ResolvedUnit): boolean {
  return a.unitId === b.unitId && a.feature === b.feature && a.core === b.core;
}

/**
 * The ID of the allow-list package a file outside the source root belongs
 * to: by its declared path, or by its module name when it is installed in
 * node_modules. Null for a file of no package.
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
