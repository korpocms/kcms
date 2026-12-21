import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/**
 * Builds the frontend bundle of the example plugin (ADR 012): one ES
 * module, dist/entry.js, whose default export is the register function.
 * The shared libraries stay bare imports, so the import map of the built
 * app resolves them to the core's own copies; bundling them would run a
 * second React. dist/ is the content of the frontend role directory that
 * the core serves at /app/plugins/example/<version>/.
 */
const SHARED = ["react", "react-dom", "react/jsx-runtime", "@kcms/plugin-api"];

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    lib: {
      entry: "src/entry.tsx",
      formats: ["es"],
      fileName: () => "entry.js",
    },
    rolldownOptions: {
      external: (id) => SHARED.includes(id) || id.startsWith("@kcms/ui/"),
    },
  },
});
