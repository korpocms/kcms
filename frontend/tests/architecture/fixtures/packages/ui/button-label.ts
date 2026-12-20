// Allowed: the package's own files.
import { Button } from "./index";
// Forbidden: packages never import application code.
import { logger } from "../../src/core/logging/public-api/logger";

export const buttonLabel = `${Button}${logger}`;
