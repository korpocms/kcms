import path from "node:path";
import { describe, test } from "vitest";
import {
  assertRulePasses,
  MATRIX,
  REPOSITORY_ROOT,
  RULES_DIRECTORY,
  sourceContext,
} from "./infrastructure/assertions";
import { loadRules } from "./infrastructure/rules";

const rules = await loadRules(
  RULES_DIRECTORY,
  path.join(REPOSITORY_ROOT, MATRIX),
);

describe("frontend source", () => {
  test.each(rules.map((rule) => [`${rule.matrixId} ${rule.name}`, rule]))(
    "%s",
    async (_, rule) => {
      await assertRulePasses(rule, sourceContext());
    },
  );
});
