import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import type {
  ArchitectureRule,
  CheckContext,
  Violation,
} from "../../infrastructure/architecture-rule";
import { filesOnDisk, lineOf } from "../../infrastructure/source-files";

const PREVIEW_FILES = ["preview.tsx", "preview.ts"];
const STORY_FILE = /\.stories\.tsx?$/;

/**
 * ARCH-27 for the stories: Storybook runs axe on every story and fails
 * the story on any violation. The preview sets the a11y parameter's test
 * mode to "error"; no story file sets an a11y parameter that changes the
 * mode, disables the checks, or makes them manual. The Storybook
 * directory sits next to the source root, as frontend/.storybook does
 * next to frontend/src. Stories are read from the source root and from
 * the packages of the allow-list.
 */
const rule: ArchitectureRule = {
  name: "StoriesFailOnAccessibilityViolations",
  matrixId: "ARCH-27",
  message: {
    rule: 'The Storybook preview sets parameters.a11y.test to "error", and no story or meta changes a11y.test, sets a11y.disable, or sets a11y.manual.',
    why: "npm run test:storybook runs axe on every story in the light and the dark theme. Only the error mode turns a violation, such as missing names or low contrast, into a failing test; any other mode reports it where nobody reads it, and the violation ships.",
    howToFix:
      'Fix the violation in the component, its tokens, or the story, and remove the a11y override. If axe reports a false positive, configure that axe rule for the single element with parameters.a11y.config and give the reason in a comment, keeping test: "error".',
    bad: `export const Muted = meta.story({
  parameters: { a11y: { test: "todo" } },
});`,
    good: `export const Muted = meta.story({
  args: { color: "muted" },
});`,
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
        detail: "has no Storybook preview that sets a11y.test",
      },
    ];
  }
  const syntax = parse(file);
  const settings = a11ySettings(syntax);
  const valid =
    settings.length === 1 &&
    settings.every((setting) => problems(setting).length === 0) &&
    settings.some((setting) => testMode(setting) === "error");
  if (valid) {
    return [];
  }
  return [
    {
      file: repositoryPath(context, file),
      detail: 'does not set parameters.a11y.test to "error" exactly once',
    },
  ];
}

function checkStories(context: CheckContext): Violation[] {
  const files = [
    ...storyFiles(context.sourceRoot).map((file) => ({
      label: file.file,
      syntax: file.syntax,
    })),
    ...[...context.graph.packages.values()].flatMap((definition) =>
      storyFiles(path.join(context.repositoryRoot, definition.path)).map(
        (file) => ({
          label: `${definition.path}/${file.file}`,
          syntax: file.syntax,
        }),
      ),
    ),
  ];
  const violations: Violation[] = [];
  for (const { label, syntax } of files) {
    for (const setting of a11ySettings(syntax)) {
      for (const problem of problems(setting)) {
        violations.push({
          file: label,
          detail: `line ${lineOf(setting)}: ${problem}`,
        });
      }
    }
  }
  return violations;
}

function storyFiles(
  directory: string,
): { file: string; syntax: ts.SourceFile }[] {
  return filesOnDisk(directory).filter(({ file }) => STORY_FILE.test(file));
}

/**
 * Every property named a11y in the file.
 */
function a11ySettings(syntax: ts.SourceFile): ts.PropertyAssignment[] {
  const settings: ts.PropertyAssignment[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isPropertyAssignment(node) && propertyName(node) === "a11y") {
      settings.push(node);
    }
    ts.forEachChild(node, visit);
  };
  visit(syntax);
  return settings;
}

/**
 * Why an a11y setting may weaken the checks: it is no object literal, it
 * sets a test mode other than "error", or it disables the checks or makes
 * them manual.
 */
function problems(setting: ts.PropertyAssignment): string[] {
  const value = setting.initializer;
  if (!ts.isObjectLiteralExpression(value)) {
    return ["sets a11y to a value that is no object literal"];
  }
  const found: string[] = [];
  for (const property of value.properties) {
    const name =
      ts.isPropertyAssignment(property) ||
      ts.isShorthandPropertyAssignment(property)
        ? propertyName(property)
        : null;
    if (name === null) {
      found.push("spreads or computes a property of a11y");
    } else if (name === "disable" || name === "manual") {
      found.push(`sets a11y.${name}`);
    } else if (name === "test" && testMode(setting) !== "error") {
      found.push('sets a11y.test to something other than "error"');
    }
  }
  return found;
}

function testMode(setting: ts.PropertyAssignment): string | null {
  const value = setting.initializer;
  if (!ts.isObjectLiteralExpression(value)) {
    return null;
  }
  for (const property of value.properties) {
    if (
      ts.isPropertyAssignment(property) &&
      propertyName(property) === "test" &&
      ts.isStringLiteralLike(property.initializer)
    ) {
      return property.initializer.text;
    }
  }
  return null;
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
