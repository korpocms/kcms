import type {
  ArchitectureRule,
  Violation,
} from "../../infrastructure/architecture-rule";
import {
  designSystemFiles,
  exportedComponents,
  jsxElements,
} from "../../infrastructure/design-system";
import { lineOf } from "../../infrastructure/source-files";

const MINIMUM_ATOMS = 2;

/**
 * ARCH-22: a molecule is a combination of atoms. Every rendered Atom*
 * element counts, so the same atom twice counts as two. Elements are named
 * as declared, so an import alias still counts.
 */
const rule: ArchitectureRule = {
  name: "MoleculesCombineAtLeastTwoAtoms",
  matrixId: "ARCH-22",
  message: {
    rule: "Every component exported from frontend/src/design-system/molecules renders at least two Atom* elements in its own body. The same atom rendered twice counts as two.",
    why: "A molecule exists to combine atoms into one unit, such as a label with a field. A molecule that wraps a single atom only renames it and adds a layer to maintain, and it hides that the atom itself is missing a role.",
    howToFix:
      "Render the atoms the molecule combines in its own body. If it only wraps one atom, use the atom directly, or add the missing variation to the atom as a role.",
    bad: `// design-system/molecules/title/mol-title.tsx
export function MolTitle(props: { text: string }): ReactElement {
  return <AtomText text={props.text} font="title" />;
}`,
    good: `// design-system/molecules/labelled-value/mol-labelled-value.tsx
export function MolLabelledValue(props: { label: string; value: string }): ReactElement {
  return (
    <div>
      <AtomText text={props.label} font="label" />
      <AtomText text={props.value} font="body" />
    </div>
  );
}`,
  },
  check(context) {
    const violations: Violation[] = [];
    for (const { file, syntax, checker } of designSystemFiles(context, [
      "molecules",
    ])) {
      for (const component of exportedComponents(syntax, checker)) {
        const atoms = jsxElements(component.declaration, checker).filter(
          (element) => !element.intrinsic && /^Atom[A-Z]/.test(element.name),
        ).length;
        if (atoms < MINIMUM_ATOMS) {
          violations.push({
            file,
            detail: `line ${lineOf(component.declaration)}: ${component.name} renders ${atoms} atom${atoms === 1 ? "" : "s"}; a molecule combines at least ${MINIMUM_ATOMS}`,
          });
        }
      }
    }
    return violations;
  },
};

export default rule;
