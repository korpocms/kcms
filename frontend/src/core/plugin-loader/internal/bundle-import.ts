/**
 * Imports the ES module of a plugin bundle from its URL (ADR 012). This
 * is the only place of the frontend that imports plugin code (ARCH-10)
 * and the only computed dynamic import (ARCH-15). The bundle's bare
 * imports, such as "react", resolve through the import map of the built
 * app.
 */
export function importBundle(url: string): Promise<unknown> {
  return import(/* @vite-ignore */ url);
}

/**
 * Whether the page can run plugin bundles: only the built app has the
 * import map that points the shared libraries at the core's own copies.
 * The Vite dev server and Storybook have none (ADR 012).
 */
export function hasImportMap(): boolean {
  return (
    typeof document !== "undefined" &&
    document.querySelector('script[type="importmap"]') !== null
  );
}
