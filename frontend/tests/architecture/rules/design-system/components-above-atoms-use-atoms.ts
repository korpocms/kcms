import ts from "typescript";
import type {
  ArchitectureRule,
  Violation,
} from "../../infrastructure/architecture-rule";
import { lineOf } from "../../infrastructure/source-files";
import { uiFiles } from "../../infrastructure/styles";

const LAYERS: ReadonlySet<string> = new Set([
  "molecules",
  "organisms",
  "templates",
]);

/**
 * The HTML elements that atoms wrap: text, form controls, links, media,
 * and inline formatting. Structural elements such as div, section, ul,
 * and li stay allowed above the atoms, because they only arrange atoms.
 */
const ATOM_ELEMENTS: ReadonlySet<string> = new Set([
  "span",
  "p",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "label",
  "input",
  "textarea",
  "select",
  "option",
  "button",
  "a",
  "img",
  "picture",
  "svg",
  "path",
  "video",
  "strong",
  "em",
  "small",
  "code",
  "pre",
  "blockquote",
]);

/**
 * ARCH-23 above the atoms: molecules, organisms, and templates render text,
 * controls, links, and media only through atoms (woof demo:
 * NoRawComposeComponents). Package files are read from disk, because the
 * app tsconfig does not include them.
 */
const rule: ArchitectureRule = {
  name: "ComponentsAboveAtomsUseAtoms",
  matrixId: "ARCH-23",
  message: {
    rule: `The *.tsx files of molecules/, organisms/, and templates/ in frontend/src/design-system render none of the HTML elements that atoms wrap: ${[...ATOM_ELEMENTS].join(", ")}. Structural elements such as div, section, header, footer, main, nav, aside, ul, ol, and li are allowed.`,
    why: "Atoms are the only place where text, controls, links, and media get their tokens, roles, and accessible behaviour (ADR 034). A raw element above the atoms has none of them, so it looks and behaves differently from the same thing elsewhere, and a change to the atom misses it.",
    howToFix:
      "Render the atom for the element, such as AtomText with the element role instead of <h2> or <span>. If no atom fits, add one in atoms/ with a role for the variation.",
    bad: `// molecules/field-summary/mol-field-summary.tsx
<div>
  <span className={label}>{props.label}</span>
  <AtomText text={props.value} font="body" />
</div>`,
    good: `// molecules/field-summary/mol-field-summary.tsx
<div className={layout}>
  <AtomText text={props.label} font="label" color="muted" />
  <AtomText text={props.value} font="body" />
</div>`,
  },
  check(context) {
    const violations: Violation[] = [];
    for (const { file, syntax, layer } of uiFiles(context)) {
      if (layer === null || !LAYERS.has(layer) || !file.endsWith(".tsx")) {
        continue;
      }
      const visit = (node: ts.Node): void => {
        if (
          (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
          ts.isIdentifier(node.tagName) &&
          ATOM_ELEMENTS.has(node.tagName.text)
        ) {
          violations.push({
            file,
            detail: `line ${lineOf(node)}: renders <${node.tagName.text}>, which an atom wraps in ${layer}`,
          });
        }
        ts.forEachChild(node, visit);
      };
      visit(syntax);
    }
    return violations;
  },
};

export default rule;
