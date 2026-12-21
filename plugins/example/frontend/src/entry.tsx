import { definePlugin } from "@kcms/plugin-api";
import { NotesPage } from "./notes-page.tsx";

/**
 * The frontend of the example plugin: one page at /app/plugins/example/,
 * which the navigation entry of the plugin's backend leads to.
 */
export default definePlugin((registrar, host) => {
  registrar.route("/", () => <NotesPage host={host} />);
});
