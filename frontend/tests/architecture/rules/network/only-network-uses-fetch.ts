import { resolve } from "../../infrastructure/allow-list";
import type {
  ArchitectureRule,
  Violation,
} from "../../infrastructure/architecture-rule";
import { globalReferences } from "../../infrastructure/global-references";
import { lineOf, sourceFiles } from "../../infrastructure/source-files";

const MODULE = "network";

/**
 * The browser APIs that send requests. sendBeacon is a member of
 * navigator, the others are globals.
 */
const NETWORK_GLOBALS: ReadonlySet<string> = new Set([
  "fetch",
  "XMLHttpRequest",
  "WebSocket",
  "EventSource",
  "sendBeacon",
]);

/**
 * ARCH-12 for TypeScript: the browser APIs that send requests are used
 * only in the internal unit of the core network module. The type checker
 * resolves each name, so `window.fetch` counts, and a local variable or a
 * method of the application's own types with the same name does not.
 */
const rule: ArchitectureRule = {
  name: "OnlyNetworkUsesFetch",
  matrixId: "ARCH-12",
  message: {
    rule: "fetch, XMLHttpRequest, WebSocket, EventSource, and navigator.sendBeacon, also through window or globalThis, are used only in core/network/internal.",
    why: "The core network module is the one place that sends requests: it adds authentication and error handling in one way for every feature, and it is the seam that stories and tests replace. A request sent anywhere else bypasses it, and a view that fetches can no longer be rendered from a fixed state.",
    howToFix:
      "Call the API through the feature's data-access unit, which uses the public-api of the core network module. Views and view models get data only through the facade.",
    bad: `// features/members/data-access/member-client.ts
const response = await fetch("/api/v1/members.list", { method: "POST" });`,
    good: `// features/members/data-access/member-client.ts
const members = await httpClient.call("members.list", {});`,
  },
  check(context) {
    const violations: Violation[] = [];
    for (const { file, syntax } of sourceFiles(context)) {
      const unit = resolve(context.graph, file);
      if (unit?.unitId === "core:internal" && unit.core === MODULE) {
        continue;
      }
      for (const reference of globalReferences(
        context,
        syntax,
        NETWORK_GLOBALS,
      )) {
        violations.push({
          file,
          detail: `line ${lineOf(reference.node)}: uses ${reference.name}, which only core/${MODULE}/internal may use`,
        });
      }
    }
    return violations;
  },
};

export default rule;
