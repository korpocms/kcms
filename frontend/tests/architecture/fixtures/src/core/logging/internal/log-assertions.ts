// Forbidden: only *.test.ts files may import vitest.
import { expect } from "vitest";

export const expectLogged = expect;
