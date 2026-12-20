import ts from "typescript";
import { resolvePackageFile } from "./allow-list";
import type { CheckContext } from "./architecture-rule";
import { packageSourceFiles, type SourceFile } from "./source-files";

/**
 * Syntax access for the rules about how @kcms/ui styles its components:
 * the layer of each file, the literal values in style files, and the
 * design tokens that code reads.
 */

const UI_PACKAGE = "package:ui";

/**
 * A file of @kcms/ui with the name of its layer, such as "atoms", or null
 * for a file in no layer.
 */
export type UiFile = SourceFile & { readonly layer: string | null };

/**
 * The files of @kcms/ui, read from disk, with their layers. Paths are
 * relative to the repository root.
 */
export function uiFiles(context: CheckContext): UiFile[] {
  return packageSourceFiles(context, UI_PACKAGE).map((source) => {
    const unit = resolvePackageFile(context.graph, source.file);
    const layer =
      unit === null || !unit.unitId.startsWith(`${UI_PACKAGE}.`)
        ? null
        : unit.unitId.slice(UI_PACKAGE.length + 1);
    return { ...source, layer };
  });
}

/**
 * Whether the file holds vanilla-extract styles.
 */
export function isStyleFile(file: string): boolean {
  return file.endsWith(".css.ts");
}

/**
 * A string in the code with the text it contains. For a template literal
 * the text is its literal parts; each substitution is replaced by a space,
 * so a value from a token never joins the text around it.
 */
export type StringText = {
  readonly node: ts.Node;
  readonly text: string;
};

/**
 * Every string and template literal in the file, except module
 * specifiers.
 */
export function stringTexts(syntax: ts.SourceFile): StringText[] {
  const texts: StringText[] = [];
  const visit = (node: ts.Node): void => {
    if (
      ts.isImportDeclaration(node) ||
      ts.isExportDeclaration(node) ||
      ts.isImportTypeNode(node)
    ) {
      return;
    }
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      texts.push({ node, text: node.text });
      return;
    }
    if (ts.isTemplateExpression(node)) {
      texts.push({
        node,
        text: [
          node.head.text,
          ...node.templateSpans.map((span) => span.literal.text),
        ].join(" "),
      });
    }
    ts.forEachChild(node, visit);
  };
  visit(syntax);
  return texts;
}

/**
 * Every numeric literal that is the value of an object property, also
 * inside parentheses, a sign, a conditional, or an array, as vanilla-extract
 * style objects hold them.
 */
export function styleNumbers(syntax: ts.SourceFile): ts.NumericLiteral[] {
  const numbers: ts.NumericLiteral[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isNumericLiteral(node) && isPropertyValue(node)) {
      numbers.push(node);
    }
    ts.forEachChild(node, visit);
  };
  visit(syntax);
  return numbers;
}

function isPropertyValue(node: ts.Node): boolean {
  let current = node;
  while (
    ts.isParenthesizedExpression(current.parent) ||
    ts.isPrefixUnaryExpression(current.parent) ||
    ts.isArrayLiteralExpression(current.parent) ||
    (ts.isConditionalExpression(current.parent) &&
      current.parent.condition !== current)
  ) {
    current = current.parent;
  }
  return (
    ts.isPropertyAssignment(current.parent) &&
    current.parent.initializer === current
  );
}

/**
 * A place that reads a design token. The path starts at the module of
 * the theme contract, such as ["vars", "space", "screen"]. A key that is
 * not a literal is "*", because it can be any token of its group.
 */
export type TokenAccess = {
  readonly node: ts.Node;
  readonly path: readonly string[];
};

const ANY_KEY = "*";
const CONTRACT = /(^|\/)contract\.css(\.ts)?$/;

/**
 * Every property access, element access, and destructured binding in the
 * file that reads from the theme contract, imported from tokens'
 * contract.css.ts by name or as a namespace. Aliases count: after
 * `const space = vars.space`, `space.screen` reads ["vars", "space",
 * "screen"]. Names are tracked per file, not per scope.
 */
