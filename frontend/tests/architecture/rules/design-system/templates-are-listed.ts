import type {
  ArchitectureRule,
  Violation,
} from "../../infrastructure/architecture-rule";
import {
  designSystemDirectory,
  designSystemFiles,
  exportedComponents,
  LAYER_PREFIXES,
  packageFiles,
} from "../../infrastructure/design-system";
import { kebabCase } from "../../infrastructure/rules";
import { lineOf } from "../../infrastructure/source-files";

const TEMPLATES = "templates";
const TEMPLATE_PREFIX = LAYER_PREFIXES.get(TEMPLATES) ?? "Template";

/**
 * The templates of the screen patterns in ADR 034. A new template is added
 * to the ADR first, then here.
 */
const LISTED_TEMPLATES: readonly string[] = [
  "TemplateAppShell",
  "TemplateCenteredContent",
  "TemplateCollection",
  "TemplateEmbedded",
  "TemplateFeed",
  "TemplateMasterDetail",
  "TemplateProfile",
  "TemplateSettings",
];

const LISTED_FOLDERS = new Set(
  LISTED_TEMPLATES.map((name) => kebabCase(name.slice(TEMPLATE_PREFIX.length))),
);

/**
 * ARCH-28: the templates layer holds only the templates of the screen
 * patterns. Both the folders under templates/ and the components their
 * files export must be listed; not every listed template has to exist.
 */
const rule: ArchitectureRule = {
  name: "TemplatesAreListed",
  matrixId: "ARCH-28",
  message: {
    rule: `frontend/src/design-system/templates/ holds only the templates listed under Screen patterns in ADR 034: ${LISTED_TEMPLATES.join(", ")}. Each lives in the folder of its name in kebab-case without the prefix, such as templates/centered-content/, and exports no other component.`,
    why: "Screens are built from a fixed set of patterns, so every list, record, and settings screen looks and behaves the same (ADR 034). A template outside the list is a new pattern that no one has agreed on, and with ScreensUseTemplates every screen could escape the patterns through it.",
    howToFix:
      "Build the screen from one of the listed templates and pass its content into the slots. If no pattern fits, add the template to Screen patterns in ADR 034 and to the list of this rule in the change that builds it.",
    bad: `// design-system/templates/dashboard/template-dashboard.tsx
export function TemplateDashboard(props: { content: ReactNode }): ReactElement {`,
    good: `// design-system/templates/collection/template-collection.tsx
export function TemplateCollection(props: { content: ReactNode }): ReactElement {`,
  },
  check(context) {
    const violations: Violation[] = [];
    const templates = `${designSystemDirectory(context)}/${TEMPLATES}/`;
    for (const { file } of packageFiles(context)) {
      if (!file.startsWith(templates)) {
        continue;
      }
      const [folder, ...rest] = file.slice(templates.length).split("/");
      if (rest.length === 0) {
        violations.push({
          file,
          detail: `lies directly in ${TEMPLATES}/; every template has its own listed folder`,
        });
      } else if (folder !== undefined && !LISTED_FOLDERS.has(folder)) {
        violations.push({
          file,
          detail: `lies in ${TEMPLATES}/${folder}/, which is no listed template folder`,
        });
      }
    }
    for (const { file, syntax, checker } of designSystemFiles(context, [
      TEMPLATES,
    ])) {
      for (const component of exportedComponents(syntax, checker)) {
        if (!LISTED_TEMPLATES.includes(component.name)) {
          violations.push({
            file,
            detail: `line ${lineOf(component.declaration)}: exports ${component.name}, which is no listed template`,
          });
        }
      }
    }
    return violations;
  },
};

export default rule;
