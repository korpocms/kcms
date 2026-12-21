// Allowed: own ports, core cross-cutting public-api.
import type { AlphaRepository } from "../ports/alpha-repository";
import { logger } from "../../../../core/logging/public-api/logger";
// Forbidden: internal reaches data only through its ports.
import { alphaClient } from "../../data-access/alpha-client";
// Forbidden: core internal units are private to their module.
import { consoleLogger } from "../../../../core/logging/internal/console-logger";
// Forbidden: only views and app/presentation may use the design system.
import { Button } from "../../../../design-system/atoms/button/button-label";
// Forbidden: shared/ belongs to no unit.
import { helper } from "../../../../shared/helper";

export const alphaService = (repository?: AlphaRepository) =>
  `${repository}${logger}${alphaClient.name}${consoleLogger}${Button}${helper}`;
