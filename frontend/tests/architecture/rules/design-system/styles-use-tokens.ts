import ts from "typescript";
import type {
  ArchitectureRule,
  Violation,
} from "../../infrastructure/architecture-rule";
import { lineOf } from "../../infrastructure/source-files";
import {
  isStyleFile,
  stringTexts,
  styleNumbers,
  uiFiles,
} from "../../infrastructure/styles";

const PRIMITIVES = "primitives";

/**
 * Literal visual values in a string. A pattern with a group reports the
 * group, otherwise the whole match. Percentages and unitless numbers in
 * strings, such as `calc(100% - …)`, are allowed.
 */
const LITERALS: readonly { readonly kind: string; readonly pattern: RegExp }[] =
  [
    {
      kind: "a colour",
      pattern: /#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})\b/i,
    },
    { kind: "a colour", pattern: /\b(?:rgba?|hsla?|oklch)\(/i },
    // A colour mix with a named colour; the colours of a mix of tokens are
    // substitutions, which leaves only the colour space and percentages.
    {
      kind: "a colour",
      pattern:
        /\bcolor-mix\(\s*in\s+[a-z-]+(?:\s+(?:shorter|longer|increasing|decreasing)\s+hue)?\s*,[^)]*?(?<![\w-])(?!\d)([a-z][a-z-]*)/i,
    },
    { kind: "a gradient", pattern: /[a-z-]*-gradient\(/i },
    {
      kind: "a length",
      pattern: /(?<![\w#-])-?(?:\d+\.?\d*|\.\d+)(?:px|rem|em|vh|vw|ch|pt)\b/i,
    },
  ];

const ALLOWED_NUMBERS: ReadonlySet<string> = new Set(["0", "1"]);

/**
 * ARCH-23: components take every visual value from the design tokens.
 * Style files outside primitives contain no literal colours, lengths, or
 * gradients, and no numbers other than 0 and 1, and no component sets an
 * inline style. Package files are read from disk, because the app tsconfig
 * does not include them.
 */
const rule: ArchitectureRule = {
  name: "StylesUseTokens",
  matrixId: "ARCH-23",
  message: {
    rule: "In frontend/src/design-system outside primitives/, *.css.ts files contain no string with a colour (#hex, rgb(), rgba(), hsl(), hsla(), oklch(), or a named colour in color-mix()), a length with a unit (px, rem, em, vh, vw, ch, pt), or a gradient, and no number other than 0 and 1 as a style value; template literals count as strings, percentages are allowed. No *.tsx file sets the style attribute.",
    why: "Every visual value has one source (ADR 034): primitives hold the raw values, tokens give them a meaning per theme. A literal in a component looks right in one theme and breaks in the other, and a later colour configuration or spacing change misses it. vanilla-extract turns numbers into pixels, so unitless values such as font weights come from tokens too. An inline style bypasses the style files and the tokens altogether.",
    howToFix:
      "Use the token for the value's meaning, such as vars.color.primary or vars.space.element.regular. If no token fits, add one to tokens/contract.css.ts with a value from primitives/ in tokens/light.ts and tokens/dark.ts. Move inline styles into the component's *.css.ts file and select them with a role.",
    bad: `// atoms/badge/atom-badge.css.ts
export const badge = style({ color: "#4c1d95", padding: "4px", fontWeight: 600 });`,
    good: `// atoms/badge/atom-badge.css.ts
export const badge = style({
  color: vars.color.primary,
  padding: vars.space.element.compact,
  fontWeight: vars.font.weight.label,
});`,
  },
  check(context) {
    const violations: Violation[] = [];
    for (const { file, syntax, layer } of uiFiles(context)) {
      if (layer === PRIMITIVES) {
        continue;
      }
      if (isStyleFile(file)) {
        for (const { node, text } of stringTexts(syntax)) {
          for (const { kind, pattern } of LITERALS) {
            const match = pattern.exec(text);
            if (match !== null) {
              violations.push({
                file,
                detail: `line ${lineOf(node)}: "${match[1] ?? match[0]}" is ${kind}; use a token`,
              });
            }
          }
        }
        for (const number of styleNumbers(syntax)) {
          if (!ALLOWED_NUMBERS.has(number.text)) {
            violations.push({
              file,
              detail: `line ${lineOf(number)}: the number ${number.text} is a style value; use a token`,
            });
          }
        }
      } else if (file.endsWith(".tsx")) {
        for (const attribute of styleAttributes(syntax)) {
          violations.push({
            file,
            detail: `line ${lineOf(attribute)}: sets the style attribute; style in a *.css.ts file with tokens`,
          });
        }
      }
    }
    return violations;
  },
};

export default rule;

function styleAttributes(syntax: ts.SourceFile): ts.JsxAttribute[] {
  const attributes: ts.JsxAttribute[] = [];
  const visit = (node: ts.Node): void => {
    if (
      ts.isJsxAttribute(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === "style"
    ) {
      attributes.push(node);
    }
    ts.forEachChild(node, visit);
  };
  visit(syntax);
  return attributes;
}
