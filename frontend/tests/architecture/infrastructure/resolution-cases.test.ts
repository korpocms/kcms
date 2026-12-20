import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import {
  loadGraph,
  type ResolvedUnit,
  resolve,
  resolvePackageFile,
} from "./allow-list";
import { ALLOW_LIST, REPOSITORY_ROOT } from "./assertions";

type ResolutionCase = {
  path: string;
  relativeTo?: "repository";
  unit: string | null;
  feature?: string;
  core?: string;
};

function cases(): ResolutionCase[] {
  const data: unknown = JSON.parse(
    readFileSync(
      path.join(REPOSITORY_ROOT, "tools/architecture/resolution-cases.json"),
      "utf8",
    ),
  );
  const typescript =
    typeof data === "object" && data !== null && "typescript" in data
      ? data.typescript
      : undefined;
  if (!Array.isArray(typescript) || typescript.length === 0) {
    throw new Error(
      'Resolution cases for "typescript" must be a non-empty list.',
    );
  }
  return typescript as ResolutionCase[];
}

/**
 * The TypeScript resolver must agree with the shared vectors that the PHP
 * resolver is tested against.
 */
test.each(
  cases().map((resolutionCase) => [resolutionCase.path, resolutionCase]),
)("resolves %s", (_, resolutionCase) => {
  const expected: ResolvedUnit | null =
    resolutionCase.unit === null
      ? null
      : {
          unitId: resolutionCase.unit,
          feature: resolutionCase.feature ?? null,
          core: resolutionCase.core ?? null,
        };

  const graph = loadGraph(ALLOW_LIST, "typescript");
  expect(
    resolutionCase.relativeTo === "repository"
      ? resolvePackageFile(graph, resolutionCase.path)
      : resolve(graph, resolutionCase.path),
  ).toEqual(expected);
});
