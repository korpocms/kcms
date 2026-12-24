// Allowed: a unit test may import vitest.
import { expect, test } from "vitest";
import { consoleLogger } from "./console-logger";

test("logs", () => {
  expect(consoleLogger).toBeDefined();
});
