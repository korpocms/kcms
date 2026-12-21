import type {
  ArchitectureRule,
  Violation,
} from "../../infrastructure/architecture-rule";
import {
  designSystemFiles,
  exportedComponents,
  LAYER_PREFIXES,
} from "../../infrastructure/design-system";
import { lineOf } from "../../infrastructure/source-files";

/**
 * ARCH-22: the name of every exported component of an atomic layer says
 * its layer. Root, icons, primitives, and tokens have no prefix.
 */
const rule: ArchitectureRule = {
  name: "AtomicComponentsUseLayerPrefix",
  matrixId: "ARCH-22",
  message: {
    rule: 'Every component exported from frontend/src/design-system/atoms, molecules, organisms, or templates starts with the prefix of its layer, followed by a capital letter: "Atom", "Mol", "Org", or "Template".',
    why: "The prefix shows at every use which layer a component comes from, so a view or a review sees at a glance whether a molecule really combines atoms or a template is used as a page layout. The rules that keep the layers apart, such as atoms not composing atoms, rely on these names.",
    howToFix:
      "Rename the component with the prefix of the layer its file is in, or move the file to the layer whose prefix the name has. Rename the file to match, in kebab-case.",
    bad: `// design-system/molecules/search/search-bar.tsx
export function SearchBar(props: { label: string }): ReactElement {`,
    good: `// design-system/molecules/search/mol-search-bar.tsx
export function MolSearchBar(props: { label: string }): ReactElement {`,
  },
  check(context) {
    const violations: Violation[] = [];
    for (const { file, layer, syntax, checker } of designSystemFiles(context, [
      ...LAYER_PREFIXES.keys(),
    ])) {
      const prefix = layer === null ? undefined : LAYER_PREFIXES.get(layer);
      if (prefix === undefined) {
        continue;
      }
      for (const component of exportedComponents(syntax, checker)) {
        if (!new RegExp(`^${prefix}[A-Z]`).test(component.name)) {
          violations.push({
            file,
            detail: `line ${lineOf(component.declaration)}: exports ${component.name}; components in ${layer} start with "${prefix}"`,
          });
        }
      }
    }
    return violations;
  },
};

export default rule;
