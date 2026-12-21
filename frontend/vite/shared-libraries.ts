import { readdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import type { Plugin } from "vite";

/**
 * Shared libraries for plugin bundles (ADR 012).
 *
 * The production build emits every shared library as its own entry file
 * and writes an import map into index.html that points the bare names at
 * those files. A plugin bundle keeps imports such as `react` bare, so it
 * runs on the same React, React DOM, and design system (@kcms/ui) as
 * the application.
 * The application's own imports of these libraries end up in the same
 * chunks, so the page holds one instance of each.
 *
 * Only the production build does this. The dev server serves modules
 * unbundled and has no such files; plugin bundles need the built app.
 */

const require = createRequire(import.meta.url);

/** CommonJS libraries, re-exported as ES modules with named exports. */
const COMMONJS_LIBRARIES = [
  "react",
  "react/jsx-runtime",
  "react-dom",
  "react-dom/client",
];

/** The @kcms/ui layers that plugins may use (ADR 012, ADR 034). */
const UI_PLUGIN_LAYERS = ["icons", "atoms", "molecules", "organisms"];

const UI_SOURCE = path.resolve(import.meta.dirname, "../src/design-system");

/** The host API of the plugin contract, an ES module (ADR 012). */
const PLUGIN_API = {
  specifier: "@kcms/plugin-api",
  source: path.resolve(
    import.meta.dirname,
    "../../packages/plugin-api-ts/src/plugin-api.ts",
  ),
};

const VIRTUAL_PREFIX = "\0kcms-shared:";

const ENTRY_PREFIX = "shared/";

export const SHARED_LIBRARIES_PLUGIN = "kcms:shared-libraries";

export function sharedLibraries(): Plugin {
  const entries = sharedEntries();
  let base = "/";
  return {
    name: SHARED_LIBRARIES_PLUGIN,
    apply: "build",
    config() {
      return {
        build: {
          rolldownOptions: {
            input: {
              index: path.resolve(import.meta.dirname, "../index.html"),
              ...Object.fromEntries(
                [...entries].map(([specifier, source]) => [
                  entryName(specifier),
                  source,
                ]),
              ),
            },
            // Entry files must keep their exports: plugins import them.
            preserveEntrySignatures: "strict",
            output: {
              entryFileNames: (chunk) =>
                specifierOf(chunk.name) === null
                  ? "assets/[name]-[hash].js"
                  : `assets/${fileStem(chunk.name)}-[hash].js`,
            },
          },
          // One stylesheet, linked from index.html, holds the styles of
          // every @kcms/ui module, including those only plugins use.
          cssCodeSplit: false,
        },
      };
    },
    configResolved(config) {
      base = config.base;
    },
    resolveId(id) {
      return id.startsWith(VIRTUAL_PREFIX) ? id : null;
    },
    load(id) {
      if (!id.startsWith(VIRTUAL_PREFIX)) {
        return null;
      }
      const specifier = id.slice(VIRTUAL_PREFIX.length);
      const names = Object.keys(require(specifier) as object).filter(
        (name) => name !== "default" && name !== "__esModule",
      );
      return [
        `import library from ${JSON.stringify(specifier)};`,
        `export const { ${names.join(", ")} } = library;`,
        "export default library;",
      ].join("\n");
    },
    transformIndexHtml: {
      order: "post",
      handler(_html, context) {
        const imports: Record<string, string> = {};
        for (const chunk of Object.values(context.bundle ?? {})) {
          if (chunk.type !== "chunk" || !chunk.isEntry) {
            continue;
          }
          const specifier = specifierOf(chunk.name);
          if (specifier !== null) {
            imports[specifier] = `${base}${chunk.fileName}`;
          }
        }
        return [
          {
            tag: "script",
            attrs: { type: "importmap" },
            children: JSON.stringify({ imports }, null, 2),
            // The import map must precede every module script.
            injectTo: "head-prepend",
          },
        ];
      },
    },
  };
}

/** Maps each shared bare specifier to the module the build emits for it. */
function sharedEntries(): Map<string, string> {
  const entries = new Map<string, string>();
  for (const library of COMMONJS_LIBRARIES) {
    entries.set(library, `${VIRTUAL_PREFIX}${library}`);
  }
  entries.set(PLUGIN_API.specifier, PLUGIN_API.source);
  for (const layer of UI_PLUGIN_LAYERS) {
    for (const file of uiModules(path.join(UI_SOURCE, layer))) {
      const subpath = path.relative(UI_SOURCE, file).split(path.sep).join("/");
      entries.set(`@kcms/ui/${subpath}`, file);
    }
  }
  return entries;
}

/** The modules plugins may import: no style or story files. */
function uiModules(directory: string): string[] {
  return readdirSync(directory, { recursive: true, encoding: "utf8" })
    .filter(
      (file) =>
        /\.tsx?$/.test(file) &&
        !file.endsWith(".css.ts") &&
        !file.endsWith(".stories.tsx"),
    )
    .map((file) => path.join(directory, file))
    .sort();
}

function entryName(specifier: string): string {
  return `${ENTRY_PREFIX}${specifier}`;
}

/** `shared/@kcms/ui/atoms/x/atom-x.tsx` becomes `shared/kcms/ui/atoms/x/atom-x`. */
function fileStem(name: string): string {
  return name.replaceAll("@", "").replace(/\.tsx?$/, "");
}

function specifierOf(name: string): string | null {
  return name.startsWith(ENTRY_PREFIX) ? name.slice(ENTRY_PREFIX.length) : null;
}
