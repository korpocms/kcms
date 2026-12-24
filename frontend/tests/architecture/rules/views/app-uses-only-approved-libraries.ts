import type {
  ArchitectureRule,
  Violation,
} from "../../infrastructure/architecture-rule";
import { designSystemDirectory } from "../../infrastructure/design-system";
import {
  lineOf,
  moduleReferences,
  sourceFiles,
} from "../../infrastructure/source-files";

/**
 * The npm packages that code outside the design system may import. None of
 * them renders UI of its own. A new entry needs a reason in ADR 002.
 */
const APPROVED_LIBRARIES = [
  "react",
  "react-dom",
  "@tanstack/react-query",
  "@tanstack/react-router",
  "@kcms/plugin-api",
];

/** Packages that only stories may import. */
const STORY_LIBRARIES = ["storybook", "@storybook"];

/** Packages that only unit tests may import. */
const TEST_LIBRARIES = ["vitest"];

/**
 * ARCH-24: outside the design system, the frontend reaches UI only through
 * the design system. Its files import npm packages only from a short list
 * of non-UI libraries, so a date picker, a component kit such as Radix, or
 * a styling library enters the app only as a design system component.
 */
const rule: ArchitectureRule = {
  name: "AppUsesOnlyApprovedLibraries",
  matrixId: "ARCH-24",
  message: {
    rule: `Files in frontend/src outside frontend/src/design-system import npm packages only from ${APPROVED_LIBRARIES.join(", ")}, in *.stories.tsx files also from storybook and @storybook/*, and in *.test.ts files also from vitest. Every other library, above all UI libraries such as date pickers, component kits, and styling libraries, is used only inside the design system.`,
    why: "The design system is the only place where UI gets its tokens, roles, accessible behaviour, and German locale (ADR 034). A library used directly in a feature brings its own look and API, misses the dark theme and contrast checks, and leaks its types into code and plugin contracts that the design system keeps stable.",
    howToFix:
      "Wrap the library in a design system component, usually an atom with roles for its variations and stories, and use that component instead. If the library renders no UI, such as a parser, add it to APPROVED_LIBRARIES in this rule and record why in ADR 002.",
    bad: `// features/events/presentation/views/event-form-view.tsx
import { DayPicker } from "react-day-picker";`,
    good: `// features/events/presentation/views/event-form-view.tsx
import { MolDateField } from "../../../../design-system/molecules/date-field/mol-date-field.tsx";`,
  },
  check(context) {
    const designSystem = `${designSystemDirectory(context)}/`;
    const violations: Violation[] = [];
    for (const { file, syntax } of sourceFiles(context)) {
      if (file.startsWith(designSystem)) {
        continue;
      }
      const approved = approvedLibrariesOf(file);
      for (const reference of moduleReferences(syntax)) {
        const library = libraryOf(reference.specifier);
        if (
          library !== null &&
          !approved.some((name) => covers(name, library))
        ) {
          violations.push({
            file,
            detail: `line ${lineOf(reference.node)}: imports ${reference.specifier}, which is no approved library; use it through the design system`,
          });
        }
      }
    }
    return violations;
  },
};

export default rule;

/** The libraries a file may import, by its kind. */
function approvedLibrariesOf(file: string): string[] {
  if (file.endsWith(".stories.tsx")) {
    return [...APPROVED_LIBRARIES, ...STORY_LIBRARIES];
  }
  if (file.endsWith(".test.ts")) {
    return [...APPROVED_LIBRARIES, ...TEST_LIBRARIES];
  }
  return APPROVED_LIBRARIES;
}

/**
 * The npm package a bare specifier names, such as `@tanstack/react-query`
 * for `@tanstack/react-query/build`, or null for a relative specifier.
 */
function libraryOf(specifier: string | null): string | null {
  if (
    specifier === null ||
    specifier.startsWith(".") ||
    specifier.startsWith("/")
  ) {
    return null;
  }
  const parts = specifier.split("/");
  return specifier.startsWith("@")
    ? parts.slice(0, 2).join("/")
    : (parts[0] ?? specifier);
}

/** Whether an approved name, a package or a whole scope, covers the library. */
function covers(name: string, library: string): boolean {
  return library === name || library.startsWith(`${name}/`);
}
