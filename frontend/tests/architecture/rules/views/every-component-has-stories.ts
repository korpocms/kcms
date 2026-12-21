import { readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import type {
  ArchitectureRule,
  Violation,
} from "../../infrastructure/architecture-rule";
import {
  type Component,
  designSystemFiles,
  exportedComponents,
  LAYER_PREFIXES,
  propsOf,
  propsTypeOf,
} from "../../infrastructure/design-system";
import {
  APP_PRESENTATION_UNIT,
  pageComponents,
  presentationFiles,
  siblingStories,
  VIEWS_UNIT,
} from "../../infrastructure/presentation";
import { lineOf } from "../../infrastructure/source-files";

/**
 * The folders whose types name the variations and the status of a
 * component: roles/ and state/ (ADR 034).
 */
const VARIATION_FOLDERS = ["roles", "state"];

/**
 * A component to preview: the file it lives in, as reported, its absolute
 * path, and the type checker of its program.
 */
type PreviewedComponent = {
  readonly file: string;
  readonly fileName: string;
  readonly component: Component;
  readonly checker: ts.TypeChecker;
};

/**
 * ARCH-26 for the stories: every component of the atomic layers of
 * the design system (atoms, molecules, organisms, templates), every component of a
 * feature view, and every *Page component of app/presentation has a
 * stories file next to its file, named <file>.stories.tsx. Where a prop's
 * declared type is a type from a roles/ or state/ folder, the stories file
 * contains every string literal of that union, so each variation and
 * status is previewed and screenshot-tested. The literals are looked up
 * as string literals anywhere in the stories file.
 */
const rule: ArchitectureRule = {
  name: "EveryComponentHasStories",
  matrixId: "ARCH-26",
  message: {
    rule: "Every exported component of the atoms, molecules, organisms, and templates of frontend/src/design-system, every exported component of a feature view, and every *Page component of app/presentation has a stories file <file>.stories.tsx next to its file. For every prop typed with a union of string literals from a roles/ or state/ folder, that stories file uses every literal of the union.",
    why: "Stories are where components and screens are previewed, checked with axe in both themes, and compared with screenshot baselines (ADR 034). A component without stories, or a role or state no story shows, ships without any of these checks, and its look can change unnoticed.",
    howToFix:
      "Add <file>.stories.tsx next to the component with a story for every role and state value, such as one story per ButtonRole. For views, templates, and pages, set parameters: { screenshot: { widths: [390, 1280] } } in the meta.",
    bad: `// atoms/button/atom-button.tsx, appearance?: ButtonRole ("primary" | "danger")
// atoms/button/atom-button.stories.tsx
export const Primary: Story = { args: { appearance: "primary" } };`,
    good: `// atoms/button/atom-button.stories.tsx
export const Primary: Story = { args: { appearance: "primary" } };
export const Danger: Story = { args: { appearance: "danger" } };`,
  },
  check(context) {
    const components: PreviewedComponent[] = [];
    for (const { file, syntax, checker } of designSystemFiles(context, [
      ...LAYER_PREFIXES.keys(),
    ])) {
      for (const component of exportedComponents(syntax, checker)) {
        components.push({
          file,
          fileName: syntax.fileName,
          component,
          checker,
        });
      }
    }
    for (const view of presentationFiles(context, new Set([VIEWS_UNIT]))) {
      for (const component of exportedComponents(view.syntax, view.checker)) {
        components.push({
          file: view.file,
          fileName: view.syntax.fileName,
          component,
          checker: view.checker,
        });
      }
    }
    for (const page of presentationFiles(
      context,
      new Set([APP_PRESENTATION_UNIT]),
    )) {
      for (const component of pageComponents(page)) {
        components.push({
          file: page.file,
          fileName: page.syntax.fileName,
          component,
          checker: page.checker,
        });
      }
    }

    const violations: Violation[] = [];
    for (const { file, fileName, component, checker } of components) {
      const at = `line ${lineOf(component.declaration)}: ${component.name}`;
      const stories = siblingStories(fileName);
      if (stories === null) {
        violations.push({
          file,
          detail: `${at} has no stories in ${path.basename(fileName, ".tsx")}.stories.tsx`,
        });
        continue;
      }
      const used = stringLiterals(stories);
      for (const variation of variations(component, checker)) {
        for (const literal of variation.literals) {
          if (!used.has(literal)) {
            violations.push({
              file,
              detail: `${at}: no story uses "${literal}" of ${variation.type} (prop ${variation.prop})`,
            });
          }
        }
      }
    }
    return violations;
  },
};

export default rule;

/**
 * A prop whose type is a union of string literals from a roles/ or state/
 * folder.
 */
type Variation = {
  readonly prop: string;
  readonly type: string;
  readonly literals: readonly string[];
};

function variations(
  component: Component,
  checker: ts.TypeChecker,
): Variation[] {
  const props = propsTypeOf(component, checker);
  if (props === null) {
    return [];
  }
  const found: Variation[] = [];
  for (const prop of propsOf(props, checker)) {
    for (const declaration of prop.declarations ?? []) {
      if (
        !ts.isPropertySignature(declaration) ||
        declaration.type === undefined
      ) {
        continue;
      }
      for (const reference of typeReferences(declaration.type)) {
        const variation = variationOf(prop.name, reference, checker);
        if (variation !== null) {
          found.push(variation);
        }
      }
    }
  }
  return found;
}

/**
 * The type references of a prop's type, also inside a union such as
 * `ButtonRole | undefined`.
 */
function typeReferences(type: ts.TypeNode): ts.TypeReferenceNode[] {
  if (ts.isTypeReferenceNode(type)) {
    return [type];
  }
  if (ts.isUnionTypeNode(type) || ts.isParenthesizedTypeNode(type)) {
    return ts.isUnionTypeNode(type)
      ? type.types.flatMap(typeReferences)
      : typeReferences(type.type);
  }
  return [];
}

function variationOf(
  prop: string,
  reference: ts.TypeReferenceNode,
  checker: ts.TypeChecker,
): Variation | null {
  const symbol = checker.getSymbolAtLocation(reference.typeName);
  if (symbol === undefined) {
    return null;
  }
  const target =
    symbol.flags & ts.SymbolFlags.Alias
      ? checker.getAliasedSymbol(symbol)
      : symbol;
  const declaration = target.declarations?.[0];
  if (
    declaration === undefined ||
    !ts.isTypeAliasDeclaration(declaration) ||
    !path
      .dirname(declaration.getSourceFile().fileName)
      .split(/[\\/]/)
      .some((segment) => VARIATION_FOLDERS.includes(segment))
  ) {
    return null;
  }
  const type = checker.getDeclaredTypeOfSymbol(target);
  const members = type.isUnion() ? type.types : [type];
  const literals = members.flatMap((member) =>
    member.isStringLiteral() ? [member.value] : [],
  );
  return literals.length === 0 ? null : { prop, type: target.name, literals };
}

/**
 * The texts of every string literal in the file.
 */
function stringLiterals(fileName: string): Set<string> {
  const syntax = ts.createSourceFile(
    fileName,
    readFileSync(fileName, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const literals = new Set<string>();
  const visit = (node: ts.Node): void => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      literals.add(node.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(syntax);
  return literals;
}
