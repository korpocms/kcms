// Allowed: read-only properties and collections, methods, unions.
export type AlphaRoster = {
  readonly names: readonly string[];
  readonly ranks: ReadonlyArray<number>;
  readonly byName: ReadonlyMap<string, number>;
  readonly tags: ReadonlySet<string>;
  readonly labels: Readonly<Record<string, string>>;
  readonly pair: readonly [string, number];
  readonly settings: Readonly<{ visible: boolean }>;
  rename(name: string): AlphaRoster;
};

export type AlphaState = "active" | "inactive";

export class AlphaPosition {
  constructor(readonly index: number) {}

  withIndex(index: number): AlphaPosition {
    return new AlphaPosition(index);
  }
}

// Allowed: exceptions are no models.
export class AlphaNotFoundError extends Error {
  code = "alpha-not-found";
}

// Allowed: not exported, so not part of the model.
type AlphaDraft = { name: string };

export const emptyDraft: AlphaDraft = { name: "" };
