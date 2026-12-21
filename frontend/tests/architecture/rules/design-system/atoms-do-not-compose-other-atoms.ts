import type {
  ArchitectureRule,
  Violation,
} from "../../infrastructure/architecture-rule";
import {
  designSystemFiles,
  jsxElements,
  LAYER_PREFIXES,
} from "../../infrastructure/design-system";
import { lineOf } from "../../infrastructure/source-files";

const DESIGN_SYSTEM_COMPONENT = new RegExp(
  `^(${[...LAYER_PREFIXES.values()].join("|")})[A-Z]`,
);

/**
 * ARCH-22: atoms are the smallest components. They render HTML elements
 * and the visual parts of React Aria, never another component of the
 * design system. Elements are named as declared, so an import alias does
 * not hide an atom.
 */
const rule: ArchitectureRule = {
  name: "AtomsDoNotComposeOtherAtoms",
  matrixId: "ARCH-22",
  message: {
    rule: "A component file in frontend/src/design-system/atoms renders no element named Atom*, Mol*, Org*, or Template*. Atoms render HTML elements and React Aria parts only.",
    why: "An atom is the smallest building block. If atoms composed each other, a change to one atom would ripple through others unseen, and the line between atoms and molecules, which combine atoms, would blur until every component is both.",
    howToFix:
      "If the component combines atoms, it is a molecule: move it to frontend/src/design-system/molecules and name it Mol*. If it only needs the look of another atom, use the same tokens in its own style instead.",
    bad: `// design-system/atoms/badge/atom-badge.tsx
return <span><AtomText text={props.label} font="label" /></span>;`,
    good: `// design-system/atoms/badge/atom-badge.tsx
return <span className={styles.label}>{props.label}</span>;`,
  },
  check(context) {
    const violations: Violation[] = [];
    for (const { file, syntax, checker } of designSystemFiles(context, [
      "atoms",
    ])) {
      for (const element of jsxElements(syntax, checker)) {
        if (!element.intrinsic && DESIGN_SYSTEM_COMPONENT.test(element.name)) {
          violations.push({
            file,
            detail: `line ${lineOf(element.node)}: renders ${element.name}`,
          });
        }
      }
    }
    return violations;
  },
};

export default rule;
