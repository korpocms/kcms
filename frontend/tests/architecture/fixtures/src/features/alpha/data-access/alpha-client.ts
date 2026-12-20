// Allowed: own ports, core data-access layer.
import type { AlphaRepository } from "../domain/ports/alpha-repository";
import { httpClient } from "../../../core/network/public-api/http-client";
// Forbidden: plugin-loader is restricted and must be named explicitly.
import { pluginLoader } from "../../../core/plugin-loader/public-api/plugin-loader";

export const alphaClient: AlphaRepository & { name: string } = {
  name: httpClient + pluginLoader,
  load: () => ({ name: "alpha" }),
};
