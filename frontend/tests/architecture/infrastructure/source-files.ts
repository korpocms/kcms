import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import type { CheckContext } from "./architecture-rule";

/**
 * Syntax access for rules that inspect code rather than the import graph,
 * through the TypeScript compiler API. Each tsconfig is compiled into one
 * program, which is cached for the test run.
 */

/**
 * A TypeScript file of the program. The relative path uses forward
 * slashes and is relative to the directory the files were listed from.
 */
export type SourceFile = {
  readonly file: string;
  readonly syntax: ts.SourceFile;
};

/**
 * A place in a file that refers to another module.
 *
 * - `import`: a static import declaration or `import x = require(…)`.
 * - `export-from`: a re-export such as `export … from "…"`.
 * - `dynamic-import`: a dynamic `import(…)` call.
 * - `import-type`: an `import("…")` type expression.
 * - `require`: a CommonJS `require(…)` call.
 *
 * The specifier is null when it is not a string literal.
 */
export type ModuleReference = {
  readonly kind:
    | "import"
    | "export-from"
    | "dynamic-import"
    | "import-type"
    | "require";
  readonly specifier: string | null;
  readonly node: ts.Node;
};

const programs = new Map<string, ts.Program>();

/**
 * The program for the context's tsconfig, created once per test run.
 */
export function program(context: CheckContext): ts.Program {
  const cached = programs.get(context.tsconfig);
  if (cached !== undefined) {
    return cached;
  }

  const config = ts.readConfigFile(context.tsconfig, (file) =>
    ts.sys.readFile(file),
  );
  if (config.error !== undefined) {
    throw new Error(
      `tsconfig "${context.tsconfig}" cannot be read: ${ts.flattenDiagnosticMessageText(config.error.messageText, "\n")}`,
    );
  }
  const parsed = ts.parseJsonConfigFileContent(
    config.config,
    ts.sys,
    path.dirname(context.tsconfig),
  );
  const created = ts.createProgram({
    rootNames: parsed.fileNames,
    options: parsed.options,
  });
  // Creating the checker binds every file, which sets the parent pointers
  // that rules use to walk up the syntax tree.
  created.getTypeChecker();
  programs.set(context.tsconfig, created);
  return created;
}

/**
 * The project's TypeScript files below the directory, sorted by path. By
 * default the directory is the source root. Declaration files and files
 * from node_modules are left out.
 */
export function sourceFiles(
  context: CheckContext,
  directory = context.sourceRoot,
): SourceFile[] {
  return program(context)
    .getSourceFiles()
    .filter((syntax) => !syntax.isDeclarationFile)
    .map((syntax) => ({
      file: relativeTo(directory, syntax.fileName),
      syntax,
    }))
    .filter(
      (entry): entry is SourceFile =>
        entry.file !== null && !entry.file.split("/").includes("node_modules"),
    )
    .sort((a, b) => a.file.localeCompare(b.file));
}

/**
 * The TypeScript files on disk below the directory, parsed on their own
 * and sorted by path, for code that no tsconfig includes yet, such as the
 * packages. Returns no files if the directory does not exist.
 */
export function filesOnDisk(directory: string): SourceFile[] {
  if (!existsSync(directory)) {
    return [];
  }
  return readdirSync(directory, { recursive: true, encoding: "utf8" })
    .map((file) => file.split(path.sep).join("/"))
    .filter(
      (file) =>
        /\.tsx?$/.test(file) &&
        !file.endsWith(".d.ts") &&
        !file.split("/").includes("node_modules"),
    )
    .sort()
    .map((file) => {
      const fileName = path.join(directory, file);
      return {
        file,
        syntax: ts.createSourceFile(
          fileName,
          readFileSync(fileName, "utf8"),
          ts.ScriptTarget.Latest,
          true,
          file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
        ),
      };
    });
}

/**
 * The TypeScript files of a package of the allow-list, read from disk with
 * filesOnDisk. Their paths are relative to the repository root, such as
 * packages/plugin-api-ts/src/plugin-api.ts.
 */
export function packageSourceFiles(
  context: CheckContext,
  packageId: string,
): SourceFile[] {
  const definition = context.graph.packages.get(packageId);
  if (definition === undefined) {
    throw new Error(`Package "${packageId}" is not in the allow-list.`);
  }
  return filesOnDisk(path.join(context.repositoryRoot, definition.path)).map(
    ({ file, syntax }) => ({ file: `${definition.path}/${file}`, syntax }),
  );
}

/**
 * Every reference to another module in the file, in source order.
 */
export function moduleReferences(syntax: ts.SourceFile): ModuleReference[] {
  const references: ModuleReference[] = [];
  const visit = (node: ts.Node): void => {
    const reference = moduleReference(node);
    if (reference !== null) {
      references.push(reference);
    }
    ts.forEachChild(node, visit);
  };
  visit(syntax);
  return references;
}

/**
 * The file a specifier resolves to with the program's compiler options,
 * or null if it does not resolve.
 */
export function resolveModule(
  context: CheckContext,
  specifier: string,
  containingFile: string,
): string | null {
  const resolved = ts.resolveModuleName(
    specifier,
    containingFile,
    program(context).getCompilerOptions(),
    ts.sys,
  ).resolvedModule;
  return resolved === undefined
    ? null
    : path.resolve(resolved.resolvedFileName);
}

/**
 * The 1-based line of the node, for violation details.
 */
export function lineOf(node: ts.Node): number {
  const syntax = node.getSourceFile();
  return syntax.getLineAndCharacterOfPosition(node.getStart(syntax)).line + 1;
}

/**
 * The path relative to the directory with forward slashes, or null if the
 * file is outside it.
 */
export function relativeTo(directory: string, file: string): string | null {
  const relative = path.relative(directory, path.resolve(file));
  if (
    relative === "" ||
    relative.startsWith("..") ||
    path.isAbsolute(relative)
  ) {
    return null;
  }
  return relative.split(path.sep).join("/");
}

function moduleReference(node: ts.Node): ModuleReference | null {
  if (ts.isImportDeclaration(node)) {
    return { kind: "import", specifier: literal(node.moduleSpecifier), node };
  }
  if (ts.isExportDeclaration(node) && node.moduleSpecifier !== undefined) {
    return {
      kind: "export-from",
      specifier: literal(node.moduleSpecifier),
      node,
    };
  }
  if (
    ts.isImportEqualsDeclaration(node) &&
    ts.isExternalModuleReference(node.moduleReference)
  ) {
    return {
      kind: "import",
      specifier: literal(node.moduleReference.expression),
      node,
    };
  }
  if (ts.isImportTypeNode(node)) {
    const argument = node.argument;
    return {
      kind: "import-type",
      specifier: ts.isLiteralTypeNode(argument)
        ? literal(argument.literal)
        : null,
      node,
    };
  }
  if (ts.isCallExpression(node)) {
    const [argument] = node.arguments;
    const specifier = argument === undefined ? null : literal(argument);
    if (node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      return { kind: "dynamic-import", specifier, node };
    }
    if (
      ts.isIdentifier(node.expression) &&
      node.expression.text === "require"
    ) {
      return { kind: "require", specifier, node };
    }
  }
  return null;
}

function literal(node: ts.Node): string | null {
  return ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)
    ? node.text
    : null;
}
