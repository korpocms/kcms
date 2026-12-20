// Allowed: network uses logging.
import { logger } from "../../logging/public-api/logger";
// Forbidden: core never depends on features.
import type { Alpha } from "../../../features/alpha/domain/model/alpha";

export const httpClient = `${logger}${({} as Alpha).name}`;
