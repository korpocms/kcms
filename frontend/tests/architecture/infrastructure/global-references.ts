import ts from "typescript";
import type { CheckContext } from "./architecture-rule";
import { program } from "./source-files";

/**
 * A use of a global browser API, such as `fetch` or `window.localStorage`.
 */
export type GlobalReference = {
  readonly name: string;
  readonly node: ts.Identifier;
};

/**
 * Finds the values in the file that refer to global declarations with one
 * of the names: plain identifiers such as `fetch`, and properties of
 * global objects such as `window.fetch`, `globalThis.localStorage`, or
 * `navigator.sendBeacon`. The type checker decides what a name refers to,
 * so a local variable or an imported binding with the same name is not a
 * global reference. Type positions such as `let socket: WebSocket` only
 * name a type and are left out.
 */
export function globalReferences(
  context: CheckContext,
  syntax: ts.SourceFile,
  names: ReadonlySet<string>,
): GlobalReference[] {
  const checker = program(context).getTypeChecker();
  const references: GlobalReference[] = [];

  const visit = (node: ts.Node): void => {
    if (isTypePosition(node)) {
      return;
    }
    if (
      ts.isIdentifier(node) &&
      names.has(node.text) &&
      isGlobal(
        // In `{ fetch }`, the name is both a property and the value it reads.
        ts.isShorthandPropertyAssignment(node.parent)
          ? checker.getShorthandAssignmentValueSymbol(node.parent)
          : checker.getSymbolAtLocation(node),
      )
    ) {
      references.push({ name: node.text, node });
    }
    ts.forEachChild(node, visit);
  };
  visit(syntax);
  return references;
}

/**
 * Whether the node only names a type. A class's `extends` clause is a type
 * node in the syntax tree but evaluates its expression, so it counts as a
 * value.
 */
function isTypePosition(node: ts.Node): boolean {
  if (!ts.isTypeNode(node)) {
    return false;
  }
  if (!ts.isExpressionWithTypeArguments(node)) {
    return true;
  }
  const clause = node.parent;
  return !(
    ts.isHeritageClause(clause) &&
    clause.token === ts.SyntaxKind.ExtendsKeyword &&
    ts.isClassLike(clause.parent)
  );
}

/**
 * A symbol is global if one of its declarations is in a script declaration
 * file, such as lib.dom.d.ts, or in a `declare global` block, such as the
 * globals of @types/node. Members of global interfaces such as Window
 * count as global too.
 */
function isGlobal(symbol: ts.Symbol | undefined): boolean {
  return (symbol?.declarations ?? []).some((declaration) => {
    for (
      let node: ts.Node | undefined = declaration.parent;
      node !== undefined;
      node = node.parent
    ) {
      if (
        ts.isModuleDeclaration(node) &&
        (node.flags & ts.NodeFlags.GlobalAugmentation) !== 0
      ) {
        return true;
      }
      if (ts.isSourceFile(node)) {
        return node.isDeclarationFile && !ts.isExternalModule(node);
      }
    }
    return false;
  });
}
