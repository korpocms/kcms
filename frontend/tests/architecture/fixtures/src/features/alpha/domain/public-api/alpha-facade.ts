// Allowed: own assembly, core data-access layer.
import { createAlpha } from "../internal/assembly/alpha-assembly";
import { httpClient } from "../../../../core/network/public-api/http-client";
// Forbidden: a feature never uses another feature.
import { betaFacade } from "../../../beta/domain/public-api/beta-facade";

export const alphaFacade = { name: createAlpha() + httpClient + betaFacade };
