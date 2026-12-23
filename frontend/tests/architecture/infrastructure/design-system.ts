import path from "node:path";
import ts from "typescript";
import { resolve } from "./allow-list";
import type { CheckContext, Violation } from "./architecture-rule";
import { filesOnDisk, lineOf, program } from "./source-files";

/**
 * Access to the design system (ADR 034) for the rules of ARCH-22: its
 * layers, its files with their layer, its exported components with their
 * props, and the elements they render. Its files come from the program of
 * the context's tsconfig, so rules can use the type checker.
 */

const UNIT_PREFIX = "design-system:";

/**
 * A layer of the design system: a unit "design-system:<name>" with a path
 * relative to the source root. An exported layer is one that some unit
 * outside the design system may use.
 */
export type DesignSystemLayer = {
  readonly name: string;
  readonly path: string;
  readonly exported: boolean;
};

/**
 * The name prefix of the components of each atomic layer.
 */
export const LAYER_PREFIXES: ReadonlyMap<string, string> = new Map([
  ["atoms", "Atom"],
  ["molecules", "Mol"],
  ["organisms", "Org"],
  ["templates", "Template"],
]);

/**
 * Library modules whose API the design system hides from its consumers:
 * React Aria with the packages it is built from, Radix, vanilla-extract,
 * and uPlot. Only atoms may import a component library; uPlot only
 * atoms/plot/plot.ts.
 */
const HIDDEN_LIBRARY = [
  "react-aria",
  "react-aria-components",
  "react-stately",
  "@react-aria",
  "@react-stately",
  "@react-types",
  "radix-ui",
  "@radix-ui",
  "@vanilla-extract",
  "uplot",
];

/**
 * A TypeScript file of the design system. The path is relative to the
 * repository root; the layer is null for a file outside every layer.
 */
export type DesignSystemFile = {
  readonly file: string;
  readonly layer: string | null;
  readonly syntax: ts.SourceFile;
  readonly checker: ts.TypeChecker;
};

/**
 * Something a module exports, resolved through `export { … }` to its
 * declaration.
 */
export type ExportedDeclaration = {
  readonly name: string;
  readonly symbol: ts.Symbol;
  readonly declaration: ts.Declaration;
};

/**
 * An exported function component: a PascalCase function declaration or a
 * PascalCase constant initialised with a function.
 */
export type Component = {
  readonly name: string;
  readonly declaration:
    | ts.FunctionDeclaration
    | ts.FunctionExpression
    | ts.ArrowFunction;
};

/**
 * An element in JSX. The name of a component is the name it is declared
 * with, so an import alias such as `AtomText as Text` still counts as
 * AtomText. Intrinsic elements are HTML and SVG elements.
 */
export type JsxElementName = {
  readonly name: string;
  readonly intrinsic: boolean;
  readonly node: ts.JsxOpeningLikeElement;
};

export function designSystemLayers(context: CheckContext): DesignSystemLayer[] {
  const layers = context.graph.units.filter((unit) =>
    unit.id.startsWith(UNIT_PREFIX),
  );
  if (layers.length === 0) {
    throw new Error("The allow-list has no design-system units.");
  }
  return layers.map((unit) => ({
    name: unit.id.slice(UNIT_PREFIX.length),
    path: unit.pathPattern,
    exported: [...context.graph.allow].some(
      ([from, targets]) =>
        !from.startsWith(UNIT_PREFIX) && targets.includes(unit.id),
    ),
  }));
}

/**
 * The layers of the design system that consumers can import.
 */
export function exportedLayers(context: CheckContext): DesignSystemLayer[] {
  return designSystemLayers(context).filter((layer) => layer.exported);
}

/**
 * The directory of the design system relative to the source root: the
 * parent directory of its layers.
 */
export function designSystemDirectory(context: CheckContext): string {
  const [first] = designSystemLayers(context);
  return path.posix.dirname(first?.path ?? "");
}

/**
 * Every TypeScript file of the design system on disk, sorted by path
 * relative to the source root, with its syntax from the program of the
 * context.
 */
