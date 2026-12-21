import path from "node:path";
import { discover, loadGraph } from "../../infrastructure/allow-list";
import type {
  ArchitectureRule,
  CheckContext,
  Violation,
} from "../../infrastructure/architecture-rule";
import { ALLOW_LIST } from "../../infrastructure/assertions";
import {
  designSystemDirectory,
  designSystemFiles,
  exportedComponents,
  exportedDeclarations,
  exportedLayers,
  packageFiles,
  propsOf,
  propsTypeOf,
  words,
} from "../../infrastructure/design-system";
import { lineOf } from "../../infrastructure/source-files";

/**
 * A feature word: the words of a feature directory name in one of its
 * forms, singular or plural, with the feature it names.
 */
type FeatureWord = {
  readonly words: readonly string[];
  readonly feature: string;
};

/**
 * ARCH-22: the design system knows no feature. Feature words are the feature
 * directory names of both runtimes, in singular and plural. A name matches
 * if a run of its words equals a feature word, so "MolMemberCard" matches
 * the feature "members", but "pagination" does not match "page".
 */
const rule: ArchitectureRule = {
  name: "DesignSystemIsFeatureAgnostic",
  matrixId: "ARCH-22",
  message: {
    rule: "No path segment, exported name, prop name, or role value in frontend/src/design-system names a feature: a feature directory of frontend/src/features or of the PHP features in backend/src, in singular or plural, compared case-insensitively word by word.",
    why: "The design system is shared by every feature and by plugins. A component named after a feature, or with props for one feature's data, couples the design system to that feature: it changes when the feature changes, and other features and plugins cannot reuse it.",
    howToFix:
      "Name the component, prop, or role after what it shows, not after the feature that uses it, for example MolPersonCard instead of MolMemberCard. Keep feature-specific composition in the feature's views.",
    bad: `// design-system/molecules/member-card/mol-member-card.tsx
export function MolMemberCard(props: { memberName: string }): ReactElement {`,
    good: `// design-system/molecules/person-card/mol-person-card.tsx
export function MolPersonCard(props: { name: string }): ReactElement {`,
  },
  check(context) {
    const featureWords = featureWordsOf(context);
    if (featureWords.length === 0) {
      return [];
    }
    const named = (name: string): string | null => {
      const parts = words(name);
      for (const word of featureWords) {
        for (
          let start = 0;
          start + word.words.length <= parts.length;
          start++
        ) {
          if (
            word.words.every((part, index) => parts[start + index] === part)
          ) {
            return word.feature;
          }
        }
      }
      return null;
    };

    const violations: Violation[] = [];
    const reportedPaths = new Set<string>();
    const directory = designSystemDirectory(context);

    for (const { file, syntax, checker } of packageFiles(context)) {
      const segments = file.slice(directory.length + 1).split("/");
      segments.forEach((segment, index) => {
        const name = segment.split(".")[0] ?? segment;
        const feature = named(name);
        const where = [directory, ...segments.slice(0, index + 1)].join("/");
        if (feature !== null && !reportedPaths.has(where)) {
          reportedPaths.add(where);
          violations.push({
            file: where,
            detail: `the path segment "${segment}" names the feature ${feature}`,
          });
        }
      });

      for (const { name, symbol, declaration } of exportedDeclarations(
        syntax,
        checker,
      )) {
        const feature = named(name);
        if (feature !== null) {
          violations.push({
            file,
            detail: `line ${lineOf(declaration)}: the export ${name} names the feature ${feature}`,
          });
        }
        if (file.split("/").slice(0, -1).includes("roles")) {
          const type = checker.getDeclaredTypeOfSymbol(symbol);
          for (const member of type.isUnion() ? type.types : [type]) {
            const value = member.isStringLiteral() ? member.value : null;
            const valueFeature = value === null ? null : named(value);
            if (valueFeature !== null) {
              violations.push({
                file,
                detail: `line ${lineOf(declaration)}: the role value "${value}" of ${name} names the feature ${valueFeature}`,
              });
            }
          }
        }
      }
    }

    for (const { file, syntax, checker } of designSystemFiles(
      context,
      exportedLayers(context).map((layer) => layer.name),
    )) {
      for (const component of exportedComponents(syntax, checker)) {
        const props = propsTypeOf(component, checker);
        const names = new Set(
          props === null
            ? []
            : propsOf(props, checker).map((prop) => prop.name),
        );
        for (const prop of names) {
          const feature = named(prop);
          if (feature !== null) {
            violations.push({
              file,
              detail: `line ${lineOf(component.declaration)}: the prop ${prop} of ${component.name} names the feature ${feature}`,
            });
          }
        }
      }
    }
    return violations;
  },
  facts(context) {
    const features = [
      ...new Set(featureWordsOf(context).map((word) => word.feature)),
    ];
    return `Features: ${features.join(", ")}`;
  },
};

export default rule;

/**
 * The feature directories of the TypeScript graph below the source root
 * and of the PHP graph below the repository root, each in its singular and
 * plural form.
 */
function featureWordsOf(context: CheckContext): FeatureWord[] {
  const php = loadGraph(ALLOW_LIST, "php");
  const features = [
    ...discover(context.graph, context.sourceRoot).features,
    ...discover(php, path.join(context.repositoryRoot, php.root)).features,
  ];
  return features.flatMap((feature) => {
    const parts = words(feature);
    const last = parts.at(-1) ?? "";
    const forms = new Set([last, ...inflections(last)]);
    return [...forms].map((form) => ({
      words: [...parts.slice(0, -1), form],
      feature,
    }));
  });
}

/**
 * The singular and plural forms of an English word, by its ending.
 */
function inflections(word: string): string[] {
  if (word.endsWith("ies")) {
    return [`${word.slice(0, -3)}y`];
  }
  if (/(s|x|z|ch|sh)es$/.test(word)) {
    return [word.slice(0, -2)];
  }
  if (word.endsWith("s")) {
    return [word.slice(0, -1)];
  }
  if (/[^aeiou]y$/.test(word)) {
    return [`${word.slice(0, -1)}ies`];
  }
  if (/(s|x|z|ch|sh)$/.test(word)) {
    return [`${word}es`];
  }
  return [`${word}s`];
}
