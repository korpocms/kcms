import path from "node:path";
import { describe, expect, test } from "vitest";
import { assertNoViolations } from "./infrastructure/assertions";
import {
  compareViolations,
  expectedViolations,
  fixtureContext,
} from "./infrastructure/fixtures";
import { loadRules } from "./infrastructure/rules";

const rules = await loadRules(path.join(import.meta.dirname, "rules"));

/**
 * Every rule runs on the fixture tree and must report exactly the
 * violations in fixtures/expected/<rule-name>.json: forbidden cases are
 * found, allowed cases stay silent.
 */
describe("fixtures", () => {
  test.each(rules.map((rule) => [`${rule.matrixId} ${rule.name}`, rule]))(
    "%s reports exactly the expected violations",
    async (_, rule) => {
      const violations = await rule.check(fixtureContext());

      expect(compareViolations(violations, expectedViolations(rule))).toEqual({
        missing: [],
        unexpected: [],
      });
      expect(() => assertNoViolations(rule, violations)).toThrow(
        new RegExp(`^\\[${rule.matrixId}\\] ${rule.name}: `),
      );
    },
  );
});
