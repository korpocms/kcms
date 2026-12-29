import path from "node:path";
import { describe, expect, test } from "vitest";
import {
  allowedTargets,
  describeTarget,
  discover,
  expandedEdges,
  loadGraph,
  parseAllowList,
  resolvePackageFile,
} from "./allow-list";
import { ALLOW_LIST } from "./assertions";
import { FIXTURE_ROOT } from "./fixtures";
import { formatMessage } from "./lint-rule-message";

const graph = loadGraph(ALLOW_LIST, "typescript");

function minimalAllowList(typescript: unknown): unknown {
  return { description: "Test", version: 1, graphs: { typescript } };
}

const minimalGraph = {
  root: "src",
  units: { "app:composition": "app/composition" },
  packages: {},
  core: {},
  allow: {},
};

const pluginApiPackage = {
  path: "packages/plugin-api-ts",
  module: "@kcms/plugin-api",
};

describe("parseAllowList", () => {
  test("accepts a minimal graph", () => {
    expect(
      parseAllowList(minimalAllowList(minimalGraph)).has("typescript"),
    ).toBe(true);
  });

  test.each([
    [
      "an unknown field",
      { ...minimalGraph, extra: true },
      /unknown fields: extra/,
    ],
    [
      "an allow field that is no object",
      { ...minimalGraph, allow: [] },
      /"graphs.typescript.allow" must be an object/,
    ],
    [
      "an allow entry for an undeclared unit",
      { ...minimalGraph, allow: { "app:unknown": [] } },
      /"app:unknown" is not a declared unit/,
    ],
    [
      "a unit path with a trailing slash",
      { ...minimalGraph, units: { "app:composition": "app/composition/" } },
      /must be a relative path/,
    ],
    [
      "a package with layers",
      {
        ...minimalGraph,
        packages: { "package:plugin-api": { ...pluginApiPackage, layers: {} } },
      },
      /unknown fields: layers/,
    ],
  ])("rejects %s", (_, typescript, error) => {
    expect(() => parseAllowList(minimalAllowList(typescript))).toThrow(error);
  });
});

describe("packages", () => {
  const parsed = parseAllowList(
    minimalAllowList({
      ...minimalGraph,
      packages: { "package:plugin-api": pluginApiPackage },
      allow: { "app:composition": ["package:plugin-api"] },
    }),
  ).get("typescript");
  if (parsed === undefined) {
    throw new Error("The test graph has no typescript graph.");
  }

  test("adds an edge to an allowed package", () => {
    expect(expandedEdges(parsed)).toEqual([
      { from: "app:composition", to: "package:plugin-api" },
    ]);
  });

  test("resolves package files to their package", () => {
    expect(
      resolvePackageFile(parsed, "packages/plugin-api-ts/src/plugin-api.ts"),
    ).toEqual({ unitId: "package:plugin-api", feature: null, core: null });
    expect(resolvePackageFile(parsed, "frontend/src/main.tsx")).toBeNull();
  });
});

describe("expandedEdges", () => {
  const edges = expandedEdges(graph);

  test("splits a core module into public API and internal nodes", () => {
    expect(edges).toContainEqual({
      from: "core:logging:public-api",
      to: "core:logging:internal",
    });
    expect(edges).toContainEqual({
      from: "core:logging:internal",
      to: "core:clock:public-api",
    });
  });

  test("leaves restricted modules out of layer selectors", () => {
    expect(edges).toContainEqual({
      from: "app:composition",
      to: "core:network:public-api",
    });
    expect(edges).not.toContainEqual({
      from: "app:composition",
      to: "core:plugin-loader:public-api",
    });
    expect(edges).toContainEqual({
      from: "app:plugins",
      to: "core:plugin-loader:public-api",
    });
  });
});

describe("allowedTargets", () => {
  test("limits feature selectors to the same feature", () => {
    const targets = allowedTargets(graph, {
      unitId: "feature:data-access",
      feature: "members",
      core: null,
    }).map(describeTarget);

    expect(targets).toEqual([
      "feature:domain.ports (members)",
      "feature:domain.model (members)",
      "core:public-api (network)",
      "core:public-api (storage)",
      "core:public-api (clock)",
      "core:public-api (logging)",
      "core:public-api (query)",
      "core:public-api (search-query)",
      "core:public-api (theme)",
      "core:public-api (result)",
    ]);
  });

  test("lets an app unit reach every feature", () => {
    expect(
      allowedTargets(graph, {
        unitId: "app:workflows",
        feature: null,
        core: null,
      }),
    ).toContainEqual({
      kind: "unit",
      unitId: "feature:domain.public-api",
      feature: null,
      core: null,
    });
  });

  test("lets a core public API use its internal unit but not the reverse", () => {
    const publicApi = allowedTargets(graph, {
      unitId: "core:public-api",
      feature: null,
      core: "plugin-loader",
    }).map(describeTarget);
    const internal = allowedTargets(graph, {
      unitId: "core:internal",
      feature: null,
      core: "plugin-loader",
    }).map(describeTarget);

    expect(publicApi).toEqual([
      "core:internal (plugin-loader)",
      "core:public-api (network)",
      "core:public-api (logging)",
      "package:plugin-api",
    ]);
    expect(internal).toEqual(publicApi.slice(1));
  });
});

test("discover lists the feature and core directories on disk", () => {
  expect(discover(graph, path.join(FIXTURE_ROOT, "src"))).toEqual({
    features: ["alpha", "beta"],
    coreModules: ["logging", "network", "plugin-loader", "query", "storage"],
  });
});

test("formatMessage uses the layout of the PHP rules", () => {
  const message = {
    rule: "Rule.",
    why: "Why.",
    howToFix: "Fix.",
    bad: "bad()",
    good: "good()",
  };

  expect(formatMessage("SomeRule", "ARCH-00", message, "Facts.")).toBe(
    "[ARCH-00] SomeRule: Rule.\n\nWHY: Why.\n\nHOW TO FIX: Fix.\n\nFacts.\n\n✗ BAD:\nbad()\n\n✓ GOOD:\ngood()",
  );
  expect(formatMessage("SomeRule", "ARCH-00", message)).not.toContain("\n\n\n");
  expect(() =>
    formatMessage("SomeRule", "ARCH-00", { ...message, why: " " }),
  ).toThrow('Lint rule message field "why" must not be empty.');
});
