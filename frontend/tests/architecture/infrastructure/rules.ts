import { readdirSync } from "node:fs";
import path from "node:path";
import type { ArchitectureRule } from "./architecture-rule";
import { loadMatrix } from "./matrix";

export const MATRIX_ID = /^ARCH-\d{2}$/;

/**
 * A rule file below a rules directory and what it default-exports. The
 * file is relative to the directory and uses forward slashes.
 */
export type RuleFile = {
  readonly file: string;
  readonly exported: unknown;
};

/**
 * Imports every file below the directory that is not a test. Unlike
 * loadRules, it accepts files that are no valid rule, so the meta rules
 * can report them.
 */
export async function readRuleFiles(directory: string): Promise<RuleFile[]> {
  const files = readdirSync(directory, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".ts") && !file.endsWith(".test.ts"))
    .map((file) => file.split(path.sep).join("/"))
    .sort();

  const ruleFiles: RuleFile[] = [];
  for (const file of files) {
    const module: { default?: unknown } = await import(
      path.join(directory, file)
    );
    ruleFiles.push({ file, exported: module.default });
  }
  return ruleFiles;
}

/**
 * Loads every rule below the directory: each file that is not a test
 * default-exports one rule, the file name is the rule name in kebab-case,
 * and the rule enforces only IDs that the rule matrix lists. Rules are
 * found on disk, so a new rule cannot be forgotten. The meta rules check
 * the rest of each rule.
 */
export async function loadRules(
  directory: string,
  matrixFile: string,
): Promise<ArchitectureRule[]> {
  const matrix = loadMatrix(matrixFile);
  const rules: ArchitectureRule[] = [];
  for (const { file, exported } of await readRuleFiles(directory)) {
    if (!isArchitectureRule(exported)) {
      throw new Error(
        `Rule file "${file}" does not default-export an architecture rule.`,
      );
    }
    if (kebabCase(exported.name) !== path.basename(file, ".ts")) {
      throw new Error(
        `Rule "${exported.name}" must live in a file named "${kebabCase(exported.name)}.ts", not "${file}".`,
      );
    }
    if (!MATRIX_ID.test(exported.matrixId)) {
      throw new Error(
        `Rule "${exported.name}" has an invalid matrix ID "${exported.matrixId}".`,
      );
    }
    for (const id of enforcedIds(exported)) {
      if (!matrix.has(id)) {
        throw new Error(
          `Rule "${exported.name}" enforces ${id}, which the rule matrix does not list.`,
        );
      }
    }
    rules.push(exported);
  }
  return rules;
}

/**
 * Whether a value has the shape of an architecture rule. Its message is
 * not checked here.
 */
export function isArchitectureRule(value: unknown): value is ArchitectureRule {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const rule = value as Record<string, unknown>;
  return (
    typeof rule.name === "string" &&
    typeof rule.matrixId === "string" &&
    typeof rule.message === "object" &&
    rule.message !== null &&
    typeof rule.check === "function"
  );
}

/**
 * The matrix ID of the rule followed by the IDs it also enforces.
 */
export function enforcedIds(rule: ArchitectureRule): string[] {
  return [rule.matrixId, ...(rule.alsoEnforces ?? [])];
}

export function kebabCase(name: string): string {
  return name.replace(/(?<!^)([A-Z])/g, "-$1").toLowerCase();
}
