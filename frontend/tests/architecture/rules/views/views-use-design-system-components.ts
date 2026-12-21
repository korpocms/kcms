import ts from "typescript";
import type {
  ArchitectureRule,
  CheckContext,
  Violation,
} from "../../infrastructure/architecture-rule";
import {
  exportedLayers,
  isHiddenLibrary,
  jsxElements,
  layerOf,
} from "../../infrastructure/design-system";
import { viewFiles } from "../../infrastructure/presentation";
import {
  lineOf,
  moduleReferences,
  relativeTo,
  resolveModule,
} from "../../infrastructure/source-files";

const STYLING_ATTRIBUTES = new Set(["className", "style"]);

/**
 * Specifiers of style sheets: plain CSS and its preprocessors, and
 * vanilla-extract style files.
 */
const STYLE_SHEET = /\.(css|scss|sass|less)$|\.css\.ts$/;

/**
 * ARCH-24: views and app/presentation compose only the components of the
 * design system. Their `.tsx` files, without stories and messages, render
 * no intrinsic element, set no className or style, and import no style
 * sheet, no vanilla-extract, no React Aria, and no layer of the design
 * system that it does not export, such as its tokens or primitives. The
 * last also follows from ARCH-15; this rule reports it with the reason.
 */
const rule: ArchitectureRule = {
  name: "ViewsUseDesignSystemComponents",
  matrixId: "ARCH-24",
  message: {
    rule: "The .tsx files of feature views and app/presentation, except stories and messages, render no intrinsic HTML or SVG element, set no className or style attribute, and import no style sheet (*.css, *.css.ts), no @vanilla-extract/*, no React Aria (react-aria, react-aria-components, react-stately, @react-aria/*), and no layer of the design system that it does not export, such as primitives or tokens.",
    why: "The design system is the only place where markup gets its tokens, roles, and accessible behaviour (ADR 034). A view that renders its own elements or styles looks and behaves differently from every other screen, misses the dark theme and contrast checks, and is not changed when the design system is.",
    howToFix:
      "Render the components of the design system instead: a template for the page, organisms, molecules, and atoms for its content. If no component fits, add one to the design system with a role for the variation and stories, then use it.",
    bad: `// features/members/presentation/views/members-view.tsx
import { vars } from "../../../../design-system/tokens/contract.css.ts";
return <section className="list" style={{ padding: vars.space.screen.regular }}>…</section>;`,
    good: `// features/members/presentation/views/members-view.tsx
import { TemplateCenteredContent } from "../../../../design-system/templates/centered-content/template-centered-content.tsx";
return <TemplateCenteredContent content={<OrgEmptyState … />} />;`,
  },
  check(context) {
    const violations: Violation[] = [];
    for (const { file, syntax, checker } of viewFiles(context)) {
      for (const reference of moduleReferences(syntax)) {
        const problem = forbiddenImport(
          context,
          reference.specifier,
          syntax.fileName,
        );
        if (problem !== null) {
          violations.push({
            file,
            detail: `line ${lineOf(reference.node)}: imports ${reference.specifier}, ${problem}`,
          });
        }
      }
      for (const element of jsxElements(syntax, checker)) {
        if (element.intrinsic) {
          violations.push({
            file,
            detail: `line ${lineOf(element.node)}: renders the intrinsic element <${element.name}>`,
          });
        }
        for (const attribute of element.node.attributes.properties) {
          if (
            ts.isJsxAttribute(attribute) &&
            STYLING_ATTRIBUTES.has(attribute.name.getText())
          ) {
            violations.push({
              file,
              detail: `line ${lineOf(attribute)}: sets ${attribute.name.getText()} on <${element.name}>`,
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
 * Why a view may not import the specifier, or null if it may.
 */
function forbiddenImport(
  context: CheckContext,
  specifier: string | null,
  containingFile: string,
): string | null {
  if (specifier === null) {
    return null;
  }
  if (STYLE_SHEET.test(specifier)) {
    return "a style sheet";
  }
  if (isHiddenLibrary(specifier)) {
    return "a library that the design system hides";
  }
  const target = resolveModule(context, specifier, containingFile);
  const file = target === null ? null : relativeTo(context.sourceRoot, target);
  const layer = file === null ? null : layerOf(context, file);
  if (layer === null) {
    return null;
  }
  return exportedLayers(context).some((candidate) => candidate.name === layer)
    ? null
    : "a part of the design system that it does not export";
}
