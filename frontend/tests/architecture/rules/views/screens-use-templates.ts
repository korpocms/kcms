import ts from "typescript";
import type {
  ArchitectureRule,
  CheckContext,
  Violation,
} from "../../infrastructure/architecture-rule";
import {
  type Component,
  jsxElements,
  LAYER_PREFIXES,
} from "../../infrastructure/design-system";
import {
  APP_PRESENTATION_UNIT,
  componentOfTag,
  designSystemLayerOf,
  ENTRY_UNIT,
  pageComponents,
  presentationFiles,
  returnedExpressions,
  sourcePathOf,
  unitOf,
  VIEWS_UNIT,
} from "../../infrastructure/presentation";
import { lineOf, program } from "../../infrastructure/source-files";

const TEMPLATES = "templates";
const TEMPLATE_PREFIX = LAYER_PREFIXES.get(TEMPLATES) ?? "Template";

/**
 * ARCH-24 for whole screens: what fills the screen is a template of the
 * design system. The screens are the views that the entry screens of a
 * feature render, found through the type checker, and the *Page
 * components of app/presentation. Each returns a Template* element of
 * the design system from every return statement; views branch only with a switch
 * (ViewsBranchOnlyWithExhaustiveSwitch), so every branch is a return.
 */
const rule: ArchitectureRule = {
  name: "ScreensUseTemplates",
  matrixId: "ARCH-24",
  message: {
    rule: "Every view that an entry screen in features/<feature>/presentation/entry renders, and every *Page component in app/presentation, returns an element of a Template* component from the templates layer of the design system in every return statement.",
    why: "Templates own the page layout: the screen padding, the width of the content, and how it adapts between a phone and a desktop (ADR 034). A screen without a template lays itself out on its own, so screens drift apart and a layout change misses it.",
    howToFix:
      "Return a template from the screen and pass the content into its slots, such as <TemplateCenteredContent content={…} />. Return a template in every case of the switch. If no template fits, add one to the templates layer of the design system.",
    bad: `export function MembersView(props: { state: MembersState }): ReactElement {
  return <OrgEmptyState glyph={glyphs.info} title={…} message={…} />;
}`,
    good: `export function MembersView(props: { state: MembersState }): ReactElement {
  return <TemplateCenteredContent content={<OrgEmptyState … />} />;
}`,
  },
  check(context) {
    const screens = new Map<string, { file: string; component: Component }>();
    for (const entry of presentationFiles(context, new Set([ENTRY_UNIT]))) {
      for (const element of jsxElements(entry.syntax, entry.checker)) {
        if (element.intrinsic) {
          continue;
        }
        const view = componentOfTag(element.node.tagName, entry.checker);
        const file =
          view === null ? null : sourcePathOf(context, view.declaration);
        if (
          view !== null &&
          file !== null &&
          unitOf(context, view.declaration) === VIEWS_UNIT
        ) {
          screens.set(`${file}#${view.name}`, { file, component: view });
        }
      }
    }
    for (const page of presentationFiles(
      context,
      new Set([APP_PRESENTATION_UNIT]),
    )) {
      for (const component of pageComponents(page)) {
        screens.set(`${page.file}#${component.name}`, {
          file: page.file,
          component,
        });
      }
    }

    const checker = program(context).getTypeChecker();
    const violations: Violation[] = [];
    for (const { file, component } of [...screens.values()].sort((a, b) =>
      `${a.file}#${a.component.name}`.localeCompare(
        `${b.file}#${b.component.name}`,
      ),
    )) {
      const returned = returnedExpressions(component.declaration);
      if (returned.length === 0) {
        violations.push({
          file,
          detail: `line ${lineOf(component.declaration)}: ${component.name} returns no template`,
        });
      }
      for (const expression of returned) {
        const problem = notATemplate(context, expression, checker);
        if (problem !== null) {
          violations.push({
            file,
            detail: `line ${lineOf(expression ?? component.declaration)}: ${component.name} returns ${problem} instead of a ${TEMPLATE_PREFIX}* element`,
          });
        }
      }
    }
    return violations;
  },
};

export default rule;

/**
 * What the returned expression is if it is no element of a template of
 * the design system, or null if it is one.
 */
function notATemplate(
  context: CheckContext,
  expression: ts.Expression | null,
  checker: ts.TypeChecker,
): string | null {
  if (expression === null) {
    return "nothing";
  }
  let value = expression;
  while (ts.isParenthesizedExpression(value)) {
    value = value.expression;
  }
  const opening = ts.isJsxElement(value)
    ? value.openingElement
    : ts.isJsxSelfClosingElement(value)
      ? value
      : null;
  if (opening === null) {
    return "a value that is no element";
  }
  const element = `<${opening.tagName.getText()}>`;
  const component = componentOfTag(opening.tagName, checker);
  if (component === null || !component.name.startsWith(TEMPLATE_PREFIX)) {
    return element;
  }
  return designSystemLayerOf(context, component.declaration) === TEMPLATES
    ? null
    : element;
}
