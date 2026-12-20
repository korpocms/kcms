// Allowed: app units, feature public-api of any feature.
import { betaWorkflow } from "../workflows/beta-workflow";
import { alphaFacade } from "../../features/alpha/domain/public-api/alpha-facade";
// Forbidden: restricted core modules are not part of core layers.
import { pluginLoader } from "../../core/plugin-loader/public-api/plugin-loader";

export const container = { alphaFacade, betaWorkflow, pluginLoader };
