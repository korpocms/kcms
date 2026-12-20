import path from "node:path";
import { resolve } from "../../infrastructure/allow-list";
import type {
  ArchitectureRule,
  CheckContext,
  Violation,
} from "../../infrastructure/architecture-rule";
import {
  lineOf,
  moduleReferences,
  relativeTo,
  resolveModule,
  sourceFiles,
} from "../../infrastructure/source-files";

const MODULE = "plugin-loader";

/**
 * The module name prefix of plugin code, @kcms-plugin/<plugin-id>, the
 * TypeScript counterpart of the PHP namespace KcmsPlugin\<PluginId>\.
 */
const PLUGIN_MODULE_PREFIX = "@kcms-plugin/";

/**
 * The directory name that holds installed plugins, in the installation
 * (storage/plugins/<id>/, ADR 019) and in URLs.
 */
const PLUGIN_DIRECTORY = "plugins";

/**
 * ARCH-10 for TypeScript: first-party code never imports plugin code. Only
 * the internal unit of the core plugin-loader module may refer to plugin
 * modules or to paths in a plugin directory outside the source root. The
 * app/plugins unit inside the source root is first-party code, not a
 * plugin directory.
 */
const rule: ArchitectureRule = {
  name: "OnlyPluginLoaderLoadsPlugins",
  matrixId: "ARCH-10",
  message: {
    rule: `First-party code never imports plugin code: modules named ${PLUGIN_MODULE_PREFIX}<plugin-id> or paths in a plugin directory outside frontend/src. Only core/${MODULE}/internal may, to load plugin bundles.`,
    why: "Plugins are optional, installed per installation, and may be missing or disabled at any time. First-party code that imports a plugin breaks when that plugin is absent, and couples the core to one plugin instead of to the versioned plugin contract (ADR 009, ADR 012).",
    howToFix:
      "Program against the plugin contract package @kcms/plugin-api and let app/plugins adapt registered contributions to feature extension ports. Leave loading plugin bundles to the core plugin-loader module.",
    bad: `// app/plugins/plugin-routes.ts
import { galleryRoutes } from "@kcms-plugin/gallery";`,
    good: `// app/plugins/plugin-routes.ts
import type { PluginRegistrar } from "@kcms/plugin-api";`,
  },
  check(context) {
    const violations: Violation[] = [];
    for (const { file, syntax } of sourceFiles(context)) {
      const unit = resolve(context.graph, file);
      if (unit?.unitId === "core:internal" && unit.core === MODULE) {
        continue;
      }
      for (const reference of moduleReferences(syntax)) {
        if (
          reference.specifier !== null &&
          isPluginCode(context, reference.specifier, syntax.fileName)
        ) {
          violations.push({
            file,
            detail: `line ${lineOf(reference.node)}: imports "${reference.specifier}", which is plugin code`,
          });
        }
      }
    }
    return violations;
  },
};

export default rule;

function isPluginCode(
  context: CheckContext,
  specifier: string,
  containingFile: string,
): boolean {
  if (specifier.startsWith(PLUGIN_MODULE_PREFIX)) {
    return true;
  }
  // Paths and URLs; bare specifiers are npm packages.
  if (!/^(\.|\/|[a-z][a-z0-9+.-]*:)/i.test(specifier)) {
    return false;
  }
  const target =
    resolveModule(context, specifier, containingFile) ??
    (specifier.startsWith(".")
      ? path.resolve(path.dirname(containingFile), specifier)
      : specifier);
  return (
    relativeTo(context.sourceRoot, target) === null &&
    target.split(/[\\/]/).includes(PLUGIN_DIRECTORY)
  );
}
