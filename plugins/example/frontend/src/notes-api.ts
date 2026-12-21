import type { PluginApiClient } from "@kcms/plugin-api";

/** A note as the plugin's backend sends it. */
export type Note = {
  readonly id: number;
  readonly text: string;
  readonly author: string | null;
  readonly createdAt: string;
};

/** The plugin's operations below /api/plugins/example/. */
export function notesApi(api: PluginApiClient) {
  return {
    async list(): Promise<readonly Note[]> {
      return (await api.call<{ notes: Note[] }>("v1/notes.list", {})).notes;
    },
    async add(text: string): Promise<Note> {
      return (await api.call<{ note: Note }>("v1/notes.add", { text })).note;
    },
  };
}