export function packageFiles(context: CheckContext): DesignSystemFile[] {
  const directory = designSystemDirectory(context);
  const compiled = program(context);
  const checker = compiled.getTypeChecker();
  return filesOnDisk(path.join(context.sourceRoot, directory)).map(
    ({ file }) => {
      const sourcePath = `${directory}/${file}`;
      const syntax = compiled.getSourceFile(
        path.join(context.sourceRoot, sourcePath),
      );
      if (syntax === undefined) {
        throw new Error(
          `"${sourcePath}" is not part of the program of ${context.tsconfig}; include it there.`,
        );
      }
      return {
        file: sourcePath,
        layer: layerOf(context, sourcePath),
        syntax,
        checker,
      };
    },
  );
}

/**
 * The component files of the design system: `.tsx` files that are no
 * stories and not in a roles/ or state/ folder. With layers, only the
 * files of those layers.
 */
export function designSystemFiles(
  context: CheckContext,
  layers?: readonly string[],
): DesignSystemFile[] {
  return packageFiles(context).filter(
    (entry) =>
      entry.layer !== null &&
      (layers === undefined || layers.includes(entry.layer)) &&
      entry.file.endsWith(".tsx") &&
      !entry.file.endsWith(".stories.tsx") &&
      !segments(entry.file).some(
        (segment) => segment === "roles" || segment === "state",
      ),
  );
}

/**
 * The name of the layer of the design system that the file, relative to
 * the source root, belongs to, or null.
 */
export function layerOf(context: CheckContext, file: string): string | null {
  const unit = resolve(context.graph, file);
  return unit?.unitId.startsWith(UNIT_PREFIX)
    ? unit.unitId.slice(UNIT_PREFIX.length)
    : null;
}

/**
 * Whether the file lies directly in a folder with this name that is
 * directly inside a component folder, a directory of an exported layer,
 * such as atoms/text/roles/text-font-role.ts.
 */
export function inComponentFolder(
  context: CheckContext,
  file: string,
  folder: string,
): boolean {
  return exportedLayers(context).some((layer) => {
    const prefix = `${layer.path}/`;
    if (!file.startsWith(prefix)) {
      return false;
    }
    const rest = file.slice(prefix.length).split("/");
    return rest.length === 3 && rest[1] === folder;
  });
}

/**
 * The placement of the types whose name ends with the suffix, such as
 * "Role": each lives in a folder with the given name directly inside a
 * component folder, and every file in such a folder exports only those
 * types. Shared by the rules for roles/ and state/.
 */
export function suffixedTypeViolations(
  context: CheckContext,
  folder: string,
  suffix: string,
): Violation[] {
  const violations: Violation[] = [];
  for (const { file, syntax, checker } of packageFiles(context)) {
    const inFolder = segments(file).slice(0, -1).includes(folder);
    const placed = inComponentFolder(context, file, folder);
    for (const exported of exportedDeclarations(syntax, checker)) {
      const suffixed = isTypeExport(exported) && exported.name.endsWith(suffix);
      const line = lineOf(exported.declaration);
      if (suffixed && !placed) {
        violations.push({
          file,
          detail: `line ${line}: exports ${exported.name} outside a ${folder}/ folder directly inside a component folder`,
        });
      } else if (inFolder && !suffixed) {
        violations.push({
          file,
          detail: `line ${line}: exports ${exported.name}; a file in ${folder}/ exports only types named *${suffix}`,
        });
      }
    }
  }
  return violations;
}

/**
 * Every declaration the module exports, by its exported name.
 */
export function exportedDeclarations(
  syntax: ts.SourceFile,
  checker: ts.TypeChecker,
): ExportedDeclaration[] {
  const module = checker.getSymbolAtLocation(syntax);
  if (module === undefined) {
    return [];
  }
  const exported: ExportedDeclaration[] = [];
  for (const symbol of checker.getExportsOfModule(module)) {
    const target =
      symbol.flags & ts.SymbolFlags.Alias
        ? checker.getAliasedSymbol(symbol)
        : symbol;
    const [declaration] = target.declarations ?? [];
    if (declaration !== undefined) {
      exported.push({ name: symbol.name, symbol: target, declaration });
    }
  }
  return exported;
}

/**
 * Whether the export is a type: a type alias or an interface.
 */
export function isTypeExport(exported: ExportedDeclaration): boolean {
  return (
    ts.isTypeAliasDeclaration(exported.declaration) ||
    ts.isInterfaceDeclaration(exported.declaration)
  );
}

