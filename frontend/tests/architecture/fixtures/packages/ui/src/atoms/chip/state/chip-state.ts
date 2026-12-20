// Allowed: a state type in state/.
export type ChipState = { readonly count: number };

// Forbidden: a value in a state/ folder.
export const initialChip: ChipState = { count: 0 };
