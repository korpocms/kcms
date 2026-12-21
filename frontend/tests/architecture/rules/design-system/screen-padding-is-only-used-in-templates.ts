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
const SCREEN_PADDING = ["vars", "space", "screen"] as const;

/**
 * ARCH-23 for spacing: the gutter between page content and the screen
 * belongs to the page layout. Every access path counts: property and
 * element access, destructuring, aliases, and computed keys that can name
 * the screen group. Package files are read from disk, because the app
 * tsconfig does not include them.
 */
const rule: ArchitectureRule = {
  name: "ScreenPaddingIsOnlyUsedInTemplates",
  matrixId: "ARCH-23",
  message: {
    rule: "Only files in frontend/src/design-system/templates/ read vars.space.screen, directly, by destructuring, through an alias, or through a computed key.",
    why: "The screen tokens are the gutter between page content and the edge of the screen, which templates set once per page (ADR 034, woof demo). A component that adds its own screen gutter doubles it inside a template and stops lining up with the rest of the page.",
    howToFix:
      "Use vars.space.element for space inside a component and vars.space.stack for space between stacked items. Let the template that places the component add the screen gutter.",
    bad: `// organisms/member-list/org-member-list.css.ts
export const list = style({ paddingInline: vars.space.screen.regular });`,
    good: `// organisms/member-list/org-member-list.css.ts
export const list = style({ gap: vars.space.stack.regular });`,
  },
  check(context) {
    const violations: Violation[] = [];
    for (const { file, syntax, layer } of uiFiles(context)) {
      if (layer === TEMPLATES) {
        continue;
      }
      for (const access of tokenAccesses(syntax)) {
        if (!readsToken(access, SCREEN_PADDING)) {
          continue;
        }
        const verb = namesToken(access, SCREEN_PADDING) ? "reads" : "can read";
        violations.push({
          file,
          detail: `line ${lineOf(access.node)}: ${access.node.getText()} ${verb} vars.space.screen, which only templates may use`,
        });
      }
    }
    return violations;
  },
};

export default rule;
