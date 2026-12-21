import type {
  ArchitectureRule,
  Violation,
} from "../../infrastructure/architecture-rule";
import { lineOf } from "../../infrastructure/source-files";
import {
  namesToken,
  readsToken,
  tokenAccesses,
  uiFiles,
} from "../../infrastructure/styles";

const TEMPLATES = "templates";
const ELEMENT_SPACING = ["vars", "space", "element"] as const;

/**
 * ARCH-23 for page layouts: templates space their content with the screen
 * and stack tokens and leave the space inside components to the
 * components. Every access path counts, as in
 * ScreenPaddingIsOnlyUsedInTemplates. Package files are read from disk,
 * because the app tsconfig does not include them.
 */
const rule: ArchitectureRule = {
  name: "TemplatesPadWithScreenRoles",
  matrixId: "ARCH-23",
  message: {
    rule: "Files in frontend/src/design-system/templates/ never read vars.space.element, directly, by destructuring, through an alias, or through a computed key.",
    why: "The element tokens are the space inside a component, such as the padding of a button. A template that uses them ties the page gutter to component internals, so the page and its components change together when only one should (ADR 034, woof demo).",
    howToFix:
      "Use vars.space.screen for the gutter between the page content and the screen, and vars.space.stack for the space between the sections of the page.",
    bad: `// templates/list-page/template-list-page.css.ts
export const page = style({ padding: vars.space.element.regular });`,
    good: `// templates/list-page/template-list-page.css.ts
export const page = style({ padding: vars.space.screen.regular });`,
  },
  check(context) {
    const violations: Violation[] = [];
    for (const { file, syntax, layer } of uiFiles(context)) {
      if (layer !== TEMPLATES) {
        continue;
      }
      for (const access of tokenAccesses(syntax)) {
        if (!readsToken(access, ELEMENT_SPACING)) {
          continue;
        }
        const verb = namesToken(access, ELEMENT_SPACING) ? "reads" : "can read";
        violations.push({
          file,
          detail: `line ${lineOf(access.node)}: ${access.node.getText()} ${verb} vars.space.element, which templates must not use`,
        });
      }
    }
    return violations;
  },
};

export default rule;
