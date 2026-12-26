import ts from "typescript";
import type {
  ArchitectureRule,
  Violation,
} from "../../infrastructure/architecture-rule";
import {
  designSystemDirectory,
  designSystemFiles,
  exportedComponents,
  exportedLayers,
  isHiddenLibrary,
  isHiddenLibraryDeclaration,
  LAYER_PREFIXES,
  libraryOf,
  packageFiles,
  propsOf,
  propsTypeOf,
} from "../../infrastructure/design-system";
import { lineOf, moduleReferences } from "../../infrastructure/source-files";

const REACT_ARIA_COMPONENTS = "react-aria-components";

/**
 * The packages of Lucide, such as lucide, lucide-react, and @lucide/lab.
 */
const LUCIDE = /^(?:@lucide\/|lucide(?:-[a-z]+)?(?:\/|$))/;

/**
 * uPlot, the chart library, with its style sheet (ADR 002).
 */
const UPLOT = /^uplot(?:\/|$)/;

/**
 * The React Aria containers that connect several atoms (ADR 034). They are
 * the only React Aria imports allowed above the atoms.
 */
const CONTAINERS = new Set([
  "TextField",
  "NumberField",
  "SearchField",
  "Select",
  "ComboBox",
  "DatePicker",
  "DateRangePicker",
  "CheckboxField",
  "CheckboxGroup",
  "SwitchField",
  "RadioGroup",
  "DialogTrigger",
  "MenuTrigger",
  "TooltipTrigger",
  "Form",
]);

/**
 * What each layer may import from React Aria, by module: the allowed
 * names, or null for any name. Atoms may import anything; layers not
 * listed may import nothing.
 */
const REACT_ARIA_IMPORTS: ReadonlyMap<
  string,
  ReadonlyMap<string, ReadonlySet<string> | null>
> = new Map([
  ...[...LAYER_PREFIXES.keys()]
    .filter((layer) => layer !== "atoms")
    .map(
      (layer) =>
        [layer, new Map([[REACT_ARIA_COMPONENTS, CONTAINERS]])] as const,
    ),
  [
    "root",
    new Map<string, ReadonlySet<string> | null>([
      [REACT_ARIA_COMPONENTS, new Set(["I18nProvider", "RouterProvider"])],
      ["react-aria/PortalProvider", null],
    ]),
  ],
]);

/**
 * ARCH-22: React Aria, vanilla-extract, Lucide, and uPlot are implementation
 * details of the design system. Imports are checked per layer; the props of exported
 * components are checked with the type checker, following unions,
 * intersections, type arguments, function signatures, and the properties
 * of first-party types, but not the internals of installed libraries.
 */
const rule: ArchitectureRule = {
  name: "DesignSystemHidesItsLibraries",
  matrixId: "ARCH-22",
  message: {
    rule: "In frontend/src/design-system, React Aria (react-aria-components, react-aria) is imported freely only in atoms; molecules, organisms, and templates import only the containers TextField, NumberField, SearchField, Select, ComboBox, DatePicker, DateRangePicker, CheckboxField, CheckboxGroup, SwitchField, RadioGroup, DialogTrigger, MenuTrigger, TooltipTrigger, and Form from react-aria-components; root imports only I18nProvider, RouterProvider, and react-aria/PortalProvider; Radix (radix-ui, @radix-ui/*) is imported only in atoms; primitives, tokens, and icons import none. @vanilla-extract/* is imported only in *.css.ts files. Lucide (lucide, lucide-*, @lucide/*) is imported only in icons/glyphs.ts. uPlot (uplot) is imported only in atoms/plot/plot.ts. The props of exported components reference no type declared in React Aria, Radix, vanilla-extract, or uPlot.",
    why: "Atoms wrap React Aria so that every visual part takes its look from tokens. A molecule that uses a React Aria part directly gets an unstyled widget that bypasses the atoms. Plugins depend on the props of the design system as a contract: a React Aria or vanilla-extract type in them would tie every plugin to that library's version and make it impossible to replace. Lucide drawings become glyphs in one file so that every icon comes from the design system's set and Lucide can be swapped there alone. uPlot draws every chart in one file, so charts take their colours from the tokens, and the library can be replaced there alone.",
    howToFix:
      "Wrap the React Aria part in an atom and render the atom. Move vanilla-extract calls into the component's *.css.ts. Add a Lucide drawing to the glyphs in icons/glyphs.ts and draw it with AtomIcon or glyphSvgProps. Draw a chart with AtomPlot, and extend atoms/plot/plot.ts for what it cannot draw yet. In props, declare our own types, such as a role or a callback with plain parameters, and adapt them to React Aria inside the atom.",
    bad: `// design-system/molecules/search/mol-search.tsx
import { Button, SearchField } from "react-aria-components";
export function MolSearch(props: { onSubmit: SearchFieldProps["onSubmit"] }): ReactElement {`,
    good: `// design-system/molecules/search/mol-search.tsx
import { SearchField } from "react-aria-components";
export function MolSearch(props: { onSubmit: (query: string) => void }): ReactElement {`,
  },
  check(context) {
    const violations: Violation[] = [];
    const glyphs = `${designSystemDirectory(context)}/icons/glyphs.ts`;
    const plot = `${designSystemDirectory(context)}/atoms/plot/plot.ts`;
    for (const { file, layer, syntax } of packageFiles(context)) {
      if (layer === null) {
        continue;
      }
      for (const reference of moduleReferences(syntax)) {
        const specifier = reference.specifier;
        if (specifier === null) {
          continue;
        }
        const line = `line ${lineOf(reference.node)}`;
        if (LUCIDE.test(specifier)) {
          if (file !== glyphs) {
            violations.push({
              file,
              detail: `${line}: imports ${specifier} outside icons/glyphs.ts`,
            });
          }
          continue;
        }
        if (UPLOT.test(specifier)) {
          if (file !== plot) {
            violations.push({
              file,
              detail: `${line}: imports ${specifier} outside atoms/plot/plot.ts`,
            });
          }
          continue;
        }
        if (!isHiddenLibrary(specifier)) {
          continue;
        }
        if (specifier.startsWith("@vanilla-extract/")) {
          if (!file.endsWith(".css.ts")) {
            violations.push({
              file,
              detail: `${line}: imports ${specifier} outside a *.css.ts file`,
            });
          }
          continue;
        }
        if (layer === "atoms") {
          continue;
        }
        for (const name of forbiddenNames(layer, specifier, reference.node)) {
          violations.push({
            file,
            detail: `${line}: imports ${name} from ${specifier}, which ${layer} may not use`,
          });
        }
      }
    }

    for (const { file, syntax, checker } of designSystemFiles(
      context,
      exportedLayers(context).map((layer) => layer.name),
    )) {
      for (const component of exportedComponents(syntax, checker)) {
        const props = propsTypeOf(component, checker);
        if (props === null) {
          continue;
        }
        for (const type of [...libraryTypes(props, checker)].sort()) {
          violations.push({
            file,
            detail: `line ${lineOf(component.declaration)}: the props of ${component.name} use ${type}`,
          });
        }
      }
    }
    return violations;
  },
};

