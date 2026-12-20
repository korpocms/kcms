import { readdirSync } from "node:fs";
import path from "node:path";
import type { ArchitectureRule } from "./architecture-rule";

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
 * default-exports one rule, and the file name is the rule name in
 * kebab-case. Rules are found on disk, so a new rule cannot be forgotten.
 * The rule RulesSelfExplain checks the rest of each rule.
 */
export async function loadRules(
  directory: string,
): Promise<ArchitectureRule[]> {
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

export function kebabCase(name: string): string {
  return name.replace(/(?<!^)([A-Z])/g, "-$1").toLowerCase();
}
