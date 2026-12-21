import ts from "typescript";
import type {
  ArchitectureRule,
  Violation,
} from "../../infrastructure/architecture-rule";
import {
  exportedDeclarations,
  packageFiles,
} from "../../infrastructure/design-system";
import { lineOf } from "../../infrastructure/source-files";

/**
 * ARCH-22: a role names a visual variation and nothing more. The type
 * checker resolves the alias, so a role may combine other roles as long
 * as the result is a union of string literals.
 */
const rule: ArchitectureRule = {
  name: "RolesCarryNoFeatureData",
  matrixId: "ARCH-22",
  message: {
    rule: 'Every file in a roles/ folder of frontend/src/design-system exports only type aliases that are a string literal or a union of string literals, such as "title" | "body". No objects, functions, React nodes, icons, numbers, or values.',
    why: "A role chooses one of a fixed set of looks. If it carried data, such as a label, an icon, or a callback, components would grow feature logic and one-off variations, and the role would stop being a short, reviewable list of what the design system offers.",
    howToFix:
      "Make the role a union of string literals that name the variations. Pass the data the component shows, such as a text or an icon, as a separate prop.",
    bad: `// design-system/atoms/badge/roles/badge-tone-role.ts
export type BadgeToneRole = { color: string; icon: ReactNode };`,
    good: `// design-system/atoms/badge/roles/badge-tone-role.ts
export type BadgeToneRole = "neutral" | "success" | "danger";`,
  },
  check(context) {
    const violations: Violation[] = [];
    for (const { file, syntax, checker } of packageFiles(context)) {
      if (!file.split("/").slice(0, -1).includes("roles")) {
        continue;
      }
      for (const { name, symbol, declaration } of exportedDeclarations(
        syntax,
        checker,
      )) {
        const line = lineOf(declaration);
        if (!ts.isTypeAliasDeclaration(declaration)) {
          violations.push({
            file,
            detail: `line ${line}: exports ${name}, which is no type alias`,
          });
        } else if (
          !isStringLiteralUnion(checker.getDeclaredTypeOfSymbol(symbol))
        ) {
          violations.push({
            file,
            detail: `line ${line}: ${name} is not a union of string literals`,
          });
        }
      }
    }
    return violations;
  },
};

export default rule;

function isStringLiteralUnion(type: ts.Type): boolean {
  const members = type.isUnion() ? type.types : [type];
  return members.every(
    (member) =>
      member.isStringLiteral() && !(member.flags & ts.TypeFlags.EnumLiteral),
  );
}
