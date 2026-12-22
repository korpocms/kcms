import { useSyncExternalStore } from "react";
import type { ColorScheme } from "../../design-system/root/kcms-ui-root.tsx";

/**
 * The theme the user chose, kept by the browser, so every page and the
 * settings show the same choice.
 */
export type ColorSchemeStore = {
  get(): ColorScheme;
  set(colorScheme: ColorScheme): void;
  subscribe(listener: () => void): () => void;
};

const colorSchemes: readonly ColorScheme[] = ["system", "light", "dark"];

/** The scheme named by value, or the system's when it names none. */
export function parseColorScheme(value: string | null): ColorScheme {
  return colorSchemes.find((scheme) => scheme === value) ?? "system";
}

/** The choices of the theme, in the order the settings list them. */
export function colorSchemeOptions(labels: {
  readonly system: string;
  readonly systemDescription: string;
  readonly light: string;
  readonly dark: string;
}): readonly {
  readonly value: ColorScheme;
  readonly label: string;
  readonly description?: string;
}[] {
  return [
    {
      value: "system",
      label: labels.system,
      description: labels.systemDescription,
    },
    { value: "light", label: labels.light },
    { value: "dark", label: labels.dark },
  ];
}

export function createColorSchemeStore(preference: {
  read(): string | null;
  write(value: string): void;
}): ColorSchemeStore {
  let current = parseColorScheme(preference.read());
  const listeners = new Set<() => void>();
  return {
    get: () => current,
    set(colorScheme) {
      current = colorScheme;
      preference.write(colorScheme);
      for (const listener of listeners) {
        listener();
      }
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export function useColorScheme(store: ColorSchemeStore): ColorScheme {
  return useSyncExternalStore(store.subscribe, store.get);
}