export default rule;

/**
 * The names a file of the layer imports from the React Aria module but may
 * not. A default, namespace, or side-effect import, and any import that is
 * not a static import declaration, counts as the whole module.
 */
function forbiddenNames(
  layer: string,
  specifier: string,
  node: ts.Node,
): string[] {
  const allowed = REACT_ARIA_IMPORTS.get(layer)?.get(specifier);
  if (allowed === undefined) {
    return [describeImport(node)];
  }
  if (!ts.isImportDeclaration(node)) {
    return ["the module"];
  }
  const clause = node.importClause;
  const bindings = clause?.namedBindings;
  if (
    clause === undefined ||
    clause.name !== undefined ||
    bindings === undefined ||
    !ts.isNamedImports(bindings)
  ) {
    return ["the whole module"];
  }
  if (allowed === null) {
    return [];
  }
  return bindings.elements
    .map((element) => (element.propertyName ?? element.name).text)
    .filter((name) => !allowed.has(name));
}

function describeImport(node: ts.Node): string {
  if (
    ts.isImportDeclaration(node) &&
    node.importClause?.name === undefined &&
    node.importClause?.namedBindings !== undefined &&
    ts.isNamedImports(node.importClause.namedBindings)
  ) {
    return node.importClause.namedBindings.elements
      .map((element) => (element.propertyName ?? element.name).text)
      .join(", ");
  }
  return "the module";
}

/**
 * The names of the React Aria, Radix, vanilla-extract, and uPlot types that a props type
 * references.
 */
function libraryTypes(props: ts.Type, checker: ts.TypeChecker): Set<string> {
  const found = new Set<string>();
  const visited = new Set<ts.Type>();

  // Reports a named library type; the parts of a reported type are not
  // reported again. Anonymous types, such as an inline function type, are
  // not reported themselves, but their parts are.
  const reported = (symbol: ts.Symbol | undefined): boolean => {
    if (symbol === undefined || symbol.name.startsWith("__")) {
      return false;
    }
    const declaration = (symbol.declarations ?? []).find(
      isHiddenLibraryDeclaration,
    );
    if (declaration === undefined) {
      return false;
    }
    const library = libraryOf(declaration.getSourceFile().fileName);
    found.add(`${symbol.name} from ${library}`);
    return true;
  };

  const visit = (type: ts.Type): void => {
    if (visited.has(type)) {
      return;
    }
    visited.add(type);
    if (reported(type.aliasSymbol) || reported(type.getSymbol())) {
      return;
    }
    for (const argument of type.aliasTypeArguments ?? []) {
      visit(argument);
    }
    if (type.isUnionOrIntersection()) {
      type.types.forEach(visit);
      return;
    }
    if (!(type.flags & ts.TypeFlags.Object)) {
      return;
    }
    if ((type as ts.ObjectType).objectFlags & ts.ObjectFlags.Reference) {
      checker.getTypeArguments(type as ts.TypeReference).forEach(visit);
    }
    for (const signature of type.getCallSignatures()) {
      for (const parameter of signature.getParameters()) {
        visit(checker.getTypeOfSymbol(parameter));
      }
      visit(signature.getReturnType());
    }
    if (isFirstParty(type)) {
      visitProperties(type);
    }
  };

  const visitProperties = (type: ts.Type): void => {
    for (const property of propsOf(type, checker)) {
      visit(checker.getTypeOfSymbol(property));
    }
  };

  visit(props);
  return found;
}

/**
 * Whether an object type is declared in our code or has no declaration,
 * such as an inline type literal, rather than in an installed library.
 */
function isFirstParty(type: ts.Type): boolean {
  const declarations = (type.aliasSymbol ?? type.getSymbol())?.declarations;
  return (declarations ?? []).every(
    (declaration) => libraryOf(declaration.getSourceFile().fileName) === null,
  );
}
