import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { resolve, resolvePackageFile } from "../../infrastructure/allow-list";
import type {
  ArchitectureRule,
  CheckContext,
  Violation,
} from "../../infrastructure/architecture-rule";
import { filesOnDisk, lineOf } from "../../infrastructure/source-files";

const PREVIEW_FILES = ["preview.tsx", "preview.ts"];
const STORY_FILE = /\.stories\.tsx?$/;
const PAGE_STORY_FILE = /-page\.stories\.tsx?$/;
const WIDTHS = [390, 1280];
const FULL_WIDTH_UNITS = ["feature:presentation.views", "package:ui.templates"];
const PAGE_UNIT = "app:presentation";

/**
 * ARCH-26 for the screenshots: npm run test:visual compares every story
 * with its baselines. The Storybook preview sets the default
 * parameters.screenshot to { widths: "natural" }, one screenshot at the
 * story's natural size. A story or meta may only set screenshot to an
 * object literal whose widths are "natural" or an array literal of 390
 * and 1280, so no story turns its screenshots off. Stories of views, of
 * @kcms/ui templates, and of pages in app/presentation (files named
 * *-page.stories.tsx, after their *Page component) set the widths
 * [390, 1280] in their meta and never narrow them. The Storybook
 * directory sits next to the source root, as frontend/.storybook does
 * next to frontend/src. Stories are read from the source root and from
 * the packages of the allow-list.
 */
const rule: ArchitectureRule = {
  name: "StoriesAreScreenshotTested",
  matrixId: "ARCH-26",
  message: {
    rule: 'The Storybook preview sets parameters.screenshot to { widths: "natural" }. A story or meta sets screenshot only to an object literal with widths "natural" or an array literal of 390 and 1280. Stories of views, @kcms/ui templates, and *Page components in app/presentation set the widths [390, 1280] in their meta and never narrow them.',
    why: "npm run test:visual compares a screenshot of every story with its committed baseline, so a visual change is seen and reviewed before it ships. A story without screenshots, or with widths nobody can read from the source, changes unnoticed. Views, templates, and pages lay out differently on a phone and on a desktop, so they are captured at both widths.",
    howToFix:
      'Remove the screenshot parameter so the story uses the preview default, or set it to { widths: "natural" } or { widths: [390, 1280] } as a literal. In the stories of a view, template, or page, set parameters: { screenshot: { widths: [390, 1280] } } in the meta and remove narrower widths from the stories. Then run npm run test:visual:update from frontend/ after reviewing the change.',
    bad: `const meta = {
  component: MembersView,
  parameters: { screenshot: { widths: "natural" } },
} satisfies Meta<typeof MembersView>;`,
    good: `const meta = {
  component: MembersView,
  parameters: { screenshot: { widths: [390, 1280] } },
} satisfies Meta<typeof MembersView>;`,
  },
  check(context) {
    return [...checkPreview(context), ...checkStories(context)];
  },
};

export default rule;

function checkPreview(context: CheckContext): Violation[] {
  const directory = path.join(context.sourceRoot, "..", ".storybook");
  const file = PREVIEW_FILES.map((name) => path.join(directory, name)).find(
    (candidate) => existsSync(candidate),
  );
  if (file === undefined) {
    return [
      {
        file: repositoryPath(context, directory),
        detail: "has no Storybook preview that sets screenshot.widths",
      },
    ];
  }
  const settings = screenshotSettings(parse(file));
  const valid =
    settings.length === 1 &&
    settings.every((setting) => problems(setting).length === 0) &&
    settings.every((setting) => widthsOf(setting) === "natural");
  if (valid) {
    return [];
  }
  return [
    {
      file: repositoryPath(context, file),
      detail:
        'does not set parameters.screenshot.widths to "natural" exactly once',
    },
  ];
}

function checkStories(context: CheckContext): Violation[] {
  const files = [
    ...storyFiles(context.sourceRoot).map((file) => ({
      label: file.file,
      syntax: file.syntax,
      unitId: resolve(context.graph, file.file)?.unitId ?? null,
    })),
    ...[...context.graph.packages.values()].flatMap((definition) =>
      storyFiles(path.join(context.repositoryRoot, definition.path)).map(
        (file) => {
          const label = `${definition.path}/${file.file}`;
          return {
            label,
            syntax: file.syntax,
            unitId: resolvePackageFile(context.graph, label)?.unitId ?? null,
          };
        },
      ),
    ),
  ];
  const violations: Violation[] = [];
  for (const { label, syntax, unitId } of files) {
    const fullWidth = needsFullWidth(label, unitId);
    for (const setting of screenshotSettings(syntax)) {
      const found = problems(setting);
      if (found.length === 0 && fullWidth && !isFullWidth(setting)) {
        found.push(
          "sets screenshot.widths to something other than [390, 1280]",
        );
      }
      for (const problem of found) {
        violations.push({
          file: label,
          detail: `line ${lineOf(setting)}: ${problem}`,
        });
      }
    }
    if (fullWidth && !metaSetsFullWidth(syntax)) {
      violations.push({
        file: label,
        detail:
          "does not set parameters.screenshot.widths to [390, 1280] in its meta",
      });
    }
  }
  return violations;
}

function needsFullWidth(file: string, unitId: string | null): boolean {
  if (unitId === null) {
    return false;
  }
  return (
    FULL_WIDTH_UNITS.includes(unitId) ||
    (unitId === PAGE_UNIT && PAGE_STORY_FILE.test(file))
  );
}

