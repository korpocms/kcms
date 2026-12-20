import path from "node:path";
import {
  allowedTargets,
  describeTarget,
  describeUnit,
  type PackageDefinition,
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
 * are not governed by it. In a layered package, the target file's layer
 * counts.
 */
export function checkDependency(
  context: CheckContext,
  source: ResolvedUnit,
  targetPath: string,
): string | null {
  const target = relativeTo(context.sourceRoot, targetPath);
  if (target === null) {
    const packageFile = packageFileOf(context, targetPath);
    if (packageFile === null) {
      return null;
    }
    const { definition, file, unit } = packageFile;
    if (unit === null) {
      return `imports ${file}, which belongs to no layer of ${definition.id}`;
    }
    if (sameUnit(source, unit)) {
      return null;
    }
    const allowed = allowedTargets(context.graph, source).some(
      (candidate) =>
        candidate.kind === "package" && candidate.id === unit.unitId,
    );
    if (allowed) {
      return null;
    }
    const imported =
      definition.layers.size === 0 ? unit.unitId : `${file} (${unit.unitId})`;
    return `imports ${imported}, which ${describeUnit(source)} may not use`;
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
 * The allow-list package a file outside the source root belongs to: by its
 * declared path, or by its module name when it is installed in
 * node_modules. The file is returned relative to the repository root, as
 * if it were in the package's declared path, with its unit: the package,
 * its layer, or null for a file in no layer of a layered package.
 */
function packageFileOf(
  context: CheckContext,
  file: string,
): {
  definition: PackageDefinition;
  file: string;
  unit: ResolvedUnit | null;
} | null {
  const normalized = file.split(path.sep).join("/");
  for (const definition of context.graph.packages.values()) {
    const directory = path.join(context.repositoryRoot, definition.path);
    const relative = path.relative(directory, file);
    let packagePath: string | null = null;
    if (!relative.startsWith("..") && !path.isAbsolute(relative)) {
      packagePath = relative.split(path.sep).join("/");
    } else if (definition.module !== null) {
      const installed = `/node_modules/${definition.module}/`;
      const index = normalized.indexOf(installed);
      if (index !== -1) {
        packagePath = normalized.slice(index + installed.length);
      }
    }
    if (packagePath !== null) {
      const repositoryPath = `${definition.path}/${packagePath}`;
      return {
        definition,
        file: repositoryPath,
        unit: resolvePackageFile(context.graph, repositoryPath),
      };
    }
  }
  return null;
}
