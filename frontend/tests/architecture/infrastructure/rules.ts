import { readdirSync } from "node:fs";
import path from "node:path";
import type { ArchitectureRule } from "./architecture-rule";

const MATRIX_ID = /^ARCH-\d{2}$/;

/**
 * Loads every rule below the directory: each file that is not a test
 * default-exports one rule, and the file name is the rule name in
 * kebab-case. Rules are found on disk, so a new rule cannot be forgotten.
 */
export async function loadRules(
  directory: string,
): Promise<ArchitectureRule[]> {
  const files = readdirSync(directory, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".ts") && !file.endsWith(".test.ts"))
    .sort();

  const rules: ArchitectureRule[] = [];
  for (const file of files) {
    const module: { default?: ArchitectureRule } = await import(
      path.join(directory, file)
    );
    const rule = module.default;
    if (rule === undefined) {
      throw new Error(`Rule file "${file}" has no default export.`);
    }
    if (kebabCase(rule.name) !== path.basename(file, ".ts")) {
      throw new Error(
        `Rule "${rule.name}" must live in a file named "${kebabCase(rule.name)}.ts", not "${file}".`,
      );
    }
    if (!MATRIX_ID.test(rule.matrixId)) {
      throw new Error(
        `Rule "${rule.name}" has an invalid matrix ID "${rule.matrixId}".`,
      );
    }
    rules.push(rule);
  }
  return rules;
}

export function kebabCase(name: string): string {
  return name.replace(/(?<!^)([A-Z])/g, "-$1").toLowerCase();
}
