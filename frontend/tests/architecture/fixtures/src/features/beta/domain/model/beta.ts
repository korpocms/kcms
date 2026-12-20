// Allowed by the allow-list (same unit), but an import cycle with
// beta-name.ts.
import { betaName } from "./beta-name";

export type Beta = { readonly name: string };
export const defaultBeta: Beta = { name: betaName };
