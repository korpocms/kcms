// Forbidden: packages never import application code.
import { logger } from "../../src/core/logging/public-api/logger";

export const hostLogger = logger;
