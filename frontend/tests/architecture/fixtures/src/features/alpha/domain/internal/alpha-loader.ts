// Allowed: static imports, also of types.
import type { Alpha } from "../model/alpha";
// Forbidden: CommonJS imports.
import alphaModule = require("../model/alpha");

// Forbidden: an import() type, require, and a dynamic import outside
// app/composition and the plugin loader.
export type LoadedAlpha = import("../model/alpha").Alpha;
export const legacyAlpha = require("../model/alpha");
export const loadAlpha = (alpha: Alpha) =>
  import("../model/alpha").then(() => [alpha, alphaModule]);
