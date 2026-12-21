import type { ArchitectureRule } from "../../infrastructure/architecture-rule";
import { suffixedTypeViolations } from "../../infrastructure/design-system";

/**
 * ARCH-22: roles, the named visual variations of a component, live in a
 * roles/ folder next to the component, and that folder holds nothing else.
 */
const rule: ArchitectureRule = {
  name: "RolesLiveInRolesFolder",
  matrixId: "ARCH-22",
  message: {
    rule: "Every type named *Role in frontend/src/design-system lives in a roles/ folder directly inside a component folder, such as atoms/text/roles/. Every file in a roles/ folder exports only types named *Role.",
    why: "Roles are the only way to vary how a component looks. Keeping them in one known place per component makes every variation easy to find and review, and keeps values, helpers, and styles out of the public contract that plugins import.",
    howToFix:
      "Move the role type to <layer>/<component>/roles/<name>-role.ts, one role per file. Move anything else out of the roles/ folder: styles to the component's *.css.ts, status types to its state/ folder.",
    bad: `// design-system/atoms/text/atom-text.tsx
export type TextFontRole = "title" | "body";`,
    good: `// design-system/atoms/text/roles/text-font-role.ts
export type TextFontRole = "title" | "body";`,
  },
  check(context) {
    return suffixedTypeViolations(context, "roles", "Role");
  },
};

export default rule;
