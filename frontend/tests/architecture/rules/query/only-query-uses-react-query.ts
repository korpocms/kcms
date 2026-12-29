import { resolve } from "../../infrastructure/allow-list";
import type {
  ArchitectureRule,
  Violation,
} from "../../infrastructure/architecture-rule";
import {
  lineOf,
  moduleReferences,
  sourceFiles,
} from "../../infrastructure/source-files";

const MODULE = "query";

/** TanStack Query with its subpaths, such as `@tanstack/react-query/build`. */
const REACT_QUERY = /^@tanstack\/react-query(?:\/|$)/;

/**
 * ARCH-40: only the core query module refers to TanStack Query. Every kind
 * of reference counts: static, type, and dynamic imports, re-exports, and
 * require. Its unit tests may use the library as well.
 */
const rule: ArchitectureRule = {
  name: "OnlyQueryUsesReactQuery",
  matrixId: "ARCH-40",
  message: {
    rule: "@tanstack/react-query, with its types and subpaths, is imported only in core/query. This includes type imports, dynamic imports, and re-exports.",
    why: "TanStack Query learns of a failure only from a rejected promise and types it loosely. The core query module turns that into typed states and outcomes (ADR 037), cancels reads nobody needs, and never cancels changes. Code that uses the library directly has to reject its failures, can miss a case without a type error, and ties features to the library.",
    howToFix:
      "Define the data with defineRead or definePagedRead of core/query, and use its hooks: useRead, useReads, useLoadedRead, or usePagedRead to load, useChange to change, and useReadCache to update the cache. If something is missing, add it to core/query.",
    bad: `// features/members/presentation/view-models/use-members-view-model.ts
import { useQuery } from "@tanstack/react-query";
const members = useQuery({ queryKey: ["members"], queryFn: loadMembers });`,
    good: `// features/members/presentation/view-models/use-members-view-model.ts
import { useRead } from "../../../../core/query/public-api/use-read";
const members = useRead(membersRead(facade));`,
  },
  check(context) {
    const violations: Violation[] = [];
    for (const { file, syntax } of sourceFiles(context)) {
      if (resolve(context.graph, file)?.core === MODULE) {
        continue;
      }
      for (const { specifier, node } of moduleReferences(syntax)) {
        if (specifier !== null && REACT_QUERY.test(specifier)) {
          violations.push({
            file,
            detail: `line ${lineOf(node)}: imports ${specifier}, which only core/${MODULE} may use`,
          });
        }
      }
    }
    return violations;
  },
};

export default rule;