function storyFiles(
  directory: string,
): { file: string; syntax: ts.SourceFile }[] {
  return filesOnDisk(directory).filter(({ file }) => STORY_FILE.test(file));
}

type Setting = ts.PropertyAssignment | ts.ShorthandPropertyAssignment;

/**
 * Every property named screenshot in the node, including shorthand ones.
 */
function screenshotSettings(root: ts.Node): Setting[] {
  const settings: Setting[] = [];
  const visit = (node: ts.Node): void => {
    if (
      (ts.isPropertyAssignment(node) ||
        ts.isShorthandPropertyAssignment(node)) &&
      propertyName(node) === "screenshot"
    ) {
      settings.push(node);
    }
    ts.forEachChild(node, visit);
  };
  visit(root);
  return settings;
}

/**
 * Why a screenshot setting may turn the screenshots off or hide its
 * widths: it is no object literal, it spreads, computes, or adds
 * properties, or its widths are neither "natural" nor a non-empty array
 * literal of 390 and 1280.
 */
function problems(setting: Setting): string[] {
  const value = ts.isPropertyAssignment(setting) ? setting.initializer : null;
  if (value === null || !ts.isObjectLiteralExpression(value)) {
    return ["sets screenshot to a value that is no object literal"];
  }
  const found: string[] = [];
  for (const property of value.properties) {
    const name =
      ts.isPropertyAssignment(property) ||
      ts.isShorthandPropertyAssignment(property)
        ? propertyName(property)
        : null;
    if (name === null) {
      found.push("spreads or computes a property of screenshot");
    } else if (name !== "widths") {
      found.push(`sets screenshot.${name}, which is not widths`);
    }
  }
  if (found.length === 0 && widthsOf(setting) === null) {
    found.push(
      'sets screenshot.widths to something other than "natural" or a list of 390 and 1280',
    );
  }
  return found;
}

/**
 * The literal widths of a setting, or null if they are missing or no
 * literal of "natural" or 390 and 1280.
 */
function widthsOf(setting: Setting): "natural" | number[] | null {
  const value = ts.isPropertyAssignment(setting) ? setting.initializer : null;
  if (value === null || !ts.isObjectLiteralExpression(value)) {
    return null;
  }
  const widths = value.properties.find(
    (property): property is ts.PropertyAssignment =>
      ts.isPropertyAssignment(property) && propertyName(property) === "widths",
  )?.initializer;
  if (widths === undefined) {
    return null;
  }
  if (ts.isStringLiteralLike(widths)) {
    return widths.text === "natural" ? "natural" : null;
  }
  if (!ts.isArrayLiteralExpression(widths) || widths.elements.length === 0) {
    return null;
  }
  const numbers = widths.elements.map((element) =>
    ts.isNumericLiteral(element) ? Number(element.text) : null,
  );
  return numbers.every(
    (width): width is number => width !== null && WIDTHS.includes(width),
  )
    ? numbers
    : null;
}

function isFullWidth(setting: Setting): boolean {
  const widths = widthsOf(setting);
  return (
    Array.isArray(widths) && WIDTHS.every((width) => widths.includes(width))
  );
}

function metaSetsFullWidth(syntax: ts.SourceFile): boolean {
  const meta = metaObject(syntax);
  return (
    meta !== null &&
    screenshotSettings(meta).some(
      (setting) => problems(setting).length === 0 && isFullWidth(setting),
    )
  );
}

/**
 * The object literal of the file's meta: the argument of a CSF factory
 * call such as preview.meta({ ... }), or the default export, directly or
 * through a variable of the file.
 */
function metaObject(syntax: ts.SourceFile): ts.ObjectLiteralExpression | null {
  let found: ts.ObjectLiteralExpression | null = null;
  const visit = (node: ts.Node): void => {
    if (
      found === null &&
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === "meta"
    ) {
      const argument = node.arguments[0];
      if (argument !== undefined && ts.isObjectLiteralExpression(argument)) {
        found = argument;
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(syntax);
  if (found !== null) {
    return found;
  }
  const exported = syntax.statements.find(ts.isExportAssignment)?.expression;
  if (exported === undefined) {
    return null;
  }
  const value = unwrap(exported);
  if (ts.isObjectLiteralExpression(value)) {
    return value;
  }
  if (!ts.isIdentifier(value)) {
    return null;
  }
  for (const statement of syntax.statements) {
    if (!ts.isVariableStatement(statement)) {
      continue;
    }
    for (const declaration of statement.declarationList.declarations) {
      if (
        ts.isIdentifier(declaration.name) &&
        declaration.name.text === value.text &&
        declaration.initializer !== undefined
      ) {
        const initializer = unwrap(declaration.initializer);
        return ts.isObjectLiteralExpression(initializer) ? initializer : null;
      }
    }
  }
  return null;
}

function unwrap(expression: ts.Expression): ts.Expression {
  let current = expression;
  while (
    ts.isSatisfiesExpression(current) ||
    ts.isAsExpression(current) ||
    ts.isParenthesizedExpression(current)
  ) {
    current = current.expression;
  }
  return current;
}

function propertyName(
  node: ts.PropertyAssignment | ts.ShorthandPropertyAssignment,
): string | null {
  const name = node.name;
  return ts.isIdentifier(name) || ts.isStringLiteralLike(name)
    ? name.text
    : null;
}

function parse(file: string): ts.SourceFile {
  return ts.createSourceFile(
    file,
    readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
}

function repositoryPath(context: CheckContext, file: string): string {
  return path.relative(context.repositoryRoot, file).split(path.sep).join("/");
}
