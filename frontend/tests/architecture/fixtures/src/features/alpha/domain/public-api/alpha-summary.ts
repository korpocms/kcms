// Forbidden: the external model is mutable.
export type AlphaSummary = { count: number };

// Allowed: the facade is no model.
export type AlphaFacade = {
  name: string;
  rename(name: string): void;
};

// Forbidden: exported through an export list.
type AlphaCount = { value: number };

export type { AlphaCount };
