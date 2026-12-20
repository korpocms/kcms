import ts from "typescript";
import type {
  ArchitectureRule,
  Violation,
} from "../../infrastructure/architecture-rule";
import { viewFiles } from "../../infrastructure/presentation";
import { lineOf } from "../../infrastructure/source-files";

const LETTER = /\p{L}/u;

/**
 * ARCH-25: the text a user sees is chosen from a message catalogue where it
 * is presented. In the `.tsx` files of feature views and app/presentation,
 * without stories and messages, JSX text and string expressions among the
 * JSX children contain no letter, and no string literal or template
 * literal inside a JSX attribute, also in an object or array passed there,
 * stands where the type checker expects a `string`. A literal where a
 * union of string literals is expected, such as a role like
 * appearance="primary", is a choice, not text, and stays allowed. Text
 * built elsewhere in the file and passed through a variable is a review
 * rule.
 */
const rule: ArchitectureRule = {
  name: "PresentationTextComesFromMessages",
  matrixId: "ARCH-25",
  message: {
    rule: 'The .tsx files of feature views and app/presentation, except stories and messages, contain no JSX text with a letter, no string literal with a letter among JSX children, and no string or template literal inside a JSX attribute where the declared type is string (or includes string, such as ReactNode). Literals of a string-literal union, such as appearance="primary", are allowed.',
    why: "The app must be translatable (ADR 034). Text in a view cannot be translated, is missed when the wording changes, and mixes copy with layout. Message catalogues keep every text in one place per feature, typed for every locale, so a missing translation is a type error.",
    howToFix:
      "Add the text to the catalogue in the feature's presentation/messages (or app/presentation/messages), read it with useMessages(catalogue) in the view, and pass the message. Format numbers and dates with useFormat(). Values from the state are passed as they are.",
    bad: `<OrgEmptyState glyph={glyphs.info} title="Keine Mitglieder" message={\`\${count} Einträge\`} />`,
    good: `const messages = useMessages(membersMessages);
<OrgEmptyState glyph={glyphs.info} title={messages.emptyTitle} message={messages.emptyMessage} />`,
  },
  check(context) {
    const violations: Violation[] = [];
    for (const { file, syntax, checker } of viewFiles(context)) {
      const visit = (node: ts.Node, inAttribute: boolean): void => {
        if (ts.isJsxText(node) && LETTER.test(node.text)) {
          violations.push({
            file,
            detail: `line ${lineOf(node)}: renders the text "${node.text.trim()}"`,
          });
        } else if (isStringLiteral(node)) {
          const text = literalText(node);
          if (isJsxChild(node) && LETTER.test(text)) {
            violations.push({
              file,
              detail: `line ${lineOf(node)}: renders the text "${text}"`,
            });
          } else if (inAttribute && expectsString(node, checker)) {
            violations.push({
              file,
              detail: `line ${lineOf(node)}: passes the literal "${text}" where a string is expected`,
            });
          }
        }
        ts.forEachChild(node, (child) =>
          visit(child, inAttribute || ts.isJsxAttribute(node)),
        );
      };
      visit(syntax, false);
    }
    return violations;
  },
};

export default rule;

type StringLiteral =
  | ts.StringLiteral
  | ts.NoSubstitutionTemplateLiteral
  | ts.TemplateExpression;

function isStringLiteral(node: ts.Node): node is StringLiteral {
  return (
    ts.isStringLiteral(node) ||
    ts.isNoSubstitutionTemplateLiteral(node) ||
    ts.isTemplateExpression(node)
  );
}

function literalText(node: StringLiteral): string {
  return ts.isTemplateExpression(node)
    ? node.getText().slice(1, -1)
    : node.text;
}

/**
 * Whether the literal is a JSX child of its own, such as {"Text"}.
 */
function isJsxChild(node: StringLiteral): boolean {
  const parent = node.parent;
  return (
    ts.isJsxExpression(parent) &&
    (ts.isJsxElement(parent.parent) || ts.isJsxFragment(parent.parent))
  );
}

/**
 * Whether the type checker expects a string where the literal stands:
 * its contextual type is string or a union with string, as opposed to a
 * union of string literals.
 */
function expectsString(node: StringLiteral, checker: ts.TypeChecker): boolean {
  const type = checker.getContextualType(node);
  if (type === undefined) {
    return false;
  }
  const members = type.isUnion() ? type.types : [type];
  return members.some(
    (member) =>
      (member.flags & (ts.TypeFlags.String | ts.TypeFlags.TemplateLiteral)) !==
      0,
  );
}
