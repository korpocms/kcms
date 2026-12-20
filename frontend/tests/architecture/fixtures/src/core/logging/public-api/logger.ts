// Allowed: a core public-api may use its own internal unit.
import { consoleLogger } from "../internal/console-logger";

export const logger = consoleLogger;