/**
 * The exported function components of the module.
 */
export function exportedComponents(
  syntax: ts.SourceFile,
  checker: ts.TypeChecker,
): Component[] {
  const components: Component[] = [];
  for (const { name, declaration } of exportedDeclarations(syntax, checker)) {
    const component = ts.isFunctionDeclaration(declaration)
      ? declaration
      : ts.isVariableDeclaration(declaration) &&
          declaration.initializer !== undefined &&
          (ts.isArrowFunction(declaration.initializer) ||
            ts.isFunctionExpression(declaration.initializer))
        ? declaration.initializer
        : null;
    const declaredName =
      name === "default" && ts.isFunctionDeclaration(declaration)
        ? declaration.name?.text
        : name;
    if (
      component !== null &&
      declaredName !== undefined &&
      /^[A-Z]/.test(declaredName)
    ) {
      components.push({ name: declaredName, declaration: component });
    }
  }
  return components;
}

/**
 * The type of the component's props, its first parameter, or null if it
 * takes none.
 */
export function propsTypeOf(
  component: Component,
  checker: ts.TypeChecker,
): ts.Type | null {
  const [props] = component.declaration.parameters;
  return props === undefined ? null : checker.getTypeAtLocation(props);
}

/**
 * The properties of a props type; for a union, those of every member.
 */
export function propsOf(type: ts.Type, checker: ts.TypeChecker): ts.Symbol[] {
  const members = type.isUnion() ? type.types : [type];
  return members.flatMap((member) => checker.getPropertiesOfType(member));
}

/**
 * Every element rendered in JSX below the node, in source order.
 */
export function jsxElements(
  node: ts.Node,
  checker: ts.TypeChecker,
): JsxElementName[] {
  const elements: JsxElementName[] = [];
  const visit = (current: ts.Node): void => {
    if (
      ts.isJsxOpeningElement(current) ||
      ts.isJsxSelfClosingElement(current)
    ) {
      elements.push(jsxElementName(current, checker));
    }
    ts.forEachChild(current, visit);
  };
  visit(node);
  return elements;
}

/**
 * Whether a declaration lives in React Aria or vanilla-extract.
 */
export function isHiddenLibraryDeclaration(declaration: ts.Node): boolean {
  const library = libraryOf(declaration.getSourceFile().fileName);
  return library !== null && isHiddenLibrary(library);
}

/**
 * Whether a module specifier or package name belongs to React Aria, Radix,
 * vanilla-extract, or uPlot.
 */
export function isHiddenLibrary(specifier: string): boolean {
  return HIDDEN_LIBRARY.some(
    (library) => specifier === library || specifier.startsWith(`${library}/`),
  );
}

/**
 * The npm package a file was installed from, such as `@types/react`, or
 * null for a file outside node_modules.
 */
export function libraryOf(fileName: string): string | null {
  const parts = fileName.split(/[\\/]/);
  const index = parts.lastIndexOf("node_modules");
  if (index === -1 || index + 1 >= parts.length) {
    return null;
  }
  const name = parts[index + 1] ?? "";
  return name.startsWith("@") ? `${name}/${parts[index + 2] ?? ""}` : name;
}

/**
 * The words of a name in lower case, split at hyphens, underscores, dots,
 * and case changes: "MolMemberCard" and "mol-member-card" both give
 * ["mol", "member", "card"].
 */
export function words(name: string): string[] {
  return name
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word !== "");
}

function segments(file: string): string[] {
  return file.split("/");
}

function jsxElementName(
  node: ts.JsxOpeningLikeElement,
  checker: ts.TypeChecker,
): JsxElementName {
  const tag = node.tagName;
  if (!ts.isIdentifier(tag)) {
    return {
      name: tag.getText(),
      intrinsic: ts.isJsxNamespacedName(tag),
      node,
    };
  }
  if (/^[a-z]/.test(tag.text) || tag.text.includes("-")) {
    return { name: tag.text, intrinsic: true, node };
  }
  const symbol = checker.getSymbolAtLocation(tag);
  const declared =
    symbol !== undefined && symbol.flags & ts.SymbolFlags.Alias
      ? checker.getAliasedSymbol(symbol).name
      : tag.text;
  return { name: declared, intrinsic: false, node };
}
