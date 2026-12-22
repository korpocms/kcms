import { type BrowserArea, browserArea } from "../internal/browser-area";

/**
 * A setting of the UI that this browser keeps for every user of it, such
 * as the theme. When the browser refuses storage, read gives null and
 * write does nothing.
 */
export type LocalPreference = {
  read(): string | null;
  write(value: string): void;
};

export function localPreference(
  key: string,
  area: BrowserArea = browserArea("local"),
): LocalPreference {
  const fullKey = `kcms.preference.${key}`;
  return {
    read: () => area.read(fullKey),
    write: (value) => {
      area.write(fullKey, value);
    },
  };
}
