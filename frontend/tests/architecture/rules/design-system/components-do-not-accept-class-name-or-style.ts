import ts from "typescript";
import type {
  ArchitectureRule,
  Violation,
} from "../../infrastructure/architecture-rule";
import {
  designSystemFiles,
  exportedComponents,
  exportedLayers,
  libraryOf,
  propsOf,
  propsTypeOf,
} from "../../infrastructure/design-system";
import { lineOf } from "../../infrastructure/source-files";

const STYLING_PROPS = new Set([
  "className",
  "style",
  "UNSAFE_className",
  "UNSAFE_style",
]);

/**
 * ARCH-22: components of the design system vary only through roles. The type
 * checker resolves the props, so styling props that arrive through an
 * intersection or a spread type are found too. DOM attributes are the
 * properties declared in an installed interface named *Attributes, such
 * as React's HTMLAttributes or AriaAttributes.
 */
const rule: ArchitectureRule = {
  name: "ComponentsDoNotAcceptClassNameOrStyle",
  matrixId: "ARCH-22",
  message: {
    rule: 'The props of every component exported from an exported layer of frontend/src/design-system (icons, atoms, molecules, organisms, templates, root) have no className, style, UNSAFE_className, or UNSAFE_style, no index signature, and include no DOM attribute types such as ComponentProps<"div"> or HTMLAttributes.',
    why: "Views and plugins must not restyle components: a one-off class or style bypasses the tokens and roles, breaks the dark theme or contrast, and makes the same component look different on every screen. Open props such as an index signature or all DOM attributes let styling in through the back door and make the props an unbounded contract for plugins.",
    howToFix:
      "Remove the prop. Add the variation the caller needs as a role, a string-literal union in the component's roles/ folder, and map it to a style in the component's *.css.ts. List the DOM props the component really supports, such as id, by name.",
    bad: `// design-system/atoms/panel/atom-panel.tsx
export function AtomPanel(props: ComponentProps<"div"> & { className?: string }): ReactElement {`,
    good: `// design-system/atoms/panel/atom-panel.tsx
export function AtomPanel(props: { padding: PanelPaddingRole; children: ReactNode }): ReactElement {`,
  },
  check(context) {
    const violations: Violation[] = [];
    for (const { file, syntax, checker } of designSystemFiles(
      context,
      exportedLayers(context).map((layer) => layer.name),
    )) {
      for (const component of exportedComponents(syntax, checker)) {
        const props = propsTypeOf(component, checker);
        if (props === null) {
          continue;
        }
        const at = `line ${lineOf(component.declaration)}: ${component.name}`;
        const domTypes = new Set<string>();
        for (const prop of propsOf(props, checker)) {
          if (STYLING_PROPS.has(prop.name)) {
            violations.push({ file, detail: `${at} accepts ${prop.name}` });
          }
          for (const declaration of prop.declarations ?? []) {
            const owner = declaration.parent;
            if (
              ts.isInterfaceDeclaration(owner) &&
              owner.name.text.endsWith("Attributes") &&
              libraryOf(declaration.getSourceFile().fileName) !== null
            ) {
              domTypes.add(owner.name.text);
            }
          }
        }
        for (const domType of [...domTypes].sort()) {
          violations.push({
            file,
            detail: `${at} includes the DOM attributes of ${domType}`,
          });
        }
        const members = props.isUnion() ? props.types : [props];
        if (
          members.some(
            (member) => checker.getIndexInfosOfType(member).length > 0,
          )
        ) {
          violations.push({ file, detail: `${at} has an index signature` });
        }
      }
    }
    return violations;
  },
};

export default rule;