export function tokenAccesses(syntax: ts.SourceFile): TokenAccess[] {
  const aliases = contractImports(syntax);
  if (aliases.size === 0) {
    return [];
  }

  const bindings: { name: ts.BindingName; initializer: ts.Expression }[] = [];
  const collect = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) && node.initializer !== undefined) {
      bindings.push({ name: node.name, initializer: node.initializer });
    }
    ts.forEachChild(node, collect);
  };
  collect(syntax);

  const accesses: TokenAccess[] = [];
  // Aliases can refer to aliases declared later in the file, so bind them
  // until no new alias appears.
  let changed = true;
  while (changed) {
    changed = false;
    accesses.length = 0;
    for (const { name, initializer } of bindings) {
      const path = tokenPath(initializer, aliases);
      if (path !== null) {
        changed = bind(name, path, aliases, accesses) || changed;
      }
    }
  }

  const visit = (node: ts.Node): void => {
    if (
      ts.isPropertyAccessExpression(node) ||
      ts.isElementAccessExpression(node)
    ) {
      const path = tokenPath(node, aliases);
      if (path !== null) {
        accesses.push({ node, path });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(syntax);
  return accesses;
}

/**
 * Whether the access reads the token or group at the target path, such as
 * ["vars", "space", "screen"], or may read it through a computed key. Only
 * the access that reaches the target is counted, not the longer ones
 * through it, so every read is reported once.
 */
export function readsToken(
  access: TokenAccess,
  target: readonly string[],
): boolean {
  return (
    access.path.length === target.length &&
    target.every(
      (key, index) =>
        access.path[index] === key || access.path[index] === ANY_KEY,
    )
  );
}

/**
 * Whether the access names the target exactly, without a computed key.
 */
export function namesToken(
  access: TokenAccess,
  target: readonly string[],
): boolean {
  return (
    access.path.length === target.length &&
    target.every((key, index) => access.path[index] === key)
  );
}

function contractImports(syntax: ts.SourceFile): Map<string, string[]> {
  const aliases = new Map<string, string[]>();
  for (const statement of syntax.statements) {
    if (
      !ts.isImportDeclaration(statement) ||
      !ts.isStringLiteral(statement.moduleSpecifier) ||
      !CONTRACT.test(statement.moduleSpecifier.text)
    ) {
      continue;
    }
    const bindings = statement.importClause?.namedBindings;
    if (bindings === undefined) {
      continue;
    }
    if (ts.isNamespaceImport(bindings)) {
      aliases.set(bindings.name.text, []);
      continue;
    }
    for (const element of bindings.elements) {
      const imported = (element.propertyName ?? element.name).text;
      aliases.set(element.name.text, [imported]);
    }
  }
  return aliases;
}

function tokenPath(
  node: ts.Expression,
  aliases: ReadonlyMap<string, string[]>,
): string[] | null {
  if (ts.isIdentifier(node)) {
    return aliases.get(node.text) ?? null;
  }
  if (
    ts.isParenthesizedExpression(node) ||
    ts.isNonNullExpression(node) ||
    ts.isAsExpression(node) ||
    ts.isSatisfiesExpression(node)
  ) {
    return tokenPath(node.expression, aliases);
  }
  if (ts.isPropertyAccessExpression(node)) {
    const base = tokenPath(node.expression, aliases);
    return base === null ? null : [...base, node.name.text];
  }
  if (ts.isElementAccessExpression(node)) {
    const base = tokenPath(node.expression, aliases);
    const key = node.argumentExpression;
    return base === null
      ? null
      : [
          ...base,
          ts.isStringLiteralLike(key) || ts.isNumericLiteral(key)
            ? key.text
            : ANY_KEY,
        ];
  }
  return null;
}

/**
 * Records the names a declaration binds to a token path as aliases and
 * every destructured property as an access. Returns whether a new alias
 * appeared.
 */
function bind(
  name: ts.BindingName,
  path: string[],
  aliases: Map<string, string[]>,
  accesses: TokenAccess[],
): boolean {
  if (ts.isIdentifier(name)) {
    if (aliases.has(name.text)) {
      return false;
    }
    aliases.set(name.text, path);
    return true;
  }
  if (ts.isArrayBindingPattern(name)) {
    return false;
  }
  let changed = false;
  for (const element of name.elements) {
    if (element.dotDotDotToken !== undefined) {
      // The rest holds every other token of the group.
      changed = bind(element.name, path, aliases, accesses) || changed;
      continue;
    }
    const property = element.propertyName ?? element.name;
    const key =
      ts.isIdentifier(property) || ts.isStringLiteralLike(property)
        ? property.text
        : ANY_KEY;
    const elementPath = [...path, key];
    accesses.push({ node: element, path: elementPath });
    changed = bind(element.name, elementPath, aliases, accesses) || changed;
  }
  return changed;
}
