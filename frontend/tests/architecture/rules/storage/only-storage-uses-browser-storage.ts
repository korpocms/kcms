import { resolve } from "../../infrastructure/allow-list";
import type {
  ArchitectureRule,
  Violation,
} from "../../infrastructure/architecture-rule";
import { globalReferences } from "../../infrastructure/global-references";
import { lineOf, sourceFiles } from "../../infrastructure/source-files";

const MODULE = "storage";

const STORAGE_GLOBALS: ReadonlySet<string> = new Set([
  "localStorage",
  "sessionStorage",
  "indexedDB",
]);

/**
 * ARCH-13: the browser storage APIs are used only in the internal unit of
 * the core storage module. The type checker resolves each name, so
 * `window.localStorage` and `globalThis.indexedDB` count, and a local
 * variable with the same name does not.
 */
const rule: ArchitectureRule = {
  name: "OnlyStorageUsesBrowserStorage",
  matrixId: "ARCH-13",
  message: {
    rule: "The browser storage globals localStorage, sessionStorage, and indexedDB, also through window or globalThis, are used only in core/storage/internal.",
    why: "The core storage module scopes keys to the user and plugin, deletes the data on logout, and degrades to no value when storage is unavailable (ADR 012). Code that uses browser storage directly bypasses that, so its data outlives the session on shared computers and its keys can collide.",
    howToFix:
      "Use the public-api of the core storage module through the facade or view model that needs it. Keep only UI state there, never business or personal data.",
    bad: `// features/members/presentation/view-models/use-member-filter.ts
const filter = localStorage.getItem("member-filter");`,
    good: `// features/members/presentation/view-models/use-member-filter.ts
const filter = uiStore.read("member-filter");`,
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
        STORAGE_GLOBALS,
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
