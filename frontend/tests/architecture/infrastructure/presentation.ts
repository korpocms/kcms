import { existsSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { resolve } from "./allow-list";
import type { CheckContext } from "./architecture-rule";
import { type Component, exportedComponents, layerOf } from "./design-system";
import { program, relativeTo, sourceFiles } from "./source-files";

/**
 * Access to the presentation code that composes the design system for the
 * rules of ARCH-24 to ARCH-26: the feature views, the entry screens, and
 * app/presentation, with the type checker of the source's program.
 */

export const VIEWS_UNIT = "feature:presentation.views";
export const ENTRY_UNIT = "feature:presentation.entry";
export const APP_PRESENTATION_UNIT = "app:presentation";

/**
 * The units whose components the view rules check.
 */
const VIEW_UNITS: ReadonlySet<string> = new Set([
  VIEWS_UNIT,
  APP_PRESENTATION_UNIT,
]);

/**
 * A `.tsx` file of the source root with its unit. The file is relative to
 * the source root.
 */
export type PresentationFile = {
  readonly file: string;
  readonly unitId: string;
  readonly syntax: ts.SourceFile;
  readonly checker: ts.TypeChecker;
};

/**
 * The `.tsx` files of the units, without stories and without the files of
 * a messages/ folder, sorted by path.
 */
export function presentationFiles(
  context: CheckContext,
  units: ReadonlySet<string>,
): PresentationFile[] {
  const checker = program(context).getTypeChecker();
  const files: PresentationFile[] = [];
  for (const { file, syntax } of sourceFiles(context)) {
    const unitId = resolve(context.graph, file)?.unitId;
    if (
      unitId !== undefined &&
      units.has(unitId) &&
      file.endsWith(".tsx") &&
      !isStoriesFile(file) &&
      !file.split("/").includes("messages")
    ) {
      files.push({ file, unitId, syntax, checker });
    }
  }
  return files;
}

/**
 * The component files of feature views and app/presentation, which the
 * view rules check.
 */
export function viewFiles(context: CheckContext): PresentationFile[] {
  return presentationFiles(context, VIEW_UNITS);
}

/**
 * The `*Page` components of a file of app/presentation.
 */
export function pageComponents(file: PresentationFile): Component[] {
  return exportedComponents(file.syntax, file.checker).filter((component) =>
    component.name.endsWith("Page"),
  );
}

/**
 * Every function component declared at the top level of the file,
 * exported or not: a PascalCase function declaration or a PascalCase
 * constant initialised with a function.
 */
export function declaredComponents(syntax: ts.SourceFile): Component[] {
  const components: Component[] = [];
  for (const statement of syntax.statements) {
    if (
      ts.isFunctionDeclaration(statement) &&
      statement.name !== undefined &&
      isComponentName(statement.name.text)
    ) {
      components.push({ name: statement.name.text, declaration: statement });
    }
    if (!ts.isVariableStatement(statement)) {
      continue;
    }
    for (const declaration of statement.declarationList.declarations) {
      const initializer = declaration.initializer;
      if (
        ts.isIdentifier(declaration.name) &&
        isComponentName(declaration.name.text) &&
        initializer !== undefined &&
        (ts.isArrowFunction(initializer) ||
          ts.isFunctionExpression(initializer))
      ) {
        components.push({
          name: declaration.name.text,
          declaration: initializer,
        });
      }
    }
  }
  return components;
}

/**
 * The function component that a JSX tag refers to, followed through
 * imports, or null for an intrinsic element or a tag that is no function
 * component.
 */
export function componentOfTag(
  tag: ts.JsxTagNameExpression,
  checker: ts.TypeChecker,
): Component | null {
  const symbol = checker.getSymbolAtLocation(tag);
  if (symbol === undefined) {
    return null;
  }
  const target =
    symbol.flags & ts.SymbolFlags.Alias
      ? checker.getAliasedSymbol(symbol)
      : symbol;
  const declaration = target.declarations?.[0];
  if (declaration === undefined) {
    return null;
  }
  if (ts.isFunctionDeclaration(declaration)) {
    return { name: target.name, declaration };
  }
  const initializer = ts.isVariableDeclaration(declaration)
    ? declaration.initializer
    : undefined;
  return initializer !== undefined &&
    (ts.isArrowFunction(initializer) || ts.isFunctionExpression(initializer))
    ? { name: target.name, declaration: initializer }
    : null;
}

/**
 * The expressions a function returns: its expression body, or the
 * expressions of the return statements in its body, without those of
 * nested functions. A return without a value gives null.
 */
export function returnedExpressions(
  declaration: Component["declaration"],
): (ts.Expression | null)[] {
  const body = declaration.body;
  if (body === undefined) {
    return [];
  }
  if (!ts.isBlock(body)) {
    return [body];
  }
  const returned: (ts.Expression | null)[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isReturnStatement(node)) {
      returned.push(node.expression ?? null);
      return;
    }
    if (ts.isFunctionLike(node) || ts.isClassLike(node)) {
      return;
    }
    ts.forEachChild(node, visit);
  };
  ts.forEachChild(body, visit);
  return returned;
}

/**
 * The path of the file that declares the node, relative to the source
 * root, or null if it lies outside it.
 */
export function sourcePathOf(
  context: CheckContext,
  node: ts.Node,
): string | null {
  return relativeTo(context.sourceRoot, node.getSourceFile().fileName);
}

/**
 * The layer of the design system that declares the node, or null if the
 * design system does not declare it.
 */
export function designSystemLayerOf(
  context: CheckContext,
  node: ts.Node,
): string | null {
  const file = relativeTo(
    context.repositoryRoot,
    node.getSourceFile().fileName,
  );
  return file === null ? null : layerOf(context, file);
}

/**
 * The unit of the source root that declares the node, or null.
 */
export function unitOf(context: CheckContext, node: ts.Node): string | null {
  const file = sourcePathOf(context, node);
  return file === null ? null : (resolve(context.graph, file)?.unitId ?? null);
}

/**
 * The stories file next to a component file: `<name>.stories.tsx` for
 * `<name>.tsx`, if it exists. Both paths are absolute.
 */
export function siblingStories(fileName: string): string | null {
  const stories = path.join(
    path.dirname(fileName),
    `${path.basename(fileName, ".tsx")}.stories.tsx`,
  );
  return existsSync(stories) ? stories : null;
}

export function isStoriesFile(file: string): boolean {
  return /\.stories\.tsx?$/.test(file);
}

function isComponentName(name: string): boolean {
  return /^[A-Z]/.test(name);
}
